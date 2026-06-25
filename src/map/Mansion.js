import * as THREE from 'three';
import { WORLD } from '../utils/constants.js';
import {
  ROOMS,
  roomCenter,
  GRID_LINES,
  DOORS_X,
  DOORS_Z,
  FLOOR_MIN,
  FLOOR_MAX,
} from './rooms.js';
import {
  woodFloorTexture,
  plasterTexture,
  ceilingTexture,
} from '../utils/TextureFactory.js';
import Furniture from './Furniture.js';

// Builds the explorable mansion geometry (floor, ceiling, walls with doorways,
// and a little furniture) and registers wall colliders with the collision
// system. Everything is merged-friendly: shared materials and box geometries
// keep the draw-call count and memory footprint low for weak GPUs.
export default class Mansion {
  constructor(scene, collision) {
    this.scene = scene;
    this.collision = collision;
    this.group = new THREE.Group();
    this.group.name = 'mansion';
    this.rooms = ROOMS;

    this._wallMat = new THREE.MeshStandardMaterial({
      map: plasterTexture(2),
      roughness: 0.95,
      metalness: 0.0,
      color: 0x8a8a90,
    });
    this._floorMat = new THREE.MeshStandardMaterial({
      map: woodFloorTexture(10),
      roughness: 0.9,
      metalness: 0.0,
      color: 0x9c9c9c,
    });
    this._ceilMat = new THREE.MeshStandardMaterial({
      map: ceilingTexture(8),
      roughness: 1.0,
      metalness: 0.0,
      color: 0x6a6a72,
    });
    this._furnitureMat = new THREE.MeshStandardMaterial({
      color: 0x3a2c20,
      roughness: 0.8,
    });
  }

  build() {
    this._buildFloorAndCeiling();
    this._buildWalls();
    this._buildFurniture();
    this.scene.add(this.group);
    return this;
  }

  _buildFloorAndCeiling() {
    const span = FLOOR_MAX - FLOOR_MIN;
    const geo = new THREE.PlaneGeometry(span, span);

    const floor = new THREE.Mesh(geo, this._floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, 0);
    floor.receiveShadow = true;
    this.group.add(floor);

    const ceiling = new THREE.Mesh(geo, this._ceilMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, WORLD.WALL_HEIGHT, 0);
    ceiling.receiveShadow = true;
    this.group.add(ceiling);
  }

  _buildWalls() {
    const t = WORLD.WALL_THICKNESS;
    const h = WORLD.WALL_HEIGHT;
    const half = WORLD.DOOR_WIDTH / 2;

    // Vertical walls (constant X, running along Z).
    for (const x of GRID_LINES) {
      const doors = DOORS_X[String(x)] || [];
      const segments = this._splitLine(FLOOR_MIN, FLOOR_MAX, doors, half);
      for (const [a, b] of segments) {
        const len = b - a;
        this._addWall(x, (a + b) / 2, t, h, len, 'z');
      }
    }

    // Horizontal walls (constant Z, running along X).
    for (const z of GRID_LINES) {
      const doors = DOORS_Z[String(z)] || [];
      const segments = this._splitLine(FLOOR_MIN, FLOOR_MAX, doors, half);
      for (const [a, b] of segments) {
        const len = b - a;
        this._addWall((a + b) / 2, z, len, h, t, 'x');
      }
    }
  }

  // Split a line [start,end] into solid spans, carving out a gap of half-width
  // `half` around each door centre.
  _splitLine(start, end, doorCenters, half) {
    const gaps = doorCenters
      .map((c) => [c - half, c + half])
      .sort((p, q) => p[0] - q[0]);
    const segments = [];
    let cursor = start;
    for (const [g0, g1] of gaps) {
      if (g0 > cursor) segments.push([cursor, g0]);
      cursor = Math.max(cursor, g1);
    }
    if (cursor < end) segments.push([cursor, end]);
    return segments.filter(([a, b]) => b - a > 0.01);
  }

  // axis 'z' => wall runs along Z (sizeZ = length); axis 'x' => runs along X.
  _addWall(centerX, centerZ, sizeX, sizeY, sizeZ, axis) {
    let dimX, dimZ;
    if (axis === 'z') {
      dimX = sizeX; // thickness
      dimZ = sizeZ; // length
    } else {
      dimX = sizeX; // length
      dimZ = sizeZ; // thickness
    }
    const geo = new THREE.BoxGeometry(dimX, sizeY, dimZ);
    const mesh = new THREE.Mesh(geo, this._wallMat);
    mesh.position.set(centerX, sizeY / 2, centerZ);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.collision.addRect(centerX, centerZ, dimX, dimZ);
  }

