import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Platform, ScrollView, StyleSheet, Text, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import { ActivityTextInput as TextInput } from '../src/ui/activity-text-input';
import { Button, Card, FieldLabel, Notice, PageHeader, Screen, TopBar, useInputProps, usePalette } from '../src/ui/kit';
import { router } from 'expo-router';
import { useAccount } from '../src/vault/account-context';
import { useVaultSession } from '../src/vault/session-context';
import { confirmTotpReplacement, enrollTotp, readTotpState, removeTotp, replaceTotp, verifyTotp } from '../src/vault/account-mfa';

export default function MfaScreen() {
  const { user, signOut } = useAccount();
  const { snapshot, lock } = useVaultSession();
  const [factorId, setFactorId] = useState<string | null>(null);
  const [factors, setFactors] = useState<{ id: string; name: string }[]>([]);
  const [setup, setSetup] = useState<{ id: string; secret: string; expiresAt: number; replaces?: string } | null>(null);
  const [verified, setVerified] = useState(false);
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const generation = useRef(0);
  const pending = useRef(false);
  const scroll = useRef<ScrollView>(null);
  const inputTops = useRef<Record<string, number>>({});
  const { width, height } = useWindowDimensions();
  const landscape = width > height;
  const focusedInput = useRef<string | null>(null);
  const scrollToInput = () => {
    const top = focusedInput.current ? inputTops.current[focusedInput.current] : undefined;
    if (Platform.OS === 'android' && top !== undefined) scroll.current?.scrollTo({ y: Math.max(0, top - (landscape ? 0 : 16)), animated: false });
  };
  const inputVisibility = (name: string) => ({
    disableFullscreenUI: true,
    onFocus: () => { focusedInput.current = name; scrollToInput(); },
    onBlur: () => { focusedInput.current = null; },
  });
  const labelLayout = (name: string) => (event: LayoutChangeEvent) => { inputTops.current[name] = event.nativeEvent.layout.y; };
  const owner = useRef(user?.id);
  owner.current = user?.id;
  const { c, s } = usePalette();
  const input = useInputProps();

  const run = async (operation: (ensure: () => void) => Promise<void>) => {
    if (!user || pending.current) return;
    pending.current = true;
    const current = generation.current;
    const ownerId = user.id;
    const ensure = () => {
      if (generation.current !== current || owner.current !== ownerId) throw new Error('MFA action cancelled.');
    };
    setBusy(true);
    setMessage(null);
    try { await operation(ensure); } catch (error) {
      if (generation.current === current) setMessage(error instanceof Error && error.message === 'Setup expired. Re-enter your account password and start setup again.' ? error.message : 'Unable to complete MFA. Check your account password or current code and retry when connected. Server verification limits apply.');
    } finally {
      if (generation.current === current) { pending.current = false; setBusy(false); }
    }
  };

  useEffect(() => {
    generation.current += 1;
    pending.current = false;
    setPassword(''); setCode(''); setSetup(null); setFactorId(null); setFactors([]); setVerified(false);
    if (user) void run(async (ensure) => {
      const state = await readTotpState(user.id, ensure);
      ensure(); setFactorId(state.factorId); setFactors(state.factors ?? []); setVerified(state.verified);
    });
    return () => { generation.current += 1; };
  }, [user?.id, snapshot.status]);

  const enroll = () => {
    const secret = password;
    setPassword('');
    void run(async (ensure) => {
      if (!user?.email) throw new Error('Sign in with an account email before setup.');
      const result = await enrollTotp(user.id, user.email, secret, ensure);
      ensure(); setSetup(result); setVerified(false);
      setMessage('Add the setup key to your authenticator, then verify its current code within five minutes.');
    });
  };
  const verify = () => {
    const entered = code;
    setCode('');
    void run(async (ensure) => {
      if (setup && Date.now() >= setup.expiresAt) {
        setSetup(null);
        throw new Error('Setup expired. Re-enter your account password and start setup again.');
      }
      const id = setup?.id ?? factorId;
      if (!id || !user) return;
      if (setup?.replaces) await confirmTotpReplacement(user.id, { ...setup, replaces: setup.replaces }, entered, ensure);
      else await verifyTotp(user.id, id, entered, ensure);
      ensure(); setFactorId(id);
      if (setup) setFactors((existing) => [...existing.filter((factor) => factor.id !== setup.replaces && factor.id !== id), { id, name: `Authenticator ${id.slice(-6)}` }]);
      setSetup(null); setVerified(true);
      setMessage('Account MFA verified. Encrypted sync is available; your local vault stays separate.');
    });
  };

  const manage = (action: 'remove' | 'replace') => {
    if (!user?.email || !factorId || !verified || busy) return;
    const secret = password;
    const entered = code;
    const current = generation.current;
    setPassword(''); setCode('');
    Alert.alert(action === 'remove' ? 'Remove this authenticator?' : 'Replace this authenticator?',
      action === 'remove' ? 'Confirm your account password and current authenticator code. Removal signs out and locks the local vault. Sync requires an authenticator again.' : 'Confirm your account password and current code. The old authenticator stays active until the new one is verified.', [
        { text: 'Cancel', style: 'cancel' },
        { text: action === 'remove' ? 'Remove authenticator' : 'Start replacement', onPress: () => {
          if (current !== generation.current || owner.current !== user.id) return;
          void run(async (ensure) => {
            if (action === 'remove') {
              await removeTotp(user.id, user.email!, secret, entered, factorId, ensure, lock);
              ensure(); setFactorId(null); setVerified(false); setSetup(null);
              await signOut();
            } else {
              const replacement = await replaceTotp(user.id, user.email!, secret, entered, factorId, ensure);
              ensure(); setSetup(replacement); setVerified(false);
              setMessage('Add the new key and verify its code. The old authenticator remains active until replacement succeeds.');
            }
          });
        } },
      ]);
  };

  const field = { ...input, autoCapitalize: 'none' as const, autoCorrect: false };
  return <Screen scrollRef={scroll} keyboardBehavior="height" scrollProps={{ onLayout: scrollToInput }} contentStyle={landscape && { gap: 4 }} header={<TopBar backLabel="Back to account" onBack={() => router.replace('/account')} />}>
      <PageHeader title="Account authenticator" description="Sync requires a verified authenticator code. Account and MFA recovery cannot recover your vault master password." />
      <Notice>Lost your authenticator? Account recovery is separate from vault recovery. Recovery codes are not available in this app.</Notice>
      {!user ? <Button variant="primary" title="Sign in to account" onPress={() => router.replace('/account')} /> : <>
        {!setup && factors.length ? <Text style={s.body}>Selected: {factors.find((factor) => factor.id === factorId)?.name}</Text> : null}
        {!setup && factors.length > 1 ? factors.map((factor) => <Button key={factor.id} title={`Use ${factor.name}`} disabled={busy || factor.id === factorId} onPress={() => { setFactorId(factor.id); setPassword(''); setCode(''); }} />) : null}
        {verified ? <View style={[styles.verified, { backgroundColor: c.accentSoft, borderLeftColor: c.accent }]}><Text style={s.body}>MFA is verified for this account session.</Text></View> : null}
        {!factorId && !setup ? <>
          <Text style={s.body}>Confirm your account password to start setup. This replaces any incomplete, unverified setup.</Text>
          <FieldLabel onLayout={labelLayout("Account password for MFA setup")}>Account password</FieldLabel>
          <TextInput {...field} {...inputVisibility("Account password for MFA setup")} accessibilityLabel="Account password for MFA setup" placeholder="Account password" value={password} onChangeText={setPassword} secureTextEntry maxLength={1024} />
          <Button variant="primary" title="Set up authenticator" disabled={busy || !password} onPress={enroll} />
        </> : null}
        {setup ? <Card title="Setup key">
          <Text style={s.muted}>Manually add this setup key to your authenticator app:</Text>
          <View style={[styles.key, { backgroundColor: c.surfaceMuted, borderColor: c.hairline }]}><Text selectable style={[s.body, styles.mono]}>{setup.secret}</Text></View>
        </Card> : null}
        {(setup || factorId) && !verified ? <>
          <FieldLabel onLayout={labelLayout("Authenticator code")}>Authenticator code</FieldLabel>
          <TextInput {...field} {...inputVisibility("Authenticator code")} accessibilityLabel="Authenticator code" placeholder="Six-digit code" value={code} onChangeText={(value) => setCode(value.replace(/\D/g, ''))} keyboardType="number-pad" secureTextEntry maxLength={6} />
          <Button variant="primary" title="Verify authenticator code" disabled={busy || code.length !== 6} onPress={verify} />
        </> : null}
        {verified ? <>
          <Button variant="primary" title="Open encrypted sync" onPress={() => router.replace('/sync')} />
          <Text style={[s.sectionLabel, styles.spaced]}>Manage authenticator</Text>
          <Text style={s.muted}>To remove or replace your authenticator, confirm your account password and current code again.</Text>
          <FieldLabel onLayout={labelLayout("Account password for authenticator changes")}>Account password</FieldLabel>
          <TextInput {...field} {...inputVisibility("Account password for authenticator changes")} accessibilityLabel="Account password for authenticator changes" value={password} onChangeText={setPassword} secureTextEntry maxLength={1024} />
          <FieldLabel onLayout={labelLayout("Current authenticator code for changes")}>Current authenticator code</FieldLabel>
          <TextInput {...field} {...inputVisibility("Current authenticator code for changes")} accessibilityLabel="Current authenticator code for changes" value={code} onChangeText={(value) => setCode(value.replace(/\D/g, ''))} keyboardType="number-pad" secureTextEntry maxLength={6} />
          <Button title="Replace authenticator" disabled={busy || !password || code.length !== 6} onPress={() => manage('replace')} />
          <Button variant="dangerSubtle" title="Remove authenticator" disabled={busy || !password || code.length !== 6} onPress={() => manage('remove')} />
        </> : null}
      </>}
      {busy ? <ActivityIndicator color={c.progress} accessibilityLabel="Updating account MFA" /> : null}
      {message ? <View style={[styles.banner, { backgroundColor: c.surface, borderColor: c.hairline }]}><Text accessibilityRole="alert" style={s.body}>{message}</Text></View> : null}
  </Screen>;
}

const styles = StyleSheet.create({
  verified: { borderRadius: 12, borderLeftWidth: 4, paddingHorizontal: 14, paddingVertical: 12 },
  key: { borderRadius: 10, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 12 },
  mono: { fontFamily: Platform.OS === 'android' ? 'monospace' : 'Menlo', letterSpacing: 1 },
  spaced: { marginTop: 8 },
  banner: { borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12 },
});
