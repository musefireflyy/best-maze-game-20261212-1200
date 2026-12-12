// Drawing Emberwick Labyrinth: a hedge maze by lantern light, a map that
// fills in as the keeper explores, and a side panel that always shows the
// timed, counted run — clock, steps, explored percentage, keys and score.

import { VIEW, COLORS, PLAYER } from './config.js';
import { cellHash } from './random.js';
import { formatTime, exploredPercent, keysRemaining, gateOpen } from './world.js';

export function mazeMetrics(world) {
  const cell = Math.floor(Math.min((VIEW.mazeWidth - 36) / world.cols, (VIEW.height - 36) / world.rows));
  const width = cell * world.cols;
  const height = cell * world.rows;
  return {
    cell, width, height,
    ox: Math.round((VIEW.mazeWidth - width) / 2),
    oy: Math.round((VIEW.height - height) / 2),
  };
}

export function cellAtPoint(world, point) {
  const m = mazeMetrics(world);
  const x = Math.floor((point.x - m.ox) / m.cell);
  const y = Math.floor((point.y - m.oy) / m.cell);
  if (x < 0 || y < 0 || x >= world.cols || y >= world.rows) return null;
  return { x, y };
}

export function buttonsFor(world) {
  const panelButtons = [
    { id: 'ping', x: 920, y: 612, w: 104, h: 40, label: `Ping (${world.pingsLeft})` },
    { id: 'chalk', x: 1036, y: 612, w: 104, h: 40, label: `Chalk (${world.chalkLeft})` },
    { id: 'pause', x: 1152, y: 612, w: 104, h: 40, label: world.screen === 'paused' ? 'Resume' : 'Pause' },
  ];
  if (world.screen === 'title') {
    return [{ id: 'confirm', x: 268, y: 520, w: 360, h: 58, label: 'Light the lantern  (Enter)' }, ...panelButtons];
  }
  if (world.screen === 'clear') {
    return [{ id: 'confirm', x: 268, y: 520, w: 360, h: 58, label: 'Into the next garden  (Enter)' }, ...panelButtons];
  }
  if (world.screen === 'win' || world.screen === 'lose') {
    return [{ id: 'confirm', x: 268, y: 540, w: 360, h: 58, label: 'Run it again  (Enter)' }, ...panelButtons];
  }
  return panelButtons;
}

export function buttonAt(world, point) {
  return buttonsFor(world).find((b) => point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h) ?? null;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, value, x, y, { size = 16, color = COLORS.parchment, align = 'left', weight = 600, font = 'Georgia, serif' } = {}) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function lightAt(world, x, y) {
  const radius = world.player.lightT > 0 ? PLAYER.oilRadius : PLAYER.lightRadius;
  const d = Math.hypot(x - world.player.x, y - world.player.y);
  return Math.max(0, Math.min(1, 1.15 - d / radius));
}

function drawMaze(ctx, world) {
  const m = mazeMetrics(world);
  const { cell, ox, oy } = m;

  // Garden bed behind the maze.
  const bed = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  bed.addColorStop(0, '#12242b');
  bed.addColorStop(1, '#0a151c');
  ctx.fillStyle = bed;
  ctx.fillRect(0, 0, VIEW.mazeWidth, VIEW.height);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, ox - 12, oy - 8, m.width + 24, m.height + 24, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,193,78,0.28)';
  ctx.lineWidth = 2;
  roundRect(ctx, ox - 12, oy - 12, m.width + 24, m.height + 24, 16);
  ctx.stroke();

  for (let y = 0; y < world.rows; y++) {
    for (let x = 0; x < world.cols; x++) {
      const px = ox + x * cell;
      const py = oy + y * cell;
      const explored = world.explored.has(`${x},${y}`);
      const light = lightAt(world, x, y);
      if (world.grid[y][x] === 0) {
        // Path: pale gravel tiles that warm up inside the lantern light.
        const checker = (x + y) % 2 === 0;
        const base = checker ? [104, 112, 92] : [92, 102, 84];
        const warm = light * 58;
        ctx.fillStyle = explored || light > 0.05
          ? `rgb(${base[0] + warm}, ${base[1] + warm * 0.80}, ${base[2] + warm * 0.38})`
          : '#2c3a3a';
        ctx.fillRect(px, py, cell, cell);
        ctx.strokeStyle = 'rgba(20,32,30,0.35)';
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, cell - 1, cell - 1);
        if (explored && cellHash(x, y, 3) > 0.72) {
          ctx.fillStyle = 'rgba(232,220,192,0.13)';
          ctx.beginPath();
          ctx.arc(px + cell * (0.25 + cellHash(x, y, 4) * 0.5), py + cell * (0.25 + cellHash(x, y, 5) * 0.5), Math.max(1.4, cell * 0.05), 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Hedge wall: dark base, leafy crown, moss flecks, gold rim in light.
        const crown = 0.16 + light * 0.5;
        ctx.fillStyle = `rgb(${Math.round(26 + light * 30)}, ${Math.round(64 + light * 56)}, ${Math.round(48 + light * 36)})`;
        ctx.fillRect(px, py, cell, cell);
        ctx.fillStyle = `rgba(${Math.round(78 + light * 72)}, ${Math.round(160 + light * 66)}, ${Math.round(104 + light * 40)}, ${0.55 + crown * 0.45})`;
        roundRect(ctx, px + 1.5, py + 1.5, cell - 3, cell - 5, Math.min(9, cell * 0.28));
        ctx.fill();
        ctx.fillStyle = 'rgba(10,24,18,0.55)';
        ctx.fillRect(px, py + cell - 4, cell, 4);
        for (let i = 0; i < 3; i++) {
          const hx = cellHash(x, y, 10 + i);
          const hy = cellHash(x, y, 20 + i);
          if (hx > 0.45) {
            ctx.fillStyle = `rgba(150,220,160,${0.10 + light * 0.30})`;
            ctx.beginPath();
            ctx.arc(px + 4 + hx * (cell - 8), py + 4 + hy * (cell - 12), Math.max(1.2, cell * 0.07), 0, Math.PI * 2);
            ctx.fill();
          }
        }
        if (light > 0.55) {
          ctx.strokeStyle = `rgba(242,193,78,${(light - 0.55) * 0.55})`;
          ctx.lineWidth = 1.4;
          roundRect(ctx, px + 1.5, py + 1.5, cell - 3, cell - 5, Math.min(9, cell * 0.28));
          ctx.stroke();
        }
      }
      // Fog: unexplored ground stays a dim silhouette, explored ground
      // outside the lantern is remembered but muted.
      if (light < 1) {
        const fog = explored ? (1 - light) * 0.20 : 0.34 + (1 - light) * 0.24;
        ctx.fillStyle = `rgba(5,10,16,${fog.toFixed(3)})`;
        ctx.fillRect(px, py, cell, cell);
      }
    }
  }

  drawGroundDetails(ctx, world, m);
  drawExitGate(ctx, world, m);
  drawPickups(ctx, world, m);
  drawRouteAndPing(ctx, world, m);
  for (const wisp of world.wisps) drawWisp(ctx, world, m, wisp);
  drawKeeper(ctx, world, m);
  drawParticles(ctx, world, m);
  drawLanternGlow(ctx, world, m);
  drawMessage(ctx, world);
}

