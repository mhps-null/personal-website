// Haris OS — All 10 Interactive Desktop Applications + Clean Doc View Renderer
import {
  PROFILE,
  PROJECTS,
  SKILLS,
  PC_BUILD,
  PLAYGROUND,
  generateHeatmapData,
} from "./data.js";
import { mountSchedulerWidget, WORKER_BASE } from "./scheduler.js";
import { mountNowFeedWidget } from "./nowfeed.js";
import {
  fetchGithubTelemetry,
  askHarisLive,
  analyzeJobFitLive,
  formatRichText,
  fetchGuestbookLive,
  postGuestbookLive,
  toggleGuestbookUpvoteLive,
  mountTurnstile,
  formatRelativeAge,
} from "./playground_api.js";
import {
  QUEENS_BOARDS,
  QUEENS_PALETTE,
  CROWN_SVG,
  evaluateQueensBoard,
  computeBacktrackTrace,
} from "./queens.js";
import { TRACKS } from "./audio.js";

const heatmapCells = generateHeatmapData();

function esc(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

// =========================================================================
// APP REGISTRY METADATA
// =========================================================================
export const APP_DEFS = {
  haris: {
    id: "haris",
    title: "Haris.md",
    label: "Haris.md",
    icon: "haris",
    width: 720,
    height: 484,
    rail: "left",
    dock: true,
    desc: "Identity, live portrait & quick launch",
  },
  projects: {
    id: "projects",
    title: "Projects — 22 Engineering Works",
    label: "Projects",
    icon: "projects",
    width: 810,
    height: 548,
    rail: "left",
    dock: true,
    desc: "12 flagship highlights + full 22-project GitHub archive",
  },
  queens: {
    id: "queens",
    title: "Queens.exe — Backtracking Solver",
    label: "Queens.exe",
    icon: "queens",
    width: 660,
    height: 518,
    rail: "left",
    dock: true,
    desc: "Playable 6×6 LinkedIn Queens + live solver visualizer",
  },
  custompc: {
    id: "custompc",
    title: "CustomPC.sys — AM5 Workstation",
    label: "CustomPC.sys",
    icon: "custompc",
    width: 780,
    height: 545,
    rail: "left",
    dock: true,
    desc: "Interactive AM5 hardware cutaway & build log",
  },
  skills: {
    id: "skills",
    title: "Skills.bin — Disciplines & Stack",
    label: "Skills.bin",
    icon: "skills",
    width: 690,
    height: 492,
    rail: "left",
    dock: false,
    desc: "4 engineering tracks mapped to real projects",
  },
  playground: {
    id: "playground",
    title: "Playground — Telemetry, Guestbook & Now Feed",
    label: "Playground",
    icon: "playground",
    width: 820,
    height: 556,
    rail: "right",
    dock: true,
    desc: "365-day heatmap, guestbook, Now Feed, Ask Haris AI & JD Fit",
  },
  schedule: {
    id: "schedule",
    title: "Schedule.cal — Appointment Scheduler (WIB)",
    label: "Schedule.cal",
    icon: "schedule",
    width: 760,
    height: 422,
    rail: "right",
    dock: true,
    desc: "Live Google Calendar availability & appointment booking",
  },
  contact: {
    id: "contact",
    title: "Contact.eml — Send Direct Message",
    label: "Contact.eml",
    icon: "contact",
    width: 610,
    height: 512,
    rail: "right",
    dock: true,
    desc: "Direct message to Discord worker & social handles",
  },
  terminal: {
    id: "terminal",
    title: "Terminal.exe — haris@itb:~",
    label: "Terminal.exe",
    icon: "terminal",
    width: 660,
    height: 458,
    rail: "right",
    dock: true,
    desc: "Interactive shell (neofetch, open, sky, music)",
  },
  synth: {
    id: "synth",
    title: "Synth.app — 8-Bit Lo-Fi Audio",
    label: "Synth.app",
    icon: "synth",
    width: 452,
    height: 406,
    rail: "right",
    dock: true,
    desc: "Pure Web Audio chiptune synth & 16-band spectrum",
  },
};

// =========================================================================
// 1. HARIS.MD (EDITORIAL HERO + PORTRAIT)
// =========================================================================
function mountHarisApp(root, os) {
  root.innerHTML = `
    <div class="app-pad haris-layout">
      <div class="haris-top">
        <div class="haris-portrait-col">
          <div class="portrait-frame">
            <img class="portrait-img" src="${PROFILE.avatar}" srcset="/assets/haris-480.webp 480w, ${PROFILE.avatar} 1000w" sizes="220px" width="1000" height="1000" alt="Portrait of ${esc(PROFILE.name)}" decoding="async" />
          </div>
        </div>

        <div class="haris-info-col">
          <div class="haris-affil mono-xs">${esc(PROFILE.role)}</div>
          <h1 class="editorial-h1">${esc(PROFILE.name)}</h1>
          <p class="haris-bio">${esc(PROFILE.bio)}</p>

          <div class="action-row">
            <button type="button" class="px-btn px-btn-primary" data-launch="schedule">Book Appointment</button>
            <button type="button" class="px-btn" data-launch="projects">Projects (${PROJECTS.length})</button>
            <button type="button" class="px-btn" data-launch="queens">Queens.exe</button>
          </div>
        </div>
      </div>

      <div class="haris-ledger" role="list">
        <button type="button" class="haris-ledger-row" data-launch="custompc">
          <span class="haris-ledger-k mono-xs">Workstation</span>
          <span class="haris-ledger-v">Ryzen 7 9700X, RTX 5070, 32GB DDR5</span>
          <span class="haris-ledger-go mono-xs">CustomPC.sys →</span>
        </button>
        <button type="button" class="haris-ledger-row" data-launch="playground">
          <span class="haris-ledger-k mono-xs">Activity</span>
          <span class="haris-ledger-v">${PLAYGROUND.github.totalCommits} contributions across ${PLAYGROUND.github.publicRepos} repos</span>
          <span class="haris-ledger-go mono-xs">Playground →</span>
        </button>
        <button type="button" class="haris-ledger-row" data-launch="terminal">
          <span class="haris-ledger-k mono-xs">Terminal</span>
          <span class="haris-ledger-v mono-xs">haris@itb:~$ neofetch</span>
          <span class="haris-ledger-go mono-xs">Terminal.exe →</span>
        </button>
      </div>

      <div class="haris-footer-links mono-xs">
        <span>Bandung, Indonesia (WIB / GMT+7)</span>
        <div class="inline-links">
          ${PROFILE.socials.map((s) => `<a href="${s.url}" target="_blank" rel="noopener noreferrer">${s.label}</a>`).join("")}
          <button type="button" class="text-link" data-launch="contact">Email</button>
        </div>
      </div>
    </div>
  `;

  root.querySelectorAll("[data-launch]").forEach((el) => {
    el.addEventListener("click", () => {
      os.openApp(el.dataset.launch);
    });
  });
}

// =========================================================================
// 2. PROJECTS.APP (MASTER-DETAIL FINDER + MONITOR BEZEL — IN-PLACE UPDATES)
// =========================================================================
function mountProjectsApp(root, os, opts = {}) {
  let category = opts.projectId ? "All" : "Featured";
  let selectedId = opts.projectId || PROJECTS[0].id;
  let crtOn = false;
  const categories = ["Featured", "All", "Systems", "AI & Algorithms", "Full-Stack", "Games", "Hardware"];

  function getFiltered() {
    if (category === "All") return PROJECTS;
    if (category === "Featured") return PROJECTS.filter((p) => p.featured);
    return PROJECTS.filter((p) => p.category === category);
  }

  root.innerHTML = `
    <div class="projects-shell">
      <div class="proj-toolbar">
        <div class="seg-group" role="tablist" aria-label="Filter projects by category">
          ${categories.map((cat) => `
            <button type="button" class="seg-btn ${cat === category ? "is-active" : ""}" data-cat="${cat}" role="tab" aria-selected="${cat === category}">
              ${cat}
            </button>
          `).join("")}
        </div>
        <label class="crt-toggle mono-xs">
          <input type="checkbox" data-crt />
          <span>CRT Scanlines</span>
        </label>
      </div>

      <div class="proj-split">
        <aside class="proj-list" role="listbox" aria-label="Project list" data-proj-list></aside>
        <section class="proj-detail" data-proj-detail></section>
      </div>
    </div>
  `;

  const listEl = root.querySelector("[data-proj-list]");
  const detailEl = root.querySelector("[data-proj-detail]");

  function renderDetail() {
    const filtered = getFiltered();
    const active = filtered.find((p) => p.id === selectedId) || filtered[0] || PROJECTS[0];
    selectedId = active.id;

    detailEl.innerHTML = `
      <div class="monitor-bezel ${crtOn ? "has-crt" : ""}" ${active.imageBg ? `style="background:${active.imageBg};"` : ""}>
        <img src="${active.image}" alt="${esc(active.title)} preview" ${active.imageFit ? `style="object-fit:${active.imageFit};"` : ""} loading="lazy" />
        <div class="crt-overlay" aria-hidden="true"></div>
      </div>

      <div class="proj-head">
        <div>
          <div class="mono-xs muted">${active.studio ? `${esc(active.studio)} · ` : ""}${esc(active.category)} · ${active.year}</div>
          <h2 class="proj-title">${esc(active.title)}</h2>
        </div>
        <span class="mono-xs proj-stack-inline">${active.stack.map(esc).join(" · ")}</span>
      </div>

      <p class="proj-desc">${esc(active.details)}</p>

      <div class="action-row">
        ${active.liveUrl ? `
          <a class="px-btn px-btn-primary" href="${active.liveUrl}" target="_blank" rel="noopener noreferrer">
            ${esc(active.liveLabel || "Visit Live Site")} ↗
          </a>
        ` : ""}
        ${active.action ? `
          <button type="button" class="px-btn ${active.liveUrl ? "" : "px-btn-primary"}" data-cross-app="${active.action.app}" data-cross-arg="${active.action.arg || ""}">
            ${esc(active.action.label)}
          </button>
        ` : ""}
        ${active.repo ? `
          <a class="px-btn ${active.action || active.liveUrl ? "" : "px-btn-primary"}" href="${active.repo}" target="_blank" rel="noopener noreferrer">
            View Source on GitHub ↗
          </a>
        ` : ""}
      </div>
    `;

    // Reset only the right detail pane to top when switching projects; NEVER jump left list scroll!
    detailEl.scrollTop = 0;

    detailEl.querySelector("[data-cross-app]")?.addEventListener("click", (e) => {
      const app = e.currentTarget.dataset.crossApp;
      const arg = e.currentTarget.dataset.crossArg;
      os.openApp(app, arg ? { runCommand: arg } : {});
    });
  }

  function syncListSelection() {
    listEl.querySelectorAll("[data-proj]").forEach((btn) => {
      const isSel = btn.dataset.proj === selectedId;
      btn.classList.toggle("is-selected", isSel);
      btn.setAttribute("aria-selected", String(isSel));
    });
  }

  function renderList({ resetScroll = false } = {}) {
    const filtered = getFiltered();
    if (!filtered.some((p) => p.id === selectedId) && filtered.length) {
      selectedId = filtered[0].id;
    }

    listEl.innerHTML = filtered.map((p) => `
      <button type="button" class="proj-row ${p.id === selectedId ? "is-selected" : ""}" data-proj="${p.id}" role="option" aria-selected="${p.id === selectedId}">
        <span class="proj-idx mono-xs">${p.index}</span>
        <span class="proj-row-body">
          <span class="proj-row-title">${esc(p.title)}</span>
          <span class="proj-row-meta mono-xs">${esc(p.category)} · ${p.year}</span>
        </span>
      </button>
    `).join("");

    if (resetScroll) listEl.scrollTop = 0;

    listEl.querySelectorAll("[data-proj]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (selectedId === btn.dataset.proj) return;
        selectedId = btn.dataset.proj;
        os.audio.playSfx("click");
        syncListSelection();
        renderDetail();
      });
    });

    renderDetail();
  }

  function syncCategoryTabs() {
    root.querySelectorAll("[data-cat]").forEach((b) => {
      const active = b.dataset.cat === category;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-selected", String(active));
    });
  }

  root.querySelectorAll("[data-cat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (category === btn.dataset.cat) return;
      category = btn.dataset.cat;
      os.audio.playSfx("click");
      syncCategoryTabs();
      renderList({ resetScroll: true });
    });
  });

  root.querySelector("[data-crt]")?.addEventListener("change", (e) => {
    crtOn = e.target.checked;
    os.audio.playSfx("click");
    detailEl.querySelector(".monitor-bezel")?.classList.toggle("has-crt", crtOn);
  });

  renderList({ resetScroll: false });
  return {
    selectProject(id) {
      const needsListRebuild = !getFiltered().some((p) => p.id === id);
      selectedId = id;
      if (needsListRebuild) {
        category = "All";
        syncCategoryTabs();
        renderList({ resetScroll: false });
      } else {
        syncListSelection();
        renderDetail();
      }
      listEl.querySelector(`[data-proj="${id}"]`)?.scrollIntoView({ block: "nearest" });
    },
  };
}

