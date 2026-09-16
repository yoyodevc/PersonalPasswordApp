import { NativeModule, requireNativeModule } from 'expo';

declare class PasswordCryptoModule extends NativeModule<{}> {
  derivePbkdf2HmacSha256(
    passwordBytes: Uint8Array,
    salt: Uint8Array,
    iterations: number,
    keyLengthBytes: number,
  ): Promise<Uint8Array>;
}

export default requireNativeModule<PasswordCryptoModule>('PasswordCrypto');
