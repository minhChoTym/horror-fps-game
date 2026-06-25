import * as THREE from 'three';
import { FLASHLIGHT } from '../utils/constants.js';
import { clamp } from '../utils/math.js';
import { Events } from '../events/EventBus.js';

// The player's flashlight: a SpotLight parented to the camera so it always
// points where the player looks. It is the primary dynamic shadow caster in the
// game. Battery drains while on and can be topped up with battery pickups.
export default class Flashlight {
  constructor(camera, settings, eventBus) {
    this.camera = camera;
    this.settings = settings;
    this.eventBus = eventBus;
    this.battery = FLASHLIGHT.BATTERY_MAX;
    this.maxBattery = FLASHLIGHT.BATTERY_MAX;
    this.on = true;

    this.light = new THREE.SpotLight(
      0xfff0d0,
      FLASHLIGHT.INTENSITY,
      FLASHLIGHT.DISTANCE,
      FLASHLIGHT.ANGLE,
      FLASHLIGHT.PENUMBRA,
      FLASHLIGHT.DECAY,
    );
    // Position slightly below eye level and in front, like a hand-held torch.
    this.light.position.set(0.15, -0.18, 0.1);
    this.target = new THREE.Object3D();
    this.target.position.set(0.15, -0.18, -1); // forward in camera space
    this.light.target = this.target;

    if (this.settings.get('shadowsEnabled')) {
      this.light.castShadow = true;
      const size = this.settings.get('shadowMapSize');
      this.light.shadow.mapSize.set(size, size);
      this.light.shadow.camera.near = 0.2;
      this.light.shadow.camera.far = FLASHLIGHT.DISTANCE;
      this.light.shadow.bias = -0.0012;
      this.light.shadow.focus = 1;
    }

    camera.add(this.light);
    camera.add(this.target);
  }

  toggle() {
    if (this.battery <= 0) return;
    this.on = !this.on;
    this.eventBus.emit(Events.FLASHLIGHT_TOGGLED, this.on);
  }

  addBattery(amount) {
    this.battery = clamp(this.battery + amount, 0, this.maxBattery);
    if (this.battery > 0 && !this.on) {
      // Auto-flicker back on when fresh battery is inserted.
      this.on = true;
      this.eventBus.emit(Events.FLASHLIGHT_TOGGLED, this.on);
    }
    this.eventBus.emit(Events.BATTERY_CHANGED, this.battery);
  }

  update(dt) {
    if (this.on && this.battery > 0) {
      this.battery = clamp(this.battery - FLASHLIGHT.DRAIN_PER_SEC * dt, 0, this.maxBattery);
      // Dim as the battery dies, with a faint dying flicker under 15%.
      const charge = this.battery / this.maxBattery;
      let intensity = FLASHLIGHT.INTENSITY * clamp(0.35 + charge, 0, 1);
      if (charge < 0.15) intensity *= 0.6 + Math.random() * 0.4;
      this.light.intensity = intensity;
      if (this.battery <= 0) {
        this.on = false;
        this.eventBus.emit(Events.FLASHLIGHT_TOGGLED, false);
      }
      this.eventBus.emit(Events.BATTERY_CHANGED, this.battery);
    } else {
      this.light.intensity = 0;
    }
  }

  setBattery(value) {
    this.battery = clamp(value, 0, this.maxBattery);
    this.eventBus.emit(Events.BATTERY_CHANGED, this.battery);
  }

  setState(on) {
    this.on = on && this.battery > 0;
    this.eventBus.emit(Events.FLASHLIGHT_TOGGLED, this.on);
  }
}
