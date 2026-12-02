import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { usePreventScreenCapture } from 'expo-screen-capture';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useColorScheme } from 'react-native';
import PasswordCryptoModule from '../modules/password-crypto/src/PasswordCryptoModule';

import { SessionProvider } from '../src/vault/session-context';
import { AccountProvider } from '../src/vault/account-context';
import { motion, theme } from '../src/ui/theme';

try { void SplashScreen.preventAutoHideAsync().catch(() => undefined); } catch { /* splash unavailable */ }

function ScreenCaptureProtection() {
  usePreventScreenCapture();
  return null;
}

function SplashGate() {
  const [loaded, failed] = useFonts(MaterialCommunityIcons.font);
  useEffect(() => {
    if (!loaded && !failed) return;
    try { void SplashScreen.hideAsync().catch(() => undefined); } catch { /* splash unavailable */ }
  }, [loaded, failed]);
  return null;
}

export default function RootLayout() {
  const palette = theme[useColorScheme() === 'dark' ? 'dark' : 'light'];
  return (
    <>
    {PasswordCryptoModule.isSyntheticDemo?.() !== true && <ScreenCaptureProtection />}
    <SplashGate />
    <SessionProvider>
      <AccountProvider><Stack screenOptions={{ headerShown: false, animation: 'fade', animationDuration: motion.medium, contentStyle: { backgroundColor: palette.background } }} /></AccountProvider>
    </SessionProvider>
    </>
  );
}
