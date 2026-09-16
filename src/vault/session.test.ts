import { MasterPasswordError, validateMasterPassword } from './master-password';
import { VaultSession, type SessionDependencies } from './session';
import type { VaultPayload } from './schema';

const payload: VaultPayload = {
  schemaVersion: 1,
  vaultId: '123e4567-e89b-12d3-a456-426614174000',
  createdUtc: '2026-09-16T00:00:00.000Z',
  updatedUtc: '2026-09-16T00:00:00.000Z',
  settings: { idleLockMinutes: 5 },
  entries: [],
};

function dependencies(overrides: Partial<SessionDependencies> = {}): SessionDependencies {
  let committed: Uint8Array | null = null;
  return {
    store: {
      readCommitted: async () => committed,
      readPrevious: async () => null,
      create: async (bytes) => { committed = bytes; },
      replace: async (bytes) => { committed = bytes; },
    },
    randomBytes: async (length) => new Uint8Array(length),
    randomUUID: () => payload.vaultId,
    now: () => payload.createdUtc,
    deriveKey: async (passwordBytes) => passwordBytes.slice(),
    encrypt: async (_payload, key) => key.slice(),
    decrypt: async (bytes, key) => {
      if (!bytes.every((value, index) => value === key[index])) throw new Error('bad password');
      return payload;
    },
    readHeader: () => ({
      iterations: 1_000_000,
      salt: new Uint8Array(16),
      nonce: new Uint8Array(12),
      ciphertextLength: 0,
    }),
    ...overrides,
  };
}

