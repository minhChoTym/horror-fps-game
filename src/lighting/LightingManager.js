import * as THREE from 'three';
import { FOG } from '../utils/constants.js';
import { ROOMS, roomCenter } from '../map/rooms.js';
import EventBus, { Events } from '../events/EventBus.js';

// Owns all environment lighting and the horror atmosphere: exponential fog, a
// very dim ambient fill, and a sparse set of failing ceiling bulbs — some of
// which flicker. To stay within a GTX 1650's budget, no bulb casts shadows (the
// player's flashlight is the single dynamic shadow caster) and only the few
// bulbs nearest the player are kept active each frame so the forward renderer
// never has to evaluate more than a handful of dynamic lights per fragment.
export default class LightingManager {
  constructor(scene, settings, eventBus) {
    this.scene = scene;
    this.settings = settings;
    this.eventBus = eventBus || new EventBus();
    this.flickerLights = [];
    this.allLights = [];
    this._darkenTimer = 0;
    // Max ceiling bulbs lit at once. Keeping this constant avoids shader
    // recompiles as the player walks between rooms.
    this.maxActiveBulbs = 4;
  }

  build() {
    // Fog hides the far darkness and limits how much geometry must be lit.
    this.scene.fog = new THREE.FogExp2(FOG.COLOR, FOG.DENSITY);
    this.scene.background = new THREE.Color(FOG.COLOR);

    // Barely-there ambient so unlit corners aren't pure black.
    const hemi = new THREE.HemisphereLight(0x20242e, 0x05060a, 0.35);
    this.scene.add(hemi);
    this.ambient = hemi;

    // Ceiling bulbs. Rooms flagged as flickering get an unstable light.
    const flickerRooms = new Set(['atrium', 'kitchen', 'storage', 'foyer']);

    for (const room of ROOMS) {
      // Bathrooms are intentionally left dark for tension.
      if (room.type === 'bathroom') continue;
      const center = roomCenter(room);
      // Distance 17 covers a room; decay 1.8 with candela-scale intensity.
      const bulb = new THREE.PointLight(0xffe6c0, 0.0, 17, 1.8);
      bulb.position.set(center.x, 3.3, center.z);
      const baseIntensity = room.type === 'atrium' ? 26 : 16;
      bulb.userData.base = baseIntensity;
      bulb.intensity = baseIntensity;

      this.scene.add(bulb);
      this.allLights.push(bulb);
      if (flickerRooms.has(room.id)) {
        bulb.userData.flicker = {
          next: Math.random() * 2,
          state: 1,
        };
        this.flickerLights.push(bulb);
      }
    }

    // React to scripted flicker events (e.g. from the EventSystem).
    this.eventBus.on(Events.LIGHT_FLICKER, () => {
      this._darkenTimer = 0.6;
    });
  }

  update(dt, playerPos) {
    if (playerPos) this._cullDistant(playerPos);

    // Global brief brown-out triggered by scare events.
    let globalScale = 1;
    if (this._darkenTimer > 0) {
      this._darkenTimer -= dt;
      globalScale = 0.15 + Math.random() * 0.25;
    }

    for (const light of this.flickerLights) {
      const f = light.userData.flicker;
      f.next -= dt;
      if (f.next <= 0) {
        // Toggle between a dim and bright state at irregular intervals.
        f.state = Math.random() < 0.65 ? 1 : 0;
        f.next = 0.04 + Math.random() * (f.state ? 1.8 : 0.18);
      }
      const jitter = 0.85 + Math.random() * 0.15;
      light.intensity = light.userData.base * f.state * jitter * globalScale;
    }

    if (this._darkenTimer > 0) {
      for (const light of this.allLights) {
        if (!light.userData.flicker) light.intensity = light.userData.base * globalScale;
      }
    } else {
      for (const light of this.allLights) {
        if (!light.userData.flicker) light.intensity = light.userData.base;
      }
    }
  }

  // Keep only the nearest `maxActiveBulbs` ceiling bulbs visible. Distant ones
  // are hidden so the renderer skips them entirely (a hidden light costs
  // nothing), and because the visible count stays constant there is no shader
  // recompile churn as the player moves.
  _cullDistant(pos) {
    const bulbs = this.allLights;
    if (bulbs.length <= this.maxActiveBulbs) return;
    for (const b of bulbs) {
      const dx = b.position.x - pos.x;
      const dz = b.position.z - pos.z;
      b.userData._d2 = dx * dx + dz * dz;
    }
    this._sorted = this._sorted || bulbs.slice();
    this._sorted.sort((a, b) => a.userData._d2 - b.userData._d2);
    for (let i = 0; i < this._sorted.length; i++) {
      this._sorted[i].visible = i < this.maxActiveBulbs;
    }
  }

  setShadowsEnabled() {
    // Bulbs never cast shadows; the flashlight owns the single shadow map.
  }
}
