// The run itself: five gardens, one lantern keeper, and everything that
// can happen between the mossy entrance and the glowing exit gate.
// A run is timed and counted — the clock, the step counter and the
// explored-map percentage are always on show, and every wrong turn
// costs time against the par for the garden.

import { LEVELS, PLAYER, TOOLS, SCORE } from './config.js';
import { makeRandom } from './random.js';
import { growMaze, isOpen, openNeighbours, distancesFrom, findRoute, farthestCell, scatterCells, DIRS } from './maze.js';

export function createWorld(seed = 20261212) {
  const world = {
    seed,
    screen: 'title', // title | playing | paused | clear | win | lose
    levelIndex: 0,
    score: 0,
    runTime: 0,
    runSteps: 0,
    hearts: PLAYER.hearts,
    gemsTotal: 0,
    keysTotal: 0,
    message: '',
    messageT: 0,
    events: [],
    particles: [],
    floaters: [],
    time: 0,
    clearBonus: null,
    grade: '',
  };
  startLevel(world, 0, { keepRun: false });
  return world;
}

export function startRun(world) {
  world.score = 0;
  world.runTime = 0;
  world.runSteps = 0;
  world.hearts = PLAYER.hearts;
  world.gemsTotal = 0;
  world.keysTotal = 0;
  world.clearBonus = null;
  startLevel(world, 0, { keepRun: false });
  world.screen = 'playing';
  say(world, 'Find the sun key, then reach the glowing gate.');
}

export function startLevel(world, index, { keepRun = true } = {}) {
  const spec = LEVELS[index];
  const rng = makeRandom(world.seed + index * 7919);
  const grid = growMaze(spec.cols, spec.rows, spec.braid, rng);
  const start = { x: 1, y: 1 };
  const dist = distancesFrom(grid, start);
  const { cell: exit, distance: exitDist } = farthestCell(dist);

  const taken = new Set([`${start.x},${start.y}`, `${exit.x},${exit.y}`]);
  const keys = scatterCells(grid, dist, rng, spec.keys, { minDist: Math.floor(exitDist * 0.45), taken })
    .map((c) => ({ ...c, taken: false }));
  const gems = scatterCells(grid, dist, rng, spec.gems, { minDist: 5, taken })
    .map((c) => ({ ...c, taken: false }));
  const oils = scatterCells(grid, dist, rng, spec.oil, { minDist: 8, preferDeadEnds: false, taken })
    .map((c) => ({ ...c, taken: false }));
  const brambles = new Set(
    scatterCells(grid, dist, rng, spec.bramble, { minDist: 6, preferDeadEnds: false, taken })
      .map((c) => `${c.x},${c.y}`),
  );
  const heartCells = index >= 1
    ? scatterCells(grid, dist, rng, 1, { minDist: 10, taken }).map((c) => ({ ...c, taken: false }))
    : [];
  const wispSpawns = scatterCells(grid, dist, rng, spec.wisps, { minDist: Math.floor(exitDist * 0.55), preferDeadEnds: false, taken: new Set(taken) });

  world.levelIndex = index;
  world.spec = spec;
  world.grid = grid;
  world.cols = spec.cols;
  world.rows = spec.rows;
  world.start = start;
  world.exit = exit;
  world.solutionLength = exitDist;
  world.keys = keys;
  world.gems = gems;
  world.oils = oils;
  world.heartPickups = heartCells;
  world.brambles = brambles;
  world.chalk = new Set();
  world.chalkLeft = TOOLS.chalkPerLevel;
  world.pingsLeft = TOOLS.pingsPerLevel;
  world.pingT = 0;
  world.pingTarget = null;
  world.explored = new Set();
  world.openCellCount = grid.flat().filter((c) => c === 0).length;
  world.levelTime = 0;
  world.levelSteps = 0;
  world.levelGems = 0;
  world.keysHeld = 0;
  world.route = [];
  world.queuedDir = null;
  world.lockedWarnT = 0;
  world.wispWarnT = 0;
  world.player = {
    cell: { ...start },
    x: start.x, y: start.y,
    target: null,
    facing: { x: 1, y: 0 },
    stamina: PLAYER.staminaMax,
    invulnerableT: 0,
    lightT: 0,
    moving: false,
    walkPhase: 0,
  };
  world.wisps = wispSpawns.map((c, i) => ({
    cell: { ...c }, x: c.x, y: c.y, target: null,
    speed: 2.15 + index * 0.22 + i * 0.08,
    repathT: i * 0.3, phase: i * 1.7, chasing: false,
  }));
  if (!keepRun) { world.particles = []; world.floaters = []; }
  revealAround(world, start.x, start.y, 2.4);
}

