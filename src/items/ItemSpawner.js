import ItemEntity from './ItemEntity.js';
import { pick, randInt } from '../utils/math.js';

// Manages all world items. On a new game it randomly populates spawn points
// inside the bathrooms and the storage room (per the design), guaranteeing at
// least one key exists. It also creates entities for dropped items and can
// serialise/restore the full set for saves.
const WEIGHTED_POOL = [
  'battery', 'battery', 'battery', 'battery',
  'vitamins', 'vitamins', 'vitamins',
  'medkit', 'medkit',
  'key',
];

export default class ItemSpawner {
  constructor(scene, mansion, eventBus) {
    this.scene = scene;
    this.mansion = mansion;
    this.eventBus = eventBus;
    this.entities = [];
  }

  // Rooms designated as item spawn zones.
  get spawnRooms() {
    return this.mansion.rooms.filter(
      (r) => r.type === 'bathroom' || r.type === 'storage',
    );
  }

  spawnInitial() {
    this.clear();
    let keyPlaced = false;
    for (const room of this.spawnRooms) {
      const count = randInt(2, 3);
      for (let i = 0; i < count; i++) {
        let id = pick(WEIGHTED_POOL);
        if (id === 'key') keyPlaced = true;
        const p = this.mansion.randomPointInRoom(room);
        this.spawnItem(id, p.x, p.z);
      }
    }
    // Guarantee a key exists for progression.
    if (!keyPlaced) {
      const room = pick(this.spawnRooms);
      const p = this.mansion.randomPointInRoom(room);
      this.spawnItem('key', p.x, p.z);
    }
    return this;
  }

  spawnItem(itemId, x, z) {
    const entity = new ItemEntity(itemId, x, z, this.scene);
    this.entities.push(entity);
    return entity;
  }

  removeEntity(entity) {
    const idx = this.entities.indexOf(entity);
    if (idx !== -1) this.entities.splice(idx, 1);
    entity.dispose();
  }

  update(dt, elapsed) {
    for (const e of this.entities) e.update(dt, elapsed);
  }

  clear() {
    for (const e of this.entities) e.dispose();
    this.entities = [];
  }

  getState() {
    return this.entities.map((e) => ({
      itemId: e.itemId,
      x: e.mesh.position.x,
      z: e.mesh.position.z,
    }));
  }

  restore(list) {
    this.clear();
    if (!Array.isArray(list)) return;
    for (const s of list) this.spawnItem(s.itemId, s.x, s.z);
  }
}
