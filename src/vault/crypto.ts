import {
  AESEncryptionKey,
  AESSealedData,
  aesDecryptAsync,
  aesEncryptAsync,
} from 'expo-crypto';

import PasswordCryptoModule from '../../modules/password-crypto/src/PasswordCryptoModule';
import {
  buildEnvelopeHeader,
  DEFAULT_PBKDF2_ITERATIONS,
  ENVELOPE_HEADER_BYTES,
  ENVELOPE_TAG_BYTES,
  parseEnvelopeHeader,
  type EnvelopeHeader,
} from './envelope';
import { encodeVaultPayload, parseVaultPayload, type VaultPayload } from './schema';

export const VAULT_KEY_BYTES = 32;

export function deriveVaultKey(
  passwordBytes: Uint8Array,
  salt: Uint8Array,
  iterations = DEFAULT_PBKDF2_ITERATIONS,
): Promise<Uint8Array> {
  return PasswordCryptoModule.derivePbkdf2HmacSha256(passwordBytes, salt, iterations, VAULT_KEY_BYTES);
}

export async function encryptVault(
  payload: VaultPayload,
  keyBytes: Uint8Array,
  headerFields: Omit<EnvelopeHeader, 'ciphertextLength'> & { nonce: Uint8Array },
): Promise<Uint8Array> {
  const plaintext = encodeVaultPayload(payload);
  const header = buildEnvelopeHeader({ ...headerFields, ciphertextLength: plaintext.byteLength });
  const key = await AESEncryptionKey.import(keyBytes);
  const sealed = await aesEncryptAsync(plaintext, key, {
    nonce: { bytes: headerFields.nonce },
    additionalData: header,
    tagLength: 16,
  });
  const ciphertext = await sealed.ciphertext({ encoding: 'bytes', includeTag: false });
  const tag = await sealed.tag('bytes');
  if (!(ciphertext instanceof Uint8Array) || !(tag instanceof Uint8Array) || tag.byteLength !== ENVELOPE_TAG_BYTES) {
    throw new Error('invalid encrypted payload');
  }
  return joinBytes(header, ciphertext, tag);
}

export async function decryptVault(envelope: Uint8Array, keyBytes: Uint8Array): Promise<VaultPayload> {
  const header = parseEnvelopeHeader(envelope, envelope.byteLength);
  const ciphertextStart = ENVELOPE_HEADER_BYTES;
  const ciphertextEnd = ciphertextStart + header.ciphertextLength;
  const ciphertext = envelope.slice(ciphertextStart, ciphertextEnd);
  const tag = envelope.slice(ciphertextEnd);
  const key = await AESEncryptionKey.import(keyBytes);
  const sealed = AESSealedData.fromParts(header.nonce, ciphertext, tag);
  const plaintext = await aesDecryptAsync(sealed, key, { additionalData: envelope.slice(0, ENVELOPE_HEADER_BYTES), output: 'bytes' });
  if (!(plaintext instanceof Uint8Array)) throw new Error('invalid decrypted payload');
  return parseVaultPayload(new TextDecoder().decode(plaintext));
}

function joinBytes(...parts: Uint8Array[]): Uint8Array {
  const result = new Uint8Array(parts.reduce((total, part) => total + part.byteLength, 0));
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.byteLength;
  }
  return result;
}
