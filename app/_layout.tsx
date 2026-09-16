import { Stack } from 'expo-router';
import { usePreventScreenCapture } from 'expo-screen-capture';

import { SessionProvider } from '../src/vault/session-context';

export default function RootLayout() {
  usePreventScreenCapture();

  return (
    <SessionProvider>
      <Stack screenOptions={{ headerShown: false }} />
    </SessionProvider>
  );
}
