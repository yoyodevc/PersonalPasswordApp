export const ENVELOPE_HEADER_BYTES = 48;
export const ENVELOPE_TAG_BYTES = 16;
export const MAX_CIPHERTEXT_BYTES = 16 * 1024 * 1024;
export const MIN_PBKDF2_ITERATIONS = 600_000;
export const MAX_PBKDF2_ITERATIONS = 5_000_000;
export const DEFAULT_PBKDF2_ITERATIONS = 1_000_000;

const MAGIC = Uint8Array.from([0x50, 0x50, 0x56, 0x41, 0x55, 0x4c, 0x54, 0x31]);
const ENVELOPE_VERSION = 1;
const KDF_ID = 1;
const CIPHER_ID = 1;

export type EnvelopeHeader = {
  iterations: number;
  salt: Uint8Array;
  nonce: Uint8Array;
  ciphertextLength: number;
};

export function buildEnvelopeHeader(header: EnvelopeHeader): Uint8Array {
  validateHeaderFields(header);

  const bytes = new Uint8Array(ENVELOPE_HEADER_BYTES);
  bytes.set(MAGIC, 0);
  const view = new DataView(bytes.buffer);
  view.setUint16(8, ENVELOPE_VERSION, true);
  view.setUint8(10, KDF_ID);
  view.setUint8(11, CIPHER_ID);
  view.setUint32(12, header.iterations, true);
  bytes.set(header.salt, 16);
  bytes.set(header.nonce, 32);
  view.setUint32(44, header.ciphertextLength, true);
  return bytes;
}

export function parseEnvelopeHeader(
  bytes: Uint8Array,
  envelopeLength?: number,
): EnvelopeHeader {
  if (bytes.byteLength < ENVELOPE_HEADER_BYTES) {
    throw new Error('invalid header length');
  }

  if (!MAGIC.every((byte, index) => bytes[index] === byte)) {
    throw new Error('invalid format');
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint16(8, true) !== ENVELOPE_VERSION || view.getUint8(10) !== KDF_ID || view.getUint8(11) !== CIPHER_ID) {
    throw new Error('unsupported format');
  }

  const header: EnvelopeHeader = {
    iterations: view.getUint32(12, true),
    salt: bytes.slice(16, 32),
    nonce: bytes.slice(32, 44),
    ciphertextLength: view.getUint32(44, true),
  };
  validateHeaderFields(header);

  if (envelopeLength !== undefined && envelopeLength !== ENVELOPE_HEADER_BYTES + ENVELOPE_TAG_BYTES + header.ciphertextLength) {
    throw new Error('invalid envelope length');
  }
  return header;
}

function validateHeaderFields(header: EnvelopeHeader): void {
  if (!Number.isInteger(header.iterations) || header.iterations < MIN_PBKDF2_ITERATIONS || header.iterations > MAX_PBKDF2_ITERATIONS) {
    throw new Error('invalid iterations');
  }
  if (header.salt.byteLength !== 16 || header.nonce.byteLength !== 12) {
    throw new Error('invalid header bytes');
  }
  if (!Number.isInteger(header.ciphertextLength) || header.ciphertextLength < 0 || header.ciphertextLength > MAX_CIPHERTEXT_BYTES) {
    throw new Error('invalid ciphertext length');
  }
}
