import { generatePassword } from './password-generator';

describe('generatePassword', () => {
  it('uses defaults and selected groups', async () => {
    const password = await generatePassword({}, async (length) => Uint8Array.from({ length }, (_, index) => [0, 26, 52, 62][index % 4]));
    expect(password).toHaveLength(24);
    expect(password).toMatch(/[a-z]/);
    expect(password).toMatch(/[A-Z]/);
    expect(password).toMatch(/[0-9]/);
    expect(password).toMatch(/[^a-zA-Z0-9]/);
    const lowercase = await generatePassword({ length: 16, uppercase: false, numbers: false, symbols: false }, async (length) => new Uint8Array(length));
    expect(lowercase).toMatch(/^[a-z]{16}$/);
  });

  it('rejects invalid lengths and empty groups', async () => {
    await expect(generatePassword({ length: 15 })).rejects.toThrow('length');
    await expect(generatePassword({ length: 129 })).rejects.toThrow('length');
    await expect(generatePassword({ length: 16, lowercase: false, uppercase: false, numbers: false, symbols: false })).rejects.toThrow('alphabet');
  });

  it('retries candidates missing an enabled group', async () => {
    let calls = 0;
    const password = await generatePassword({ length: 16, numbers: false, symbols: false }, async (length) => {
      const bytes = new Uint8Array(length);
      if (++calls === 2) bytes[1] = 26;
      return bytes;
    });
    expect(calls).toBe(2);
    expect(password).toMatch(/[a-z]/);
    expect(password).toMatch(/[A-Z]/);
  });

  it('rejects biased bytes instead of mapping them', async () => {
    const password = await generatePassword({ length: 16, lowercase: true, uppercase: false, numbers: false, symbols: false }, async (length) => {
      const bytes = new Uint8Array(length);
      bytes[0] = 255;
      return bytes;
    });
    expect(password).toBe('aaaaaaaaaaaaaaaa');
  });
});
