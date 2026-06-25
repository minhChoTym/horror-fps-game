// Central tunable constants for the whole game. Keeping them in one place makes
// balancing the horror pacing and performance trade-offs straightforward.

export const PLAYER = {
  HEIGHT: 1.7, // eye height in metres
  RADIUS: 0.35, // collision radius in the XZ plane
  WALK_SPEED: 3.2,
  RUN_SPEED: 6.0,
  CROUCH_SPEED: 1.6,
  ACCEL: 14, // ground acceleration
  DAMPING: 10, // velocity damping when no input
  JUMP_SPEED: 5.2,
  GRAVITY: 18,
  MOUSE_SENSITIVITY: 0.00165, // ~25% lower than 0.0022 for smoother aiming
};

export const STAMINA = {
  MAX: 100,
  DRAIN_PER_SEC: 18, // while sprinting
  REGEN_PER_SEC: 12, // while not sprinting
  REGEN_DELAY: 1.0, // seconds after sprinting before regen starts
  MIN_TO_SPRINT: 8, // can't start sprinting below this
};

export const HEALTH = {
  MAX: 100,
};

export const FLASHLIGHT = {
  BATTERY_MAX: 100,
  DRAIN_PER_SEC: 0.64, // ~60% slower than 1.6 so the flashlight lasts longer
  // Three.js r155+ uses physically-based light units (candela), so spot/point
  // intensities need to be much higher than the pre-r155 (~1-10) range.
  INTENSITY: 160,
  DISTANCE: 28,
  DECAY: 1.4,
  ANGLE: Math.PI / 7,
  PENUMBRA: 0.4,
};

export const WORLD = {
  WALL_HEIGHT: 4,
  WALL_THICKNESS: 1,
  CELL: 11, // distance between room centres
  ROOM_HALF: 5, // half interior size of a room
  DOOR_WIDTH: 1.8,
};

export const FOG = {
  COLOR: 0x05060a,
  DENSITY: 0.055,
};

export const SAVE_KEY = 'horror-fps-save-v1';
export const SETTINGS_KEY = 'horror-fps-settings-v1';
