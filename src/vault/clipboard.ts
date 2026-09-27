export type ClipboardPort = {
  setSensitive(text: string): Promise<string>;
  clearIfMatches(text: string, marker: string): Promise<boolean>;
};

export class ClipboardController {
  private generation = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private pending: { text: string; marker: string; expiresAt: number } | undefined;

  constructor(private readonly port: ClipboardPort) {}

  async copy(text: string, ttlMs = 20_000): Promise<void> {
    if (!text) throw new Error('empty clipboard text');
    this.hide();
    const generation = this.generation;
    const marker = await this.port.setSensitive(text);
    if (generation !== this.generation) return;
    this.pending = { text, marker, expiresAt: Date.now() + ttlMs };
    this.timer = setTimeout(() => { void this.expireIfDue(); }, ttlMs);
  }

  async expireIfDue(foreground = false): Promise<void> {
    const pending = this.pending;
    if (!pending || Date.now() < pending.expiresAt) return;
    const checked = await this.port.clearIfMatches(pending.text, pending.marker).catch(() => false);
    if (this.pending === pending && (checked || foreground)) this.hide();
  }

  hide(): void {
    this.generation += 1;
    if (this.timer) clearTimeout(this.timer);
    this.timer = undefined;
    this.pending = undefined;
  }
}
