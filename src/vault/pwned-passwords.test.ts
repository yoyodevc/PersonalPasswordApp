import { checkPwnedPassword } from './pwned-passwords';

jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA1: 'SHA-1' },
  digestStringAsync: async (_algorithm: string, input: string) => require('node:crypto').createHash('sha1').update(input, 'utf8').digest('hex'),
}));

const password = 'SyntheticBreachFixture16';
const hash: string = require('node:crypto').createHash('sha1').update(password, 'utf8').digest('hex').toUpperCase();
const originalFetch = globalThis.fetch;

describe('Pwned Passwords range client', () => {
  afterEach(() => { globalThis.fetch = originalFetch; jest.useRealTimers(); });
  it('sends only five hash characters with padding and compares suffixes locally', async () => {
    const fetcher = jest.fn().mockResolvedValue({ ok: true, text: async () => `${'A'.repeat(35)}:0\r\n${hash.slice(5)}:12\r\n` });
    globalThis.fetch = fetcher;
    expect(await checkPwnedPassword(password, new AbortController().signal)).toBe('compromised');
    const [url, options] = fetcher.mock.calls[0];
    expect(url).toBe(`https://api.pwnedpasswords.com/range/${hash.slice(0, 5)}`);
    expect(options).toMatchObject({ method: 'GET', headers: { 'Add-Padding': 'true' }, cache: 'no-store' });
    expect(JSON.stringify([url, options])).not.toContain(password);
    expect(JSON.stringify([url, options])).not.toContain(hash);
    expect(options.body).toBeUndefined();
  });

  it('distinguishes padded zero-count misses from malformed and failed checks', async () => {
    for (const [body, expected] of [[`${hash.slice(5)}:0`, 'no-match'], [`${'A'.repeat(35)}:1`, 'no-match'], ['', 'unknown'], ['invalid', 'unknown']] as const) {
      globalThis.fetch = jest.fn().mockResolvedValue({ ok: true, text: async () => body });
      expect(await checkPwnedPassword(password, new AbortController().signal)).toBe(expected);
    }
    globalThis.fetch = jest.fn().mockResolvedValue({ ok: false });
    expect(await checkPwnedPassword(password, new AbortController().signal)).toBe('unknown');
    globalThis.fetch = jest.fn().mockRejectedValue(new Error('offline'));
    expect(await checkPwnedPassword(password, new AbortController().signal)).toBe('unknown');
  });

  it('makes no request for empty or cancelled checks and times out pending requests', async () => {
    jest.useFakeTimers();
    const controller = new AbortController();
    controller.abort();
    globalThis.fetch = jest.fn();
    expect(await checkPwnedPassword(password, controller.signal)).toBe('unknown');
    expect(await checkPwnedPassword('', new AbortController().signal)).toBe('unknown');
    expect(globalThis.fetch).not.toHaveBeenCalled();
    globalThis.fetch = jest.fn((_url, options) => new Promise((_resolve, reject) => options?.signal?.addEventListener('abort', () => reject(new Error('aborted'))))) as typeof fetch;
    const pending = checkPwnedPassword(password, new AbortController().signal);
    await jest.advanceTimersByTimeAsync(10_000);
    expect(await pending).toBe('unknown');
  });
});
