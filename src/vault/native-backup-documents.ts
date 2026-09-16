import PasswordCryptoModule from '../../modules/password-crypto/src/PasswordCryptoModule';

export const nativeBackupDocuments = {
  read: () => PasswordCryptoModule.readBackupDocumentAsync(),
  write: (bytes: Uint8Array) => PasswordCryptoModule.writeBackupDocumentAsync(bytes),
};
