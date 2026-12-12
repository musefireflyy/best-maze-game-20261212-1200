// Maze growing and route-finding.
// A maze is a grid of cells: 1 is hedge wall, 0 is open path. The keeper,
// the wisps and the click-to-walk tool all share the same breadth-first
// route finder, so nothing ever walks through a hedge.

export const DIRS = [
  { x: 0, y: -1, name: 'up' },
  { x: 1, y: 0, name: 'right' },
  { x: 0, y: 1, name: 'down' },
  { x: -1, y: 0, name: 'left' },
];

export function growMaze(cols, rows, braid, rng) {
  const grid = Array.from({ length: rows }, () => Array(cols).fill(1));
  const stack = [{ x: 1, y: 1 }];
  grid[1][1] = 0;
  while (stack.length > 0) {
    const here = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ x: here.x + d.x * 2, y: here.y + d.y * 2, wx: here.x + d.x, wy: here.y + d.y }))
      .filter((c) => c.x > 0 && c.y > 0 && c.x < cols - 1 && c.y < rows - 1 && grid[c.y][c.x] === 1);
    if (options.length === 0) { stack.pop(); continue; }
    const next = rng.pick(options);
    grid[next.wy][next.wx] = 0;
    grid[next.y][next.x] = 0;
    stack.push({ x: next.x, y: next.y });
  }
  // Braiding knocks out a few extra hedge walls, turning dead ends into
  // loops: a wrong turn can circle back instead of always backtracking,
  // and a chasing wisp can be shaken off around a loop.
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (grid[y][x] !== 1) continue;
      const horizontal = grid[y][x - 1] === 0 && grid[y][x + 1] === 0 && grid[y - 1][x] === 1 && grid[y + 1][x] === 1;
      const vertical = grid[y - 1][x] === 0 && grid[y + 1][x] === 0 && grid[y][x - 1] === 1 && grid[y][x + 1] === 1;
      if ((horizontal || vertical) && rng.next() < braid) grid[y][x] = 0;
    }
  }
  return grid;
}

export function isOpen(grid, x, y) {
  return y >= 0 && y < grid.length && x >= 0 && x < grid[0].length && grid[y][x] === 0;
}

export function openNeighbours(grid, x, y) {
  return DIRS
    .map((d) => ({ x: x + d.x, y: y + d.y }))
    .filter((c) => isOpen(grid, c.x, c.y));
}

export function isDeadEnd(grid, x, y) {
  return isOpen(grid, x, y) && openNeighbours(grid, x, y).length === 1;
}

// Breadth-first distances from one cell to every reachable path cell.
export function distancesFrom(grid, start) {
  const dist = new Map();
  const queue = [{ x: start.x, y: start.y }];
  dist.set(`${start.x},${start.y}`, 0);
  for (let head = 0; head < queue.length; head++) {
    const here = queue[head];
    const d = dist.get(`${here.x},${here.y}`);
    for (const next of openNeighbours(grid, here.x, here.y)) {
      const key = `${next.x},${next.y}`;
      if (!dist.has(key)) { dist.set(key, d + 1); queue.push(next); }
    }
  }
  return dist;
}

// The shortest route between two cells, as a list of cells to step onto.
// `allowed` can fence the route to explored ground (the click-to-walk tool).
export function findRoute(grid, start, goal, allowed = null) {
  if (start.x === goal.x && start.y === goal.y) return [];
  const cameFrom = new Map();
  const seen = new Set([`${start.x},${start.y}`]);
  const queue = [{ x: start.x, y: start.y }];
  for (let head = 0; head < queue.length; head++) {
    const here = queue[head];
    for (const next of openNeighbours(grid, here.x, here.y)) {
      const key = `${next.x},${next.y}`;
      if (seen.has(key)) continue;
      if (allowed && !allowed(next.x, next.y)) continue;
      seen.add(key);
      cameFrom.set(key, here);
      if (next.x === goal.x && next.y === goal.y) {
        const route = [next];
        let cursor = here;
        while (!(cursor.x === start.x && cursor.y === start.y)) {
          route.unshift(cursor);
          cursor = cameFrom.get(`${cursor.x},${cursor.y}`);
        }
        return route;
      }
      queue.push(next);
    }
  }
  return null;
}

export function farthestCell(dist) {
  let best = null;
  let bestDist = -1;
  for (const [key, d] of dist) {
    if (d > bestDist) {
      const [x, y] = key.split(',').map(Number);
      best = { x, y };
      bestDist = d;
    }
  }
  return { cell: best, distance: bestDist };
}

// Scatter helper: choose open cells far from the start and from each other,
// preferring dead ends (the natural hiding places for keys and gems).
export function scatterCells(grid, dist, rng, count, { minDist = 6, preferDeadEnds = true, taken = new Set() } = {}) {
  const candidates = [];
  for (let y = 1; y < grid.length - 1; y++) {
    for (let x = 1; x < grid[0].length - 1; x++) {
      if (!isOpen(grid, x, y) || taken.has(`${x},${y}`)) continue;
      const d = dist.get(`${x},${y}`) ?? 0;
      if (d < minDist) continue;
      candidates.push({ x, y, d, dead: isDeadEnd(grid, x, y) });
    }
  }
  const shuffled = rng.shuffle(candidates);
  shuffled.sort((a, b) => {
    const deadScore = preferDeadEnds ? (b.dead - a.dead) * 1000 : 0;
    return deadScore + (b.d - a.d) * 0.35;
  });
  const chosen = [];
  for (const cell of shuffled) {
    if (chosen.length >= count) break;
    if (chosen.some((c) => Math.abs(c.x - cell.x) + Math.abs(c.y - cell.y) < 4)) continue;
    chosen.push({ x: cell.x, y: cell.y });
    taken.add(`${cell.x},${cell.y}`);
  }
  // Relax the spacing rule if the maze was too tight to fill the order.
  for (const cell of shuffled) {
    if (chosen.length >= count) break;
    if (!taken.has(`${cell.x},${cell.y}`)) {
      chosen.push({ x: cell.x, y: cell.y });
      taken.add(`${cell.x},${cell.y}`);
    }
  }
  return chosen;
}
