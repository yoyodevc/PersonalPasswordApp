import { createContext, useContext, useState, type PropsWithChildren } from 'react';
import { Pressable, ScrollView, Text } from 'react-native';
import { router } from 'expo-router';
import PasswordCryptoModule from '../modules/password-crypto/src/PasswordCryptoModule';
import type { useAccount } from '../src/vault/account-context';
import type { useVaultSession } from '../src/vault/session-context';
import type { SessionSnapshot } from '../src/vault/session';

const now = '2026-10-02T00:00:00Z';
const scenarios = [
  ['Signed-in account', 'account', '/account'],
  ['Signed-out account', 'signed-out', '/account'],
  ['Authenticator setup', 'mfa-setup', '/mfa'],
  ['Verified authenticator', 'mfa-verified', '/mfa'],
  ['Account devices', 'devices', '/devices'],
  ['Remote vault inspection', 'sync', '/sync'],
  ['Empty vault', 'empty', '/vault-under-test'],
  ['Populated vault', 'vault', '/vault-under-test'],
] as const;
let scenario = 'account';
export const fixtureScenario = () => scenario;

type Fixture = {
  account: ReturnType<typeof useAccount>;
  session: ReturnType<typeof useVaultSession>;
  select(value: string): void;
};
const FixtureContext = createContext<Fixture | null>(null);

function snapshot(empty: boolean): SessionSnapshot {
  return { status: 'unlocked', dirty: false, payload: {
    schemaVersion: 1, vaultId: 'synthetic-accessibility', createdUtc: now, updatedUtc: now,
    settings: { idleLockMinutes: 5 },
    entries: empty ? [] : [{ id: 'fixture', kind: 'login', title: 'Synthetic accessibility login', username: 'Fixture owner', password: 'violet comet orchard pencil harbor', url: 'https://example.invalid', notes: 'Synthetic note', favorite: false, createdUtc: now, updatedUtc: now }],
  } };
}

export function NativeAccessibilityProvider({ children }: PropsWithChildren) {
  if (PasswordCryptoModule.isSyntheticDemo?.() !== true) throw new Error('Accessibility fixture requires synthetic demo');
  const [selection, setSelection] = useState('account');
  const [vault, setVault] = useState<SessionSnapshot>(() => snapshot(false));
  const [signedOut, setSignedOut] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<Uint8Array | null>(null);
  scenario = selection;
  const lock = () => setVault({ status: 'locked' });
  const session: Fixture['session'] = {
    snapshot: vault, busy: false, error: null, pendingRestore, setPendingRestore,
    backupMessage: null, setBackupMessage: () => {},
    create: async () => setVault(snapshot(true)), unlock: async () => setVault(snapshot(false)),
    changePassword: async () => {}, exportBackup: async () => new Uint8Array([19, 1]),
    previewBackup: async () => ({ recordCount: 2, updatedUtc: now }),
    restoreBackup: async () => lock(), restoreSyncedSnapshot: async () => { lock(); return true; },
    save: async () => {}, addEntry: () => {}, updateEntry: () => {}, deleteEntry: () => {}, changeLabel: () => {}, lock,
  };
  const account: Fixture['account'] = {
    status: signedOut ? 'signed-out' : 'signed-in',
    user: signedOut ? null : { id: 'synthetic-owner', email: 'fixture@example.invalid' },
    busy: false, error: null, message: null,
    signIn: async () => setSignedOut(false), signUp: async () => setSignedOut(false),
    signOut: async () => { setSignedOut(true); lock(); },
  };
  const select = (value: string) => {
    setSelection(value);
    setSignedOut(value === 'signed-out');
    setVault(snapshot(value === 'empty'));
    setPendingRestore(null);
  };
  return <FixtureContext.Provider value={{ account, session, select }}>{children}</FixtureContext.Provider>;
}

function useFixture() {
  const value = useContext(FixtureContext);
  if (!value) throw new Error('Accessibility fixture provider missing');
  return value;
}
export const useFixtureAccount = () => useFixture().account;
export const useFixtureSession = () => useFixture().session;

export default function NativeAccessibilityMenu() {
  const { select } = useFixture();
  return <ScrollView contentContainerStyle={{ padding: 24 }}>
    <Text accessibilityRole="header" style={{ fontSize: 24 }}>Synthetic accessibility fixtures</Text>
    {scenarios.map(([label, value, route]) => <Pressable key={value} accessibilityRole="button" accessibilityLabel={label} style={{ minHeight: 56, padding: 16 }} onPress={() => { select(value); router.push(route); }}><Text style={{ fontSize: 18 }}>{label}</Text></Pressable>)}
  </ScrollView>;
}
