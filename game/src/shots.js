// Staged scenes for the entry screenshots (?shot=play|start|deep|end).
// Each one is the real game in a real state a player could reach: the
// keeper part-way through a garden, map half filled, clock running,
// a wisp on the scent — never a mock-up.

import { startRun, startLevel, say, gradeFor } from './world.js';
import { findRoute, distancesFrom } from './maze.js';
import { PLAYER } from './config.js';

function reveal(world, cx, cy, radius = 2.4) {
  const r = Math.ceil(radius);
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      if (Math.hypot(x - cx, y - cy) <= radius && world.grid[y]?.[x] === 0) {
        world.explored.add(`${x},${y}`);
      }
    }
  }
}

// Walk the keeper along the true route toward a goal, filling the map
// exactly as playing those steps would.
function walkToward(world, goal, fraction) {
  const route = findRoute(world.grid, world.start, goal) ?? [];
  const upto = Math.max(1, Math.floor(route.length * fraction));
  for (let i = 0; i < upto; i++) reveal(world, route[i].x, route[i].y);
  const here = route[upto - 1] ?? world.start;
  world.player.cell = { ...here };
  world.player.x = here.x;
  world.player.y = here.y;
  world.player.facing = { x: 1, y: 0 };
  world.player.moving = true;
  world.player.walkPhase = 2.1;
  return { route, upto };
}

function takeSome(world, items, count) {
  let taken = 0;
  for (const item of items) {
    if (taken >= count) break;
    item.taken = true; taken++;
  }
  return taken;
}

function placeWispsNear(world, offsets) {
  const dist = distancesFrom(world.grid, world.player.cell);
  const near = [...dist.entries()]
    .map(([key, d]) => { const [x, y] = key.split(',').map(Number); return { x, y, d }; })
    .filter((c) => c.d >= 3 && c.d <= 8)
    .sort((a, b) => a.d - b.d);
  world.wisps.forEach((wisp, i) => {
    const spot = near[Math.min(near.length - 1, (offsets[i] ?? i * 5))];
    if (spot) {
      wisp.cell = { x: spot.x, y: spot.y };
      wisp.x = spot.x;
      wisp.y = spot.y;
      wisp.target = null;
      wisp.chasing = i === 0;
    }
  });
}

export function stageShot(world, name) {
  if (name === 'start') {
    startLevel(world, 0, { keepRun: false });
    world.screen = 'title';
    walkToward(world, world.exit, 0.22);
    world.player.moving = false;
    world.runTime = 0;
    world.runSteps = 0;
    world.score = 0;
    return;
  }

  if (name === 'deep') {
    startRun(world);
    startLevel(world, 3);
    world.screen = 'playing';
    const keyGoal = world.keys[2] ?? world.exit;
    walkToward(world, keyGoal, 0.78);
    // Two of the three sun keys already in the keeper's pocket.
    world.keys[0].taken = true;
    world.keys[1].taken = true;
    world.keysHeld = 2;
    world.keysTotal = 6;
    world.levelGems = takeSome(world, world.gems, 5);
    world.gemsTotal = 21;
    world.player.lightT = 11;
    world.player.stamina = 64;
    world.hearts = 2;
    world.runTime = 402;
    world.levelTime = 121;
    world.runSteps = 486;
    world.levelSteps = 148;
    world.score = 3650;
    world.chalkLeft = 9;
    const route = findRoute(world.grid, world.start, world.player.cell) ?? [];
    for (const at of [0.3, 0.55, 0.8]) {
      const cell = route[Math.floor(route.length * at)];
      if (cell) world.chalk.add(`${cell.x},${cell.y}`);
    }
    world.pingsLeft = 2;
    world.pingT = 2.6;
    world.pingTarget = { x: keyGoal.x, y: keyGoal.y, isExit: false };
    reveal(world, keyGoal.x, keyGoal.y, 1.6);
    placeWispsNear(world, [0, 9, 18]);
    say(world, 'Lantern oil — your light reaches much farther for a while.', 9);
    return;
  }

  if (name === 'end') {
    startRun(world);
    startLevel(world, 4);
    walkToward(world, world.exit, 1);
    world.player.cell = { ...world.exit };
    world.player.x = world.exit.x;
    world.player.y = world.exit.y;
    for (const key of world.keys) key.taken = true;
    world.keysHeld = world.keys.length;
    world.keysTotal = 11;
    world.levelGems = takeSome(world, world.gems, 9);
    world.gemsTotal = 38;
    world.hearts = 3;
    world.runTime = 548;
    world.levelTime = 176;
    world.runSteps = 612;
    world.levelSteps = 171;
    world.score = 5925;
    world.screen = 'win';
    world.grade = gradeFor(world);
    return;
  }

  // 'play' — the cover: mid-run in the second garden, one key found,
  // compass ping swinging toward the second, a wisp giving chase.
  startRun(world);
  startLevel(world, 1);
  world.screen = 'playing';
  const secondKey = world.keys[1] ?? world.exit;
  walkToward(world, secondKey, 0.62);
  world.keys[0].taken = true;
  world.keysHeld = 1;
  world.keysTotal = 2;
  world.levelGems = takeSome(world, world.gems, 4);
  world.gemsTotal = 9;
  world.player.stamina = 78;
  world.hearts = 3;
  world.runTime = 167;
  world.levelTime = 84;
  world.runSteps = 203;
  world.levelSteps = 96;
  world.score = 1750;
  world.chalkLeft = 11;
  const route = findRoute(world.grid, world.start, world.player.cell) ?? [];
  for (const at of [0.35, 0.7]) {
    const cell = route[Math.floor(route.length * at)];
    if (cell) world.chalk.add(`${cell.x},${cell.y}`);
  }
  world.pingsLeft = 2;
  world.pingT = 2.8;
  world.pingTarget = { x: secondKey.x, y: secondKey.y, isExit: false };
  reveal(world, secondKey.x, secondKey.y, 1.6);
  placeWispsNear(world, [1, 14]);
  say(world, 'The compass needle swings toward a sun key.', 9);
  void PLAYER;
}
