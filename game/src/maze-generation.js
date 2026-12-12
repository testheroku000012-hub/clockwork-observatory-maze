// Seeded procedural maze generation for The Clockwork Observatory.
// Recursive-backtracker carving on an odd grid, then a few walls are
// knocked through so the observatory has loops: gear gates can block a
// corridor without ever sealing the only route to the telescope door.

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function nextRandom() {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export const keyOf = (x, y) => x + ',' + y;
export const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function generateMaze(width, height, seed) {
  const rng = makeRng(seed);
  const grid = Array.from({ length: height }, () => Array(width).fill(1));
  const stack = [[1, 1]];
  grid[1][1] = 0;
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = [];
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx * 2, ny = cy + dy * 2;
      if (nx > 0 && ny > 0 && nx < width - 1 && ny < height - 1 && grid[ny][nx] === 1) {
        options.push([nx, ny, dx, dy]);
      }
    }
    if (!options.length) { stack.pop(); continue; }
    const [nx, ny, dx, dy] = options[Math.floor(rng() * options.length)];
    grid[cy + dy][cx + dx] = 0;
    grid[ny][nx] = 0;
    stack.push([nx, ny]);
  }
  // Knock loop holes: interior walls with floor on both opposite sides.
  const loops = Math.floor(width * height * 0.045);
  for (let i = 0; i < loops * 6; i++) {
    const x = 1 + Math.floor(rng() * (width - 2));
    const y = 1 + Math.floor(rng() * (height - 2));
    if (grid[y][x] !== 1) continue;
    const horiz = grid[y][x - 1] === 0 && grid[y][x + 1] === 0;
    const vert = grid[y - 1][x] === 0 && grid[y + 1][x] === 0;
    if (horiz || vert) grid[y][x] = 0;
  }
  return grid;
}

export function isFloor(grid, x, y) {
  return y >= 0 && x >= 0 && y < grid.length && x < grid[0].length && grid[y][x] === 0;
}

// Breadth-first distances over floor cells; blocked(x,y) may veto a cell
// (a closed gear gate). Returns a Map of "x,y" -> distance.
export function bfsDistances(grid, sx, sy, blocked = () => false) {
  const dist = new Map([[keyOf(sx, sy), 0]]);
  const queue = [[sx, sy]];
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    const d = dist.get(keyOf(x, y));
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (!isFloor(grid, nx, ny) || dist.has(keyOf(nx, ny))) continue;
      if (blocked(nx, ny) && !(nx === sx && ny === sy)) continue;
      dist.set(keyOf(nx, ny), d + 1);
      queue.push([nx, ny]);
    }
  }
  return dist;
}

// Shortest path (list of [x,y] excluding the start) or null.
export function bfsPath(grid, sx, sy, tx, ty, blocked = () => false) {
  if (!isFloor(grid, tx, ty)) return null;
  const prev = new Map([[keyOf(sx, sy), null]]);
  const queue = [[sx, sy]];
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    if (x === tx && y === ty) break;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (!isFloor(grid, nx, ny) || prev.has(keyOf(nx, ny))) continue;
      if (blocked(nx, ny) && !(nx === tx && ny === ty)) continue;
      prev.set(keyOf(nx, ny), [x, y]);
      queue.push([nx, ny]);
    }
  }
  if (!prev.has(keyOf(tx, ty))) return null;
  const path = [];
  let cur = [tx, ty];
  while (cur && !(cur[0] === sx && cur[1] === sy)) {
    path.push(cur);
    cur = prev.get(keyOf(cur[0], cur[1]));
  }
  return path.reverse();
}

function shuffled(list, rng) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Pick spread-out floor cells far from the start: star charts, the brass
// key, gear-gate corridors and automaton patrol anchors.
export function placeFloorFeatures(grid, seed, counts) {
  const rng = makeRng(seed * 7919 + 13);
  const height = grid.length, width = grid[0].length;
  const start = [1, 1], exit = [width - 2, height - 2];
  const dist = bfsDistances(grid, start[0], start[1]);
  const maxDist = Math.max(...dist.values());
  const taken = new Set([keyOf(...start), keyOf(...exit)]);
  const degree = (x, y) => DIRS.filter(([dx, dy]) => isFloor(grid, x + dx, y + dy)).length;

  const farCells = [];
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
    if (grid[y][x] === 0 && dist.get(keyOf(x, y)) > maxDist * 0.22) farCells.push([x, y]);
  }
  const spreadPick = (pool, n, minGap) => {
    const picked = [];
    for (const [x, y] of shuffled(pool, rng)) {
      if (picked.length >= n) break;
      if (taken.has(keyOf(x, y))) continue;
      if (picked.some(([px, py]) => Math.abs(px - x) + Math.abs(py - y) < minGap)) continue;
      picked.push([x, y]); taken.add(keyOf(x, y));
    }
    return picked;
  };

  const charts = spreadPick(farCells, counts.charts, 5).map(([x, y]) => ({ x, y, taken: false }));
  const keyCell = spreadPick(farCells.filter(([x, y]) => dist.get(keyOf(x, y)) > maxDist * 0.45), 1, 0)[0]
    || spreadPick(farCells, 1, 0)[0];
  // Gear gates sit in two-way corridors so a closed gate visibly plugs a passage.
  const corridors = farCells.filter(([x, y]) => degree(x, y) === 2);
  const gates = spreadPick(corridors, counts.gates, 6)
    .map(([x, y], i) => ({ x, y, phase: i * 0.5 }));
  // Sentries patrol between two anchors joined by a real maze path.
  const sentries = [];
  for (const [x, y] of spreadPick(farCells, counts.sentries, 8)) {
    const fromHere = bfsDistances(grid, x, y);
    const anchors = [...fromHere.entries()]
      .filter(([k, d]) => d >= 7 && d <= 13)
      .map(([k]) => k.split(',').map(Number));
    if (!anchors.length) continue;
    const [ax, ay] = anchors[Math.floor(rng() * anchors.length)];
    const route = bfsPath(grid, x, y, ax, ay);
    if (route && route.length >= 6) {
      sentries.push({ route: [[x, y], ...route], leg: 0, t: rng(), dir: 1, x, y });
    }
  }
  return { start, exit, charts, key: { x: keyCell[0], y: keyCell[1], taken: false }, gates, sentries };
}
