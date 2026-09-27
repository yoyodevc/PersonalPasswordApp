import { VaultFileStore, type NativeVaultStore } from './file-store';

function fakeNative(): NativeVaultStore & { calls: Array<[Uint8Array, boolean]> } {
  const calls: Array<[Uint8Array, boolean]> = [];
  return {
    calls,
    readCommittedAsync: async () => null,
    readPreviousAsync: async () => null,
    commitAsync: async (bytes, allowReplace) => {
      calls.push([bytes, allowReplace]);
    },
  };
}

const fake = fakeNative();

describe('vault file store', () => {
  it('serializes commits and refuses create replacement', async () => {
    const store = new VaultFileStore(fake);
    const first = store.create(new Uint8Array([1]));
    const second = store.replace(new Uint8Array([2]));

    await Promise.all([first, second]);

    expect(fake.calls).toEqual([
      [new Uint8Array([1]), false],
      [new Uint8Array([2]), true],
    ]);
  });

  it('keeps the gate usable after a failed commit', async () => {
    let fail = true;
    const native: NativeVaultStore = {
      readCommittedAsync: async () => null,
      readPreviousAsync: async () => null,
      commitAsync: async () => {
        if (fail) {
          fail = false;
          throw new Error('write failed');
        }
      },
    };
    const store = new VaultFileStore(native);

    await expect(store.create(new Uint8Array([1]))).rejects.toThrow('write failed');
    await expect(store.replace(new Uint8Array([2]))).resolves.toBeUndefined();
  });

  it('exposes serialized previous-generation recovery', async () => {
    const calls: string[] = [];
    const native: NativeVaultStore = {
      readCommittedAsync: async () => null,
      readPreviousAsync: async () => null,
      commitAsync: async () => undefined,
      recoverPreviousAsync: async () => { calls.push('recover'); },
    };

    await new VaultFileStore(native).recoverPrevious();

    expect(calls).toEqual(['recover']);
  });
});
