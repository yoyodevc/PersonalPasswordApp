import { createVaultV2, decryptVaultV2, encryptVaultV2, openVaultV2, rewrapVaultV2, saveVaultV2 } from './crypto-v2';
import { parseV2EnvelopeHeader } from './envelope-v2';
import PasswordCryptoModule from '../../modules/password-crypto/src/PasswordCryptoModule';
import type { VaultPayload } from './schema';

jest.mock('../../modules/password-crypto/src/PasswordCryptoModule', () => ({
  __esModule: true,
  default: {
    deriveArgon2id: jest.fn(async (password: Uint8Array, salt: Uint8Array) => {
      const { pbkdf2Sync } = require('node:crypto');
      const { Buffer: NodeBuffer } = require('node:buffer');
      return new Uint8Array(pbkdf2Sync(NodeBuffer.from(password), NodeBuffer.from(salt), 2, 32, 'sha256'));
    }),
  },
}));

jest.mock('expo-crypto', () => {
  const { createCipheriv, createDecipheriv } = require('node:crypto');
  const { Buffer: NodeBuffer } = require('node:buffer');
  let sequence = 0;
  return {
    getRandomBytesAsync: jest.fn(async (length: number) => Uint8Array.from({ length }, () => ++sequence & 255)),
    AESEncryptionKey: { import: async (bytes: Uint8Array) => NodeBuffer.from(bytes) },
    AESSealedData: { fromParts: (nonce: Uint8Array, ciphertext: Uint8Array, tag: Uint8Array) => ({ nonce, ciphertext, tag }) },
    aesEncryptAsync: async (plaintext: Uint8Array, key: Uint8Array, options: { nonce: { bytes: Uint8Array }; additionalData: Uint8Array }) => {
      const cipher = createCipheriv('aes-256-gcm', key, options.nonce.bytes);
      cipher.setAAD(options.additionalData);
      const ciphertext = NodeBuffer.concat([cipher.update(plaintext), cipher.final()]);
      const tag = cipher.getAuthTag();
      return { ciphertext: async () => new Uint8Array(ciphertext), tag: async () => new Uint8Array(tag) };
    },
    aesDecryptAsync: async (sealed: { nonce: Uint8Array; ciphertext: Uint8Array; tag: Uint8Array }, key: Uint8Array, options: { additionalData: Uint8Array }) => {
      const cipher = createDecipheriv('aes-256-gcm', key, sealed.nonce);
      cipher.setAAD(options.additionalData);
      cipher.setAuthTag(sealed.tag);
      return new Uint8Array(NodeBuffer.concat([cipher.update(sealed.ciphertext), cipher.final()]));
    },
  };
});

const params = { iterations: 3, memoryKiB: 65_536, parallelism: 1 };
const payload: VaultPayload = {
  schemaVersion: 1,
  vaultId: '12345678-1234-4234-8234-123456789abc',
  createdUtc: '2026-09-22T00:00:00.000Z',
  updatedUtc: '2026-09-22T00:00:00.000Z',
  settings: { idleLockMinutes: 5 },
  entries: [],
};

