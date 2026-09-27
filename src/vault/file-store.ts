export type NativeVaultStore = {
  readCommittedAsync(): Promise<Uint8Array | null>;
  readPreviousAsync(): Promise<Uint8Array | null>;
  commitAsync(bytes: Uint8Array, allowReplace: boolean): Promise<void>;
  recoverPreviousAsync?(): Promise<void>;
};

export class VaultFileStore {
  private gate = Promise.resolve();

  constructor(private readonly native: NativeVaultStore) {}

  readCommitted(): Promise<Uint8Array | null> {
    return this.run(() => this.native.readCommittedAsync());
  }

  readPrevious(): Promise<Uint8Array | null> {
    return this.run(() => this.native.readPreviousAsync());
  }

  create(bytes: Uint8Array): Promise<void> {
    return this.run(() => this.native.commitAsync(bytes, false));
  }

  replace(bytes: Uint8Array): Promise<void> {
    return this.run(() => this.native.commitAsync(bytes, true));
  }

  recoverPrevious(): Promise<void> {
    return this.run(() => {
      if (!this.native.recoverPreviousAsync) throw new Error('recovery unavailable');
      return this.native.recoverPreviousAsync();
    });
  }

  private run<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.gate.then(operation, operation);
    this.gate = result.then(() => undefined, () => undefined);
    return result;
  }
}
