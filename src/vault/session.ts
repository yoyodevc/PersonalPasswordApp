import { parseEnvelopeHeader, type EnvelopeHeader } from './envelope';
import type { Argon2Parameters, V2EnvelopeHeader } from './envelope-v2';
import { validateMasterPassword, validateMasterPasswordPair } from './master-password';
import { changeLabel, createEntry, deleteEntry, filterEntries, updateEntry, type RecordInput } from './records';
import type { VaultEntry, VaultPayload } from './schema';

export type SessionDependencies = {
  store: {
    readCommitted(): Promise<Uint8Array | null>;
    readPrevious(): Promise<Uint8Array | null>;
    create(bytes: Uint8Array): Promise<void>;
    replace(bytes: Uint8Array): Promise<void>;
  };
  randomUUID(): string;
  now(): string;
  deriveKey(passwordBytes: Uint8Array, salt: Uint8Array, iterations: number): Promise<Uint8Array>;
  decrypt(envelope: Uint8Array, keyBytes: Uint8Array): Promise<VaultPayload>;
  readHeader(envelope: Uint8Array): EnvelopeHeader;
  v2: {
    params: Argon2Parameters;
    create(payload: VaultPayload, password: string, params: Argon2Parameters): Promise<{ encrypted: Uint8Array; key: Uint8Array }>;
    open(envelope: Uint8Array, password: string): Promise<{ payload: VaultPayload; key: Uint8Array }>;
    save(payload: VaultPayload, key: Uint8Array, envelope: Uint8Array): Promise<Uint8Array>;
    rewrap(envelope: Uint8Array, key: Uint8Array, password: string, params: Argon2Parameters): Promise<Uint8Array>;
    readHeader(envelope: Uint8Array): V2EnvelopeHeader;
  };
};

type InternalState =
  | { status: 'starting' }
  | { status: 'no-vault' }
  | { status: 'locked'; encrypted: Uint8Array }
  | { status: 'unlocked'; encrypted: Uint8Array; payload: VaultPayload; key: Uint8Array; dirty: boolean; revision: number };

export type SessionSnapshot =
  | { status: 'starting' }
  | { status: 'no-vault' }
  | { status: 'locked' }
  | { status: 'unlocked'; payload: VaultPayload; dirty: boolean };

export type BackupPreview = { recordCount: number; updatedUtc: string };

export class VaultSession {
  private generation = 0;
  private operationGate = Promise.resolve();
  private state: InternalState = { status: 'starting' };

  constructor(private readonly deps: SessionDependencies) {}

  snapshot(): SessionSnapshot {
    if (this.state.status !== 'unlocked') return { status: this.state.status };
    return { status: 'unlocked', payload: this.state.payload, dirty: this.state.dirty };
  }

  idleLockMinutes(): number {
    return this.state.status === 'unlocked' ? this.state.payload.settings.idleLockMinutes : 5;
  }

  async start(): Promise<void> {
    const operation = this.generation;
    const encrypted = await this.deps.store.readCommitted();
    this.ensureCurrent(operation);
    this.clearUnlockedState();
    this.state = encrypted ? { status: 'locked', encrypted } : { status: 'no-vault' };
  }

  create(password: string, confirmation: string): Promise<void> {
    return this.runExclusive(() => this.createInternal(password, confirmation));
  }

  private async createInternal(password: string, confirmation: string): Promise<void> {
    if (this.state.status !== 'no-vault') throw new Error('vault already exists');
    const validPassword = validateMasterPasswordPair(password, confirmation);
    const operation = this.generation;
    let key: Uint8Array | undefined;
    let committed = false;
    let committedBytes: Uint8Array | undefined;
    try {
      const now = this.deps.now();
      const payload: VaultPayload = {
        schemaVersion: 1,
        vaultId: this.deps.randomUUID(),
        createdUtc: now,
        updatedUtc: now,
        settings: { idleLockMinutes: 5 },
        entries: [],
      };
      const created = await this.deps.v2.create(payload, validPassword, this.deps.v2.params);
      key = created.key;
      this.ensureCurrent(operation);
      await this.deps.store.create(created.encrypted);
      committed = true;
      committedBytes = created.encrypted;
      this.ensureCurrent(operation);
      const encrypted = await this.readBack(created.encrypted);
      this.ensureCurrent(operation);
      const reopened = await this.deps.v2.open(encrypted, validPassword);
      reopened.key.fill(0);
      this.ensureCurrent(operation);
      this.state = { status: 'unlocked', encrypted, payload, key, dirty: false, revision: 0 };
      key = undefined;
    } catch (error) {
      if (committed && committedBytes && (operation === this.generation || this.state.status === 'no-vault')) {
        this.generation += 1;
        this.state = { status: 'locked', encrypted: committedBytes };
      }
      throw error;
    } finally {
      key?.fill(0);
    }
  }

