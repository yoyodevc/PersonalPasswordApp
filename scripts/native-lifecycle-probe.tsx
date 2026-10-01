import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { usePreventScreenCapture } from 'expo-screen-capture';
import PasswordCryptoModule from '../modules/password-crypto/src/PasswordCryptoModule';
import { VaultFileStore } from '../src/vault/file-store';
import { nativeVaultStore } from '../src/vault/native-storage';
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

async function saveRace(phase: 'encrypt' | 'commit' | 'readback') {
  const reached = deferred();
  const release = deferred();
  const committed = deferred();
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
      if (armed && phase === 'commit') {
        session.lock();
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
        if (armed && phase === 'encrypt') {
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
  armed = true;
  const saving = outcome(session.save()).then((result) => { saveSettled = true; return result; });
  const queued = outcome(session.save());
  try {
    await bounded(reached.promise);
    if (phase !== 'commit') session.lock();
    if (phase === 'commit') await bounded(committed.promise);
    check(session.snapshot().status === 'locked', `${phase}: lock failed`);
    check(!saveSettled, `${phase}: callback was not held`);
  } finally {
    release.resolve();
  }
  check(await bounded(saving) === 'operation cancelled', `${phase}: stale save completed`);
  check(await bounded(queued) === 'operation cancelled', `${phase}: queued save completed`);
  check(session.snapshot().status === 'locked', `${phase}: callback reopened vault`);
  check(copiedKey?.every((byte) => byte === 0), `${phase}: copied key not cleared`);
  check(writes === (phase === 'encrypt' ? 0 : 1), `${phase}: unexpected native commit count`);
  armed = false;
  await session.unlock(password);
  const recovered = session.searchEntries(title);
  check(recovered.length === (phase === 'encrypt' ? 0 : 1), `${phase}: durable recovery mismatch`);
  if (phase !== 'encrypt') check(recovered[0].password === 'SyntheticRaceSecret9', `${phase}: secret recovery mismatch`);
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
  return results;
}

export default function NativeLifecycleProbe() {
  usePreventScreenCapture();
  const [status, setStatus] = useState('Native lifecycle probe running');
  useEffect(() => {
    void probe().then((results) => {
      console.info(`PPA_NATIVE_LIFECYCLE ${JSON.stringify({ passed: true, results })}`);
      setStatus('Native lifecycle probe PASS: 4 cases');
    }).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : 'unknown error';
      console.error(`PPA_NATIVE_LIFECYCLE ${JSON.stringify({ passed: false, message })}`);
      setStatus(`Native lifecycle probe FAIL: ${message}`);
    });
  }, []);
  return <View><Text>{status}</Text></View>;
}
