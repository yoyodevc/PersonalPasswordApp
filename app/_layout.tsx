import { Stack } from 'expo-router';
import { usePreventScreenCapture } from 'expo-screen-capture';

export default function RootLayout() {
  usePreventScreenCapture();

  return <Stack screenOptions={{ headerShown: false }} />;
}