  unlock(password: string): Promise<void> {
    return this.runExclusive(() => this.unlockInternal(password));
  }

  private async unlockInternal(password: string): Promise<void> {
    if (this.state.status !== 'locked') throw new Error('vault is not locked');
    const validPassword = validateMasterPassword(password);
    const operation = this.generation;
    let key: Uint8Array | undefined;
    let committed = false;
    try {
      const encrypted = await this.deps.store.readCommitted();
      this.ensureCurrent(operation);
      if (!encrypted) throw new Error('no committed vault');
      if (isV2(encrypted)) {
        const opened = await this.deps.v2.open(encrypted, validPassword);
        key = opened.key;
        this.ensureCurrent(operation);
        this.state = { status: 'unlocked', encrypted, payload: opened.payload, key, dirty: false, revision: 0 };
        key = undefined;
        return;
      }
      const header = this.deps.readHeader(encrypted);
      const passwordBytes = new TextEncoder().encode(validPassword);
      let legacyKey: Uint8Array | undefined;
      let payload: VaultPayload;
      try {
        legacyKey = await this.deps.deriveKey(passwordBytes, header.salt, header.iterations);
        this.ensureCurrent(operation);
        payload = await this.deps.decrypt(encrypted, legacyKey);
      } finally {
        passwordBytes.fill(0);
        legacyKey?.fill(0);
      }
      this.ensureCurrent(operation);
      const created = await this.deps.v2.create(payload, validPassword, this.deps.v2.params);
      key = created.key;
      this.ensureCurrent(operation);
      await this.deps.store.replace(created.encrypted);
      committed = true;
      this.ensureCurrent(operation);
      const migrated = await this.readBack(created.encrypted);
      this.ensureCurrent(operation);
      const reopened = await this.deps.v2.open(migrated, validPassword);
      reopened.key.fill(0);
      this.ensureCurrent(operation);
      this.state = { status: 'unlocked', encrypted: migrated, payload, key, dirty: false, revision: 0 };
      key = undefined;
    } catch (error) {
      if (committed && operation === this.generation) this.lock();
      if (error instanceof Error && error.message === 'operation cancelled') throw error;
      throw new Error('Unable to unlock vault');
    } finally {
      key?.fill(0);
    }
  }

  async changePassword(currentPassword: string, newPassword: string, confirmation: string): Promise<void> {
    return this.runExclusive(() => this.changePasswordInternal(currentPassword, newPassword, confirmation));
  }

  private async changePasswordInternal(currentPassword: string, newPassword: string, confirmation: string): Promise<void> {
    if (this.state.status !== 'unlocked') throw new Error('vault is not unlocked');
    const validCurrent = validateMasterPassword(currentPassword);
    const validNew = validateMasterPasswordPair(newPassword, confirmation);
    if (this.state.dirty) throw new Error('save pending changes first');
    const operation = this.generation;
    const encrypted = this.state.encrypted;
    const key = this.state.key.slice();
    let committed = false;
    try {
      const authenticated = await this.deps.v2.open(encrypted, validCurrent);
      const sameKey = authenticated.key.every((byte, index) => byte === key[index]);
      authenticated.key.fill(0);
      if (!sameKey) throw new Error('wrong password');
      this.ensureCurrent(operation);
      const replacement = await this.deps.v2.rewrap(encrypted, key, validNew, this.deps.v2.params);
      this.ensureCurrent(operation);
      await this.deps.store.replace(replacement);
      committed = true;
      this.ensureCurrent(operation);
      const persisted = await this.readBack(replacement);
      this.ensureCurrent(operation);
      const reopened = await this.deps.v2.open(persisted, validNew);
      const verified = reopened.key.every((byte, index) => byte === key[index]);
      reopened.key.fill(0);
      if (!verified) throw new Error('vault key mismatch');
      this.ensureCurrent(operation);
      if (this.state.status !== 'unlocked') throw new Error('operation cancelled');
      this.state.encrypted = persisted;
    } catch (error) {
      if (committed && operation === this.generation) this.lock();
      if (error instanceof Error && error.message === 'operation cancelled') throw error;
      throw new Error('Unable to change master password');
    } finally {
      key.fill(0);
    }
  }

