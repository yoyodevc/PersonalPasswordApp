import {
  buildEnvelopeHeader,
  MAX_CIPHERTEXT_BYTES,
  parseEnvelopeHeader,
} from './envelope';

const salt = Uint8Array.from({ length: 16 }, (_, index) => index);
const nonce = Uint8Array.from({ length: 12 }, (_, index) => index + 16);

describe('vault envelope header', () => {
  it('round-trips the fixed v1 header layout', () => {
    const header = buildEnvelopeHeader({
      iterations: 1_000_000,
      salt,
      nonce,
      ciphertextLength: 3,
    });

    expect(header).toHaveLength(48);
    expect(parseEnvelopeHeader(header, 67)).toEqual({
      iterations: 1_000_000,
      salt,
      nonce,
      ciphertextLength: 3,
    });
  });

  it('rejects a changed magic byte', () => {
    const header = buildEnvelopeHeader({
      iterations: 1_000_000,
      salt,
      nonce,
      ciphertextLength: 0,
    });
    header[0] ^= 1;

    expect(() => parseEnvelopeHeader(header, 64)).toThrow('format');
  });

  it('rejects invalid iterations and ciphertext bounds', () => {
    expect(() =>
      buildEnvelopeHeader({ iterations: 599_999, salt, nonce, ciphertextLength: 0 }),
    ).toThrow('iterations');
    expect(() =>
      buildEnvelopeHeader({
        iterations: 1_000_000,
        salt,
        nonce,
        ciphertextLength: MAX_CIPHERTEXT_BYTES + 1,
      }),
    ).toThrow('ciphertext');
  });

  it('rejects truncated and trailing envelopes', () => {
    const header = buildEnvelopeHeader({
      iterations: 1_000_000,
      salt,
      nonce,
      ciphertextLength: 1,
    });

    expect(() => parseEnvelopeHeader(header.subarray(0, 47), 65)).toThrow('header');
    expect(() => parseEnvelopeHeader(header, 66)).toThrow('length');
  });
});
