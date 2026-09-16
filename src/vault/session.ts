import { parseEnvelopeHeader, type EnvelopeHeader } from './envelope';
import { validateMasterPassword, validateMasterPasswordPair } from './master-password';
import { createEntry, deleteEntry, filterEntries, updateEntry, type RecordInput } from './records';
import type { VaultEntry, VaultPayload } from './schema';

export type SessionDependencies = {
  store: {
    readCommitted(): Promise<Uint8Array | null>;
    readPrevious(): Promise<Uint8Array | null>;
    create(bytes: Uint8Array): Promise<void>;
    replace(bytes: Uint8Array): Promise<void>;
  };
  randomBytes(length: number): Promise<Uint8Array>;
  randomUUID(): string;
  now(): string;
  deriveKey(passwordBytes: Uint8Array, salt: Uint8Array, iterations: number): Promise<Uint8Array>;
  encrypt(payload: VaultPayload, keyBytes: Uint8Array, header: Omit<EnvelopeHeader, 'ciphertextLength'>): Promise<Uint8Array>;
  decrypt(envelope: Uint8Array, keyBytes: Uint8Array): Promise<VaultPayload>;
  readHeader(envelope: Uint8Array): EnvelopeHeader;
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

export class VaultSession {
  private generation = 0;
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

  async create(password: string, confirmation: string): Promise<void> {
    if (this.state.status !== 'no-vault') throw new Error('vault already exists');
    const validPassword = validateMasterPasswordPair(password, confirmation);
    const operation = this.generation;
    const passwordBytes = new TextEncoder().encode(validPassword);
    let key: Uint8Array | undefined;
    try {
      const salt = await this.deps.randomBytes(16);
      const nonce = await this.deps.randomBytes(12);
      key = await this.deps.deriveKey(passwordBytes, salt, 1_000_000);
      this.ensureCurrent(operation);
      const now = this.deps.now();
      const payload: VaultPayload = {
        schemaVersion: 1,
        vaultId: this.deps.randomUUID(),
        createdUtc: now,
        updatedUtc: now,
        settings: { idleLockMinutes: 5 },
        entries: [],
      };
      const encrypted = await this.deps.encrypt(payload, key, { iterations: 1_000_000, salt, nonce });
      this.ensureCurrent(operation);
      await this.deps.store.create(encrypted);
      this.ensureCurrent(operation);
      this.state = { status: 'unlocked', encrypted, payload, key, dirty: false, revision: 0 };
      key = undefined;
    } finally {
      passwordBytes.fill(0);
      key?.fill(0);
    }
  }

  async unlock(password: string): Promise<void> {
    if (this.state.status !== 'locked') throw new Error('vault is not locked');
    const validPassword = validateMasterPassword(password);
    const operation = this.generation;
    const encrypted = this.state.encrypted;
    const header = this.deps.readHeader(encrypted);
    const passwordBytes = new TextEncoder().encode(validPassword);
    let key: Uint8Array | undefined;
    try {
      key = await this.deps.deriveKey(passwordBytes, header.salt, header.iterations);
      this.ensureCurrent(operation);
      const payload = await this.deps.decrypt(encrypted, key);
      this.ensureCurrent(operation);
      this.state = { status: 'unlocked', encrypted, payload, key, dirty: false, revision: 0 };
      key = undefined;
    } catch (error) {
      if (error instanceof Error && error.message === 'operation cancelled') throw error;
      throw new Error('Unable to unlock vault');
    } finally {
      passwordBytes.fill(0);
      key?.fill(0);
    }
  }

  async changePassword(currentPassword: string, newPassword: string, confirmation: string): Promise<void> {
    if (this.state.status !== 'unlocked') throw new Error('vault is not unlocked');
    const validCurrent = validateMasterPassword(currentPassword);
    const validNew = validateMasterPasswordPair(newPassword, confirmation);
    const operation = this.generation;
    const encrypted = this.state.encrypted;
    const payload = this.state.payload;
    const header = this.deps.readHeader(encrypted);
    const currentBytes = new TextEncoder().encode(validCurrent);
    const newBytes = new TextEncoder().encode(validNew);
    let currentKey: Uint8Array | undefined;
    let newKey: Uint8Array | undefined;
    try {
      currentKey = await this.deps.deriveKey(currentBytes, header.salt, header.iterations);
      this.ensureCurrent(operation);
      await this.deps.decrypt(encrypted, currentKey);
      this.ensureCurrent(operation);
      const salt = await this.deps.randomBytes(16);
      const nonce = await this.deps.randomBytes(12);
      newKey = await this.deps.deriveKey(newBytes, salt, 1_000_000);
      this.ensureCurrent(operation);
      const replacement = await this.deps.encrypt(payload, newKey, { iterations: 1_000_000, salt, nonce });
      this.ensureCurrent(operation);
      await this.deps.store.replace(replacement);
      this.ensureCurrent(operation);
      this.state.key.fill(0);
      this.state = { status: 'unlocked', encrypted: replacement, payload, key: newKey, dirty: false, revision: 0 };
      newKey = undefined;
    } catch (error) {
      if (error instanceof Error && error.message === 'operation cancelled') throw error;
      throw new Error('Unable to change master password');
    } finally {
      currentBytes.fill(0);
      newBytes.fill(0);
      currentKey?.fill(0);
      newKey?.fill(0);
    }
  }

  async exportBackup(): Promise<Uint8Array> {
    const operation = this.generation;
    const encrypted = await this.deps.store.readCommitted();
    this.ensureCurrent(operation);
    if (!encrypted) throw new Error('no vault to export');
    this.deps.readHeader(encrypted);
    return encrypted.slice();
  }

  async restoreBackup(password: string, candidate: Uint8Array): Promise<void> {
    const validPassword = validateMasterPassword(password);
    const operation = this.generation;
    const header = this.deps.readHeader(candidate);
    const passwordBytes = new TextEncoder().encode(validPassword);
    let key: Uint8Array | undefined;
    try {
      key = await this.deps.deriveKey(passwordBytes, header.salt, header.iterations);
      this.ensureCurrent(operation);
      await this.deps.decrypt(candidate, key);
      this.ensureCurrent(operation);
      await this.deps.store.replace(candidate);
      this.ensureCurrent(operation);
      this.generation += 1;
      this.clearUnlockedState();
      this.state = { status: 'locked', encrypted: candidate.slice() };
    } catch (error) {
      if (error instanceof Error && error.message === 'operation cancelled') throw error;
      throw new Error('Unable to restore backup');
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

  searchEntries(query: string, favoritesOnly = false): VaultEntry[] {
    if (this.state.status !== 'unlocked') throw new Error('vault is not unlocked');
    return filterEntries(this.state.payload.entries, query, favoritesOnly);
  }

  async save(): Promise<void> {
    if (this.state.status !== 'unlocked') throw new Error('vault is not unlocked');
    if (!this.state.dirty) return;
    const operation = this.generation;
    const revision = this.state.revision;
    const payload = this.state.payload;
    const key = this.state.key.slice();
    try {
      const header = this.deps.readHeader(this.state.encrypted);
      const nonce = await this.deps.randomBytes(12);
      const encrypted = await this.deps.encrypt(payload, key, { iterations: header.iterations, salt: header.salt, nonce });
      this.ensureCurrent(operation);
      await this.deps.store.replace(encrypted);
      this.ensureCurrent(operation);
      if (this.state.status === 'unlocked') {
        this.state.encrypted = encrypted;
        if (this.state.revision === revision) this.state.dirty = false;
      }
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
}

export function defaultHeaderReader(envelope: Uint8Array): EnvelopeHeader {
  return parseEnvelopeHeader(envelope, envelope.byteLength);
}
