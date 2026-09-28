import { readFileSync } from 'node:fs';
import { createHmac } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

let fixture;
try { fixture = JSON.parse(readFileSync(process.argv[2], 'utf8')); }
catch { throw new Error('Unable to load MFA fixture configuration.'); }
const project = 'https://xszvmjziukcjsjatasst.supabase.co';
const fixtureKey = process.argv[3] === '--management' ? 'task21-live-mfa-20260928' : 'task20-live-mfa-20260928';
if (fixture.url !== project || fixture.fixture !== fixtureKey || !fixture.user?.id || !fixture.user?.email || !fixture.user?.password) throw new Error('Unexpected MFA fixture configuration.');
const client = createClient(project, fixture.publishableKey, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(15000) }) },
});
const checks = [];
let failedCheck = null;
let failureCode = null;
let ownsFixture = false;
const factors = [];
function check(condition, label, error) {
  if (!condition) {
    failedCheck = label;
    failureCode = typeof error?.code === 'string' && /^[a-z0-9_]{1,80}$/.test(error.code) ? error.code : null;
    throw new Error('Verification failed.');
  }
  checks.push(label);
}
function totp(secret, milliseconds = Date.now()) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let value = 0; let bits = 0; const bytes = [];
  for (const character of secret.toUpperCase().replace(/=+$/, '')) {
    const digit = alphabet.indexOf(character);
    if (digit < 0) throw new Error('Invalid fixture authenticator secret.');
    value = (value << 5) | digit;
    bits += 5;
    if (bits >= 8) { bits -= 8; bytes.push((value >>> bits) & 255); }
  }
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(milliseconds / 30000)));
  const hash = createHmac('sha1', Buffer.from(bytes)).update(counter).digest();
  const offset = hash[hash.length - 1] & 15;
  return String((hash.readUInt32BE(offset) & 0x7fffffff) % 1000000).padStart(6, '0');
}

async function verifyExistingSnapshotAal1() {
  const primary = await client.auth.signInWithPassword({ email: fixture.user.email, password: fixture.user.password });
  check(!primary.error && primary.data.user?.id === fixture.user.id && primary.data.user?.app_metadata?.fixture === fixtureKey, 'Fresh password session belongs to the isolated fixture', primary.error);
  ownsFixture = true;
  const assurance = await client.auth.mfa.getAuthenticatorAssuranceLevel();
  check(!assurance.error && assurance.data.currentLevel === 'aal1', 'Fresh password session has not completed MFA', assurance.error);
  const read = await client.from('vault_snapshots').select('revision').eq('vault_id', fixture.vaultId);
  check(!read.error && read.data?.length === 0, 'Real AAL1 credentials cannot read the known existing owner snapshot', read.error);
  const write = await client.rpc('commit_vault_snapshot', { p_vault_id: fixture.vaultId, p_expected_revision: 1, p_envelope: '\\x5050564c54303032' + '5a'.repeat(144) });
  check(write.error?.code === 'PT403', 'Real AAL1 credentials cannot modify the known existing owner snapshot', write.error);
}

