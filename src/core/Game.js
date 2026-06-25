import * as THREE from 'three';
import Time from './Time.js';
import Settings from './Settings.js';
import Input from './Input.js';
import Renderer from './Renderer.js';
import EventBus, { Events } from '../events/EventBus.js';
import CollisionSystem from '../map/CollisionSystem.js';
import Mansion from '../map/Mansion.js';
import Doors from '../map/Doors.js';
import LightingManager from '../lighting/LightingManager.js';
import Player from '../player/Player.js';
import Inventory from '../inventory/Inventory.js';
import ItemSpawner from '../items/ItemSpawner.js';
import InteractionSystem from '../items/InteractionSystem.js';
import EnemyManager from '../enemy/EnemyManager.js';
import AudioManager from '../audio/AudioManager.js';
import SaveManager from '../save/SaveManager.js';
import EventSystem from '../events/EventSystem.js';
import UIManager from '../ui/UIManager.js';

// Top-level orchestrator. Constructs every subsystem, wires them together via
// the event bus, owns the fixed-order update loop and manages high-level game
// states (menu, playing, paused, inventory, dead). This is the single place
// that knows about all modules; everything else stays decoupled.
const GameState = {
  MENU: 'menu',
  PLAYING: 'playing',
  PAUSED: 'paused',
  INVENTORY: 'inventory',
  DEAD: 'dead',
  WON: 'won',
};

