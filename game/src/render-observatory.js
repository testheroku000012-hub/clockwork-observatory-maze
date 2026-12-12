// Canvas rendering of the observatory maze itself: brass-and-pipe walls
// with turning gears, a starfield floor that lights up with constellation
// lines where you have explored, the lantern-carrying astronomer, gear
// gates, automaton sentries and the glowing telescope EXIT door.

import { VIEW, mazeGeometry, gateIsOpen } from './game-state.js';
import { keyOf } from './maze-generation.js';
import { PALETTE, drawTopHud, drawSidebar, drawOverlay } from './render-hud.js';

const hash2 = (x, y) => {
  let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
};

function drawGear(ctx, cx, cy, r, angle, color) {
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(angle);
  ctx.fillStyle = color;
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-r * 0.18, -r * 1.18, r * 0.36, r * 0.42);
  }
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.globalCompositeOperation = 'source-over';
}

function drawTiles(ctx, game, geo) {
  const { tile } = geo;
  for (let y = 0; y < game.grid.length; y++) for (let x = 0; x < game.grid[0].length; x++) {
    const px = geo.x + x * tile, py = geo.y + y * tile;
    const explored = game.explored.has(keyOf(x, y));
    if (game.grid[y][x] === 0) {
      // Night-sky floor; explored tiles burn brighter.
      const shade = hash2(x, y) * 14;
      ctx.fillStyle = explored
        ? `rgb(${34 + shade},${48 + shade},${110 + shade})`
        : `rgb(${17 + shade / 2},${24 + shade / 2},${58 + shade / 2})`;
      ctx.fillRect(px, py, tile, tile);
      // Deterministic stars.
      for (let i = 0; i < 3; i++) {
        const sx = px + hash2(x * 3 + i, y) * tile;
        const sy = py + hash2(x, y * 3 + i) * tile;
        ctx.fillStyle = explored ? 'rgba(210,230,255,0.9)' : 'rgba(150,170,220,0.45)';
        ctx.fillRect(sx, sy, 2, 2);
      }
    } else {
      // Brass machinery wall with a lit top edge and rivets.
      const grad = ctx.createLinearGradient(px, py, px, py + tile);
      grad.addColorStop(0, explored ? '#7d5a24' : '#4e3a1a');
      grad.addColorStop(0.25, explored ? '#5e421a' : '#3a2b12');
      grad.addColorStop(1, '#241806');
      ctx.fillStyle = grad;
      ctx.fillRect(px, py, tile, tile);
      ctx.fillStyle = explored ? 'rgba(255,205,110,0.55)' : 'rgba(200,150,70,0.3)';
      ctx.fillRect(px, py, tile, 3);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(px, py + tile - 3, tile, 3);
      if (hash2(x + 99, y + 7) < 0.16) {
        drawGear(ctx, px + tile / 2, py + tile / 2, tile * 0.3,
          game.now * (hash2(x, y) > 0.5 ? 0.7 : -0.7) + hash2(x, y) * 6,
          explored ? 'rgba(232,178,84,0.85)' : 'rgba(160,118,52,0.6)');
      } else if (hash2(x + 5, y + 51) < 0.3) {
        // Pipe segment across the wall block.
        ctx.strokeStyle = explored ? 'rgba(190,140,64,0.8)' : 'rgba(130,95,45,0.55)';
        ctx.lineWidth = Math.max(3, tile * 0.16);
        ctx.beginPath();
        ctx.moveTo(px, py + tile / 2); ctx.lineTo(px + tile, py + tile / 2);
        ctx.stroke();
      }
    }
  }
  // Constellation lines joining explored floor tiles.
  ctx.strokeStyle = 'rgba(127,231,255,0.35)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let y = 0; y < game.grid.length; y++) for (let x = 0; x < game.grid[0].length; x++) {
    if (game.grid[y][x] !== 0 || !game.explored.has(keyOf(x, y))) continue;
    const cx = geo.x + (x + 0.5) * tile, cy = geo.y + (y + 0.5) * tile;
    if (x + 1 < game.grid[0].length && game.grid[y][x + 1] === 0 && game.explored.has(keyOf(x + 1, y))) {
      ctx.moveTo(cx, cy); ctx.lineTo(cx + tile, cy);
    }
    if (y + 1 < game.grid.length && game.grid[y + 1][x] === 0 && game.explored.has(keyOf(x, y + 1))) {
      ctx.moveTo(cx, cy); ctx.lineTo(cx, cy + tile);
    }
  }
  ctx.stroke();
}

