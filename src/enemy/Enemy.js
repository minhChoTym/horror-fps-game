import * as THREE from 'three';
import { Events } from '../events/EventBus.js';
import { pick } from '../utils/math.js';

// A slow, shadowy stalker. It wanders between rooms; when it senses the player
// nearby it switches to pursuit and damages them on contact. Movement uses the
// same cheap circle-vs-wall collision as the player, so it never clips through
// geometry. Deliberately simple AI to keep CPU cost negligible.
const STATE = { WANDER: 'wander', CHASE: 'chase' };

export default class Enemy {
  constructor({ scene, mansion, collision, eventBus }) {
    this.scene = scene;
    this.mansion = mansion;
    this.collision = collision;
    this.eventBus = eventBus;

    this.radius = 0.4;
    this.speedWander = 1.1;
    this.speedChase = 2.4;
    this.senseRange = 9;
    this.attackRange = 1.4;
    this.attackCooldown = 0;

    this.position = new THREE.Vector3();
    this.target = new THREE.Vector3();
    this.state = STATE.WANDER;

    const geo = new THREE.CapsuleGeometry(0.35, 1.1, 4, 8);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x07080a,
      roughness: 1.0,
      emissive: 0x120006,
      emissiveIntensity: 0.4,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.castShadow = true;
    scene.add(this.mesh);
  }

  spawnAwayFrom(playerPos) {
    // Pick a room far from the player.
    let chosen = null;
    let bestDist = -1;
    for (const room of this.mansion.rooms) {
      const p = this.mansion.randomPointInRoom(room);
      const d = Math.hypot(p.x - playerPos.x, p.z - playerPos.z);
      if (d > bestDist) {
        bestDist = d;
        chosen = p;
      }
    }
    this.position.set(chosen.x, 0.9, chosen.z);
    this._pickWanderTarget();
  }

  _pickWanderTarget() {
    const room = pick(this.mansion.rooms);
    const p = this.mansion.randomPointInRoom(room);
    this.target.set(p.x, 0.9, p.z);
  }

  update(dt, playerPos) {
    const distToPlayer = Math.hypot(
      playerPos.x - this.position.x,
      playerPos.z - this.position.z,
    );

    // Sense the player (closer if line of sight is clear).
    const canSee = this.collision.segmentClear(
      this.position.x, this.position.z, playerPos.x, playerPos.z,
    );
    if (distToPlayer < this.senseRange && canSee) {
      this.state = STATE.CHASE;
    } else if (this.state === STATE.CHASE && distToPlayer > this.senseRange * 1.6) {
      this.state = STATE.WANDER;
      this._pickWanderTarget();
    }

    let goal;
    let speed;
    if (this.state === STATE.CHASE) {
      goal = playerPos;
      speed = this.speedChase;
    } else {
      goal = this.target;
      speed = this.speedWander;
      if (Math.hypot(goal.x - this.position.x, goal.z - this.position.z) < 0.6) {
        this._pickWanderTarget();
      }
    }

    const dx = goal.x - this.position.x;
    const dz = goal.z - this.position.z;
    const len = Math.hypot(dx, dz) || 1;
    this.position.x += (dx / len) * speed * dt;
    this.position.z += (dz / len) * speed * dt;
    this.collision.resolveCircle(this.position, this.radius);

    // Face direction of travel.
    this.mesh.position.copy(this.position);
    this.mesh.rotation.y = Math.atan2(dx, dz);

    // Attack on contact.
    this.attackCooldown -= dt;
    if (distToPlayer < this.attackRange && this.attackCooldown <= 0) {
      this.eventBus.emit(Events.SCARE);
      this._dealDamage();
      this.attackCooldown = 1.2;
    }
  }

  _dealDamage() {
    this.eventBus.emit('enemy:attack', 12);
  }

  getState() {
    return { x: this.position.x, z: this.position.z, state: this.state };
  }

  setState(s) {
    if (!s) return;
    this.position.set(s.x, 0.9, s.z);
    this.mesh.position.copy(this.position);
    this.state = s.state || STATE.WANDER;
    if (this.state === STATE.WANDER) this._pickWanderTarget();
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