export default class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.state = GameState.MENU;

    // --- Core services ---
    this.time = new Time();
    this.settings = new Settings();
    this.eventBus = new EventBus();
    this.input = new Input(canvas);
    this.rendererWrap = new Renderer(canvas, this.settings);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      this.settings.get('fov'),
      window.innerWidth / window.innerHeight,
      0.05,
      60,
    );
    this.scene.add(this.camera); // so camera-parented flashlight renders
    this.rendererWrap.attachCamera(this.camera);

    // --- World ---
    this.collision = new CollisionSystem();
    this.mansion = new Mansion(this.scene, this.collision).build();
    this.doors = new Doors(this.scene, this.collision, this.eventBus);
    this.lighting = new LightingManager(this.scene, this.settings, this.eventBus);
    this.lighting.build();

    // --- Player & gameplay systems ---
    this.player = new Player({
      camera: this.camera,
      input: this.input,
      collision: this.collision,
      settings: this.settings,
      eventBus: this.eventBus,
    });
    this.inventory = new Inventory(this.eventBus);
    this.spawner = new ItemSpawner(this.scene, this.mansion, this.eventBus);
    this.interaction = new InteractionSystem({
      player: this.player,
      input: this.input,
      spawner: this.spawner,
      inventory: this.inventory,
      eventBus: this.eventBus,
    });
    this.interaction.extras = this.doors.interactables;
    this.doors.onEscapeAttempt = () => this._tryEscape();
    this.enemies = new EnemyManager({
      scene: this.scene,
      mansion: this.mansion,
      collision: this.collision,
      eventBus: this.eventBus,
      player: this.player,
    });
    this.audio = new AudioManager(this.settings, this.eventBus);
    this.saves = new SaveManager(this.eventBus);
    this.eventSystem = new EventSystem(this.eventBus, this.player);

    // --- UI ---
    this.ui = new UIManager(this.eventBus, this.inventory);

    this._wireItemUse();
    this._wireItemDrop();
    this._wireOverlays();
    this._wirePlayerEvents();
    this._wireDoorScares();
    this._wirePointerLock();

    this._loop = this._loop.bind(this);
  }

  // ---- Wiring helpers ----------------------------------------------------
  _wireItemUse() {
    this.inventory.useHandler = (def) => {
      const e = def.effect;
      if (e.type === 'heal') {
        const full = this.player.health.current >= this.player.health.max;
        if (full && !e.stamina) {
          this.eventBus.emit(Events.NOTIFY, 'Health already full');
          return false;
        }
        this.player.health.heal(e.amount);
        if (e.stamina) {
          this.player.stamina.setCurrent(this.player.stamina.current + e.stamina);
        }
        return true;
      }
      if (e.type === 'battery') {
        this.player.flashlight.addBattery(e.amount);
        return true;
      }
      if (e.type === 'key') {
        this.eventBus.emit(
          Events.NOTIFY, 'A rusty key. Perhaps a hidden door will yield to it.',
        );
        return false;
      }
      return false;
    };
  }

  _wireItemDrop() {
    this.eventBus.on(Events.ITEM_DROP, (stack) => {
      // Drop the item slightly in front of the player.
      const dir = new THREE.Vector3();
      this.camera.getWorldDirection(dir);
      const x = this.player.position.x + dir.x * 1.2;
      const z = this.player.position.z + dir.z * 1.2;
      this.spawner.spawnItem(stack.id, x, z);
    });
  }

  _wireOverlays() {
    const o = this.ui.overlays;
    o.onStart = () => this.newGame();
    o.onRestart = () => this.newGame();
    o.onResume = () => this.resume();
    o.onSave = () => this.saveGame();
    o.onLoad = () => this.loadGame();
  }

  _wirePlayerEvents() {
    this.eventBus.on(Events.PLAYER_DIED, () => this._onPlayerDied());
    this.eventBus.on(Events.GAME_WON, () => this._onWin());
  }

  // 40% of door openings reveal the creature lunging from the far side, with a
  // stinger, a light brown-out and a camera shake.
  _wireDoorScares() {
    this.eventBus.on(Events.DOOR_OPENED, ({ x, z, axis }) => {
      if (this.state !== GameState.PLAYING) return;
      if (Math.random() >= 0.4) return;
      const off = 2.2;
      let bx = x;
      let bz = z;
      const px = this.player.position;
      if (axis === 'x') bx += px.x < x ? off : -off;
      else bz += px.z < z ? off : -off;
      this.enemies.jumpScareAt(bx, bz);
      this.eventBus.emit(Events.SCARE);
      this.eventBus.emit(Events.LIGHT_FLICKER);
      this.player.shake(0.7);
    });
  }

  // The hidden bookshelf passage opens only if the player carries the key.
  _tryEscape() {
    const idx = this.inventory.slots.findIndex((s) => s && s.id === 'key');
    if (idx === -1) {
      this.eventBus.emit(
        Events.NOTIFY, 'A draft leaks from behind the shelf — but it needs a key.',
      );
      return false;
    }
    this.inventory.removeAt(idx, 1);
    return true;
  }

  _wirePointerLock() {
    document.addEventListener('pointerlockchange', () => {
      // If the player loses the lock mid-game (pressed Esc), pause.
      if (!this.input.pointerLocked && this.state === GameState.PLAYING) {
        this.pause();
      }
    });
    // Clicking the canvas resumes/locks during play.
    this.canvas.addEventListener('click', () => {
      if (this.state === GameState.PLAYING) this.input.requestPointerLock();
    });
  }

  // ---- Game-state transitions -------------------------------------------
  newGame() {
    this.saves.clear();
    this._resetWorld();
    this.player.spawn();
    this.spawner.spawnInitial();
    this.enemies.spawn();
    this.eventSystem.reset();
    this._enterPlay();
  }

  loadGame() {
    const data = this.saves.load();
    if (!data) {
      this.eventBus.emit(Events.NOTIFY, 'No save found');
      return;
    }
    this._resetWorld();
    this.player.setState(data.player);
    this.inventory.setState(data.inventory);
    this.spawner.restore(data.items);
    this.enemies.restore(data.enemies);
    if (data.settings) this.settings.update(data.settings);
    this._enterPlay();
    this.eventBus.emit(Events.NOTIFY, 'Game loaded');
  }

  saveGame() {
    this.saves.save({
      player: this.player.getState(),
      inventory: this.inventory.getState(),
      items: this.spawner.getState(),
      enemies: this.enemies.getState(),
      settings: this.settings.values,
      elapsed: this.time.elapsed,
    });
  }

  _resetWorld() {
    this.doors.reset();
    this.player.health.setCurrent(this.player.health.max);
    this.player.stamina.setCurrent(this.player.stamina.max);
    this.player.health.dead = false;
    this.player.flashlight.setBattery(this.player.flashlight.maxBattery);
    this.player.flashlight.setState(true);
    this.player.position.set(0, 0, 11);
    this.player.velocity.set(0, 0, 0);
    this.player.yaw = Math.PI;
    this.player.pitch = 0;
    this.inventory.clear();
    this.ui.closeInventory();
  }

  _enterPlay() {
    this.ui.overlays.hideStart();
    this.ui.overlays.hidePause();
    this.ui.overlays.hideDeath();
    this.ui.overlays.hideWin();
    this.state = GameState.PLAYING;
    this.player.controlsEnabled = true;
    this.interaction.enabled = true;
    this.audio.start();
    this.audio.resume();
    this.input.requestPointerLock();
  }

  pause() {
    if (this.state !== GameState.PLAYING) return;
    this.state = GameState.PAUSED;
    this.player.controlsEnabled = false;
    this.ui.overlays.showPause();
  }

  resume() {
    if (this.state !== GameState.PAUSED) return;
    this.ui.overlays.hidePause();
    this.state = GameState.PLAYING;
    this.player.controlsEnabled = true;
    this.input.requestPointerLock();
  }

  _toggleInventory() {
    if (this.state === GameState.PLAYING) {
      this.state = GameState.INVENTORY;
      this.player.controlsEnabled = false;
      this.interaction.enabled = false;
      this.ui.inventoryUI.setOpen(true);
      this.input.exitPointerLock();
    } else if (this.state === GameState.INVENTORY) {
      this.ui.inventoryUI.setOpen(false);
      this.state = GameState.PLAYING;
      this.player.controlsEnabled = true;
      this.interaction.enabled = true;
      this.input.requestPointerLock();
    }
  }

  _onPlayerDied() {
    this.state = GameState.DEAD;
    this.player.controlsEnabled = false;
    this.interaction.enabled = false;
    this.input.exitPointerLock();
    this.ui.overlays.showDeath();
    this.eventBus.emit(Events.SCARE);
  }

  _onWin() {
    if (this.state === GameState.WON) return;
    this.state = GameState.WON;
    this.player.controlsEnabled = false;
    this.interaction.enabled = false;
    this.input.exitPointerLock();
    this.ui.overlays.showWin();
  }

  // ---- Main loop ---------------------------------------------------------
  start() {
    this.ui.overlays.showStart();
    requestAnimationFrame(this._loop);
  }

  _loop() {
    const dt = this.time.tick();
    this._handleGlobalInput();

    if (this.state === GameState.PLAYING) {
      this.player.update(dt);
      this.interaction.update();
      this.spawner.update(dt, this.time.elapsed);
      this.enemies.update(dt);
      this.doors.update(dt);
      this.mansion.update(dt);
      this.lighting.update(dt, this.player.position);
      this.eventSystem.update(dt);
      this.audio.update(dt, {
        moving: Math.hypot(this.player.velocity.x, this.player.velocity.z) > 0.4,
        sprinting: this.player.sprinting,
      });
    } else {
      // Keep doors/lamps/lights animating subtly even when paused-in-menu so the
      // scene doesn't look frozen, but don't advance gameplay.
      this.doors.update(dt);
      this.mansion.update(dt);
      this.lighting.update(dt, this.player.position);
    }

    this.ui.hud.tickFps(dt);
    this.input.endFrame();
    this.rendererWrap.render(this.scene, this.camera);
    requestAnimationFrame(this._loop);
  }

  _handleGlobalInput() {
    const input = this.input;
    if (input.wasPressed('Tab') || input.wasPressed('KeyI')) {
      this._toggleInventory();
    }
    if (input.wasPressed('Escape')) {
      if (this.state === GameState.INVENTORY) this._toggleInventory();
      else if (this.state === GameState.PAUSED) this.resume();
    }
    if (input.wasPressed('F5')) this.saveGame();
    if (input.wasPressed('F9')) this.loadGame();
    if (input.wasPressed('KeyG')) this.ui.hud.toggleFps();
  }
}

export { GameState };
