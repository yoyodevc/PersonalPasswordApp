import { readFileSync } from 'node:fs';

let fixture;
try { fixture = JSON.parse(readFileSync(process.argv[2], 'utf8')); }
catch { throw new Error('Unable to load fixture configuration.'); }
const project = 'https://xszvmjziukcjsjatasst.supabase.co';
const fixtureKey = 'task22-auth-endpoint-20260928';
if (fixture.url !== project || fixture.fixture !== fixtureKey || !Array.isArray(fixture.sessions) || fixture.sessions.length !== 4) throw new Error('Unexpected fixture configuration.');
const key = fixture.publishableKey;
const checks = [];
const credentials = [];
let failedCheck = null;

async function request(path, body, accessToken, method = 'POST') {
  const response = await fetch(project + path, {
    method, headers: { apikey: key, ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}), 'Content-Type': 'application/json' },
    ...(method === 'GET' ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(15000),
  });
  const text = await response.text();
  return { status: response.status, ok: response.ok, data: text ? JSON.parse(text) : null };
}
function check(condition, label) {
  if (!condition) { failedCheck = label; throw new Error('Verification failed.'); }
  checks.push(label);
}
const rpc = (name, body, token) => request(`/rest/v1/rpc/${name}`, body, token);
const snapshot = (token) => request('/rest/v1/vault_snapshots?select=vault_id,revision,envelope', null, token, 'GET');

async function verifyRevoked(session, label) {
  const access = await rpc('assert_sync_session', {}, session.access);
  check(access.status === 401 && access.data?.code === 'PT401', `${label}: issued access denied on next request`);
  const rows = await snapshot(session.access);
  check(rows.ok && Array.isArray(rows.data) && rows.data.length === 0, `${label}: ciphertext read denied`);
  const write = await rpc('commit_vault_snapshot', { p_vault_id: fixture.vaultId, p_expected_revision: 1, p_envelope: envelope }, session.access);
  check(write.status === 401 && write.data?.code === 'PT401', `${label}: ciphertext write denied`);
  const refresh = await request('/auth/v1/token?grant_type=refresh_token', { refresh_token: session.refresh });
  check(refresh.status === 400 && ['refresh_token_not_found', 'session_not_found'].includes(refresh.data?.error_code), `${label}: issued refresh denied on next attempt`);
}
const envelope = '\\x5050564c54303032' + 'a5'.repeat(144);

try {
  for (const seeded of fixture.sessions) {
    const refreshed = await request('/auth/v1/token?grant_type=refresh_token', { refresh_token: seeded.token });
    check(refreshed.ok && typeof refreshed.data?.access_token === 'string' && typeof refreshed.data?.refresh_token === 'string', 'Auth issued fixture credentials');
    const claims = JSON.parse(Buffer.from(refreshed.data.access_token.split('.')[1], 'base64url').toString('utf8'));
    const user = await request('/auth/v1/user', null, refreshed.data.access_token, 'GET');
    check(user.ok && user.data?.id === seeded.owner && user.data?.app_metadata?.fixture === fixtureKey && claims.sub === seeded.owner && claims.session_id === seeded.id && claims.aal === 'aal2', 'Issued credentials belong to the isolated fixture');
    credentials.push({ ...seeded, access: refreshed.data.access_token, refresh: refreshed.data.refresh_token });
  }
  const [current, selected, other, foreign] = credentials;
  const initial = await rpc('assert_sync_session', {}, selected.access);
  check(initial.ok, 'Selected issued access accepted before revocation');
  const upload = await rpc('commit_vault_snapshot', { p_vault_id: fixture.vaultId, p_expected_revision: 0, p_envelope: envelope }, current.access);
  check(upload.ok && upload.data === 1, 'Synthetic ciphertext stored by issued owner credentials');
  const initialRead = await snapshot(selected.access);
  check(initialRead.ok && initialRead.data?.length === 1 && initialRead.data[0].envelope === envelope, 'Selected issued access reads ciphertext before revocation');
  const foreignList = await rpc('list_device_sessions', {}, foreign.access);
  check(foreignList.ok && foreignList.data?.length === 1 && foreignList.data[0].session_id === foreign.id, 'Another account cannot list owner sessions');
  const foreignRevoke = await rpc('revoke_device_sessions', { p_session_id: selected.id, p_others: false, p_include_current: false }, foreign.access);
  check(foreignRevoke.status === 404 && foreignRevoke.data?.code === 'PT404', 'Another account cannot revoke owner sessions');
  const revoked = await rpc('revoke_device_sessions', { p_session_id: selected.id, p_others: false, p_include_current: false }, current.access);
  check(revoked.ok && revoked.data?.[0]?.revoked_count === 1 && revoked.data[0].revoked_current === false, 'Selected session revoked through the deployed RPC');
  await verifyRevoked(selected, 'selected');
  const others = await rpc('revoke_device_sessions', { p_session_id: null, p_others: true, p_include_current: false }, current.access);
  check(others.ok && others.data?.[0]?.revoked_count === 1 && others.data[0].revoked_current === false, 'Other sessions revoked while current session is retained');
  await verifyRevoked(other, 'other');
  const retained = await snapshot(current.access);
  check(retained.ok && retained.data?.length === 1 && retained.data[0].revision === 1 && retained.data[0].envelope === envelope, 'Encrypted snapshot retained after device revocation');
  const currentRevoke = await rpc('revoke_device_sessions', { p_session_id: current.id, p_others: false, p_include_current: true }, current.access);
  check(currentRevoke.ok && currentRevoke.data?.[0]?.revoked_current === true, 'Current session revoked through the deployed RPC');
  await verifyRevoked(current, 'current');
  const preservedForeign = await request('/auth/v1/token?grant_type=refresh_token', { refresh_token: foreign.refresh });
  check(preservedForeign.ok, 'Foreign account refresh credentials remain valid');
  console.log(JSON.stringify({ result: 'PASS', fixture: fixtureKey, checks }, null, 2));
} catch {
  console.log(JSON.stringify({ result: 'FAIL', fixture: fixtureKey, failedCheck: failedCheck ?? 'Request could not be completed', completedChecks: checks.length }));
  process.exitCode = 1;
} finally {
  for (const session of credentials) {
    await request('/auth/v1/logout?scope=local', {}, session.access).catch(() => {});
  }
}
