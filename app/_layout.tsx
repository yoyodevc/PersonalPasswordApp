import { Stack } from 'expo-router';
import { usePreventScreenCapture } from 'expo-screen-capture';
import PasswordCryptoModule from '../modules/password-crypto/src/PasswordCryptoModule';

import { SessionProvider } from '../src/vault/session-context';
import { AccountProvider } from '../src/vault/account-context';

function ScreenCaptureProtection() {
  usePreventScreenCapture();
  return null;
}

export default function RootLayout() {
  return (
    <>
    {PasswordCryptoModule.isSyntheticDemo?.() !== true && <ScreenCaptureProtection />}
    <SessionProvider>
      <AccountProvider><Stack screenOptions={{ headerShown: false }} /></AccountProvider>
    </SessionProvider>
    </>
  );
}
