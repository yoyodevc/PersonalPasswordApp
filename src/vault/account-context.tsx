import { createContext, useContext, useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { AppState } from 'react-native';
import { accountClient, clearAccountCredentials, withAccountOperation } from './account-client';
import { useVaultSession } from './session-context';

type AccountUser = { id: string; email?: string };
type AccountValue = {
  status: 'starting' | 'unconfigured' | 'signed-out' | 'signed-in';
  user: AccountUser | null;
  busy: boolean;
  error: string | null;
  message: string | null;
  signIn(email: string, accountPassword: string): Promise<void>;
  signUp(email: string, accountPassword: string): Promise<void>;
  signOut(): Promise<void>;
};
const AccountContext = createContext<AccountValue | null>(null);

export function AccountProvider({ children }: PropsWithChildren) {
  const { lock } = useVaultSession();
  const lockVault = useRef(lock);
  lockVault.current = lock;
  const [status, setStatus] = useState<AccountValue['status']>(accountClient ? 'starting' : 'unconfigured');
  const [user, setUser] = useState<AccountUser | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const generation = useRef(0);
  const pending = useRef(false);
  useEffect(() => {
    const client = accountClient;
    if (!client) return;
    const current = ++generation.current;
    const { data: { subscription } } = client.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        generation.current += 1;
        lockVault.current();
        setUser(null);
        setStatus('signed-out');
      } else if (event !== 'INITIAL_SESSION' && session) {
        setUser({ id: session.user.id, email: session.user.email });
        setStatus('signed-in');
      }
    });
    if (AppState.currentState === 'active') client.auth.startAutoRefresh();
    void (async () => {
      try {
        const restored = await client.auth.getSession();
        if (generation.current !== current) return;
        if (restored.error || !restored.data.session) {
          setStatus('signed-out');
          if (restored.error) {
            setError('Unable to restore the account session. Sign in again.');
            if ([400, 401, 403].includes(restored.error.status ?? 0)) {
              lockVault.current();
              await clearAccountCredentials();
            }
          }
          return;
        }
        const validated = await client.auth.getUser();
        if (generation.current !== current) return;
        if (validated.error || !validated.data.user) {
          setStatus('signed-out');
          setError('Unable to validate the account session. Sign in again.');
          if ([400, 401, 403].includes(validated.error?.status ?? 0)) {
            lockVault.current();
            await clearAccountCredentials();
          }
          return;
        }
        setUser({ id: validated.data.user.id, email: validated.data.user.email });
        setStatus('signed-in');
      } catch {
        if (generation.current === current) {
          setStatus('signed-out');
          setError('Unable to restore the account session. Sign in again.');
        }
      }
    })();
    return () => {
      generation.current += 1;
      subscription.unsubscribe();
      client.auth.stopAutoRefresh();
    };
  }, []);

  const authenticate = async (email: string, accountPassword: string, create: boolean) => {
    if (!accountClient || pending.current) return;
    pending.current = true;
    setBusy(true);
    setError(null);
    setMessage(null);
    const current = ++generation.current;
    try {
      const credentials = { email: email.trim(), password: accountPassword };
      const result = await withAccountOperation(() => create ? accountClient!.auth.signUp(credentials) : accountClient!.auth.signInWithPassword(credentials));
      if (generation.current !== current) return;
      if (result.error) throw new Error('account authentication failed');
      if (result.data.session && result.data.user) {
        setUser({ id: result.data.user.id, email: result.data.user.email });
        setStatus('signed-in');
      } else {
        setUser(null);
        setStatus('signed-out');
        setMessage('Check your email to confirm your account, then sign in.');
      }
    } catch {
      if (generation.current === current) setError(create ? 'Unable to create the account. Check your details and try again.' : 'Unable to sign in. Check your account email and password.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  const signOut = async () => {
    if (!accountClient || pending.current) return;
    lockVault.current();
    generation.current += 1;
    pending.current = true;
    setBusy(true);
    setUser(null);
    setStatus('signed-out');
    setError(null);
    setMessage(null);
    accountClient.auth.stopAutoRefresh();
    try {
      await withAccountOperation(async () => {
        try {
          const result = await accountClient!.auth.signOut({ scope: 'local' });
          if (result.error) throw result.error;
        } catch {
          setMessage('Signed out on this device. Server revocation could not be confirmed.');
        }
        await clearAccountCredentials();
      });
    } catch {
      setError('Unable to finish clearing account credentials. Your vault is locked. Try signing out again.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  return <AccountContext.Provider value={{ status, user, busy, error, message, signIn: (email, password) => authenticate(email, password, false), signUp: (email, password) => authenticate(email, password, true), signOut }}>{children}</AccountContext.Provider>;
}

export function useAccount() {
  const value = useContext(AccountContext);
  if (!value) throw new Error('AccountProvider is missing');
  return value;
}