// =========================================================================
// 3. QUEENS.EXE (PLAYABLE 6x6 PUZZLE + LIVE BACKTRACKING SOLVER)
// =========================================================================
function mountQueensApp(root, os) {
  let boardIdx = 0;
  let marks = makeEmptyMarks();
  let solving = false;
  let solveTimer = null;
  let speedMs = 45;
  let probeCell = null;
  let probeType = null;
  let stats = { checks: 0, backtracks: 0, timeMs: 0, status: "READY · Click cells to place × or ♛" };

  function makeEmptyMarks() {
    return Array.from({ length: 6 }, () => Array(6).fill(0));
  }

  function stopSolver() {
    solving = false;
    if (solveTimer) {
      clearTimeout(solveTimer);
      solveTimer = null;
    }
    probeCell = null;
    probeType = null;
  }

  root.innerHTML = `
    <div class="app-pad queens-layout">
      <div class="queens-header">
        <div>
          <h2 class="section-h2">Queens LinkedIn Solver</h2>
          <div class="mono-xs muted">IF2211 Strategi Algoritma (13524053)</div>
        </div>
        <select class="px-select" data-board-select aria-label="Select puzzle board">
          ${QUEENS_BOARDS.map((b, i) => `<option value="${i}" ${i === boardIdx ? "selected" : ""}>${esc(b.name.replace(" · ", " — "))}</option>`).join("")}
        </select>
      </div>

      <div class="queens-main">
        <div class="queens-board-wrap">
          <div class="queens-grid" role="grid" aria-label="6 by 6 Queens puzzle board" data-q-grid></div>
          <div class="queens-hint-line mono-xs muted">
            Click once = × · Click twice = ♛ Crown · Rule: 1 crown per row, column & color, never touching.
          </div>
        </div>

        <div class="queens-panel">
          <div class="queens-status" data-q-status>
            <div class="q-status-text" data-q-status-text></div>
          </div>

          <div class="metric-list">
            <div class="metric-row">
              <span class="mono-xs muted">Crowns Placed</span>
              <strong class="mono-sm" data-q-crowns>0 / 6</strong>
            </div>
            <div class="metric-row">
              <span class="mono-xs muted">Nodes Checked</span>
              <strong class="mono-sm" data-q-checks>0</strong>
            </div>
            <div class="metric-row">
              <span class="mono-xs muted">Backtracks</span>
              <strong class="mono-sm" data-q-backtracks>0</strong>
            </div>
            <div class="metric-row">
              <span class="mono-xs muted">Compute Time</span>
              <strong class="mono-sm" data-q-time>—</strong>
            </div>
          </div>

          <div class="queens-controls">
            <button type="button" class="px-btn px-btn-primary full-w" data-solve>▶ Auto-Solve (Backtracking)</button>
            <div class="btn-pair">
              <button type="button" class="px-btn" data-hint>Hint</button>
              <button type="button" class="px-btn" data-clear>Reset</button>
            </div>
            <div class="speed-row mono-xs">
              <span>Speed:</span>
              <button type="button" class="seg-btn" data-speed="70">1×</button>
              <button type="button" class="seg-btn" data-speed="25">3×</button>
              <button type="button" class="seg-btn" data-speed="0">Instant</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  const gridEl = root.querySelector("[data-q-grid]");
  const statusBox = root.querySelector("[data-q-status]");
  const statusText = root.querySelector("[data-q-status-text]");
  const crownsEl = root.querySelector("[data-q-crowns]");
  const checksEl = root.querySelector("[data-q-checks]");
  const backtracksEl = root.querySelector("[data-q-backtracks]");
  const timeEl = root.querySelector("[data-q-time]");
  const solveBtn = root.querySelector("[data-solve]");
  const hintBtn = root.querySelector("[data-hint]");

  function render() {
    const board = QUEENS_BOARDS[boardIdx];
    const grid = board.grid;
    const evalRes = evaluateQueensBoard(grid, marks);

    if (!solving && evalRes.solved) {
      stats.status = "SOLVED · Valid unique configuration (6/6 crowns)";
    } else if (!solving && evalRes.conflicts.size > 0) {
      stats.status = "CONFLICT · Crowns share row, column, region, or touch";
    }

    gridEl.innerHTML = grid.map((row, r) => row.map((reg, c) => {
      const pal = QUEENS_PALETTE[reg];
      const val = marks[r][c];
      const key = `${r},${c}`;
      const isConflict = evalRes.conflicts.has(key);
      const isProbe = probeCell && probeCell[0] === r && probeCell[1] === c;
      const bTop = r === 0 || grid[r - 1][c] !== reg ? "2px solid #171A1F" : "1px solid rgba(23,26,31,0.18)";
      const bLeft = c === 0 || grid[r][c - 1] !== reg ? "2px solid #171A1F" : "1px solid rgba(23,26,31,0.18)";
      const bRight = c === 5 ? "2px solid #171A1F" : "0";
      const bBottom = r === 5 ? "2px solid #171A1F" : "0";
      return `
        <button
          type="button"
          class="q-cell ${isConflict ? "is-conflict" : ""} ${isProbe ? (probeType === "backtrack" ? "is-backtrack" : "is-probe") : ""}"
          data-r="${r}"
          data-c="${c}"
          style="background:${pal.fill};border-top:${bTop};border-left:${bLeft};border-right:${bRight};border-bottom:${bBottom};"
          aria-label="Row ${r + 1} Column ${c + 1} ${pal.name} region ${val === 2 ? "Crown" : val === 1 ? "Marked X" : "Empty"}"
        >
          ${val === 2 ? CROWN_SVG : val === 1 ? `<span class="q-mark-x" aria-hidden="true">×</span>` : ""}
        </button>
      `;
    }).join("")).join("");

    statusBox.className = `queens-status ${evalRes.solved ? "is-solved" : evalRes.conflicts.size ? "is-err" : ""}`;
    statusText.textContent = stats.status;
    crownsEl.textContent = `${evalRes.count} / 6`;
    checksEl.textContent = String(stats.checks);
    backtracksEl.textContent = String(stats.backtracks);
    timeEl.textContent = stats.timeMs ? stats.timeMs.toFixed(2) + " ms" : "—";
    solveBtn.textContent = solving ? "■ Stop Solver" : "▶ Auto-Solve (Backtracking)";
    hintBtn.disabled = solving;
    root.querySelectorAll("[data-speed]").forEach((b) => {
      b.classList.toggle("is-active", Number(b.dataset.speed) === speedMs);
    });
  }

  gridEl.addEventListener("click", (e) => {
    const cell = e.target.closest(".q-cell");
    if (!cell || solving) return;
    const grid = QUEENS_BOARDS[boardIdx].grid;
    const r = Number(cell.dataset.r);
    const c = Number(cell.dataset.c);
    marks[r][c] = (marks[r][c] + 1) % 3;
    const nextEval = evaluateQueensBoard(grid, marks);
    if (nextEval.solved) {
      os.audio.playSfx("win");
    } else if (nextEval.conflicts.size > 0 && marks[r][c] === 2) {
      os.audio.playSfx("error");
    } else {
      os.audio.playSfx(marks[r][c] === 2 ? "crown" : "click");
    }
    stats.status = nextEval.solved
      ? "SOLVED · Valid unique configuration (6/6 crowns)"
      : nextEval.conflicts.size
      ? "CONFLICT · Crowns share row, column, region, or touch"
      : `MANUAL · ${nextEval.count}/6 crowns placed`;
    render();
  });

  root.querySelector("[data-board-select]")?.addEventListener("change", (e) => {
    stopSolver();
    boardIdx = Number(e.target.value);
    marks = makeEmptyMarks();
    stats = { checks: 0, backtracks: 0, timeMs: 0, status: `LOADED · ${QUEENS_BOARDS[boardIdx].difficulty}` };
    os.audio.playSfx("click");
    render();
  });

  root.querySelector("[data-clear]")?.addEventListener("click", () => {
    stopSolver();
    marks = makeEmptyMarks();
    stats = { checks: 0, backtracks: 0, timeMs: 0, status: "RESET · Board cleared" };
    os.audio.playSfx("click");
    render();
  });

  hintBtn?.addEventListener("click", () => {
    if (solving) return;
    const sol = QUEENS_BOARDS[boardIdx].solution;
    for (let r = 0; r < 6; r++) {
      if (marks[r][sol[r]] !== 2) {
        for (let c = 0; c < 6; c++) if (marks[r][c] === 2) marks[r][c] = 0;
        marks[r][sol[r]] = 2;
        os.audio.playSfx("crown");
        stats.status = `HINT · Placed verified crown on Row ${r + 1}, Col ${sol[r] + 1}`;
        render();
        return;
      }
    }
  });

  root.querySelectorAll("[data-speed]").forEach((btn) => {
    btn.addEventListener("click", () => {
      speedMs = Number(btn.dataset.speed);
      os.audio.playSfx("click");
      render();
    });
  });

  solveBtn?.addEventListener("click", () => {
    if (solving) {
      stopSolver();
      stats.status = "STOPPED · Backtracking paused";
      render();
      return;
    }
    runAutoSolve();
  });

  function runAutoSolve() {
    const board = QUEENS_BOARDS[boardIdx];
    const trace = computeBacktrackTrace(board.grid);
    marks = makeEmptyMarks();
    solving = true;
    os.audio.playSfx("open");

    if (speedMs === 0) {
      const last = trace.frames[trace.frames.length - 1];
      last.placed.forEach((col, row) => { marks[row][col] = 2; });
      stats = {
        checks: trace.checks,
        backtracks: trace.backtracks,
        timeMs: trace.elapsedMs,
        status: `SOLVED INSTANTLY · ${trace.checks} checks, ${trace.backtracks} backtracks`,
      };
      solving = false;
      os.audio.playSfx("win");
      render();
      return;
    }

    // Subsample long Hard traces slightly so animation stays brisk (~2.2s max)
    const stride = trace.frames.length > 90 ? 2 : 1;
    let idx = 0;

    const step = () => {
      if (!solving) return;
      const frame = trace.frames[Math.min(idx, trace.frames.length - 1)];
      marks = makeEmptyMarks();
      frame.placed.forEach((col, row) => { marks[row][col] = 2; });
      probeCell = frame.probe;
      probeType = frame.type;
      stats = {
        checks: frame.checks,
        backtracks: frame.backtracks,
        timeMs: trace.elapsedMs,
        status:
          frame.type === "solved"
            ? `SOLVED · Found unique board in ${trace.elapsedMs.toFixed(2)} ms`
            : frame.type === "backtrack"
            ? `BACKTRACKING · Row ${(frame.probe?.[0] ?? 0) + 1} pruned`
            : `EXPLORING · Row ${(frame.probe?.[0] ?? 0) + 1}, Col ${(frame.probe?.[1] ?? 0) + 1}`,
      };

      if (frame.type === "solved" || idx >= trace.frames.length - 1) {
        solving = false;
        probeCell = null;
        os.audio.playSfx("win");
        render();
        return;
      }

      render();
      idx += stride;
      if (idx >= trace.frames.length) idx = trace.frames.length - 1;
      solveTimer = window.setTimeout(step, speedMs);
    };

    step();
  }

  render();
  return {
    destroy() {
      stopSolver();
    },
  };
}

// =========================================================================
// 4. CUSTOMPC.SYS (INTERACTIVE AM5 CUTAWAY + REAL PHOTOS + SPECS — IN-PLACE)
// =========================================================================
function mountCustomPcApp(root, os) {
  let tab = "cutaway"; // cutaway | photos | specs
  let activePartId = "gpu";

  root.innerHTML = `
    <div class="pc-shell">
      <div class="proj-toolbar">
        <div class="seg-group" role="tablist" aria-label="Workstation inspector view">
          <button type="button" class="seg-btn is-active" data-pctab="cutaway" role="tab" aria-selected="true">Interactive Cutaway</button>
          <button type="button" class="seg-btn" data-pctab="photos" role="tab" aria-selected="false">Real Build Photos</button>
          <button type="button" class="seg-btn" data-pctab="specs" role="tab" aria-selected="false">Parts & Peripherals</button>
        </div>
        <span class="mono-xs muted">Assembled ${esc(PC_BUILD.assembledDate)} · ${esc(PC_BUILD.platform)}</span>
      </div>
      <div data-pc-body></div>
    </div>
  `;

  const bodyEl = root.querySelector("[data-pc-body]");

  function syncActivePart() {
    const activePart = PC_BUILD.components.find((c) => c.id === activePartId) || PC_BUILD.components[0];
    bodyEl.querySelectorAll(".pc-pin").forEach((p) => p.classList.toggle("is-active", p.dataset.part === activePart.id));
    bodyEl.querySelectorAll(".pc-node-row").forEach((r) => r.classList.toggle("is-selected", r.dataset.part === activePart.id));
    const partEl = bodyEl.querySelector("[data-pc-part]");
    const modelEl = bodyEl.querySelector("[data-pc-model]");
    const specEl = bodyEl.querySelector("[data-pc-spec]");
    const noteEl = bodyEl.querySelector("[data-pc-note]");
    if (partEl) partEl.textContent = activePart.part;
    if (modelEl) modelEl.textContent = activePart.model;
    if (specEl) specEl.textContent = activePart.spec.replaceAll(" · ", ", ");
    if (noteEl) noteEl.textContent = activePart.note;
  }

  function renderTab() {
    root.querySelectorAll("[data-pctab]").forEach((b) => {
      const active = b.dataset.pctab === tab;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-selected", String(active));
    });

    if (tab === "cutaway") {
      const activePart = PC_BUILD.components.find((c) => c.id === activePartId) || PC_BUILD.components[0];
      bodyEl.innerHTML = `
        <div class="pc-cutaway-grid">
          <div class="pc-stage">
            <div class="pc-canvas-box">
              <img src="${PC_BUILD.cutawayImage}" alt="Pixel art cutaway of Haris's AM5 custom workstation" class="pc-cutaway-img" />
              ${PC_BUILD.components.map((c) => `
                <button
                  type="button"
                  class="pc-pin ${c.id === activePart.id ? "is-active" : ""}"
                  style="left:${c.pin.x}%;top:${c.pin.y}%;"
                  data-part="${c.id}"
                  aria-label="Inspect ${esc(c.part)}: ${esc(c.model)}"
                >
                  <span class="pc-pin-dot"></span>
                  <span class="pc-pin-tag">${esc(c.short)}</span>
                </button>
              `).join("")}
            </div>
          </div>

          <aside class="pc-inspector">
            <div class="mono-xs muted" data-pc-part>${esc(activePart.part)}</div>
            <h2 class="pc-part-model" data-pc-model>${esc(activePart.model)}</h2>
            <div class="pc-part-spec mono-xs" data-pc-spec>${esc(activePart.spec.replaceAll(" · ", ", "))}</div>
            <p class="pc-part-note" data-pc-note>${esc(activePart.note)}</p>

            <hr class="hairline" />

            <div class="pc-node-list">
              ${PC_BUILD.components.map((c) => `
                <button type="button" class="pc-node-row ${c.id === activePart.id ? "is-selected" : ""}" data-part="${c.id}">
                  <span class="mono-xs pc-node-code">${esc(c.short)}</span>
                  <span class="pc-node-name">${esc(c.model)}</span>
                </button>
              `).join("")}
            </div>
          </aside>
        </div>
      `;

      bodyEl.querySelectorAll("[data-part]").forEach((btn) => {
        btn.addEventListener("click", () => {
          activePartId = btn.dataset.part;
          os.audio.playSfx("click");
          syncActivePart();
        });
      });
    } else if (tab === "photos") {
      bodyEl.innerHTML = `
        <div class="app-pad pc-photos-grid">
          ${PC_BUILD.realPhotos.map((ph) => `
            <figure class="pc-photo-card">
              <img src="${ph.src}" alt="${esc(ph.caption)}" loading="lazy" />
              <figcaption class="mono-xs muted">${esc(ph.caption)}</figcaption>
            </figure>
          `).join("")}
        </div>
      `;
    } else {
      bodyEl.innerHTML = `
        <div class="app-pad pc-specs-wrap">
          <h3 class="mono-xs muted" style="margin-bottom:10px;">Core workstation hardware</h3>
          <table class="px-table">
            <tbody>
              ${PC_BUILD.components.map((c) => `
                <tr>
                  <td class="mono-xs muted" style="width:140px;">${esc(c.part)}</td>
                  <td><strong>${esc(c.model)}</strong></td>
                  <td class="mono-xs muted">${esc(c.spec.replaceAll(" · ", ", "))}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>

          <h3 class="mono-xs muted" style="margin:20px 0 10px;">Desk peripherals</h3>
          <table class="px-table">
            <tbody>
              ${PC_BUILD.peripherals.map((p) => `
                <tr>
                  <td class="mono-xs muted" style="width:140px;">${esc(p.role)}</td>
                  <td><strong>${esc(p.model)}</strong></td>
                  <td class="mono-xs muted">${esc(p.note)}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      `;
    }
  }

  root.querySelectorAll("[data-pctab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (tab === btn.dataset.pctab) return;
      tab = btn.dataset.pctab;
      os.audio.playSfx("click");
      renderTab();
    });
  });

  renderTab();
}

// =========================================================================
// 5. SKILLS.BIN (4 REAL DISCIPLINES + PROJECT CROSS-REFERENCE — IN-PLACE)
// =========================================================================
function mountSkillsApp(root, os) {
  let selectedSkill = null;

  root.innerHTML = `
    <div class="app-pad skills-shell">
      <div class="skills-head">
        <div>
          <h2 class="section-h2">Skills & project usage</h2>
          <div class="mono-xs muted">Click any skill to trace where it was shipped</div>
        </div>
        <button type="button" class="px-btn" data-clear-skill hidden>Clear filter</button>
      </div>

      <div class="skills-grid">
        ${SKILLS.map((track) => `
          <section class="skill-track">
            <div class="skill-track-top">
              <h3 class="skill-track-title">${esc(track.title)}</h3>
            </div>
            <p class="skill-track-desc">${esc(track.summary)}</p>
            <div class="skill-items">
              ${track.items.map((item) => `
                <button type="button" class="skill-chip" data-skill="${esc(item)}">
                  ${esc(item)}
                </button>
              `).join("")}
            </div>
          </section>
        `).join("")}
      </div>

      <hr class="hairline" />
      <div class="skill-trace" data-skill-trace></div>
    </div>
  `;

  const clearBtn = root.querySelector("[data-clear-skill]");
  const traceEl = root.querySelector("[data-skill-trace]");

  function syncSkills() {
    clearBtn.hidden = !selectedSkill;
    root.querySelectorAll("[data-skill]").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.skill === selectedSkill);
    });
    const matched = selectedSkill
      ? PROJECTS.filter((p) => p.skills.includes(selectedSkill) || p.stack.includes(selectedSkill))
      : [];

    traceEl.innerHTML = selectedSkill ? (
      matched.length
        ? `
          <div class="mono-xs muted" style="margin-bottom:8px;">Used in ${matched.length} project${matched.length > 1 ? "s" : ""} for "${esc(selectedSkill)}"</div>
          <div class="trace-list">
            ${matched.map((p) => `
              <button type="button" class="trace-row" data-open-proj="${p.id}">
                <strong>${esc(p.title)}</strong>
                <span class="mono-xs muted">${p.stack.join(", ")}</span>
              </button>
            `).join("")}
          </div>
        `
        : `<div class="mono-xs muted">Active toolkit skill (${esc(selectedSkill)}) — used in ongoing ITB coursework & personal prototypes.</div>`
    ) : `
      <div class="mono-xs muted">Tip: Select C, C++, Python, Java, React, or PC Assembly above to jump directly to the project built with it.</div>
    `;

    traceEl.querySelectorAll("[data-open-proj]").forEach((btn) => {
      btn.addEventListener("click", () => {
        os.openApp("projects", { projectId: btn.dataset.openProj });
      });
    });
  }

  root.querySelectorAll("[data-skill]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const val = btn.dataset.skill;
      selectedSkill = selectedSkill === val ? null : val;
      os.audio.playSfx("click");
      syncSkills();
    });
  });

  clearBtn.addEventListener("click", () => {
    selectedSkill = null;
    os.audio.playSfx("click");
    syncSkills();
  });

  syncSkills();
}

// =========================================================================
// 6. PLAYGROUND (365-DAY HEATMAP, GUESTBOOK, NOW FEED, ASK HARIS — IN-PLACE)
// =========================================================================
function mountPlaygroundApp(root, os, opts = {}) {
  let tab = ["github", "guestbook", "now", "ask", "jd"].includes(opts.tab) ? opts.tab : "github";
  let telemetry = null;
  let guestbookEntries = [];
  let gbLoaded = false;
  let gbSort = "latest";
  let gbTurnstileToken = "";
  let gbTurnstileApi = null;
  let chatLog = [
    { role: "bot", text: "Hi! Ask me anything about Haris's projects, ITB coursework, Minimal x86 OS, Queens solver, AM5 PC build, or live schedule." },
  ];
  let aiHistory = [];
  let aiPending = false;
  let jdResult = null;
  let jdPending = false;
  let hoverInfo = "Hover any square to inspect daily commit telemetry";

  function fallbackAnswer(q) {
    const low = q.toLowerCase();
    for (const item of PLAYGROUND.askAnswers) {
      if (item.match.some((kw) => low.includes(kw))) return item.reply;
    }
    return "Haris (mharisputras) is a Computer Science student at Institut Teknologi Bandung focusing on systems (Minimal x86 OS), algorithms (Queens Solver), full-stack apps (Semantic Digital Library), Godot game dev, and custom AM5 PC hardware.";
  }

  root.innerHTML = `
    <div class="pg-shell">
      <div class="proj-toolbar">
        <div class="seg-group" role="tablist" aria-label="Playground modules">
          <button type="button" class="seg-btn is-active" data-pgtab="github">#01 GitHub</button>
          <button type="button" class="seg-btn" data-pgtab="guestbook">#02 Guestbook</button>
          <button type="button" class="seg-btn" data-pgtab="now">#03 Now Feed</button>
          <button type="button" class="seg-btn" data-pgtab="ask">#04 Ask Haris AI</button>
          <button type="button" class="seg-btn" data-pgtab="jd">#05 JD Fit</button>
        </div>
        <span class="mono-xs muted">Cloudflare Workers · D1 · KV</span>
      </div>
      <div class="app-pad pg-body" data-pg-body></div>
    </div>
  `;

  const bodyEl = root.querySelector("[data-pg-body]");
  let nowFeedApi = null;

  function teardownModules() {
    if (nowFeedApi) {
      nowFeedApi.destroy();
      nowFeedApi = null;
    }
    if (gbTurnstileApi) {
      gbTurnstileApi.remove();
      gbTurnstileApi = null;
    }
    gbTurnstileToken = "";
  }

  function renderGithubMarkup() {
    const summary = telemetry?.summary;
    const totalCommits = summary?.totalContributions ?? PLAYGROUND.github.totalCommits;
    const activeDays = summary?.activeDays ?? PLAYGROUND.github.activeDays;
    const longestStreak = summary?.longestStreak ?? PLAYGROUND.github.longestStreak;
    const publicRepos = telemetry?.profile?.publicRepos ?? PLAYGROUND.github.publicRepos;
    const days = telemetry?.calendar?.days?.length ? telemetry.calendar.days : heatmapCells;
    const langs = telemetry?.languages?.length
      ? telemetry.languages.slice(0, 6).map((l) => ({ name: l.name, color: l.color, pct: l.percentage }))
      : PLAYGROUND.github.languages;

    bodyEl.innerHTML = `
      <div class="gh-stats-row">
        <div><div class="mono-xs muted">Contributions (365d)</div><strong class="stat-num">${totalCommits}</strong></div>
        <div><div class="mono-xs muted">Active days</div><strong class="stat-num">${activeDays}</strong></div>
        <div><div class="mono-xs muted">Longest streak</div><strong class="stat-num">${longestStreak}d</strong></div>
        <div><div class="mono-xs muted">Public repos</div><strong class="stat-num">${publicRepos}</strong></div>
      </div>

      <div class="heatmap-wrap">
        <div class="heatmap-grid" aria-label="365-day contribution heatmap">
          ${days.map((c) => `
            <button
              type="button"
              class="hm-cell lv-${c.level}"
              data-hm="${c.date} · ${c.count} commit${c.count === 1 ? "" : "s"}"
              aria-label="${c.date}: ${c.count} commits"
            ></button>
          `).join("")}
        </div>
        <div class="heatmap-foot mono-xs muted">
          <span data-hm-readout>${esc(hoverInfo)}</span>
          <span class="hm-legend">Less <i class="hm-swatch lv-0"></i><i class="hm-swatch lv-1"></i><i class="hm-swatch lv-2"></i><i class="hm-swatch lv-3"></i><i class="hm-swatch lv-4"></i> More</span>
        </div>
      </div>

      <hr class="hairline" />

      <div class="lang-section">
        <div class="mono-xs muted" style="margin-bottom:8px;">LANGUAGE DISTRIBUTION (@${PLAYGROUND.github.handle})</div>
        <div class="lang-bar">
          ${langs.map((l) => `<span style="width:${l.pct}%;background:${l.color};" title="${esc(l.name)} ${l.pct}%"></span>`).join("")}
        </div>
        <div class="lang-labels mono-xs">
          ${langs.map((l) => `<span><i class="lang-dot" style="background:${l.color}"></i>${esc(l.name)} ${l.pct}%</span>`).join("")}
        </div>
      </div>
    `;
    const readout = bodyEl.querySelector("[data-hm-readout]");
    bodyEl.querySelectorAll("[data-hm]").forEach((cell) => {
      const show = () => {
        hoverInfo = cell.dataset.hm;
        if (readout) readout.textContent = hoverInfo;
      };
      cell.addEventListener("mouseenter", show);
      cell.addEventListener("focus", show);
    });
  }

  function renderGuestbookList() {
    const listEl = bodyEl.querySelector("[data-gb-list]");
    if (!listEl) return;
    if (!gbLoaded) {
      listEl.innerHTML = `<div class="mono-xs muted">Loading D1 guestbook…</div>`;
      return;
    }
    if (!guestbookEntries.length) {
      listEl.innerHTML = `<div class="mono-xs muted">No entries yet. Be the first to sign!</div>`;
      return;
    }
    listEl.innerHTML = guestbookEntries.map((e) => `
      <article class="gb-entry">
        <div class="gb-meta mono-xs">
          <div>
            <strong>${esc(e.name || e.author)}</strong>
            ${e.handle ? `<span class="muted"> ${esc(e.handle)}</span>` : ""}
            <span class="muted"> · ${esc(e.created_at ? formatRelativeAge(e.created_at) : (e.date || ""))}</span>
          </div>
          ${e.id ? `
            <button type="button" class="gb-upvote-btn${e.voted ? " is-voted" : ""}" data-gb-upvote="${esc(e.id)}" aria-pressed="${Boolean(e.voted)}">
              ▲ ${e.upvotes ?? 0}
            </button>
          ` : ""}
        </div>
        <p class="gb-msg">${esc(e.message || e.msg)}</p>
      </article>
    `).join("");

    listEl.querySelectorAll("[data-gb-upvote]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.dataset.gbUpvote;
        const entry = guestbookEntries.find((item) => item.id === id);
        if (!entry || btn.disabled) return;
        btn.disabled = true;
        try {
          const res = await toggleGuestbookUpvoteLive(id);
          entry.voted = Boolean(res.voted);
          entry.upvotes = res.upvotes ?? entry.upvotes;
          os.audio.playSfx("click");
          renderGuestbookList();
        } catch {
          btn.disabled = false;
        }
      });
    });
  }

  async function loadGuestbook() {
    try {
      const res = await fetchGuestbookLive({ sort: gbSort, limit: 24 });
      guestbookEntries = res.entries;
      gbLoaded = true;
    } catch {
      if (!gbLoaded) {
        guestbookEntries = PLAYGROUND.guestbook.map((e) => ({
          name: e.author,
          handle: e.role,
          message: e.msg,
          date: e.date,
        }));
        gbLoaded = true;
      }
    }
    if (tab === "guestbook") renderGuestbookList();
  }

  function renderChatLog() {
    const logEl = bodyEl.querySelector("[data-ask-log]");
    if (!logEl) return;
    logEl.innerHTML = chatLog.map((m) => `
      <div class="ask-msg is-${m.role}">
        <span class="mono-xs muted">${m.role === "bot" ? "HARIS AI · WORKERS AI" : "YOU"}</span>
        <p>${formatRichText(m.text)}</p>
        ${m.sources?.length ? `
          <div class="ask-sources">
            <span class="mono-xs muted">Sources</span>
            ${m.sources.map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" class="ask-source-link">${esc(s.title)}</a>`).join("")}
          </div>
        ` : ""}
      </div>
    `).join("");
    logEl.scrollTop = logEl.scrollHeight;
  }

  function renderTab() {
    teardownModules();
    root.querySelectorAll("[data-pgtab]").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.pgtab === tab);
    });

    if (tab === "github") {
      renderGithubMarkup();
      if (!telemetry) {
        fetchGithubTelemetry()
          .then((data) => {
            telemetry = data;
            if (tab === "github") renderGithubMarkup();
          })
          .catch(() => {});
      }
    } else if (tab === "guestbook") {
      bodyEl.innerHTML = `
        <form class="gb-form" data-gb-form>
          <div class="gb-inputs">
            <input type="text" name="name" class="px-input" placeholder="Your name *" maxlength="60" required />
            <input type="text" name="handle" class="px-input" placeholder="@handle or org (optional)" maxlength="40" />
            <button type="submit" class="px-btn px-btn-primary" data-gb-submit>Sign</button>
          </div>
          <input type="text" name="message" class="px-input" style="margin-top:6px;width:100%;" placeholder="Leave a persistent note in Haris's Cloudflare D1 guestbook *" maxlength="280" required />
          <div class="gb-foot-row">
            <div data-gb-turnstile></div>
            <span class="mono-xs muted" data-gb-status></span>
          </div>
        </form>
        <div class="gb-sort-bar mono-xs">
          <span class="muted">D1 Guestbook</span>
          <div class="gb-sort-btns">
            <button type="button" class="gb-sort-btn${gbSort === "latest" ? " is-active" : ""}" data-gb-sort="latest">Latest</button>
            <button type="button" class="gb-sort-btn${gbSort === "top" ? " is-active" : ""}" data-gb-sort="top">Top</button>
          </div>
        </div>
        <div class="gb-list" data-gb-list></div>
      `;
      renderGuestbookList();
      loadGuestbook();

      const tsEl = bodyEl.querySelector("[data-gb-turnstile]");
      const tsTheme = os.skyMode === "night" ? "dark" : "light";
      mountTurnstile(tsEl, {
        theme: tsTheme,
        onToken: (tok) => { gbTurnstileToken = tok; },
      }).then((api) => { gbTurnstileApi = api; });

      bodyEl.querySelectorAll("[data-gb-sort]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const next = btn.dataset.gbSort;
          if (gbSort === next) return;
          gbSort = next;
          bodyEl.querySelectorAll("[data-gb-sort]").forEach((b) => b.classList.toggle("is-active", b.dataset.gbSort === gbSort));
          loadGuestbook();
        });
      });

      const form = bodyEl.querySelector("[data-gb-form]");
      const statusEl = bodyEl.querySelector("[data-gb-status]");
      const submitBtn = bodyEl.querySelector("[data-gb-submit]");
      form?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const name = String(fd.get("name") || "").trim();
        const handle = String(fd.get("handle") || "").trim();
        const message = String(fd.get("message") || "").trim();
        if (!name || !message) return;
        if (!gbTurnstileToken) {
          if (statusEl) statusEl.textContent = "Complete Turnstile check first.";
          return;
        }
        if (submitBtn) submitBtn.disabled = true;
        if (statusEl) statusEl.textContent = "Saving to D1…";
        try {
          const res = await postGuestbookLive({ name, handle, message, turnstileToken: gbTurnstileToken });
          if (res.entry) guestbookEntries.unshift({ ...res.entry, upvotes: 0, voted: false });
          os.audio.playSfx("open");
          form.reset();
          if (statusEl) statusEl.textContent = "Saved to Cloudflare D1.";
          renderGuestbookList();
        } catch (err) {
          if (statusEl) statusEl.textContent = err instanceof Error ? err.message : "Failed to save note.";
        } finally {
          if (submitBtn) submitBtn.disabled = false;
          gbTurnstileApi?.reset();
        }
      });
    } else if (tab === "now") {
      nowFeedApi = mountNowFeedWidget(bodyEl, { variant: "os", audio: os.audio });
    } else if (tab === "ask") {
      bodyEl.innerHTML = `
        <div class="ask-wrap">
          <div class="ask-log" data-ask-log></div>
          <div class="ask-prompts">
            ${PLAYGROUND.askPrompts.map((p) => `<button type="button" class="chip-btn mono-xs" data-ask-q="${esc(p)}">${esc(p)}</button>`).join("")}
          </div>
          <form class="ask-form" data-ask-form>
            <input type="text" name="q" class="px-input" placeholder="Ask Haris AI about projects, x86 OS, Queens solver, or schedule..." required />
            <button type="submit" class="px-btn px-btn-primary" data-ask-submit>Ask</button>
          </form>
        </div>
      `;
      renderChatLog();
      const form = bodyEl.querySelector("[data-ask-form]");
      const qInput = form?.querySelector('[name="q"]');
      const submitBtn = bodyEl.querySelector("[data-ask-submit]");
      const submitAsk = async (q) => {
        const clean = q.trim();
        if (!clean || aiPending) return;
        aiPending = true;
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = "…";
        }
        chatLog.push({ role: "user", text: clean });
        chatLog.push({ role: "bot", text: "Thinking via Cloudflare Workers AI…" });
        os.audio.playSfx("click");
        renderChatLog();
        try {
          const data = await askHarisLive(clean, aiHistory);
          chatLog[chatLog.length - 1] = { role: "bot", text: data.answer, sources: data.sources || [] };
          aiHistory.push({ role: "user", content: clean }, { role: "assistant", content: data.answer });
        } catch {
          chatLog[chatLog.length - 1] = { role: "bot", text: fallbackAnswer(clean) };
        } finally {
          aiPending = false;
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = "Ask";
          }
          if (tab === "ask") renderChatLog();
        }
      };
      bodyEl.querySelectorAll("[data-ask-q]").forEach((btn) => {
        btn.addEventListener("click", () => submitAsk(btn.dataset.askQ));
      });
      form?.addEventListener("submit", (e) => {
        e.preventDefault();
        submitAsk(qInput?.value || "");
        if (qInput) qInput.value = "";
      });
    } else if (tab === "jd") {
      bodyEl.innerHTML = `
        <div class="ask-wrap jd-wrap">
          <p class="mono-xs muted jd-intro">Paste a job description — Haris AI maps it to real portfolio evidence and honest gaps.</p>
          <form class="ask-form jd-form" data-jd-form>
            <textarea name="jd" class="px-input jd-textarea" maxlength="6000" required placeholder="Paste the job description here (min 40 characters)…"></textarea>
            <button type="submit" class="px-btn px-btn-primary" data-jd-submit>Analyze fit</button>
          </form>
          <div class="jd-result" data-jd-result></div>
        </div>
      `;
      const renderJdResult = () => {
        const out = bodyEl.querySelector("[data-jd-result]");
        if (!out) return;
        if (jdPending) {
          out.innerHTML = `
            <div class="ask-msg is-bot">
              <span class="mono-xs muted">HARIS AI · JD FIT</span>
              <p>Analyzing the job description against 22 projects…</p>
            </div>
          `;
          return;
        }
        if (!jdResult) {
          out.innerHTML = `<p class="mono-xs muted jd-empty">Ready when you are. Nothing is stored — the job description is only used for this analysis.</p>`;
          return;
        }
        if (jdResult.error) {
          out.innerHTML = `
            <div class="ask-msg is-bot jd-error">
              <span class="mono-xs muted">HARIS AI · JD FIT</span>
              <p>${esc(jdResult.error)}</p>
            </div>
          `;
          return;
        }
        const skills = Array.isArray(jdResult.matchedSkills) ? jdResult.matchedSkills : [];
        const sources = Array.isArray(jdResult.sources) ? jdResult.sources : [];
        out.innerHTML = `
          <div class="ask-msg is-bot jd-report">
            <span class="mono-xs muted">HARIS AI · JD FIT</span>
            <div class="jd-report-body">${formatRichText(jdResult.report || "")}</div>
            ${skills.length ? `
              <div class="jd-skill-row">
                <span class="mono-xs muted">Matched keywords</span>
                <div class="jd-skill-list">${skills.map((s) => `<span class="jd-skill-tag">${esc(s)}</span>`).join("")}</div>
              </div>
            ` : ""}
            ${sources.length ? `
              <div class="ask-sources">
                <span class="mono-xs muted">Evidence</span>
                ${sources.map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" class="ask-source-link">${esc(s.title)}</a>`).join("")}
              </div>
            ` : ""}
          </div>
        `;
      };
      renderJdResult();
      const form = bodyEl.querySelector("[data-jd-form]");
      const jdInput = form?.querySelector('[name="jd"]');
      const submitBtn = bodyEl.querySelector("[data-jd-submit]");
      form?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const text = String(jdInput?.value || "").trim();
        if (text.length < 40 || jdPending) return;
        jdPending = true;
        jdResult = null;
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = "…";
        }
        os.audio.playSfx("click");
        renderJdResult();
        try {
          jdResult = await analyzeJobFitLive(text);
        } catch (err) {
          jdResult = { error: err instanceof Error ? err.message : "Job-fit analysis failed." };
        } finally {
          jdPending = false;
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = "Analyze fit";
          }
          if (tab === "jd") renderJdResult();
        }
      });
    }
  }

  root.querySelectorAll("[data-pgtab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (tab === btn.dataset.pgtab) return;
      tab = btn.dataset.pgtab;
      os.audio.playSfx("click");
      renderTab();
    });
  });

  renderTab();
  return {
    selectTab(nextTab) {
      if (!["github", "guestbook", "now", "ask", "jd"].includes(nextTab) || tab === nextTab) return;
      tab = nextTab;
      renderTab();
    },
    destroy() {
      teardownModules();
    },
  };
}

