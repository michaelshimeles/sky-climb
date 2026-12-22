/** The room's clock as seen from this browser. Time only ever moves forward, whatever the connection does. */
export class RoomClock {
  /** Differences between the server's clock and ours, on this connection. */
  private samples: { at: number; error: number; offset: number }[] = [];
  private base: number | null = null;
  private offset: number | null = null;
  private target = 0;
  private readAt = 0;
  private out = -Infinity;
  /** Best guess at the one-way delay, in seconds. */
  latency = 0;

  /** `now` counts seconds and never goes back. */
  constructor(private readonly now: () => number) {}

  get running(): boolean { return this.offset !== null; }
  get count(): number { return this.samples.length; }

  /** A new connection may lead to a restarted server, whose clock has nothing to do with the old one. */
  connected(): void { this.samples = []; this.base = null; }

  /** Room time is server time plus `base`. */
  setBase(base: number): void { this.base = base; this.aim(); }

  /** One ping: when it left, what the server's clock said, when the answer came back. */
  sample(sent: number, server: number, got: number): void {
    if (!(got >= sent) || !Number.isFinite(server)) return;
    this.samples.push({ at: got, error: (got - sent) / 2, offset: server - (sent + got) / 2 });
    if (this.samples.length > 24) this.samples.shift();
    this.aim();
  }

  /** The quickest answer is the most exact one. Old ones lose worth because clocks drift apart. */
  private best() {
    const now = this.now();
    const worth = (s: { at: number; error: number }) => s.error + (now - s.at) * 1e-4;
    return this.samples.reduce((a, b) => (worth(b) < worth(a) ? b : a));
  }
  private aim(): void {
    if (this.base === null || !this.samples.length) return;
    const b = this.best();
    this.latency = b.error;
    this.target = b.offset + this.base;
    if (this.offset === null) { this.offset = this.target; this.readAt = this.now(); }
  }
  /** Takes over the best estimate at once. Only for the moment of joining, before anyone has looked at the clock. */
  settle(): void { if (this.offset !== null) { this.offset = this.target; this.out = -Infinity; } }

  /** Seconds of room time, or null before the first answer. Small errors are worked off by running up to 2% fast or slow. */
  read(): number | null {
    if (this.offset === null) return null;
    const now = this.now(), dt = Math.max(0, now - this.readAt), err = this.target - this.offset;
    this.readAt = now;
    // Only a computer that slept is ever this far behind.
    if (err > 5) this.offset = this.target;
    else {
      const rate = Math.min(0.5, Math.max(0.02, Math.abs(err) * 0.2));
      this.offset += Math.max(-rate * dt, Math.min(rate * dt, err));
    }
    return (this.out = Math.max(this.out, now + this.offset));
  }
}