function cellCenter(m, x, y) {
  return { x: m.ox + (x + 0.5) * m.cell, y: m.oy + (y + 0.5) * m.cell };
}

function drawGroundDetails(ctx, world, m) {
  const { cell } = m;
  // Entrance marker.
  const start = cellCenter(m, world.start.x, world.start.y);
  ctx.strokeStyle = 'rgba(232,220,192,0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(start.x, start.y, cell * 0.34, 0, Math.PI * 2);
  ctx.stroke();
  text(ctx, 'IN', start.x, start.y, { size: Math.max(9, cell * 0.30), color: 'rgba(232,220,192,0.8)', align: 'center', weight: 700 });

  // Bramble patches slow the keeper's boots.
  for (const key of world.brambles) {
    const [x, y] = key.split(',').map(Number);
    if (!world.explored.has(key) && lightAt(world, x, y) < 0.1) continue;
    const c = cellCenter(m, x, y);
    ctx.strokeStyle = 'rgba(112,64,92,0.95)';
    ctx.lineWidth = Math.max(1.6, cell * 0.06);
    for (let i = 0; i < 4; i++) {
      const a = cellHash(x, y, 40 + i) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(c.x - Math.cos(a) * cell * 0.36, c.y - Math.sin(a) * cell * 0.30);
      ctx.quadraticCurveTo(c.x, c.y - cell * 0.22, c.x + Math.cos(a) * cell * 0.36, c.y + Math.sin(a) * cell * 0.30);
      ctx.stroke();
    }
    ctx.fillStyle = '#c65b8f';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(c.x + (cellHash(x, y, 50 + i) - 0.5) * cell * 0.6, c.y + (cellHash(x, y, 60 + i) - 0.5) * cell * 0.5, Math.max(1.6, cell * 0.07), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Chalk arrows the keeper dropped to mark a route.
  for (const key of world.chalk) {
    const [x, y] = key.split(',').map(Number);
    const c = cellCenter(m, x, y);
    ctx.strokeStyle = 'rgba(255,246,220,0.92)';
    ctx.lineWidth = Math.max(2, cell * 0.09);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(c.x - cell * 0.26, c.y + cell * 0.18);
    ctx.lineTo(c.x + cell * 0.10, c.y - cell * 0.16);
    ctx.lineTo(c.x + cell * 0.02, c.y + cell * 0.06);
    ctx.moveTo(c.x + cell * 0.10, c.y - cell * 0.16);
    ctx.lineTo(c.x - cell * 0.12, c.y - cell * 0.10);
    ctx.stroke();
  }
}

function drawExitGate(ctx, world, m) {
  const { cell } = m;
  const c = cellCenter(m, world.exit.x, world.exit.y);
  const open = gateOpen(world);
  const pulse = 0.5 + Math.sin(world.time * 3.2) * 0.5;

  // A beacon of light so the way out is always marked, even through fog.
  const beam = ctx.createLinearGradient(0, c.y - cell * 3.4, 0, c.y);
  beam.addColorStop(0, 'rgba(242,193,78,0)');
  beam.addColorStop(1, `rgba(242,193,78,${open ? 0.42 : 0.24})`);
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(c.x - cell * 0.16, c.y - cell * 0.2);
  ctx.lineTo(c.x - cell * 0.52, c.y - cell * 3.4);
  ctx.lineTo(c.x + cell * 0.52, c.y - cell * 3.4);
  ctx.lineTo(c.x + cell * 0.16, c.y - cell * 0.2);
  ctx.closePath();
  ctx.fill();

  const glow = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, cell * (1.5 + pulse * 0.35));
  glow.addColorStop(0, open ? 'rgba(255,220,130,0.85)' : 'rgba(242,193,78,0.5)');
  glow.addColorStop(1, 'rgba(242,193,78,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(c.x, c.y, cell * 1.85, 0, Math.PI * 2);
  ctx.fill();

  // Stone arch with a swirling teal doorway.
  ctx.fillStyle = '#46586a';
  roundRect(ctx, c.x - cell * 0.44, c.y - cell * 0.52, cell * 0.88, cell * 1.02, cell * 0.34);
  ctx.fill();
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = Math.max(2, cell * 0.08);
  roundRect(ctx, c.x - cell * 0.44, c.y - cell * 0.52, cell * 0.88, cell * 1.02, cell * 0.34);
  ctx.stroke();
  const door = ctx.createRadialGradient(c.x, c.y, 1, c.x, c.y, cell * 0.42);
  door.addColorStop(0, open ? '#b8fff2' : '#2b6f66');
  door.addColorStop(0.6, open ? '#3fd9c0' : '#1d4d47');
  door.addColorStop(1, '#0d2b2e');
  ctx.fillStyle = door;
  roundRect(ctx, c.x - cell * 0.30, c.y - cell * 0.40, cell * 0.60, cell * 0.88, cell * 0.26);
  ctx.fill();
  ctx.strokeStyle = `rgba(255,255,255,${0.35 + pulse * 0.4})`;
  ctx.lineWidth = Math.max(1.4, cell * 0.05);
  ctx.beginPath();
  ctx.arc(c.x, c.y + cell * 0.02, cell * (0.12 + pulse * 0.10), world.time * 2.4, world.time * 2.4 + Math.PI * 1.5);
  ctx.stroke();

  if (!open) {
    // Padlock with one shackle-notch per missing sun key.
    ctx.fillStyle = '#1b2733';
    roundRect(ctx, c.x - cell * 0.20, c.y - cell * 0.02, cell * 0.40, cell * 0.34, cell * 0.08);
    ctx.fill();
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = Math.max(2, cell * 0.07);
    ctx.beginPath();
    ctx.arc(c.x, c.y - cell * 0.02, cell * 0.15, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = COLORS.gold;
    ctx.beginPath();
    ctx.arc(c.x, c.y + cell * 0.14, cell * 0.055, 0, Math.PI * 2);
    ctx.fill();
  }
  text(ctx, open ? 'EXIT OPEN' : 'EXIT', c.x, c.y - cell * 0.78, {
    size: Math.max(11, cell * 0.34), color: COLORS.gold, align: 'center', weight: 800,
  });
}

function drawPickups(ctx, world, m) {
  const { cell } = m;
  const visible = (item) => world.explored.has(`${item.x},${item.y}`) || lightAt(world, item.x, item.y) > 0.12;

  for (const gem of world.gems) {
    if (gem.taken || !visible(gem)) continue;
    const c = cellCenter(m, gem.x, gem.y);
    const bob = Math.sin(world.time * 2.6 + gem.x) * cell * 0.05;
    ctx.save();
    ctx.translate(c.x, c.y + bob);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = COLORS.teal;
    const s = cell * 0.20;
    ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(-s / 2, -s / 2, s * 0.45, s * 0.45);
    ctx.restore();
  }

  for (const oil of world.oils) {
    if (oil.taken || !visible(oil)) continue;
    const c = cellCenter(m, oil.x, oil.y);
    ctx.fillStyle = '#7a4a21';
    roundRect(ctx, c.x - cell * 0.14, c.y - cell * 0.10, cell * 0.28, cell * 0.36, cell * 0.08);
    ctx.fill();
    ctx.fillStyle = COLORS.ember;
    ctx.beginPath();
    ctx.arc(c.x, c.y + cell * 0.08, cell * 0.09 + Math.sin(world.time * 5) * cell * 0.015, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d9c9a3';
    ctx.fillRect(c.x - cell * 0.07, c.y - cell * 0.24, cell * 0.14, cell * 0.14);
  }

  for (const heart of world.heartPickups) {
    if (heart.taken || !visible(heart)) continue;
    const c = cellCenter(m, heart.x, heart.y);
    drawHeart(ctx, c.x, c.y + Math.sin(world.time * 3) * cell * 0.04, cell * 0.30, '#ff8fa3');
  }

  for (const key of world.keys) {
    if (key.taken || !visible(key)) continue;
    const c = cellCenter(m, key.x, key.y);
    const bob = Math.sin(world.time * 2.2 + key.y) * cell * 0.06;
    const glow = ctx.createRadialGradient(c.x, c.y + bob, 1, c.x, c.y + bob, cell * 0.85);
    glow.addColorStop(0, 'rgba(242,193,78,0.55)');
    glow.addColorStop(1, 'rgba(242,193,78,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(c.x, c.y + bob, cell * 0.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(c.x, c.y + bob);
    ctx.rotate(Math.sin(world.time * 1.8) * 0.35);
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = Math.max(2.4, cell * 0.10);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-cell * 0.14, 0, cell * 0.15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(cell * 0.34, 0);
    ctx.moveTo(cell * 0.24, 0);
    ctx.lineTo(cell * 0.24, cell * 0.16);
    ctx.moveTo(cell * 0.34, 0);
    ctx.lineTo(cell * 0.34, cell * 0.20);
    ctx.stroke();
    ctx.restore();
  }
}

function drawHeart(ctx, x, y, size, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.85);
  ctx.bezierCurveTo(x - size * 1.25, y, x - size * 0.72, y - size * 0.95, x, y - size * 0.30);
  ctx.bezierCurveTo(x + size * 0.72, y - size * 0.95, x + size * 1.25, y, x, y + size * 0.85);
  ctx.fill();
}

function drawRouteAndPing(ctx, world, m) {
  const { cell } = m;
  if (world.route.length > 0) {
    ctx.fillStyle = 'rgba(63,217,192,0.85)';
    for (const step of world.route) {
      const c = cellCenter(m, step.x, step.y);
      ctx.beginPath();
      ctx.arc(c.x, c.y, Math.max(2.2, cell * 0.09), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (world.pingT > 0 && world.pingTarget) {
    const from = cellCenter(m, world.player.x, world.player.y);
    const to = cellCenter(m, world.pingTarget.x, world.pingTarget.y);
    const angle = Math.atan2(to.y - from.y, to.x - from.x);
    const fade = Math.min(1, world.pingT);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 7]);
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(from.x + Math.cos(angle) * cell * 2.1, from.y + Math.sin(angle) * cell * 2.1);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = COLORS.gold;
    ctx.translate(from.x + Math.cos(angle) * cell * 2.35, from.y + Math.sin(angle) * cell * 2.35);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(cell * 0.34, 0);
    ctx.lineTo(-cell * 0.20, -cell * 0.20);
    ctx.lineTo(-cell * 0.20, cell * 0.20);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Ring around the pinged target, visible through the fog.
    ctx.save();
    ctx.globalAlpha = fade * (0.6 + Math.sin(world.time * 6) * 0.4);
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(to.x, to.y, cell * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawWisp(ctx, world, m, wisp) {
  const { cell } = m;
  const c = cellCenter(m, wisp.x, wisp.y);
  const seen = lightAt(world, wisp.x, wisp.y) > 0.08 || world.explored.has(`${wisp.cell.x},${wisp.cell.y}`);
  const bob = Math.sin(world.time * 3.4 + wisp.phase) * cell * 0.07;
  if (!seen) {
    // Only its cold eyes show in unmapped dark — a warning, not a map.
    if (Math.hypot(wisp.x - world.player.x, wisp.y - world.player.y) < 6) {
      ctx.fillStyle = 'rgba(127,212,255,0.75)';
      ctx.beginPath();
      ctx.arc(c.x - cell * 0.10, c.y + bob, Math.max(1.8, cell * 0.055), 0, Math.PI * 2);
      ctx.arc(c.x + cell * 0.10, c.y + bob, Math.max(1.8, cell * 0.055), 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  const glow = ctx.createRadialGradient(c.x, c.y + bob, 1, c.x, c.y + bob, cell * 0.95);
  glow.addColorStop(0, wisp.chasing ? 'rgba(255,107,107,0.5)' : 'rgba(127,212,255,0.5)');
  glow.addColorStop(1, 'rgba(127,212,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(c.x, c.y + bob, cell * 0.95, 0, Math.PI * 2);
  ctx.fill();
  // Flame body with a wavy tail.
  ctx.fillStyle = wisp.chasing ? '#a8e6ff' : '#c9f1ff';
  ctx.beginPath();
  const w = cell * 0.30;
  const top = c.y + bob - cell * 0.42;
  ctx.moveTo(c.x, top);
  ctx.bezierCurveTo(c.x + w, c.y + bob - cell * 0.12, c.x + w * 0.82, c.y + bob + cell * 0.18, c.x + w * 0.45, c.y + bob + cell * 0.38);
  ctx.quadraticCurveTo(c.x + w * 0.18, c.y + bob + cell * 0.24, c.x, c.y + bob + cell * 0.44);
  ctx.quadraticCurveTo(c.x - w * 0.18, c.y + bob + cell * 0.24, c.x - w * 0.45, c.y + bob + cell * 0.38);
  ctx.bezierCurveTo(c.x - w * 0.82, c.y + bob + cell * 0.18, c.x - w, c.y + bob - cell * 0.12, c.x, top);
  ctx.fill();
  ctx.fillStyle = '#12303f';
  ctx.beginPath();
  ctx.arc(c.x - cell * 0.11, c.y + bob - cell * 0.05, Math.max(2, cell * 0.065), 0, Math.PI * 2);
  ctx.arc(c.x + cell * 0.11, c.y + bob - cell * 0.05, Math.max(2, cell * 0.065), 0, Math.PI * 2);
  ctx.fill();
  if (wisp.chasing) {
    text(ctx, '!', c.x, c.y + bob - cell * 0.62, { size: Math.max(14, cell * 0.5), color: COLORS.danger, align: 'center', weight: 800 });
  }
}

function drawKeeper(ctx, world, m) {
  const { cell } = m;
  const player = world.player;
  const c = cellCenter(m, player.x, player.y);
  const bob = player.moving ? Math.abs(Math.sin(player.walkPhase)) * cell * 0.07 : Math.sin(world.time * 2) * cell * 0.02;
  const flicker = player.invulnerableT > 0 && Math.floor(world.time * 14) % 2 === 0;
  ctx.save();
  if (flicker) ctx.globalAlpha = 0.35;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(c.x, c.y + cell * 0.40, cell * 0.30, cell * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  const sway = player.moving ? Math.sin(player.walkPhase) * cell * 0.05 : 0;
  ctx.fillStyle = '#b3543f';
  ctx.beginPath();
  ctx.moveTo(c.x, c.y - cell * 0.34 - bob);
  ctx.bezierCurveTo(c.x + cell * 0.34, c.y - cell * 0.10 - bob, c.x + cell * 0.36 + sway, c.y + cell * 0.30, c.x + cell * 0.24, c.y + cell * 0.42);
  ctx.lineTo(c.x - cell * 0.24, c.y + cell * 0.42);
  ctx.bezierCurveTo(c.x - cell * 0.36 + sway, c.y + cell * 0.30, c.x - cell * 0.34, c.y - cell * 0.10 - bob, c.x, c.y - cell * 0.34 - bob);
  ctx.fill();
  ctx.fillStyle = '#93402e';
  ctx.beginPath();
  ctx.moveTo(c.x, c.y - cell * 0.34 - bob);
  ctx.bezierCurveTo(c.x + cell * 0.20, c.y, c.x + cell * 0.18, c.y + cell * 0.24, c.x + cell * 0.10, c.y + cell * 0.42);
  ctx.lineTo(c.x - cell * 0.10, c.y + cell * 0.42);
  ctx.bezierCurveTo(c.x - cell * 0.18, c.y + cell * 0.24, c.x - cell * 0.20, c.y, c.x, c.y - cell * 0.34 - bob);
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = '#e8b48a';
  ctx.beginPath();
  ctx.arc(c.x, c.y - cell * 0.22 - bob, cell * 0.20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7c3524';
  ctx.beginPath();
  ctx.arc(c.x, c.y - cell * 0.28 - bob, cell * 0.24, Math.PI * 0.95, Math.PI * 2.05);
  ctx.quadraticCurveTo(c.x, c.y - cell * 0.52 - bob, c.x - cell * 0.24, c.y - cell * 0.28 - bob);
  ctx.fill();
  ctx.fillStyle = '#2b1c14';
  const lookX = player.facing.x * cell * 0.05;
  const lookY = player.facing.y * cell * 0.03;
  ctx.beginPath();
  ctx.arc(c.x - cell * 0.07 + lookX, c.y - cell * 0.20 - bob + lookY, Math.max(1.6, cell * 0.045), 0, Math.PI * 2);
  ctx.arc(c.x + cell * 0.07 + lookX, c.y - cell * 0.20 - bob + lookY, Math.max(1.6, cell * 0.045), 0, Math.PI * 2);
  ctx.fill();
  // Scarf.
  ctx.fillStyle = COLORS.gold;
  roundRect(ctx, c.x - cell * 0.20, c.y - cell * 0.06 - bob, cell * 0.40, cell * 0.11, cell * 0.05);
  ctx.fill();
  // Lantern, held toward the facing side.
  const lx = c.x + (player.facing.x !== 0 ? player.facing.x : 1) * cell * 0.38;
  const ly = c.y + cell * 0.10 - bob + Math.sin(world.time * 3.1) * cell * 0.02;
  ctx.strokeStyle = '#3a2a1a';
  ctx.lineWidth = Math.max(1.8, cell * 0.05);
  ctx.beginPath();
  ctx.moveTo(c.x + (player.facing.x !== 0 ? player.facing.x : 1) * cell * 0.20, c.y + cell * 0.02 - bob);
  ctx.lineTo(lx, ly - cell * 0.16);
  ctx.stroke();
  ctx.fillStyle = '#2b2118';
  roundRect(ctx, lx - cell * 0.13, ly - cell * 0.16, cell * 0.26, cell * 0.36, cell * 0.05);
  ctx.fill();
  const flame = ctx.createRadialGradient(lx, ly + cell * 0.02, 1, lx, ly + cell * 0.02, cell * 0.20);
  flame.addColorStop(0, '#fff3c4');
  flame.addColorStop(0.55, COLORS.ember);
  flame.addColorStop(1, 'rgba(255,154,60,0)');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.arc(lx, ly + cell * 0.02, cell * 0.20, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawParticles(ctx, world, m) {
  for (const p of world.particles) {
    const c = cellCenter(m, p.x, p.y);
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(c.x, c.y, Math.max(1.6, p.size * m.cell), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const f of world.floaters) {
    const c = cellCenter(m, f.x, f.y);
    ctx.save();
    ctx.globalAlpha = Math.min(1, f.life);
    text(ctx, f.text, c.x, c.y, { size: Math.max(15, m.cell * 0.52), color: f.color, align: 'center', weight: 800 });
    ctx.restore();
  }
}

function drawLanternGlow(ctx, world, m) {
  const c = cellCenter(m, world.player.x, world.player.y);
  const radius = (world.player.lightT > 0 ? PLAYER.oilRadius : PLAYER.lightRadius) * m.cell;
  const glow = ctx.createRadialGradient(c.x, c.y, m.cell * 0.4, c.x, c.y, radius);
  glow.addColorStop(0, 'rgba(255,190,90,0.30)');
  glow.addColorStop(0.55, 'rgba(255,170,80,0.11)');
  glow.addColorStop(1, 'rgba(255,170,80,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(c.x, c.y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawMessage(ctx, world) {
  if (!world.message || world.messageT <= 0 || world.screen !== 'playing') return;
  const alpha = Math.min(1, world.messageT);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = '600 19px Georgia, serif';
  const width = Math.min(820, ctx.measureText(world.message).width + 44);
  ctx.fillStyle = 'rgba(10,18,24,0.88)';
  roundRect(ctx, (VIEW.mazeWidth - width) / 2, VIEW.height - 54, width, 40, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,193,78,0.45)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, (VIEW.mazeWidth - width) / 2, VIEW.height - 54, width, 40, 12);
  ctx.stroke();
  text(ctx, world.message, VIEW.mazeWidth / 2, VIEW.height - 34, { size: 19, align: 'center' });
  ctx.restore();
}

function statBox(ctx, x, y, w, label, value, color = COLORS.parchment) {
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  roundRect(ctx, x, y, w, 58, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(157,180,181,0.25)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, 58, 10);
  ctx.stroke();
  text(ctx, label, x + w / 2, y + 15, { size: 12.5, color: COLORS.dimText, align: 'center', weight: 700 });
  text(ctx, value, x + w / 2, y + 39, { size: 25, color, align: 'center', weight: 800, font: 'Verdana, sans-serif' });
}

function drawMinimap(ctx, world) {
  const x = 920;
  const y = 318;
  const w = 336;
  const h = Math.round(w * world.rows / world.cols);
  text(ctx, 'MAP — fills as you explore', x, y - 14, { size: 14.5, color: COLORS.gold, weight: 800 });
  text(ctx, `${exploredPercent(world)}% mapped`, x + w, y - 14, { size: 14.5, color: COLORS.teal, align: 'right', weight: 800 });
  ctx.fillStyle = '#0a141b';
  roundRect(ctx, x - 4, y - 4, w + 8, h + 8, 10);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1.5;
  roundRect(ctx, x - 4, y - 4, w + 8, h + 8, 10);
  ctx.stroke();
  const cw = w / world.cols;
  const ch = h / world.rows;
  for (let gy = 0; gy < world.rows; gy++) {
    for (let gx = 0; gx < world.cols; gx++) {
      const explored = world.explored.has(`${gx},${gy}`);
      if (world.grid[gy][gx] === 1) {
        // Hedge is only drawn where the keeper has been near it.
        const nearExplored = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => world.explored.has(`${gx + dx},${gy + dy}`));
        if (nearExplored) {
          ctx.fillStyle = '#2e5d43';
          ctx.fillRect(x + gx * cw, y + gy * ch, cw + 0.6, ch + 0.6);
        }
      } else if (explored) {
        ctx.fillStyle = '#cdbd93';
        ctx.fillRect(x + gx * cw, y + gy * ch, cw + 0.6, ch + 0.6);
      }
    }
  }
  // Chalk marks on the map.
  ctx.fillStyle = '#ffffff';
  for (const key of world.chalk) {
    const [gx, gy] = key.split(',').map(Number);
    ctx.beginPath();
    ctx.arc(x + (gx + 0.5) * cw, y + (gy + 0.5) * ch, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Found keys and the exit are marked; hidden keys are not.
  for (const key of world.keys) {
    if (key.taken || !world.explored.has(`${key.x},${key.y}`)) continue;
    ctx.fillStyle = COLORS.gold;
    ctx.beginPath();
    ctx.arc(x + (key.x + 0.5) * cw, y + (key.y + 0.5) * ch, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }
  const exitPulse = 3.6 + Math.sin(world.time * 4) * 1.1;
  ctx.fillStyle = gateOpen(world) ? COLORS.teal : COLORS.gold;
  ctx.beginPath();
  ctx.arc(x + (world.exit.x + 0.5) * cw, y + (world.exit.y + 0.5) * ch, exitPulse + 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0a141b';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  text(ctx, 'EXIT', x + (world.exit.x + 0.5) * cw, y + (world.exit.y + 0.5) * ch - 13, { size: 11, color: COLORS.gold, align: 'center', weight: 800 });
  // Keeper.
  const px = x + (world.player.x + 0.5) * cw;
  const py = y + (world.player.y + 0.5) * ch;
  ctx.fillStyle = '#ff9a3c';
  ctx.beginPath();
  ctx.arc(px, py, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff3c4';
  ctx.lineWidth = 2;
  ctx.stroke();
  return y + h;
}

function drawPanel(ctx, world, pointer) {
  const x = VIEW.panelX;
  const panel = ctx.createLinearGradient(x, 0, VIEW.width, 0);
  panel.addColorStop(0, '#13222c');
  panel.addColorStop(1, '#0d1821');
  ctx.fillStyle = panel;
  ctx.fillRect(x, 0, VIEW.width - x, VIEW.height);
  ctx.fillStyle = COLORS.gold;
  ctx.fillRect(x, 0, 3, VIEW.height);

  text(ctx, 'EMBERWICK', x + 24, 34, { size: 30, color: COLORS.parchment, weight: 800 });
  text(ctx, 'L A B Y R I N T H', x + 25, 62, { size: 16, color: COLORS.gold, weight: 700 });
  text(ctx, `Garden ${world.levelIndex + 1} of 5 — ${world.spec.name}`, x + 24, 92, { size: 17, color: COLORS.teal, weight: 700 });

  // Hearts, keys, gems on one row.
  for (let i = 0; i < PLAYER.hearts; i++) {
    drawHeart(ctx, x + 42 + i * 34, 122, 13, i < world.hearts ? '#ff6b81' : 'rgba(157,180,181,0.30)');
  }
  text(ctx, `Keys ${world.keysHeld}/${world.keys.length}`, x + 160, 122, { size: 18, color: keysRemaining(world) === 0 ? COLORS.teal : COLORS.gold, weight: 800 });
  text(ctx, `Gems ${world.levelGems}/${world.gems.length}`, x + 360, 122, { size: 18, color: COLORS.teal, align: 'right', weight: 800 });

  statBox(ctx, 920, 146, 104, 'TIME', formatTime(world.runTime), COLORS.gold);
  statBox(ctx, 1036, 146, 104, 'STEPS', String(world.runSteps));
  statBox(ctx, 1152, 146, 104, 'SCORE', String(world.score), COLORS.teal);
  const overPar = world.levelTime > world.spec.par;
  text(ctx, `Garden ${formatTime(world.levelTime)} / par ${formatTime(world.spec.par)} · ${world.levelSteps} steps (best ${world.solutionLength})`,
    x + 192, 222, { size: 14.5, color: overPar ? COLORS.danger : COLORS.dimText, align: 'center', weight: 700 });

  // Stamina.
  text(ctx, 'SPRINT', 920, 248, { size: 12.5, color: COLORS.dimText, weight: 700 });
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  roundRect(ctx, 980, 241, 276, 13, 6);
  ctx.fill();
  ctx.fillStyle = world.player.stamina > 25 ? COLORS.ember : COLORS.danger;
  roundRect(ctx, 980, 241, 276 * (world.player.stamina / PLAYER.staminaMax), 13, 6);
  ctx.fill();
  if (world.player.lightT > 0) {
    text(ctx, `Lantern blazing ${Math.ceil(world.player.lightT)}s`, x + 192, 274, { size: 14.5, color: COLORS.ember, align: 'center', weight: 700 });
  } else {
    text(ctx, gateOpen(world) ? 'The gate is OPEN — run for the light!' : `${keysRemaining(world)} sun key${keysRemaining(world) > 1 ? 's' : ''} to find`, x + 192, 274, { size: 14.5, color: gateOpen(world) ? COLORS.teal : COLORS.dimText, align: 'center', weight: 700 });
  }

  drawMinimap(ctx, world);

  // Tool buttons.
  for (const button of buttonsFor(world).filter((b) => b.x >= VIEW.panelX)) {
    const hover = pointer && pointer.x >= button.x && pointer.x <= button.x + button.w && pointer.y >= button.y && pointer.y <= button.y + button.h;
    ctx.fillStyle = hover ? '#24404e' : '#182a35';
    roundRect(ctx, button.x, button.y, button.w, button.h, 10);
    ctx.fill();
    ctx.strokeStyle = hover ? COLORS.gold : COLORS.panelEdge;
    ctx.lineWidth = 1.5;
    roundRect(ctx, button.x, button.y, button.w, button.h, 10);
    ctx.stroke();
    text(ctx, button.label, button.x + button.w / 2, button.y + button.h / 2, { size: 16.5, align: 'center', weight: 700 });
  }

  text(ctx, 'WASD / arrows move · Shift sprint · E ping', x + 192, 672, { size: 13.5, color: COLORS.dimText, align: 'center' });
  text(ctx, 'Space chalk · click path to walk · P pause · R retry', x + 192, 694, { size: 13.5, color: COLORS.dimText, align: 'center' });
}

function overlayCard(ctx, title, subtitle, lines, world, pointer) {
  ctx.fillStyle = 'rgba(6,12,17,0.62)';
  ctx.fillRect(0, 0, VIEW.mazeWidth, VIEW.height);
  const cardX = 118;
  const cardY = 92;
  const cardW = 660;
  const cardH = 506;
  ctx.fillStyle = 'rgba(13,24,32,0.94)';
  roundRect(ctx, cardX, cardY, cardW, cardH, 22);
  ctx.fill();
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 2.5;
  roundRect(ctx, cardX, cardY, cardW, cardH, 22);
  ctx.stroke();
  text(ctx, title, cardX + cardW / 2, cardY + 58, { size: 44, color: COLORS.parchment, align: 'center', weight: 800 });
  text(ctx, subtitle, cardX + cardW / 2, cardY + 100, { size: 19, color: COLORS.gold, align: 'center', weight: 700 });
  let y = cardY + 148;
  for (const line of lines) {
    if (line === '') { y += 14; continue; }
    const [label, value] = Array.isArray(line) ? line : [null, line];
    if (label) {
      text(ctx, label, cardX + 92, y, { size: 19, color: COLORS.dimText });
      text(ctx, value, cardX + cardW - 92, y, { size: 19, color: COLORS.parchment, align: 'right', weight: 800 });
    } else {
      text(ctx, value, cardX + cardW / 2, y, { size: 18.5, color: COLORS.parchment, align: 'center' });
    }
    y += 34;
  }
  for (const button of buttonsFor(world).filter((b) => b.x < VIEW.panelX)) {
    const hover = pointer && pointer.x >= button.x && pointer.x <= button.x + button.w && pointer.y >= button.y && pointer.y <= button.y + button.h;
    ctx.fillStyle = hover ? '#f7cf6b' : COLORS.gold;
    roundRect(ctx, button.x, button.y, button.w, button.h, 14);
    ctx.fill();
    text(ctx, button.label, button.x + button.w / 2, button.y + button.h / 2, { size: 21, color: '#23180a', align: 'center', weight: 800 });
  }
}

function drawOverlay(ctx, world, pointer) {
  if (world.screen === 'title') {
    overlayCard(ctx, 'Emberwick Labyrinth', 'Five hedge gardens. One lantern. A clock that never blinks.', [
      'Guide the keeper to the glowing EXIT gate —',
      'but the gate only opens once every sun key is found.',
      ['Move', 'WASD / arrow keys, or click a mapped path'],
      ['Sprint', 'Shift (watch the stamina bar)'],
      ['Compass ping (E)', 'points to a key, 3 per garden'],
      ['Chalk (Space)', 'mark a junction so loops stop fooling you'],
      ['Wisps', 'a touch costs a heart and +5 seconds'],
      ['Bramble', 'thorny patches slow your boots'],
      'The map fills as you explore. Time and steps are counted.',
    ], world, pointer);
  } else if (world.screen === 'clear' && world.clearBonus) {
    const b = world.clearBonus;
    overlayCard(ctx, `${b.level} cleared!`, 'The gate sighs shut behind you. Deeper in, the hedge grows taller.', [
      ['Garden time', `${formatTime(b.time)}  (par ${formatTime(b.par)})`],
      ['Steps taken', `${b.steps}  (shortest route ${b.solution})`],
      ['Gems gathered', `${b.gems} of ${b.gemsHere}`],
      ['Map explored', `${b.explored}%`],
      ['Par bonus', `+${b.parBonus}`],
      ['Explorer bonus', `+${b.exploredBonus}`],
      ['Garden bonus', `+${b.total}`],
      '',
      ['Run so far', `${formatTime(world.runTime)} · ${world.runSteps} steps · score ${world.score}`],
    ], world, pointer);
  } else if (world.screen === 'win') {
    overlayCard(ctx, 'The Starvault Opens!', 'Every garden crossed, every gate lit. The lantern can rest.', [
      ['Final time', formatTime(world.runTime)],
      ['Total steps', String(world.runSteps)],
      ['Gems gathered', String(world.gemsTotal)],
      ['Sun keys found', String(world.keysTotal)],
      ['Hearts left', String(world.hearts)],
      ['Final score', String(world.score)],
      '',
      world.grade,
    ], world, pointer);
  } else if (world.screen === 'lose') {
    overlayCard(ctx, 'The Lantern Goes Out', 'The wisps gather round the last ember… this time.', [
      ['Reached', `Garden ${world.levelIndex + 1} — ${world.spec.name}`],
      ['Run time', formatTime(world.runTime)],
      ['Steps taken', String(world.runSteps)],
      ['Gems gathered', String(world.gemsTotal)],
      ['Score', String(world.score)],
      '',
      'Chalk your junctions. Ping before you guess.',
      'And never let a wisp corner you in a dead end.',
    ], world, pointer);
  } else if (world.screen === 'paused') {
    ctx.fillStyle = 'rgba(6,12,17,0.55)';
    ctx.fillRect(0, 0, VIEW.mazeWidth, VIEW.height);
    text(ctx, 'Paused', VIEW.mazeWidth / 2, 330, { size: 52, align: 'center', weight: 800 });
    text(ctx, 'P or Enter to keep walking · R to retry this garden', VIEW.mazeWidth / 2, 382, { size: 19, color: COLORS.dimText, align: 'center' });
  }
}

export function render(ctx, world, pointer = null) {
  ctx.fillStyle = COLORS.ink;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawMaze(ctx, world);
  drawPanel(ctx, world, pointer);
  drawOverlay(ctx, world, pointer);
}
