// Keyboard and mouse controls: WASD/arrows step tile by tile, clicking a
// maze tile pathfinds there with BFS (route dots show the plan), SPACE is
// the lantern pulse, E the telescope peek, SHIFT dash, R/P/M utilities.

import { mazeGeometry, setDestination, stepDirection, lanternPulse, telescopePeek, loadFloor, nextFloor, restartRun } from './game-state.js';
import { ensureAudio, toggleMute } from './sound-synth.js';

const KEY_DIRS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

export function attachInput(canvas, game) {
  const held = new Set();

  function confirm() {
    ensureAudio();
    if (game.screen === 'start') game.screen = 'playing';
    else if (game.screen === 'floor-clear') nextFloor(game);
    else if (game.screen === 'victory' || game.screen === 'game-over') restartRun(game);
  }

  window.addEventListener('keydown', (event) => {
    ensureAudio();
    if (KEY_DIRS[event.code] || event.code === 'Space') event.preventDefault();
    if (event.repeat) return;
    held.add(event.code);
    if (event.code === 'Enter') { confirm(); return; }
    if (event.code === 'KeyM') { toggleMute(); return; }
    if (event.code === 'KeyP') {
      if (game.screen === 'playing') game.screen = 'paused';
      else if (game.screen === 'paused') game.screen = 'playing';
      return;
    }
    if (game.screen !== 'playing') return;
    if (event.code === 'Space') lanternPulse(game);
    else if (event.code === 'KeyE') telescopePeek(game);
    else if (event.code === 'KeyR') {
      const keep = { score: game.score, hearts: game.hearts };
      loadFloor(game, game.floor);
      game.score = keep.score; game.hearts = keep.hearts;
    } else if (KEY_DIRS[event.code]) {
      const [dx, dy] = KEY_DIRS[event.code];
      stepDirection(game, dx, dy);
    }
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));

  canvas.addEventListener('pointerdown', (event) => {
    ensureAudio();
    if (game.screen !== 'playing') { confirm(); return; }
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width, scaleY = canvas.height / rect.height;
    const mx = (event.clientX - rect.left) * scaleX;
    const my = (event.clientY - rect.top) * scaleY;
    const geo = mazeGeometry(game);
    const tx = Math.floor((mx - geo.x) / geo.tile);
    const ty = Math.floor((my - geo.y) / geo.tile);
    setDestination(game, tx, ty);
  });

  // Held-key continuous movement + dash state, polled each frame.
  return function pollHeldKeys() {
    game.dashing = held.has('ShiftLeft') || held.has('ShiftRight');
    if (game.screen !== 'playing' || game.player.moving || game.path.length) return;
    for (const code of held) {
      if (KEY_DIRS[code]) {
        const [dx, dy] = KEY_DIRS[code];
        stepDirection(game, dx, dy);
        break;
      }
    }
  };
}
