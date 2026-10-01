import { useEffect, useState } from 'react';
import { AppState, Text, View } from 'react-native';
import { usePreventScreenCapture } from 'expo-screen-capture';
import PasswordCryptoModule from '../modules/password-crypto/src/PasswordCryptoModule';
import { VaultFileStore } from '../src/vault/file-store';
import { nativeVaultStore } from '../src/vault/native-storage';
import { LifecycleLock } from '../src/vault/lifecycle';
import { VaultSession } from '../src/vault/session';
import { sessionDependencies } from '../src/vault/session-runtime';

const password = 'DemoCaptureMaster9';

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => { resolve = done; });
  return { promise, resolve };
}

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function bounded<T>(promise: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('probe timed out')), 30_000); }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

function outcome(promise: Promise<void>) {
  return promise.then(() => 'completed', (error: unknown) => error instanceof Error ? error.message : 'unknown error');
}

async function saveRace(phase: 'encrypt' | 'commit' | 'readback' | 'home-encrypt' | 'home-commit') {
  const reached = deferred();
  const release = deferred();
  const committed = deferred();
  const background = deferred();
  const active = deferred();
  const home = phase.startsWith('home-');
  const beforeCommit = phase === 'encrypt' || phase === 'home-encrypt';
  let concealed = false;
  let sawBackground = false;
  let armed = false;
  let writes = 0;
  let copiedKey: Uint8Array | undefined;
  let saveSettled = false;
  let session!: VaultSession;
  const store = new VaultFileStore({
    readPreviousAsync: () => nativeVaultStore.readPreviousAsync(),
    readCommittedAsync: async () => {
      const bytes = await nativeVaultStore.readCommittedAsync();
      if (armed && phase === 'readback') {
        reached.resolve();
        await release.promise;
      }
      return bytes;
    },
    commitAsync: async (bytes, allowReplace) => {
      if (armed) writes += 1;
      const writing = nativeVaultStore.commitAsync(bytes, allowReplace);
      if (armed && (phase === 'commit' || phase === 'home-commit')) {
        if (!home) session.lock();
        reached.resolve();
        await writing;
        committed.resolve();
        await release.promise;
      } else {
        await writing;
      }
    },
  });
  session = new VaultSession({
    ...sessionDependencies,
    store,
    v2: {
      ...sessionDependencies.v2,
      save: async (payload, key, envelope) => {
        copiedKey = key;
        const bytes = await sessionDependencies.v2.save(payload, key, envelope);
        if (armed && beforeCommit) {
          reached.resolve();
          await release.promise;
        }
        return bytes;
      },
    },
  });
  await session.start();
  if (session.snapshot().status === 'no-vault') await session.create(password, password);
  else await session.unlock(password);
  const title = `NativeRace-${phase}-${Date.now()}`;
  session.addEntry({ title, username: '', password: 'SyntheticRaceSecret9', url: '', notes: '', favorite: false });
  const lifecycle = new LifecycleLock({ lock: () => session.lock(), conceal: (value) => { concealed = value; }, now: () => Date.now(), timeoutMs: 300_000 });
  const subscription = home ? AppState.addEventListener('change', (next) => {
    if (next === 'active' || next === 'inactive' || next === 'background') lifecycle.change(next);
    if (next === 'background') { sawBackground = true; background.resolve(); }
    if (next === 'active' && sawBackground) active.resolve();
  }) : undefined;
  armed = true;
  const saving = outcome(session.save()).then((result) => { saveSettled = true; return result; });
  const queued = outcome(session.save());
  try {
    await bounded(reached.promise);
    if (phase === 'commit' || phase === 'home-commit') await bounded(committed.promise);
    if (home) {
      console.info(`PPA_NATIVE_LIFECYCLE_HOME_READY ${phase}`);
      await bounded(background.promise);
      check(concealed, `${phase}: background not concealed`);
    } else if (phase !== 'commit') session.lock();
    check(session.snapshot().status === 'locked', `${phase}: lock failed`);
    check(!saveSettled, `${phase}: callback was not held`);
  } finally {
    release.resolve();
  }
  check(await bounded(saving) === 'operation cancelled', `${phase}: stale save completed`);
  check(await bounded(queued) === 'operation cancelled', `${phase}: queued save completed`);
  check(session.snapshot().status === 'locked', `${phase}: callback reopened vault`);
  check(copiedKey?.every((byte) => byte === 0), `${phase}: copied key not cleared`);
  check(writes === (beforeCommit ? 0 : 1), `${phase}: unexpected native commit count`);
  armed = false;
  if (home) {
    try {
      console.info(`PPA_NATIVE_LIFECYCLE_HOME_CANCELLED ${phase}`);
      await bounded(active.promise);
      check(!concealed, `${phase}: foreground stayed concealed`);
      check(session.snapshot().status === 'locked', `${phase}: foreground reopened vault`);
    } finally {
      subscription?.remove();
    }
  }
  await session.unlock(password);
  const recovered = session.searchEntries(title);
  check(recovered.length === (beforeCommit ? 0 : 1), `${phase}: durable recovery mismatch`);
  if (!beforeCommit) check(recovered[0].password === 'SyntheticRaceSecret9', `${phase}: secret recovery mismatch`);
  session.lock();
  return { phase, cancelledSave: true, cancelledQueuedSave: true, copiedKeyCleared: true, writes, recovered: recovered.length };
}

async function unlockRace() {
  const reached = deferred();
  const release = deferred();
  let returnedKey: Uint8Array | undefined;
  const session = new VaultSession({
    ...sessionDependencies,
    v2: {
      ...sessionDependencies.v2,
      open: async (envelope, master) => {
        const opened = await sessionDependencies.v2.open(envelope, master);
        returnedKey = opened.key;
        reached.resolve();
        await release.promise;
        return opened;
      },
    },
  });
  await session.start();
  const unlocking = outcome(session.unlock(password));
  try {
    await bounded(reached.promise);
    session.lock();
  } finally {
    release.resolve();
  }
  check(await bounded(unlocking) === 'operation cancelled', 'stale unlock completed');
  check(session.snapshot().status === 'locked', 'stale unlock reopened vault');
  check(returnedKey?.every((byte) => byte === 0), 'stale unlock key not cleared');
  return { phase: 'unlock', cancelledUnlock: true, returnedKeyCleared: true };
}

async function probe() {
  check(PasswordCryptoModule.isSyntheticDemo?.() === true, 'probe requires isolated synthetic demo package');
  const results = [];
  for (const phase of ['encrypt', 'commit', 'readback'] as const) results.push(await saveRace(phase));
  results.push(await unlockRace());
  for (const phase of ['home-encrypt', 'home-commit'] as const) results.push(await saveRace(phase));
  return results;
}

export default function NativeLifecycleProbe() {
  usePreventScreenCapture();
  const [status, setStatus] = useState('Native lifecycle probe running');
  useEffect(() => {
    void probe().then((results) => {
      console.info(`PPA_NATIVE_LIFECYCLE ${JSON.stringify({ passed: true, results })}`);
      setStatus('Native lifecycle probe PASS: 6 cases');
    }).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : 'unknown error';
      console.error(`PPA_NATIVE_LIFECYCLE ${JSON.stringify({ passed: false, message })}`);
      setStatus(`Native lifecycle probe FAIL: ${message}`);
    });
  }, []);
  return <View><Text>{status}</Text></View>;
}