  async exportBackup(): Promise<Uint8Array> {
    const operation = this.generation;
    const encrypted = await this.deps.store.readCommitted();
    this.ensureCurrent(operation);
    if (!encrypted) throw new Error('no vault to export');
    if (isV2(encrypted)) this.deps.v2.readHeader(encrypted);
    else this.deps.readHeader(encrypted);
    return encrypted.slice();
  }

  restoreBackup(password: string, candidate: Uint8Array): Promise<void> {
    return this.runExclusive(() => this.restoreBackupInternal(password, candidate));
  }

  restoreSyncedSnapshot(password: string, candidate: Uint8Array, expected: Uint8Array, signal?: AbortSignal): Promise<void> {
    const committed = expected.slice();
    return this.runExclusive(() => this.restoreBackupInternal(password, candidate, committed, signal));
  }

  previewBackup(password: string, candidate: Uint8Array): Promise<BackupPreview> {
    return this.runExclusive(async () => {
      if (this.state.status !== 'unlocked') throw new Error('vault is not unlocked');
      const operation = this.generation;
      const payload = await this.authenticateBackup(candidate, validateMasterPassword(password));
      this.ensureCurrent(operation);
      return { recordCount: payload.entries.length, updatedUtc: payload.updatedUtc };
    });
  }

  private async restoreBackupInternal(password: string, candidate: Uint8Array, expected?: Uint8Array, signal?: AbortSignal): Promise<void> {
    if (this.state.status !== 'unlocked') throw new Error('vault is not unlocked');
    const validPassword = validateMasterPassword(password);
    const operation = this.generation;
    const backup = candidate.slice();
    let committed = false;
    try {
      if (signal?.aborted) throw new Error('operation cancelled');
      if (expected && (this.state.dirty || !equalBytes(this.state.encrypted, expected))) throw new Error('local vault changed');
      await this.authenticateBackup(backup, validPassword);
      this.ensureCurrent(operation);
      if (signal?.aborted) throw new Error('operation cancelled');
      if (expected && (this.state.status !== 'unlocked' || this.state.dirty || !equalBytes(this.state.encrypted, expected))) throw new Error('local vault changed');
      await this.deps.store.replace(backup);
      committed = true;
      this.ensureCurrent(operation);
      const persisted = await this.readBack(backup);
      this.ensureCurrent(operation);
      this.generation += 1;
      this.clearUnlockedState();
      this.state = { status: 'locked', encrypted: persisted };
    } catch (error) {
      if (committed && operation === this.generation) this.lock();
      if (error instanceof Error && error.message === 'operation cancelled') throw error;
      throw new Error('Unable to restore backup');
    }
  }

  private async authenticateBackup(candidate: Uint8Array, password: string): Promise<VaultPayload> {
    if (isV2(candidate)) {
      this.deps.v2.readHeader(candidate);
      const opened = await this.deps.v2.open(candidate, password);
      opened.key.fill(0);
      return opened.payload;
    }
    const header = this.deps.readHeader(candidate);
    const passwordBytes = new TextEncoder().encode(password);
    let key: Uint8Array | undefined;
    try {
      key = await this.deps.deriveKey(passwordBytes, header.salt, header.iterations);
      return await this.deps.decrypt(candidate, key);
    } finally {
      passwordBytes.fill(0);
      key?.fill(0);
    }
  }

  addEntry(input: RecordInput): string {
    if (this.state.status !== 'unlocked') throw new Error('vault is not unlocked');
    const entry = createEntry(input, this.deps.randomUUID(), this.deps.now());
    this.state.payload = { ...this.state.payload, entries: [...this.state.payload.entries, entry], updatedUtc: entry.updatedUtc };
    this.state.dirty = true;
    this.state.revision += 1;
    return entry.id;
  }

