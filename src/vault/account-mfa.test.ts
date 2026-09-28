import { accountClient } from './account-client';
import { confirmTotpReplacement, enrollTotp, readTotpState, removeTotp, replaceTotp, verifyTotp } from './account-mfa';

jest.mock('./account-client', () => ({
  clearAccountCredentials: jest.fn().mockResolvedValue(undefined),
  withAccountOperation: (operation: () => Promise<unknown>) => operation(),
  accountClient: { auth: { getUser: jest.fn(), signInWithPassword: jest.fn(), refreshSession: jest.fn(), signOut: jest.fn(), mfa: {
    listFactors: jest.fn(), getAuthenticatorAssuranceLevel: jest.fn(), enroll: jest.fn(), unenroll: jest.fn(), challenge: jest.fn(), verify: jest.fn(),
  } } },
}));
const auth = accountClient!.auth;
const ensure = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  (auth.getUser as jest.Mock).mockResolvedValue({ data: { user: { id: 'owner' } }, error: null });
  (auth.signInWithPassword as jest.Mock).mockResolvedValue({ data: { user: { id: 'owner' } }, error: null });
  (auth.mfa.listFactors as jest.Mock).mockResolvedValue({ data: { totp: [], all: [] }, error: null });
  (auth.mfa.getAuthenticatorAssuranceLevel as jest.Mock).mockResolvedValue({ data: { currentLevel: 'aal1' }, error: null });
  (auth.mfa.enroll as jest.Mock).mockResolvedValue({ data: { type: 'totp', id: 'factor', totp: { secret: 'SyntheticSetupOnly' } }, error: null });
  (auth.mfa.unenroll as jest.Mock).mockResolvedValue({ error: null });
  (auth.mfa.challenge as jest.Mock).mockResolvedValue({ data: { id: 'challenge' }, error: null });
  (auth.mfa.verify as jest.Mock).mockResolvedValue({ error: null });
  (auth.refreshSession as jest.Mock).mockResolvedValue({ error: null });
  (auth.signOut as jest.Mock).mockResolvedValue({ error: null });
});

it('authenticator removal denies AAL1 and requires fresh password plus MFA before unenrolling', async () => {
  const lock = jest.fn();
  await expect(removeTotp('owner', 'synthetic@example.invalid', 'AccountPasswordOnly21!', '123456', 'old', ensure, lock)).rejects.toThrow('Verify account MFA first');
  expect(auth.mfa.unenroll).not.toHaveBeenCalled();
  (auth.mfa.getAuthenticatorAssuranceLevel as jest.Mock).mockResolvedValue({ data: { currentLevel: 'aal2' }, error: null });
  (auth.signInWithPassword as jest.Mock).mockResolvedValueOnce({ data: {}, error: { code: 'invalid_credentials' } });
  await expect(removeTotp('owner', 'synthetic@example.invalid', 'wrong', '123456', 'old', ensure, lock)).rejects.toThrow();
  expect(auth.mfa.unenroll).not.toHaveBeenCalled();
  await removeTotp('owner', 'synthetic@example.invalid', 'AccountPasswordOnly21!', '123456', 'old', ensure, lock);
  expect((auth.mfa.verify as jest.Mock).mock.invocationCallOrder.at(-1)).toBeLessThan((auth.mfa.unenroll as jest.Mock).mock.invocationCallOrder[0]);
  expect(auth.mfa.unenroll).toHaveBeenCalledWith({ factorId: 'old' });
  expect(lock).toHaveBeenCalled();
  expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
});

it('authenticator replacement retains old until new verification and denies the old factor after replacement', async () => {
  (auth.mfa.getAuthenticatorAssuranceLevel as jest.Mock).mockResolvedValue({ data: { currentLevel: 'aal2' }, error: null });
  let oldPresent = true;
  let newVerified = false;
  (auth.mfa.listFactors as jest.Mock).mockImplementation(async () => ({ data: { all: [], totp: [...(oldPresent ? [{ id: 'old', friendly_name: 'Old' }] : []), ...(newVerified ? [{ id: 'factor', friendly_name: 'New' }] : [])] }, error: null }));
  const setup = await replaceTotp('owner', 'synthetic@example.invalid', 'AccountPasswordOnly21!', '123456', 'old', ensure);
  expect(setup.replaces).toBe('old');
  expect(auth.mfa.unenroll).not.toHaveBeenCalled();
  (auth.mfa.verify as jest.Mock).mockResolvedValueOnce({ error: { code: 'mfa_verification_failed' } });
  await expect(confirmTotpReplacement('owner', setup, '111111', ensure)).rejects.toThrow();
  expect(auth.mfa.unenroll).not.toHaveBeenCalled();
  (auth.mfa.verify as jest.Mock).mockImplementation(async () => { newVerified = true; return { error: null }; });
  (auth.mfa.unenroll as jest.Mock).mockImplementation(async () => { oldPresent = false; return { error: null }; });
  await confirmTotpReplacement('owner', setup, '654321', ensure);
  expect(auth.mfa.unenroll).toHaveBeenCalledWith({ factorId: 'old' });
  expect(auth.refreshSession).toHaveBeenCalled();
  (auth.mfa.challenge as jest.Mock).mockImplementation(async ({ factorId }) => factorId === 'old' ? { error: { code: 'mfa_factor_not_found' } } : { data: { id: 'challenge' }, error: null });
  await expect(verifyTotp('owner', 'old', '123456', ensure)).rejects.toThrow('challenge');
});

