import { Events } from '../events/EventBus.js';

// Transient toast messages (pickups, "inventory full", save confirmations).
// Each toast removes itself after its CSS animation completes.
export default class Notifications {
  constructor(root, eventBus) {
    this.el = document.createElement('div');
    this.el.id = 'notifications';
    root.appendChild(this.el);
    eventBus.on(Events.NOTIFY, (msg) => this.push(msg));
  }

  push(message) {
    const item = document.createElement('div');
    item.className = 'notification';
    item.textContent = message;
    this.el.appendChild(item);
    item.addEventListener('animationend', () => item.remove());
    // Safety removal in case animationend doesn't fire.
    setTimeout(() => item.remove(), 3200);
  }
}
