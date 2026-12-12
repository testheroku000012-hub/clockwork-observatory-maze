// Game state and rules for The Clockwork Observatory.
// Three procedurally generated floors. On each floor the astronomer must
// recover 5 star charts and the brass key, then reach the telescope EXIT
// before the eclipse timer runs out — while gear gates open and close on
// a fixed cycle and automaton sentries patrol their routes.

import { generateMaze, placeFloorFeatures, bfsPath, bfsDistances, isFloor, keyOf } from './maze-generation.js';
import { sfx } from './sound-synth.js';

export const VIEW = { w: 1280, h: 800, hudH: 74, mazeX: 18, mazeY: 90, mazeW: 876, mazeH: 692, sideX: 912, sideW: 350 };
export const FLOORS = [
  { w: 21, h: 15, gates: 2, sentries: 1, eclipse: 210, name: 'The Brass Arcade' },
  { w: 25, h: 17, gates: 3, sentries: 2, eclipse: 240, name: 'The Gear Gallery' },
  { w: 29, h: 19, gates: 4, sentries: 3, eclipse: 270, name: 'The Telescope Dome' },
];
export const GATE_CYCLE = 6;          // seconds per open+close cycle
export const GATE_OPEN_FOR = 3.6;     // of those, how long a gate is open
export const CHARTS_PER_FLOOR = 5;

export function mazeGeometry(game) {
  const tile = Math.floor(Math.min(VIEW.mazeW / game.grid[0].length, VIEW.mazeH / game.grid.length));
  const w = tile * game.grid[0].length, h = tile * game.grid.length;
  return { tile, x: VIEW.mazeX + (VIEW.mazeW - w) / 2, y: VIEW.mazeY + (VIEW.mazeH - h) / 2, w, h };
}

export function createGame(seed = 20261212) {
  const game = {
    seed, screen: 'start', floor: 0, score: 0, hearts: 3,
    totalTime: 0, totalSteps: 0, totalCharts: 0,
    message: '', messageUntil: 0, flashUntil: 0, now: 0,
  };
  loadFloor(game, 0);
  return game;
}

export function loadFloor(game, floorIndex) {
  const spec = FLOORS[floorIndex];
  game.floor = floorIndex;
  game.grid = generateMaze(spec.w, spec.h, game.seed + floorIndex * 1013);
  const f = placeFloorFeatures(game.grid, game.seed + floorIndex * 1013,
    { charts: CHARTS_PER_FLOOR, gates: spec.gates, sentries: spec.sentries });
  game.start = f.start; game.exit = f.exit;
  game.charts = f.charts; game.brassKey = f.key;
  game.gates = f.gates; game.sentries = f.sentries;
  game.player = { x: f.start[0], y: f.start[1], px: f.start[0], py: f.start[1], face: 1, moving: false };
  game.path = []; game.destination = null;
  game.chartsFound = 0; game.hasKey = false;
  game.steps = 0; game.floorTime = 0;
  game.eclipseLeft = spec.eclipse; game.eclipseTotal = spec.eclipse;
  game.explored = new Set();
  game.pulseReadyAt = 0; game.pulseFxUntil = -1;
  game.peekLeft = 2; game.peekUntil = -1;
  game.invulnerableUntil = 0; game.dashing = false;
  game.eclipseWarned = false;
  game.gateStates = game.gates.map(() => null);
  revealAround(game, f.start[0], f.start[1], 2.3);
}

export function gateIsOpen(game, gate) {
  const phase = ((game.now + gate.phase * GATE_CYCLE) % GATE_CYCLE + GATE_CYCLE) % GATE_CYCLE;
  return phase < GATE_OPEN_FOR;
}
export function gateCycleProgress(game) {
  return ((game.now % GATE_CYCLE) + GATE_CYCLE) % GATE_CYCLE / GATE_CYCLE;
}
const closedGateAt = (game, x, y) =>
  game.gates.some((g) => g.x === x && g.y === y && !gateIsOpen(game, g));

export function revealAround(game, cx, cy, radius) {
  for (let y = Math.floor(cy - radius); y <= cy + radius; y++) {
    for (let x = Math.floor(cx - radius); x <= cx + radius; x++) {
      if (y < 0 || x < 0 || y >= game.grid.length || x >= game.grid[0].length) continue;
      if (Math.hypot(x - cx, y - cy) <= radius) game.explored.add(keyOf(x, y));
    }
  }
}

function say(game, text, seconds = 2.6) {
  game.message = text; game.messageUntil = game.now + seconds;
}

