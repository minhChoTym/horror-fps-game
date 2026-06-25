import Game from './core/Game.js';

// Application entry point. Boots the game once the DOM is ready, attaching it to
// the <canvas> declared in index.html.
function boot() {
  const canvas = document.getElementById('game-canvas');
  if (!canvas) {
    console.error('Game canvas not found');
    return;
  }
  const game = new Game(canvas);
  game.start();
  // Expose for debugging in the browser console.
  window.__GAME__ = game;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