function drawRoute(ctx, game, geo) {
  if (!game.path.length) return;
  for (const [x, y] of game.path) {
    ctx.fillStyle = '#ffd76a';
    ctx.strokeStyle = 'rgba(20,14,0,0.85)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(geo.x + (x + 0.5) * geo.tile, geo.y + (y + 0.5) * geo.tile, 4.6, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  if (game.destination) {
    const [x, y] = game.destination;
    ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 2.5;
    ctx.strokeRect(geo.x + x * geo.tile + 3, geo.y + y * geo.tile + 3, geo.tile - 6, geo.tile - 6);
  }
}

function drawExitDoor(ctx, game, geo) {
  const [ex, ey] = game.exit;
  const px = geo.x + ex * geo.tile, py = geo.y + ey * geo.tile, t = geo.tile;
  const unlocked = game.chartsFound >= 5 && game.hasKey;
  const pulse = 0.55 + Math.sin(game.now * 4) * 0.3;
  const glow = ctx.createRadialGradient(px + t / 2, py + t / 2, 2, px + t / 2, py + t / 2, t * 1.5);
  glow.addColorStop(0, unlocked ? `rgba(141,255,154,${pulse})` : `rgba(255,190,90,${pulse * 0.8})`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - t, py - t, t * 3, t * 3);
  // Arched telescope door.
  ctx.fillStyle = unlocked ? '#14532d' : '#3d2c10';
  ctx.strokeStyle = unlocked ? PALETTE.green : PALETTE.gold;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(px + 4, py + t - 2);
  ctx.lineTo(px + 4, py + t * 0.42);
  ctx.arc(px + t / 2, py + t * 0.42, t / 2 - 4, Math.PI, 0);
  ctx.lineTo(px + t - 4, py + t - 2);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.font = `${Math.max(14, t * 0.5)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('🔭', px + t / 2, py + t * 0.78);
  ctx.fillStyle = unlocked ? PALETTE.green : PALETTE.gold;
  ctx.font = `bold ${Math.max(13, t * 0.42)}px system-ui, sans-serif`;
  ctx.fillText('EXIT', px + t / 2, py - 5);
  ctx.textAlign = 'left';
}

function drawPickups(ctx, game, geo) {
  const t = geo.tile;
  ctx.textAlign = 'center';
  for (const chart of game.charts) {
    if (chart.taken) continue;
    const cx = geo.x + (chart.x + 0.5) * t, cy = geo.y + (chart.y + 0.5) * t;
    const bob = Math.sin(game.now * 3 + chart.x) * 2.5;
    ctx.fillStyle = 'rgba(127,231,255,0.25)';
    ctx.beginPath(); ctx.arc(cx, cy + bob, t * 0.44, 0, Math.PI * 2); ctx.fill();
    // Parchment star chart with a cyan star, drawn (emoji renders as a blob).
    ctx.save();
    ctx.translate(cx, cy + bob); ctx.rotate(-0.12);
    ctx.fillStyle = '#f3e2b3'; ctx.strokeStyle = '#8a6428'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(-t * 0.3, -t * 0.24, t * 0.6, t * 0.48, 4); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(90,110,180,0.8)'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-t * 0.2, t * 0.12); ctx.lineTo(-t * 0.05, -t * 0.05);
    ctx.lineTo(t * 0.1, t * 0.05); ctx.lineTo(t * 0.2, -t * 0.12);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#19b8d8';
    ctx.font = `bold ${Math.max(14, t * 0.5)}px system-ui, sans-serif`;
    ctx.fillText('★', cx, cy + bob + t * 0.1);
  }
  if (!game.brassKey.taken) {
    const cx = geo.x + (game.brassKey.x + 0.5) * t, cy = geo.y + (game.brassKey.y + 0.5) * t;
    const bob = Math.sin(game.now * 3.4) * 2.5;
    ctx.fillStyle = 'rgba(255,215,106,0.3)';
    ctx.beginPath(); ctx.arc(cx, cy + bob, t * 0.45, 0, Math.PI * 2); ctx.fill();
    // Drawn brass key: bow, shaft and teeth.
    ctx.save();
    ctx.translate(cx, cy + bob); ctx.rotate(-0.6);
    ctx.strokeStyle = '#ffcf4d'; ctx.lineWidth = Math.max(3.5, t * 0.11); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(-t * 0.2, 0, t * 0.15, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-t * 0.06, 0); ctx.lineTo(t * 0.34, 0);
    ctx.moveTo(t * 0.2, 0); ctx.lineTo(t * 0.2, t * 0.16);
    ctx.moveTo(t * 0.33, 0); ctx.lineTo(t * 0.33, t * 0.2);
    ctx.stroke();
    ctx.restore();
  }
  // Entrance marker.
  const sx = geo.x + (game.start[0] + 0.5) * t, sy = geo.y + (game.start[1] + 0.5) * t;
  ctx.strokeStyle = 'rgba(169,180,216,0.7)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(sx, sy, t * 0.36, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = PALETTE.dim;
  ctx.font = `bold ${Math.max(11, t * 0.32)}px system-ui, sans-serif`;
  ctx.fillText('START', sx, sy + t * 0.72);
  ctx.textAlign = 'left';
}

function drawGates(ctx, game, geo) {
  const t = geo.tile;
  for (const gate of game.gates) {
    const px = geo.x + gate.x * t, py = geo.y + gate.y * t;
    const open = gateIsOpen(game, gate);
    // Frame posts.
    ctx.fillStyle = '#2a1c08';
    ctx.fillRect(px, py, 5, t); ctx.fillRect(px + t - 5, py, 5, t);
    if (!open) {
      // Slammed brass bars.
      ctx.fillStyle = '#a87c33';
      for (let i = 0; i < 4; i++) ctx.fillRect(px + 6 + i * (t - 12) / 3 - 2, py + 3, 5, t - 6);
      ctx.fillRect(px + 3, py + t * 0.3, t - 6, 5);
      ctx.fillRect(px + 3, py + t * 0.66, t - 6, 5);
    } else {
      ctx.fillStyle = 'rgba(141,255,154,0.16)';
      ctx.fillRect(px + 5, py + 2, t - 10, t - 4);
    }
    drawGear(ctx, px + t / 2, py + t / 2, t * 0.3,
      game.now * (open ? 2.2 : 0.25) + gate.phase * 6,
      open ? 'rgba(141,255,154,0.95)' : 'rgba(255,122,107,0.95)');
    ctx.fillStyle = open ? PALETTE.green : PALETTE.red;
    ctx.font = `bold ${Math.max(11, t * 0.34)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(open ? 'OPEN' : 'SHUT', px + t / 2, py - 4);
    ctx.textAlign = 'left';
  }
}

