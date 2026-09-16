import { NativeModule, requireNativeModule } from 'expo';

declare class PasswordCryptoModule extends NativeModule<{}> {
  derivePbkdf2HmacSha256(
    passwordBytes: Uint8Array,
    salt: Uint8Array,
    iterations: number,
    keyLengthBytes: number,
  ): Promise<Uint8Array>;
  readCommittedAsync(): Promise<Uint8Array | null>;
  readPreviousAsync(): Promise<Uint8Array | null>;
  commitAsync(bytes: Uint8Array, allowReplace: boolean): Promise<void>;
  copySensitiveAsync(text: string): Promise<void>;
  clearClipboardIfMatchesAsync(text: string): Promise<void>;
  readBackupDocumentAsync(): Promise<Uint8Array | null>;
  writeBackupDocumentAsync(bytes: Uint8Array): Promise<void>;
}

export default requireNativeModule<PasswordCryptoModule>('PasswordCrypto');