  // Detailed, collidable furniture, decorations and emissive lamps placed per
  // room with the Furniture factory. Pieces are kept clear of the doorways on
  // the interior gridlines (±5.5) so doors can swing freely.
  _buildFurniture() {
    const f = new Furniture(this.group, this.collision);
    this.furniture = f;
    const H = Math.PI / 2;
    const byId = (id) => ROOMS.find((r) => r.id === id);
    const c = (id) => roomCenter(byId(id));
    let p;

    // ---- Dining room (0,-11): table, chairs, cabinet, art ----
    p = c('dining');
    f.rug(p.x, p.z, 4.5, 3);
    f.table(p.x, p.z, 0, 2.6, 1.3);
    f.plates(p.x, 0.96, p.z);
    f.vase(p.x + 0.8, p.z, 0.9);
    for (const dz of [-0.95, 0.95]) {
      f.chair(p.x - 1.0, p.z + dz, H);
      f.chair(p.x + 1.0, p.z + dz, -H);
    }
    f.cabinet(p.x - 2.5, p.z - 4.6, 0, 2.2, 1.2);
    f.painting(p.x, 2.4, p.z - 4.95, { x: 0, z: 1 });
    f.wallLamp(p.x - 3, 2.4, p.z - 4.9, { x: 0, z: 1 });
    f.wallLamp(p.x + 3, 2.4, p.z - 4.9, { x: 0, z: 1 });

    // ---- Kitchen (-11,-11): counters, fridge, cabinets ----
    p = c('kitchen');
    f.counter(p.x - 4.4, p.z, 0, 7);
    f.appliance(p.x - 4.2, p.z - 4.2);
    f.cabinet(p.x + 1.5, p.z - 4.6, 0, 2.4, 1.0);
    f.table(p.x + 2, p.z + 1.5, 0, 1.6, 1.0);
    f.chair(p.x + 2, p.z + 0.6, 0);
    f.wallLamp(p.x, 2.4, p.z - 4.9, { x: 0, z: 1 });

    // ---- Living room (-11,0): sofa, coffee table, shelves, dresser ----
    p = c('living');
    f.rug(p.x + 0.5, p.z, 4, 3);
    f.sofa(p.x, p.z + 3.0, Math.PI, 2.8);
    f.coffeeTable(p.x, p.z + 1.6);
    f.dresser(p.x + 1.5, p.z - 4.6);
    f.wardrobe(p.x - 1.8, p.z - 4.5);
    f.shelf(p.x + 4.5, p.z + 2, H);
    f.floorLamp(p.x + 4.4, p.z - 3.5);
    f.painting(p.x, 2.4, p.z - 4.95, { x: 0, z: 1 });
    f.wallLamp(p.x + 4.9, 2.4, p.z, { x: -1, z: 0 });

    // ---- Laundry (11,0): machines, dresser, bed nook ----
    p = c('laundry');
    f.appliance(p.x + 4.0, p.z - 1.2);
    f.appliance(p.x + 4.0, p.z + 0.4);
    f.dresser(p.x + 4.0, p.z + 3.5, 0);
    f.bed(p.x - 2.5, p.z, H);
    f.bedsideTable(p.x - 2.5, p.z - 1.4);
    f.wallLamp(p.x, 2.4, p.z - 4.9, { x: 0, z: 1 });

    // ---- Storage (11,-11): heavy shelving + crates (items spawn here) ----
    p = c('storage');
    f.shelf(p.x + 4.4, p.z, H);
    f.shelf(p.x - 4.4, p.z, H);
    f.shelf(p.x, p.z - 4.5, 0);
    f.cabinet(p.x + 2, p.z + 4.0, Math.PI, 2.0, 1.1);
    f.wallLamp(p.x, 2.4, p.z - 4.9, { x: 0, z: 1 });

    // ---- Foyer / entrance hall (0,11): console, chairs, wardrobe, art ----
    p = c('foyer');
    f.rug(p.x, p.z, 4, 3);
    f.cabinet(p.x, p.z + 4.6, Math.PI, 2.4, 1.0);
    f.vase(p.x - 1.6, p.z + 4.4, 1.2);
    f.wardrobe(p.x + 4.4, p.z + 3.5, H);
    f.chair(p.x - 4.2, p.z + 2, -H);
    f.painting(p.x, 2.4, p.z + 4.95, { x: 0, z: -1 });
    f.wallLamp(p.x - 3, 2.4, p.z + 4.9, { x: 0, z: -1 });
    f.wallLamp(p.x + 3, 2.4, p.z + 4.9, { x: 0, z: -1 });

    // ---- Atrium (0,0): centrepiece, plants, floor lamps ----
    p = c('atrium');
    f.rug(p.x, p.z, 5, 5);
    f.plant(p.x - 4.2, p.z - 4.2);
    f.plant(p.x + 4.2, p.z - 4.2);
    f.plant(p.x - 4.2, p.z + 4.2);
    f.plant(p.x + 4.2, p.z + 4.2);
    f.floorLamp(p.x - 3.5, p.z);
    f.floorLamp(p.x + 3.5, p.z);
    // Old stone centrepiece.
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 0.9, 1.2, 12), this._furnitureMat,
    );
    pillar.position.set(p.x, 0.6, p.z);
    pillar.castShadow = true;
    this.group.add(pillar);
    this.collision.addRect(p.x, p.z, 1.8, 1.8);

    // ---- Bathrooms (kept dark; small cabinets only) ----
    for (const id of ['bathWest', 'bathEast']) {
      p = c(id);
      f.cabinet(p.x, p.z - 4.6, 0, 1.6, 0.9);
      f.dresser(p.x + 4.4, p.z, H);
    }

    this.furnitureMat = this._furnitureMat;
  }

  // Tick decorative lamp flicker (cheap emissive-only animation).
  update(dt) {
    if (this.furniture) this.furniture.update(dt);
  }

  // Pick a random walkable point inside a room (avoiding furniture/walls).
  randomPointInRoom(room, radius = 0.4) {
    const center = roomCenter(room);
    const halfArea = WORLD.ROOM_HALF - 0.8;
    for (let i = 0; i < 30; i++) {
      const x = center.x + (Math.random() * 2 - 1) * halfArea;
      const z = center.z + (Math.random() * 2 - 1) * halfArea;
      if (!this.collision.isBlocked(x, z, radius)) return { x, z };
    }
    return { x: center.x, z: center.z };
  }

  getRoomById(id) {
    return this.rooms.find((r) => r.id === id);
  }
}
