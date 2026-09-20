import { registerWebModule, NativeModule } from 'expo';

// PasswordCryptoModule is not available on the web platform.
class PasswordCryptoModule extends NativeModule<{}> {
  setAutofillEntries(_entriesJson: string): void {}
  clearAutofillEntries(): void {}
  hasPendingAutofillAuthentication(): boolean { return false; }
  cancelAutofillAuthentication(): void {}
  async isAutofillEnabledAsync(): Promise<boolean> { return false; }
  async openAutofillSettingsAsync(): Promise<void> {}
  async completeAutofillAuthenticationAsync(): Promise<boolean> { return false; }
}

export default registerWebModule(PasswordCryptoModule, 'PasswordCryptoModule');
