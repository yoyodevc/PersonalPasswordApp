import { ClipboardController, type ClipboardPort } from './clipboard';

function port(): ClipboardPort & { cleared: string[]; copied: string[] } {
  return {
    copied: [],
    cleared: [],
    setSensitive: async function (text) { this.copied.push(text); },
    clearIfMatches: async function (text) { this.cleared.push(text); },
  };
}

describe('ClipboardController', () => {
  afterEach(() => jest.useRealTimers());

  it('clears after timeout', async () => {
    jest.useFakeTimers();
    const clipboard = port();
    await new ClipboardController(clipboard).copy('secret', 1000);

    await jest.advanceTimersByTimeAsync(1000);
    expect(clipboard.cleared).toEqual(['secret']);
  });

  it('cancels an older expiry when hidden or replaced', async () => {
    jest.useFakeTimers();
    const clipboard = port();
    const controller = new ClipboardController(clipboard);
    await controller.copy('old', 1000);
    controller.hide();
    await controller.copy('new', 1000);

    await jest.advanceTimersByTimeAsync(1000);
    expect(clipboard.cleared).toEqual(['new']);
  });
});
