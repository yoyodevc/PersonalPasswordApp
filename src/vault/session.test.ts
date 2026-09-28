import { MasterPasswordError, validateMasterPassword } from './master-password';
import { generatePassword } from './password-generator';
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
  const encode = (value: VaultPayload, password: string, key: Uint8Array) => {
    const body = new TextEncoder().encode(JSON.stringify({ value, password, key: Array.from(key) }));
    return Uint8Array.from([...new TextEncoder().encode('PPVLT002'), ...body]);
  };
  const decode = (bytes: Uint8Array) => JSON.parse(new TextDecoder().decode(bytes.subarray(8))) as { value: VaultPayload; password: string; key: number[] };
  return {
    store: {
      readCommitted: async () => committed,
      readPrevious: async () => null,
      create: async (bytes) => { committed = bytes; },
      replace: async (bytes) => { committed = bytes; },
    },
    randomUUID: () => payload.vaultId,
    now: () => payload.createdUtc,
    deriveKey: async (passwordBytes) => passwordBytes.slice(),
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
    v2: {
      params: { iterations: 3, memoryKiB: 65_536, parallelism: 1 },
      create: async (value, password) => {
        const key = new Uint8Array(32).fill(7);
        return { encrypted: encode(value, password, key), key };
      },
      open: async (bytes, password) => {
        const decoded = decode(bytes);
        if (decoded.password !== password) throw new Error('bad password');
        return { payload: decoded.value, key: Uint8Array.from(decoded.key) };
      },
      save: async (value, _key, bytes) => {
        const decoded = decode(bytes);
        return encode(value, decoded.password, Uint8Array.from(decoded.key));
      },
      rewrap: async (bytes, _key, password) => {
        const decoded = decode(bytes);
        return encode(decoded.value, password, Uint8Array.from(decoded.key));
      },
      readHeader: () => ({
        iterations: 3, memoryKiB: 65_536, parallelism: 1,
        salt: new Uint8Array(16), vaultId: new Uint8Array(16),
        wrappingNonce: new Uint8Array(12), payloadNonce: new Uint8Array(12), ciphertextLength: 0,
      }),
    },
    ...overrides,
  };
}

