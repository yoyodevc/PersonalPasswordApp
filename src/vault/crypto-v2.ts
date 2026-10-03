import {
  AESEncryptionKey,
  AESSealedData,
  aesDecryptAsync,
  aesEncryptAsync,
  getRandomBytesAsync,
} from 'expo-crypto';

import PasswordCryptoModule from '../../modules/password-crypto/src/PasswordCryptoModule';
import {
  buildV2EnvelopeHeader,
  parseV2EnvelopeHeader,
  validateArgon2Parameters,
  v2KeyWrapAad,
  v2PayloadAad,
  V2_HEADER_BYTES,
  V2_TAG_BYTES,
  V2_WRAPPED_KEY_BYTES,
  type Argon2Parameters,
} from './envelope-v2';
import { encodeVaultPayload, parseVaultPayload, type VaultPayload } from './schema';

export async function deriveArgon2idKey(passwordBytes: Uint8Array, salt: Uint8Array, params: Argon2Parameters): Promise<Uint8Array> {
  validateArgon2Parameters(params);
  if (salt.byteLength !== 16) throw new Error('invalid salt');
  const key = await PasswordCryptoModule.deriveArgon2id(passwordBytes, salt, params.iterations, params.memoryKiB, params.parallelism);
  if (key.byteLength !== 32) {
    key.fill(0);
    throw new Error('invalid derived key');
  }
  return key;
}

export async function encryptVaultV2(payload: VaultPayload, password: string, params: Argon2Parameters): Promise<Uint8Array> {
  const created = await createVaultV2(payload, password, params);
  created.key.fill(0);
  return created.encrypted;
}

export async function createVaultV2(payload: VaultPayload, password: string, params: Argon2Parameters): Promise<{ encrypted: Uint8Array; key: Uint8Array }> {
  validateArgon2Parameters(params);
  const plaintext = encodeVaultPayload(payload);
  const passwordBytes = new TextEncoder().encode(password);
  let vaultKey: Uint8Array | undefined;
  let wrappingKey: Uint8Array | undefined;
  try {
    vaultKey = await getRandomBytesAsync(32);
    if (vaultKey.byteLength !== 32) throw new Error('invalid vault key');
    const salt = await getRandomBytesAsync(16);
    const wrappingNonce = await getRandomBytesAsync(12);
    const payloadNonce = await getRandomBytesAsync(12);
    const header = buildV2EnvelopeHeader({
      ...params,
      salt,
      vaultId: uuidBytes(payload.vaultId),
      wrappingNonce,
      payloadNonce,
      ciphertextLength: plaintext.byteLength,
    });
    wrappingKey = await deriveArgon2idKey(passwordBytes, salt, params);
    const wrapped = await seal(vaultKey, wrappingKey, wrappingNonce, v2KeyWrapAad(header));
    if (wrapped.byteLength !== V2_WRAPPED_KEY_BYTES) throw new Error('invalid wrapped key');
    const content = await seal(plaintext, vaultKey, payloadNonce, v2PayloadAad(header));
    if (content.byteLength !== plaintext.byteLength + V2_TAG_BYTES) throw new Error('invalid encrypted payload');
    const encrypted = joinBytes(header, wrapped, content);
    const key = vaultKey;
    vaultKey = undefined;
    return { encrypted, key };
  } finally {
    passwordBytes.fill(0);
    plaintext.fill(0);
    vaultKey?.fill(0);
    wrappingKey?.fill(0);
  }
}

export async function decryptVaultV2(envelope: Uint8Array, password: string): Promise<VaultPayload> {
  const opened = await openVaultV2(envelope, password);
  opened.key.fill(0);
  return opened.payload;
}

export async function openVaultV2(envelope: Uint8Array, password: string): Promise<{ payload: VaultPayload; key: Uint8Array }> {
  const headerFields = parseV2EnvelopeHeader(envelope);
  const header = envelope.subarray(0, V2_HEADER_BYTES);
  const passwordBytes = new TextEncoder().encode(password);
  let wrappingKey: Uint8Array | undefined;
  let vaultKey: Uint8Array | undefined;
  let plaintext: Uint8Array | undefined;
  try {
    wrappingKey = await deriveArgon2idKey(passwordBytes, headerFields.salt, headerFields);
    vaultKey = await open(
      envelope.subarray(V2_HEADER_BYTES, V2_HEADER_BYTES + V2_WRAPPED_KEY_BYTES),
      wrappingKey,
      headerFields.wrappingNonce,
      v2KeyWrapAad(header),
    );
    if (vaultKey.byteLength !== 32) throw new Error('invalid wrapped key');
    plaintext = await open(
      envelope.subarray(V2_HEADER_BYTES + V2_WRAPPED_KEY_BYTES),
      vaultKey,
      headerFields.payloadNonce,
      v2PayloadAad(header),
    );
    const payload = parseVaultPayload(new TextDecoder('utf-8', { fatal: true }).decode(plaintext));
    if (!uuidBytes(payload.vaultId).every((byte, index) => byte === headerFields.vaultId[index])) {
      throw new Error('vault ID mismatch');
    }
    const key = vaultKey;
    vaultKey = undefined;
    return { payload, key };
  } finally {
    passwordBytes.fill(0);
    wrappingKey?.fill(0);
    vaultKey?.fill(0);
    plaintext?.fill(0);
  }
}

