import { SETTINGS_KEY } from '../utils/constants.js';

// Player-adjustable settings, persisted to localStorage. Performance defaults
// are tuned to run comfortably on entry-level discrete GPUs (e.g. GTX 1650).
const DEFAULTS = {
  mouseSensitivity: 1.0, // multiplier applied to the base sensitivity
  masterVolume: 0.8,
  shadowsEnabled: true,
  shadowMapSize: 1024, // 1024 is a good quality/perf balance for a GTX 1650
  pixelRatioCap: 1.5, // cap devicePixelRatio so 4K displays stay performant
  fov: 75,
  invertY: false,
};

export default class Settings {
  constructor() {
    this.values = { ...DEFAULTS };
    this.load();
  }

  get(key) {
    return this.values[key];
  }

  set(key, value) {
    this.values[key] = value;
    this.save();
  }

  update(partial) {
    Object.assign(this.values, partial);
    this.save();
  }

  load() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) Object.assign(this.values, JSON.parse(raw));
    } catch (err) {
      console.warn('Failed to load settings', err);
    }
  }

  save() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.values));
    } catch (err) {
      console.warn('Failed to save settings', err);
    }
  }

  reset() {
    this.values = { ...DEFAULTS };
    this.save();
  }
}
