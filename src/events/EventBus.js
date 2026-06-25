// A tiny synchronous publish/subscribe event bus. Systems communicate through
// named events instead of holding direct references to each other, which keeps
// the architecture modular and decoupled.
export default class EventBus {
  constructor() {
    this._listeners = new Map();
  }

  on(event, handler) {
    if (!this._listeners.has(event)) {
      this._listeners.set(event, new Set());
    }
    this._listeners.get(event).add(handler);
    // Return an unsubscribe function for convenience.
    return () => this.off(event, handler);
  }

  once(event, handler) {
    const wrapped = (payload) => {
      this.off(event, wrapped);
      handler(payload);
    };
    return this.on(event, wrapped);
  }

  off(event, handler) {
    const set = this._listeners.get(event);
    if (set) set.delete(handler);
  }

  emit(event, payload) {
    const set = this._listeners.get(event);
    if (!set) return;
    // Iterate over a copy so handlers may unsubscribe while emitting.
    for (const handler of Array.from(set)) {
      handler(payload);
    }
  }

  clear() {
    this._listeners.clear();
  }
}

// Canonical event names used throughout the game.
export const Events = {
  PLAYER_DAMAGE: 'player:damage',
  PLAYER_HEAL: 'player:heal',
  PLAYER_DIED: 'player:died',
  STAMINA_CHANGED: 'stamina:changed',
  HEALTH_CHANGED: 'health:changed',
  BATTERY_CHANGED: 'battery:changed',
  FLASHLIGHT_TOGGLED: 'flashlight:toggled',
  ITEM_PICKUP: 'item:pickup',
  ITEM_DROP: 'item:drop',
  ITEM_USE: 'item:use',
  INVENTORY_CHANGED: 'inventory:changed',
  INVENTORY_TOGGLED: 'inventory:toggled',
  INTERACT_PROMPT: 'interact:prompt',
  INTERACT: 'interact',
  NOTIFY: 'ui:notify',
  GAME_SAVED: 'game:saved',
  GAME_LOADED: 'game:loaded',
  SCARE: 'event:scare',
  LIGHT_FLICKER: 'event:flicker',
  DOOR_TOGGLE: 'door:toggle',
  DOOR_OPENED: 'door:opened',
  GAME_WON: 'game:won',
};
