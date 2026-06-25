import * as THREE from 'three';
import { getItemDef } from './itemDefs.js';
import { uuid } from '../utils/math.js';

// A pickup-able item that physically exists in the world. It renders as a small
// solid (cheap, no textures, no dynamic light) whose emissive material makes it
// glow in the dark on its own, and which gently bobs and spins to draw the eye.
// Implements the `interactable` contract used by the InteractionSystem:
// { position, prompt, range, interact() }.
export default class ItemEntity {
  constructor(itemId, x, z, scene) {
    this.def = getItemDef(itemId);
    this.itemId = itemId;
    this.uid = uuid();
    this.scene = scene;
    this.range = 2.2;
    this.collected = false;

    const geo = ItemEntity._geometryFor(itemId);
    // Strong emissive so the item is visible in the dark without adding a real
    // light (dynamic lights are the main per-fragment cost on weak GPUs).
    const mat = new THREE.MeshStandardMaterial({
      color: this.def.color,
      emissive: this.def.emissive,
      emissiveIntensity: 1.8,
      roughness: 0.5,
      metalness: 0.2,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.baseY = 0.6;
    this.mesh.position.set(x, this.baseY, z);
    this.mesh.userData.itemEntity = this;

    this._phase = Math.random() * Math.PI * 2;
    scene.add(this.mesh);
  }

  get position() {
    return this.mesh.position;
  }

  get prompt() {
    return `Pick up ${this.def.name}`;
  }

  static _geometryFor(id) {
    switch (id) {
      case 'medkit':
        return new THREE.BoxGeometry(0.4, 0.28, 0.3);
      case 'vitamins':
        return new THREE.CylinderGeometry(0.12, 0.12, 0.26, 10);
      case 'battery':
        return new THREE.CylinderGeometry(0.09, 0.09, 0.3, 8);
      case 'key':
        return new THREE.TorusGeometry(0.1, 0.035, 6, 12);
      default:
        return new THREE.SphereGeometry(0.18, 10, 8);
    }
  }

  update(dt, elapsed) {
    if (this.collected) return;
    this.mesh.position.y = this.baseY + Math.sin(elapsed * 2 + this._phase) * 0.08;
    this.mesh.rotation.y += dt * 1.2;
  }

  // Called by the InteractionSystem. Returns the stack to add to inventory.
  interact() {
    return { id: this.itemId, quantity: 1 };
  }

  dispose() {
    this.collected = true;
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
