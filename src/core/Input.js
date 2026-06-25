// Centralised keyboard + mouse input. Tracks held keys, edge-triggered
// "pressed this frame" keys, and accumulated mouse movement for the pointer-lock
// camera. The controller reads from here so input handling lives in one place.
export default class Input {
  constructor(domElement) {
    this.dom = domElement;
    this.keys = new Set(); // currently held (by KeyboardEvent.code)
    this._pressed = new Set(); // pressed since last consume
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.pointerLocked = false;
    this.mouseButtons = new Set();

    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onMouseMove = this._onMouseMove.bind(this);
    this._onMouseDown = this._onMouseDown.bind(this);
    this._onMouseUp = this._onMouseUp.bind(this);
    this._onPointerLockChange = this._onPointerLockChange.bind(this);

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    document.addEventListener('mousemove', this._onMouseMove);
    document.addEventListener('mousedown', this._onMouseDown);
    document.addEventListener('mouseup', this._onMouseUp);
    document.addEventListener('pointerlockchange', this._onPointerLockChange);
  }

  requestPointerLock() {
    if (!this.pointerLocked) this.dom.requestPointerLock();
  }

  exitPointerLock() {
    if (this.pointerLocked) document.exitPointerLock();
  }

  _onPointerLockChange() {
    this.pointerLocked = document.pointerLockElement === this.dom;
  }

  _onKeyDown(e) {
    // Stop the browser from hijacking gameplay keys (Tab focus change, Space
    // scroll, arrow scroll, F5 reload, etc.).
    if (Input.GAME_KEYS.has(e.code)) e.preventDefault();
    if (!this.keys.has(e.code)) this._pressed.add(e.code);
    this.keys.add(e.code);
  }

  _onKeyUp(e) {
    this.keys.delete(e.code);
  }

  _onMouseMove(e) {
    if (this.pointerLocked) {
      this.mouseDX += e.movementX;
      this.mouseDY += e.movementY;
    }
  }

  _onMouseDown(e) {
    this.mouseButtons.add(e.button);
  }

  _onMouseUp(e) {
    this.mouseButtons.delete(e.button);
  }

  isDown(code) {
    return this.keys.has(code);
  }

  // True only on the frame the key was first pressed.
  wasPressed(code) {
    return this._pressed.has(code);
  }

  // Consume per-frame state. Called once at the end of each update.
  endFrame() {
    this._pressed.clear();
    this.mouseDX = 0;
    this.mouseDY = 0;
  }

  static GAME_KEYS = new Set([
    'Tab', 'Space', 'KeyI', 'KeyE', 'KeyF', 'KeyG',
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    'F5', 'F9',
  ]);

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    document.removeEventListener('mousemove', this._onMouseMove);
    document.removeEventListener('mousedown', this._onMouseDown);
    document.removeEventListener('mouseup', this._onMouseUp);
    document.removeEventListener('pointerlockchange', this._onPointerLockChange);
  }
}