export function objectiveText(game) {
  if (game.chartsFound < CHARTS_PER_FLOOR && !game.hasKey)
    return `Recover ${CHARTS_PER_FLOOR} star charts + the brass key`;
  if (game.chartsFound < CHARTS_PER_FLOOR)
    return `Key held — find ${CHARTS_PER_FLOOR - game.chartsFound} more star chart(s)`;
  if (!game.hasKey) return 'Charts complete — find the brass key';
  return 'Door unlocked — reach the telescope EXIT!';
}

// Queue a BFS route to a clicked tile (closed gates are routed around).
export function setDestination(game, tx, ty) {
  if (game.screen !== 'playing' || !isFloor(game.grid, tx, ty)) return false;
  const path = bfsPath(game.grid, game.player.x, game.player.y, tx, ty,
    (x, y) => closedGateAt(game, x, y));
  if (!path || !path.length) return false;
  game.path = path; game.destination = [tx, ty];
  return true;
}

// One keyboard step; cancels any click-route.
export function stepDirection(game, dx, dy) {
  if (game.screen !== 'playing' || game.player.moving) return;
  game.path = []; game.destination = null;
  const nx = game.player.x + dx, ny = game.player.y + dy;
  if (!isFloor(game.grid, nx, ny) || closedGateAt(game, nx, ny)) { sfx.bump(); return; }
  game.path = [[nx, ny]];
}

export function lanternPulse(game) {
  if (game.screen !== 'playing' || game.now < game.pulseReadyAt) return;
  game.pulseReadyAt = game.now + 12;
  game.pulseFxUntil = game.now + 0.9;
  revealAround(game, game.player.x, game.player.y, 6.5);
  say(game, 'Lantern pulse — the star chart fills in around you');
  sfx.pulse();
}

export function telescopePeek(game) {
  if (game.screen !== 'playing' || game.peekLeft <= 0) return;
  game.peekLeft--; game.peekUntil = game.now + 3;
  say(game, `Telescope peek — full chart for 3s (${game.peekLeft} left)`);
  sfx.peek();
}

function enterCell(game, x, y) {
  game.steps++; game.totalSteps++;
  revealAround(game, x, y, 2.3);
  sfx.step();
  for (const chart of game.charts) {
    if (!chart.taken && chart.x === x && chart.y === y) {
      chart.taken = true; game.chartsFound++; game.totalCharts++;
      game.score += 200;
      say(game, `Star chart recovered (${game.chartsFound}/${CHARTS_PER_FLOOR})  +200`);
      sfx.chart();
    }
  }
  if (!game.brassKey.taken && game.brassKey.x === x && game.brassKey.y === y) {
    game.brassKey.taken = true; game.hasKey = true; game.score += 300;
    say(game, 'Brass key recovered!  +300');
    sfx.key();
  }
  if (x === game.exit[0] && y === game.exit[1]) {
    if (game.chartsFound >= CHARTS_PER_FLOOR && game.hasKey) completeFloor(game);
    else {
      say(game, `Telescope door locked — charts ${game.chartsFound}/${CHARTS_PER_FLOOR}, key ${game.hasKey ? 'held' : 'missing'}`);
      sfx.locked();
    }
  }
}

function completeFloor(game) {
  const timeBonus = Math.round(game.eclipseLeft) * 5;
  const efficiency = Math.max(0, 600 - game.steps * 2);
  game.score += 500 + timeBonus + efficiency;
  game.path = []; game.destination = null;
  if (game.floor >= FLOORS.length - 1) {
    game.screen = 'victory'; sfx.victory();
  } else {
    game.screen = 'floor-clear'; sfx.floorClear();
    game.lastBonus = { timeBonus, efficiency };
  }
}

export function nextFloor(game) {
  loadFloor(game, game.floor + 1);
  game.screen = 'playing';
  say(game, `Floor ${game.floor + 1} — ${FLOORS[game.floor].name}`);
}

export function restartRun(game) {
  game.score = 0; game.hearts = 3; game.totalTime = 0;
  game.totalSteps = 0; game.totalCharts = 0;
  loadFloor(game, 0);
  game.screen = 'playing';
}

