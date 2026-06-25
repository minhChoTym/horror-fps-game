import * as THREE from 'three';
import { getItemDef } from './itemDefs.js';
import { uuid } from '../utils/math.js';

// A pickup-able item that physically exists in the world as a small static solid
// resting on the ground (or a surface). It does not float or spin — it is a real
// object the player walks up to and picks up with E. A faint emissive keeps it
// findable in the dark without adding a dynamic light (lights are the main
// per-fragment cost on weak GPUs). Implements the `interactable` contract used
// by the InteractionSystem: { position, prompt, range, interact() }.
export default class ItemEntity {
  constructor(itemId, x, z, scene, surfaceY = 0) {
    this.def = getItemDef(itemId);
    this.itemId = itemId;
    this.uid = uuid();
    this.scene = scene;
    this.range = 2.2;
    this.collected = false;
    this.surfaceY = surfaceY;

    const geo = ItemEntity._geometryFor(itemId);
    const mat = new THREE.MeshStandardMaterial({
      color: this.def.color,
      emissive: this.def.emissive,
      emissiveIntensity: 0.65,
      roughness: 0.6,
      metalness: 0.25,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.castShadow = true;
    // Rest the item on the surface (half its height above it).
    this.mesh.position.set(x, surfaceY + ItemEntity._restHeight(itemId), z);
    // Lay flat objects naturally; give a fixed random yaw so they look dropped.
    if (itemId === 'key') this.mesh.rotation.x = Math.PI / 2;
    if (itemId === 'battery') this.mesh.rotation.z = Math.PI / 2;
    this.mesh.rotation.y = Math.random() * Math.PI * 2;
    this.mesh.userData.itemEntity = this;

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

  // Half-height so the object sits on a surface instead of intersecting it.
  static _restHeight(id) {
    switch (id) {
      case 'medkit':
        return 0.14;
      case 'vitamins':
        return 0.13;
      case 'battery':
        return 0.09; // lying on its side (radius)
      case 'key':
        return 0.04;
      default:
        return 0.18;
    }
  }

  // Items are static; nothing to animate each frame.
  update() {}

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
