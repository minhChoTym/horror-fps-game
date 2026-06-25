// Full-screen overlays: the start screen, the pause menu and the death screen.
// Each exposes simple show/hide methods and callback hooks the game wires up.
export default class Overlays {
  constructor(root) {
    this.root = root;
    this.onStart = null;
    this.onRestart = null;
    this.onResume = null;
    this.onSave = null;
    this.onLoad = null;

    this.start = this._build('start-overlay', `
      <h1>MANSION</h1>
      <p>You wake in the entrance hall of a derelict mansion. Find the key, scavenge
         supplies, and survive the dark. Your flashlight is failing.</p>
      <div class="controls">
        WASD — Move &nbsp;·&nbsp; Shift — Run &nbsp;·&nbsp; Space — Jump<br/>
        Mouse — Look &nbsp;·&nbsp; F — Flashlight &nbsp;·&nbsp; E — Interact<br/>
        Tab / I — Inventory &nbsp;·&nbsp; Esc — Pause &nbsp;·&nbsp; F5 — Save &nbsp;·&nbsp; F9 — Load<br/>
        G — FPS counter
      </div>
      <button data-action="start">ENTER THE MANSION</button>
    `);

    this.pause = this._build('pause-overlay', `
      <h1>PAUSED</h1>
      <div class="controls">Click resume or press Esc to continue.</div>
      <div class="row">
        <button data-action="resume">RESUME</button>
        <button data-action="save">SAVE</button>
        <button data-action="load">LOAD</button>
      </div>
    `, true);

    this.death = this._build('death-overlay', `
      <h1>YOU DIED</h1>
      <p>The mansion claims another soul.</p>
      <div class="row">
        <button data-action="restart">TRY AGAIN</button>
        <button data-action="load">LOAD SAVE</button>
      </div>
    `, true);

    this.win = this._build('win-overlay', `
      <h1>YOU ESCAPED</h1>
      <p>The bookshelf swung aside and the cold night air rushed in. You slipped
         out of the mansion alive — this time.</p>
      <div class="row">
        <button data-action="restart">PLAY AGAIN</button>
      </div>
    `, true);

    this._wire();
  }

  _build(id, html, hidden = false) {
    const el = document.createElement('div');
    el.id = id;
    el.className = 'overlay' + (hidden ? ' hidden' : '');
    el.innerHTML = html;
    this.root.appendChild(el);
    return el;
  }

  _wire() {
    this.root.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      if (action === 'start' && this.onStart) this.onStart();
      else if (action === 'restart' && this.onRestart) this.onRestart();
      else if (action === 'resume' && this.onResume) this.onResume();
      else if (action === 'save' && this.onSave) this.onSave();
      else if (action === 'load' && this.onLoad) this.onLoad();
    });
  }

  showStart() { this.start.classList.remove('hidden'); }
  hideStart() { this.start.classList.add('hidden'); }
  showPause() { this.pause.classList.remove('hidden'); }
  hidePause() { this.pause.classList.add('hidden'); }
  showDeath() { this.death.classList.remove('hidden'); }
  hideDeath() { this.death.classList.add('hidden'); }
  showWin() { this.win.classList.remove('hidden'); }
  hideWin() { this.win.classList.add('hidden'); }
}
