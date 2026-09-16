import { parseVaultPayload, type VaultPayload } from './schema';

const validPayload: VaultPayload = {
  schemaVersion: 1,
  vaultId: '123e4567-e89b-12d3-a456-426614174000',
  createdUtc: '2026-09-16T00:00:00.000Z',
  updatedUtc: '2026-09-16T00:00:00.000Z',
  settings: { idleLockMinutes: 5 },
  entries: [],
};

describe('vault payload validation', () => {
  it('accepts the v1 empty vault shape', () => {
    expect(parseVaultPayload(JSON.stringify(validPayload))).toEqual(validPayload);
  });

  it('rejects duplicate keys before schema validation', () => {
    expect(() => parseVaultPayload('{"schemaVersion":1,"schemaVersion":1}')).toThrow('duplicate');
  });

  it('rejects excessive nesting and oversized fields', () => {
    expect(() => parseVaultPayload(`${'['.repeat(17)}0${']'.repeat(17)}`)).toThrow('depth');
    expect(() =>
      parseVaultPayload(JSON.stringify({ ...validPayload, entries: [{
        id: validPayload.vaultId,
        title: 'x'.repeat(201),
        username: '',
        password: 'secret',
        url: '',
        notes: '',
        favorite: false,
        createdUtc: validPayload.createdUtc,
        updatedUtc: validPayload.updatedUtc,
      }] })),
    ).toThrow('title');
  });

  it('rejects invalid settings and timestamps', () => {
    expect(() =>
      parseVaultPayload(JSON.stringify({ ...validPayload, settings: { idleLockMinutes: 2 } })),
    ).toThrow('idleLockMinutes');
    expect(() =>
      parseVaultPayload(JSON.stringify({ ...validPayload, createdUtc: 'yesterday' })),
    ).toThrow('timestamp');
    expect(() =>
      parseVaultPayload(JSON.stringify({ ...validPayload, createdUtc: '2026-02-30T00:00:00.000Z' })),
    ).toThrow('timestamp');
  });
});
