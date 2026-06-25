import * as THREE from 'three';
import { getItemDef } from './itemDefs.js';
import { uuid } from '../utils/math.js';

// A pickup-able item that physically exists in the world. It renders as a small
// glowing solid (cheap, no textures) that gently bobs and spins to draw the
// eye in the gloom. Implements the `interactable` contract used by the
// InteractionSystem: { position, prompt, range, interact() }.
export default class ItemEntity {
  constructor(itemId, x, z, scene) {
    this.def = getItemDef(itemId);
    this.itemId = itemId;
    this.uid = uuid();
    this.scene = scene;
    this.range = 2.2;
    this.collected = false;

    const geo = ItemEntity._geometryFor(itemId);
    const mat = new THREE.MeshStandardMaterial({
      color: this.def.color,
      emissive: this.def.emissive,
      emissiveIntensity: 0.9,
      roughness: 0.5,
      metalness: 0.2,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.baseY = 0.6;
    this.mesh.position.set(x, this.baseY, z);
    this.mesh.castShadow = true;
    this.mesh.userData.itemEntity = this;

    // A faint glow light makes items findable in the dark (tiny range = cheap).
    this.glow = new THREE.PointLight(this.def.color, 4.0, 3.5, 1.8);
    this.glow.position.copy(this.mesh.position);
    this.mesh.add(this.glow);
    this.glow.position.set(0, 0, 0);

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
    if (this.glow) this.glow.removeFromParent();
  }
}
