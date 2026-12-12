// Boot + main loop for The Clockwork Observatory.
// Screenshot modes (?shot=cover|start|gates|victory) set up honest,
// deterministic game states through game-state's applyShotState so the
// entry screenshots are real renders of the real game.

import { createGame, updateGame, applyShotState } from './game-state.js';
import { drawGame } from './render-observatory.js';
import { attachInput } from './input-controls.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261212;
const game = createGame(seed);
const shot = params.get('shot');
if (shot) applyShotState(game, shot);

const pollHeldKeys = attachInput(canvas, game);

let last = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  pollHeldKeys();
  // In shot mode the scene is frozen at its staged instant (gates, timers
  // and messages stay exactly as composed); normal play runs live.
  if (!shot) updateGame(game, dt);
  drawGame(ctx, game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