describe('v2 vault crypto with real AES-GCM and a KDF stand-in', () => {
  beforeEach(() => jest.clearAllMocks());
  it('accepts authenticated provider slack and still rejects tampering', async () => {
    const crypto = require('expo-crypto');
    const decrypt = crypto.aesDecryptAsync;
    const buffers: Uint8Array[] = [];
    const spy = jest.spyOn(crypto, 'aesDecryptAsync').mockImplementation(async (...args) => {
      const plaintext = await decrypt(...args);
      const padded = new Uint8Array(plaintext.length + 16);
      padded.set(plaintext);
      buffers.push(padded);
      return padded;
    });
    try {
      const bytes = await encryptVaultV2(payload, 'password', params);
      expect(await decryptVaultV2(bytes, 'password')).toEqual(payload);
      expect(buffers).toHaveLength(2);
      expect(buffers.every((buffer) => buffer.every((byte) => byte === 0))).toBe(true);
      bytes[bytes.length - 1] ^= 1;
      await expect(decryptVaultV2(bytes, 'password')).rejects.toThrow();
    } finally {
      spy.mockRestore();
    }
  });
  it('rejects nonzero provider slack and clears the returned buffer', async () => {
    const crypto = require('expo-crypto');
    const decrypt = crypto.aesDecryptAsync;
    let padded: Uint8Array | undefined;
    const spy = jest.spyOn(crypto, 'aesDecryptAsync').mockImplementation(async (...args) => {
      const plaintext = await decrypt(...args);
      padded = new Uint8Array(plaintext.length + 1);
      padded.set(plaintext);
      padded[padded.length - 1] = 1;
      return padded;
    });
    try {
      const bytes = await encryptVaultV2(payload, 'password', params);
      await expect(decryptVaultV2(bytes, 'password')).rejects.toThrow('invalid decrypted payload');
      expect(padded?.every((byte) => byte === 0)).toBe(true);
    } finally {
      spy.mockRestore();
    }
  });
  it('round-trips a secure note inside authenticated encrypted content', async () => {
    const note: VaultPayload = { ...payload, entries: [{ id: payload.vaultId, kind: 'note', title: 'Private note', username: '', password: '', url: '', notes: 'PrivateBodySentinel', folder: 'Personal', tags: ['Paper'], favorite: false, createdUtc: payload.createdUtc, updatedUtc: payload.updatedUtc }] };
    const bytes = await encryptVaultV2(note, 'password', params);
    expect(new TextDecoder().decode(bytes)).not.toContain('PrivateBodySentinel');
    expect(await decryptVaultV2(bytes, 'password')).toEqual(note);
  });
  it('encrypts folder and tag names without exposing them in metadata', async () => {
    const labeled: VaultPayload = { ...payload, entries: [{ id: payload.vaultId, title: 'Login', username: '', password: 'secret', url: '', notes: '', favorite: false, folder: 'PrivateFolderSentinel', tags: ['PrivateTagSentinel'], createdUtc: payload.createdUtc, updatedUtc: payload.updatedUtc }] };
    const bytes = await encryptVaultV2(labeled, 'password', params);
    const stored = new TextDecoder().decode(bytes);
    expect(stored).not.toContain('PrivateFolderSentinel');
    expect(stored).not.toContain('PrivateTagSentinel');
    expect(await decryptVaultV2(bytes, 'password')).toEqual(labeled);
  });

  it('round-trips exact non-ASCII password bytes with separate nonces', async () => {
    const password = ' é🔐  ';
    const bytes = await encryptVaultV2(payload, password, params);
    const header = parseV2EnvelopeHeader(bytes);
    expect(header.wrappingNonce).not.toEqual(header.payloadNonce);
    expect(bytes).toHaveLength(152 + new TextEncoder().encode(JSON.stringify(payload)).byteLength);
    expect(await decryptVaultV2(bytes, password)).toEqual(payload);
    await expect(decryptVaultV2(bytes, 'é🔐')).rejects.toThrow();
  });

  it.each([0, 24, 40, 56, 72, 88, 136])('rejects authenticated-byte mutation at offset %i', async (offset) => {
    const bytes = await encryptVaultV2(payload, 'password', params);
    const changed = bytes.slice();
    changed[offset] ^= 1;
    await expect(decryptVaultV2(changed, 'password')).rejects.toThrow();
  });

  it('rejects an oversized or malformed header before KDF work', async () => {
    const bytes = await encryptVaultV2(payload, 'password', params);
    const changed = bytes.slice();
    changed[84] = 0xff;
    jest.clearAllMocks();
    await expect(decryptVaultV2(changed, 'password')).rejects.toThrow('length');
    expect(PasswordCryptoModule.deriveArgon2id).not.toHaveBeenCalled();
  });

  it('saves with a fresh payload nonce and the same wrapped key', async () => {
    const { encrypted, key } = await createVaultV2(payload, 'old password', params);
    const updated = { ...payload, updatedUtc: '2026-09-23T00:00:00.000Z' };
    const saved = await saveVaultV2(updated, key, encrypted);
    expect(saved.slice(88, 136)).toEqual(encrypted.slice(88, 136));
    expect(saved.slice(72, 84)).not.toEqual(encrypted.slice(72, 84));
    expect(await decryptVaultV2(saved, 'old password')).toEqual(updated);
    key.fill(0);
  });

  it('rewraps the same vault key without changing payload ciphertext', async () => {
    const { encrypted, key } = await createVaultV2(payload, 'old password', params);
    const changed = await rewrapVaultV2(encrypted, key, 'new password', params);
    expect(changed.slice(136)).toEqual(encrypted.slice(136));
    expect(changed.slice(24, 40)).not.toEqual(encrypted.slice(24, 40));
    expect(changed.slice(56, 68)).not.toEqual(encrypted.slice(56, 68));
    await expect(decryptVaultV2(changed, 'old password')).rejects.toThrow();
    const opened = await openVaultV2(changed, 'new password');
    expect(opened.payload).toEqual(payload);
    expect(opened.key).toEqual(key);
    key.fill(0);
    opened.key.fill(0);
  });
});

it('opens an independently encrypted vault using real Argon2id and AES-GCM', async () => {
  const { argon2Sync, randomBytes } = require('node:crypto');
  const { getRandomBytesAsync } = require('expo-crypto');
  const derive = PasswordCryptoModule.deriveArgon2id as jest.Mock;
  const previousDerive = derive.getMockImplementation();
  const previousRandom = getRandomBytesAsync.getMockImplementation();
  derive.mockImplementation(async (password: Uint8Array, salt: Uint8Array, iterations: number, memoryKiB: number, parallelism: number) => new Uint8Array(argon2Sync('argon2id', {
    message: password, nonce: salt, passes: iterations, memory: memoryKiB, parallelism, tagLength: 32,
  })));
  getRandomBytesAsync.mockImplementation(async (length: number) => new Uint8Array(randomBytes(length)));
  const password = randomBytes(32).toString('hex');
  try {
    const first = await createVaultV2(payload, password, params);
    const second = await createVaultV2(payload, password, params);
    try {
      expect(first.encrypted).not.toEqual(second.encrypted);
      expect(first.key).not.toEqual(second.key);
      const reopened = await openVaultV2(first.encrypted, password);
      try {
        expect(reopened.payload).toEqual(payload);
        expect(reopened.key).toEqual(first.key);
      } finally { reopened.key.fill(0); }
      await expect(openVaultV2(first.encrypted, randomBytes(32).toString('hex'))).rejects.toThrow();
      const tampered = first.encrypted.slice();
      tampered[tampered.length - 1] ^= 1;
      await expect(openVaultV2(tampered, password)).rejects.toThrow();
    } finally {
      first.key.fill(0);
      second.key.fill(0);
    }
  } finally {
    derive.mockImplementation(previousDerive!);
    getRandomBytesAsync.mockImplementation(previousRandom);
  }
});
