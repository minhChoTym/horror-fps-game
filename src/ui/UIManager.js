import HUD from './HUD.js';
import Notifications from './Notifications.js';
import InteractionPrompt from './InteractionPrompt.js';
import InventoryUI from './InventoryUI.js';
import Overlays from './Overlays.js';

// Aggregates every DOM UI module behind one object so the game only deals with
// a single UI facade. Owns the shared overlay root element.
export default class UIManager {
  constructor(eventBus, inventory) {
    this.eventBus = eventBus;
    this.root = document.getElementById('app');

    this.hud = new HUD(this.root, eventBus);
    this.notifications = new Notifications(this.root, eventBus);
    this.prompt = new InteractionPrompt(this.root, eventBus);
    this.inventoryUI = new InventoryUI(this.root, eventBus, inventory);
    this.overlays = new Overlays(this.root);
  }

  toggleInventory() {
    return this.inventoryUI.toggle();
  }

  get inventoryOpen() {
    return this.inventoryUI.open;
  }

  closeInventory() {
    this.inventoryUI.setOpen(false);
  }

  notify(message) {
    this.notifications.push(message);
  }
}
