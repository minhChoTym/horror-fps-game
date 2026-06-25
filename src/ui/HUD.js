import { Events } from '../events/EventBus.js';
import { HEALTH, STAMINA, FLASHLIGHT } from '../utils/constants.js';

// Heads-up display: crosshair plus health, stamina and flashlight-battery bars.
// Bars are plain DOM elements scaled via transform (no per-frame layout cost)
// and updated reactively from event-bus events.
export default class HUD {
  constructor(root, eventBus) {
    this.eventBus = eventBus;
    this.el = document.createElement('div');
    this.el.id = 'hud';
    this.el.innerHTML = `
      <div class="crosshair"></div>
      <div class="stat-bars">
        <div class="stat"><span class="label">HP</span>
          <div class="bar health"><div class="fill" data-fill="health"></div></div>
        </div>
        <div class="stat"><span class="label">STA</span>
          <div class="bar stamina"><div class="fill" data-fill="stamina"></div></div>
        </div>
        <div class="stat"><span class="label">BAT</span>
          <div class="bar battery"><div class="fill" data-fill="battery"></div></div>
        </div>
      </div>`;
    root.appendChild(this.el);

    this._fills = {
      health: this.el.querySelector('[data-fill="health"]'),
      stamina: this.el.querySelector('[data-fill="stamina"]'),
      battery: this.el.querySelector('[data-fill="battery"]'),
    };

    eventBus.on(Events.HEALTH_CHANGED, (v) => this._set('health', v / HEALTH.MAX));
    eventBus.on(Events.STAMINA_CHANGED, (v) => this._set('stamina', v / STAMINA.MAX));
    eventBus.on(Events.BATTERY_CHANGED, (v) => this._set('battery', v / FLASHLIGHT.BATTERY_MAX));

    this._set('health', 1);
    this._set('stamina', 1);
    this._set('battery', 1);
  }

  _set(key, fraction) {
    const f = Math.max(0, Math.min(1, fraction));
    this._fills[key].style.transform = `scaleX(${f})`;
    // Warn colour when health is critical.
    if (key === 'health') {
      this._fills[key].style.backgroundColor = f < 0.3 ? '#e74c3c' : '';
    }
  }
}