export function say(world, text, seconds = 3.4) {
  world.message = text;
  world.messageT = seconds;
}

function emit(world, name) { world.events.push(name); }

export function exploredPercent(world) {
  return Math.min(100, Math.round((world.explored.size / world.openCellCount) * 100));
}

export function keysRemaining(world) {
  return world.keys.filter((k) => !k.taken).length;
}

export function gateOpen(world) {
  return keysRemaining(world) === 0;
}

function revealAround(world, cx, cy, radius) {
  const r = Math.ceil(radius);
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      if (Math.hypot(x - cx, y - cy) <= radius && isOpen(world.grid, x, y)) {
        world.explored.add(`${x},${y}`);
      }
    }
  }
}

export function steer(world, dir) {
  if (world.screen !== 'playing') return;
  world.route = [];
  world.queuedDir = dir;
  world.player.facing = dir;
}

export function clickWalk(world, cell) {
  if (world.screen !== 'playing') return;
  if (!isOpen(world.grid, cell.x, cell.y)) {
    say(world, 'That is hedge, not path. Click a corridor you have mapped.');
    return;
  }
  // The keeper only walks ground the map already knows: click-to-walk is a
  // convenience for backtracking, never a way to cheat the fog.
  const route = findRoute(world.grid, world.player.cell, cell,
    (x, y) => world.explored.has(`${x},${y}`));
  if (!route) {
    say(world, 'No mapped route there yet — explore toward it first.');
    emit(world, 'bump');
    return;
  }
  if (route.length === 0) return;
  world.route = route;
  world.queuedDir = null;
  say(world, `Walking the mapped route (${route.length} steps).`, 1.8);
}

export function dropChalk(world) {
  if (world.screen !== 'playing') return;
  const key = `${world.player.cell.x},${world.player.cell.y}`;
  if (world.chalk.has(key)) {
    world.chalk.delete(key);
    say(world, 'Chalk mark rubbed out.', 1.6);
    emit(world, 'chalk');
    return;
  }
  if (world.chalkLeft <= 0) {
    say(world, 'Out of chalk for this garden.');
    emit(world, 'bump');
    return;
  }
  world.chalk.add(key);
  world.chalkLeft--;
  say(world, `Chalk arrow dropped (${world.chalkLeft} left).`, 1.6);
  emit(world, 'chalk');
}

export function compassPing(world) {
  if (world.screen !== 'playing') return;
  if (world.pingsLeft <= 0) {
    say(world, 'The compass is spent for this garden.');
    emit(world, 'bump');
    return;
  }
  const targets = world.keys.filter((k) => !k.taken);
  const goal = targets.length > 0
    ? targets.reduce((best, k) => {
        const d = Math.abs(k.x - world.player.cell.x) + Math.abs(k.y - world.player.cell.y);
        return !best || d < best.d ? { cell: k, d } : best;
      }, null).cell
    : world.exit;
  world.pingsLeft--;
  world.pingT = TOOLS.pingSeconds;
  world.pingTarget = { x: goal.x, y: goal.y, isExit: targets.length === 0 };
  // The ping also sketches the ground around its target onto the map.
  revealAround(world, goal.x, goal.y, 1.6);
  say(world, targets.length > 0 ? 'The compass needle swings toward a sun key.' : 'The compass needle swings toward the gate.', 2.2);
  emit(world, 'ping');
}