export async function saveVaultV2(payload: VaultPayload, key: Uint8Array, envelope: Uint8Array): Promise<Uint8Array> {
  const current = parseV2EnvelopeHeader(envelope);
  if (key.byteLength !== 32 || !uuidBytes(payload.vaultId).every((byte, index) => byte === current.vaultId[index])) throw new Error('vault mismatch');
  const plaintext = encodeVaultPayload(payload);
  try {
    const header = buildV2EnvelopeHeader({ ...current, payloadNonce: await getRandomBytesAsync(12), ciphertextLength: plaintext.byteLength });
    const content = await seal(plaintext, key, header.subarray(72, 84), v2PayloadAad(header));
    return joinBytes(header, envelope.subarray(V2_HEADER_BYTES, V2_HEADER_BYTES + V2_WRAPPED_KEY_BYTES), content);
  } finally {
    plaintext.fill(0);
  }
}

export async function rewrapVaultV2(envelope: Uint8Array, key: Uint8Array, password: string, params: Argon2Parameters): Promise<Uint8Array> {
  const current = parseV2EnvelopeHeader(envelope);
  validateArgon2Parameters(params);
  if (key.byteLength !== 32) throw new Error('invalid vault key');
  const passwordBytes = new TextEncoder().encode(password);
  let wrappingKey: Uint8Array | undefined;
  try {
    const header = buildV2EnvelopeHeader({
      ...current,
      ...params,
      salt: await getRandomBytesAsync(16),
      wrappingNonce: await getRandomBytesAsync(12),
    });
    wrappingKey = await deriveArgon2idKey(passwordBytes, header.subarray(24, 40), params);
    const wrapped = await seal(key, wrappingKey, header.subarray(56, 68), v2KeyWrapAad(header));
    return joinBytes(header, wrapped, envelope.subarray(V2_HEADER_BYTES + V2_WRAPPED_KEY_BYTES));
  } finally {
    passwordBytes.fill(0);
    wrappingKey?.fill(0);
  }
}

async function seal(plaintext: Uint8Array, keyBytes: Uint8Array, nonce: Uint8Array, aad: Uint8Array): Promise<Uint8Array> {
  const key = await AESEncryptionKey.import(keyBytes);
  const sealed = await aesEncryptAsync(plaintext, key, { nonce: { bytes: nonce }, additionalData: aad, tagLength: 16 });
  const ciphertext = await sealed.ciphertext({ encoding: 'bytes', includeTag: false });
  const tag = await sealed.tag('bytes');
  if (!(ciphertext instanceof Uint8Array) || !(tag instanceof Uint8Array) || tag.byteLength !== V2_TAG_BYTES) {
    throw new Error('invalid encrypted payload');
  }
  return joinBytes(ciphertext, tag);
}

async function open(sealedBytes: Uint8Array, keyBytes: Uint8Array, nonce: Uint8Array, aad: Uint8Array): Promise<Uint8Array> {
  const key = await AESEncryptionKey.import(keyBytes);
  const sealed = AESSealedData.fromParts(nonce, sealedBytes.subarray(0, -V2_TAG_BYTES), sealedBytes.subarray(-V2_TAG_BYTES));
  const plaintext = await aesDecryptAsync(sealed, key, { additionalData: aad, output: 'bytes' });
  if (!(plaintext instanceof Uint8Array)) throw new Error('invalid decrypted payload');
  const expectedLength = sealedBytes.byteLength - V2_TAG_BYTES;
  if (plaintext.byteLength < expectedLength || plaintext.subarray(expectedLength).some((byte) => byte !== 0)) {
    plaintext.fill(0);
    throw new Error('invalid decrypted payload');
  }
  if (plaintext.byteLength > expectedLength) {
    const trimmed = plaintext.slice(0, expectedLength);
    plaintext.fill(0);
    return trimmed;
  }
  return plaintext;
}

function uuidBytes(uuid: string): Uint8Array {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(uuid)) throw new Error('invalid vault ID');
  const hex = uuid.replace(/-/g, '');
  return Uint8Array.from({ length: 16 }, (_, index) => Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16));
}

function joinBytes(...parts: Uint8Array[]): Uint8Array {
  const bytes = new Uint8Array(parts.reduce((length, part) => length + part.byteLength, 0));
  let offset = 0;
  for (const part of parts) {
    bytes.set(part, offset);
    offset += part.byteLength;
  }
  return bytes;
}
