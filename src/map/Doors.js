import * as THREE from 'three';
import { WORLD } from '../utils/constants.js';
import { Events } from '../events/EventBus.js';
import { DOORS_X, DOORS_Z } from './rooms.js';

const DOOR_W = WORLD.DOOR_WIDTH;
const DOOR_H = 2.8;
const DOOR_T = 0.12;

// A single hinged door filling a doorway gap. Opens/closes with a swing
// animation, toggles a collider so it blocks the player only while closed, and
// implements the interactable contract { position, range, prompt, interact() }.
// `axis` is the wall's normal: 'x' for a constant-X wall (panel spans Z), 'z'
// for a constant-Z wall (panel spans X).
class Door {
  constructor({ parent, collision, eventBus, x, z, axis }) {
    this.collision = collision;
    this.eventBus = eventBus;
    this.x = x;
    this.z = z;
    this.axis = axis;
    this.range = 2.6;
    this.kind = 'door';
    this.open = false;
    this.angle = 0;
    this.targetAngle = 0;
    this._dir = Math.random() < 0.5 ? 1 : -1; // swing direction

    const mat = new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 0.8 });
    const handleMat = new THREE.MeshStandardMaterial({
      color: 0xb9a44a, roughness: 0.4, metalness: 0.7,
    });

    this.pivot = new THREE.Group();
    if (axis === 'x') {
      this.pivot.position.set(x, 0, z - DOOR_W / 2);
    } else {
      this.pivot.position.set(x - DOOR_W / 2, 0, z);
    }
    parent.add(this.pivot);

    const panel = new THREE.Mesh(
      axis === 'x'
        ? new THREE.BoxGeometry(DOOR_T, DOOR_H, DOOR_W)
        : new THREE.BoxGeometry(DOOR_W, DOOR_H, DOOR_T),
      mat,
    );
    panel.castShadow = true;
    panel.receiveShadow = true;
    // Offset so the panel spans from the hinge to the far edge.
    if (axis === 'x') panel.position.set(0, DOOR_H / 2, DOOR_W / 2);
    else panel.position.set(DOOR_W / 2, DOOR_H / 2, 0);
    this.pivot.add(panel);

    // Handle near the far edge.
    const handle = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), handleMat);
    if (axis === 'x') handle.position.set(DOOR_T, DOOR_H / 2, DOOR_W - 0.2);
    else handle.position.set(DOOR_W - 0.2, DOOR_H / 2, DOOR_T);
    this.pivot.add(handle);

    // Lintel above the doorway so the gap looks finished (no collision).
    const lintel = new THREE.Mesh(
      axis === 'x'
        ? new THREE.BoxGeometry(WORLD.WALL_THICKNESS, WORLD.WALL_HEIGHT - DOOR_H, DOOR_W)
        : new THREE.BoxGeometry(DOOR_W, WORLD.WALL_HEIGHT - DOOR_H, WORLD.WALL_THICKNESS),
      new THREE.MeshStandardMaterial({ color: 0x8a8a90, roughness: 0.95 }),
    );
    lintel.position.set(x, (WORLD.WALL_HEIGHT + DOOR_H) / 2, z);
    lintel.castShadow = true;
    parent.add(lintel);

    // Closed collider blocking the doorway.
    this._collider = axis === 'x'
      ? collision.addRect(x, z, 0.6, DOOR_W)
      : collision.addRect(x, z, DOOR_W, 0.6);
  }

  get position() {
    return new THREE.Vector3(this.x, 1.2, this.z);
  }

  get prompt() {
    return this.open ? 'Close door' : 'Open door';
  }

  interact() {
    this.open = !this.open;
    this.targetAngle = this.open ? this._dir * (Math.PI * 0.62) : 0;
    if (this.open) this.collision.removeCollider(this._collider);
    else this.collision.addCollider(this._collider);
    this.eventBus.emit(Events.DOOR_TOGGLE, { opening: this.open });
    if (this.open) {
      this.eventBus.emit(Events.DOOR_OPENED, { x: this.x, z: this.z, axis: this.axis });
    }
  }

  update(dt) {
    if (this.angle !== this.targetAngle) {
      const d = this.targetAngle - this.angle;
      const step = Math.sign(d) * Math.min(Math.abs(d), dt * 4.5);
      this.angle += step;
      this.pivot.rotation.y = this.angle;
    }
  }
}

// Owns every door plus the hidden escape (a secret passage concealed behind a
// bookshelf in the living room). The escape only opens when the player presents
// the rusty key — the actual check/win is delegated to `onEscapeAttempt`, set by
// the game, so this stays decoupled from the inventory.
export default class Doors {
  constructor(scene, collision, eventBus) {
    this.scene = scene;
    this.collision = collision;
    this.eventBus = eventBus;
    this.group = new THREE.Group();
    this.group.name = 'doors';
    scene.add(this.group);
    this.doors = [];
    this.onEscapeAttempt = null; // () => boolean (true = escaped)

    this._buildDoors();
    this._buildHiddenExit();
    this.interactables = [...this.doors, this.exit];
  }

