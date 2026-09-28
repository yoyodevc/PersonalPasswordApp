import { accountClient, withAccountOperation } from './account-client';

async function ownerClient(ownerId: string, ensure: () => void) {
  ensure();
  if (!accountClient) throw new Error('Account MFA is not configured.');
  const { data, error } = await accountClient.auth.getUser();
  ensure();
  if (error || data.user?.id !== ownerId) throw new Error('Sign in to the same account again.');
  return accountClient;
}

export async function readTotpState(ownerId: string, ensure: () => void) {
  const client = await ownerClient(ownerId, ensure);
  const factors = await client.auth.mfa.listFactors();
  ensure();
  const assurance = await client.auth.mfa.getAuthenticatorAssuranceLevel();
  ensure();
  if (factors.error || assurance.error) throw new Error('Unable to load account MFA. Retry when connected.');
  return { factorId: factors.data.totp[0]?.id ?? null, verified: assurance.data.currentLevel === 'aal2' };
}

export function enrollTotp(ownerId: string, email: string, password: string, ensure: () => void) {
  return withAccountOperation(async () => {
    const client = await ownerClient(ownerId, ensure);
    const signedIn = await client.auth.signInWithPassword({ email, password });
    ensure();
    if (signedIn.error || signedIn.data.user?.id !== ownerId) throw new Error('Account password verification failed.');
    const expiresAt = Date.now() + 300_000;
    const factors = await client.auth.mfa.listFactors();
    ensure();
    if (factors.error) throw new Error('Unable to check existing authenticator setup.');
    if (factors.data.totp.length) throw new Error('An authenticator is already configured. Verify its code instead.');
    for (const factor of factors.data.all.filter((item) => item.factor_type === 'totp' && item.status === 'unverified')) {
      const discarded = await client.auth.mfa.unenroll({ factorId: factor.id });
      ensure();
      if (discarded.error) throw new Error('Unable to discard incomplete authenticator setup.');
    }
    const result = await client.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'PersonalPasswordApp' });
    ensure();
    if (result.error || result.data.type !== 'totp' || Date.now() >= expiresAt) throw new Error('Unable to start authenticator setup.');
    return { id: result.data.id, secret: result.data.totp.secret, expiresAt };
  });
}

export function verifyTotp(ownerId: string, factorId: string, code: string, ensure: () => void) {
  return withAccountOperation(async () => {
    if (!/^\d{6}$/.test(code)) throw new Error('Enter the current six-digit authenticator code.');
    const client = await ownerClient(ownerId, ensure);
    const challenge = await client.auth.mfa.challenge({ factorId });
    ensure();
    if (challenge.error) throw new Error('Unable to create a verification challenge. Retry when connected.');
    const verified = await client.auth.mfa.verify({ factorId, challengeId: challenge.data.id, code });
    ensure();
    if (verified.error) throw new Error('Code verification failed. Use the current code and retry; server limits apply.');
    const assurance = await client.auth.mfa.getAuthenticatorAssuranceLevel();
    ensure();
    if (assurance.error || assurance.data.currentLevel !== 'aal2') throw new Error('MFA verification could not be confirmed.');
  });
}
