import * as THREE from 'three';
import { Events } from '../events/EventBus.js';
import { pick } from '../utils/math.js';

// A slow, shadowy stalker rendered as a gaunt, pale crawling creature. It
// wanders between rooms; when it senses the player nearby it drops into a fast
// crawl and pursues, damaging them on contact. While wandering it rises into a
// hunched standing gait. Movement uses the same cheap circle-vs-wall collision
// as the player, so it never clips through geometry. Deliberately simple AI to
// keep CPU cost negligible.
const STATE = { WANDER: 'wander', CHASE: 'chase' };

export default class Enemy {
  constructor({ scene, mansion, collision, eventBus }) {
    this.scene = scene;
    this.mansion = mansion;
    this.collision = collision;
    this.eventBus = eventBus;

    this.radius = 0.4;
    this.speedWander = 1.0;
    this.speedChase = 3.4; // fast crawl when hunting
    this.senseRange = 9;
    this.attackRange = 1.4;
    this.attackCooldown = 0;

    this.position = new THREE.Vector3();
    this.target = new THREE.Vector3();
    this.state = STATE.WANDER;

    this._t = 0;
    this._menace = 0; // 0 calm .. 1 lunging at the player
    this._stand = 1; // 0 crawling .. 1 standing upright
    this._scareTimer = 0; // >0 while performing a door jump-scare
    this._buildModel();
    scene.add(this.mesh);
  }

