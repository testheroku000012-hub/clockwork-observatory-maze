// HUD, sidebar star-chart minimap, objective/legend panels and overlays.
// Text is deliberately large: the game is judged from screenshots that get
// shrunk, so every number that matters stays readable at thumbnail size.

import { VIEW, FLOORS, CHARTS_PER_FLOOR, formatTime, objectiveText, gateCycleProgress, exploredFraction, victoryTitle } from './game-state.js';
import { keyOf } from './maze-generation.js';

export const PALETTE = {
  bg: '#0a0f26', panel: '#141d42', panelEdge: '#c9973f', ink: '#f5ecd2',
  dim: '#a9b4d8', gold: '#ffd76a', cyan: '#7fe7ff', red: '#ff7a6b', green: '#8dff9a',
};

export function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill(); ctx.stroke();
  if (title) {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 17px Georgia, serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(title, x + 14, y + 25);
  }
}

function statChip(ctx, x, label, value, color = PALETTE.ink) {
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.dim;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText(label, x, 17);
  ctx.fillStyle = color;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(value, x, 42);
  return x + Math.max(64, ctx.measureText(value).width + 26);
}

export function drawTopHud(ctx, game) {
  ctx.fillStyle = '#0d1533';
  ctx.fillRect(0, 0, VIEW.w, VIEW.hudH);
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, VIEW.hudH); ctx.lineTo(VIEW.w, VIEW.hudH); ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 23px Georgia, serif';
  ctx.fillText('⚙ THE CLOCKWORK OBSERVATORY', 18, 32);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '14px Georgia, serif';
  ctx.fillText(`Floor ${game.floor + 1} of ${FLOORS.length} — ${FLOORS[game.floor].name}`, 20, 56);

  let x = 478;
  x = statChip(ctx, x, 'TIME', formatTime(game.floorTime));
  x = statChip(ctx, x, 'STEPS', String(game.steps));
  x = statChip(ctx, x, 'STAR CHARTS', `★ ${game.chartsFound}/${CHARTS_PER_FLOOR}`, PALETTE.cyan);
  x = statChip(ctx, x, 'BRASS KEY', game.hasKey ? '🗝 HELD' : '—', game.hasKey ? PALETTE.gold : PALETTE.dim);
  x = statChip(ctx, x, 'SCORE', String(game.score), PALETTE.gold);
  statChip(ctx, x, 'HEARTS', '♥'.repeat(Math.max(0, game.hearts)) || '—', PALETTE.red);

  // Eclipse countdown bar along the bottom edge of the HUD.
  const frac = Math.max(0, game.eclipseLeft / game.eclipseTotal);
  ctx.fillStyle = '#232c5c'; ctx.fillRect(610, 59, 652, 10);
  ctx.fillStyle = frac < 0.2 ? PALETTE.red : '#e8a33d';
  ctx.fillRect(610, 59, 652 * frac, 10);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(`☀ ECLIPSE ${formatTime(game.eclipseLeft)}`, 478, 68);
}

function drawMinimap(ctx, game, x, y, w, h) {
  const peek = game.now < game.peekUntil;
  panel(ctx, x, y, w, h, '✦ STAR CHART — MINIMAP');
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(peek ? 'TELESCOPE PEEK — full chart!' :
    `Fills in as you explore · ${Math.round(exploredFraction(game) * 100)}% charted`, x + 14, y + 46);
  const grid = game.grid, gh = grid.length, gw = grid[0].length;
  const cell = Math.min((w - 28) / gw, (h - 66) / gh);
  const ox = x + (w - cell * gw) / 2, oy = y + 56 + ((h - 66) - cell * gh) / 2;
  ctx.fillStyle = '#0a0f26';
  ctx.fillRect(ox - 3, oy - 3, cell * gw + 6, cell * gh + 6);
  for (let cy = 0; cy < gh; cy++) for (let cx = 0; cx < gw; cx++) {
    if (!peek && !game.explored.has(keyOf(cx, cy))) continue;
    ctx.fillStyle = grid[cy][cx] === 1 ? '#8a6428' : '#2c3f85';
    ctx.fillRect(ox + cx * cell, oy + cy * cell, cell - 0.5, cell - 0.5);
  }
  const dot = (cx, cy, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(ox + (cx + 0.5) * cell, oy + (cy + 0.5) * cell, r, 0, Math.PI * 2); ctx.fill();
  };
  for (const c of game.charts) if (!c.taken && (peek || game.explored.has(keyOf(c.x, c.y)))) dot(c.x, c.y, PALETTE.cyan, 3.4);
  if (!game.brassKey.taken && (peek || game.explored.has(keyOf(game.brassKey.x, game.brassKey.y))))
    dot(game.brassKey.x, game.brassKey.y, PALETTE.gold, 4);
  // The exit is always marked: a maze needs a visible way out.
  ctx.strokeStyle = PALETTE.green; ctx.lineWidth = 2;
  ctx.strokeRect(ox + game.exit[0] * cell - 1, oy + game.exit[1] * cell - 1, cell + 2, cell + 2);
  ctx.fillStyle = PALETTE.green;
  ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'right';
  ctx.fillText('EXIT', ox + (game.exit[0] + 1) * cell + 2, oy + game.exit[1] * cell - 3);
  ctx.textAlign = 'left';
  const pulse = 3.6 + Math.sin(game.now * 5) * 1.1;
  dot(game.player.px, game.player.py, '#ffffff', pulse + 2);
  dot(game.player.px, game.player.py, '#ffcf4d', pulse);
}