async function verifyManagement() {
  const passwordSignIn = async () => {
    const result = await client.auth.signInWithPassword({ email: fixture.user.email, password: fixture.user.password });
    check(!result.error && result.data.user?.id === fixture.user.id && result.data.user?.app_metadata?.fixture === fixtureKey, 'Password authentication confirms the isolated management owner', result.error);
    ownsFixture = true;
  };
  const lastCodes = new Map();
  const verifyFactor = async (factor) => {
    let code = totp(factor.totp.secret);
    if (lastCodes.get(factor.id) === code) {
      await new Promise((resolve) => setTimeout(resolve, 30000 - Date.now() % 30000 + 100));
      code = totp(factor.totp.secret);
    }
    lastCodes.set(factor.id, code);
    const result = await client.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
    check(!result.error, 'Current factor verifies with a fresh authenticator code', result.error);
  };
  const enroll = async (name) => {
    const result = await client.auth.mfa.enroll({ factorType: 'totp', friendlyName: name });
    check(!result.error && result.data?.type === 'totp', 'Supported API creates the management enrollment', result.error);
    factors.push(result.data.id);
    return result.data;
  };
  await passwordSignIn();
  const original = await enroll('Task21 original fixture');
  await verifyFactor(original);
  await passwordSignIn();
  const denied = await client.auth.mfa.unenroll({ factorId: original.id });
  check(!!denied.error, 'AAL1 cannot remove the existing verified factor', denied.error);
  const retained = await client.auth.mfa.listFactors();
  check(!retained.error && retained.data.totp.some((factor) => factor.id === original.id), 'Denied removal preserves the original factor', retained.error);
  await verifyFactor(original);
  const interrupted = await enroll('Task21 interrupted fixture');
  const pending = await client.auth.mfa.listFactors();
  check(!pending.error && pending.data.totp.some((factor) => factor.id === original.id) && pending.data.all.some((factor) => factor.id === interrupted.id && factor.status === 'unverified'), 'Interrupted replacement keeps the original verified and the candidate unverified', pending.error);
  const discard = await client.auth.mfa.unenroll({ factorId: interrupted.id });
  check(!discard.error, 'Interrupted replacement is discarded through the supported API', discard.error);
  const replacement = await enroll('Task21 replacement fixture');
  const wrongCode = String((Number(totp(replacement.totp.secret)) + 1) % 1000000).padStart(6, '0');
  const wrong = await client.auth.mfa.challengeAndVerify({ factorId: replacement.id, code: wrongCode });
  check(wrong.error?.code === 'mfa_verification_failed', 'Incorrect replacement code is denied', wrong.error);
  const stillOriginal = await client.auth.mfa.listFactors();
  check(!stillOriginal.error && stillOriginal.data.totp.some((factor) => factor.id === original.id) && !stillOriginal.data.totp.some((factor) => factor.id === replacement.id), 'Failed candidate verification does not displace the original', stillOriginal.error);
  await verifyFactor(replacement);
  const both = await client.auth.mfa.listFactors();
  check(!both.error && [original.id, replacement.id].every((id) => both.data.totp.some((factor) => factor.id === id)), 'Both factors remain verified until explicit original removal', both.error);
  const removeOriginal = await client.auth.mfa.unenroll({ factorId: original.id });
  check(!removeOriginal.error, 'Verified replacement allows supported original-factor removal', removeOriginal.error);
  const refresh = await client.auth.refreshSession();
  check(!refresh.error, 'Account session refresh succeeds after replacement', refresh.error);
  const assurance = await client.auth.mfa.getAuthenticatorAssuranceLevel();
  check(!assurance.error && assurance.data.currentLevel === 'aal2', 'Replacement retains confirmed AAL2 after refresh', assurance.error);
  const obsolete = await client.auth.mfa.challengeAndVerify({ factorId: original.id, code: totp(original.totp.secret) });
  check(!!obsolete.error, 'The removed original factor cannot authenticate even with its current code', obsolete.error);
  await passwordSignIn();
  await verifyFactor(replacement);
  const removeReplacement = await client.auth.mfa.unenroll({ factorId: replacement.id });
  check(!removeReplacement.error, 'Fresh password and current replacement code allow final removal', removeReplacement.error);
  const empty = await client.auth.mfa.listFactors();
  check(!empty.error && empty.data.all.length === 0, 'Supported removal leaves no enrolled factors', empty.error);
  await passwordSignIn();
  const afterRemoval = await client.auth.mfa.getAuthenticatorAssuranceLevel();
  check(!afterRemoval.error && afterRemoval.data.currentLevel === 'aal1', 'Password sign-in after factor removal has only AAL1', afterRemoval.error);
  const write = await client.rpc('commit_vault_snapshot', { p_vault_id: fixture.vaultId, p_expected_revision: 0, p_envelope: '\\x5050564c54303032' + 'a5'.repeat(144) });
  check(write.error?.code === 'PT403', 'Removing MFA does not bypass the server vault-sync gate', write.error);
}