export function confirm(world) {
  if (world.screen === 'title' || world.screen === 'win' || world.screen === 'lose') {
    startRun(world);
    emit(world, 'gateOpen');
  } else if (world.screen === 'clear') {
    startLevel(world, world.levelIndex + 1);
    world.screen = 'playing';
    say(world, `${world.spec.name} — ${world.keys.length} sun key${world.keys.length > 1 ? 's' : ''} hide here.`);
  } else if (world.screen === 'paused') {
    world.screen = 'playing';
  }
}

export function togglePause(world) {
  if (world.screen === 'playing') world.screen = 'paused';
  else if (world.screen === 'paused') world.screen = 'playing';
}

export function restartLevel(world) {
  if (world.screen === 'title') return;
  const hearts = Math.max(world.hearts, 1);
  startLevel(world, world.levelIndex);
  world.hearts = hearts;
  world.screen = 'playing';
  say(world, `${world.spec.name} again — the clock keeps running.`);
}

function burst(world, x, y, color, count = 14, speed = 1.6) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + world.time;
    world.particles.push({
      x, y,
      vx: Math.cos(angle) * speed * (0.4 + Math.random() * 0.8),
      vy: Math.sin(angle) * speed * (0.4 + Math.random() * 0.8) - 0.5,
      life: 0.7 + Math.random() * 0.4, maxLife: 1.1, color, size: 0.05 + Math.random() * 0.06,
    });
  }
}

function floatText(world, x, y, text, color = '#f2c14e') {
  world.floaters.push({ x, y, text, color, life: 1.25 });
}

function collectAt(world, cell) {
  for (const gem of world.gems) {
    if (!gem.taken && gem.x === cell.x && gem.y === cell.y) {
      gem.taken = true;
      world.levelGems++;
      world.gemsTotal++;
      world.score += SCORE.gem;
      burst(world, cell.x, cell.y, '#3fd9c0', 12);
      floatText(world, cell.x, cell.y - 0.4, `+${SCORE.gem}`, '#3fd9c0');
      emit(world, 'gem');
    }
  }
  for (const key of world.keys) {
    if (!key.taken && key.x === cell.x && key.y === cell.y) {
      key.taken = true;
      world.keysHeld++;
      world.keysTotal++;
      world.score += SCORE.key;
      burst(world, cell.x, cell.y, '#f2c14e', 20, 2.1);
      floatText(world, cell.x, cell.y - 0.5, 'SUN KEY!', '#f2c14e');
      if (gateOpen(world)) {
        say(world, 'Every sun key found — the exit gate swings open!');
        emit(world, 'gateOpen');
        burst(world, world.exit.x, world.exit.y, '#f2c14e', 26, 2.4);
      } else {
        say(world, `Sun key ${world.keysHeld} of ${world.keys.length}. The gate still sleeps.`);
        emit(world, 'key');
      }
    }
  }
  for (const oil of world.oils) {
    if (!oil.taken && oil.x === cell.x && oil.y === cell.y) {
      oil.taken = true;
      world.player.lightT = PLAYER.oilSeconds;
      burst(world, cell.x, cell.y, '#ff9a3c', 16);
      floatText(world, cell.x, cell.y - 0.4, 'LANTERN BLAZES', '#ff9a3c');
      say(world, 'Lantern oil — your light reaches much farther for a while.');
      emit(world, 'oil');
    }
  }
  for (const heart of world.heartPickups) {
    if (!heart.taken && heart.x === cell.x && heart.y === cell.y) {
      heart.taken = true;
      if (world.hearts < PLAYER.hearts) world.hearts++;
      world.score += SCORE.heart;
      burst(world, cell.x, cell.y, '#ff8fa3', 16);
      floatText(world, cell.x, cell.y - 0.4, '+HEART', '#ff8fa3');
      emit(world, 'heart');
    }
  }
}