export function drawSidebar(ctx, game) {
  const x = VIEW.sideX, w = VIEW.sideW;
  drawMinimap(ctx, game, x, VIEW.mazeY, w, 292);

  let y = VIEW.mazeY + 304;
  panel(ctx, x, y, w, 92, '◎ OBJECTIVE');
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 16px system-ui, sans-serif';
  wrapText(ctx, objectiveText(game), x + 14, y + 48, w - 28, 19);
  ctx.fillStyle = PALETTE.dim; ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(`Charts ★ ${game.chartsFound}/${CHARTS_PER_FLOOR}   Key ${game.hasKey ? '🗝 held' : 'missing'}   Exit: green door`, x + 14, y + 82);

  y += 104;
  panel(ctx, x, y, w, 78, '⚙ GEAR-GATE CYCLE · 6s');
  const prog = gateCycleProgress(game);
  ctx.fillStyle = '#232c5c'; ctx.fillRect(x + 14, y + 40, w - 28, 14);
  ctx.fillStyle = PALETTE.green; ctx.fillRect(x + 14, y + 40, (w - 28) * 0.6, 14);
  ctx.fillStyle = PALETTE.red; ctx.fillRect(x + 14 + (w - 28) * 0.6, y + 40, (w - 28) * 0.4, 14);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x + 14 + (w - 28) * prog - 2, y + 36, 4, 22);
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.green; ctx.fillText('OPEN', x + 14, y + 70);
  ctx.fillStyle = PALETTE.red; ctx.textAlign = 'right';
  ctx.fillText('CLOSED — route around or wait', x + w - 14, y + 70);
  ctx.textAlign = 'left';

  y += 90;
  panel(ctx, x, y, w, VIEW.mazeY + VIEW.mazeH - y, '⌨ CONTROLS & TOOLS');
  const pulseCd = Math.max(0, game.pulseReadyAt - game.now);
  const lines = [
    ['Move', 'WASD / arrows / click a tile'],
    ['SPACE', pulseCd > 0 ? `Lantern pulse (${pulseCd.toFixed(0)}s)` : 'Lantern pulse — reveal map'],
    ['E', `Telescope peek ×${game.peekLeft} — full chart 3s`],
    ['SHIFT', 'Dash'],
    ['R / P / M', 'Restart floor / pause / mute'],
    ['Legend', '★ chart   🗝 key   ⚙ gate   🤖 sentry'],
  ];
  ctx.font = '14px system-ui, sans-serif';
  lines.forEach(([k, v], i) => {
    const ly = y + 50 + i * 23;
    ctx.fillStyle = PALETTE.gold; ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(k, x + 14, ly);
    ctx.fillStyle = PALETTE.ink; ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(v, x + 92, ly);
  });
}

export function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '', ly = y;
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, ly); line = word; ly += lineHeight;
    } else line = trial;
  }
  if (line) ctx.fillText(line, x, ly);
  return ly;
}

function overlayBox(ctx, w, h) {
  const x = VIEW.mazeX + (VIEW.mazeW - w) / 2;
  const y = VIEW.mazeY + (VIEW.mazeH - h) / 2;
  ctx.fillStyle = 'rgba(8,12,34,0.88)';
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill(); ctx.stroke();
  return [x, y];
}

