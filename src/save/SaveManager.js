import { SAVE_KEY } from '../utils/constants.js';
import { Events } from '../events/EventBus.js';

// Persists and restores the full game state via localStorage. The snapshot
// includes the player (position, look, health, stamina, battery, flashlight),
// the inventory grid, the world items, settings and elapsed time. The game
// builds/consumes the snapshot; this class only handles (de)serialisation.
export default class SaveManager {
  constructor(eventBus) {
    this.eventBus = eventBus;
  }

  hasSave() {
    try {
      return localStorage.getItem(SAVE_KEY) !== null;
    } catch {
      return false;
    }
  }

  save(snapshot) {
    try {
      const payload = { version: 1, savedAt: Date.now(), ...snapshot };
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
      this.eventBus.emit(Events.GAME_SAVED, payload.savedAt);
      this.eventBus.emit(Events.NOTIFY, 'Game saved');
      return true;
    } catch (err) {
      console.warn('Save failed', err);
      this.eventBus.emit(Events.NOTIFY, 'Save failed');
      return false;
    }
  }

  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      this.eventBus.emit(Events.GAME_LOADED, data);
      return data;
    } catch (err) {
      console.warn('Load failed', err);
      return null;
    }
  }

  clear() {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch (err) {
      console.warn('Clear save failed', err);
    }
  }
}
