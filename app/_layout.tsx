import { Stack } from 'expo-router';
import { usePreventScreenCapture } from 'expo-screen-capture';

import { SessionProvider } from '../src/vault/session-context';
import { AccountProvider } from '../src/vault/account-context';

export default function RootLayout() {
  usePreventScreenCapture();

  return (
    <SessionProvider>
      <AccountProvider><Stack screenOptions={{ headerShown: false }} /></AccountProvider>
    </SessionProvider>
  );
}
