import { Events } from '../events/EventBus.js';
import { getItemDef } from '../items/itemDefs.js';

// Full-screen grid inventory overlay. Renders the inventory model, supports
// left-click to use, right-click to drop, drag-and-drop to rearrange, and shows
// per-item tooltips. Opening/closing is controlled by the game (which also
// releases pointer lock).
function hexToCss(hex) {
  return '#' + hex.toString(16).padStart(6, '0');
}

export default class InventoryUI {
  constructor(root, eventBus, inventory) {
    this.eventBus = eventBus;
    this.inventory = inventory;
    this.open = false;

    this.el = document.createElement('div');
    this.el.id = 'inventory';
    this.el.innerHTML = `
      <div class="inventory-panel">
        <h2>INVENTORY</h2>
        <div class="inventory-grid"></div>
        <div class="inventory-hint">Left-click: use &nbsp;·&nbsp; Right-click: drop &nbsp;·&nbsp; Drag: move &nbsp;·&nbsp; Tab/I: close</div>
      </div>`;
    root.appendChild(this.el);
    this.grid = this.el.querySelector('.inventory-grid');
    this.grid.style.gridTemplateColumns = `repeat(${inventory.cols}, 64px)`;

    this.tooltip = document.createElement('div');
    this.tooltip.id = 'tooltip';
    this.tooltip.innerHTML = '<div class="t-name"></div><div class="t-desc"></div>';
    root.appendChild(this.tooltip);

    this._dragFrom = null;
    eventBus.on(Events.INVENTORY_CHANGED, () => this.render());
    this.render();
  }

  setOpen(open) {
    this.open = open;
    this.el.classList.toggle('open', open);
    if (!open) this._hideTooltip();
    else this.render();
  }

  toggle() {
    this.setOpen(!this.open);
    return this.open;
  }

  render() {
    const slots = this.inventory.slots;
    this.grid.innerHTML = '';
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      const cell = document.createElement('div');
      cell.className = 'slot';
      cell.dataset.index = String(i);
      cell.draggable = !!slot;

      if (slot) {
        const def = getItemDef(slot.id);
        const icon = document.createElement('div');
        icon.className = 'icon';
        icon.style.background = `radial-gradient(circle at 35% 30%, ${hexToCss(def.color)}, ${hexToCss(def.emissive)})`;
        cell.appendChild(icon);
        if (slot.quantity > 1) {
          const qty = document.createElement('div');
          qty.className = 'qty';
          qty.textContent = String(slot.quantity);
          cell.appendChild(qty);
        }
      }
      this._wireSlot(cell, i, slot);
      this.grid.appendChild(cell);
    }
  }

  _wireSlot(cell, index, slot) {
    cell.addEventListener('click', () => {
      if (slot) this.inventory.useAt(index);
    });
    cell.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (slot) this.inventory.dropAt(index);
    });
    cell.addEventListener('mouseenter', (e) => {
      if (slot) this._showTooltip(getItemDef(slot.id), slot.quantity, e);
    });
    cell.addEventListener('mousemove', (e) => this._moveTooltip(e));
    cell.addEventListener('mouseleave', () => this._hideTooltip());

    cell.addEventListener('dragstart', () => {
      this._dragFrom = index;
    });
    cell.addEventListener('dragover', (e) => {
      e.preventDefault();
      cell.classList.add('dragover');
    });
    cell.addEventListener('dragleave', () => cell.classList.remove('dragover'));
    cell.addEventListener('drop', (e) => {
      e.preventDefault();
      cell.classList.remove('dragover');
      if (this._dragFrom !== null && this._dragFrom !== index) {
        this.inventory.move(this._dragFrom, index);
      }
      this._dragFrom = null;
    });
  }

  _showTooltip(def, quantity, e) {
    this.tooltip.querySelector('.t-name').textContent = `${def.name}${quantity > 1 ? ` x${quantity}` : ''}`;
    this.tooltip.querySelector('.t-desc').textContent = def.description;
    this.tooltip.style.display = 'block';
    this._moveTooltip(e);
  }

  _moveTooltip(e) {
    this.tooltip.style.left = `${e.clientX + 16}px`;
    this.tooltip.style.top = `${e.clientY + 16}px`;
  }

  _hideTooltip() {
    this.tooltip.style.display = 'none';
  }
}
