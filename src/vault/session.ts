import { parseEnvelopeHeader, type EnvelopeHeader } from './envelope';
import { validateMasterPassword, validateMasterPasswordPair } from './master-password';
import type { VaultPayload } from './schema';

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
  | { status: 'unlocked'; encrypted: Uint8Array; payload: VaultPayload; key: Uint8Array };

export type SessionSnapshot =
  | { status: 'starting' }
  | { status: 'no-vault' }
  | { status: 'locked' }
  | { status: 'unlocked'; payload: VaultPayload };

export class VaultSession {
  private generation = 0;
  private state: InternalState = { status: 'starting' };

  constructor(private readonly deps: SessionDependencies) {}

  snapshot(): SessionSnapshot {
    if (this.state.status !== 'unlocked') return { status: this.state.status };
    return { status: 'unlocked', payload: this.state.payload };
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
      this.state = { status: 'unlocked', encrypted, payload, key };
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
      this.state = { status: 'unlocked', encrypted, payload, key };
      key = undefined;
    } catch (error) {
      if (error instanceof Error && error.message === 'operation cancelled') throw error;
      throw new Error('Unable to unlock vault');
    } finally {
      passwordBytes.fill(0);
      key?.fill(0);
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
