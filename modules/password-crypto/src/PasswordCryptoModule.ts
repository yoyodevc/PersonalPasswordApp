import { NativeModule, requireNativeModule } from 'expo';

declare class PasswordCryptoModule extends NativeModule<{}> {
  isSyntheticDemo(): boolean;
  derivePbkdf2HmacSha256(
    passwordBytes: Uint8Array,
    salt: Uint8Array,
    iterations: number,
    keyLengthBytes: number,
  ): Promise<Uint8Array>;
  deriveArgon2id(
    passwordBytes: Uint8Array,
    salt: Uint8Array,
    iterations: number,
    memoryKiB: number,
    parallelism: number,
  ): Promise<Uint8Array>;
  readCommittedAsync(): Promise<Uint8Array | null>;
  readPreviousAsync(): Promise<Uint8Array | null>;
  commitAsync(bytes: Uint8Array, allowReplace: boolean): Promise<void>;
  copySensitiveAsync(text: string): Promise<string>;
  clearClipboardIfMatchesAsync(text: string, marker: string): Promise<boolean>;
  readBackupDocumentAsync(): Promise<Uint8Array | null>;
  writeBackupDocumentAsync(bytes: Uint8Array): Promise<void>;
  setAutofillEntries(entriesJson: string): void;
  clearAutofillEntries(): void;
  hasPendingAutofillAuthentication(): boolean;
  cancelAutofillAuthentication(): void;
  isAutofillEnabledAsync(): Promise<boolean>;
  openAutofillSettingsAsync(): Promise<void>;
  completeAutofillAuthenticationAsync(): Promise<boolean>;
}

export default requireNativeModule<PasswordCryptoModule>('PasswordCrypto');
