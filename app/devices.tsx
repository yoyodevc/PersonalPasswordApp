import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Text, View } from 'react-native';
import { ActivityTextInput as TextInput } from '../src/ui/activity-text-input';
import { AppBar, Banner, Button, Card, Divider, FieldLabel, Icon, PageHeader, Screen, Skeleton, StateView, themed, useInputProps, usePalette } from '../src/ui/kit';
import { radius, size, space } from '../src/ui/theme';
import { router } from 'expo-router';
import { useAccount } from '../src/vault/account-context';
import { useVaultSession } from '../src/vault/session-context';
import { listDeviceSessions, revokeDeviceSessions, type DeviceSession } from '../src/vault/account-devices';
import { readTotpState } from '../src/vault/account-mfa';
import { SnapshotMfaError, SnapshotSessionRevokedError } from '../src/vault/snapshot-api';

export default function DevicesScreen() {
  const account = useAccount();
  const vault = useVaultSession();
  const { c, s } = usePalette();
  const st = useStyles();
  const input = useInputProps();
  const [listing, setListing] = useState<{ owner: string; devices: DeviceSession[] } | null>(null);
  const devices = listing?.owner === account.user?.id ? listing?.devices ?? null : null;
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [factors, setFactors] = useState<{ id: string; name: string }[]>([]);
  const [factorId, setFactorId] = useState<string | null>(null);
  const generation = useRef(0);
  const request = useRef<AbortController | null>(null);
  const live = useRef({ owner: account.user?.id, status: vault.snapshot.status });
  live.current = { owner: account.user?.id, status: vault.snapshot.status };
  useEffect(() => {
    setListing(null);
    setMessage(null);
    setBusy(false);
    setPassword('');
    setCode('');
    setFactors([]);
    setFactorId(null);
    return () => { generation.current += 1; request.current?.abort(); };
  }, [account.user?.id, vault.snapshot.status]);

  const load = async () => {
    const owner = account.user?.id;
    if (!owner || vault.snapshot.status !== 'unlocked') return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const current = ++generation.current;
    const ensure = () => {
      if (controller.signal.aborted || current !== generation.current || live.current.owner !== owner || live.current.status !== 'unlocked') throw new Error('Device request cancelled.');
    };
    const timeout = setTimeout(() => controller.abort(), 15000);
    setBusy(true);
    setListing(null);
    setMessage(null);
    try {
      const result = await listDeviceSessions(owner, controller.signal, ensure);
      const mfa = await readTotpState(owner, ensure);
      ensure();
      setListing({ owner, devices: result });
      setFactors(mfa.factors);
      setFactorId(mfa.factorId);
    } catch (error) {
      if (current !== generation.current || live.current.owner !== owner || live.current.status !== 'unlocked') return;
      if (error instanceof SnapshotSessionRevokedError) {
        vault.lock();
        void account.signOut();
      } else if (error instanceof SnapshotMfaError) {
        setMessage('Complete account MFA before viewing devices. Open Account authenticator to verify your current code.');
      } else {
        setMessage('Unable to load account devices. Retry when connected.');
      }
    } finally {
      clearTimeout(timeout);
      if (current === generation.current) setBusy(false);
    }
  };

  const confirmRevoke = (target: DeviceSession | null) => {
    const owner = account.user?.id;
    const email = account.user?.email;
    if (!owner || !email || !factorId || !password || !/^\d{6}$/.test(code) || busy || !devices) return;
    const current = generation.current;
    const credentials = { password, code, factorId };
    setPassword('');
    setCode('');
    Alert.alert(target ? `Sign out ${target.label}?` : 'Sign out other sessions?',
      target?.current ? 'This signs out this device and locks its vault. Encrypted vault copies remain on each device.' : 'Selected account sessions will lose sync access. Encrypted vault copies remain on each device.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign out', style: 'destructive', onPress: () => {
          if (current !== generation.current || live.current.owner !== owner || live.current.status !== 'unlocked') return;
          request.current?.abort();
          const controller = new AbortController();
          request.current = controller;
          const active = ++generation.current;
          const ensure = () => {
            if (controller.signal.aborted || active !== generation.current || live.current.owner !== owner || live.current.status !== 'unlocked') throw new Error('Device request cancelled.');
          };
          const timeout = setTimeout(() => controller.abort(), 15000);
          setBusy(true);
          setMessage(null);
          void revokeDeviceSessions(owner, email, credentials.password, credentials.code, credentials.factorId, target, controller.signal, ensure, () => { vault.lock(); void account.signOut(); })
            .then(() => {
              ensure();
              setMessage(target ? 'Selected session signed out. Load devices to check the current list.' : 'Other sessions signed out. Load devices to check the current list.');
            })
            .catch((error) => {
              if (active !== generation.current || live.current.owner !== owner || live.current.status !== 'unlocked') return;
              if (error instanceof SnapshotSessionRevokedError) { vault.lock(); void account.signOut(); }
              else setMessage('Device sign-out could not be confirmed. Check your account password and current authenticator code, then reload devices before retrying.');
            })
            .finally(() => {
              clearTimeout(timeout);
              if (active === generation.current) { setListing(null); setBusy(false); }
            });
        } },
      ]);
  };

  const working = busy || account.busy;
  const revocationDisabled = working || !password || !/^\d{6}$/.test(code) || !factorId;
  return <Screen header={<AppBar backLabel="Back to account" onBack={() => router.replace('/account')} />}>
      <PageHeader title="Account devices" description="These are your active account sessions. Last activity reflects sign-in or token refresh, and may not show the last time a device was used." />
      {!account.user ? <Card><StateView icon="account-lock-outline" title="Sign in to your account to view its devices." /></Card> : vault.snapshot.status !== 'unlocked' ? <Card><StateView icon="lock-outline" title="Unlock your vault to view account devices." /></Card> : <>
        <Banner text="Signing out does not erase encrypted vault copies stored on a device." />
        <Button variant={devices ? 'outlined' : 'filled'} icon={devices ? 'refresh' : 'cellphone-link'} disabled={working} state={{ disabled: working, busy: working }} label="Load account devices" title={devices ? 'Refresh devices' : 'Load devices'} onPress={() => { void load(); }} />
        {busy ? <Card>
          <View style={st.skeletonRow}><Skeleton width={space.xl + space.sm} height={space.xl + space.sm} round /><View style={st.grow}><Skeleton width="70%" /><Skeleton width="45%" /></View></View>
          <ActivityIndicator color={c.progress} accessibilityLabel="Loading devices" />
        </Card> : null}
        {devices?.length === 0 ? <Card><StateView icon="cellphone-off" title="No active account sessions found." /></Card> : null}
        {devices?.length ? <Card title="Active sessions">
          {devices.map((device, index) => <View key={device.id} style={st.device}>
            {index > 0 ? <Divider /> : null}
            <View style={st.deviceHead}>
              <View style={st.deviceIcon}><Icon name={device.current ? 'cellphone-check' : 'cellphone'} small color={c.onPrimaryContainer} /></View>
              <View style={st.grow}>
                <Text style={s.body}>{device.label}{device.current ? ' · Current session' : ''}</Text>
                <Text style={s.bodySmall}>Last activity: {device.lastActivity ? new Date(device.lastActivity).toLocaleString() : 'Unavailable'}</Text>
              </View>
            </View>
            <Button variant="danger" compact icon="logout" disabled={revocationDisabled} state={{ disabled: revocationDisabled, busy: working }} label={device.current ? 'Sign out this device' : `Sign out ${device.label} session`} testId={`revoke-session-${device.id}`} title={device.current ? 'Sign out this device' : 'Sign out session'} onPress={() => confirmRevoke(device)} />
          </View>)}
        </Card> : null}
        {devices ? <Card icon="shield-key-outline" title="Confirm it's you" description="To sign out devices, confirm your account password and current authenticator code. These checks must complete within five minutes.">
          {factors.length > 1 ? factors.map((factor) => <Button key={factor.id} variant={factor.id === factorId ? 'tonal' : 'outlined'} icon={factor.id === factorId ? 'check' : 'cellphone-key'} disabled={busy} state={{ selected: factor.id === factorId, disabled: busy, busy }} title={`${factor.name || 'Account authenticator'}${factor.id === factorId ? ' · Selected' : ''}`} onPress={() => { setFactorId(factor.id); setPassword(''); setCode(''); }} />) : null}
          <View style={st.field}>
            <FieldLabel>Account password</FieldLabel>
            <TextInput {...input} accessibilityLabel="Device action account password" value={password} onChangeText={setPassword} editable={!busy} secureTextEntry autoCapitalize="none" autoCorrect={false} maxLength={1024} placeholder="Account password" />
          </View>
          <View style={st.field}>
            <FieldLabel>Current authenticator code</FieldLabel>
            <TextInput {...input} accessibilityLabel="Device action authenticator code" value={code} onChangeText={setCode} editable={!busy} secureTextEntry keyboardType="number-pad" autoCorrect={false} maxLength={6} placeholder="Six-digit code" />
          </View>
          <Button variant="danger" icon="logout-variant" disabled={revocationDisabled} state={{ disabled: revocationDisabled, busy: working }} label="Sign out other account sessions" title="Sign out other sessions" onPress={() => confirmRevoke(null)} />
        </Card> : null}
        <Button variant="text" icon="two-factor-authentication" disabled={working} state={{ disabled: working, busy: working }} title="Account authenticator" onPress={() => router.push('/mfa')} />
      </>}
      {message ? <Banner alert tone={/Unable|could not|failed/i.test(message) ? 'error' : 'info'} text={message} /> : null}
  </Screen>;
}

const useStyles = themed((c) => ({
  field: { gap: space.sm },
  grow: { flexGrow: 1, flexShrink: 1, gap: space.xs },
  device: { gap: space.md },
  deviceHead: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  deviceIcon: { width: size.avatar, height: size.avatar, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: c.primaryContainer },
  skeletonRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
}));
