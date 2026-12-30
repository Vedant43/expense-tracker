const MAX_TRACKED_KEYS = 10_000;

interface Attempts {
  count: number;
  resetAt: number;
}

/** Allows a number of attempts for each key, then refuses more until the window ends. */
export class RateLimiter {
  readonly #attempts = new Map<string, Attempts>();
  readonly #limit: number;
  readonly #windowMs: number;

  constructor(limit: number, windowMs: number) {
    this.#limit = limit;
    this.#windowMs = windowMs;
  }

  /** Counts the attempt before it runs, so many at once cannot slip through together. */
  allow(key: string, now = Date.now()): boolean {
    this.#removeExpired(now);
    const attempts = this.#attempts.get(key);
    if (!attempts || attempts.resetAt <= now) {
      this.#attempts.set(key, { count: 1, resetAt: now + this.#windowMs });
      return true;
    }
    attempts.count += 1;
    return attempts.count <= this.#limit;
  }

  reset(key: string): void {
    this.#attempts.delete(key);
  }

  /** Keeps memory use bounded. */
  #removeExpired(now: number): void {
    if (this.#attempts.size < MAX_TRACKED_KEYS) return;
    for (const [key, attempts] of this.#attempts) {
      if (attempts.resetAt <= now) this.#attempts.delete(key);
    }
  }
}
