import { getRandomBytesAsync, randomUUID } from 'expo-crypto';

import { decryptVault, deriveVaultKey, encryptVault } from './crypto';
import { VaultFileStore } from './file-store';
import { nativeVaultStore } from './native-storage';
import { defaultHeaderReader } from './session';
import type { SessionDependencies } from './session';

export const sessionDependencies: SessionDependencies = {
  store: new VaultFileStore(nativeVaultStore),
  randomBytes: getRandomBytesAsync,
  randomUUID,
  now: () => new Date().toISOString(),
  deriveKey: deriveVaultKey,
  encrypt: encryptVault,
  decrypt: decryptVault,
  readHeader: defaultHeaderReader,
};
