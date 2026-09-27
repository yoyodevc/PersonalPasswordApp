import { LifecycleLock } from './lifecycle';

describe('LifecycleLock', () => {
  it('conceals on pause, but does not lock transient inactive state', () => {
    let now = 0;
    let locks = 0;
    let concealed = false;
    const lifecycle = new LifecycleLock({ lock: () => { locks += 1; }, conceal: (value) => { concealed = value; }, now: () => now, timeoutMs: 300_000 });

    lifecycle.change('inactive');
    expect(concealed).toBe(true);
    expect(locks).toBe(0);
    now = 1_000;
    lifecycle.change('active');
    expect(concealed).toBe(false);
    expect(locks).toBe(0);
  });

  it('locks on background and idle expiry', () => {
    let now = 0;
    let locks = 0;
    const lifecycle = new LifecycleLock({ lock: () => { locks += 1; }, conceal: () => {}, now: () => now, timeoutMs: 300_000 });

    lifecycle.change('background');
    expect(locks).toBe(1);
    lifecycle.change('active');
    lifecycle.touch();
    now = 300_000;
    lifecycle.checkIdle();
    expect(locks).toBe(2);
  });

  it('touch resets idle timer', () => {
    let now = 0;
    let locks = 0;
    const lifecycle = new LifecycleLock({ lock: () => { locks += 1; }, conceal: () => {}, now: () => now, timeoutMs: 300_000 });

    now = 299_000;
    lifecycle.touch();
    now = 598_000;
    lifecycle.checkIdle();
    expect(locks).toBe(0);
  });

  it('checks expiry before revealing after a configuration pause', () => {
    let now = 0;
    let concealed = false;
    const events: string[] = [];
    const lifecycle = new LifecycleLock({
      lock: () => { events.push(`lock:${concealed}`); },
      conceal: (value) => { concealed = value; events.push(`conceal:${value}`); },
      now: () => now,
      timeoutMs: 300_000,
    });

    lifecycle.change('inactive');
    now = 300_000;
    lifecycle.change('active');

    expect(events).toEqual(['conceal:true', 'lock:true', 'conceal:false']);
  });
});
