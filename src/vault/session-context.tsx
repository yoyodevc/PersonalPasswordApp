import { AppState, StyleSheet, View } from 'react-native';
import { createContext, useContext, useEffect, useRef, useState, type PropsWithChildren } from 'react';

import { LifecycleLock, type LifecycleState } from './lifecycle';
import { VaultSession, type SessionSnapshot, type BackupPreview } from './session';
import { sessionDependencies } from './session-runtime';
import type { RecordInput } from './records';
import { nativeAutofill } from './native-autofill';
import { InputActivityContext } from '../ui/activity-text-input';

type SessionContextValue = {
  snapshot: SessionSnapshot;
  busy: boolean;
  error: string | null;
  pendingRestore: Uint8Array | null;
  setPendingRestore(candidate: Uint8Array | null): void;
  backupMessage: string | null;
  setBackupMessage(message: string | null): void;
  create(password: string, confirmation: string): Promise<void>;
  unlock(password: string): Promise<void>;
  changePassword(currentPassword: string, newPassword: string, confirmation: string): Promise<void>;
  exportBackup(): Promise<Uint8Array>;
  previewBackup(password: string, candidate: Uint8Array): Promise<BackupPreview | undefined>;
  restoreBackup(password: string, candidate: Uint8Array): Promise<void>;
  restoreSyncedSnapshot(password: string, candidate: Uint8Array, expected: Uint8Array, signal?: AbortSignal): Promise<boolean>;
  save(): Promise<void>;
  addEntry(input: RecordInput): void;
  updateEntry(id: string, input: RecordInput): void;
  deleteEntry(id: string): void;
  changeLabel(kind: 'folder' | 'tag', name: string, replacement: string | null): void;
  lock(): void;
};

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: PropsWithChildren) {
  const [session] = useState(() => new VaultSession(sessionDependencies));
  const [snapshot, setSnapshot] = useState<SessionSnapshot>(session.snapshot());
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pendingRestore, setPendingRestore] = useState<Uint8Array | null>(null);
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const [concealed, setConcealed] = useState(false);
  const lifecycle = useRef<LifecycleLock | null>(null);

  if (!lifecycle.current) {
    lifecycle.current = new LifecycleLock({
      lock: () => {
        nativeAutofill.clearEntries();
        session.lock();
        setSnapshot(session.snapshot());
      },
      conceal: setConcealed,
      now: () => Date.now(),
      timeoutMs: 300_000,
    });
  }

  useEffect(() => {
    session.start()
      .catch(() => setError('Unable to read vault'))
      .finally(() => {
        setSnapshot(session.snapshot());
        setBusy(false);
      });
  }, [session]);

  useEffect(() => {
    const controller = lifecycle.current;
    if (!controller) return undefined;
    const subscription = AppState.addEventListener('change', (next) => {
      controller.change(next as LifecycleState);
    });
    const timer = setInterval(() => {
      controller.setTimeoutMs(session.idleLockMinutes() * 60_000);
      controller.checkIdle();
    }, 1_000);
    return () => {
      subscription.remove();
      clearInterval(timer);
    };
  }, [session]);

  const run = async <T,>(operation: () => Promise<T>, message: string) => {
    setBusy(true);
    setError(null);
    try {
      const result = await operation();
      lifecycle.current?.touch();
      setSnapshot(session.snapshot());
      return result;
    } catch (caught) {
      if (session.snapshot().status !== 'unlocked') nativeAutofill.clearEntries();
      setSnapshot(session.snapshot());
      if (!(caught instanceof Error && caught.message === 'operation cancelled')) {
        setError(caught instanceof Error && (caught.message.includes('match') || caught.message.includes('master password') || caught.message === 'save pending changes first') ? caught.message : message);
      }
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
        pendingRestore,
        setPendingRestore,
        backupMessage,
        setBackupMessage,
        create: (password, confirmation) => run(() => session.create(password, confirmation), 'Unable to create vault'),
        unlock: (password) => run(() => session.unlock(password), 'Unable to unlock vault'),
        changePassword: (currentPassword, newPassword, confirmation) => run(() => session.changePassword(currentPassword, newPassword, confirmation), 'Unable to change master password'),
        exportBackup: () => session.exportBackup(),
        previewBackup: (password, candidate) => run(() => session.previewBackup(password, candidate), 'Unable to read backup'),
        restoreBackup: (password, candidate) => run(async () => {
          await session.restoreBackup(password, candidate);
          setPendingRestore(null);
        }, 'Unable to restore backup'),
        restoreSyncedSnapshot: async (password, candidate, expected, signal) => (await run(async () => {
          await session.restoreSyncedSnapshot(password, candidate, expected, signal);
          return true;
        }, 'Unable to restore synced vault. Your saved vault is preserved.')) === true,
        save: () => run(() => session.save(), 'Unable to save changes'),
        addEntry: (input) => {
          session.addEntry(input);
          lifecycle.current?.touch();
          setSnapshot(session.snapshot());
        },
        updateEntry: (id, input) => {
          session.updateEntry(id, input);
          lifecycle.current?.touch();
          setSnapshot(session.snapshot());
        },
        deleteEntry: (id) => {
          session.deleteEntry(id);
          lifecycle.current?.touch();
          setSnapshot(session.snapshot());
        },
        changeLabel: (kind, name, replacement) => {
          session.changeLabel(kind, name, replacement);
          lifecycle.current?.touch();
          setSnapshot(session.snapshot());
        },
        lock: () => {
          nativeAutofill.clearEntries();
          session.lock();
          lifecycle.current?.markLocked();
          setSnapshot(session.snapshot());
          setError(null);
        },
      }}
    >
      <InputActivityContext.Provider value={() => lifecycle.current?.touch()}>
        {concealed ? <View style={styles.cover} /> : <View style={styles.root} onTouchStart={() => lifecycle.current?.touch()} onFocus={() => lifecycle.current?.touch()}>{children}</View>}
      </InputActivityContext.Provider>
    </SessionContext.Provider>
  );
}

export function useVaultSession(): SessionContextValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('SessionProvider missing');
  return value;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  cover: { backgroundColor: '#0B1F33', flex: 1 },
});
