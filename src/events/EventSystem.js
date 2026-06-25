import { Events } from './EventBus.js';
import { randRange } from '../utils/math.js';

// Drives scripted horror "beats". On a randomised timer it triggers light
// flickers and audio stingers. Tension scales up as the flashlight battery
// drops, so the mansion feels most hostile when the player is most vulnerable.
export default class EventSystem {
  constructor(eventBus, player) {
    this.eventBus = eventBus;
    this.player = player;
    this._timer = randRange(12, 25);
  }

  update(dt) {
    this._timer -= dt;
    if (this._timer > 0) return;

    // Lower battery => shorter gaps between scares.
    const charge = this.player.flashlight.battery / this.player.flashlight.maxBattery;
    const intensity = 1 - charge; // 0..1

    // Always flicker; sometimes add a stinger.
    this.eventBus.emit(Events.LIGHT_FLICKER);
    if (Math.random() < 0.4 + intensity * 0.4) {
      this.eventBus.emit(Events.SCARE);
    }

    const base = randRange(14, 28);
    this._timer = base * (1 - intensity * 0.5);
  }

  reset() {
    this._timer = randRange(12, 25);
  }
}
