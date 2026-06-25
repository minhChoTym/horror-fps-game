import { STAMINA } from '../utils/constants.js';
import { clamp } from '../utils/math.js';
import { Events } from '../events/EventBus.js';

// Stamina governs sprinting. It drains while sprinting and regenerates after a
// short delay once the player stops, with a minimum threshold required to start
// sprinting again (so the player can't tap-sprint with an empty bar).
export default class Stamina {
  constructor(eventBus) {
    this.eventBus = eventBus;
    this.max = STAMINA.MAX;
    this.current = STAMINA.MAX;
    this._regenDelay = 0;
    this._exhausted = false;
  }

  get fraction() {
    return this.current / this.max;
  }

  canSprint() {
    if (this._exhausted) return false;
    return this.current > 0;
  }

  // Returns true if the player is actually sprinting this frame.
  update(dt, wantsSprint, isMoving) {
    let sprinting = false;
    if (wantsSprint && isMoving && this.canSprint()) {
      this.current = clamp(this.current - STAMINA.DRAIN_PER_SEC * dt, 0, this.max);
      this._regenDelay = STAMINA.REGEN_DELAY;
      sprinting = true;
      if (this.current <= 0) this._exhausted = true;
    } else {
      if (this._regenDelay > 0) {
        this._regenDelay -= dt;
      } else {
        this.current = clamp(this.current + STAMINA.REGEN_PER_SEC * dt, 0, this.max);
      }
      if (this._exhausted && this.current >= STAMINA.MIN_TO_SPRINT) {
        this._exhausted = false;
      }
    }
    this.eventBus.emit(Events.STAMINA_CHANGED, this.current);
    return sprinting;
  }

  setCurrent(value) {
    this.current = clamp(value, 0, this.max);
    this.eventBus.emit(Events.STAMINA_CHANGED, this.current);
  }
}