it('replacement preserves the old factor when reauthentication expires during factor inspection', async () => {
  const clock = jest.spyOn(Date, 'now').mockReturnValue(1000);
  (auth.mfa.getAuthenticatorAssuranceLevel as jest.Mock).mockResolvedValue({ data: { currentLevel: 'aal2' }, error: null });
  (auth.mfa.listFactors as jest.Mock).mockImplementation(async () => {
    clock.mockReturnValue(3001);
    return { data: { all: [], totp: [{ id: 'new' }, { id: 'old' }] }, error: null };
  });
  try {
    await expect(confirmTotpReplacement('owner', { id: 'new', replaces: 'old', expiresAt: 2000 }, '123456', ensure)).rejects.toThrow('reauthentication expired');
    expect(auth.mfa.unenroll).not.toHaveBeenCalled();
  } finally { clock.mockRestore(); }
});

it('requires fresh primary authentication before enrollment, discards only incomplete TOTP, and does not activate it', async () => {
  (auth.mfa.listFactors as jest.Mock).mockResolvedValue({ data: { totp: [], all: [{ id: 'interrupted', factor_type: 'totp', status: 'unverified' }] }, error: null });
  const setup = await enrollTotp('owner', 'synthetic@example.invalid', 'AccountPasswordOnly20!', ensure);
  expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: 'synthetic@example.invalid', password: 'AccountPasswordOnly20!' });
  expect((auth.signInWithPassword as jest.Mock).mock.invocationCallOrder[0]).toBeLessThan((auth.mfa.enroll as jest.Mock).mock.invocationCallOrder[0]);
  expect(auth.mfa.unenroll).toHaveBeenCalledWith({ factorId: 'interrupted' });
  expect(setup).toMatchObject({ id: 'factor', secret: 'SyntheticSetupOnly' });
  expect(setup.expiresAt).toBeGreaterThan(Date.now());
  expect(auth.mfa.verify).not.toHaveBeenCalled();
});

it('does not enroll after failed password verification or interrupted ownership', async () => {
  (auth.signInWithPassword as jest.Mock).mockResolvedValue({ data: {}, error: { message: 'private server details' } });
  await expect(enrollTotp('owner', 'synthetic@example.invalid', 'wrong', ensure)).rejects.toThrow('Account password verification failed');
  expect(auth.mfa.enroll).not.toHaveBeenCalled();
  await expect(readTotpState('different-owner', ensure)).rejects.toThrow('same account');
  expect(auth.mfa.listFactors).not.toHaveBeenCalled();
});

it('does not extend recent primary authentication when enrollment takes too long', async () => {
  const clock = jest.spyOn(Date, 'now').mockReturnValue(1000);
  (auth.mfa.enroll as jest.Mock).mockImplementation(async () => {
    clock.mockReturnValue(301001);
    return { data: { type: 'totp', id: 'factor', totp: { secret: 'SyntheticSetupOnly' } }, error: null };
  });
  try {
    await expect(enrollTotp('owner', 'synthetic@example.invalid', 'AccountPasswordOnly20!', ensure)).rejects.toThrow('Unable to start');
  } finally { clock.mockRestore(); }
});

it.each(['mfa_verification_failed', 'mfa_challenge_expired', 'over_request_rate_limit'])('requires server verification and AAL2, rejecting %s', async (code) => {
  (auth.mfa.verify as jest.Mock).mockResolvedValue({ error: { code } });
  await expect(verifyTotp('owner', 'factor', '123456', ensure)).rejects.toThrow('Code verification failed');
  expect(auth.mfa.verify).toHaveBeenCalledWith({ factorId: 'factor', challengeId: 'challenge', code: '123456' });
  (auth.mfa.verify as jest.Mock).mockResolvedValue({ error: null });
  await expect(verifyTotp('owner', 'factor', '123456', ensure)).rejects.toThrow('could not be confirmed');
  (auth.mfa.getAuthenticatorAssuranceLevel as jest.Mock).mockResolvedValue({ data: { currentLevel: 'aal2' }, error: null });
  await expect(verifyTotp('owner', 'factor', '654321', ensure)).resolves.toBeUndefined();
});
