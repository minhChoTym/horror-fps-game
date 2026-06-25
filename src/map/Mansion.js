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

  // A handful of furniture boxes to break up the rooms. They double as
  // colliders so the player can't walk through them.
  _buildFurniture() {
    const place = (x, z, sx, sy, sz) => {
      const geo = new THREE.BoxGeometry(sx, sy, sz);
      const mesh = new THREE.Mesh(geo, this._furnitureMat);
      mesh.position.set(x, sy / 2, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      this.collision.addRect(x, z, sx, sz);
    };

    const byId = (id) => ROOMS.find((r) => r.id === id);
    const c = (id) => roomCenter(byId(id));

    // Dining table.
    let p = c('dining');
    place(p.x, p.z, 3.4, 0.9, 1.4);
    // Kitchen counters (along a wall).
    p = c('kitchen');
    place(p.x - 3.2, p.z, 1.2, 1.0, 6.5);
    // Living room sofa + coffee table.
    p = c('living');
    place(p.x, p.z + 3.0, 3.2, 0.8, 1.0);
    place(p.x, p.z, 1.6, 0.4, 0.9);
    // Storage shelves.
    p = c('storage');
    place(p.x + 3.0, p.z, 1.0, 2.4, 6.0);
    place(p.x - 3.0, p.z, 1.0, 2.4, 6.0);
    // Laundry machines.
    p = c('laundry');
    place(p.x - 3.0, p.z - 3.0, 1.4, 1.2, 1.4);
    place(p.x - 3.0, p.z - 1.0, 1.4, 1.2, 1.4);
    // Atrium centrepiece (old fountain/pillar).
    p = c('atrium');
    place(p.x, p.z, 1.4, 1.2, 1.4);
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