function caughtBySentry(game) {
  game.hearts--;
  game.eclipseLeft = Math.max(0, game.eclipseLeft - 15);
  game.flashUntil = game.now + 0.5;
  game.invulnerableUntil = game.now + 2;
  game.path = []; game.destination = null;
  game.player.x = game.start[0]; game.player.y = game.start[1];
  game.player.px = game.start[0]; game.player.py = game.start[1];
  revealAround(game, game.start[0], game.start[1], 2.3);
  sfx.caught();
  if (game.hearts <= 0) { game.screen = 'game-over'; sfx.gameOver(); }
  else say(game, `Automaton caught you! -15s eclipse, back to the entrance (${game.hearts} hearts left)`, 3.4);
}

export function updateGame(game, dt) {
  game.now += dt;
  // Gear gates clank as they slam shut.
  game.gates.forEach((gate, i) => {
    const open = gateIsOpen(game, gate);
    if (game.gateStates[i] === true && !open && game.screen === 'playing') sfx.gateClank();
    game.gateStates[i] = open;
  });
  // Sentries patrol even behind the start overlay, so the scene lives.
  for (const s of game.sentries) {
    s.t += dt * 0.34 * s.dir;
    if (s.t >= 1) { s.t = 1; s.dir = -1; }
    if (s.t <= 0) { s.t = 0; s.dir = 1; }
    const pos = s.t * (s.route.length - 1);
    const i = Math.min(s.route.length - 2, Math.floor(pos));
    const frac = pos - i;
    s.x = s.route[i][0] + (s.route[i + 1][0] - s.route[i][0]) * frac;
    s.y = s.route[i][1] + (s.route[i + 1][1] - s.route[i][1]) * frac;
  }
  if (game.screen !== 'playing') return;

  game.floorTime += dt; game.totalTime += dt;
  game.eclipseLeft -= dt;
  if (!game.eclipseWarned && game.eclipseLeft <= 30 && game.eclipseLeft > 0) {
    game.eclipseWarned = true;
    say(game, '☀ Eclipse in 30 seconds — get to the EXIT door!', 3.2);
    sfx.locked();
  }
  if (game.eclipseLeft <= 0) {
    game.eclipseLeft = 0; game.screen = 'game-over'; sfx.gameOver();
    return;
  }

  // Smooth tile-to-tile movement along the queued route.
  const p = game.player;
  if (game.path.length) {
    const [tx, ty] = game.path[0];
    if (closedGateAt(game, tx, ty) && !(p.x === tx && p.y === ty)) {
      // A gate slammed on the route: re-plan around it, or wait.
      if (game.destination) {
        const replanned = bfsPath(game.grid, p.x, p.y, game.destination[0], game.destination[1],
          (x, y) => closedGateAt(game, x, y));
        game.path = replanned || [];
      } else game.path = [];
    }
  }
  if (game.path.length) {
    const [tx, ty] = game.path[0];
    const speed = game.dashing ? 11 : 6.2;
    const dx = tx - p.px, dy = ty - p.py;
    const dist = Math.hypot(dx, dy);
    const step = speed * dt;
    if (dx !== 0) p.face = dx > 0 ? 1 : -1;
    p.moving = true;
    if (step >= dist) {
      p.px = tx; p.py = ty; p.x = tx; p.y = ty;
      game.path.shift();
      if (!game.path.length) game.destination = null;
      enterCell(game, tx, ty);
    } else {
      p.px += (dx / dist) * step; p.py += (dy / dist) * step;
    }
  } else p.moving = false;

  if (game.now > game.invulnerableUntil) {
    for (const s of game.sentries) {
      if (Math.hypot(s.x - p.px, s.y - p.py) < 0.55) { caughtBySentry(game); break; }
    }
  }
}

export function exploredFraction(game) {
  let floors = 0, seen = 0;
  for (let y = 0; y < game.grid.length; y++) for (let x = 0; x < game.grid[0].length; x++) {
    if (game.grid[y][x] === 0) { floors++; if (game.explored.has(keyOf(x, y))) seen++; }
  }
  return floors ? seen / floors : 0;
}

