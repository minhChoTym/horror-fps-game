import Enemy from './Enemy.js';

// Owns the mansion's enemies. Currently spawns a single stalker (kept light for
// performance), but the array-based design makes it trivial to add more. Wires
// enemy attacks to the player's health.
export default class EnemyManager {
  constructor({ scene, mansion, collision, eventBus, player }) {
    this.scene = scene;
    this.mansion = mansion;
    this.collision = collision;
    this.eventBus = eventBus;
    this.player = player;
    this.enemies = [];

    eventBus.on('enemy:attack', (dmg) => this.player.health.damage(dmg));
  }

  spawn() {
    this.clear();
    const enemy = new Enemy({
      scene: this.scene,
      mansion: this.mansion,
      collision: this.collision,
      eventBus: this.eventBus,
    });
    enemy.spawnAwayFrom(this.player.position);
    this.enemies.push(enemy);
    return this;
  }

  update(dt) {
    for (const e of this.enemies) e.update(dt, this.player.position);
  }

  // Slam an enemy in front of an opened door for a jump-scare. Uses the first
  // enemy (the stalker); does nothing if none exist.
  jumpScareAt(x, z) {
    const e = this.enemies[0];
    if (e) e.jumpScareAt(x, z, this.player.position);
  }

  clear() {
    for (const e of this.enemies) e.dispose();
    this.enemies = [];
  }

  getState() {
    return this.enemies.map((e) => e.getState());
  }

  restore(list) {
    if (!Array.isArray(list)) return;
    // Re-create enemies to match saved count, then apply state.
    this.clear();
    for (const s of list) {
      const enemy = new Enemy({
        scene: this.scene,
        mansion: this.mansion,
        collision: this.collision,
        eventBus: this.eventBus,
      });
      enemy.setState(s);
      this.enemies.push(enemy);
    }
  }
}