  // Builds the creature out of primitives: a gaunt, hunched body with long
  // forward-reaching clawed arms, a lowered head with a gaping toothed maw and
  // glowing eyes, plus stringy tendrils. Forward is +Z so it leads with the head
  // when it turns to face its direction of travel. Limbs keep two target poses
  // (crawl/stand) that the animation blends between.
  _buildModel() {
    const group = new THREE.Group();
    // Inner pivot so the whole torso can rear up for the standing pose without
    // affecting the world facing rotation on the outer group.
    const body = new THREE.Group();
    group.add(body);
    this._body = body;

    const skin = new THREE.MeshStandardMaterial({
      color: 0x9aa0a3, roughness: 0.9, metalness: 0.0,
      emissive: 0x0a0c0e, emissiveIntensity: 0.3,
    });
    const dark = new THREE.MeshStandardMaterial({ color: 0x070608, roughness: 1.0 });
    const tooth = new THREE.MeshStandardMaterial({
      color: 0xd8d2c2, roughness: 0.6, emissive: 0x111111, emissiveIntensity: 0.2,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff, emissive: 0xcfe6ff, emissiveIntensity: 4.0, roughness: 0.3,
    });
    this._mats = [skin, dark, tooth, eyeMat];
    this._eyeMat = eyeMat;

    // A tapered limb segment whose pivot is at its top (y=0), extending down -Y.
    const segment = (len, rTop, rBot, mat = skin) => {
      const g = new THREE.CylinderGeometry(rTop, rBot, len, 6);
      g.translate(0, -len / 2, 0);
      const m = new THREE.Mesh(g, mat);
      m.castShadow = true;
      return m;
    };

    // ---- Torso: arched spine from raised hips down to lowered shoulders ----
    const spine = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), skin);
    spine.geometry.scale(0.8, 0.7, 1.5);
    spine.position.set(0, -0.32, -0.05);
    spine.castShadow = true;
    body.add(spine);

    const hips = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), skin);
    hips.geometry.scale(0.95, 0.85, 1.0);
    hips.position.set(0, -0.34, -0.55);
    hips.castShadow = true;
    body.add(hips);

    const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), skin);
    shoulders.geometry.scale(1.5, 0.7, 0.7);
    shoulders.position.set(0, -0.34, 0.32);
    shoulders.castShadow = true;
    body.add(shoulders);

    for (let i = 0; i < 5; i++) {
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), skin);
      knob.position.set(0, -0.16 - i * 0.01, 0.18 - i * 0.18);
      body.add(knob);
    }

    // ---- Head: elongated skull with maw, eyes and tendrils ----
    const head = new THREE.Group();
    head.position.set(0, -0.42, 0.62);
    body.add(head);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), skin);
    skull.geometry.scale(0.85, 0.9, 1.2);
    skull.castShadow = true;
    head.add(skull);

    const maw = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), dark);
    maw.geometry.scale(0.85, 0.7, 0.8);
    maw.position.set(0, -0.05, 0.18);
    head.add(maw);
    this._jaw = maw;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const t = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.07, 4), tooth);
      t.position.set(Math.cos(a) * 0.1, -0.05 + Math.sin(a) * 0.07, 0.24);
      t.rotation.x = Math.PI / 2;
      head.add(t);
    }

    this._eyes = [];
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), eyeMat);
      eye.position.set(sx * 0.09, 0.07, 0.16);
      head.add(eye);
      this._eyes.push(eye);
    }

    for (let i = 0; i < 7; i++) {
      const len = 0.3 + Math.random() * 0.25;
      const strand = segment(len, 0.012, 0.004, dark);
      strand.position.set((Math.random() - 0.5) * 0.22, 0.12, -0.05 - Math.random() * 0.1);
      strand.rotation.x = -0.3 + Math.random() * 0.3;
      strand.rotation.z = (Math.random() - 0.5) * 0.4;
      head.add(strand);
    }
    this._head = head;

    // ---- A limb: shoulder/hip -> elbow/knee -> hand/foot with claws ----
    // `crawl`/`stand` hold the target joint angles for each pose.
    const buildLimb = (side, o) => {
      const root = new THREE.Group();
      root.position.set(o.pos.x * side, o.pos.y, o.pos.z);
      root.add(segment(o.upperLen, o.r0, o.r1));

      const joint = new THREE.Group();
      joint.position.y = -o.upperLen;
      root.add(joint);
      joint.add(segment(o.lowerLen, o.r1, o.r2));

      const end = new THREE.Group();
      end.position.y = -o.lowerLen;
      joint.add(end);

      const pad = new THREE.Mesh(new THREE.SphereGeometry(o.r2 * 1.6, 6, 5), skin);
      pad.geometry.scale(1.1, 0.5, 1.4);
      pad.position.z = o.r2;
      end.add(pad);
      for (let c = -1; c <= 1; c++) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.16, 4), skin);
        claw.position.set(c * 0.05, 0, o.r2 + 0.12);
        claw.rotation.x = Math.PI / 2.1;
        end.add(claw);
      }
      body.add(root);
      return { root, joint, side, crawl: o.crawl, stand: o.stand };
    };

    this._armL = buildLimb(-1, {
      pos: new THREE.Vector3(0.24, -0.32, 0.36), upperLen: 0.62, lowerLen: 0.62,
      r0: 0.085, r1: 0.06, r2: 0.045,
      crawl: { rootX: -1.35, rootZ: 0.12, jointX: 1.25 },
      stand: { rootX: -0.25, rootZ: 0.16, jointX: 0.55 },
    });
    this._armR = buildLimb(1, {
      pos: new THREE.Vector3(0.24, -0.32, 0.36), upperLen: 0.62, lowerLen: 0.62,
      r0: 0.085, r1: 0.06, r2: 0.045,
      crawl: { rootX: -1.35, rootZ: 0.12, jointX: 1.25 },
      stand: { rootX: -0.25, rootZ: 0.16, jointX: 0.55 },
    });
    this._legL = buildLimb(-1, {
      pos: new THREE.Vector3(0.22, -0.38, -0.5), upperLen: 0.5, lowerLen: 0.52,
      r0: 0.11, r1: 0.075, r2: 0.05,
      crawl: { rootX: 1.5, rootZ: 0.3, jointX: -2.1 },
      stand: { rootX: 2.7, rootZ: 0.14, jointX: -1.5 },
    });
    this._legR = buildLimb(1, {
      pos: new THREE.Vector3(0.22, -0.38, -0.5), upperLen: 0.5, lowerLen: 0.52,
      r0: 0.11, r1: 0.075, r2: 0.05,
      crawl: { rootX: 1.5, rootZ: 0.3, jointX: -2.1 },
      stand: { rootX: 2.7, rootZ: 0.14, jointX: -1.5 },
    });
    this._limbs = [this._armL, this._armR, this._legL, this._legR];

    this.mesh = group;
  }

  spawnAwayFrom(playerPos) {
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

  // Slam the creature in front of an opened door, facing the player, in a
  // lunging crawl. After a beat it retreats (see update()).
  jumpScareAt(x, z, playerPos) {
    this.position.set(x, 0.9, z);
    this.state = STATE.CHASE;
    this._menace = 1;
    this._stand = 0;
    this._scareTimer = 1.6;
    this.mesh.position.copy(this.position);
    this.mesh.rotation.y = Math.atan2(playerPos.x - x, playerPos.z - z);
  }

  update(dt, playerPos) {
    if (this._scareTimer > 0) {
      this._scareTimer -= dt;
      if (this._scareTimer <= 0) {
        // The scare is over: melt back into the dark elsewhere.
        this.spawnAwayFrom(playerPos);
        this.state = STATE.WANDER;
        this._menace = 0;
      }
    }

    const distToPlayer = Math.hypot(
      playerPos.x - this.position.x,
      playerPos.z - this.position.z,
    );

    const canSee = this.collision.segmentClear(
      this.position.x, this.position.z, playerPos.x, playerPos.z,
    );
    if (distToPlayer < this.senseRange && canSee) {
      this.state = STATE.CHASE;
    } else if (this.state === STATE.CHASE && distToPlayer > this.senseRange * 1.6
      && this._scareTimer <= 0) {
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

    this.mesh.position.copy(this.position);
    this.mesh.rotation.y = Math.atan2(dx, dz);

    // Chasing => crawl fast and low (menace up, stand down). Wandering => rise.
    const chasing = this.state === STATE.CHASE;
    this._menace += ((chasing ? 1 : 0) - this._menace) * Math.min(1, dt * 3);
    this._stand += ((chasing ? 0 : 1) - this._stand) * Math.min(1, dt * 2.5);
    this._animate(dt, speed);

    this.attackCooldown -= dt;
    if (distToPlayer < this.attackRange && this.attackCooldown <= 0) {
      this.eventBus.emit(Events.SCARE);
      this._dealDamage();
      this.attackCooldown = 1.2;
    }
  }

  // Blend limbs between crawl and stand poses and overlay a walking gait.
  _animate(dt, moveSpeed) {
    this._t += dt * (1.5 + moveSpeed * 1.6);
    const s = Math.sin(this._t);
    const st = this._stand;
    const lerp = (a, b) => a + (b - a) * st;
    const swing = (0.3 - st * 0.12) * s; // smaller stride when upright

    for (const limb of this._limbs) {
      const isArm = limb === this._armL || limb === this._armR;
      // Diagonal gait: left arm pairs with right leg.
      const phase = (limb === this._armL || limb === this._legR) ? 1 : -1;
      limb.root.rotation.x = lerp(limb.crawl.rootX, limb.stand.rootX)
        + (isArm ? swing : -swing) * phase;
      limb.root.rotation.z = lerp(limb.crawl.rootZ, limb.stand.rootZ) * limb.side;
      limb.joint.rotation.x = lerp(limb.crawl.jointX, limb.stand.jointX);
    }

    // Rear the torso up and lift it off the floor as it stands.
    this._body.rotation.x = lerp(0, -0.95);
    this._body.position.y = lerp(0, 0.34);

    // Head: lowered & gaping when crawling/menacing, raised when standing.
    this._head.rotation.x = lerp(0.35 - this._menace * 0.5, -0.1) + Math.cos(this._t) * 0.06;
    this._jaw.scale.y = 1 + this._menace * 0.8 + Math.max(0, s) * 0.15;
    this._eyeMat.emissiveIntensity = 3.5 + this._menace * 5;

    // Low body bob.
    this.mesh.position.y = this.position.y - 0.18 + s * 0.03;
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
    this.mesh.traverse((o) => {
      if (o.isMesh) o.geometry.dispose();
    });
    for (const m of this._mats) m.dispose();
  }
}
