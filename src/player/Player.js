import * as THREE from 'three';
import { PLAYER } from '../utils/constants.js';
import { clamp, damp } from '../utils/math.js';
import Health from './Health.js';
import Stamina from './Stamina.js';
import Flashlight from './Flashlight.js';

// First-person player: pointer-lock mouse look, accelerated WASD movement with
// walking/running/jumping, gravity, capsule-vs-wall collision, plus the health,
// stamina and flashlight subsystems. Designed to be driven once per frame from
// the game loop via `update(dt)`.
export default class Player {
  constructor({ camera, input, collision, settings, eventBus }) {
    this.camera = camera;
    this.input = input;
    this.collision = collision;
    this.settings = settings;
    this.eventBus = eventBus;

    // Feet position; the camera sits PLAYER.HEIGHT above this.
    this.position = new THREE.Vector3(0, 0, 11); // start in the entrance hall
    this.velocity = new THREE.Vector3();
    this.verticalVelocity = 0;
    this.grounded = true;

    this.yaw = Math.PI; // face toward the atrium (-Z)
    this.pitch = 0;

    this._bob = 0;
    this._bobAmount = 0;
    this._shake = 0; // decaying screen-shake amount (jump scares)

    this.health = new Health(eventBus);
    this.stamina = new Stamina(eventBus);
    this.flashlight = new Flashlight(camera, settings, eventBus);

    this.controlsEnabled = true;
    this.sprinting = false;
  }

  spawn() {
    this._applyCameraTransform(0);
  }

  // Kick a decaying camera shake (0..1-ish). Used by jump scares.
  shake(amount) {
    this._shake = Math.min(1.2, this._shake + amount);
  }

  update(dt) {
    if (this.health.dead) {
      this.flashlight.update(dt);
      return;
    }
    if (this.controlsEnabled) {
      this._updateLook();
      this._updateMovement(dt);
    } else {
      // Bleed off velocity while controls are disabled (e.g. inventory open).
      this.velocity.multiplyScalar(0.0);
    }
    this.flashlight.update(dt);
    this._applyCameraTransform(dt);
  }

  _updateLook() {
    const sens = PLAYER.MOUSE_SENSITIVITY * this.settings.get('mouseSensitivity');
    const invert = this.settings.get('invertY') ? -1 : 1;
    this.yaw -= this.input.mouseDX * sens;
    this.pitch -= this.input.mouseDY * sens * invert;
    this.pitch = clamp(this.pitch, -Math.PI / 2 + 0.05, Math.PI / 2 - 0.05);
  }

  _updateMovement(dt) {
    const input = this.input;
    // Build a movement vector in local space (x = strafe, z = forward).
    let forward = 0;
    let strafe = 0;
    if (input.isDown('KeyW') || input.isDown('ArrowUp')) forward += 1;
    if (input.isDown('KeyS') || input.isDown('ArrowDown')) forward -= 1;
    if (input.isDown('KeyD') || input.isDown('ArrowRight')) strafe += 1;
    if (input.isDown('KeyA') || input.isDown('ArrowLeft')) strafe -= 1;

    const isMoving = forward !== 0 || strafe !== 0;
    const wantsSprint = input.isDown('ShiftLeft') || input.isDown('ShiftRight');
    this.sprinting = this.stamina.update(dt, wantsSprint, isMoving);

    let speed = this.sprinting ? PLAYER.RUN_SPEED : PLAYER.WALK_SPEED;

    // Direction in world space from yaw.
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    // Forward vector (yaw=0 looks toward -Z by convention here).
    const dirX = -sin * forward + cos * strafe;
    const dirZ = -cos * forward - sin * strafe;
    let len = Math.hypot(dirX, dirZ);
    let targetVX = 0;
    let targetVZ = 0;
    if (len > 0) {
      targetVX = (dirX / len) * speed;
      targetVZ = (dirZ / len) * speed;
    }

    // Accelerate toward target velocity, damp toward zero when idle.
    const rate = isMoving ? PLAYER.ACCEL : PLAYER.DAMPING;
    this.velocity.x = damp(this.velocity.x, targetVX, rate, dt);
    this.velocity.z = damp(this.velocity.z, targetVZ, rate, dt);

    // Jump + gravity.
    if (this.grounded && (input.wasPressed('Space'))) {
      this.verticalVelocity = PLAYER.JUMP_SPEED;
      this.grounded = false;
    }
    this.verticalVelocity -= PLAYER.GRAVITY * dt;

    // Integrate horizontal, then resolve collisions.
    this.position.x += this.velocity.x * dt;
    this.position.z += this.velocity.z * dt;
    this.collision.resolveCircle(this.position, PLAYER.RADIUS);

    // Integrate vertical.
    this.position.y += this.verticalVelocity * dt;
    if (this.position.y <= 0) {
      this.position.y = 0;
      this.verticalVelocity = 0;
      this.grounded = true;
    }

    // Flashlight toggle.
    if (input.wasPressed('KeyF')) this.flashlight.toggle();

    // Subtle head-bob target based on horizontal speed.
    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    this._bobAmount = damp(this._bobAmount, this.grounded ? horizSpeed / PLAYER.RUN_SPEED : 0, 8, dt);
    this._bob += dt * (this.sprinting ? 14 : 9) * (horizSpeed > 0.1 ? 1 : 0);
  }

  _applyCameraTransform(dt) {
    const bobY = Math.sin(this._bob) * 0.05 * this._bobAmount;
    const bobX = Math.cos(this._bob * 0.5) * 0.035 * this._bobAmount;
    // Decaying random screen shake.
    if (this._shake > 0) this._shake = Math.max(0, this._shake - dt * 1.8);
    const sh = this._shake * this._shake;
    const shX = (Math.random() - 0.5) * 0.18 * sh;
    const shY = (Math.random() - 0.5) * 0.18 * sh;
    const shR = (Math.random() - 0.5) * 0.08 * sh;
    this.camera.position.set(
      this.position.x + bobX + shX,
      this.position.y + PLAYER.HEIGHT + bobY + shY,
      this.position.z,
    );
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw + shR;
    this.camera.rotation.x = this.pitch + shR;
  }

  // --- Save / load -------------------------------------------------------
  getState() {
    return {
      position: { x: this.position.x, y: this.position.y, z: this.position.z },
      yaw: this.yaw,
      pitch: this.pitch,
      health: this.health.current,
      stamina: this.stamina.current,
      battery: this.flashlight.battery,
      flashlightOn: this.flashlight.on,
    };
  }

  setState(state) {
    if (!state) return;
    if (state.position) {
      this.position.set(state.position.x, state.position.y, state.position.z);
    }
    if (typeof state.yaw === 'number') this.yaw = state.yaw;
    if (typeof state.pitch === 'number') this.pitch = state.pitch;
    if (typeof state.health === 'number') this.health.setCurrent(state.health);
    if (typeof state.stamina === 'number') this.stamina.setCurrent(state.stamina);
    if (typeof state.battery === 'number') this.flashlight.setBattery(state.battery);
    if (typeof state.flashlightOn === 'boolean') this.flashlight.setState(state.flashlightOn);
    this._applyCameraTransform(0);
  }
}
