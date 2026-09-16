import { generatePassword } from './password-generator';

describe('generatePassword', () => {
  it('uses defaults and selected groups', async () => {
    const password = await generatePassword({ length: 20 }, async (length) => new Uint8Array(length).fill(0));
    expect(password).toHaveLength(20);
    expect(password).toMatch(/^[a-z]+$/);
  });

  it('rejects invalid lengths and empty groups', async () => {
    await expect(generatePassword({ length: 7 })).rejects.toThrow('length');
    await expect(generatePassword({ length: 129 })).rejects.toThrow('length');
    await expect(generatePassword({ length: 8, lowercase: false, uppercase: false, numbers: false, symbols: false })).rejects.toThrow('alphabet');
  });

  it('rejects biased bytes instead of mapping them', async () => {
    const password = await generatePassword({ length: 8, lowercase: true, uppercase: false, numbers: false, symbols: false }, async (length) => {
      const bytes = new Uint8Array(length);
      bytes[0] = 255;
      return bytes;
    });
    expect(password).toBe('aaaaaaaa');
  });
});
