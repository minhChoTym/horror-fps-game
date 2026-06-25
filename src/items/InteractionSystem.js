import * as THREE from 'three';
import { Events } from '../events/EventBus.js';

// Scans world items each frame to find the one the player is looking at and
// within reach, drives the on-screen interaction prompt, and performs the
// pickup when the interact key (E) is pressed.
export default class InteractionSystem {
  constructor({ player, input, spawner, inventory, eventBus }) {
    this.player = player;
    this.input = input;
    this.spawner = spawner;
    this.inventory = inventory;
    this.eventBus = eventBus;
    this._forward = new THREE.Vector3();
    this._toItem = new THREE.Vector3();
    this.current = null;
    this.enabled = true;
    // Generic interactables (doors, hidden exit). Each implements
    // { position, range, prompt, interact() } but has no itemId.
    this.extras = [];
  }

  update() {
    if (!this.enabled) {
      if (this.current) {
        this.current = null;
        this.eventBus.emit(Events.INTERACT_PROMPT, null);
      }
      return;
    }

    const cam = this.player.camera;
    cam.getWorldDirection(this._forward);
    const camPos = cam.position;

    let best = null;
    let bestScore = -Infinity;
    const consider = (entity) => {
      this._toItem.copy(entity.position).sub(camPos);
      const dist = this._toItem.length();
      if (dist > entity.range) return;
      this._toItem.normalize();
      const facing = this._toItem.dot(this._forward);
      if (facing < 0.5) return; // must be roughly in front
      const score = facing + (entity.range - dist) * 0.2;
      if (score > bestScore) {
        bestScore = score;
        best = entity;
      }
    };
    for (const entity of this.spawner.entities) consider(entity);
    for (const entity of this.extras) consider(entity);

    if (best !== this.current) {
      this.current = best;
      this.eventBus.emit(
        Events.INTERACT_PROMPT,
        best ? { text: `[E] ${best.prompt}` } : null,
      );
    }

    if (best && this.input.wasPressed('KeyE')) {
      if (best.itemId) this._pickup(best);
      else best.interact(); // doors, hidden exit, etc.
    }
  }

  _pickup(entity) {
    if (!this.inventory.hasSpaceFor(entity.itemId)) {
      this.eventBus.emit(Events.NOTIFY, 'Inventory full');
      return;
    }
    const stack = entity.interact();
    const leftover = this.inventory.add(stack.id, stack.quantity);
    if (leftover === 0) {
      this.eventBus.emit(Events.ITEM_PICKUP, { id: stack.id });
      this.eventBus.emit(Events.NOTIFY, `Picked up ${entity.def.name}`);
      this.spawner.removeEntity(entity);
      this.current = null;
      this.eventBus.emit(Events.INTERACT_PROMPT, null);
    }
  }
}
