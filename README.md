# Mansion — Browser Horror FPS

A first-person horror exploration game that runs entirely in the browser, built
with **[Three.js](https://threejs.org/)** and **[Vite](https://vitejs.dev/)**.
Explore a dark, derelict mansion, scavenge supplies, manage a dying flashlight,
and survive whatever wanders the halls.

The architecture is fully modular (ES6 modules, one responsibility per file) and
tuned to run smoothly on entry-level discrete GPUs (e.g. an NVIDIA GTX 1650):
capped pixel ratio, a single shadow-casting environment light plus the
flashlight, exponential fog to limit draw distance, shared materials/geometry,
and no binary assets (all textures and audio are generated procedurally at
runtime).

## Quick start

```bash
npm install
npm run dev      # start the dev server (http://localhost:5173)
npm run build    # production build into dist/
npm run preview  # preview the production build
npm run lint     # run ESLint
```

## Controls

| Action      | Key                        |
| ----------- | -------------------------- |
| Move        | `W` `A` `S` `D` / Arrows   |
| Run         | `Shift` (uses stamina)     |
| Jump        | `Space`                    |
| Look        | Mouse (pointer lock)       |
| Flashlight  | `F`                        |
| Interact    | `E`                        |
| Inventory   | `Tab` / `I`                |
| Use item    | Left-click slot            |
| Drop item   | Right-click slot           |
| Move item   | Drag slot → slot           |
| Pause       | `Esc`                      |
| Save / Load | `F5` / `F9`                |

## Project structure & file-by-file explanation

```
index.html              HTML shell: canvas + stylesheet + module entry.
vite.config.js          Vite build/dev config (relative base, three chunking).
eslint.config.js        Flat ESLint config (browser globals, recommended rules).
package.json            Scripts and dependencies (three, vite, eslint).
```

### `src/`

| File | Responsibility |
| ---- | -------------- |
| `main.js` | Entry point — boots `Game` once the DOM is ready and exposes it on `window.__GAME__` for debugging. |

### `src/core/` — engine & orchestration

| File | Responsibility |
| ---- | -------------- |
| `Game.js` | Top-level orchestrator. Constructs every subsystem, wires them via the event bus, runs the fixed-order update loop, and manages game states (menu/playing/paused/inventory/dead). |
| `Renderer.js` | Wraps `THREE.WebGLRenderer` with performance defaults (capped pixel ratio, soft shadows, ACES tone mapping) and handles window resize. |
| `Input.js` | Centralised keyboard + mouse input: held keys, edge-triggered presses, pointer-lock mouse deltas, and `preventDefault` for gameplay keys. |
| `Time.js` | Frame timing with a clamped delta-time and a running elapsed clock. |
| `Settings.js` | Player-adjustable settings (sensitivity, volume, shadows, pixel-ratio cap, FOV) persisted to `localStorage`. |

### `src/player/` — first-person player

| File | Responsibility |
| ---- | -------------- |
| `Player.js` | FPS controller: pointer-lock look, accelerated WASD movement, running, jumping, gravity, capsule-vs-wall collision, head-bob, and save/load of player state. Owns the subsystems below. |
| `Health.js` | Health pool with damage/heal and death events. |
| `Stamina.js` | Stamina that drains while sprinting and regenerates after a delay, gating sprint. |
| `Flashlight.js` | Camera-parented `SpotLight` with battery consumption, dimming/flicker as the battery dies, and recharge from pickups. The main dynamic shadow caster. |

### `src/map/` — the mansion

| File | Responsibility |
| ---- | -------------- |
| `rooms.js` | Declarative floor plan: the 3×3 room grid, room metadata, wall gridlines and doorway positions. |
| `Mansion.js` | Builds floor, ceiling, walls (with doorway gaps) and furniture from `rooms.js`, and registers wall colliders. Provides random walkable points for spawning. |
| `CollisionSystem.js` | Cheap axis-aligned circle-vs-rectangle collision in the XZ plane (no physics engine), plus blocked-point and segment line-of-sight tests. |

### `src/lighting/` — atmosphere

| File | Responsibility |
| ---- | -------------- |
| `LightingManager.js` | Exponential fog, dim ambient fill, and sparse failing ceiling bulbs with flicker. Only one bulb casts shadows; reacts to scripted flicker/scare events. |

### `src/items/` — world items

| File | Responsibility |
| ---- | -------------- |
| `itemDefs.js` | Definitions for medkit, vitamins, battery and key (effects, stacking, colours). |
| `ItemEntity.js` | A pickup that exists in the world: a glowing, bobbing mesh implementing the interactable contract. |
| `ItemSpawner.js` | Randomly populates spawn points in bathrooms and the storage room (guaranteeing a key), spawns dropped items, and serialises items for saves. |
| `InteractionSystem.js` | Each frame finds the item the player is looking at within reach, drives the interaction prompt, and performs pickups on `E`. |

### `src/inventory/`

| File | Responsibility |
| ---- | -------------- |
| `Inventory.js` | Grid inventory model: stacking, add/remove, use (via an injected handler), drop, and drag-to-move. Announces changes through the event bus. |

### `src/ui/` — DOM HUD & menus

| File | Responsibility |
| ---- | -------------- |
| `UIManager.js` | Facade aggregating all UI modules. |
| `HUD.js` | Crosshair + health/stamina/battery bars, updated reactively from events. |
| `InventoryUI.js` | Full-screen grid overlay with use/drop/drag and item tooltips. |
| `InteractionPrompt.js` | Centred "[E] …" prompt. |
| `Notifications.js` | Transient toast messages. |
| `Overlays.js` | Start, pause and death overlays with button hooks. |
| `styles.css` | All UI styling. |

### `src/audio/`

| File | Responsibility |
| ---- | -------------- |
| `AudioManager.js` | Procedural Web Audio: looping ambient wind/drone bed, random creaks, footsteps, and SFX for pickups/use/damage/scares. No audio files required. |

### `src/save/`

| File | Responsibility |
| ---- | -------------- |
| `SaveManager.js` | Serialises/restores the full game state (player, inventory, items, enemies, settings, elapsed time) to `localStorage`. |

### `src/events/`

| File | Responsibility |
| ---- | -------------- |
| `EventBus.js` | Tiny synchronous pub/sub bus plus the canonical `Events` name table. |
| `EventSystem.js` | Drives scripted scares (flickers + stingers) on a randomised timer that intensifies as the battery drops. |

### `src/enemy/`

| File | Responsibility |
| ---- | -------------- |
| `Enemy.js` | A slow shadow stalker that wanders rooms, chases the player on line-of-sight, and damages on contact. |
| `EnemyManager.js` | Spawns/updates enemies and wires their attacks to player health. |

### `src/utils/`

| File | Responsibility |
| ---- | -------------- |
| `constants.js` | Central tunable constants (player, stamina, flashlight, world, fog, storage keys). |
| `math.js` | Small helpers: `clamp`, `lerp`, frame-rate-independent `damp`, RNG helpers, `uuid`. |
| `TextureFactory.js` | Generates procedural canvas textures (wood floor, plaster, ceiling) so no image files are needed. |

## Performance notes (GTX 1650 target)

- `devicePixelRatio` is capped (default 1.5) to avoid over-rendering on HiDPI displays.
- Exponential fog (`FogExp2`) keeps the visible scene small.
- Exactly one environment light casts shadows; the flashlight provides the main dynamic shadow.
- Shared materials and box geometry keep draw calls and memory low.
- Collision is analytic (circle vs AABB) — no physics engine overhead.
- Three.js is split into its own cacheable build chunk.

Shadows, shadow-map size, pixel-ratio cap and FOV are all adjustable in
`src/core/Settings.js` (persisted), so the game can be dialled down further on
weaker hardware.
