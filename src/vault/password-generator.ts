import { getRandomBytesAsync } from 'expo-crypto';

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export type PasswordGeneratorOptions = {
  length?: number;
  lowercase?: boolean;
  uppercase?: boolean;
  numbers?: boolean;
  symbols?: boolean;
};

const defaults: Required<PasswordGeneratorOptions> = {
  length: 20,
  lowercase: true,
  uppercase: true,
  numbers: true,
  symbols: true,
};

const groups = {
  lowercase: 'abcdefghijklmnopqrstuvwxyz',
  uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  numbers: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.?',
};

export async function generatePassword(
  options: PasswordGeneratorOptions = {},
  randomBytes: (length: number) => Promise<Uint8Array> = getRandomBytesAsync,
): Promise<string> {
  const settings = { ...defaults, ...options };
  if (!Number.isInteger(settings.length) || settings.length < PASSWORD_MIN_LENGTH || settings.length > PASSWORD_MAX_LENGTH) {
    throw new Error('invalid password length');
  }

  const alphabet = Object.entries(groups)
    .filter(([name]) => settings[name as keyof typeof groups])
    .map(([, characters]) => characters)
    .join('');
  if (!alphabet) throw new Error('empty password alphabet');

  const limit = Math.floor(256 / alphabet.length) * alphabet.length;
  let result = '';
  while (result.length < settings.length) {
    const bytes = await randomBytes(Math.max(16, (settings.length - result.length) * 2));
    for (const byte of bytes) {
      if (byte >= limit) continue;
      result += alphabet[byte % alphabet.length];
      if (result.length === settings.length) break;
    }
  }
  return result;
}
