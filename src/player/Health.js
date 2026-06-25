import { HEALTH } from '../utils/constants.js';
import { clamp } from '../utils/math.js';
import { Events } from '../events/EventBus.js';

// Player health pool. Emits change/death events so the HUD and game logic can
// react without polling.
export default class Health {
  constructor(eventBus) {
    this.eventBus = eventBus;
    this.max = HEALTH.MAX;
    this.current = HEALTH.MAX;
    this.dead = false;
  }

  get fraction() {
    return this.current / this.max;
  }

  damage(amount) {
    if (this.dead) return;
    this.current = clamp(this.current - amount, 0, this.max);
    this.eventBus.emit(Events.HEALTH_CHANGED, this.current);
    this.eventBus.emit(Events.PLAYER_DAMAGE, amount);
    if (this.current <= 0) {
      this.dead = true;
      this.eventBus.emit(Events.PLAYER_DIED);
    }
  }

  heal(amount) {
    if (this.dead) return;
    this.current = clamp(this.current + amount, 0, this.max);
    this.eventBus.emit(Events.HEALTH_CHANGED, this.current);
    this.eventBus.emit(Events.PLAYER_HEAL, amount);
  }

  setCurrent(value) {
    this.current = clamp(value, 0, this.max);
    this.dead = this.current <= 0;
    this.eventBus.emit(Events.HEALTH_CHANGED, this.current);
  }
}
