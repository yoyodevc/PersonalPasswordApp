import { useState } from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, Text, View } from 'react-native';
import { ActivityTextInput as TextInput } from '../src/ui/activity-text-input';
import { AppBar, Banner, Button, Card, FieldLabel, Group, ListItem, Monogram, PageHeader, Screen, Skeleton, themed, useInputProps, usePalette } from '../src/ui/kit';
import { space } from '../src/ui/theme';
import { useAccount } from '../src/vault/account-context';

export default function AccountScreen() {
  const { status, user, busy, error, message, signIn, signUp, signOut } = useAccount();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { c, s } = usePalette();
  const st = useStyles();
  const input = useInputProps();
  const authenticationDisabled = busy || !email || !password;
  const authenticate = (create: boolean) => {
    const accountPassword = password;
    setPassword('');
    void (create ? signUp(email, accountPassword) : signIn(email, accountPassword));
  };
  return <Screen header={<AppBar backLabel="Back to vault" onBack={() => router.replace('/')} />}>
    <PageHeader title="Account" description="Your account is only used for sync. It can't unlock or recover your vault, and its password is separate from your master password." />
    {status === 'unconfigured' ? <Banner text="Account setup is not available yet. You can keep using your local vault." /> : status === 'starting' ? <Card>
      <Skeleton width="50%" />
      <Skeleton height={space.xxl} />
      <ActivityIndicator color={c.progress} accessibilityLabel="Loading account" />
    </Card> : user ? <>
      <Group>
        <View style={st.identity}>
          <Monogram name={user.email || 'Account'} />
          <View style={st.grow}>
            <Text style={s.body}>Signed in as {user.email || 'your account'}</Text>
          </View>
        </View>
      </Group>
      <Group header="Security">
        <ListItem icon="two-factor-authentication" disabled={busy} state={{ disabled: busy, busy }} title="Account authenticator" supporting="Set up or verify your authenticator app" onPress={() => router.push('/mfa')} />
        <ListItem icon="cellphone-link" disabled={busy} state={{ disabled: busy, busy }} title="Account devices" supporting="Review and sign out active sessions" onPress={() => router.push('/devices')} />
      </Group>
      <Group footer="Signing out also locks your vault on this device.">
        <ListItem icon="logout" destructive trailing="none" disabled={busy} state={{ disabled: busy, busy }} title="Sign out" label="Sign out and lock vault" onPress={() => { void signOut(); }} />
      </Group>
    </> : <Card title="Sign in" description="Sync your encrypted vault across your devices.">
      <View style={st.field}>
        <FieldLabel>Account email</FieldLabel>
        <TextInput {...input} accessibilityLabel="Account email" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} autoComplete="email" keyboardType="email-address" maxLength={254} placeholder="name@example.com" />
      </View>
      <View style={st.field}>
        <FieldLabel>Account password</FieldLabel>
        <TextInput {...input} accessibilityLabel="Account password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} maxLength={1024} placeholder="Not your master password" />
      </View>
      <Button variant="filled" disabled={authenticationDisabled} state={{ disabled: authenticationDisabled, busy }} title="Sign in" label="Sign in to account" onPress={() => authenticate(false)} />
      <Button variant="outlined" disabled={authenticationDisabled} state={{ disabled: authenticationDisabled, busy }} title="Create account" onPress={() => authenticate(true)} />
    </Card>}
    {error ? <Banner alert tone="error" text={error} /> : null}
    {message ? <Banner tone="success" text={message} /> : null}
    {busy ? <ActivityIndicator color={c.progress} accessibilityLabel="Updating account" /> : null}
  </Screen>;
}

const useStyles = themed(() => ({
  field: { gap: space.sm },
  grow: { flexShrink: 1, flexGrow: 1, gap: space.xs },
  identity: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
}));