describe('VaultSession', () => {
  it('creates a vault only with matching valid passwords', async () => {
    const session = new VaultSession(dependencies());

    await session.start();
    await expect(session.create('correct horse battery staple', 'wrong')).rejects.toThrow('match');
    await expect(session.create('correct horse battery staple', 'correct horse battery staple')).resolves.toBeUndefined();
    expect(session.snapshot().status).toBe('unlocked');
  });

  it('stays locked after a wrong password', async () => {
    const deps = dependencies();
    const session = new VaultSession(deps);
    await session.start();
    await session.create('correct horse battery staple', 'correct horse battery staple');
    session.lock();

    await expect(session.unlock('wrong password here')).rejects.toThrow('Unable to unlock vault');
    expect(session.snapshot().status).toBe('locked');
  });

  it('does not reopen after lock cancels an unlock', async () => {
    let release: (() => void) | undefined;
    const pending = new Promise<void>((resolve) => { release = resolve; });
    const session = new VaultSession(dependencies({
      deriveKey: async () => {
        await pending;
        return new Uint8Array([1]);
      },
    }));
    await session.start();
    const creating = session.create('correct horse battery staple', 'correct horse battery staple');
    session.lock();
    release?.();
    await expect(creating).rejects.toThrow('cancelled');
    expect(session.snapshot().status).not.toBe('unlocked');
  });

  it('edits records and saves explicitly', async () => {
    const session = new VaultSession(dependencies());
    await session.start();
    await session.create('correct horse battery staple', 'correct horse battery staple');

    const id = session.addEntry({ title: 'GitHub', username: 'user', password: 'secret', url: 'https://github.com', notes: '', favorite: true });
    expect(session.searchEntries('github', true).map((entry) => entry.id)).toEqual([id]);
    expect(session.snapshot()).toMatchObject({ status: 'unlocked', dirty: true });

    await session.save();
    expect(session.snapshot()).toMatchObject({ status: 'unlocked', dirty: false });
  });

  it('keeps dirty state when save fails', async () => {
    const session = new VaultSession(dependencies({
      store: {
        readCommitted: async () => null,
        readPrevious: async () => null,
        create: async () => undefined,
        replace: async () => { throw new Error('disk full'); },
      },
    }));
    await session.start();
    await session.create('correct horse battery staple', 'correct horse battery staple');
    session.addEntry({ title: 'GitHub', username: 'user', password: 'secret', url: '', notes: '', favorite: false });

    await expect(session.save()).rejects.toThrow('disk full');
    expect(session.snapshot()).toMatchObject({ status: 'unlocked', dirty: true });
  });

  it('keeps saved records after lock and unlock', async () => {
    let committed: Uint8Array | null = null;
    const deps = dependencies({
      store: {
        readCommitted: async () => committed,
        readPrevious: async () => null,
        create: async (bytes) => { committed = bytes; },
        replace: async (bytes) => { committed = bytes; },
      },
      encrypt: async (value) => new TextEncoder().encode(JSON.stringify(value)),
      decrypt: async (bytes) => JSON.parse(new TextDecoder().decode(bytes)) as VaultPayload,
    });
    const session = new VaultSession(deps);
    await session.start();
    await session.create('correct horse battery staple', 'correct horse battery staple');
    session.addEntry({ title: 'GitHub', username: 'user', password: 'secret', url: '', notes: '', favorite: false });
    await session.save();
    session.lock();

    const reopened = new VaultSession(deps);
    await reopened.start();
    await reopened.unlock('correct horse battery staple');
    expect(reopened.searchEntries('github', false)).toHaveLength(1);
  });

  it('changes password only after reauthentication and commit', async () => {
    const session = new VaultSession(dependencies());
    await session.start();
    await session.create('correct horse battery staple', 'correct horse battery staple');

    await session.changePassword('correct horse battery staple', 'new correct horse battery staple', 'new correct horse battery staple');
    session.lock();
    await expect(session.unlock('correct horse battery staple')).rejects.toThrow('Unable to unlock vault');
    await expect(session.unlock('new correct horse battery staple')).resolves.toBeUndefined();
  });

  it('keeps old password when rekey commit fails', async () => {
    const session = new VaultSession(dependencies({
      store: {
        readCommitted: async () => null,
        readPrevious: async () => null,
        create: async () => undefined,
        replace: async () => { throw new Error('disk full'); },
      },
    }));
    await session.start();
    await session.create('correct horse battery staple', 'correct horse battery staple');

    await expect(session.changePassword('correct horse battery staple', 'new correct horse battery staple', 'new correct horse battery staple')).rejects.toThrow('Unable to change master password');
    session.lock();
    await expect(session.unlock('correct horse battery staple')).resolves.toBeUndefined();
  });

  it('does not switch keys when lock races rekey', async () => {
    let release: (() => void) | undefined;
    const pending = new Promise<void>((resolve) => { release = resolve; });
    let derives = 0;
    let reached: (() => void) | undefined;
    const atNewKey = new Promise<void>((resolve) => { reached = resolve; });
    const session = new VaultSession(dependencies({
      deriveKey: async (passwordBytes) => {
        derives += 1;
        if (derives === 3) {
          reached?.();
          await pending;
        }
        return passwordBytes.slice();
      },
    }));
    await session.start();
    await session.create('correct horse battery staple', 'correct horse battery staple');
    const changing = session.changePassword('correct horse battery staple', 'new correct horse battery staple', 'new correct horse battery staple');
    await atNewKey;
    session.lock();
    release?.();

    await expect(changing).rejects.toThrow('cancelled');
    expect(session.snapshot().status).toBe('locked');
  });

  it('restores an authenticated backup and finishes locked', async () => {
    const original = new VaultSession(dependencies());
    await original.start();
    await original.create('correct horse battery staple', 'correct horse battery staple');
    const backup = await original.exportBackup();

    const candidate = new VaultSession(dependencies());
    await candidate.start();
    await candidate.create('new correct horse battery staple', 'new correct horse battery staple');
    const candidateBackup = await candidate.exportBackup();

    await original.restoreBackup('new correct horse battery staple', candidateBackup);
    expect(original.snapshot().status).toBe('locked');
    await expect(original.unlock('new correct horse battery staple')).resolves.toBeUndefined();
    original.lock();
    await expect(original.unlock('correct horse battery staple')).rejects.toThrow('Unable to unlock vault');
    expect(backup).not.toEqual(candidateBackup);
  });

  it('keeps the active vault when restore authentication fails', async () => {
    const session = new VaultSession(dependencies());
    await session.start();
    await session.create('correct horse battery staple', 'correct horse battery staple');
    const candidate = new VaultSession(dependencies());
    await candidate.start();
    await candidate.create('new correct horse battery staple', 'new correct horse battery staple');

    await expect(session.restoreBackup('wrong password here', await candidate.exportBackup())).rejects.toThrow('Unable to restore backup');
    session.lock();
    await expect(session.unlock('correct horse battery staple')).resolves.toBeUndefined();
  });
});

describe('master password', () => {
  it('keeps exact content and enforces scalar and byte bounds', () => {
    expect(validateMasterPassword('  five words here  ')).toBe('  five words here  ');
    expect(() => validateMasterPassword('short')).toThrow(MasterPasswordError);
    expect(() => validateMasterPassword('😀'.repeat(14))).toThrow(MasterPasswordError);
    expect(() => validateMasterPassword('a'.repeat(129))).toThrow(MasterPasswordError);
  });
});