  updateEntry(id: string, input: RecordInput): void {
    if (this.state.status !== 'unlocked') throw new Error('vault is not unlocked');
    const index = this.state.payload.entries.findIndex((entry) => entry.id === id);
    if (index < 0) throw new Error('entry not found');
    const updated = updateEntry(this.state.payload.entries[index], input, this.deps.now());
    const entries = this.state.payload.entries.slice();
    entries[index] = updated;
    this.state.payload = { ...this.state.payload, entries, updatedUtc: updated.updatedUtc };
    this.state.dirty = true;
    this.state.revision += 1;
  }

  deleteEntry(id: string): void {
    if (this.state.status !== 'unlocked') throw new Error('vault is not unlocked');
    const entries = deleteEntry(this.state.payload.entries, id);
    this.state.payload = { ...this.state.payload, entries, updatedUtc: this.deps.now() };
    this.state.dirty = true;
    this.state.revision += 1;
  }

  changeLabel(kind: 'folder' | 'tag', name: string, replacement: string | null): void {
    if (this.state.status !== 'unlocked') throw new Error('vault is not unlocked');
    const now = this.deps.now();
    const entries = changeLabel(this.state.payload.entries, kind, name, replacement, now);
    this.state.payload = { ...this.state.payload, entries, updatedUtc: now };
    this.state.dirty = true;
    this.state.revision += 1;
  }

  searchEntries(query: string, favoritesOnly = false, labels: { folder?: string; tag?: string } = {}): VaultEntry[] {
    if (this.state.status !== 'unlocked') throw new Error('vault is not unlocked');
    return filterEntries(this.state.payload.entries, query, favoritesOnly, labels);
  }

  save(): Promise<void> {
    return this.runExclusive(() => this.saveInternal());
  }

  private async saveInternal(): Promise<void> {
    if (this.state.status !== 'unlocked') throw new Error('vault is not unlocked');
    if (!this.state.dirty) return;
    const operation = this.generation;
    const revision = this.state.revision;
    const payload = this.state.payload;
    const key = this.state.key.slice();
    let committed = false;
    try {
      const encrypted = await this.deps.v2.save(payload, key, this.state.encrypted);
      this.ensureCurrent(operation);
      await this.deps.store.replace(encrypted);
      committed = true;
      this.ensureCurrent(operation);
      const persisted = await this.readBack(encrypted);
      this.ensureCurrent(operation);
      if (this.state.status === 'unlocked') {
        this.state.encrypted = persisted;
        if (this.state.revision === revision) this.state.dirty = false;
      }
    } catch (error) {
      if (committed && operation === this.generation) this.lock();
      throw error;
    } finally {
      key.fill(0);
    }
  }

  lock(): void {
    this.generation += 1;
    const encrypted = this.state.status === 'no-vault' || this.state.status === 'starting'
      ? undefined
      : this.state.encrypted;
    this.clearUnlockedState();
    this.state = encrypted ? { status: 'locked', encrypted } : { status: 'no-vault' };
  }

  private clearUnlockedState(): void {
    if (this.state.status === 'unlocked') {
      this.state.key.fill(0);
    }
  }

  private ensureCurrent(operation: number): void {
    if (operation !== this.generation) throw new Error('operation cancelled');
  }

  private async readBack(expected: Uint8Array): Promise<Uint8Array> {
    const persisted = await this.deps.store.readCommitted();
    if (!persisted || !equalBytes(persisted, expected)) throw new Error('committed vault mismatch');
    return persisted;
  }

  private runExclusive<T>(operation: () => Promise<T>): Promise<T> {
    const generation = this.generation;
    const guarded = () => { this.ensureCurrent(generation); return operation(); };
    const result = this.operationGate.then(guarded, guarded);
    this.operationGate = result.then(() => undefined, () => undefined);
    return result;
  }
}

function equalBytes(left: Uint8Array, right: Uint8Array): boolean {
  return left.byteLength === right.byteLength && left.every((byte, index) => byte === right[index]);
}

function isV2(envelope: Uint8Array): boolean {
  const magic = new TextEncoder().encode('PPVLT002');
  return magic.every((byte, index) => envelope[index] === byte);
}

export function defaultHeaderReader(envelope: Uint8Array): EnvelopeHeader {
  return parseEnvelopeHeader(envelope, envelope.byteLength);
}