try {
  if (process.argv[3] === '--management') {
    await verifyManagement();
  } else if (process.argv[3] === '--existing-snapshot-aal1') {
    await verifyExistingSnapshotAal1();
  } else {
  const primary = await client.auth.signInWithPassword({ email: fixture.user.email, password: fixture.user.password });
  check(!primary.error && primary.data.user?.id === fixture.user.id && primary.data.user?.app_metadata?.fixture === fixtureKey, 'Real password sign-in belongs to the isolated fixture', primary.error);
  ownsFixture = true;
  const assurance = await client.auth.mfa.getAuthenticatorAssuranceLevel();
  check(!assurance.error && assurance.data.currentLevel === 'aal1', 'Password sign-in starts at AAL1', assurance.error);
  const denied = await client.rpc('commit_vault_snapshot', { p_vault_id: fixture.vaultId, p_expected_revision: 0, p_envelope: '\\x5050564c54303032' + 'a5'.repeat(144) });
  check(denied.error?.code === 'PT403', 'Live AAL1 credentials cannot upload a snapshot', denied.error);
  const before = await client.from('vault_snapshots').select('revision');
  check(!before.error && before.data?.length === 0, 'AAL1 sees no snapshot rows before enrollment', before.error);
  const interrupted = await client.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Task20 interrupted fixture' });
  check(!interrupted.error && interrupted.data?.type === 'totp', 'Supported SDK creates an unverified enrollment', interrupted.error);
  factors.push(interrupted.data.id);
  const pending = await client.auth.mfa.listFactors();
  check(!pending.error && pending.data.all.some((factor) => factor.id === interrupted.data.id && factor.status === 'unverified'), 'Interrupted enrollment remains unverified', pending.error);
  const removePending = await client.auth.mfa.unenroll({ factorId: interrupted.data.id });
  check(!removePending.error, 'Interrupted enrollment can be discarded before restarting', removePending.error);
  const enrollment = await client.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Task20 live fixture' });
  check(!enrollment.error && enrollment.data?.type === 'totp', 'Supported SDK restarts TOTP enrollment', enrollment.error);
  factors.push(enrollment.data.id);
  const secret = enrollment.data.totp.secret;
  const valid = totp(secret);
  const wrong = String((Number(valid) + 1) % 1000000).padStart(6, '0');
  const incorrect = await client.auth.mfa.challengeAndVerify({ factorId: enrollment.data.id, code: wrong });
  check(incorrect.error?.code === 'mfa_verification_failed', 'Incorrect authenticator code is rejected by the real server', incorrect.error);
  let expired = totp(secret, Date.now() - 600000);
  if (expired === totp(secret)) expired = totp(secret, Date.now() - 630000);
  const past = await client.auth.mfa.challengeAndVerify({ factorId: enrollment.data.id, code: expired });
  check(past.error?.code === 'mfa_verification_failed', 'Expired authenticator code is rejected by the real server', past.error);
  const incomplete = await client.auth.mfa.getAuthenticatorAssuranceLevel();
  check(!incomplete.error && incomplete.data.currentLevel === 'aal1', 'Failed verification leaves the session at AAL1', incomplete.error);
  const verified = await client.auth.mfa.challengeAndVerify({ factorId: enrollment.data.id, code: totp(secret) });
  check(!verified.error, 'Current authenticator code verifies through the supported SDK', verified.error);
  const complete = await client.auth.mfa.getAuthenticatorAssuranceLevel();
  check(!complete.error && complete.data.currentLevel === 'aal2', 'Successful server verification upgrades the session to AAL2', complete.error);
  const verifiedFactors = await client.auth.mfa.listFactors();
  check(!verifiedFactors.error && verifiedFactors.data.totp.some((factor) => factor.id === enrollment.data.id && factor.status === 'verified'), 'Verified factor is activated only after code confirmation', verifiedFactors.error);
  const upload = await client.rpc('commit_vault_snapshot', { p_vault_id: fixture.vaultId, p_expected_revision: 0, p_envelope: '\\x5050564c54303032' + 'a5'.repeat(144) });
  check(!upload.error && upload.data === 1, 'Live AAL2 credentials can upload the synthetic snapshot', upload.error);
  const after = await client.from('vault_snapshots').select('revision');
  check(!after.error && after.data?.length === 1 && after.data[0].revision === 1, 'Live AAL2 credentials can read the owner snapshot', after.error);
  }
  console.log(JSON.stringify({ result: 'PASS', fixture: fixtureKey, checks }, null, 2));
} catch {
  console.log(JSON.stringify({ result: 'FAIL', fixture: fixtureKey, failedCheck: failedCheck ?? 'Request could not be completed', code: failureCode, completedChecks: checks.length }));
  process.exitCode = 1;
} finally {
  if (ownsFixture) {
    for (const factorId of factors) await client.auth.mfa.unenroll({ factorId }).catch(() => {});
    await client.auth.signOut({ scope: 'global' }).catch(() => {});
  }
}