function arriveAt(world, cell) {
  world.player.cell = { ...cell };
  world.levelSteps++;
  world.runSteps++;
  revealAround(world, cell.x, cell.y, world.player.lightT > 0 ? 3.1 : 2.4);
  collectAt(world, cell);
  emit(world, 'step');
  if (cell.x === world.exit.x && cell.y === world.exit.y) {
    if (gateOpen(world)) finishLevel(world);
    else if (world.lockedWarnT <= 0) {
      world.lockedWarnT = 2.4;
      say(world, `The gate is locked — ${keysRemaining(world)} sun key${keysRemaining(world) > 1 ? 's' : ''} still hide in the hedge.`);
      emit(world, 'gateLocked');
    }
  }
}

function finishLevel(world) {
  const parBonus = Math.max(0, Math.round(world.spec.par - world.levelTime)) * SCORE.parBonusPerSecond;
  const exploredBonus = exploredPercent(world) * SCORE.exploredBonusPerPercent;
  const total = SCORE.levelClear + parBonus + exploredBonus;
  world.score += total;
  world.clearBonus = {
    level: world.spec.name,
    time: world.levelTime,
    steps: world.levelSteps,
    solution: world.solutionLength,
    gems: world.levelGems,
    gemsHere: world.gems.length,
    explored: exploredPercent(world),
    par: world.spec.par,
    parBonus, exploredBonus, total,
  };
  burst(world, world.exit.x, world.exit.y, '#f2c14e', 34, 2.8);
  burst(world, world.exit.x, world.exit.y, '#3fd9c0', 24, 2.0);
  if (world.levelIndex >= LEVELS.length - 1) {
    world.screen = 'win';
    world.grade = gradeFor(world);
    emit(world, 'win');
  } else {
    world.screen = 'clear';
    emit(world, 'clear');
  }
}

export function gradeFor(world) {
  const pars = LEVELS.reduce((sum, l) => sum + l.par, 0);
  const ratio = world.runTime / pars;
  if (ratio <= 0.85 && world.hearts >= 3) return 'S — Lantern Legend';
  if (ratio <= 1.15) return 'A — Hedge Whisperer';
  if (ratio <= 1.6) return 'B — Steady Keeper';
  if (ratio <= 2.2) return 'C — Scenic Route';
  return 'D — The Hedge Knows Your Name';
}

function nextPlayerTarget(world, input) {
  const player = world.player;
  if (world.route.length > 0) return world.route.shift();
  const dir = input.heldDir ?? world.queuedDir;
  if (!dir) return null;
  const next = { x: player.cell.x + dir.x, y: player.cell.y + dir.y };
  if (isOpen(world.grid, next.x, next.y)) {
    player.facing = dir;
    world.queuedDir = null;
    return next;
  }
  // A held key into a hedge: keep facing it, so a turn at the next
  // junction answers the instant the corridor opens.
  player.facing = dir;
  return null;
}

function movePlayer(world, dt, input) {
  const player = world.player;
  const sprinting = input.sprint && player.stamina > 1 && player.target;
  if (sprinting) player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * dt);
  else player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * dt);

  if (!player.target) {
    player.target = nextPlayerTarget(world, input);
    player.moving = Boolean(player.target);
    if (!player.target) return;
  }
  const onBramble = world.brambles.has(`${player.cell.x},${player.cell.y}`);
  const speed = (sprinting ? PLAYER.sprintSpeed : PLAYER.speed) * (onBramble ? 0.55 : 1);
  const dx = player.target.x - player.x;
  const dy = player.target.y - player.y;
  const dist = Math.hypot(dx, dy);
  const step = speed * dt;
  player.walkPhase += dt * (sprinting ? 13 : 9);
  if (step >= dist) {
    player.x = player.target.x;
    player.y = player.target.y;
    const arrived = player.target;
    player.target = null;
    arriveAt(world, arrived);
    if (world.screen === 'playing') {
      player.target = nextPlayerTarget(world, input);
      player.moving = Boolean(player.target);
    }
  } else {
    player.x += (dx / dist) * step;
    player.y += (dy / dist) * step;
    player.facing = { x: Math.sign(dx), y: Math.sign(dy) };
  }
}

