export type LifecycleState = 'active' | 'inactive' | 'background';

type LifecycleOptions = {
  lock(): void;
  conceal(value: boolean): void;
  now(): number;
  timeoutMs: number;
};

export class LifecycleLock {
  private lastActivity: number;
  private state: LifecycleState = 'active';
  private timeoutMs: number;
  private lockIssued = false;

  constructor(private readonly options: LifecycleOptions) {
    this.lastActivity = options.now();
    this.timeoutMs = options.timeoutMs;
  }

  setTimeoutMs(timeoutMs: number): void {
    this.timeoutMs = timeoutMs;
  }

  touch(): void {
    this.lastActivity = this.options.now();
    this.lockIssued = false;
  }

  markLocked(): void {
    this.lockIssued = true;
  }

  change(next: LifecycleState): void {
    this.state = next;
    if (next !== 'active') this.options.conceal(true);
    if (next === 'background') this.lockOnce();
    if (next === 'active') {
      this.checkIdle();
      this.options.conceal(false);
    }
  }

  checkIdle(): void {
    if (this.state === 'active' && this.options.now() - this.lastActivity >= this.timeoutMs) {
      this.lockOnce();
    }
  }

  private lockOnce(): void {
    if (this.lockIssued) return;
    this.lockIssued = true;
    this.options.lock();
  }
}
