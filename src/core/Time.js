// Wraps frame timing. Provides a clamped delta-time (to avoid huge physics
// jumps after the tab is backgrounded) plus a running elapsed clock.
export default class Time {
  constructor() {
    this._last = performance.now() / 1000;
    this.delta = 0;
    this.elapsed = 0;
    this.frame = 0;
  }

  tick() {
    const now = performance.now() / 1000;
    // Clamp delta so a long pause (alt-tab) doesn't teleport entities.
    this.delta = Math.min(now - this._last, 0.1);
    this._last = now;
    this.elapsed += this.delta;
    this.frame++;
    return this.delta;
  }
}