describe('VaultSession', () => {
  it('syncs a saved synthetic credential between two sessions through authenticated durable restore', async () => {
    const first = new VaultSession(dependencies());
    const second = new VaultSession(dependencies());
    const password = 'correct horse battery staple';
    for (const session of [first, second]) {
      await session.start();
      await session.create(password, password);
    }
    first.addEntry({ title: 'Synthetic sync record', username: 'fixture', password: 'SyntheticOnly19!', url: '', notes: '', favorite: false });
    await first.save();
    const remote = await first.exportBackup();
    const local = await second.exportBackup();
    expect(await second.previewBackup(password, remote)).toMatchObject({ recordCount: 1 });
    await second.restoreSyncedSnapshot(password, remote, local);
    expect(second.snapshot().status).toBe('locked');
    await second.unlock(password);
    const snapshot = second.snapshot();
    expect(snapshot.status === 'unlocked' && snapshot.payload.entries[0].title).toBe('Synthetic sync record');
    expect(await second.exportBackup()).toEqual(remote);
  });

  it('sync rejects a changed local copy or unauthenticated remote without replacing committed bytes', async () => {
    const session = new VaultSession(dependencies());
    const password = 'correct horse battery staple';
    await session.start();
    await session.create(password, password);
    const local = await session.exportBackup();
    await expect(session.restoreSyncedSnapshot('wrong master password', local, local)).rejects.toThrow();
    const changed = local.slice();
    changed[changed.length - 1] ^= 1;
    await expect(session.restoreSyncedSnapshot(password, changed, local)).rejects.toThrow();
    await expect(session.restoreSyncedSnapshot(password, local, changed)).rejects.toThrow();
    session.addEntry({ title: 'Offline edit', username: '', password: 'SyntheticOnly19!', url: '', notes: '', favorite: false });
    await expect(session.restoreSyncedSnapshot(password, local, local)).rejects.toThrow();
    expect(await session.exportBackup()).toEqual(local);
    expect(session.snapshot()).toMatchObject({ status: 'unlocked', dirty: true });
  });

  it.each(['lock', 'abort'])('sync preserves committed bytes when %s happens during authentication', async (cancel) => {
    const deps = dependencies();
    const session = new VaultSession(deps);
    const password = 'correct horse battery staple';
    await session.start();
    await session.create(password, password);
    const local = await session.exportBackup();
    const originalOpen = deps.v2.open;
    let finish!: () => void;
    const gate = new Promise<void>((resolve) => { finish = resolve; });
    deps.v2.open = async (bytes, secret) => { await gate; return originalOpen(bytes, secret); };
    const controller = new AbortController();
    const pending = session.restoreSyncedSnapshot(password, local, local, controller.signal);
    await Promise.resolve();
    if (cancel === 'lock') session.lock(); else controller.abort();
    finish();
    await expect(pending).rejects.toThrow('cancelled');
    expect(await deps.store.readCommitted()).toEqual(local);
  });

  it('creates a vault only with matching valid passwords', async () => {
    const deps = dependencies();
    const session = new VaultSession(deps);

    await session.start();
    await expect(session.create('correct horse battery staple', 'wrong')).rejects.toThrow('match');
    await expect(session.create('correct horse battery staple', 'correct horse battery staple')).resolves.toBeUndefined();
    expect(session.snapshot().status).toBe('unlocked');

    const nextProcess = new VaultSession(deps);
    await nextProcess.start();
    expect(nextProcess.snapshot()).toEqual({ status: 'locked' });
  });

  it('stays locked when initial commit succeeds but readback fails', async () => {
    let committed: Uint8Array | null = null;
    let failRead = false;
    const session = new VaultSession(dependencies({
      store: {
        readCommitted: async () => {
          if (failRead) { failRead = false; return null; }
          return committed;
        },
        readPrevious: async () => null,
        create: async (bytes) => { committed = bytes; failRead = true; },
        replace: async () => undefined,
      },
    }));
    await session.start();
    await expect(session.create('correct horse battery staple', 'correct horse battery staple')).rejects.toThrow('committed vault mismatch');
    expect(session.snapshot().status).toBe('locked');
    await session.unlock('correct horse battery staple');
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

  it('stays locked when the committed vault is corrupt', async () => {
    const session = new VaultSession(dependencies({
      store: {
        readCommitted: async () => new TextEncoder().encode('PPVLT002not-json'),
        readPrevious: async () => null,
        create: async () => undefined,
        replace: async () => undefined,
      },
    }));

    await session.start();
    await expect(session.unlock('correct horse battery staple')).rejects.toThrow('Unable to unlock vault');
    expect(session.snapshot()).toEqual({ status: 'locked' });
  });

  it('does not expose content or reopen after lock cancels an unlock', async () => {
    let release: (() => void) | undefined;
    const pending = new Promise<void>((resolve) => { release = resolve; });
    const deps = dependencies();
    const session = new VaultSession(deps);
    await session.start();
    await session.create('correct horse battery staple', 'correct horse battery staple');
    session.lock();
    const open = deps.v2.open;
    deps.v2.open = async (...args) => {
      await pending;
      return open(...args);
    };

    const unlocking = session.unlock('correct horse battery staple');
    expect(session.snapshot()).toEqual({ status: 'locked' });
    session.lock();
    release?.();

    await expect(unlocking).rejects.toThrow('operation cancelled');
    expect(session.snapshot()).toEqual({ status: 'locked' });
  });

  it('does not reopen after lock cancels an unlock', async () => {
    let release: (() => void) | undefined;
    const pending = new Promise<void>((resolve) => { release = resolve; });
    const base = dependencies();
    const session = new VaultSession(dependencies({
      v2: {
        ...base.v2,
        create: async (...args) => {
          await pending;
          return base.v2.create(...args);
        },
      },
    }));
    await session.start();
    const creating = session.create('correct horse battery staple', 'correct horse battery staple');
    session.lock();
    release?.();
    await expect(creating).rejects.toThrow('cancelled');
    expect(session.snapshot().status).not.toBe('unlocked');
  });

  it('cancels a queued create when lock happens before work starts', async () => {
    const session = new VaultSession(dependencies());
    await session.start();
    const creating = session.create('correct horse battery staple', 'correct horse battery staple');
    session.lock();
    await expect(creating).rejects.toThrow('operation cancelled');
    expect(session.snapshot().status).toBe('no-vault');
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

  it('discards an unsaved generated password on lock and restores it after explicit save', async () => {
    const session = new VaultSession(dependencies());
    await session.start();
    await session.create('correct horse battery staple', 'correct horse battery staple');
    const password = await generatePassword({ length: 16, uppercase: false, numbers: false, symbols: false }, async (length) => new Uint8Array(length));

    session.addEntry({ title: 'Generated', username: 'user', password, url: '', notes: '', favorite: false });
    session.lock();
    await session.unlock('correct horse battery staple');
    expect(session.snapshot()).toMatchObject({ status: 'unlocked', payload: { entries: [] } });

    session.addEntry({ title: 'Generated', username: 'user', password, url: '', notes: '', favorite: false });
    await session.save();
    session.lock();
    await session.unlock('correct horse battery staple');
    expect(session.snapshot()).toMatchObject({ status: 'unlocked', payload: { entries: [{ password }] } });
  });

  it('keeps dirty state when save fails', async () => {
    let committed: Uint8Array | null = null;
    const session = new VaultSession(dependencies({
      store: {
        readCommitted: async () => committed,
        readPrevious: async () => null,
        create: async (bytes) => { committed = bytes; },
        replace: async () => { throw new Error('disk full'); },
      },
    }));
    await session.start();
    await session.create('correct horse battery staple', 'correct horse battery staple');
    session.addEntry({ title: 'GitHub', username: 'user', password: 'secret', url: '', notes: '', favorite: false });

    await expect(session.save()).rejects.toThrow('disk full');
    expect(session.snapshot()).toMatchObject({ status: 'unlocked', dirty: true });
  });

  it('does not reopen after lock races a committed save', async () => {
    let committed: Uint8Array | null = null;
    let release: (() => void) | undefined;
    let reached: (() => void) | undefined;
    const pending = new Promise<void>((resolve) => { release = resolve; });
    const atCommit = new Promise<void>((resolve) => { reached = resolve; });
    const session = new VaultSession(dependencies({
      store: {
        readCommitted: async () => committed,
        readPrevious: async () => null,
        create: async (bytes) => { committed = bytes; },
        replace: async (bytes) => { committed = bytes; reached?.(); await pending; },
      },
    }));
    await session.start();
    await session.create('correct horse battery staple', 'correct horse battery staple');
    session.addEntry({ title: 'Synthetic', username: '', password: 'synthetic', url: '', notes: '', favorite: false });
    const saving = session.save();
    await atCommit;
    session.lock();
    release?.();
    await expect(saving).rejects.toThrow('operation cancelled');
    expect(session.snapshot().status).toBe('locked');
    await session.unlock('correct horse battery staple');
    expect(session.searchEntries('Synthetic')).toHaveLength(1);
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
    const id = reopened.searchEntries('github')[0].id;
    reopened.updateEntry(id, { title: 'GitHub', username: 'user', password: 'secret', url: '', notes: '', favorite: false, folder: 'Work', tags: ['Team', 'Personal'] });
    reopened.changeLabel('folder', 'Work', 'Office');
    reopened.changeLabel('tag', 'Team', 'Shared');
    reopened.changeLabel('tag', 'Personal', null);
    await reopened.save();
    reopened.lock();
    await reopened.unlock('correct horse battery staple');
    expect(reopened.searchEntries('', false, { folder: 'Office', tag: 'Shared' })).toHaveLength(1);
    expect(reopened.searchEntries('github')[0]).toMatchObject({ id, password: 'secret', tags: ['Shared'] });
    reopened.changeLabel('folder', 'Office', null);
    reopened.changeLabel('tag', 'Shared', null);
    await reopened.save();
    reopened.lock();
    expect(() => reopened.changeLabel('tag', 'Shared', null)).toThrow('not unlocked');
    await reopened.unlock('correct horse battery staple');
    expect(reopened.searchEntries('github')[0]).toMatchObject({ id, folder: null, tags: [], password: 'secret' });
  });

  it('saves, edits and restores secure notes while discarding unsaved edits on lock', async () => {
    let committed: Uint8Array | null = null;
    const session = new VaultSession(dependencies({ store: {
      readCommitted: async () => committed,
      readPrevious: async () => null,
      create: async (bytes) => { committed = bytes; },
      replace: async (bytes) => { committed = bytes; },
    } }));
    const password = 'correct horse battery staple';
    await session.start();
    await session.create(password, password);
    const input = { kind: 'note' as const, title: 'Private note', username: '', password: '', url: '', notes: 'Original body', favorite: false, folder: 'Personal', tags: ['Paper'] };
    const id = session.addEntry(input);
    await session.save();
    session.updateEntry(id, { ...input, notes: 'Edited body' });
    await session.save();
    const backup = await session.exportBackup();
    session.updateEntry(id, { ...input, notes: 'Unsaved body' });
    session.lock();
    expect(session.snapshot()).toEqual({ status: 'locked' });
    expect(() => session.searchEntries('body')).toThrow('not unlocked');
    await session.unlock(password);
    expect(session.searchEntries('edited body')[0]).toMatchObject({ id, kind: 'note', notes: 'Edited body', folder: 'Personal', tags: ['Paper'] });
    expect(session.searchEntries('unsaved body')).toEqual([]);
    session.deleteEntry(id);
    await session.save();
    await session.restoreBackup(password, backup);
    expect(session.snapshot()).toEqual({ status: 'locked' });
    await session.unlock(password);
    expect(session.searchEntries('edited body')[0]).toMatchObject({ id, kind: 'note', password: '' });
  });

  it('changes password only after reauthentication and commit', async () => {
    const session = new VaultSession(dependencies());
    await session.start();
    await session.create('correct horse battery staple', 'correct horse battery staple');

    await expect(session.changePassword('wrong password here', 'new correct horse battery staple', 'new correct horse battery staple')).rejects.toThrow('Unable to change master password');
    await session.changePassword('correct horse battery staple', 'new correct horse battery staple', 'new correct horse battery staple');
    session.lock();
    await expect(session.unlock('correct horse battery staple')).rejects.toThrow('Unable to unlock vault');
    await expect(session.unlock('new correct horse battery staple')).resolves.toBeUndefined();
  });

  it('requires an explicit save before changing the master password', async () => {
    const session = new VaultSession(dependencies());
    await session.start();
    await session.create('correct horse battery staple', 'correct horse battery staple');
    session.addEntry({ title: 'Unsaved', username: 'user', password: 'secret', url: '', notes: '', favorite: false });

    await expect(session.changePassword('correct horse battery staple', 'new correct horse battery staple', 'new correct horse battery staple')).rejects.toThrow('save pending changes first');
    session.lock();
    await session.unlock('correct horse battery staple');
    expect(session.snapshot()).toMatchObject({ status: 'unlocked', payload: { entries: [] } });
  });

  it('keeps old password when rekey commit fails', async () => {
    let committed: Uint8Array | null = null;
    const session = new VaultSession(dependencies({
      store: {
        readCommitted: async () => committed,
        readPrevious: async () => null,
        create: async (bytes) => { committed = bytes; },
        replace: async () => { throw new Error('disk full'); },
      },
    }));
    await session.start();
    await session.create('correct horse battery staple', 'correct horse battery staple');

    await expect(session.changePassword('correct horse battery staple', 'new correct horse battery staple', 'new correct horse battery staple')).rejects.toThrow('Unable to change master password');
    session.lock();
    await expect(session.unlock('correct horse battery staple')).resolves.toBeUndefined();
  });

  it('preserves v1 bytes and authenticates the committed v2 migration', async () => {
    const legacy = new TextEncoder().encode('correct horse battery staple');
    let committed: Uint8Array = legacy;
    let previous: Uint8Array | null = null;
    const session = new VaultSession(dependencies({
      store: {
        readCommitted: async () => committed,
        readPrevious: async () => previous,
        create: async () => { throw new Error('already exists'); },
        replace: async (bytes) => { previous = committed.slice(); committed = bytes; },
      },
    }));
    await session.start();
    await session.unlock('correct horse battery staple');

    expect(session.snapshot().status).toBe('unlocked');
    expect(previous).toEqual(legacy);
    expect(new TextDecoder().decode(committed.subarray(0, 8))).toBe('PPVLT002');
  });

  it('serializes simultaneous legacy unlocks so the previous copy remains v1', async () => {
    const legacy = new TextEncoder().encode('correct horse battery staple');
    let committed: Uint8Array = legacy;
    let previous: Uint8Array | null = null;
    const session = new VaultSession(dependencies({
      store: {
        readCommitted: async () => committed,
        readPrevious: async () => previous,
        create: async () => { throw new Error('already exists'); },
        replace: async (bytes) => { previous = committed.slice(); committed = bytes; },
      },
    }));
    await session.start();
    const results = await Promise.allSettled([
      session.unlock('correct horse battery staple'),
      session.unlock('correct horse battery staple'),
    ]);
    expect(results.map((result) => result.status)).toEqual(['fulfilled', 'rejected']);
    expect(previous).toEqual(legacy);
  });

  it('stays locked after a migration commit whose readback fails, then reads the committed v2', async () => {
    let committed: Uint8Array = new TextEncoder().encode('correct horse battery staple');
    let failRead = false;
    const session = new VaultSession(dependencies({
      store: {
        readCommitted: async () => {
          if (failRead) { failRead = false; return null; }
          return committed;
        },
        readPrevious: async () => null,
        create: async () => { throw new Error('already exists'); },
        replace: async (bytes) => { committed = bytes; failRead = true; },
      },
    }));
    await session.start();
    await expect(session.unlock('correct horse battery staple')).rejects.toThrow('Unable to unlock vault');
    expect(session.snapshot().status).toBe('locked');
    await expect(session.unlock('correct horse battery staple')).resolves.toBeUndefined();
    expect(session.snapshot().status).toBe('unlocked');
  });

  it('locks after password-change readback failure and accepts only the committed new password', async () => {
    let committed: Uint8Array | null = null;
    let failRead = false;
    const session = new VaultSession(dependencies({
      store: {
        readCommitted: async () => {
          if (failRead) { failRead = false; return null; }
          return committed;
        },
        readPrevious: async () => null,
        create: async (bytes) => { committed = bytes; },
        replace: async (bytes) => { committed = bytes; failRead = true; },
      },
    }));
    await session.start();
    await session.create('correct horse battery staple', 'correct horse battery staple');
    await expect(session.changePassword('correct horse battery staple', 'new correct horse battery staple', 'new correct horse battery staple')).rejects.toThrow('Unable to change master password');
    expect(session.snapshot().status).toBe('locked');
    await expect(session.unlock('correct horse battery staple')).rejects.toThrow('Unable to unlock vault');
    await expect(session.unlock('new correct horse battery staple')).resolves.toBeUndefined();
  });

  it('does not switch keys when lock races rekey', async () => {
    let release: (() => void) | undefined;
    const pending = new Promise<void>((resolve) => { release = resolve; });
    let reached: (() => void) | undefined;
    const atNewKey = new Promise<void>((resolve) => { reached = resolve; });
    const base = dependencies();
    const session = new VaultSession(dependencies({
      v2: {
        ...base.v2,
        rewrap: async (...args) => {
          reached?.();
          await pending;
          return base.v2.rewrap(...args);
        },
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

  it('authenticates backup preview without replacing the active vault and requires unlock', async () => {
    const session = new VaultSession(dependencies());
    await session.start();
    await session.create('correct horse battery staple', 'correct horse battery staple');
    const active = await session.exportBackup();
    const candidate = new VaultSession(dependencies());
    await candidate.start();
    await candidate.create('new correct horse battery staple', 'new correct horse battery staple');
    candidate.addEntry({ title: 'Backup', username: 'user', password: 'secret', url: '', notes: '', favorite: false });
    await candidate.save();
    const backup = await candidate.exportBackup();
    await expect(session.previewBackup('wrong password here', backup)).rejects.toThrow();
    await expect(session.previewBackup('new correct horse battery staple', backup)).resolves.toEqual({ recordCount: 1, updatedUtc: expect.any(String) });
    expect(await session.exportBackup()).toEqual(active);
    session.lock();
    await expect(session.previewBackup('new correct horse battery staple', backup)).rejects.toThrow('not unlocked');
    await expect(session.restoreBackup('new correct horse battery staple', backup)).rejects.toThrow('not unlocked');
  });

  it('restores a v1 backup unchanged and migrates it only after legacy unlock', async () => {
    let committed: Uint8Array | null = null;
    let previous: Uint8Array | null = null;
    const legacy = new TextEncoder().encode('correct horse battery staple');
    const session = new VaultSession(dependencies({
      store: {
        readCommitted: async () => committed,
        readPrevious: async () => previous,
        create: async (bytes) => { committed = bytes; },
        replace: async (bytes) => { previous = committed?.slice() ?? null; committed = bytes; },
      },
    }));
    await session.start();
    await session.create('new correct horse battery staple', 'new correct horse battery staple');
    await session.restoreBackup('correct horse battery staple', legacy);
    expect(committed).toEqual(legacy);
    expect(session.snapshot().status).toBe('locked');
    await session.unlock('correct horse battery staple');
    expect(previous).toEqual(legacy);
    expect(session.snapshot().status).toBe('unlocked');
  });

  it('keeps the active vault when restore authentication fails', async () => {
    const session = new VaultSession(dependencies());
    await session.start();
    await session.create('correct horse battery staple', 'correct horse battery staple');
    const candidate = new VaultSession(dependencies());
    await candidate.start();
    await candidate.create('new correct horse battery staple', 'new correct horse battery staple');

    await expect(session.restoreBackup('wrong password here', await candidate.exportBackup())).rejects.toThrow('Unable to restore backup');
    const tampered = await candidate.exportBackup();
    tampered[tampered.length - 1] ^= 1;
    await expect(session.restoreBackup('new correct horse battery staple', tampered)).rejects.toThrow('Unable to restore backup');
    session.lock();
    await expect(session.unlock('correct horse battery staple')).resolves.toBeUndefined();
  });

  it('preserves the active vault when backup replacement fails', async () => {
    let committed: Uint8Array | null = null;
    const session = new VaultSession(dependencies({
      store: {
        readCommitted: async () => committed,
        readPrevious: async () => null,
        create: async (bytes) => { committed = bytes; },
        replace: async () => { throw new Error('preservation failed'); },
      },
    }));
    await session.start();
    await session.create('correct horse battery staple', 'correct horse battery staple');
    const active = await session.exportBackup();
    const candidate = new VaultSession(dependencies());
    await candidate.start();
    await candidate.create('new correct horse battery staple', 'new correct horse battery staple');
    await expect(session.restoreBackup('new correct horse battery staple', await candidate.exportBackup())).rejects.toThrow('Unable to restore backup');
    expect(committed).toEqual(active);
    session.lock();
    await expect(session.unlock('correct horse battery staple')).resolves.toBeUndefined();
  });

  it('exports only a copy of the committed encrypted backup', async () => {
    const session = new VaultSession(dependencies());
    await session.start();
    await session.create('correct horse battery staple', 'correct horse battery staple');
    const committed = await session.exportBackup();
    session.addEntry({ title: 'Unsaved', username: 'user', password: 'secret', url: '', notes: '', favorite: false });
    const exported = await session.exportBackup();
    expect(exported).toEqual(committed);
    exported.fill(0);
    expect(await session.exportBackup()).toEqual(committed);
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
