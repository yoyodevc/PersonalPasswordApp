import {
  buildV2EnvelopeHeader,
  MAX_V2_ENVELOPE_BYTES,
  parseV2EnvelopeHeader,
  v2KeyWrapAad,
  v2PayloadAad,
  type V2EnvelopeHeader,
} from './envelope-v2';

const headerFields: V2EnvelopeHeader = {
  iterations: 3,
  memoryKiB: 65_536,
  parallelism: 1,
  salt: Uint8Array.from({ length: 16 }, (_, index) => index),
  vaultId: Uint8Array.from({ length: 16 }, (_, index) => index + 16),
  wrappingNonce: Uint8Array.from({ length: 12 }, (_, index) => index + 32),
  payloadNonce: Uint8Array.from({ length: 12 }, (_, index) => index + 44),
  ciphertextLength: 3,
};

function envelope(): Uint8Array {
  const bytes = new Uint8Array(155);
  bytes.set(buildV2EnvelopeHeader(headerFields));
  return bytes;
}

describe('v2 envelope', () => {
  it('round-trips the exact fixed header and length', () => {
    const bytes = envelope();
    expect(Array.from(bytes.subarray(0, 12))).toEqual([80, 80, 86, 76, 84, 48, 48, 50, 2, 0, 2, 1]);
    expect(parseV2EnvelopeHeader(bytes)).toEqual(headerFields);
  });

  it('rejects malformed data before key derivation', () => {
    const bytes = envelope();
    const bad = (offset: number, value: number) => {
      const changed = bytes.slice();
      changed[offset] = value;
      return changed;
    };
    expect(() => parseV2EnvelopeHeader(bad(0, 0))).toThrow('format');
    expect(() => parseV2EnvelopeHeader(bad(8, 3))).toThrow('unsupported');
    expect(() => parseV2EnvelopeHeader(bad(10, 1))).toThrow('unsupported');
    expect(() => parseV2EnvelopeHeader(bad(11, 2))).toThrow('unsupported');
    expect(() => parseV2EnvelopeHeader(bad(12, 1))).toThrow('iterations');
    expect(() => parseV2EnvelopeHeader(bad(18, 0))).toThrow('memory');
    expect(() => parseV2EnvelopeHeader(bad(20, 0))).toThrow('parallelism');
    expect(() => parseV2EnvelopeHeader(bad(68, 47))).toThrow('wrapped key');
    expect(() => parseV2EnvelopeHeader(bad(84, 4))).toThrow('length');
    expect(() => parseV2EnvelopeHeader(bytes.subarray(0, 154))).toThrow('length');
    expect(() => parseV2EnvelopeHeader(new Uint8Array(156).map((_, index) => bytes[index] ?? 0))).toThrow('length');
    expect(() => parseV2EnvelopeHeader(new Uint8Array(MAX_V2_ENVELOPE_BYTES + 1))).toThrow('length');
  });

  it('binds key-wrap and payload to distinct exact AAD byte ranges', () => {
    const header = buildV2EnvelopeHeader(headerFields);
    const wrap = v2KeyWrapAad(header);
    const payload = v2PayloadAad(header);
    expect(Array.from(wrap)).toEqual([...new TextEncoder().encode('ppvault:key-wrap:v2'), ...header.slice(0, 72)]);
    expect(Array.from(payload)).toEqual([...new TextEncoder().encode('ppvault:payload:v2'), ...header.slice(0, 10), header[11], ...header.slice(40, 56), ...header.slice(72, 88)]);
    const changedKdf = header.slice();
    changedKdf[24] ^= 1;
    expect(v2KeyWrapAad(changedKdf)).not.toEqual(wrap);
    expect(v2PayloadAad(changedKdf)).toEqual(payload);
    const changedPayload = header.slice();
    changedPayload[72] ^= 1;
    expect(v2KeyWrapAad(changedPayload)).toEqual(wrap);
    expect(v2PayloadAad(changedPayload)).not.toEqual(payload);
  });
});
