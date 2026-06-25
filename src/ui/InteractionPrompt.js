import { Events } from '../events/EventBus.js';

// Small centred prompt ("[E] Pick up Medkit") shown when the player looks at an
// interactable. Driven entirely by INTERACT_PROMPT events.
export default class InteractionPrompt {
  constructor(root, eventBus) {
    this.el = document.createElement('div');
    this.el.id = 'interaction-prompt';
    root.appendChild(this.el);
    eventBus.on(Events.INTERACT_PROMPT, (data) => this.show(data));
  }

  show(data) {
    if (data && data.text) {
      this.el.textContent = data.text;
      this.el.classList.add('visible');
    } else {
      this.el.classList.remove('visible');
    }
  }
}