function moveWisp(world, wisp, dt) {
  const player = world.player;
  if (!wisp.target) {
    const distToPlayer = Math.abs(wisp.cell.x - player.cell.x) + Math.abs(wisp.cell.y - player.cell.y);
    wisp.chasing = distToPlayer <= 7;
    let next = null;
    if (wisp.chasing) {
      const route = findRoute(world.grid, wisp.cell, player.cell);
      if (route && route.length > 0) next = route[0];
    }
    if (!next) {
      const options = openNeighbours(world.grid, wisp.cell.x, wisp.cell.y);
      // Wander, but prefer not to double straight back.
      const forward = options.filter((c) => !(wisp.last && c.x === wisp.last.x && c.y === wisp.last.y));
      const pool = forward.length > 0 ? forward : options;
      next = pool[Math.floor(Math.random() * pool.length)] ?? null;
    }
    if (!next) return;
    wisp.last = { ...wisp.cell };
    wisp.target = next;
  }
  const speed = wisp.speed * (wisp.chasing ? 1.18 : 0.82);
  const dx = wisp.target.x - wisp.x;
  const dy = wisp.target.y - wisp.y;
  const dist = Math.hypot(dx, dy);
  const step = speed * dt;
  if (step >= dist) {
    wisp.x = wisp.target.x;
    wisp.y = wisp.target.y;
    wisp.cell = { ...wisp.target };
    wisp.target = null;
  } else {
    wisp.x += (dx / dist) * step;
    wisp.y += (dy / dist) * step;
  }
}

function checkWispTouch(world) {
  const player = world.player;
  if (player.invulnerableT > 0) return;
  for (const wisp of world.wisps) {
    if (Math.hypot(wisp.x - player.x, wisp.y - player.y) < 0.52) {
      world.hearts--;
      player.invulnerableT = PLAYER.invulnerableSeconds;
      world.runTime += PLAYER.hurtTimePenalty;
      world.levelTime += PLAYER.hurtTimePenalty;
      burst(world, player.x, player.y, '#7fd4ff', 22, 2.2);
      floatText(world, player.x, player.y - 0.6, `-${PLAYER.hurtTimePenalty}s`, '#ff6b6b');
      // The wisp spends itself and drifts back to a far corner.
      const dist = distancesFrom(world.grid, player.cell);
      const far = farthestCell(dist).cell;
      if (far) { wisp.cell = { ...far }; wisp.x = far.x; wisp.y = far.y; wisp.target = null; }
      if (world.hearts <= 0) {
        world.screen = 'lose';
        emit(world, 'lose');
      } else {
        say(world, `A wisp snuffs your lantern! ${world.hearts} heart${world.hearts > 1 ? 's' : ''} left, +${PLAYER.hurtTimePenalty}s on the clock.`);
        emit(world, 'hurt');
      }
      return;
    }
  }
}

export function updateWorld(world, dt, input) {
  world.time += dt;
  if (world.messageT > 0) world.messageT -= dt;
  world.particles = world.particles.filter((p) => {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 1.4 * dt;
    return p.life > 0;
  });
  world.floaters = world.floaters.filter((f) => {
    f.life -= dt;
    f.y -= dt * 0.55;
    return f.life > 0;
  });
  if (world.screen !== 'playing') return;

  world.runTime += dt;
  world.levelTime += dt;
  if (world.lockedWarnT > 0) world.lockedWarnT -= dt;
  if (world.pingT > 0) world.pingT -= dt;
  if (world.player.invulnerableT > 0) world.player.invulnerableT -= dt;
  if (world.player.lightT > 0) world.player.lightT -= dt;

  movePlayer(world, dt, input);
  if (world.screen !== 'playing') return;
  for (const wisp of world.wisps) moveWisp(world, wisp, dt);
  checkWispTouch(world);

  // A cold shiver in the sound when a wisp is hunting close by.
  world.wispWarnT -= dt;
  const nearest = Math.min(...world.wisps.map((w) => Math.hypot(w.x - world.player.x, w.y - world.player.y)), 99);
  if (nearest < 3.2 && world.wispWarnT <= 0) {
    world.wispWarnT = 1.4;
    emit(world, 'wispNear');
  }
}

export function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export { DIRS };
