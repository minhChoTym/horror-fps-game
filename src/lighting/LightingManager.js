import * as THREE from 'three';
import { FOG } from '../utils/constants.js';
import { ROOMS, roomCenter } from '../map/rooms.js';
import EventBus, { Events } from '../events/EventBus.js';

// Owns all environment lighting and the horror atmosphere: exponential fog, a
// very dim ambient fill, and a sparse set of failing ceiling bulbs — some of
// which flicker. Only a single bulb casts (cheap) shadows to stay within a
// GTX 1650's budget; the player's flashlight provides the main dynamic shadow.
export default class LightingManager {
  constructor(scene, settings, eventBus) {
    this.scene = scene;
    this.settings = settings;
    this.eventBus = eventBus || new EventBus();
    this.flickerLights = [];
    this.allLights = [];
    this._darkenTimer = 0;
  }

  build() {
    // Fog hides the far darkness and limits how much geometry must be lit.
    this.scene.fog = new THREE.FogExp2(FOG.COLOR, FOG.DENSITY);
    this.scene.background = new THREE.Color(FOG.COLOR);

    // Barely-there ambient so unlit corners aren't pure black.
    const hemi = new THREE.HemisphereLight(0x20242e, 0x05060a, 0.18);
    this.scene.add(hemi);
    this.ambient = hemi;

    // Ceiling bulbs. Rooms flagged as flickering get an unstable light.
    const flickerRooms = new Set(['atrium', 'kitchen', 'storage', 'foyer']);
    let shadowAssigned = false;

    for (const room of ROOMS) {
      // Bathrooms are intentionally left dark for tension.
      if (room.type === 'bathroom') continue;
      const center = roomCenter(room);
      const bulb = new THREE.PointLight(0xffe6c0, 0.0, 13, 2.0);
      bulb.position.set(center.x, 3.3, center.z);
      const baseIntensity = room.type === 'atrium' ? 1.4 : 0.9;
      bulb.userData.base = baseIntensity;
      bulb.intensity = baseIntensity;

      // Give the atrium bulb the single shadow-casting role.
      if (!shadowAssigned && room.type === 'atrium' && this.settings.get('shadowsEnabled')) {
        bulb.castShadow = true;
        const size = this.settings.get('shadowMapSize');
        bulb.shadow.mapSize.set(size, size);
        bulb.shadow.camera.near = 0.3;
        bulb.shadow.camera.far = 16;
        bulb.shadow.bias = -0.0015;
        shadowAssigned = true;
      }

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

  update(dt) {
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

  setShadowsEnabled(enabled) {
    for (const light of this.allLights) {
      if (light.castShadow !== undefined && light.shadow) {
        light.castShadow = enabled && light.userData.base > 1.0;
      }
    }
  }
}