// =========================================================================
// 7. SCHEDULE.CAL (LIVE GOOGLE CALENDAR FREEBUSY + APPOINTMENT BOOKING)
// =========================================================================
function mountScheduleApp(root, os, opts = {}) {
  return mountSchedulerWidget(root, {
    variant: "os",
    audio: os.audio,
    initialSlot: opts.date ? opts : null,
  });
}

// =========================================================================
// 8. CONTACT.EML (SEPARATE DIRECT MESSAGE -> DISCORD CLOUDFLARE WORKER)
// =========================================================================
function mountContactApp(root, os) {
  let copyTimer = null;
  let sending = false;

  root.innerHTML = `
    <div class="app-pad contact-layout">
      <div class="contact-top">
        <div class="contact-top-text">
          <h2 class="section-h2">Send a direct message</h2>
          <div class="mono-xs muted">Routes to Discord · ${esc(PROFILE.email)}</div>
        </div>
        <button type="button" class="px-btn" data-copy-email>Copy Email</button>
      </div>

      <form class="mail-form" data-mail-form>
        <div class="mail-field-row">
          <label class="mail-label mono-xs muted" for="os-contact-name">NAME *</label>
          <input id="os-contact-name" name="name" type="text" class="px-input" placeholder="Your name" required maxlength="80" autocomplete="name" />
        </div>
        <div class="mail-field-row">
          <label class="mail-label mono-xs muted" for="os-contact-email">EMAIL *</label>
          <input id="os-contact-email" name="email" type="email" class="px-input" placeholder="you@company.com" required maxlength="120" autocomplete="email" />
        </div>
        <div class="mail-field-stack">
          <label class="mail-label mono-xs muted" for="os-contact-msg">MESSAGE *</label>
          <textarea id="os-contact-msg" name="message" class="px-textarea" rows="5" placeholder="Write your message here (role, project, question)..." required maxlength="2000"></textarea>
        </div>

        <div class="mail-actions">
          <span class="mono-xs muted" data-mail-status aria-live="polite">Usually replies within 24 hours (WIB)</span>
          <button type="submit" class="px-btn px-btn-primary" data-mail-submit>Send Message</button>
        </div>
      </form>

      <hr class="hairline" />

      <div class="social-strip mono-xs">
        ${PROFILE.socials.map((s) => `
          <a href="${s.url}" target="_blank" rel="noopener noreferrer" class="social-item">
            <span>${esc(s.label)}</span>
            <span class="muted">${esc(s.handle)} ↗</span>
          </a>
        `).join("")}
      </div>
    </div>
  `;

  const form = root.querySelector("[data-mail-form]");
  const copyBtn = root.querySelector("[data-copy-email]");
  const statusEl = root.querySelector("[data-mail-status]");
  const submitBtn = root.querySelector("[data-mail-submit]");

  copyBtn.addEventListener("click", () => {
    try {
      navigator.clipboard?.writeText(PROFILE.email)?.catch(() => {});
    } catch {}
    os.audio.playSfx("open");
    copyBtn.textContent = "Copied Email ✓";
    if (copyTimer) clearTimeout(copyTimer);
    copyTimer = setTimeout(() => { copyBtn.textContent = "Copy Email"; }, 2200);
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (sending) return;
    const fd = new FormData(form);
    const name = String(fd.get("name") || "").trim();
    const email = String(fd.get("email") || "").trim();
    const message = String(fd.get("message") || "").trim();
    if (!name || !email || !message) {
      statusEl.textContent = "Please fill in your name, email, and message.";
      statusEl.className = "mono-xs err-text";
      return;
    }

    sending = true;
    submitBtn.disabled = true;
    submitBtn.textContent = "Sending…";
    statusEl.textContent = "Dispatching to Discord…";
    statusEl.className = "mono-xs muted";

    try {
      const res = await fetch(WORKER_BASE, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ name, email, message }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Failed to send (HTTP ${res.status})`);
      }
      statusEl.textContent = `Message delivered to Haris ✓`;
      statusEl.className = "mono-xs ok-text";
      os.audio.playSfx("win");
      form.reset();
    } catch (err) {
      statusEl.textContent = err?.message || `Could not send — try emailing ${PROFILE.email}`;
      statusEl.className = "mono-xs err-text";
    } finally {
      sending = false;
      submitBtn.disabled = false;
      submitBtn.textContent = "Send Message";
    }
  });
}

// =========================================================================
// 9. TERMINAL.EXE (WORKING VIRTUAL SHELL + PIXEL NEOFETCH)
// =========================================================================
function mountTerminalApp(root, os, opts = {}) {
  const history = [];
  let histIdx = -1;

  root.innerHTML = `
    <div class="term-shell">
      <div class="term-output" data-term-out aria-live="polite"></div>
      <div class="term-chips">
        ${["neofetch", "projects", "open queens", "sky dusk", "sky night", "music play", "help"].map((cmd) => `
          <button type="button" class="term-chip mono-xs" data-tcmd="${cmd}">${cmd}</button>
        `).join("")}
      </div>
      <form class="term-input-row" data-term-form>
        <span class="term-prompt">haris@itb:~$</span>
        <input type="text" class="term-input" data-term-in autocomplete="off" spellcheck="false" placeholder="Type a command (try: neofetch, ls, open queens, sky night)..." />
      </form>
    </div>
  `;

  const out = root.querySelector("[data-term-out]");
  const input = root.querySelector("[data-term-in]");

  function print(html, cls = "") {
    const line = document.createElement("div");
    line.className = `term-line ${cls}`;
    line.innerHTML = html;
    out.appendChild(line);
    out.scrollTop = out.scrollHeight;
  }

  function runNeofetch() {
    const art = [
      "██╗  ██╗ █████╗ ██████╗ ██╗███████╗",
      "██║  ██║██╔══██╗██╔══██╗██║██╔════╝",
      "███████║███████║██████╔╝██║███████╗",
      "██╔══██║██╔══██║██╔══██╗██║╚════██║",
      "██║  ██║██║  ██║██║  ██║██║███████║",
      "╚═╝  ╚═╝╚═╝  ╚═╝╚═╝  ╚═╝╚═╝╚══════╝",
    ].join("\n");

    print(`
      <div class="neofetch-grid">
        <pre class="nf-art">${art}</pre>
        <div class="nf-meta">
          <div><span class="nf-key">haris</span>@<span class="nf-key">itb-bandung</span></div>
          <div class="nf-sep">───────────────────────────</div>
          <div><span class="nf-key">OS:</span> Haris OS 4.0 (Zero-WebGL 2D)</div>
          <div><span class="nf-key">Host:</span> Institut Teknologi Bandung · CS</div>
          <div><span class="nf-key">CPU:</span> AMD Ryzen 7 9700X (8C/16T)</div>
          <div><span class="nf-key">GPU:</span> Palit GeForce RTX 5070 GamingPro</div>
          <div><span class="nf-key">RAM:</span> 32 GB Team T-Force DDR5-6000</div>
          <div><span class="nf-key">Sky:</span> ${esc(os.getSkyMode().toUpperCase())} · Bandung Basin</div>
          <div><span class="nf-key">Load:</span> 0ms Splash · 60fps Canvas</div>
          <div class="nf-swatches">
            <span style="background:#171A1F"></span><span style="background:#1E56C5"></span><span style="background:#17804B"></span><span style="background:#F59E0B"></span><span style="background:#DC4C3E"></span><span style="background:#7A4BB8"></span>
          </div>
        </div>
      </div>
    `);
  }

  function exec(raw) {
    const cmdLine = raw.trim();
    if (!cmdLine) return;
    history.unshift(cmdLine);
    histIdx = -1;
    print(`<span class="term-prompt">haris@itb:~$</span> ${esc(cmdLine)}`);
    const [cmd, ...args] = cmdLine.toLowerCase().split(/\s+/);
    const arg = args.join(" ");

    if (cmd === "help") {
      print(
        [
          "Available commands:",
          "  neofetch            System & AM5 workstation readout",
          "  ls                  List virtual files & OS apps",
          "  cat about.txt       Read Haris's bio",
          "  cat specs.txt       Dump AM5 PC hardware specs",
          "  projects            List all 6 real engineering projects",
          "  open &lt;app&gt;          Launch app (haris, projects, queens, custompc, skills, playground, schedule, contact, synth)",
          "  sky &lt;day|dusk|night&gt; Switch Bandung landscape & OS palette",
          "  motion &lt;on|off&gt;     Pause or resume sky & UI animations (0% CPU static mode)",
          "  music &lt;play|stop|next&gt; Control 8-bit Web Audio synth",
          "  tidy                Cascade open windows cleanly",
          "  pro / doc           Switch to Professional Mode (HRD view)",
          "  clear               Clear terminal output",
        ].join("<br>")
      );
    } else if (cmd === "neofetch") {
      runNeofetch();
    } else if (cmd === "whoami") {
      print(`${esc(PROFILE.name)} (${esc(PROFILE.handle)}) — ${esc(PROFILE.role)}`);
    } else if (cmd === "ls") {
      print(
        Object.values(APP_DEFS)
          .map((a) => `<span class="nf-key">${esc(a.label)}</span>`)
          .join("   ") + "   about.txt   specs.txt"
      );
    } else if (cmd === "cat") {
      if (arg === "about.txt" || arg === "haris.md") {
        print(`${esc(PROFILE.headline)}<br>${esc(PROFILE.bio)}`);
      } else if (arg === "specs.txt" || arg === "custompc.sys") {
        print(PC_BUILD.components.map((c) => `<span class="nf-key">${esc(c.short.padEnd(5))}</span> ${esc(c.model)} (${esc(c.spec)})`).join("<br>"));
      } else {
        print(`cat: ${esc(arg || "(missing)")}: No such file. Try: cat about.txt or cat specs.txt`, "term-err");
      }
    } else if (cmd === "projects") {
      print(PROJECTS.map((p) => `[${p.index}] <span class="nf-key">${esc(p.title)}</span> — ${esc(p.stack.join(", "))}`).join("<br>"));
    } else if (cmd === "skills") {
      print(SKILLS.map((s) => `<span class="nf-key">${esc(s.title)}:</span> ${esc(s.items.join(", "))}`).join("<br>"));
    } else if (cmd === "open" || cmd === "play") {
      const target = arg.replace(/\.(md|exe|sys|bin|cal|eml|app)$/i, "");
      if (APP_DEFS[target]) {
        os.openApp(target);
        print(`Launched ${esc(APP_DEFS[target].label)} ✓`, "term-ok");
      } else {
        print(`Unknown app "${esc(arg)}". Try: open queens, open custompc, open projects, open synth`, "term-err");
      }
    } else if (cmd === "motion") {
      if (arg === "off" || arg === "pause") {
        os.setReducedMotion(true);
        print("Animations paused — static pixel wallpaper active (0% canvas CPU) ✓", "term-ok");
      } else if (arg === "on" || arg === "play" || arg === "resume") {
        os.setReducedMotion(false);
        print("Animations resumed — living Bandung pixel sky active ✓", "term-ok");
      } else {
        os.toggleReducedMotion();
        print(`Animations ${os.reducedMotion ? "paused (static mode)" : "resumed (living sky)"} ✓`, "term-ok");
      }
    } else if (cmd === "sky") {
      if (["day", "dusk", "night"].includes(arg)) {
        os.setSkyMode(arg);
        print(`Bandung sky switched to ${arg.toUpperCase()} ✓`, "term-ok");
      } else {
        print("Usage: sky day | sky dusk | sky night", "term-err");
      }
    } else if (cmd === "music") {
      if (arg === "play" || arg === "on") {
        os.audio.startMusic();
        print(`Playing 8-bit synth: ${esc(os.audio.getState().track.title)} ♪`, "term-ok");
      } else if (arg === "stop" || arg === "off") {
        os.audio.stopMusic();
        print("8-bit synth stopped.");
      } else if (arg === "next") {
        os.audio.nextTrack();
        print(`Track -> ${esc(os.audio.getState().track.title)} ♪`, "term-ok");
      } else {
        print("Usage: music play | music stop | music next", "term-err");
      }
    } else if (cmd === "tidy") {
      os.tidyWindows();
      print("Windows arranged cleanly ✓", "term-ok");
    } else if (cmd === "doc" || cmd === "pro") {
      os.toggleDocMode();
      print("Switched to Professional Mode ✓", "term-ok");
    } else if (cmd === "clear") {
      out.innerHTML = "";
    } else {
      print(`bash: ${esc(cmd)}: command not found. Type "help" for available commands.`, "term-err");
    }
  }

  // Initial welcome + neofetch
  print(`<span class="muted">Haris OS Kernel 4.0.0-x86 · Type "help" or click a quick command below.</span>`);
  runNeofetch();
  if (opts.runCommand && opts.runCommand !== "neofetch") {
    exec(opts.runCommand);
  }

  root.querySelector("[data-term-form]").addEventListener("submit", (e) => {
    e.preventDefault();
    const val = input.value;
    input.value = "";
    exec(val);
  });

  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (histIdx + 1 < history.length) {
        histIdx++;
        input.value = history[histIdx];
      }
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (histIdx > 0) {
        histIdx--;
        input.value = history[histIdx];
      } else {
        histIdx = -1;
        input.value = "";
      }
    } else if (e.key === "Tab") {
      e.preventDefault();
      const cmds = ["neofetch", "projects", "skills", "open queens", "open custompc", "sky dusk", "sky night", "sky day", "music play", "tidy", "help", "clear"];
      const hit = cmds.find((c) => c.startsWith(input.value.toLowerCase()));
      if (hit) input.value = hit;
    }
  });

  root.querySelectorAll("[data-tcmd]").forEach((btn) => {
    btn.addEventListener("click", () => {
      os.audio.playSfx("click");
      exec(btn.dataset.tcmd);
      input.focus();
    });
  });

  return {
    runCommand(c) {
      exec(c);
    },
  };
}

// =========================================================================
// 10. SYNTH.APP (POCKET 8-BIT LO-FI WEB AUDIO PLAYER + LIVE SPECTRUM)
// =========================================================================
function mountSynthApp(root, os) {
  let rafId = null;

  root.innerHTML = `
    <div class="app-pad synth-layout">
      <div class="synth-screen">
        <div class="synth-screen-top mono-xs">
          <span data-synth-status>STANDBY · OFF BY DEFAULT</span>
          <span data-synth-bpm>84 BPM</span>
        </div>
        <canvas class="synth-canvas" width="380" height="92" aria-label="16-band 8-bit audio spectrum visualizer"></canvas>
        <div class="synth-track-name" data-synth-title>01 · Bandung Dusk</div>
      </div>

      <div class="synth-controls">
        <button type="button" class="px-btn px-btn-primary" data-synth-play>▶ Play Synth</button>
        <button type="button" class="px-btn" data-synth-next>Next Track ⏭</button>
        <button type="button" class="px-btn" data-synth-sfx>UI SFX: Off</button>
      </div>

      <div class="synth-tracks">
        ${TRACKS.map((t, i) => `
          <button type="button" class="synth-track-row" data-track-idx="${i}">
            <strong>${esc(t.title)}</strong>
            <span class="mono-xs muted">${esc(t.mood)}</span>
          </button>
        `).join("")}
      </div>

      <div class="synth-vol mono-xs">
        <label for="synth-vol-range">Master Gain</label>
        <input id="synth-vol-range" type="range" min="0" max="100" value="45" data-synth-vol />
      </div>
    </div>
  `;

  const canvas = root.querySelector(".synth-canvas");
  const ctx = canvas.getContext("2d");
  const statusEl = root.querySelector("[data-synth-status]");
  const bpmEl = root.querySelector("[data-synth-bpm]");
  const titleEl = root.querySelector("[data-synth-title]");
  const playBtn = root.querySelector("[data-synth-play]");
  const sfxBtn = root.querySelector("[data-synth-sfx]");
  const volInput = root.querySelector("[data-synth-vol]");

  function syncUI(st) {
    statusEl.textContent = st.playing ? "SYNTHESIZING · WEB AUDIO API" : "STANDBY · CLICK PLAY";
    bpmEl.textContent = `${st.track.bpm} BPM`;
    titleEl.textContent = st.track.title;
    playBtn.textContent = st.playing ? "❚❚ Pause Synth" : "▶ Play Synth";
    sfxBtn.textContent = `UI SFX: ${st.sfxEnabled ? "On" : "Off"}`;
    volInput.value = String(Math.round(st.volume * 100));
    root.querySelectorAll("[data-track-idx]").forEach((row) => {
      row.classList.toggle("is-selected", Number(row.dataset.trackIdx) === st.trackIndex);
    });
  }

  function drawSpectrum() {
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = "#101622";
    ctx.fillRect(0, 0, w, h);

    // Subtle pixel grid backdrop
    ctx.fillStyle = "rgba(82, 168, 255, 0.08)";
    for (let y = 8; y < h; y += 10) ctx.fillRect(0, y, w, 1);

    const bars = os.audio.getSpectrumBars(16);
    const playing = os.audio.playing;
    const barW = 18;
    const gap = 5;
    const startX = Math.floor((w - (16 * barW + 15 * gap)) / 2);

    for (let i = 0; i < 16; i++) {
      const val = playing ? Math.max(0.08, bars[i]) : 0.06;
      const segs = Math.max(1, Math.round(val * 10));
      for (let s = 0; s < segs; s++) {
        const y = h - 8 - s * 8;
        ctx.fillStyle = s >= 8 ? "#FB923C" : s >= 5 ? "#4ADE80" : "#52A8FF";
        ctx.fillRect(startX + i * (barW + gap), y, barW, 5);
      }
    }
    rafId = requestAnimationFrame(drawSpectrum);
  }

  const unsub = os.audio.onChange(syncUI);
  syncUI(os.audio.getState());
  drawSpectrum();

  playBtn.addEventListener("click", () => os.audio.toggleMusic());
  root.querySelector("[data-synth-next]").addEventListener("click", () => os.audio.nextTrack());
  sfxBtn.addEventListener("click", () => os.audio.toggleSfx());
  volInput.addEventListener("input", (e) => os.audio.setVolume(Number(e.target.value) / 100));
  root.querySelectorAll("[data-track-idx]").forEach((btn) => {
    btn.addEventListener("click", () => os.audio.startMusic(Number(btn.dataset.trackIdx)));
  });

  return {
    destroy() {
      unsub();
      if (rafId) cancelAnimationFrame(rafId);
    },
  };
}

// =========================================================================
// APP MOUNT DISPATCHER
// =========================================================================
export function mountAppContent(appId, root, os, opts = {}) {
  switch (appId) {
    case "haris": return mountHarisApp(root, os, opts);
    case "projects": return mountProjectsApp(root, os, opts);
    case "queens": return mountQueensApp(root, os, opts);
    case "custompc": return mountCustomPcApp(root, os, opts);
    case "skills": return mountSkillsApp(root, os, opts);
    case "playground": return mountPlaygroundApp(root, os, opts);
    case "schedule": return mountScheduleApp(root, os, opts);
    case "contact": return mountContactApp(root, os, opts);
    case "terminal": return mountTerminalApp(root, os, opts);
    case "synth": return mountSynthApp(root, os, opts);
    default: return null;
  }
}

// =========================================================================
// CLEAN DOC VIEW (1-CLICK RECRUITER / EDITORIAL FAST-SCAN MODE)
// =========================================================================
export function renderCleanDocView(container, os) {
  container.innerHTML = `
    <div class="doc-page">
      <header class="doc-topbar">
        <div class="doc-brand mono-xs">HARIS OS · CLEAN DOC VIEW</div>
        <div class="doc-top-actions">
          <button type="button" class="px-btn px-btn-primary" data-return-os>Return to Desktop OS</button>
        </div>
      </header>

      <section class="doc-hero">
        <img src="${PROFILE.avatar}" srcset="/assets/haris-480.webp 480w, ${PROFILE.avatar} 1000w" sizes="124px" width="124" height="124" alt="${esc(PROFILE.name)}" class="doc-avatar" decoding="async" />
        <div>
          <div class="status-line mono-xs"><span class="status-dot"></span> ${esc(PROFILE.availability)} · ${esc(PROFILE.location)}</div>
          <h1 class="editorial-h1">${esc(PROFILE.name)}</h1>
          <p class="haris-sub">${esc(PROFILE.role)}</p>
          <p class="haris-bio">${esc(PROFILE.bio)}</p>
          <div class="inline-links mono-xs" style="margin-top:14px;">
            <a href="mailto:${PROFILE.email}">${esc(PROFILE.email)}</a>
            ${PROFILE.socials.map((s) => `<a href="${s.url}" target="_blank" rel="noopener noreferrer">${esc(s.label)} ↗</a>`).join("")}
          </div>
        </div>
      </section>

      <hr class="hairline" />

      <section class="doc-section">
        <div class="mono-xs muted">SELECTED ENGINEERING PROJECTS (${PROJECTS.length})</div>
        <div class="doc-projects">
          ${PROJECTS.map((p) => `
            <article class="doc-proj-row">
              <img src="${p.image}" alt="${esc(p.title)}" class="doc-proj-thumb" loading="lazy" />
              <div class="doc-proj-body">
                <div class="doc-proj-head">
                  <h3>${esc(p.title)}</h3>
                  <span class="mono-xs muted">${esc(p.category)} · ${p.year}</span>
                </div>
                <p>${esc(p.details)}</p>
                <div class="doc-proj-foot mono-xs">
                  <span class="muted">${p.stack.map(esc).join(" · ")}</span>
                  <div class="inline-links">
                    ${p.repo ? `<a href="${p.repo}" target="_blank" rel="noopener noreferrer">GitHub ↗</a>` : ""}
                    ${p.action ? `<button type="button" class="text-link" data-doc-launch="${p.action.app}">${esc(p.action.label)}</button>` : ""}
                  </div>
                </div>
              </div>
            </article>
          `).join("")}
        </div>
      </section>

      <hr class="hairline" />

      <section class="doc-section">
        <div class="mono-xs muted">CORE SKILLS & DISCIPLINES</div>
        <div class="doc-skills-grid">
          ${SKILLS.map((s) => `
            <div>
              <h3 class="skill-track-title">${esc(s.title)}</h3>
              <p class="mono-xs muted" style="margin-top:6px;line-height:1.7;">${s.items.map(esc).join(" · ")}</p>
            </div>
          `).join("")}
        </div>
      </section>

      <hr class="hairline" />

      <section class="doc-section">
        <div class="mono-xs muted">CUSTOM AM5 WORKSTATION · ASSEMBLED ${esc(PC_BUILD.assembledDate.toUpperCase())}</div>
        <table class="px-table" style="margin-top:12px;">
          <tbody>
            ${PC_BUILD.components.map((c) => `
              <tr>
                <td class="mono-xs muted" style="width:150px;">${esc(c.part)}</td>
                <td><strong>${esc(c.model)}</strong></td>
                <td class="mono-xs muted">${esc(c.spec)}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </section>

      <footer class="doc-footer mono-xs muted">
        <span>Muhammad Haris Putra Sulastianto · Bandung, Indonesia (WIB / GMT+7) · Schedule 07:00–21:00 WIB</span>
        <button type="button" class="text-link" data-return-os>Switch back to Haris OS ↗</button>
      </footer>
    </div>
  `;

  container.querySelectorAll("[data-return-os]").forEach((btn) => {
    btn.addEventListener("click", () => os.setDocMode(false));
  });

  container.querySelectorAll("[data-doc-launch]").forEach((btn) => {
    btn.addEventListener("click", () => {
      os.setDocMode(false);
      os.openApp(btn.dataset.docLaunch);
    });
  });
}
