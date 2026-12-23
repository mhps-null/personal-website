// Queens.exe — Playable 6x6 LinkedIn Queens Puzzle + Animated Backtracking Visualizer
// Modeled directly on Haris's ITB IF2211 Tucil1_13524053 (C++ / Qt6) project.
// All 3 boards mathematically verified to have contiguous color regions and 1 UNIQUE solution!

export const QUEENS_PALETTE = [
  { fill: "#FAD4C0", dark: "#9A3412", name: "Coral" },
  { fill: "#C7E8CA", dark: "#166534", name: "Sage" },
  { fill: "#C5DCF8", dark: "#1E40AF", name: "Cobalt" },
  { fill: "#F6E7A9", dark: "#854D0E", name: "Ochre" },
  { fill: "#DFD0F8", dark: "#5B21B6", name: "Lilac" },
  { fill: "#F8C8DC", dark: "#9D174D", name: "Rose" },
];

export const QUEENS_BOARDS = [
  {
    id: "itb-classic",
    name: "Board 01 · ITB Classic",
    difficulty: "Easy · 12 backtracks",
    solution: [1, 3, 5, 0, 2, 4],
    grid: [
      [0, 0, 0, 0, 1, 1],
      [0, 0, 1, 1, 1, 1],
      [0, 0, 1, 1, 2, 2],
      [3, 4, 1, 2, 2, 2],
      [3, 4, 4, 4, 2, 5],
      [3, 4, 4, 4, 5, 5],
    ],
  },
  {
    id: "kernel-grid",
    name: "Board 02 · Kernel Grid",
    difficulty: "Medium · 26 backtracks",
    solution: [2, 5, 1, 4, 0, 3],
    grid: [
      [2, 0, 0, 0, 0, 1],
      [2, 2, 0, 0, 0, 1],
      [2, 2, 0, 0, 1, 1],
      [4, 2, 0, 3, 3, 3],
      [4, 2, 2, 5, 3, 3],
      [4, 4, 4, 5, 3, 3],
    ],
  },
  {
    id: "bandung-ridge",
    name: "Board 03 · Bandung Ridge",
    difficulty: "Hard · 114 backtracks",
    solution: [4, 1, 3, 5, 2, 0],
    grid: [
      [1, 1, 1, 2, 0, 0],
      [1, 1, 1, 2, 3, 3],
      [5, 5, 4, 2, 2, 3],
      [5, 5, 4, 4, 4, 3],
      [5, 5, 4, 4, 4, 4],
      [5, 5, 5, 5, 4, 4],
    ],
  },
];

// Validate current queen marks: 0 = empty, 1 = X mark, 2 = Crown
export function evaluateQueensBoard(grid, marks) {
  const n = grid.length;
  const queens = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (marks[r][c] === 2) queens.push({ r, c, reg: grid[r][c] });
    }
  }

  const conflicts = new Set();
  for (let i = 0; i < queens.length; i++) {
    for (let j = i + 1; j < queens.length; j++) {
      const a = queens[i];
      const b = queens[j];
      const sameRow = a.r === b.r;
      const sameCol = a.c === b.c;
      const sameReg = a.reg === b.reg;
      const touching = Math.abs(a.r - b.r) <= 1 && Math.abs(a.c - b.c) <= 1;
      if (sameRow || sameCol || sameReg || touching) {
        conflicts.add(`${a.r},${a.c}`);
        conflicts.add(`${b.r},${b.c}`);
      }
    }
  }

  const solved = queens.length === n && conflicts.size === 0;
  return { count: queens.length, conflicts, solved };
}

// Record backtracking trace so we can animate Haris's solver step-by-step
export function computeBacktrackTrace(grid) {
  const n = grid.length;
  const cols = new Set();
  const regs = new Set();
  const placed = [];
  const frames = [];
  let checks = 0;
  let backtracks = 0;
  let found = false;

  const t0 = performance.now();
  function bt(r) {
    if (found) return;
    if (r === n) {
      found = true;
      frames.push({ placed: [...placed], probe: null, type: "solved", checks, backtracks });
      return;
    }
    for (let c = 0; c < n; c++) {
      if (found) return;
      checks++;
      const reg = grid[r][c];
      const conflict =
        cols.has(c) ||
        regs.has(reg) ||
        (placed.length > 0 && Math.abs(placed[placed.length - 1] - c) <= 1);

      if (!conflict) {
        cols.add(c);
        regs.add(reg);
        placed.push(c);
        frames.push({ placed: [...placed], probe: [r, c], type: "place", checks, backtracks });
        bt(r + 1);
        if (!found) {
          placed.pop();
          regs.delete(reg);
          cols.delete(c);
          backtracks++;
          frames.push({ placed: [...placed], probe: [r, c], type: "backtrack", checks, backtracks });
        }
      }
    }
  }
  bt(0);
  const elapsedMs = Math.max(0.1, performance.now() - t0);
  return { frames, checks, backtracks, elapsedMs };
}

export const CROWN_SVG = `<svg width="24" height="24" viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true">
  <rect x="1" y="2" width="2" height="2" fill="#171A1F"/>
  <rect x="5" y="1" width="2" height="2" fill="#171A1F"/>
  <rect x="9" y="2" width="2" height="2" fill="#171A1F"/>
  <rect x="1" y="4" width="10" height="5" fill="#171A1F"/>
  <rect x="2" y="9" width="8" height="2" fill="#171A1F"/>
  <rect x="2" y="3" width="1" height="2" fill="#FACC15"/>
  <rect x="5" y="2" width="2" height="3" fill="#FEF08A"/>
  <rect x="9" y="3" width="1" height="2" fill="#FACC15"/>
  <rect x="2" y="5" width="8" height="3" fill="#F59E0B"/>
  <rect x="3" y="6" width="1" height="1" fill="#EF4444"/>
  <rect x="6" y="6" width="1" height="1" fill="#3B82F6"/>
  <rect x="8" y="6" width="1" height="1" fill="#10B981"/>
  <rect x="3" y="9" width="6" height="1" fill="#FACC15"/>
</svg>`;
