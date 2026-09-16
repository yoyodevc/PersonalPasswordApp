import PasswordCryptoModule from '../../modules/password-crypto/src/PasswordCryptoModule';
import type { ClipboardPort } from './clipboard';

export const nativeClipboard: ClipboardPort = {
  setSensitive: (text) => PasswordCryptoModule.copySensitiveAsync(text),
  clearIfMatches: (text) => PasswordCryptoModule.clearClipboardIfMatchesAsync(text),
};
