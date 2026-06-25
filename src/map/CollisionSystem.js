import * as THREE from 'three';
import { clamp } from '../utils/math.js';

// Axis-aligned collision in the XZ plane. Walls are stored as 2D rectangles
// (we ignore Y because the mansion is single-storey and walls are full height).
// The player is treated as a circle and pushed out of any rectangle it overlaps.
// This is cheap (no physics engine) and perfectly adequate for a room-based
// level, keeping CPU cost low for entry-level hardware.
export default class CollisionSystem {
  constructor() {
    // Each collider: { minX, maxX, minZ, maxZ }
    this.colliders = [];
  }

  clear() {
    this.colliders = [];
  }

  addBox3(box3) {
    this.colliders.push({
      minX: box3.min.x,
      maxX: box3.max.x,
      minZ: box3.min.z,
      maxZ: box3.max.z,
    });
  }

  // Convenience: add a collider from a centre + size (XZ only). Returns the
  // collider object so callers (e.g. doors) can toggle it on and off.
  addRect(centerX, centerZ, sizeX, sizeZ) {
    const c = {
      minX: centerX - sizeX / 2,
      maxX: centerX + sizeX / 2,
      minZ: centerZ - sizeZ / 2,
      maxZ: centerZ + sizeZ / 2,
    };
    this.colliders.push(c);
    return c;
  }

  // Add/remove a previously created collider (used by openable doors).
  removeCollider(c) {
    const i = this.colliders.indexOf(c);
    if (i !== -1) this.colliders.splice(i, 1);
  }

  addCollider(c) {
    if (c && this.colliders.indexOf(c) === -1) this.colliders.push(c);
  }

  // Push a circle (centre `pos`, given radius) out of every overlapping
  // rectangle. Runs a couple of passes so corners resolve cleanly. Mutates
  // `pos` (a THREE.Vector3 — only x and z are touched).
  resolveCircle(pos, radius) {
    for (let pass = 0; pass < 2; pass++) {
      let moved = false;
      for (const c of this.colliders) {
        // Closest point on the rectangle to the circle centre.
        const cx = clamp(pos.x, c.minX, c.maxX);
        const cz = clamp(pos.z, c.minZ, c.maxZ);
        const dx = pos.x - cx;
        const dz = pos.z - cz;
        const distSq = dx * dx + dz * dz;

        if (distSq < radius * radius) {
          if (distSq > 1e-8) {
            // Circle centre is outside the rectangle but overlapping a face/corner.
            const dist = Math.sqrt(distSq);
            const push = radius - dist;
            pos.x += (dx / dist) * push;
            pos.z += (dz / dist) * push;
          } else {
            // Centre is inside the rectangle: push out along the shallowest axis.
            const toLeft = pos.x - c.minX;
            const toRight = c.maxX - pos.x;
            const toBack = pos.z - c.minZ;
            const toFront = c.maxZ - pos.z;
            const minPen = Math.min(toLeft, toRight, toBack, toFront);
            if (minPen === toLeft) pos.x = c.minX - radius;
            else if (minPen === toRight) pos.x = c.maxX + radius;
            else if (minPen === toBack) pos.z = c.minZ - radius;
            else pos.z = c.maxZ + radius;
          }
          moved = true;
        }
      }
      if (!moved) break;
    }
  }

  // Returns true if a point (with small radius) is blocked — used for spawn
  // validity checks.
  isBlocked(x, z, radius = 0.3) {
    for (const c of this.colliders) {
      const cx = clamp(x, c.minX, c.maxX);
      const cz = clamp(z, c.minZ, c.maxZ);
      const dx = x - cx;
      const dz = z - cz;
      if (dx * dx + dz * dz < radius * radius) return true;
    }
    return false;
  }

  // Raycast (XZ) against colliders, returns distance to first hit or `max`.
  // Used by the enemy line-of-sight check. Simple DDA-free segment test.
  segmentClear(ax, az, bx, bz) {
    const steps = 24;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const x = ax + (bx - ax) * t;
      const z = az + (bz - az) * t;
      if (this.isBlocked(x, z, 0.05)) return false;
    }
    return true;
  }

  // Expose a Box3 helper for callers that build geometry.
  static box3FromMesh(mesh) {
    return new THREE.Box3().setFromObject(mesh);
  }
}