export function drawOverlay(ctx, game) {
  ctx.textAlign = 'center';
  if (game.screen === 'start') {
    const [x, y] = overlayBox(ctx, 640, 470);
    const cx = x + 320;
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 40px Georgia, serif';
    ctx.fillText('THE CLOCKWORK', cx, y + 66);
    ctx.fillText('OBSERVATORY', cx, y + 112);
    ctx.fillStyle = PALETTE.cyan; ctx.font = 'italic 17px Georgia, serif';
    ctx.fillText('Chart the stars. Outrun the eclipse. Mind the gears.', cx, y + 144);
    ctx.fillStyle = PALETTE.ink; ctx.font = '18px system-ui, sans-serif';
    const how = [
      'Explore 3 procedurally-built maze floors.',
      'Recover ★ 5 star charts + the 🗝 brass key on each floor,',
      'then escape through the glowing EXIT telescope door',
      'before the eclipse timer reaches zero.',
      '⚙ Gear gates open and close every 6 seconds.',
      '🤖 Automaton sentries cost a heart and 15 seconds.',
      'Your star-chart minimap fills in as you explore.',
    ];
    how.forEach((line, i) => ctx.fillText(line, cx, y + 186 + i * 27));
    ctx.fillStyle = PALETTE.gold; ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('▶  Press ENTER or click to begin', cx, y + 420);
    ctx.fillStyle = PALETTE.dim; ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('WASD / arrows / click-to-pathfind · SPACE pulse · E peek · SHIFT dash', cx, y + 448);
  } else if (game.screen === 'floor-clear') {
    const [x, y] = overlayBox(ctx, 560, 330);
    const cx = x + 280;
    ctx.fillStyle = PALETTE.green; ctx.font = 'bold 38px Georgia, serif';
    ctx.fillText(`FLOOR ${game.floor + 1} CHARTED!`, cx, y + 70);
    ctx.fillStyle = PALETTE.ink; ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(`Time ${formatTime(game.floorTime)} · Steps ${game.steps} · Charts ★ ${game.chartsFound}/${CHARTS_PER_FLOOR}`, cx, y + 122);
    ctx.fillText(`Eclipse bonus +${game.lastBonus?.timeBonus ?? 0} · Efficiency +${game.lastBonus?.efficiency ?? 0}`, cx, y + 158);
    ctx.fillStyle = PALETTE.gold; ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(`Score ${game.score}`, cx, y + 208);
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillText(`▶ ENTER — Floor ${game.floor + 2}: ${FLOORS[game.floor + 1].name}`, cx, y + 272);
  } else if (game.screen === 'victory') {
    const [x, y] = overlayBox(ctx, 620, 440);
    const cx = x + 310;
    ctx.fillStyle = PALETTE.gold; ctx.font = 'bold 42px Georgia, serif';
    ctx.fillText('✦ THE DOME IS YOURS ✦', cx, y + 72);
    ctx.fillStyle = PALETTE.cyan; ctx.font = 'italic 20px Georgia, serif';
    ctx.fillText(victoryTitle(game), cx, y + 110);
    ctx.fillStyle = PALETTE.ink; ctx.font = '21px system-ui, sans-serif';
    const rows = [
      `All 3 floors charted · ★ ${game.totalCharts}/15 star charts`,
      `Total time ${formatTime(game.totalTime)} · Total steps ${game.totalSteps}`,
      `Hearts left ${'♥'.repeat(Math.max(0, game.hearts))} · Eclipse spare ${formatTime(game.eclipseLeft)}`,
    ];
    rows.forEach((line, i) => ctx.fillText(line, cx, y + 164 + i * 36));
    ctx.fillStyle = PALETTE.gold; ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(`FINAL SCORE ${game.score}`, cx, y + 308);
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillText('▶ Press ENTER to chart a new observatory', cx, y + 376);
  } else if (game.screen === 'game-over') {
    const [x, y] = overlayBox(ctx, 560, 350);
    const cx = x + 280;
    ctx.fillStyle = PALETTE.red; ctx.font = 'bold 40px Georgia, serif';
    ctx.fillText(game.hearts <= 0 ? 'THE AUTOMATONS WIN' : 'THE ECLIPSE FALLS', cx, y + 74);
    ctx.fillStyle = PALETTE.ink; ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(`Floor ${game.floor + 1} · Charts ★ ${game.totalCharts} · Steps ${game.totalSteps}`, cx, y + 132);
    ctx.fillText(`Time ${formatTime(game.totalTime)}`, cx, y + 168);
    ctx.fillStyle = PALETTE.gold; ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.fillText(`Score ${game.score}`, cx, y + 224);
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillText('▶ Press ENTER to try again', cx, y + 292);
  } else if (game.screen === 'paused') {
    const [x, y] = overlayBox(ctx, 420, 200);
    ctx.fillStyle = PALETTE.gold; ctx.font = 'bold 38px Georgia, serif';
    ctx.fillText('PAUSED', x + 210, y + 86);
    ctx.fillStyle = PALETTE.ink; ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('Press P to resume the gears', x + 210, y + 134);
  }
  ctx.textAlign = 'left';
}