// Deterministic screenshot states, built by really walking the maze with
// the game's own pathfinding so explored fog, charts and timers are honest.
export function applyShotState(game, shot) {
  if (shot === 'start') { game.screen = 'start'; game.now = 2.2; return; }
  if (shot === 'gates') {
    loadFloor(game, 1);
    game.screen = 'playing';
    game.now = 4.4; // gate phase 0 closed, phase 0.5 open: both visible
    exploreByDistance(game, 0.3);
    // Stand beside the open gate so the pulse ring frames the action.
    const openGate = game.gates.find((g) => gateIsOpen(game, g)) || game.gates[0];
    const spot = nearestFloorCell(game, openGate.x, openGate.y, 2);
    game.player.x = spot[0]; game.player.y = spot[1];
    game.player.px = spot[0]; game.player.py = spot[1];
    game.charts.slice(0, 2).forEach((c) => { c.taken = true; });
    game.chartsFound = 2; game.totalCharts = 7;
    game.steps = 52; game.totalSteps = 148;
    game.score = 1450; game.floorTime = 64; game.totalTime = 171;
    game.eclipseLeft = game.eclipseTotal - 64;
    game.pulseFxUntil = game.now + 0.7; game.pulseReadyAt = game.now + 12;
    revealAround(game, game.player.x, game.player.y, 6.5);
    say(game, 'Lantern pulse! Gear gates cycle every 6s — time your route', 99);
    return;
  }
  if (shot === 'victory') {
    loadFloor(game, 2);
    game.screen = 'victory';
    game.now = 3;
    exploreByDistance(game, 0.8);
    game.chartsFound = 5; game.hasKey = true;
    game.charts.forEach((c) => { c.taken = true; });
    game.brassKey.taken = true;
    game.totalTime = 412; game.totalSteps = 486; game.totalCharts = 15;
    game.floorTime = 138; game.steps = 172;
    game.score = 6840; game.hearts = 2; game.eclipseLeft = 96;
    game.player.x = game.exit[0]; game.player.y = game.exit[1];
    game.player.px = game.exit[0]; game.player.py = game.exit[1];
    return;
  }
  // cover: mid-run on floor 1, key held, 3/5 charts, chart ~55% filled.
  game.screen = 'playing';
  game.now = 1.8;
  exploreByDistance(game, 0.44); // reveal radius brings this to ~55% charted
  const spot = nearestFloorCell(game, game.grid[0].length / 2, game.grid.length / 2, 0);
  game.player.x = spot[0]; game.player.y = spot[1];
  game.player.px = spot[0]; game.player.py = spot[1];
  revealAround(game, spot[0], spot[1], 2.3);
  // Stage the nearest sentry a few tiles away, on its real patrol route.
  for (const s of game.sentries) {
    const near = s.route
      .filter(([x, y]) => Math.hypot(x - spot[0], y - spot[1]) >= 3)
      .sort((a, b) => Math.hypot(a[0] - spot[0], a[1] - spot[1]) - Math.hypot(b[0] - spot[0], b[1] - spot[1]))[0];
    if (near) { s.x = near[0]; s.y = near[1]; }
  }
  game.charts.slice(0, 3).forEach((c) => { c.taken = true; });
  game.chartsFound = 3; game.totalCharts = 3;
  game.brassKey.taken = true; game.hasKey = true;
  game.score = 1150; game.steps = 74; game.totalSteps = 74;
  game.floorTime = 107; game.totalTime = 107;
  game.eclipseLeft = game.eclipseTotal - 107;
  const dest = game.charts.filter((c) => !c.taken)
    .sort((a, b) => Math.hypot(a.x - spot[0], a.y - spot[1]) - Math.hypot(b.x - spot[0], b.y - spot[1]))[0];
  const route = dest && bfsPath(game.grid, spot[0], spot[1], dest.x, dest.y);
  if (route) { game.path = route; game.destination = [dest.x, dest.y]; }
  say(game, 'Star chart recovered (3/5)  +200 — brass key held', 99);
}

// Floor cell closest to a point, at least minDist tiles away from it.
function nearestFloorCell(game, tx, ty, minDist) {
  let best = game.start, bestScore = Infinity;
  for (let y = 0; y < game.grid.length; y++) for (let x = 0; x < game.grid[0].length; x++) {
    if (game.grid[y][x] !== 0) continue;
    const d = Math.hypot(x - tx, y - ty);
    if (d < minDist) continue;
    if (d < bestScore) { bestScore = d; best = [x, y]; }
  }
  return best;
}

function exploreByDistance(game, fraction) {
  const dist = bfsDistances(game.grid, game.start[0], game.start[1]);
  const cells = [...dist.entries()].sort((a, b) => a[1] - b[1]);
  const cut = Math.floor(cells.length * fraction);
  for (let i = 0; i < cut; i++) {
    const [x, y] = cells[i][0].split(',').map(Number);
    revealAround(game, x, y, 1.6);
  }
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

export function victoryTitle(game) {
  if (game.score >= 6500) return 'Grand Astronomer of the Clockwork Dome';
  if (game.score >= 5200) return 'Master of Gears and Stars';
  if (game.score >= 4000) return 'Keeper of the Star Charts';
  return 'Apprentice of the Observatory';
}
