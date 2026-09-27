import { randomUUID } from 'expo-crypto';

import { decryptVault, deriveVaultKey } from './crypto';
import { createVaultV2, openVaultV2, rewrapVaultV2, saveVaultV2 } from './crypto-v2';
import { parseV2EnvelopeHeader } from './envelope-v2';
import { VaultFileStore } from './file-store';
import { nativeVaultStore } from './native-storage';
import { defaultHeaderReader } from './session';
import type { SessionDependencies } from './session';

export const sessionDependencies: SessionDependencies = {
  store: new VaultFileStore(nativeVaultStore),
  randomUUID,
  now: () => new Date().toISOString(),
  deriveKey: deriveVaultKey,
  decrypt: decryptVault,
  readHeader: defaultHeaderReader,
  v2: {
    params: { iterations: 3, memoryKiB: 65_536, parallelism: 1 },
    create: createVaultV2,
    open: openVaultV2,
    save: saveVaultV2,
    rewrap: rewrapVaultV2,
    readHeader: parseV2EnvelopeHeader,
  },
};
