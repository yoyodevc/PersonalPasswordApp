import { Platform } from 'react-native';

import PasswordCryptoModule from '../../modules/password-crypto/src/PasswordCryptoModule';
import type { AutofillEntry } from './autofill';

export const nativeAutofill = {
  setEntries(entries: readonly AutofillEntry[]): void {
    if (Platform.OS === 'android') PasswordCryptoModule.setAutofillEntries(JSON.stringify(entries));
  },

  clearEntries(): void {
    if (Platform.OS === 'android') PasswordCryptoModule.clearAutofillEntries();
  },

  hasPendingAuthentication(): boolean {
    return Platform.OS === 'android' && PasswordCryptoModule.hasPendingAutofillAuthentication();
  },

  cancelAuthentication(): void {
    if (Platform.OS === 'android') PasswordCryptoModule.cancelAutofillAuthentication();
  },

  isEnabled(): Promise<boolean> {
    return Platform.OS === 'android' ? PasswordCryptoModule.isAutofillEnabledAsync() : Promise.resolve(false);
  },

  openSettings(): Promise<void> {
    return Platform.OS === 'android' ? PasswordCryptoModule.openAutofillSettingsAsync() : Promise.resolve();
  },

  completeAuthentication(): Promise<boolean> {
    return Platform.OS === 'android' ? PasswordCryptoModule.completeAutofillAuthenticationAsync() : Promise.resolve(false);
  },
};
