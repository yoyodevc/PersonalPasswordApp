import { useState } from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, Text, View } from 'react-native';
import { ActivityTextInput as TextInput } from '../src/ui/activity-text-input';
import { AppBar, Avatar, Banner, Button, Card, Divider, FieldLabel, ListItem, PageHeader, Screen, Skeleton, themed, useInputProps, usePalette } from '../src/ui/kit';
import { radius, space } from '../src/ui/theme';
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
    <PageHeader title="Account" description="Your account password is separate from your vault master password. Account sign-in cannot unlock or recover your vault." />
    {status === 'unconfigured' ? <Banner text="Account setup is not available yet. You can keep using your local vault." /> : status === 'starting' ? <Card>
      <Skeleton width="50%" />
      <Skeleton height={space.xxl} />
      <ActivityIndicator color={c.progress} accessibilityLabel="Loading account" />
    </Card> : user ? <>
      <Card>
        <View style={st.identity}>
          <Avatar name={user.email || 'Account'} />
          <View style={st.grow}>
            <Text style={s.body}>Signed in as {user.email || 'your account'}</Text>
          </View>
        </View>
      </Card>
      <View style={st.list}>
        <ListItem icon="two-factor-authentication" disabled={busy} state={{ disabled: busy, busy }} title="Account authenticator" supporting="Set up or verify your authenticator app" onPress={() => router.push('/mfa')} />
        <Divider />
        <ListItem icon="cellphone-link" disabled={busy} state={{ disabled: busy, busy }} title="Account devices" supporting="Review and sign out active sessions" onPress={() => router.push('/devices')} />
      </View>
      <Button variant="dangerText" icon="logout" disabled={busy} state={{ disabled: busy, busy }} title="Sign out and lock vault" onPress={() => { void signOut(); }} />
    </> : <Card icon="account-circle-outline" title="Sign in" description="Sign in to sync your encrypted vault across devices.">
      <View style={st.field}>
        <FieldLabel>Account email</FieldLabel>
        <TextInput {...input} accessibilityLabel="Account email" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} autoComplete="email" keyboardType="email-address" maxLength={254} placeholder="name@example.com" />
      </View>
      <View style={st.field}>
        <FieldLabel>Account password (not your master password)</FieldLabel>
        <TextInput {...input} accessibilityLabel="Account password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} maxLength={1024} placeholder="Account password" />
      </View>
      <Button variant="filled" disabled={authenticationDisabled} state={{ disabled: authenticationDisabled, busy }} title="Sign in" label="Sign in to account" onPress={() => authenticate(false)} />
      <Button variant="outlined" disabled={authenticationDisabled} state={{ disabled: authenticationDisabled, busy }} title="Create account" onPress={() => authenticate(true)} />
    </Card>}
    {error ? <Banner alert tone="error" text={error} /> : null}
    {message ? <Banner tone="success" text={message} /> : null}
    {busy ? <ActivityIndicator color={c.progress} accessibilityLabel="Updating account" /> : null}
  </Screen>;
}

const useStyles = themed((c) => ({
  field: { gap: space.sm },
  grow: { flexShrink: 1, flexGrow: 1, gap: space.xs },
  identity: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  list: { backgroundColor: c.surfaceContainerLowest, borderRadius: radius.lg, borderWidth: 1, borderColor: c.outlineVariant, overflow: 'hidden' },
}));
