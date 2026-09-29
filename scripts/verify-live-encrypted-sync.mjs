import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { argon2Sync, createCipheriv, createDecipheriv, createHmac, randomBytes, randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const project = 'https://xszvmjziukcjsjatasst.supabase.co';
const fixtureKey = process.argv[3] === '--devices' ? 'task22-live-adapter-20260929' : process.argv[3] === '--adapter' ? 'task19-live-adapter-20260929' : 'task23-live-encrypted-sync-20260929';
let fixture;
try { fixture = JSON.parse(readFileSync(process.argv[2], 'utf8')); }
catch { throw new Error('Unable to load encrypted-sync fixture configuration.'); }
if (fixture.url !== project || fixture.fixture !== fixtureKey || fixture.users?.length !== 2 || !fixture.vaultId) throw new Error('Unexpected encrypted-sync fixture configuration.');

const aes = {
  getRandomBytesAsync: async (length) => new Uint8Array(randomBytes(length)),
  AESEncryptionKey: { import: async (bytes) => Buffer.from(bytes) },
  AESSealedData: { fromParts: (nonce, ciphertext, tag) => ({ nonce, ciphertext, tag }) },
  aesEncryptAsync: async (plaintext, key, options) => {
    const cipher = createCipheriv('aes-256-gcm', key, options.nonce.bytes);
    cipher.setAAD(options.additionalData);
    const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    const tag = cipher.getAuthTag();
    return { ciphertext: async () => new Uint8Array(ciphertext), tag: async () => new Uint8Array(tag) };
  },
  aesDecryptAsync: async (sealed, key, options) => {
    const cipher = createDecipheriv('aes-256-gcm', key, sealed.nonce);
    cipher.setAAD(options.additionalData);
    cipher.setAuthTag(sealed.tag);
    return new Uint8Array(Buffer.concat([cipher.update(sealed.ciphertext), cipher.final()]));
  },
};
const modules = new Map();
let adapterClient = null;
const clearedCredentials = new Set();
function loadVault(name) {
  if (!['crypto-v2', 'envelope-v2', 'envelope', 'schema', 'snapshot-api', 'account-mfa', 'account-devices'].includes(name)) throw new Error('Unexpected production module.');
  if (modules.has(name)) return modules.get(name);
  const filename = fileURLToPath(new URL(`../src/vault/${name}.ts`, import.meta.url));
  const compiled = ts.transpileModule(readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  const exports = {};
  modules.set(name, exports);
  const dependency = (specifier) => {
    if (specifier === './account-client') return {
      get accountClient() { return adapterClient; },
      clearAccountCredentials: async () => { clearedCredentials.add(adapterClient); },
      withAccountOperation: async (operation) => operation(),
    };
    if (specifier === 'expo-crypto') return aes;
    if (specifier === '../../modules/password-crypto/src/PasswordCryptoModule') return {
      deriveArgon2id: async (message, nonce, passes, memory, parallelism) => new Uint8Array(argon2Sync('argon2id', { message, nonce, passes, memory, parallelism, tagLength: 32 })),
    };
    if (specifier.startsWith('./')) return loadVault(specifier.slice(2));
    return require(specifier);
  };
  new Function('require', 'exports', compiled)(dependency, exports);
  return exports;
}
const { createVaultV2, openVaultV2, saveVaultV2 } = loadVault('crypto-v2');
const checks = [];
let failedCheck = null;
function check(condition, label) {
  if (!condition) { failedCheck = label; throw new Error('Verification failed.'); }
  checks.push(label);
}
function totp(secret) {
  let value = 0; let bits = 0; const bytes = [];
  for (const character of secret.toUpperCase().replace(/=+$/, '')) {
    const digit = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(character);
    if (digit < 0) throw new Error('Invalid fixture authenticator secret.');
    value = (value << 5) | digit; bits += 5;
    if (bits >= 8) { bits -= 8; bytes.push((value >>> bits) & 255); }
  }
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const hash = createHmac('sha1', Buffer.from(bytes)).update(counter).digest();
  return String((hash.readUInt32BE(hash[hash.length - 1] & 15) & 0x7fffffff) % 1000000).padStart(6, '0');
}
let capturedRequest = null;
let captureNext = false;
function client() {
  return createClient(project, fixture.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: async (input, init) => {
      const response = await fetch(input, { ...init, signal: AbortSignal.timeout(15000) });
      if (captureNext && String(input) === `${project}/rest/v1/rpc/commit_vault_snapshot`) {
        captureNext = false;
        capturedRequest = { method: init.method, path: '/rest/v1/rpc/commit_vault_snapshot', body: JSON.parse(init.body), responseStatus: response.status };
      }
      return response;
    } },
  });
}
const first = client(); const second = client(); const foreign = client();
const owned = new Set();
const enrolled = [];
const lastCodes = new Map();
async function signIn(actor, user) {
  const result = await actor.auth.signInWithPassword({ email: user.email, password: user.password });
  check(!result.error && result.data.user?.id === user.id && result.data.user?.app_metadata?.fixture === fixtureKey, 'Real password authentication confirms an isolated fixture owner');
  owned.add(actor);
}
async function enroll(actor, name) {
  const result = await actor.auth.mfa.enroll({ factorType: 'totp', friendlyName: name });
  check(!result.error && result.data?.type === 'totp', 'Supported API enrolls the isolated authenticator');
  enrolled.push({ actor, id: result.data.id });
  return result.data;
}
async function verify(actor, factor) {
  let code = totp(factor.totp.secret);
  if (lastCodes.get(factor.id) === code) {
    await new Promise((resolve) => setTimeout(resolve, 30000 - Date.now() % 30000 + 100));
    code = totp(factor.totp.secret);
  }
  lastCodes.set(factor.id, code);
  const result = await actor.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
  check(!result.error, 'Real authenticator verification succeeds');
  const assurance = await actor.auth.mfa.getAuthenticatorAssuranceLevel();
  check(!assurance.error && assurance.data.currentLevel === 'aal2', 'Provider confirms the client session has AAL2');
}
const hex = (bytes) => '\\x' + Buffer.from(bytes).toString('hex');
function bytes(value) {
  if (typeof value !== 'string' || !/^\\x(?:[0-9a-f]{2})+$/i.test(value)) throw new Error('Unexpected ciphertext response.');
  return new Uint8Array(Buffer.from(value.slice(2), 'hex'));
}
const commit = (actor, envelope, revision) => actor.rpc('commit_vault_snapshot', { p_vault_id: fixture.vaultId, p_expected_revision: revision, p_envelope: hex(envelope) });
async function read(actor) {
  const result = await actor.from('vault_snapshots').select('owner_id,vault_id,revision,envelope,updated_at').eq('vault_id', fixture.vaultId);
  check(!result.error && result.data?.length === 1, 'Authenticated owner reads exactly one server snapshot');
  return result.data[0];
}
const password = randomBytes(32).toString('hex');
const now = new Date().toISOString();
const entry = {
  id: randomUUID(), kind: 'login', title: 'Task23TitleSentinel', username: 'Task23UsernameSentinel', password: 'Task23CredentialSentinel',
  url: 'https://task23.example.invalid', notes: 'Task23NotesSentinel', folder: 'Task23FolderSentinel', tags: ['Task23TagSentinel'], favorite: false, createdUtc: now, updatedUtc: now,
};
const payload = { schemaVersion: 1, vaultId: fixture.vaultId, createdUtc: now, updatedUtc: now, settings: { idleLockMinutes: 5 }, entries: [entry] };
let created; let opened;
async function verifyAppAdapter() {
  const api = loadVault('snapshot-api');
  const use = async (actor, operation) => {
    adapterClient = actor;
    try { return await operation(); }
    finally { adapterClient = null; }
  };
  const read = (actor) => use(actor, () => api.readRemoteSnapshot(AbortSignal.timeout(15000)));
  const write = (actor, revision, envelope) => use(actor, () => api.writeRemoteSnapshot(revision, envelope, AbortSignal.timeout(15000)));
  const denied = async (operation, errorType, label) => {
    let caught;
    try { await operation(); } catch (error) { caught = error; }
    check(caught instanceof errorType, label);
  };
  await signIn(first, fixture.users[0]);
  await denied(() => read(first), api.SnapshotMfaError, 'Production adapter denies AAL1 download');
  await denied(() => write(first, 0, created.encrypted), api.SnapshotMfaError, 'Production adapter denies AAL1 upload');
  const factor = await enroll(first, 'Task19 adapter owner');
  await verify(first, factor);
  check(await write(first, 0, created.encrypted) === 1, 'Production adapter commits real ciphertext at revision one');
  await signIn(second, fixture.users[0]);
  await verify(second, factor);
  const downloaded = await read(second);
  check(downloaded?.vaultId === fixture.vaultId && downloaded.revision === 1 && Buffer.from(downloaded.envelope).equals(Buffer.from(created.encrypted)), 'Production adapter validates and decodes the exact owner snapshot');
  opened = await openVaultV2(downloaded.envelope, password);
  check(JSON.stringify(opened.payload) === JSON.stringify(payload), 'Adapter download authenticates and decrypts the original synthetic credential');
  const updated = { ...opened.payload, entries: [{ ...entry, password: 'Task19AdapterUpdatedCredentialSentinel' }] };
  const winning = await saveVaultV2(updated, opened.key, downloaded.envelope);
  check(await write(second, 1, winning) === 2, 'Production adapter commits the second-client encrypted update');
  const candidate = created.encrypted.slice();
  await denied(() => write(first, 1, candidate), api.SnapshotConflictError, 'Production adapter maps a real stale revision to SnapshotConflictError');
  check(Buffer.from(candidate).equals(Buffer.from(created.encrypted)), 'Adapter conflict leaves the local encrypted candidate unchanged');
  const remote = await read(first);
  check(remote?.revision === 2 && Buffer.from(remote.envelope).equals(Buffer.from(winning)), 'Adapter conflict preserves the winning remote ciphertext');
  const reopened = await openVaultV2(remote.envelope, password);
  try { check(JSON.stringify(reopened.payload) === JSON.stringify(updated), 'Winning adapter download authenticates and decrypts the updated credential'); }
  finally { reopened.key.fill(0); }
  await signIn(foreign, fixture.users[1]);
  const foreignFactor = await enroll(foreign, 'Task19 adapter foreign');
  await verify(foreign, foreignFactor);
  check(await read(foreign) === null, 'Production adapter returns no owner snapshot to another real AAL2 account');
  await denied(() => write(foreign, 2, candidate), api.SnapshotConflictError, 'Production adapter cannot overwrite a foreign-owner revision');
  const intact = await read(first);
  check(intact?.revision === 2 && Buffer.from(intact.envelope).equals(Buffer.from(winning)), 'Foreign adapter requests preserve the owner ciphertext');
  const revoke = await first.auth.signOut({ scope: 'others' });
  check(!revoke.error, 'Supported provider logout revokes the second owner session');
  await denied(() => read(second), api.SnapshotSessionRevokedError, 'Production adapter maps the next revoked-session download to SnapshotSessionRevokedError');
  await denied(() => write(second, 2, winning), api.SnapshotSessionRevokedError, 'Production adapter maps the next revoked-session upload to SnapshotSessionRevokedError');
  const retained = await read(first);
  check(retained?.revision === 2 && Buffer.from(retained.envelope).equals(Buffer.from(winning)), 'Other-session revocation preserves current-session access and encrypted data');
  check(await read(foreign) === null, 'Owner session revocation preserves the separate-account session');
  const evidence = { result: 'PASS', recordedAt: new Date().toISOString(), fixture: fixtureKey, runtime: process.version, boundary: 'Production snapshot-api and envelope modules; account client supplied by isolated real SDK sessions; Node native-crypto adapters', checks };
  writeFileSync(new URL('../docs/task19-live-adapter-capture.json', import.meta.url), JSON.stringify(evidence, null, 2) + '\n', { flag: 'wx' });
}
async function verifyDeviceAdapter() {
  const devices = loadVault('account-devices');
  const snapshots = loadVault('snapshot-api');
  const use = async (actor, operation) => {
    adapterClient = actor;
    try { return await operation(); }
    finally { adapterClient = null; }
  };
  const signal = () => AbortSignal.timeout(15000);
  const list = (actor, owner) => use(actor, () => devices.listDeviceSessions(owner.id, signal(), () => {}));
  const read = (actor) => use(actor, () => snapshots.readRemoteSnapshot(signal()));
  const denied = async (operation, errorType, label) => {
    let caught;
    try { await operation(); } catch (error) { caught = error; }
    check(caught instanceof errorType, label);
  };
  const freshCode = async (factor) => {
    let code = totp(factor.totp.secret);
    if (lastCodes.get(factor.id) === code) {
      await new Promise((resolve) => setTimeout(resolve, 30000 - Date.now() % 30000 + 100));
      code = totp(factor.totp.secret);
    }
    lastCodes.set(factor.id, code);
    return code;
  };
  const owner = fixture.users[0]; const other = fixture.users[1];
  await signIn(first, owner);
  const factor = await enroll(first, 'Task22 real owner');
  await verify(first, factor);
  await signIn(second, owner);
  await verify(second, factor);
  await signIn(foreign, other);
  const foreignFactor = await enroll(foreign, 'Task22 real foreign');
  await verify(foreign, foreignFactor);
  check(await use(first, () => snapshots.writeRemoteSnapshot(0, created.encrypted, signal())) === 1, 'Production adapter stores genuine owner ciphertext before device revocation');
  const ownerDevices = await list(first, owner);
  const secondDevices = await list(second, owner);
  const target = secondDevices.find((device) => device.current);
  check(ownerDevices.length === 2 && target && ownerDevices.some((device) => device.id === target.id && !device.current), 'Production device adapter lists both owner sessions with distinct current markers');
  const otherDevices = await list(foreign, other);
  check(otherDevices.length === 1 && otherDevices[0].current && !ownerDevices.some((device) => device.id === otherDevices[0].id), 'Separate real AAL2 account lists only its own device');
  let currentCallback = false;
  const revoke = async (selection) => use(first, () => devices.revokeDeviceSessions(owner.id, owner.email, owner.password, awaitableCode, factor.id, selection, signal(), () => {}, () => { currentCallback = true; created.key.fill(0); }));
  let awaitableCode = await freshCode(factor);
  const selected = await revoke({ ...target, current: false });
  check(selected.count === 1 && !selected.current && !currentCallback && !clearedCredentials.has(first), 'Real recent password and TOTP authentication permit selected-device revocation without clearing current credentials');
  await denied(() => read(second), snapshots.SnapshotSessionRevokedError, 'Selected-device revocation denies the next production snapshot download');
  await denied(() => use(second, () => snapshots.writeRemoteSnapshot(1, created.encrypted, signal())), snapshots.SnapshotSessionRevokedError, 'Selected-device revocation denies the next production snapshot upload');
  const refreshSelected = await second.auth.refreshSession();
  check(!!refreshSelected.error && refreshSelected.error.status === 400, 'Selected-device revocation rejects the real refresh credential');
  const copySession = async () => {
    const session = await first.auth.getSession();
    check(!session.error && !!session.data.session, 'Current owner session can be retained for a next-access check');
    const actor = client();
    const copied = await actor.auth.setSession({ access_token: session.data.session.access_token, refresh_token: session.data.session.refresh_token });
    check(!copied.error && copied.data.user?.id === owner.id && copied.data.user.app_metadata?.fixture === fixtureKey, 'Retained access and refresh credentials identify the isolated owner');
    owned.add(actor);
    return actor;
  };
  const previous = await copySession();
  awaitableCode = await freshCode(factor);
  const others = await revoke(null);
  check(others.count >= 2 && !others.current && !currentCallback, 'Production device adapter revokes other owner sessions after genuine reauthentication');
  const onlyCurrent = await list(first, owner);
  check(onlyCurrent.length === 1 && onlyCurrent[0].current, 'Other-device revocation retains only the fresh current owner session');
  await denied(() => read(previous), snapshots.SnapshotSessionRevokedError, 'Other-device revocation denies retained real access credentials');
  const refreshOthers = await previous.auth.refreshSession();
  check(!!refreshOthers.error && refreshOthers.error.status === 400, 'Other-device revocation rejects retained real refresh credentials');
  const beforeCurrent = await copySession();
  awaitableCode = await freshCode(factor);
  const current = await revoke(onlyCurrent[0]);
  check(current.count === 2 && current.current && currentCallback, 'Current-device selection revokes both its selected session and the fresh reauthentication session');
  const local = await first.auth.getSession();
  check(!local.error && local.data.session === null && clearedCredentials.has(first), 'Confirmed current revocation clears SDK session and invokes the credential-clear boundary');
  await denied(() => read(beforeCurrent), snapshots.SnapshotSessionRevokedError, 'Current-device revocation denies the selected real access credential');
  const refreshCurrent = await beforeCurrent.auth.refreshSession();
  check(!!refreshCurrent.error && refreshCurrent.error.status === 400, 'Current-device revocation rejects the selected real refresh credential');
  check((await list(foreign, other)).length === 1 && await read(foreign) === null, 'All owner revocation scopes preserve the separate-account session and isolation');
  await signIn(first, owner);
  await verify(first, factor);
  const preserved = await read(first);
  check(preserved?.revision === 1 && Buffer.from(preserved.envelope).equals(Buffer.from(created.encrypted)), 'Reauthentication after all-device revocation recovers unchanged owner ciphertext');
  writeFileSync(new URL('../docs/task22-real-auth-adapter-capture.json', import.meta.url), JSON.stringify({ result: 'PASS', recordedAt: new Date().toISOString(), fixture: fixtureKey, runtime: process.version, boundary: 'Production device, recent-MFA and snapshot adapters; isolated SDK clients; queue and credential-store boundaries supplied by test bindings', checks }, null, 2) + '\n', { flag: 'wx' });
}
try {
  created = await createVaultV2(payload, password, { iterations: 2, memoryKiB: 19456, parallelism: 1 });
  if (process.argv[3] === '--devices') {
    await verifyDeviceAdapter();
  } else if (process.argv[3] === '--adapter') {
    await verifyAppAdapter();
  } else {
  await signIn(first, fixture.users[0]);
  const factor = await enroll(first, 'Task23 owner fixture');
  await verify(first, factor);
  await signIn(second, fixture.users[0]);
  await verify(second, factor);
  await signIn(foreign, fixture.users[1]);
  const foreignFactor = await enroll(foreign, 'Task23 foreign fixture');
  await verify(foreign, foreignFactor);
  captureNext = true;
  const upload = await commit(first, created.encrypted, 0);
  check(!upload.error && upload.data === 1, 'First authenticated client commits a real encrypted credential at revision one');
  const original = await read(second);
  check(original.owner_id === fixture.users[0].id && original.revision === 1 && original.envelope === hex(created.encrypted), 'Second client receives exactly the committed owner ciphertext');
  opened = await openVaultV2(bytes(original.envelope), password);
  check(JSON.stringify(opened.payload) === JSON.stringify(payload), 'Second client authenticates and decrypts the original synthetic credential');
  const updated = { ...opened.payload, entries: [{ ...entry, password: 'Task23UpdatedCredentialSentinel' }] };
  const secondBytes = await saveVaultV2(updated, opened.key, bytes(original.envelope));
  const update = await commit(second, secondBytes, 1);
  check(!update.error && update.data === 2, 'Second client commits an authenticated encrypted update at revision two');
  const stalePayload = { ...payload, entries: [{ ...entry, notes: 'Task23UnsavedLocalSentinel' }] };
  const staleBytes = await saveVaultV2(stalePayload, created.key, created.encrypted);
  const staleCopy = staleBytes.slice();
  const conflict = await commit(first, staleBytes, 1);
  check(conflict.error?.code === 'PT409', 'Stale first-client revision is rejected with a conflict');
  check(Buffer.from(staleBytes).equals(Buffer.from(staleCopy)), 'Rejected upload preserves the first client encrypted candidate');
  const final = await read(first);
  check(final.revision === 2 && final.envelope === hex(secondBytes), 'Conflict preserves the winning remote ciphertext and revision');
  const reopened = await openVaultV2(bytes(final.envelope), password);
  try { check(JSON.stringify(reopened.payload) === JSON.stringify(updated), 'First client authenticates and decrypts the winning remote update'); }
  finally { reopened.key.fill(0); }
  const hidden = await foreign.from('vault_snapshots').select('owner_id,envelope').eq('vault_id', fixture.vaultId);
  check(!hidden.error && hidden.data?.length === 0, 'Another real AAL2 account cannot read the owner ciphertext');
  const denied = await commit(foreign, staleBytes, 2);
  check(denied.error?.code === 'PT409', 'Another account cannot use the owner revision to overwrite its snapshot');
  const preserved = await read(first);
  check(preserved.revision === 2 && preserved.envelope === final.envelope, 'Cross-account denial preserves the owner ciphertext');
  check(capturedRequest?.responseStatus === 200 && capturedRequest.body.p_envelope === original.envelope && Object.keys(capturedRequest.body).sort().join(',') === 'p_envelope,p_expected_revision,p_vault_id', 'Observed sync request contains only ciphertext, vault ID and expected revision');
  const capture = { result: 'PASS', recordedAt: new Date().toISOString(), fixture: fixtureKey, runtime: process.version, cryptoBoundary: 'Production TypeScript envelope functions; Node Argon2id/AES-GCM adapters replace native bridges', request: capturedRequest, initialServerRecord: original, finalServerRecord: final, checks };
  const serialized = JSON.stringify(capture, null, 2);
  check(!Object.values(entry).filter((value) => typeof value === 'string' && value.startsWith('Task23')).concat(entry.tags, updated.entries[0].password, stalePayload.entries[0].notes).some((value) => serialized.includes(value)), 'Captured request and server records expose no synthetic credential or label sentinels');
  writeFileSync(new URL('../docs/task23-ciphertext-capture.json', import.meta.url), JSON.stringify({ ...capture, checks }, null, 2) + '\n', { flag: 'wx' });
  }
  console.log(JSON.stringify({ result: 'PASS', fixture: fixtureKey, checks }, null, 2));
} catch {
  console.log(JSON.stringify({ result: 'FAIL', fixture: fixtureKey, failedCheck: failedCheck ?? 'Request could not be completed', completedChecks: checks.length }));
  process.exitCode = 1;
} finally {
  created?.key.fill(0); opened?.key.fill(0);
  for (const factor of enrolled) if (owned.has(factor.actor)) await factor.actor.auth.mfa.unenroll({ factorId: factor.id }).catch(() => {});
  for (const actor of owned) await actor.auth.signOut({ scope: 'global' }).catch(() => {});
}
