export class MasterPasswordError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MasterPasswordError';
  }
}

export function validateMasterPassword(password: string): string {
  if (typeof password !== 'string' || hasUnpairedSurrogate(password)) {
    throw new MasterPasswordError('invalid master password');
  }
  const scalarCount = Array.from(password).length;
  const byteCount = new TextEncoder().encode(password).byteLength;
  if (scalarCount < 15 || scalarCount > 128 || byteCount > 1024) {
    throw new MasterPasswordError('master password must be 15-128 characters');
  }
  return password;
}

export function validateMasterPasswordPair(password: string, confirmation: string): string {
  const valid = validateMasterPassword(password);
  if (valid !== confirmation) throw new MasterPasswordError('master passwords do not match');
  return valid;
}

function hasUnpairedSurrogate(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = value.charCodeAt(index + 1);
      if (next < 0xdc00 || next > 0xdfff) return true;
      index += 1;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      return true;
    }
  }
  return false;
}
