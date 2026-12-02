import * as Haptics from 'expo-haptics';

const run = (effect: () => Promise<void>) => { try { void effect().catch(() => undefined); } catch { /* haptics unavailable */ } };

export const haptics = {
  success: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  error: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
  tap: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
};