  _buildDoors() {
    for (const [xStr, centers] of Object.entries(DOORS_X)) {
      const x = Number(xStr);
      for (const z of centers) {
        this.doors.push(new Door({
          parent: this.group, collision: this.collision, eventBus: this.eventBus,
          x, z, axis: 'x',
        }));
      }
    }
    for (const [zStr, centers] of Object.entries(DOORS_Z)) {
      const z = Number(zStr);
      for (const x of centers) {
        this.doors.push(new Door({
          parent: this.group, collision: this.collision, eventBus: this.eventBus,
          x, z, axis: 'z',
        }));
      }
    }
  }

  // A bookshelf flush against the living room's west outer wall. Looks like
  // ordinary furniture; sliding it aside reveals the way out.
  _buildHiddenExit() {
    const x = -15.6;
    const z = 0;
    const shelf = new THREE.Group();
    shelf.position.set(x, 0, z);
    this.group.add(shelf);

    const wood = new THREE.MeshStandardMaterial({ color: 0x241a10, roughness: 0.9 });
    const w = 0.4; // depth into room (X)
    const span = 2.0; // along Z
    const h = 2.6;
    const box = (px, py, pz, sx, sy, sz) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), wood);
      m.position.set(px, py, pz);
      m.castShadow = true;
      shelf.add(m);
    };
    box(0, h / 2, span / 2, w, h, 0.08);
    box(0, h / 2, -span / 2, w, h, 0.08);
    box(0, h - 0.04, 0, w, 0.08, span);
    box(0, 0.04, 0, w, 0.08, span);
    box(-w / 2 + 0.04, h / 2, 0, 0.08, h, span); // back
    for (let i = 1; i < 5; i++) {
      box(0, (h / 5) * i, 0, w, 0.05, span);
      // a few book-ish blocks
      for (let b = 0; b < 5; b++) {
        const bh = 0.22 + Math.random() * 0.08;
        const m = new THREE.Mesh(
          new THREE.BoxGeometry(w - 0.1, bh, 0.07),
          new THREE.MeshStandardMaterial({
            color: new THREE.Color().setHSL(0.07, 0.4, 0.2 + Math.random() * 0.1),
            roughness: 0.95,
          }),
        );
        m.position.set(0, (h / 5) * i + bh / 2 + 0.02, -span / 2 + 0.25 + b * 0.36);
        shelf.add(m);
      }
    }
    this._shelfGroup = shelf;
    this._shelfCollider = this.collision.addRect(x, z, w, span);

    // The secret door in the outer wall behind the shelf (revealed on escape).
    const secret = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, DOOR_H, DOOR_W),
      new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 1 }),
    );
    secret.position.set(-16.5, DOOR_H / 2, 0);
    this.group.add(secret);
    this._secretDoor = secret;

    this.exit = {
      kind: 'exit',
      range: 2.8,
      position: new THREE.Vector3(x + 0.6, 1.3, z),
      opened: false,
      get prompt() {
        return this.opened ? 'Escape into the night' : 'Search the bookshelf';
      },
      interact: () => this._tryEscape(),
    };
    this._escapeAnim = 0;
  }

  _tryEscape() {
    if (this.exit.opened) {
      this.eventBus.emit(Events.GAME_WON);
      return;
    }
    const escaped = this.onEscapeAttempt ? this.onEscapeAttempt() : false;
    if (escaped) {
      this.exit.opened = true;
      this._escapeAnim = 1;
      this.collision.removeCollider(this._shelfCollider);
      this.eventBus.emit(Events.DOOR_TOGGLE, { opening: true });
      this.eventBus.emit(Events.NOTIFY, 'The bookshelf grinds aside — a way out!');
    }
  }

  update(dt) {
    for (const d of this.doors) d.update(dt);
    // Slide the bookshelf aside and swing the secret door open after escaping.
    if (this._escapeAnim > 0 && this._shelfGroup.position.z < 1.9) {
      this._shelfGroup.position.z += dt * 1.2;
      this._secretDoor.rotation.y = Math.min(Math.PI * 0.5,
        this._secretDoor.rotation.y + dt * 1.2);
    }
  }

  // Reset all doors/exit to the initial (closed/hidden) state for a new game.
  reset() {
    for (const d of this.doors) {
      d.open = false;
      d.angle = 0;
      d.targetAngle = 0;
      d.pivot.rotation.y = 0;
      this.collision.addCollider(d._collider);
    }
    this.exit.opened = false;
    this._escapeAnim = 0;
    this._shelfGroup.position.z = 0;
    this._secretDoor.rotation.y = 0;
    this.collision.addCollider(this._shelfCollider);
  }
}
