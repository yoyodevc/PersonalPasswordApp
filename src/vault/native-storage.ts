import PasswordCryptoModule from '../../modules/password-crypto/src/PasswordCryptoModule';
import type { NativeVaultStore } from './file-store';

export const nativeVaultStore: NativeVaultStore = PasswordCryptoModule;
