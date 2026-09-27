import { MAX_CIPHERTEXT_BYTES } from './envelope';

export const V2_HEADER_BYTES = 88;
export const V2_WRAPPED_KEY_BYTES = 48;
export const V2_TAG_BYTES = 16;
export const MAX_V2_ENVELOPE_BYTES = V2_HEADER_BYTES + V2_WRAPPED_KEY_BYTES + MAX_CIPHERTEXT_BYTES + V2_TAG_BYTES;

const MAGIC = new TextEncoder().encode('PPVLT002');

export type Argon2Parameters = {
  iterations: number;
  memoryKiB: number;
  parallelism: number;
};

export type V2EnvelopeHeader = Argon2Parameters & {
  salt: Uint8Array;
  vaultId: Uint8Array;
  wrappingNonce: Uint8Array;
  payloadNonce: Uint8Array;
  ciphertextLength: number;
};

export function validateArgon2Parameters(params: Argon2Parameters): void {
  if (!Number.isInteger(params.iterations) || params.iterations < 2 || params.iterations > 10) {
    throw new Error('invalid Argon2 iterations');
  }
  if (!Number.isInteger(params.memoryKiB) || params.memoryKiB < 19_456 || params.memoryKiB > 262_144) {
    throw new Error('invalid Argon2 memory');
  }
  if (!Number.isInteger(params.parallelism) || params.parallelism < 1 || params.parallelism > 4) {
    throw new Error('invalid Argon2 parallelism');
  }
}

export function buildV2EnvelopeHeader(header: V2EnvelopeHeader): Uint8Array {
  validateV2HeaderFields(header);
  const bytes = new Uint8Array(V2_HEADER_BYTES);
  const view = new DataView(bytes.buffer);
  bytes.set(MAGIC, 0);
  view.setUint16(8, 2, true);
  view.setUint8(10, 2);
  view.setUint8(11, 1);
  view.setUint32(12, header.iterations, true);
  view.setUint32(16, header.memoryKiB, true);
  view.setUint32(20, header.parallelism, true);
  bytes.set(header.salt, 24);
  bytes.set(header.vaultId, 40);
  bytes.set(header.wrappingNonce, 56);
  view.setUint32(68, V2_WRAPPED_KEY_BYTES, true);
  bytes.set(header.payloadNonce, 72);
  view.setUint32(84, header.ciphertextLength, true);
  return bytes;
}

export function parseV2EnvelopeHeader(envelope: Uint8Array): V2EnvelopeHeader {
  if (envelope.byteLength < V2_HEADER_BYTES + V2_WRAPPED_KEY_BYTES + V2_TAG_BYTES || envelope.byteLength > MAX_V2_ENVELOPE_BYTES) {
    throw new Error('invalid envelope length');
  }
  if (!MAGIC.every((byte, index) => envelope[index] === byte)) throw new Error('invalid format');
  const view = new DataView(envelope.buffer, envelope.byteOffset, envelope.byteLength);
  if (view.getUint16(8, true) !== 2 || view.getUint8(10) !== 2 || view.getUint8(11) !== 1) {
    throw new Error('unsupported format');
  }
  if (view.getUint32(68, true) !== V2_WRAPPED_KEY_BYTES) throw new Error('invalid wrapped key length');
  const header: V2EnvelopeHeader = {
    iterations: view.getUint32(12, true),
    memoryKiB: view.getUint32(16, true),
    parallelism: view.getUint32(20, true),
    salt: envelope.slice(24, 40),
    vaultId: envelope.slice(40, 56),
    wrappingNonce: envelope.slice(56, 68),
    payloadNonce: envelope.slice(72, 84),
    ciphertextLength: view.getUint32(84, true),
  };
  validateV2HeaderFields(header);
  if (envelope.byteLength !== V2_HEADER_BYTES + V2_WRAPPED_KEY_BYTES + header.ciphertextLength + V2_TAG_BYTES) {
    throw new Error('invalid envelope length');
  }
  return header;
}

export function v2KeyWrapAad(header: Uint8Array): Uint8Array {
  if (header.byteLength !== V2_HEADER_BYTES) throw new Error('invalid header length');
  return joinBytes(new TextEncoder().encode('ppvault:key-wrap:v2'), header.subarray(0, 72));
}

export function v2PayloadAad(header: Uint8Array): Uint8Array {
  if (header.byteLength !== V2_HEADER_BYTES) throw new Error('invalid header length');
  return joinBytes(new TextEncoder().encode('ppvault:payload:v2'), header.subarray(0, 10), header.subarray(11, 12), header.subarray(40, 56), header.subarray(72, 88));
}

function validateV2HeaderFields(header: V2EnvelopeHeader): void {
  validateArgon2Parameters(header);
  if (header.salt.byteLength !== 16 || header.vaultId.byteLength !== 16 || header.wrappingNonce.byteLength !== 12 || header.payloadNonce.byteLength !== 12) {
    throw new Error('invalid header bytes');
  }
  if (!Number.isInteger(header.ciphertextLength) || header.ciphertextLength < 0 || header.ciphertextLength > MAX_CIPHERTEXT_BYTES) {
    throw new Error('invalid ciphertext length');
  }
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
