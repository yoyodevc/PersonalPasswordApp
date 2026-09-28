import { CryptoDigestAlgorithm, digestStringAsync } from 'expo-crypto';

export type BreachStatus = 'checking' | 'compromised' | 'no-match' | 'unknown';

export async function checkPwnedPassword(password: string, signal: AbortSignal): Promise<Exclude<BreachStatus, 'checking'>> {
  if (password === '' || signal.aborted) return 'unknown';
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal.addEventListener('abort', abort);
  const timeout = setTimeout(abort, 10_000);
  try {
    const hash = (await digestStringAsync(CryptoDigestAlgorithm.SHA1, password)).toUpperCase();
    if (controller.signal.aborted || !/^[A-F0-9]{40}$/.test(hash)) return 'unknown';
    const response = await fetch(`https://api.pwnedpasswords.com/range/${hash.slice(0, 5)}`, {
      method: 'GET', headers: { 'Add-Padding': 'true', 'User-Agent': 'PersonalPasswordApp' }, signal: controller.signal, cache: 'no-store',
    });
    if (!response.ok) return 'unknown';
    const body = await response.text();
    if (controller.signal.aborted || body.length > 100_000) return 'unknown';
    const lines = body.trim().split(/\r?\n/);
    let found = false;
    for (const line of lines) {
      const match = /^([A-F0-9]{35}):(\d+)$/i.exec(line);
      if (!match || !Number.isSafeInteger(Number(match[2]))) return 'unknown';
      if (match[1].toUpperCase() === hash.slice(5) && Number(match[2]) > 0) found = true;
    }
    return found ? 'compromised' : 'no-match';
  } catch {
    return 'unknown';
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener('abort', abort);
  }
}
