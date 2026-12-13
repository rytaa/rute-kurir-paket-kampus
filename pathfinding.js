/**
 * Modul Logika Pencarian Jalur Cerdas (Intelligent Search Core)
 * Berisi pemodelan grid kampus 16x24, struktur data MinHeap, fungsi heuristik,
 * serta implementasi BFS, Dijkstra, Greedy Best-First Search, dan A*.
 */

const CampusPathfinder = (() => {
  const ROWS = 16;
  const COLS = 24;
  const SQRT2 = Math.SQRT2;

  const CELL_CLEAR = 0;
  const CELL_BUILDING = 1;
  const CELL_BUSY = 2;
  const CELL_CLOSED = 3;

  const LOCATIONS = [
    { id: 'gerbang', name: 'Gerbang Utama', r: 15, c: 11 },
    { id: 'rektorat', name: 'Rektorat', r: 4, c: 4 },
    { id: 'perpustakaan', name: 'Perpustakaan', r: 4, c: 11 },
    { id: 'gedung_a', name: 'Gedung A', r: 4, c: 19 },
    { id: 'lab', name: 'Lab Komputer', r: 9, c: 4 },
    { id: 'kantin', name: 'Kantin', r: 9, c: 10 },
    { id: 'gedung_b', name: 'Gedung B', r: 9, c: 19 },
    { id: 'masjid', name: 'Masjid', r: 14, c: 4 },
    { id: 'gedung_c', name: 'Gedung C', r: 14, c: 19 }
  ];

  const BUILDINGS = [
    { label: 'REKTORAT', r1: 1, c1: 2, r2: 3, c2: 6 },
    { label: 'PERPUSTAKAAN', r1: 1, c1: 9, r2: 3, c2: 14 },
    { label: 'GEDUNG A', r1: 1, c1: 17, r2: 3, c2: 21 },
    { label: 'LAB KOMP.', r1: 6, c1: 2, r2: 8, c2: 6 },
    { label: 'KANTIN', r1: 6, c1: 9, r2: 8, c2: 13 },
    { label: 'GEDUNG B', r1: 6, c1: 17, r2: 8, c2: 21 },
    { label: 'MASJID', r1: 11, c1: 2, r2: 13, c2: 6 },
    { label: 'TAMAN', r1: 11, c1: 9, r2: 13, c2: 14 },
    { label: 'GEDUNG C', r1: 11, c1: 17, r2: 13, c2: 21 }
  ];

  const DIRS_4 = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const DIRS_8 = [
    [-1, 0], [1, 0], [0, -1], [0, 1],
    [-1, -1], [-1, 1], [1, -1], [1, 1]
  ];

  const keyOf = (r, c) => r * COLS + c;

  function createInitialGrid() {
    const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(CELL_CLEAR));

    for (const b of BUILDINGS) {
      for (let r = b.r1; r <= b.r2; r++) {
        for (let c = b.c1; c <= b.c2; c++) {
          grid[r][c] = CELL_BUILDING;
        }
      }
    }

    // Jalan ramai default di persimpangan Lab Komputer dan Kantin
    for (let r = 9; r <= 10; r++) {
      for (let c = 5; c <= 9; c++) {
        grid[r][c] = CELL_BUSY;
      }
    }
    grid[8][7] = CELL_BUSY;
    grid[8][8] = CELL_BUSY;

    for (const loc of LOCATIONS) {
      grid[loc.r][loc.c] = CELL_CLEAR;
    }
    return grid;
  }

  function isWalkable(grid, r, c) {
    if (r < 0 || c < 0 || r >= ROWS || c >= COLS) return false;
    const v = grid[r][c];
    return v === CELL_CLEAR || v === CELL_BUSY;
  }

  function cellStepCost(grid, r, c) {
    return grid[r][c] === CELL_BUSY ? 5 : 1;
  }

  function heuristic(r1, c1, r2, c2, isDiag) {
    const dx = Math.abs(r1 - r2);
    const dy = Math.abs(c1 - c2);
    if (!isDiag) {
      return dx + dy;
    }
    return (dx + dy) + (SQRT2 - 2) * Math.min(dx, dy);
  }

  function neighbors(grid, r, c, isDiag) {
    const dirs = isDiag ? DIRS_8 : DIRS_4;
    const list = [];
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (!isWalkable(grid, nr, nc)) continue;
      const diagMove = dr !== 0 && dc !== 0;
      if (diagMove && (!isWalkable(grid, r + dr, c) || !isWalkable(grid, r, c + dc))) continue;
      const cost = cellStepCost(grid, nr, nc) * (diagMove ? SQRT2 : 1);
      list.push({ r: nr, c: nc, cost });
    }
    return list;
  }

  class MinHeap {
    constructor() {
      this.items = [];
    }
    get size() {
      return this.items.length;
    }
    push(el) {
      const a = this.items;
      a.push(el);
      let i = a.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (a[p].f <= a[i].f) break;
        [a[p], a[i]] = [a[i], a[p]];
        i = p;
      }
    }
    pop() {
      const a = this.items;
      const top = a[0];
      const end = a.pop();
      if (a.length > 0) {
        a[0] = end;
        let i = 0;
        while (true) {
          const l = i * 2 + 1;
          const r = l + 1;
          let smallest = i;
          if (l < a.length && a[l].f < a[smallest].f) smallest = l;
          if (r < a.length && a[r].f < a[smallest].f) smallest = r;
          if (smallest === i) break;
          [a[i], a[smallest]] = [a[smallest], a[i]];
          i = smallest;
        }
      }
      return top;
    }
  }

  function buildSearchResult(algoName, start, goal, parent, gMap, order, found, isDiag) {
    const path = [];
    if (found) {
      let cur = { r: goal.r, c: goal.c };
      while (cur) {
        path.push(cur);
        cur = parent.get(keyOf(cur.r, cur.c));
      }
      path.reverse();
    }
    const totalCost = found ? gMap.get(keyOf(goal.r, goal.c)) : null;
    return {
      algoName,
      found,
      order,
      path,
      visitedCount: order.length,
      steps: found ? path.length - 1 : null,
      cost: totalCost,
      heuristicName: algoName === 'BFS' || algoName === 'Dijkstra'
        ? 'Tidak digunakan'
        : (isDiag ? 'Octile Distance' : 'Manhattan Distance')
    };
  }

  function runBFS(grid, start, goal, isDiag) {
    const queue = [{ r: start.r, c: start.c, g: 0 }];
    let head = 0;
    const parent = new Map([[keyOf(start.r, start.c), null]]);
    const gMap = new Map([[keyOf(start.r, start.c), 0]]);
    const order = [];
    let found = false;

    while (head < queue.length) {
      const cur = queue[head++];
      order.push({ r: cur.r, c: cur.c, g: cur.g, h: 0, f: order.length });
      if (cur.r === goal.r && cur.c === goal.c) {
        found = true;
        break;
      }
      for (const nb of neighbors(grid, cur.r, cur.c, isDiag)) {
        const id = keyOf(nb.r, nb.c);
        if (parent.has(id)) continue;
        parent.set(id, { r: cur.r, c: cur.c });
        const ng = cur.g + nb.cost;
        gMap.set(id, ng);
        queue.push({ r: nb.r, c: nb.c, g: ng });
      }
    }

    return buildSearchResult('BFS', start, goal, parent, gMap, order, found, isDiag);
  }

  function runBestFirst(type, grid, start, goal, isDiag) {
    const heap = new MinHeap();
    const startId = keyOf(start.r, start.c);
    const parent = new Map([[startId, null]]);
    const gMap = new Map([[startId, 0]]);
    const closed = new Set();
    const order = [];
    let found = false;

    const h0 = heuristic(start.r, start.c, goal.r, goal.c, isDiag);
    const f0 = type === 'dijkstra' ? 0 : h0;
    heap.push({ r: start.r, c: start.c, g: 0, h: h0, f: f0 });

    while (heap.size > 0) {
      const cur = heap.pop();
      const id = keyOf(cur.r, cur.c);
      if (closed.has(id)) continue;
      closed.add(id);
      order.push(cur);

      if (cur.r === goal.r && cur.c === goal.c) {
        found = true;
        break;
      }

      for (const nb of neighbors(grid, cur.r, cur.c, isDiag)) {
        const nid = keyOf(nb.r, nb.c);
        if (closed.has(nid)) continue;
        const ng = cur.g + nb.cost;

        if (type === 'greedy') {
          if (parent.has(nid)) continue;
        } else {
          if (gMap.has(nid) && gMap.get(nid) <= ng) continue;
        }

        gMap.set(nid, ng);
        parent.set(nid, { r: cur.r, c: cur.c });
        const nh = heuristic(nb.r, nb.c, goal.r, goal.c, isDiag);
        const nf = type === 'dijkstra' ? ng : type === 'greedy' ? nh : ng + nh;
        heap.push({ r: nb.r, c: nb.c, g: ng, h: nh, f: nf });
      }
    }

    const label = type === 'dijkstra' ? 'Dijkstra' : type === 'greedy' ? 'Greedy Best-First' : 'A*';
    return buildSearchResult(label, start, goal, parent, gMap, order, found, isDiag);
  }

  return {
    ROWS,
    COLS,
    CELL_CLEAR,
    CELL_BUILDING,
    CELL_BUSY,
    CELL_CLOSED,
    LOCATIONS,
    BUILDINGS,
    keyOf,
    createInitialGrid,
    isWalkable,
    runBFS,
    runBestFirst
  };
})();
