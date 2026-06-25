import { getItemDef } from '../items/itemDefs.js';
import { Events } from '../events/EventBus.js';

// Grid-based inventory. Slots are a flat array of size cols*rows; each slot is
// either null or { id, quantity }. Handles stacking, pickup, drop, use and
// drag-to-move. It stays decoupled from the player by delegating the actual
// "use" effect to an injected handler (set by the game), and announces every
// change via the event bus so the UI can re-render.
export default class Inventory {
  constructor(eventBus, cols = 5, rows = 4) {
    this.eventBus = eventBus;
    this.cols = cols;
    this.rows = rows;
    this.slots = new Array(cols * rows).fill(null);
    // (def) => boolean : returns true if the item was consumed.
    this.useHandler = null;
  }

  get size() {
    return this.slots.length;
  }

  _changed() {
    this.eventBus.emit(Events.INVENTORY_CHANGED, this.slots);
  }

  // Add quantity of an item, stacking where possible. Returns leftover that did
  // not fit.
  add(itemId, quantity = 1) {
    const def = getItemDef(itemId);
    if (!def) return quantity;
    let remaining = quantity;

    if (def.stackable) {
      for (const slot of this.slots) {
        if (remaining <= 0) break;
        if (slot && slot.id === itemId && slot.quantity < def.maxStack) {
          const space = def.maxStack - slot.quantity;
          const moved = Math.min(space, remaining);
          slot.quantity += moved;
          remaining -= moved;
        }
      }
    }

    while (remaining > 0) {
      const idx = this.slots.findIndex((s) => s === null);
      if (idx === -1) break; // inventory full
      const moved = def.stackable ? Math.min(def.maxStack, remaining) : 1;
      this.slots[idx] = { id: itemId, quantity: moved };
      remaining -= moved;
    }

    this._changed();
    return remaining;
  }

  count(itemId) {
    return this.slots.reduce(
      (sum, s) => (s && s.id === itemId ? sum + s.quantity : sum),
      0,
    );
  }

  hasSpaceFor(itemId) {
    const def = getItemDef(itemId);
    if (this.slots.some((s) => s === null)) return true;
    if (def && def.stackable) {
      return this.slots.some((s) => s && s.id === itemId && s.quantity < def.maxStack);
    }
    return false;
  }

  removeAt(index, quantity = 1) {
    const slot = this.slots[index];
    if (!slot) return null;
    const removed = Math.min(slot.quantity, quantity);
    slot.quantity -= removed;
    const id = slot.id;
    if (slot.quantity <= 0) this.slots[index] = null;
    this._changed();
    return { id, quantity: removed };
  }

  useAt(index) {
    const slot = this.slots[index];
    if (!slot) return false;
    const def = getItemDef(slot.id);
    const consumed = this.useHandler ? this.useHandler(def) : false;
    this.eventBus.emit(Events.ITEM_USE, { def, consumed });
    if (consumed && def.consumable) {
      this.removeAt(index, 1);
    } else {
      this._changed();
    }
    return consumed;
  }

  // Remove one unit for dropping into the world. Returns {id, quantity}.
  dropAt(index) {
    const slot = this.slots[index];
    if (!slot) return null;
    const dropped = this.removeAt(index, 1);
    if (dropped) this.eventBus.emit(Events.ITEM_DROP, dropped);
    return dropped;
  }

  // Move/merge a stack between slots (used by drag-and-drop in the UI).
  move(from, to) {
    if (from === to) return;
    const a = this.slots[from];
    const b = this.slots[to];
    if (!a) return;
    if (b && b.id === a.id) {
      const def = getItemDef(a.id);
      if (def.stackable) {
        const space = def.maxStack - b.quantity;
        const moved = Math.min(space, a.quantity);
        b.quantity += moved;
        a.quantity -= moved;
        if (a.quantity <= 0) this.slots[from] = null;
        this._changed();
        return;
      }
    }
    // Otherwise swap.
    this.slots[from] = b;
    this.slots[to] = a;
    this._changed();
  }

  clear() {
    this.slots = new Array(this.cols * this.rows).fill(null);
    this._changed();
  }

  getState() {
    return {
      cols: this.cols,
      rows: this.rows,
      slots: this.slots.map((s) => (s ? { id: s.id, quantity: s.quantity } : null)),
    };
  }

  setState(state) {
    if (!state || !Array.isArray(state.slots)) return;
    this.cols = state.cols || this.cols;
    this.rows = state.rows || this.rows;
    this.slots = state.slots.map((s) => (s ? { id: s.id, quantity: s.quantity } : null));
    // Pad/truncate to current grid size.
    const target = this.cols * this.rows;
    if (this.slots.length < target) {
      this.slots = this.slots.concat(new Array(target - this.slots.length).fill(null));
    } else if (this.slots.length > target) {
      this.slots = this.slots.slice(0, target);
    }
    this._changed();
  }
}
