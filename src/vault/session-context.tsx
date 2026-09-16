import { createContext, useContext, useEffect, useState, type PropsWithChildren } from 'react';

import { VaultSession, type SessionSnapshot } from './session';
import { sessionDependencies } from './session-runtime';

type SessionContextValue = {
  snapshot: SessionSnapshot;
  busy: boolean;
  error: string | null;
  create(password: string, confirmation: string): Promise<void>;
  unlock(password: string): Promise<void>;
  lock(): void;
};

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: PropsWithChildren) {
  const [session] = useState(() => new VaultSession(sessionDependencies));
  const [snapshot, setSnapshot] = useState<SessionSnapshot>(session.snapshot());
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    session.start()
      .catch(() => setError('Unable to read vault'))
      .finally(() => {
        setSnapshot(session.snapshot());
        setBusy(false);
      });
  }, [session]);

  const run = async (operation: () => Promise<void>, message: string) => {
    setBusy(true);
    setError(null);
    try {
      await operation();
      setSnapshot(session.snapshot());
    } catch (caught) {
      setError(caught instanceof Error && caught.message.includes('match') ? 'Passwords do not match' : message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <SessionContext.Provider
      value={{
        snapshot,
        busy,
        error,
        create: (password, confirmation) => run(() => session.create(password, confirmation), 'Unable to create vault'),
        unlock: (password) => run(() => session.unlock(password), 'Unable to unlock vault'),
        lock: () => {
          session.lock();
          setSnapshot(session.snapshot());
          setError(null);
        },
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useVaultSession(): SessionContextValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('SessionProvider missing');
  return value;
}
