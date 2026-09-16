export type ClipboardPort = {
  setSensitive(text: string): Promise<void>;
  clearIfMatches(text: string): Promise<void>;
};

export class ClipboardController {
  private generation = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly port: ClipboardPort) {}

  async copy(text: string, ttlMs = 30_000): Promise<void> {
    if (!text) throw new Error('empty clipboard text');
    this.hide();
    const generation = this.generation;
    await this.port.setSensitive(text);
    if (generation !== this.generation) return;
    this.timer = setTimeout(() => {
      this.timer = undefined;
      if (generation === this.generation) void this.port.clearIfMatches(text).catch(() => undefined);
    }, ttlMs);
  }

  hide(): void {
    this.generation += 1;
    if (this.timer) clearTimeout(this.timer);
    this.timer = undefined;
  }
}
