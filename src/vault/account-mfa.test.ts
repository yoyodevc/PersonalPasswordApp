import { accountClient } from './account-client';
import { enrollTotp, readTotpState, verifyTotp } from './account-mfa';

jest.mock('./account-client', () => ({
  withAccountOperation: (operation: () => Promise<unknown>) => operation(),
  accountClient: { auth: { getUser: jest.fn(), signInWithPassword: jest.fn(), mfa: {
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