function drawSentry(ctx, game, geo, s) {
  const t = geo.tile;
  const cx = geo.x + (s.x + 0.5) * t, cy = geo.y + (s.y + 0.5) * t;
  const bob = Math.sin(game.now * 6 + s.x) * 1.6;
  ctx.fillStyle = 'rgba(255,90,70,0.22)';
  ctx.beginPath(); ctx.arc(cx, cy, t * 0.52, 0, Math.PI * 2); ctx.fill();
  // Automaton body: riveted dome, red eye, little legs.
  ctx.fillStyle = '#6e4a1f';
  ctx.beginPath(); ctx.arc(cx, cy - t * 0.08 + bob, t * 0.3, Math.PI, 0); ctx.fill();
  ctx.fillRect(cx - t * 0.3, cy - t * 0.08 + bob, t * 0.6, t * 0.34);
  ctx.strokeStyle = '#2a1c08'; ctx.lineWidth = 2;
  ctx.strokeRect(cx - t * 0.3, cy - t * 0.08 + bob, t * 0.6, t * 0.34);
  drawGear(ctx, cx, cy - t * 0.42 + bob, t * 0.16, game.now * 3, '#e8b254');
  const eyePulse = 0.6 + Math.sin(game.now * 7) * 0.4;
  ctx.fillStyle = `rgba(255,60,40,${eyePulse})`;
  ctx.beginPath(); ctx.arc(cx, cy + t * 0.02 + bob, t * 0.11, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#3a2b12'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - t * 0.16, cy + t * 0.26 + bob); ctx.lineTo(cx - t * 0.22, cy + t * 0.46);
  ctx.moveTo(cx + t * 0.16, cy + t * 0.26 + bob); ctx.lineTo(cx + t * 0.22, cy + t * 0.46);
  ctx.stroke();
}

function drawAstronomer(ctx, game, geo) {
  const t = geo.tile, p = game.player;
  const cx = geo.x + (p.px + 0.5) * t, cy = geo.y + (p.py + 0.5) * t;
  // Lantern light.
  const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, t * 2.6);
  glow.addColorStop(0, 'rgba(255,214,120,0.5)');
  glow.addColorStop(1, 'rgba(255,214,120,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - t * 2.6, cy - t * 2.6, t * 5.2, t * 5.2);
  if (game.now < game.pulseFxUntil) {
    const frac = 1 - (game.pulseFxUntil - game.now) / 0.9;
    ctx.strokeStyle = `rgba(127,231,255,${1 - frac})`;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(cx, cy, frac * t * 6.5, 0, Math.PI * 2); ctx.stroke();
  }
  const blink = game.now < game.invulnerableUntil && Math.floor(game.now * 10) % 2 === 0;
  if (blink) ctx.globalAlpha = 0.35;
  const bob = p.moving ? Math.abs(Math.sin(game.now * 14)) * 2.5 : Math.sin(game.now * 2.4) * 1.2;
  // Cloak.
  ctx.fillStyle = '#274b9f';
  ctx.beginPath();
  ctx.moveTo(cx, cy - t * 0.34 - bob);
  ctx.lineTo(cx + t * 0.3, cy + t * 0.44);
  ctx.lineTo(cx - t * 0.3, cy + t * 0.44);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 2; ctx.stroke();
  // Head + pointed star hat.
  ctx.fillStyle = '#f2c99a';
  ctx.beginPath(); ctx.arc(cx, cy - t * 0.3 - bob, t * 0.17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1b2a5e';
  ctx.beginPath();
  ctx.moveTo(cx - t * 0.26, cy - t * 0.4 - bob);
  ctx.lineTo(cx + t * 0.1, cy - t * 0.78 - bob);
  ctx.lineTo(cx + t * 0.26, cy - t * 0.4 - bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `${t * 0.3}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('★', cx, cy - t * 0.42 - bob);
  // Lantern in hand, on the facing side.
  const lx = cx + p.face * t * 0.38, ly = cy + t * 0.12 - bob;
  ctx.strokeStyle = '#f2c99a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(cx + p.face * t * 0.14, cy - t * 0.05 - bob); ctx.lineTo(lx, ly - t * 0.1); ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.strokeStyle = '#8a6428'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(lx - t * 0.11, ly - t * 0.1, t * 0.22, t * 0.3, 3); ctx.fill(); ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

export function drawGame(ctx, game) {
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Backdrop stars.
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = `rgba(200,220,255,${0.25 + hash2(i, 3) * 0.6})`;
    ctx.fillRect(hash2(i, 1) * VIEW.w, hash2(i, 2) * VIEW.h, 2, 2);
  }
  drawTopHud(ctx, game);
  const geo = mazeGeometry(game);
  ctx.fillStyle = '#0d1533';
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(VIEW.mazeX - 6, VIEW.mazeY - 6, VIEW.mazeW + 12, VIEW.mazeH + 12, 12);
  ctx.fill(); ctx.stroke();
  drawTiles(ctx, game, geo);
  drawRoute(ctx, game, geo);
  drawExitDoor(ctx, game, geo);
  drawPickups(ctx, game, geo);
  drawGates(ctx, game, geo);
  for (const s of game.sentries) drawSentry(ctx, game, geo, s);
  drawAstronomer(ctx, game, geo);
  drawSidebar(ctx, game);

  if (game.message && game.now < game.messageUntil && game.screen === 'playing') {
    ctx.font = 'bold 19px system-ui, sans-serif';
    const w = ctx.measureText(game.message).width + 36;
    const x = VIEW.mazeX + (VIEW.mazeW - w) / 2, y = VIEW.mazeY + VIEW.mazeH - 52;
    ctx.fillStyle = 'rgba(10,15,38,0.92)';
    ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(x, y, w, 40, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = PALETTE.ink; ctx.textAlign = 'center';
    ctx.fillText(game.message, x + w / 2, y + 27);
    ctx.textAlign = 'left';
  }
  if (game.now < game.flashUntil) {
    ctx.fillStyle = 'rgba(255,50,30,0.28)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  }
  drawOverlay(ctx, game);
}
