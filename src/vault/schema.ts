export const MAX_PAYLOAD_BYTES = 16 * 1024 * 1024;
export const MAX_ENTRIES = 10_000;
export const MAX_JSON_DEPTH = 16;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const UTC_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

export type VaultEntry = {
  kind?: 'login' | 'note';
  id: string;
  title: string;
  username: string;
  password: string;
  url: string;
  notes: string;
  favorite: boolean;
  folder?: string | null;
  tags?: string[];
  createdUtc: string;
  updatedUtc: string;
};

export type VaultPayload = {
  schemaVersion: 1;
  vaultId: string;
  createdUtc: string;
  updatedUtc: string;
  settings: { idleLockMinutes: 1 | 5 | 15 };
  entries: VaultEntry[];
};

export function parseVaultPayload(json: string): VaultPayload {
  if (new TextEncoder().encode(json).byteLength > MAX_PAYLOAD_BYTES) {
    throw new Error('payload too large');
  }
  scanJson(json);
  const value: unknown = JSON.parse(json);
  assertVaultPayload(value);
  value.entries = value.entries.map((entry) => ({ ...entry, folder: entry.folder ?? null, tags: entry.tags ?? [] }));
  return value;
}

export function encodeVaultPayload(payload: VaultPayload): Uint8Array {
  assertVaultPayload(payload);
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  if (bytes.byteLength > MAX_PAYLOAD_BYTES) {
    throw new Error('payload too large');
  }
  return bytes;
}

function assertVaultPayload(value: unknown): asserts value is VaultPayload {
  assertKeys(value, ['schemaVersion', 'vaultId', 'createdUtc', 'updatedUtc', 'settings', 'entries'], 'payload');
  const payload = value as Record<string, unknown>;
  if (payload.schemaVersion !== 1) throw new Error('unsupported schema');
  assertUuid(payload.vaultId, 'vaultId');
  assertUtc(payload.createdUtc, 'createdUtc');
  assertUtc(payload.updatedUtc, 'updatedUtc');

  assertKeys(payload.settings, ['idleLockMinutes'], 'settings');
  const settings = payload.settings as { idleLockMinutes?: unknown };
  if (![1, 5, 15].includes(settings.idleLockMinutes as number)) {
    throw new Error('invalid idleLockMinutes');
  }

  if (!Array.isArray(payload.entries) || payload.entries.length > MAX_ENTRIES) {
    throw new Error('invalid entries');
  }
  payload.entries.forEach((entry) => assertEntry(entry));
}

function assertEntry(value: unknown): asserts value is VaultEntry {
  const labels = isRecord(value) ? ['kind', 'folder', 'tags'].filter((key) => Object.prototype.hasOwnProperty.call(value, key)) : [];
  assertKeys(value, ['id', 'title', 'username', 'password', 'url', 'notes', 'favorite', 'createdUtc', 'updatedUtc', ...labels], 'entry');
  const entry = value as Record<string, unknown>;
  if (entry.kind !== undefined && entry.kind !== 'login' && entry.kind !== 'note') throw new Error('invalid record kind');
  const note = entry.kind === 'note';
  assertUuid(entry.id, 'id');
  assertText(entry.title, 1, 200, 'title');
  assertText(entry.username, 0, note ? 0 : 1024, 'username');
  assertText(entry.password, note ? 0 : 1, note ? 0 : 4096, 'password');
  assertText(entry.url, 0, note ? 0 : 2048, 'url');
  assertText(entry.notes, note ? 1 : 0, 16_384, 'notes');
  if (typeof entry.favorite !== 'boolean') throw new Error('invalid favorite');
  if (entry.folder !== undefined && entry.folder !== null) assertText(entry.folder, 1, 64, 'folder');
  if (entry.tags !== undefined) {
    if (!Array.isArray(entry.tags) || entry.tags.length > 20 || new Set(entry.tags).size !== entry.tags.length) throw new Error('invalid tags');
    entry.tags.forEach((tag) => assertText(tag, 1, 64, 'tag'));
  }
  assertUtc(entry.createdUtc, 'createdUtc');
  assertUtc(entry.updatedUtc, 'updatedUtc');
}

function assertKeys(value: unknown, expected: string[], label: string): void {
  if (!isRecord(value)) throw new Error(`invalid ${label}`);
  const actual = Object.keys(value).sort();
  if (actual.length !== expected.length || actual.some((key, index) => key !== [...expected].sort()[index])) {
    throw new Error(`invalid ${label} fields`);
  }
}

function assertUuid(value: unknown, label: string): void {
  if (typeof value !== 'string' || !UUID.test(value)) throw new Error(`invalid ${label}`);
}

function assertUtc(value: unknown, label: string): void {
  if (
    typeof value !== 'string' ||
    !UTC_TIMESTAMP.test(value) ||
    Number.isNaN(Date.parse(value)) ||
    new Date(value).toISOString() !== value
  ) {
    throw new Error(`invalid timestamp ${label}`);
  }
}

function assertText(value: unknown, min: number, max: number, label: string): void {
  if (typeof value !== 'string' || value.length < min || value.length > max || hasUnpairedSurrogate(value)) {
    throw new Error(`invalid ${label}`);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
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

function scanJson(json: string): void {
  let index = 0;

  const skipWhitespace = () => {
    while (/\s/.test(json[index] ?? '')) index += 1;
  };

  const readString = (): string => {
    const start = index;
    index += 1;
    while (index < json.length) {
      const char = json[index];
      if (char === '\\') {
        index += 2;
      } else if (char === '"') {
        index += 1;
        return JSON.parse(json.slice(start, index)) as string;
      } else if (char < ' ') {
        throw new Error('invalid JSON string');
      } else {
        index += 1;
      }
    }
    throw new Error('invalid JSON string');
  };

  const readValue = (depth: number): void => {
    if (depth > MAX_JSON_DEPTH) throw new Error('JSON depth exceeded');
    skipWhitespace();
    const char = json[index];
    if (char === '{') {
      index += 1;
      const keys = new Set<string>();
      skipWhitespace();
      if (json[index] === '}') {
        index += 1;
        return;
      }
      while (index < json.length) {
        skipWhitespace();
        if (json[index] !== '"') throw new Error('invalid JSON object');
        const key = readString();
        if (keys.has(key)) throw new Error('duplicate JSON key');
        keys.add(key);
        skipWhitespace();
        if (json[index] !== ':') throw new Error('invalid JSON object');
        index += 1;
        readValue(depth + 1);
        skipWhitespace();
        if (json[index] === '}') {
          index += 1;
          return;
        }
        if (json[index] !== ',') throw new Error('invalid JSON object');
        index += 1;
      }
    } else if (char === '[') {
      index += 1;
      skipWhitespace();
      if (json[index] === ']') {
        index += 1;
        return;
      }
      while (index < json.length) {
        readValue(depth + 1);
        skipWhitespace();
        if (json[index] === ']') {
          index += 1;
          return;
        }
        if (json[index] !== ',') throw new Error('invalid JSON array');
        index += 1;
      }
    } else if (char === '"') {
      readString();
    } else if (json.startsWith('true', index)) {
      index += 4;
    } else if (json.startsWith('false', index)) {
      index += 5;
    } else if (json.startsWith('null', index)) {
      index += 4;
    } else {
      const number = json.slice(index).match(/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/u)?.[0];
      if (!number) throw new Error('invalid JSON value');
      index += number.length;
    }
  };

  readValue(0);
  skipWhitespace();
  if (index !== json.length) throw new Error('trailing JSON');
}
