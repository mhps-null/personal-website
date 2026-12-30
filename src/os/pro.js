// Haris — Professional Mode (Anti-Slop Edition)
// Grounded in pbakaus/impeccable (craft-floor, distill), anthropics/frontend-design, and Leonxlnx/taste-skill.
// Zero ALL-CAPS eyebrows · Zero fake section numbers · Zero box-in-box · Zero Unicode icon clutter.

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
import { renderProBrandMarkup } from "./logo_switcher.js";

const proHeatmap = generateHeatmapData();

// Crisp 1:1 native pixel-art theme icons (zero blurry scaling, unmistakable silhouettes)
const SVG_SUN = `<svg width="15" height="15" viewBox="0 0 15 15" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M7 1h1v2H7V1Zm0 11h1v2H7v-2ZM1 7h2v1H1V7Zm11 0h2v1h-2V7ZM2 2h1v1H2V2Zm1 1h1v1H3V3Zm9-1h1v1h-1V2Zm-1 1h1v1h-1V3ZM3 11h1v1H3v-1Zm-1 1h1v1H2v-1Zm9-1h1v1h-1v-1Zm1 1h1v1h-1v-1ZM5 4h5v1h1v5h-1v1H5v-1H4V5h1V4Z"/></svg>`;
const SVG_MOON = `<svg width="16" height="16" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M6 1h2v1H6V1ZM4 2h3v1H4V2ZM3 3h3v1H3V3ZM2 4h3v2H2V4ZM1 6h3v3H1V6Zm0 3h4v1H1V9Zm1 1h4v1H2v-1Zm0 1h5v1H2v-1Zm1 1h10v1H3v-1Zm1 1h8v1H4v-1Zm2 1h4v1H6v-1Zm7-4h1v1h-1v-1Zm-2 1h3v1h-3v-1ZM11 2h1v1h-1V2Zm-1 1h3v1h-3V3Zm1 1h1v1h-1V4Z"/></svg>`;
const SVG_BRAND_H = `<svg width="20" height="20" viewBox="0 0 24 24" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M4 0h16v1h2v1h1v2h1v16h-1v2h-1v1h-2v1H4v-1H2v-1H1v-2H0V4h1V2h1V1h2V0Z"/><path fill="var(--p-bg)" d="M4 7h2v1h1v1h1v1h2V9h1V8h1V7h2v4h4V7h2v10h-2v-4h-4v4h-2v-6h-1v1h-1v1H8v-1H7v-1H6v6H4V7Z"/></svg>`;
const SVG_EXT = `<svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4 2h6v6M10 2L3 9"/></svg>`;

function esc(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export class ProfessionalPortfolioView {
  constructor(container, os) {
    this.container = container;
    this.os = os;
    this.theme = this.loadInitialTheme();
    this.projectCat = "All";
    this.archiveOpen = false;
    this.selectedSkill = null;
    this.pcTab = "cutaway"; // cutaway | photos
    this.activePartId = "gpu";
    this.pgTab = "now"; // now | ask | jd | guestbook
    this.schedulerApi = null;
    this.nowFeedApi = null;
    this.guestbookEntries = [];
    this.gbLoaded = false;
    this.telemetry = null;
    this.aiHistory = [];
    this.aiPending = false;
    this.jdResult = null;
    this.jdPending = false;
    this.turnstileApi = null;
    this.turnstileToken = "";
    this.chatLog = [
      { role: "bot", text: "Ask about Haris's projects, ITB coursework, Minimal x86 OS, Queens solver, AM5 workstation, or live availability." },
    ];

    // Inline Queens Solver (swaps directly into the Queens project frame!)
    this.queensLive = false;
    this.qBoardIdx = 0;
    this.qMarks = this.makeEmptyMarks();
    this.qSolving = false;
    this.qTimer = null;
    this.qProbe = null;
    this.qProbeType = null;
    this.qStats = { checks: 0, backtracks: 0, timeMs: 0, status: "Click cells or start solver" };

    this.mounted = false;
  }

  makeEmptyMarks() {
    return Array.from({ length: 6 }, () => Array(6).fill(0));
  }

  stopQueensTimer() {
    this.qSolving = false;
    if (this.qTimer) {
      clearTimeout(this.qTimer);
      this.qTimer = null;
    }
    this.qProbe = null;
    this.qProbeType = null;
  }

  loadInitialTheme() {
    try {
      const saved = localStorage.getItem("haris_pro_theme_pref");
      if (saved === "dark" || saved === "light") return saved;
    } catch {}
    try {
      return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    } catch {
      return "light";
    }
  }

  setTheme(theme, { persist = false } = {}) {
    this.theme = theme === "dark" ? "dark" : "light";
    this.container.dataset.proTheme = this.theme;
    if (persist) {
      try {
        localStorage.setItem("haris_pro_theme_pref", this.theme);
      } catch {}
    }
    const btn = this.container.querySelector("[data-pro-theme-toggle]");
    if (btn) {
      btn.innerHTML = this.theme === "dark" ? SVG_SUN : SVG_MOON;
      btn.setAttribute("aria-label", this.theme === "dark" ? "Switch to light mode" : "Switch to dark mode");
      btn.title = this.theme === "dark" ? "Light mode" : "Dark mode";
    }
    this.os.syncGlobalSwitch?.();
  }

  mount() {
    this.container.dataset.proTheme = this.theme;
    this.renderShell();
    this.mounted = true;
    this.setupScrollSpy();
  }

  destroy() {
    this.stopQueensTimer();
    this.schedulerApi?.destroy?.();
    this.schedulerApi = null;
    this.nowFeedApi?.destroy?.();
    this.nowFeedApi = null;
  }

  renderShell() {
    this.container.innerHTML = `
      <div class="pro-root">
        <header class="pro-nav">
          <div class="pro-nav-inner">
            <a href="#pro-top" class="pro-brand" data-pro-scroll="pro-top">
              <span class="pro-brand-px">${renderProBrandMarkup()}</span>
              <span>mharisputras</span>
            </a>

            <nav class="pro-nav-links" aria-label="Portfolio sections">
              <a href="#pro-work" data-spy="pro-work">Work</a>
              <a href="#pro-skills" data-spy="pro-skills">Skills</a>
              <a href="#pro-rig" data-spy="pro-rig">Workstation</a>
              <a href="#pro-activity" data-spy="pro-activity">Activity</a>
              <a href="#pro-schedule" data-spy="pro-schedule">Schedule</a>
              <a href="#pro-contact" data-spy="pro-contact">Contact</a>
            </nav>

            <div class="pro-nav-right">
              <button type="button" class="pro-icon-toggle" data-pro-theme-toggle aria-label="${this.theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}" title="${this.theme === "dark" ? "Light mode" : "Dark mode"}">
                ${this.theme === "dark" ? SVG_SUN : SVG_MOON}
              </button>
              <span class="mode-switch-spacer" aria-hidden="true"></span>
            </div>
          </div>
          <nav class="pro-mobile-nav" data-pro-mobile-nav aria-label="Mobile portfolio sections">
            <a href="#pro-work" data-spy="pro-work">Work</a>
            <a href="#pro-skills" data-spy="pro-skills">Skills</a>
            <a href="#pro-rig" data-spy="pro-rig">Workstation</a>
            <a href="#pro-activity" data-spy="pro-activity">Activity</a>
            <a href="#pro-schedule" data-spy="pro-schedule">Schedule</a>
            <a href="#pro-contact" data-spy="pro-contact">Contact</a>
          </nav>
        </header>

        <main class="pro-container" id="pro-top">
          <!-- Opening Hero -->
          <section class="pro-hero" aria-labelledby="pro-hero-title">
            <div>
              <div class="pro-status">
                <span>Computer Science, Institut Teknologi Bandung · Bandung, Indonesia</span>
              </div>

              <h1 id="pro-hero-title" class="pro-display">${esc(PROFILE.name)}</h1>
              <p class="pro-lead">${esc(PROFILE.headline)}</p>
              <p class="pro-bio">${esc(PROFILE.bio)}</p>

              <div class="pro-hero-actions">
                <a href="#pro-schedule" class="pro-btn pro-btn-primary" data-pro-scroll="pro-schedule">Book an appointment</a>
                <button type="button" class="pro-btn" data-pro-copy-hero>Copy email</button>
              </div>

              <div class="pro-hero-links">
                ${PROFILE.socials.map((s) => `<a href="${s.url}" target="_blank" rel="noopener noreferrer" class="pro-link">${esc(s.label)} ${SVG_EXT}</a>`).join("")}
              </div>
            </div>

            <aside class="pro-portrait-wrap">
              <div class="pro-portrait-frame">
                <img class="pro-portrait-img" src="${PROFILE.avatar}" srcset="/assets/haris-480.webp 480w, ${PROFILE.avatar} 1000w" sizes="340px" width="1000" height="1000" alt="Portrait of ${esc(PROFILE.name)}" decoding="async" />
              </div>
            </aside>
          </section>

          <!-- Selected Work -->
          <section class="pro-section" id="pro-work" aria-labelledby="pro-work-h">
            <div class="pro-sec-head">
              <div>
                <h2 id="pro-work-h" class="pro-h2">Selected work</h2>
                <p class="pro-sec-sub">12 flagship builds from 38 public GitHub repositories, plus a full archive below.</p>
              </div>
              <div class="pro-tabs" data-pro-work-tabs role="tablist" aria-label="Filter projects"></div>
            </div>
            <div data-pro-work-body></div>
          </section>

          <!-- Skills -->
          <section class="pro-section" id="pro-skills" aria-labelledby="pro-skills-h">
            <div class="pro-sec-head">
              <div>
                <h2 id="pro-skills-h" class="pro-h2">Skills</h2>
                <p class="pro-sec-sub">Select a technology to see where it was shipped.</p>
              </div>
              <div data-pro-skills-clear></div>
            </div>
            <div data-pro-skills-body></div>
          </section>

          <!-- Custom AM5 Workstation -->
          <section class="pro-section" id="pro-rig" aria-labelledby="pro-rig-h">
            <div class="pro-sec-head">
              <div>
                <h2 id="pro-rig-h" class="pro-h2">Custom AM5 workstation</h2>
                <p class="pro-sec-sub">Assembled and BIOS-tuned on ${esc(PC_BUILD.assembledDate)}.</p>
              </div>
              <div class="pro-tabs" data-pro-rig-tabs role="tablist" aria-label="Workstation view"></div>
            </div>
            <div data-pro-rig-body></div>
          </section>

          <!-- Activity -->
          <section class="pro-section" id="pro-activity" aria-labelledby="pro-act-h">
            <div class="pro-sec-head">
              <div>
                <h2 id="pro-act-h" class="pro-h2">Engineering activity</h2>
                <p class="pro-sec-sub">365-day commit history, live Now Feed (Discord, YouTube Music, Steam), and quick Q&A.</p>
              </div>
              <a href="https://github.com/mhps-null" target="_blank" rel="noopener noreferrer" class="pro-link">github.com/mhps-null ${SVG_EXT}</a>
            </div>
            <div data-pro-activity-body></div>
          </section>

          <!-- Schedule Appointment (Dedicated Google Calendar Section) -->
          <section class="pro-section" id="pro-schedule" aria-labelledby="pro-schedule-h">
            <div class="pro-sec-head">
              <div>
                <h2 id="pro-schedule-h" class="pro-h2">Schedule an appointment</h2>
                <p class="pro-sec-sub">Pick a date and time (07:00–21:00 WIB) to create a Google Calendar event.</p>
              </div>
            </div>
            <div data-pro-schedule-body></div>
          </section>

          <!-- Contact (Dedicated Discord Direct-Message Section) -->
          <section class="pro-section" id="pro-contact" aria-labelledby="pro-contact-h">
            <div class="pro-sec-head">
              <div>
                <h2 id="pro-contact-h" class="pro-h2">Contact</h2>
                <p class="pro-sec-sub">Send a direct message straight to my Discord, or reach out via email and socials.</p>
              </div>
              <button type="button" class="pro-text-action" data-pro-copy-contact>Copy ${esc(PROFILE.email)}</button>
            </div>
            <div data-pro-contact-body></div>
          </section>

          <footer class="pro-footer">
            <span>${esc(PROFILE.name)} (${esc(PROFILE.handle)})</span>
            <span class="pro-footer-links">
              <a href="/llms.txt" target="_blank" rel="noopener noreferrer" class="pro-link">llms.txt</a>
              <a href="/resume.json" target="_blank" rel="noopener noreferrer" class="pro-link">resume.json</a>
              <a href="https://playground-worker.mhps-null.workers.dev/mcp" target="_blank" rel="noopener noreferrer" class="pro-link">MCP</a>
            </span>
            <button type="button" class="pro-text-action" data-switch-os>Open interactive Haris OS desktop</button>
          </footer>
        </main>
      </div>
    `;

    // Wire static controls
    this.container.querySelector("[data-pro-theme-toggle]")?.addEventListener("click", () => {
      this.setTheme(this.theme === "dark" ? "light" : "dark", { persist: true });
      this.os.audio.playSfx("click");
    });

    this.container.querySelectorAll("[data-switch-os]").forEach((btn) => {
      btn.addEventListener("click", () => this.os.setDocMode(false));
    });

    this.container.querySelectorAll("[data-pro-scroll], .pro-nav-links a, .pro-mobile-nav a").forEach((a) => {
      a.addEventListener("click", (e) => {
        const id = a.dataset.proScroll || a.dataset.spy;
        const target = this.container.querySelector(`#${id}`);
        if (target) {
          e.preventDefault();
          target.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    });

    this.container.querySelector("[data-pro-copy-hero]")?.addEventListener("click", (e) => {
      this.copyEmail(e.currentTarget, "Copy email");
    });
    this.container.querySelector("[data-pro-copy-contact]")?.addEventListener("click", (e) => {
      this.copyEmail(e.currentTarget, `Copy ${PROFILE.email}`);
    });

    this.renderWork();
    this.renderSkills();
    this.renderRig();
    this.renderActivity();
    this.renderSchedule();
    this.renderContact();
  }

  async copyEmail(btnEl, resetLabel) {
    try {
      await navigator.clipboard.writeText(PROFILE.email);
    } catch {}
    this.os.audio.playSfx("open");
    if (btnEl) btnEl.textContent = "Copied to clipboard";
    setTimeout(() => {
      if (btnEl) btnEl.textContent = resetLabel;
    }, 2200);
  }

  setupScrollSpy() {
    const sections = ["pro-work", "pro-skills", "pro-rig", "pro-activity", "pro-schedule", "pro-contact"];
    this.syncScrollSpy = () => {
      if (this.container.hidden) return;
      const sc = this.container.scrollTop;
      let active = "";
      if (sc >= 140) {
        if (sc + this.container.clientHeight >= this.container.scrollHeight - 24) {
          active = "pro-contact";
        } else {
          const probe = sc + 160;
          for (const id of sections) {
            const el = this.container.querySelector(`#${id}`);
            if (el && el.offsetTop > 0 && el.offsetTop <= probe) active = id;
          }
        }
      }
      this.container.querySelectorAll("[data-spy]").forEach((a) => {
        a.classList.toggle("is-active", a.dataset.spy === active);
      });
    };
    this.container.addEventListener("scroll", this.syncScrollSpy, { passive: true });
    requestAnimationFrame(() => this.syncScrollSpy());
  }

  // ---------- SELECTED WORK ----------
  renderInlineSolverHTML() {
    const board = QUEENS_BOARDS[this.qBoardIdx];
    const grid = board.grid;
    const evalRes = evaluateQueensBoard(grid, this.qMarks);

    return `
      <div class="pro-inline-solver-top">
        <select class="pro-select" data-pq-board aria-label="Choose 6 by 6 puzzle board">
          ${QUEENS_BOARDS.map((b, i) => `<option value="${i}" ${i === this.qBoardIdx ? "selected" : ""}>${esc(b.name.replace(" · ", " — "))}</option>`).join("")}
        </select>
        <button type="button" class="pro-text-action" data-toggle-queens>Show screenshot</button>
      </div>
      <div class="pro-inline-solver-body">
        <div class="queens-grid" role="grid" aria-label="Playable 6 by 6 Queens board">
          ${grid.map((row, r) => row.map((reg, c) => {
            const pal = QUEENS_PALETTE[reg];
            const val = this.qMarks[r][c];
            const isConflict = evalRes.conflicts.has(`${r},${c}`);
            const isProbe = this.qProbe && this.qProbe[0] === r && this.qProbe[1] === c;
            const bTop = r === 0 || grid[r - 1][c] !== reg ? "2px solid #171A1F" : "1px solid rgba(23,26,31,0.18)";
            const bLeft = c === 0 || grid[r][c - 1] !== reg ? "2px solid #171A1F" : "1px solid rgba(23,26,31,0.18)";
            const bRight = c === 5 ? "2px solid #171A1F" : "0";
            const bBottom = r === 5 ? "2px solid #171A1F" : "0";
            return `
              <button
                type="button"
                class="q-cell ${isConflict ? "is-conflict" : ""} ${isProbe ? (this.qProbeType === "backtrack" ? "is-backtrack" : "is-probe") : ""}"
                data-pqr="${r}" data-pqc="${c}"
                style="background:${pal.fill};border-top:${bTop};border-left:${bLeft};border-right:${bRight};border-bottom:${bBottom};"
              >
                ${val === 2 ? CROWN_SVG : val === 1 ? `<span class="q-mark-x">×</span>` : ""}
              </button>
            `;
          }).join("")).join("")}
        </div>
        <div class="pro-inline-solver-side">
          <div class="pro-solver-readout ${evalRes.solved ? "is-solved" : ""}">
            ${esc(evalRes.solved ? "Solved — valid 6/6 configuration" : this.qStats.status)}
          </div>
          <div class="pro-solver-nums pro-num">
            <div><span class="pro-muted">Crowns</span><strong>${evalRes.count} / 6</strong></div>
            <div><span class="pro-muted">Checks</span><strong>${this.qStats.checks}</strong></div>
            <div><span class="pro-muted">Backtracks</span><strong>${this.qStats.backtracks}</strong></div>
            <div><span class="pro-muted">Time</span><strong>${this.qStats.timeMs ? this.qStats.timeMs.toFixed(2) + " ms" : "—"}</strong></div>
          </div>
          <div class="pro-solver-btns">
            <button type="button" class="pro-btn pro-btn-primary pro-btn-sm" data-pq-solve>
              ${this.qSolving ? "Stop" : "Auto-solve"}
            </button>
            <button type="button" class="pro-btn pro-btn-sm" data-pq-instant>Instant</button>
            <button type="button" class="pro-btn pro-btn-sm" data-pq-reset>Reset</button>
          </div>
        </div>
      </div>
    `;
  }

  renderWork() {
    const tabsEl = this.container.querySelector("[data-pro-work-tabs]");
    const body = this.container.querySelector("[data-pro-work-body]");
    if (!tabsEl || !body) return;

    const cats = ["All", "Systems", "AI & Algorithms", "Full-Stack", "Games", "Hardware"];
    tabsEl.innerHTML = cats.map((c) => `
      <button type="button" class="pro-tab ${c === this.projectCat ? "is-active" : ""}" data-pcat="${c}" role="tab" aria-selected="${c === this.projectCat}">
        ${c}
      </button>
    `).join("");

    const filtered = this.projectCat === "All" ? PROJECTS : PROJECTS.filter((p) => p.category === this.projectCat);

    if (this.projectCat === "All") {
      const lead1 = PROJECTS.find((p) => p.id === "omenveil");
      const lead2 = PROJECTS.find((p) => p.id === "queens-solver");
      const flagshipGrid = PROJECTS.filter((p) => p.featured && p.id !== "omenveil" && p.id !== "queens-solver");
      const archiveItems = PROJECTS.filter((p) => !p.featured);

      body.innerHTML = `
        <div class="pro-featured-stack">
          <!-- Featured 1: OMENVEIL · Blue Ink Tablespoon -->
          <article class="pro-feature-row" id="pro-proj-${lead1.id}">
            <div class="pro-feature-media">
              <img src="${lead1.image}" alt="${esc(lead1.title)}" loading="lazy" />
            </div>
            <div>
              <div class="pro-feature-meta">${lead1.studio ? `${esc(lead1.studio)} · ` : ""}${esc(lead1.category)}, ${lead1.year}</div>
              <h3 class="pro-feature-title">${esc(lead1.title)}</h3>
              <p class="pro-feature-desc">${esc(lead1.details)}</p>
              <div class="pro-feature-stack-line">${lead1.stack.map(esc).join(", ")}</div>
              <div class="pro-feature-actions">
                ${lead1.liveUrl ? `<a href="${lead1.liveUrl}" target="_blank" rel="noopener noreferrer" class="pro-btn pro-btn-primary pro-btn-sm">${esc(lead1.liveLabel || "Visit live site")} ${SVG_EXT}</a>` : ""}
                ${lead1.studioUrl ? `<a href="${lead1.studioUrl}" target="_blank" rel="noopener noreferrer" class="pro-link">Studio ${SVG_EXT}</a>` : ""}
                <a href="${lead1.repo}" target="_blank" rel="noopener noreferrer" class="pro-link">GitHub ${SVG_EXT}</a>
              </div>
            </div>
          </article>

          <!-- Featured 2: Queens LinkedIn Solver (media swaps cleanly into live solver!) -->
          <article class="pro-feature-row is-flipped" id="pro-proj-${lead2.id}">
            <div>
              <div class="pro-feature-meta">${esc(lead2.category)}, ${lead2.year}</div>
              <h3 class="pro-feature-title">${esc(lead2.title)}</h3>
              <p class="pro-feature-desc">${esc(lead2.details)}</p>
              <div class="pro-feature-stack-line">${lead2.stack.map(esc).join(", ")}</div>
              <div class="pro-feature-actions">
                <button type="button" class="pro-btn pro-btn-primary pro-btn-sm" data-toggle-queens>
                  ${this.queensLive ? "Show preview screenshot" : "Run live solver"}
                </button>
                <a href="${lead2.repo}" target="_blank" rel="noopener noreferrer" class="pro-link">View source ${SVG_EXT}</a>
              </div>
            </div>
            <div class="pro-feature-media ${this.queensLive ? "is-live-solver" : ""}" data-pro-queens-media>
              ${this.queensLive ? this.renderInlineSolverHTML() : `<img src="${lead2.image}" alt="${esc(lead2.title)}" loading="lazy" />`}
            </div>
          </article>
        </div>

        <div class="pro-more-projects">
          ${flagshipGrid.map((p) => this.renderGridProject(p)).join("")}
        </div>

        <!-- Expandable Full GitHub Repository Archive -->
        <div class="pro-archive-wrap">
          <div class="pro-archive-bar">
            <div>
              <strong style="font-size:15px;">More public repositories</strong>
              <span class="pro-muted" style="font-size:13.5px;margin-left:8px;">${archiveItems.length} additional systems, game, and algorithm projects from GitHub</span>
            </div>
            <button type="button" class="pro-btn pro-btn-sm" data-toggle-archive aria-expanded="${this.archiveOpen}">
              ${this.archiveOpen ? "Hide archive" : `Show all ${PROJECTS.length} projects`}
            </button>
          </div>
          <div data-pro-archive-slot></div>
        </div>
      `;
      this.syncArchiveSlot(body, archiveItems);
    } else {
      body.innerHTML = `
        <div class="pro-more-projects is-filtered">
          ${filtered.map((p) => this.renderGridProject(p)).join("")}
        </div>
      `;
    }

    tabsEl.querySelectorAll("[data-pcat]").forEach((b) => {
      b.addEventListener("click", () => {
        this.projectCat = b.dataset.pcat;
        this.os.audio.playSfx("click");
        this.renderWork();
      });
    });

    this.wireWorkListeners(body);
  }

  renderGridProject(p) {
    const bgStyle = p.imageBg ? `style="background:${p.imageBg};"` : "";
    const fitStyle = p.imageFit ? `style="object-fit:${p.imageFit};"` : "";
    return `
      <article id="pro-proj-${p.id}">
        <div class="pro-item-media" ${bgStyle}>
          <img src="${p.image}" alt="${esc(p.title)}" ${fitStyle} loading="lazy" />
        </div>
        <div class="pro-item-head">
          <h3 class="pro-item-title">${esc(p.title)}</h3>
          <span class="pro-code-meta">${p.year}</span>
        </div>
        <p class="pro-item-desc">${esc(p.details)}</p>
        <div class="pro-item-foot">
          <span class="pro-code-meta">${p.stack.map(esc).join(", ")}</span>
          <div class="pro-feature-actions">
            ${p.liveUrl ? `<a href="${p.liveUrl}" target="_blank" rel="noopener noreferrer" class="pro-text-action">blueinktablespoon.com ${SVG_EXT}</a>` : ""}
            ${p.id === "queens-solver" ? `<button type="button" class="pro-text-action" data-toggle-queens-from-filter>Run live solver</button>` : ""}
            ${p.id === "x86-os" ? `<button type="button" class="pro-text-action" data-open-os-app="terminal" data-open-os-arg="neofetch">Run in OS terminal</button>` : ""}
            ${p.id === "custom-pc" ? `<a href="#pro-rig" class="pro-text-action" data-jump-rig>Inspect workstation</a>` : ""}
            ${p.repo ? `<a href="${p.repo}" target="_blank" rel="noopener noreferrer" class="pro-link">GitHub ${SVG_EXT}</a>` : ""}
          </div>
        </div>
      </article>
    `;
  }

  syncArchiveSlot(body, archiveItems = PROJECTS.filter((p) => !p.featured)) {
    const slot = body.querySelector("[data-pro-archive-slot]");
    const btn = body.querySelector("[data-toggle-archive]");
    if (btn) {
      btn.setAttribute("aria-expanded", String(this.archiveOpen));
      btn.textContent = this.archiveOpen ? "Hide archive" : `Show all ${PROJECTS.length} projects`;
    }
    if (!slot) return;
    slot.innerHTML = this.archiveOpen ? `
      <div class="pro-archive-table">
        ${archiveItems.map((p) => `
          <article class="pro-archive-row" id="pro-proj-${p.id}">
            <div>
              <div class="pro-archive-title">${esc(p.title)}</div>
              <p class="pro-archive-desc">${esc(p.summary)}</p>
            </div>
            <div class="pro-code-meta">${p.stack.map(esc).join(", ")}</div>
            <div class="pro-archive-right">
              <span class="pro-code-meta">${p.year}</span>
              ${p.repo ? `<a href="${p.repo}" target="_blank" rel="noopener noreferrer" class="pro-link">GitHub ${SVG_EXT}</a>` : ""}
            </div>
          </article>
        `).join("")}
      </div>
    ` : "";
  }

  updateQueensMediaSlot(body) {
    const media = body.querySelector("[data-pro-queens-media]");
    const lead2 = PROJECTS.find((p) => p.id === "queens-solver");
    if (!media || !lead2) return;
    media.classList.toggle("is-live-solver", this.queensLive);
    media.innerHTML = this.queensLive
      ? this.renderInlineSolverHTML()
      : `<img src="${lead2.image}" alt="${esc(lead2.title)}" loading="lazy" />`;

    const mainBtn = body.querySelector('#pro-proj-queens-solver .pro-feature-actions [data-toggle-queens]');
    if (mainBtn) {
      mainBtn.textContent = this.queensLive ? "Show preview screenshot" : "Run live solver";
    }
    this.wireQueensSolverOnly(body, media);
  }

  wireQueensSolverOnly(body, media) {
    media.querySelector("[data-toggle-queens]")?.addEventListener("click", () => {
      this.queensLive = false;
      this.stopQueensTimer();
      this.os.audio.playSfx("click");
      this.updateQueensMediaSlot(body);
    });

    if (!this.queensLive) return;
    const board = QUEENS_BOARDS[this.qBoardIdx];

    media.querySelector("[data-pq-board]")?.addEventListener("change", (e) => {
      this.stopQueensTimer();
      this.qBoardIdx = Number(e.target.value);
      this.qMarks = this.makeEmptyMarks();
      this.qStats = { checks: 0, backtracks: 0, timeMs: 0, status: "Board loaded — click cells or start solver" };
      this.updateQueensMediaSlot(body);
    });

    media.querySelectorAll("[data-pqr]").forEach((cell) => {
      cell.addEventListener("click", () => {
        if (this.qSolving) return;
        const r = Number(cell.dataset.pqr);
        const c = Number(cell.dataset.pqc);
        this.qMarks[r][c] = (this.qMarks[r][c] + 1) % 3;
        this.os.audio.playSfx(this.qMarks[r][c] === 2 ? "crown" : "click");
        this.updateQueensMediaSlot(body);
      });
    });

    media.querySelector("[data-pq-reset]")?.addEventListener("click", () => {
      this.stopQueensTimer();
      this.qMarks = this.makeEmptyMarks();
      this.qStats = { checks: 0, backtracks: 0, timeMs: 0, status: "Board cleared" };
      this.updateQueensMediaSlot(body);
    });

    media.querySelector("[data-pq-instant]")?.addEventListener("click", () => {
      this.stopQueensTimer();
      const trace = computeBacktrackTrace(board.grid);
      this.qMarks = this.makeEmptyMarks();
      trace.frames[trace.frames.length - 1].placed.forEach((col, row) => { this.qMarks[row][col] = 2; });
      this.qStats = { checks: trace.checks, backtracks: trace.backtracks, timeMs: trace.elapsedMs, status: `Solved in ${trace.elapsedMs.toFixed(2)} ms` };
      this.os.audio.playSfx("win");
      this.updateQueensMediaSlot(body);
    });

    media.querySelector("[data-pq-solve]")?.addEventListener("click", () => {
      if (this.qSolving) {
        this.stopQueensTimer();
        this.qStats.status = "Paused";
        this.updateQueensMediaSlot(body);
        return;
      }
      const trace = computeBacktrackTrace(board.grid);
      this.qMarks = this.makeEmptyMarks();
      this.qSolving = true;
      const stride = trace.frames.length > 80 ? 2 : 1;
      let i = 0;
      const tick = () => {
        if (!this.qSolving) return;
        const f = trace.frames[Math.min(i, trace.frames.length - 1)];
        this.qMarks = this.makeEmptyMarks();
        f.placed.forEach((col, row) => { this.qMarks[row][col] = 2; });
        this.qProbe = f.probe;
        this.qProbeType = f.type;
        this.qStats = {
          checks: f.checks,
          backtracks: f.backtracks,
          timeMs: trace.elapsedMs,
          status: f.type === "solved" ? `Solved in ${trace.elapsedMs.toFixed(2)} ms` : f.type === "backtrack" ? "Backtracking..." : "Searching...",
        };
        if (f.type === "solved" || i >= trace.frames.length - 1) {
          this.qSolving = false;
          this.qProbe = null;
          this.os.audio.playSfx("win");
          this.updateQueensMediaSlot(body);
          return;
        }
        this.updateQueensMediaSlot(body);
        i += stride;
        if (i >= trace.frames.length) i = trace.frames.length - 1;
        this.qTimer = window.setTimeout(tick, 32);
      };
      tick();
    });
  }

  wireWorkListeners(body) {
    body.querySelector("[data-toggle-archive]")?.addEventListener("click", () => {
      this.archiveOpen = !this.archiveOpen;
      this.os.audio.playSfx("click");
      this.syncArchiveSlot(body);
    });

    body.querySelector('#pro-proj-queens-solver .pro-feature-actions [data-toggle-queens]')?.addEventListener("click", () => {
      this.queensLive = !this.queensLive;
      if (!this.queensLive) this.stopQueensTimer();
      this.os.audio.playSfx("click");
      this.updateQueensMediaSlot(body);
    });

    body.querySelectorAll("[data-toggle-queens-from-filter]").forEach((b) => {
      b.addEventListener("click", () => {
        this.projectCat = "All";
        this.queensLive = true;
        this.os.audio.playSfx("click");
        this.renderWork();
        this.container.querySelector("#pro-proj-queens-solver")?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    });

    body.querySelectorAll("[data-open-os-app]").forEach((b) => {
      b.addEventListener("click", () => {
        this.os.setDocMode(false);
        this.os.openApp(b.dataset.openOsApp, b.dataset.openOsArg ? { runCommand: b.dataset.openOsArg } : {});
      });
    });

    body.querySelectorAll("[data-jump-rig]").forEach((a) => {
      a.addEventListener("click", (e) => {
        e.preventDefault();
        this.container.querySelector("#pro-rig")?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });

    const media = body.querySelector("[data-pro-queens-media]");
    if (media && this.queensLive) this.wireQueensSolverOnly(body, media);
  }

  // ---------- SKILLS LEDGER (IN-PLACE UPDATES) ----------
  renderSkills() {
    const clearSlot = this.container.querySelector("[data-pro-skills-clear]");
    const body = this.container.querySelector("[data-pro-skills-body]");
    if (!body) return;

    body.innerHTML = `
      <div class="pro-skill-ledger">
        ${SKILLS.map((track) => `
          <div class="pro-skill-row">
            <div>
              <h3>${esc(track.title)}</h3>
              <p>${esc(track.summary)}</p>
            </div>
            <div class="pro-skill-list">
              ${track.items.map((item) => `
                <button type="button" class="pro-skill-tag" data-pskill="${esc(item)}">
                  ${esc(item)}
                </button>
              `).join("")}
            </div>
          </div>
        `).join("")}
      </div>
      <div data-pro-skills-matches></div>
    `;

    const matchesSlot = body.querySelector("[data-pro-skills-matches]");

    const syncSkills = () => {
      body.querySelectorAll("[data-pskill]").forEach((b) => {
        b.classList.toggle("is-active", b.dataset.pskill === this.selectedSkill);
      });

      if (clearSlot) {
        clearSlot.innerHTML = this.selectedSkill
          ? `<button type="button" class="pro-text-action" data-pro-clear-skill>Clear filter (${esc(this.selectedSkill)})</button>`
          : "";
        clearSlot.querySelector("[data-pro-clear-skill]")?.addEventListener("click", () => {
          this.selectedSkill = null;
          this.os.audio.playSfx("click");
          syncSkills();
        });
      }

      const matched = this.selectedSkill
        ? PROJECTS.filter((p) => p.skills.includes(this.selectedSkill) || p.stack.includes(this.selectedSkill))
        : [];

      matchesSlot.innerHTML = this.selectedSkill ? `
        <div class="pro-skill-matches">
          <span>Used in projects for <strong>${esc(this.selectedSkill)}</strong>:</span>
          ${matched.length ? `
            <div class="pro-match-links">
              ${matched.map((p) => `<a href="#pro-proj-${p.id}" class="pro-text-action" data-jump-proj="${p.id}">${esc(p.title)}</a>`).join("")}
            </div>
          ` : `<span class="pro-muted">Active in current ITB coursework and prototypes</span>`}
        </div>
      ` : "";

      matchesSlot.querySelectorAll("[data-jump-proj]").forEach((a) => {
        a.addEventListener("click", (e) => {
          e.preventDefault();
          const pid = a.dataset.jumpProj;
          const proj = PROJECTS.find((p) => p.id === pid);
          this.projectCat = "All";
          if (proj && !proj.featured) this.archiveOpen = true;
          this.renderWork();
          this.container.querySelector(`#pro-proj-${pid}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
        });
      });
    };

    body.querySelectorAll("[data-pskill]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const val = btn.dataset.pskill;
        this.selectedSkill = this.selectedSkill === val ? null : val;
        this.os.audio.playSfx("click");
        syncSkills();
      });
    });

    syncSkills();
  }

  // ---------- CUSTOM AM5 WORKSTATION (IN-PLACE PART SWITCHING) ----------
  renderRig() {
    const tabsEl = this.container.querySelector("[data-pro-rig-tabs]");
    const body = this.container.querySelector("[data-pro-rig-body]");
    if (!tabsEl || !body) return;

    tabsEl.innerHTML = `
      <button type="button" class="pro-tab ${this.pcTab === "cutaway" ? "is-active" : ""}" data-prig="cutaway">Cutaway diagram</button>
      <button type="button" class="pro-tab ${this.pcTab === "photos" ? "is-active" : ""}" data-prig="photos">Build photos</button>
    `;

    const activePart = PC_BUILD.components.find((c) => c.id === this.activePartId) || PC_BUILD.components[0];

    if (this.pcTab === "cutaway") {
      body.innerHTML = `
        <div class="pro-rig-grid">
          <div class="pro-rig-canvas-wrap">
            <div class="pc-canvas-box">
              <img src="${PC_BUILD.cutawayImage}" alt="Pixel cutaway illustration of Haris's AM5 workstation" class="pc-cutaway-img" />
              ${PC_BUILD.components.map((c) => `
                <button
                  type="button"
                  class="pc-pin ${c.id === activePart.id ? "is-active" : ""}"
                  style="left:${c.pin.x}%;top:${c.pin.y}%;"
                  data-ppart="${c.id}"
                  aria-label="Inspect ${esc(c.part)}: ${esc(c.model)}"
                >
                  <span class="pc-pin-dot"></span>
                  <span class="pc-pin-tag">${esc(c.short)}</span>
                </button>
              `).join("")}
            </div>
          </div>

          <div>
            <div class="pro-rig-active-detail">
              <div class="pro-rig-part-label" data-prig-part>${esc(activePart.part)}</div>
              <h3 class="pro-rig-model" data-prig-model>${esc(activePart.model)}</h3>
              <div class="pro-rig-spec" data-prig-spec>${esc(activePart.spec.replaceAll(" · ", ", "))}</div>
              <p class="pro-rig-note" data-prig-note>${esc(activePart.note)}</p>
            </div>

            <div>
              ${PC_BUILD.components.map((c) => `
                <button type="button" class="pro-ledger-row ${c.id === activePart.id ? "is-selected" : ""}" data-ppart="${c.id}">
                  <span class="pro-ledger-code">${esc(c.short)}</span>
                  <span class="pro-ledger-name">${esc(c.model)}</span>
                  <span class="pro-code-meta">${esc(c.spec.split(" · ")[0])}</span>
                </button>
              `).join("")}
            </div>
          </div>
        </div>

        <div class="pro-periph-strip">
          ${PC_BUILD.peripherals.map((p) => `
            <div class="pro-periph-cell">
              <span class="pro-code-meta">${esc(p.role)}</span>
              <strong>${esc(p.model)}</strong>
              <span class="pro-muted" style="font-size:13px;">${esc(p.note)}</span>
            </div>
          `).join("")}
        </div>
      `;

      const syncPart = () => {
        const part = PC_BUILD.components.find((c) => c.id === this.activePartId) || PC_BUILD.components[0];
        body.querySelectorAll(".pc-pin").forEach((el) => el.classList.toggle("is-active", el.dataset.ppart === part.id));
        body.querySelectorAll(".pro-ledger-row").forEach((el) => el.classList.toggle("is-selected", el.dataset.ppart === part.id));
        const pLbl = body.querySelector("[data-prig-part]");
        const pMod = body.querySelector("[data-prig-model]");
        const pSpc = body.querySelector("[data-prig-spec]");
        const pNot = body.querySelector("[data-prig-note]");
        if (pLbl) pLbl.textContent = part.part;
        if (pMod) pMod.textContent = part.model;
        if (pSpc) pSpc.textContent = part.spec.replaceAll(" · ", ", ");
        if (pNot) pNot.textContent = part.note;
      };

      body.querySelectorAll("[data-ppart]").forEach((b) => {
        b.addEventListener("click", () => {
          this.activePartId = b.dataset.ppart;
          this.os.audio.playSfx("click");
          syncPart();
        });
      });
    } else {
      body.innerHTML = `
        <div class="pro-photos-grid">
          ${PC_BUILD.realPhotos.map((ph) => `
            <figure class="pro-photo-fig">
              <img src="${ph.src}" alt="${esc(ph.caption)}" loading="lazy" />
              <figcaption>${esc(ph.caption.replace(" · ", " — "))}</figcaption>
            </figure>
          `).join("")}
        </div>
      `;
    }

    tabsEl.querySelectorAll("[data-prig]").forEach((b) => {
      b.addEventListener("click", () => {
        if (this.pcTab === b.dataset.prig) return;
        this.pcTab = b.dataset.prig;
        this.os.audio.playSfx("click");
        this.renderRig();
      });
    });
  }

  // ---------- ENGINEERING ACTIVITY (LIVE WORKERS: GITHUB + NOW + AI + D1 GUESTBOOK) ----------
  renderActivity() {
    const body = this.container.querySelector("[data-pro-activity-body]");
    if (!body) return;

    const fallbackAnswer = (q) => {
      const low = q.toLowerCase();
      for (const item of PLAYGROUND.askAnswers) {
        if (item.match.some((kw) => low.includes(kw))) return item.reply;
      }
      return "Haris is a Computer Science student at ITB focusing on systems programming (Minimal x86 OS), algorithms (Queens Solver), full-stack apps (Semantic Digital Library), Godot games, and custom AM5 PC hardware.";
    };

    const summary = this.telemetry?.summary;
    const totalCommits = summary?.totalContributions ?? PLAYGROUND.github.totalCommits;
    const activeDays = summary?.activeDays ?? PLAYGROUND.github.activeDays;
    const longestStreak = summary?.longestStreak ?? PLAYGROUND.github.longestStreak;
    const publicRepos = this.telemetry?.profile?.publicRepos ?? PLAYGROUND.github.publicRepos;
    const days = this.telemetry?.calendar?.days?.length ? this.telemetry.calendar.days : proHeatmap;
    const langs = this.telemetry?.languages?.length
      ? this.telemetry.languages.slice(0, 6).map((l) => ({ name: l.name, color: l.color, pct: l.percentage }))
      : PLAYGROUND.github.languages;

    body.innerHTML = `
      <div class="pro-gh-summary" data-pro-gh-summary>
        <div class="pro-gh-metric"><strong class="pro-num">${totalCommits}</strong><span>Contributions (365 days)</span></div>
        <div class="pro-gh-metric"><strong class="pro-num">${activeDays}</strong><span>Active days</span></div>
        <div class="pro-gh-metric"><strong class="pro-num">${longestStreak} days</strong><span>Longest streak</span></div>
        <div class="pro-gh-metric"><strong class="pro-num">${publicRepos}</strong><span>Public repositories</span></div>
      </div>

      <div class="pro-hm-surface" data-pro-hm-surface>
        <div class="heatmap-grid" aria-label="365-day contribution heatmap">
          ${days.map((c) => `
            <button type="button" class="hm-cell lv-${c.level}" data-phm="${c.date}: ${c.count} commit${c.count === 1 ? "" : "s"}" aria-label="${c.date}: ${c.count} commits"></button>
          `).join("")}
        </div>
        <div class="heatmap-foot pro-code-meta">
          <span data-phm-out>Hover any day to inspect commit count</span>
          <span class="hm-legend">Less <i class="hm-swatch lv-0"></i><i class="hm-swatch lv-1"></i><i class="hm-swatch lv-2"></i><i class="hm-swatch lv-3"></i><i class="hm-swatch lv-4"></i> More</span>
        </div>
      </div>

      <div class="pro-lang-row" data-pro-lang-row>
        <div class="pro-lang-bar-wrap">
          <div class="lang-bar">
            ${langs.map((l) => `<span style="width:${l.pct}%;background:${l.color};"></span>`).join("")}
          </div>
        </div>
        <div class="lang-labels pro-code-meta" style="margin-top:0;">
          ${langs.map((l) => `<span><i class="lang-dot" style="background:${l.color}"></i>${esc(l.name)} ${l.pct}%</span>`).join("")}
        </div>
      </div>

      <div class="pro-module-area">
        <div class="pro-module-head">
          <div class="pro-tabs" role="tablist" aria-label="Engineering log">
            <button type="button" class="pro-tab" data-ppg="now">Now Feed</button>
            <button type="button" class="pro-tab" data-ppg="ask">Ask Haris AI</button>
            <button type="button" class="pro-tab" data-ppg="jd">JD Fit</button>
            <button type="button" class="pro-tab" data-ppg="guestbook">Guestbook</button>
          </div>
        </div>
        <div data-pro-module-body></div>
      </div>
    `;

    const bindHeatmapHover = () => {
      const readout = body.querySelector("[data-phm-out]");
      body.querySelectorAll("[data-phm]").forEach((cell) => {
        const show = () => { if (readout) readout.textContent = cell.dataset.phm; };
        cell.addEventListener("mouseenter", show);
        cell.addEventListener("focus", show);
      });
    };
    bindHeatmapHover();

    if (!this.telemetry) {
      fetchGithubTelemetry()
        .then((data) => {
          this.telemetry = data;
          const sumEl = body.querySelector("[data-pro-gh-summary]");
          const hmEl = body.querySelector("[data-pro-hm-surface]");
          const langEl = body.querySelector("[data-pro-lang-row]");
          if (!sumEl || !hmEl || !langEl) return;
          const s = data.summary;
          const liveDays = data.calendar?.days?.length ? data.calendar.days : proHeatmap;
          const liveLangs = data.languages?.length
            ? data.languages.slice(0, 6).map((l) => ({ name: l.name, color: l.color, pct: l.percentage }))
            : PLAYGROUND.github.languages;
          sumEl.innerHTML = `
            <div class="pro-gh-metric"><strong class="pro-num">${s?.totalContributions ?? PLAYGROUND.github.totalCommits}</strong><span>Contributions (365 days)</span></div>
            <div class="pro-gh-metric"><strong class="pro-num">${s?.activeDays ?? PLAYGROUND.github.activeDays}</strong><span>Active days</span></div>
            <div class="pro-gh-metric"><strong class="pro-num">${s?.longestStreak ?? PLAYGROUND.github.longestStreak} days</strong><span>Longest streak</span></div>
            <div class="pro-gh-metric"><strong class="pro-num">${data.profile?.publicRepos ?? PLAYGROUND.github.publicRepos}</strong><span>Public repositories</span></div>
          `;
          hmEl.querySelector(".heatmap-grid").innerHTML = liveDays.map((c) => `
            <button type="button" class="hm-cell lv-${c.level}" data-phm="${c.date}: ${c.count} commit${c.count === 1 ? "" : "s"}" aria-label="${c.date}: ${c.count} commits"></button>
          `).join("");
          langEl.querySelector(".lang-bar").innerHTML = liveLangs.map((l) => `<span style="width:${l.pct}%;background:${l.color};"></span>`).join("");
          langEl.querySelector(".lang-labels").innerHTML = liveLangs.map((l) => `<span><i class="lang-dot" style="background:${l.color}"></i>${esc(l.name)} ${l.pct}%</span>`).join("");
          bindHeatmapHover();
        })
        .catch(() => {});
    }

    const modBody = body.querySelector("[data-pro-module-body]");

    const renderModule = () => {
      this.nowFeedApi?.destroy?.();
      this.nowFeedApi = null;
      this.turnstileApi?.remove?.();
      this.turnstileApi = null;
      this.turnstileToken = "";

      body.querySelectorAll("[data-ppg]").forEach((b) => {
        b.classList.toggle("is-active", b.dataset.ppg === this.pgTab);
      });

      if (this.pgTab === "now") {
        this.nowFeedApi = mountNowFeedWidget(modBody, {
          variant: "pro",
          audio: this.os.audio,
        });
      } else if (this.pgTab === "ask") {
        modBody.innerHTML = `
          <div class="pro-ask-shell">
            <div class="pro-ask-log" data-pask-log></div>
            <div class="pro-ask-chips">
              ${PLAYGROUND.askPrompts.map((p) => `<button type="button" class="pro-skill-tag" data-pask-q="${esc(p)}">${esc(p)}</button>`).join("")}
            </div>
            <form class="pro-ask-form" data-pask-form>
              <input type="text" name="q" class="pro-input" placeholder="Ask Haris AI about projects, skills, or availability..." required />
              <button type="submit" class="pro-btn pro-btn-primary" data-pask-submit>Ask</button>
            </form>
          </div>
        `;
        const logEl = modBody.querySelector("[data-pask-log]");
        const syncChat = () => {
          if (!logEl) return;
          logEl.innerHTML = this.chatLog.map((m) => `
            <div class="pro-ask-bubble is-${m.role}">
              <strong>${m.role === "bot" ? "Haris AI" : "You"}</strong>
              <div class="pro-ask-text">${formatRichText(m.text)}</div>
              ${m.sources?.length ? `
                <div class="ask-sources">
                  <span class="pro-code-meta">Sources</span>
                  ${m.sources.map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" class="ask-source-link">${esc(s.title)}</a>`).join("")}
                </div>
              ` : ""}
            </div>
          `).join("");
          logEl.scrollTop = logEl.scrollHeight;
        };
        syncChat();

        const form = modBody.querySelector("[data-pask-form]");
        const qInput = form?.querySelector('[name="q"]');
        const submitBtn = modBody.querySelector("[data-pask-submit]");
        const submit = async (q) => {
          const clean = q.trim();
          if (!clean || this.aiPending) return;
          this.aiPending = true;
          if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = "…";
          }
          this.chatLog.push({ role: "user", text: clean });
          this.chatLog.push({ role: "bot", text: "Thinking via Cloudflare Workers AI…" });
          this.os.audio.playSfx("click");
          syncChat();
          try {
            const data = await askHarisLive(clean, this.aiHistory);
            this.chatLog[this.chatLog.length - 1] = { role: "bot", text: data.answer, sources: data.sources || [] };
            this.aiHistory.push({ role: "user", content: clean }, { role: "assistant", content: data.answer });
          } catch {
            this.chatLog[this.chatLog.length - 1] = { role: "bot", text: fallbackAnswer(clean) };
          } finally {
            this.aiPending = false;
            if (submitBtn) {
              submitBtn.disabled = false;
              submitBtn.textContent = "Ask";
            }
            if (this.pgTab === "ask") syncChat();
          }
        };
        modBody.querySelectorAll("[data-pask-q]").forEach((b) => b.addEventListener("click", () => submit(b.dataset.paskQ)));
        form?.addEventListener("submit", (e) => {
          e.preventDefault();
          submit(qInput?.value || "");
          if (qInput) qInput.value = "";
        });
      } else if (this.pgTab === "jd") {
        modBody.innerHTML = `
          <div class="pro-ask-shell jd-wrap">
            <p class="pro-code-meta jd-intro">Paste a job description — Haris AI maps it to real projects, skills, and honest gaps.</p>
            <form class="pro-jd-form" data-pjd-form>
              <textarea name="jd" class="pro-textarea jd-textarea" maxlength="6000" required placeholder="Paste the job description here (min 40 characters)…"></textarea>
              <button type="submit" class="pro-btn pro-btn-primary" data-pjd-submit>Analyze fit</button>
            </form>
            <div class="jd-result" data-pjd-result></div>
          </div>
        `;
        const renderJd = () => {
          const out = modBody.querySelector("[data-pjd-result]");
          if (!out) return;
          if (this.jdPending) {
            out.innerHTML = `
              <div class="pro-ask-bubble jd-report">
                <strong>Haris AI · JD Fit</strong>
                Analyzing the job description against 22 projects…
              </div>
            `;
            return;
          }
          if (!this.jdResult) {
            out.innerHTML = `<p class="pro-code-meta jd-empty">Ready when you are. Nothing is stored — the job description is only used for this analysis.</p>`;
            return;
          }
          if (this.jdResult.error) {
            out.innerHTML = `
              <div class="pro-ask-bubble jd-error">
                <strong>Haris AI · JD Fit</strong>
                ${esc(this.jdResult.error)}
              </div>
            `;
            return;
          }
          const skills = Array.isArray(this.jdResult.matchedSkills) ? this.jdResult.matchedSkills : [];
          const sources = Array.isArray(this.jdResult.sources) ? this.jdResult.sources : [];
          out.innerHTML = `
            <div class="pro-ask-bubble jd-report">
              <strong>Haris AI · JD Fit</strong>
              <div class="jd-report-body">${formatRichText(this.jdResult.report || "")}</div>
              ${skills.length ? `
                <div class="jd-skill-row">
                  <span class="pro-code-meta">Matched keywords</span>
                  <div class="jd-skill-list">${skills.map((s) => `<span class="jd-skill-tag">${esc(s)}</span>`).join("")}</div>
                </div>
              ` : ""}
              ${sources.length ? `
                <div class="ask-sources">
                  <span class="pro-code-meta">Evidence</span>
                  ${sources.map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" class="ask-source-link">${esc(s.title)}</a>`).join("")}
                </div>
              ` : ""}
            </div>
          `;
        };
        renderJd();
        const form = modBody.querySelector("[data-pjd-form]");
        const jdInput = form?.querySelector('[name="jd"]');
        const submitBtn = modBody.querySelector("[data-pjd-submit]");
        form?.addEventListener("submit", async (e) => {
          e.preventDefault();
          const text = String(jdInput?.value || "").trim();
          if (text.length < 40 || this.jdPending) return;
          this.jdPending = true;
          this.jdResult = null;
          if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = "…";
          }
          this.os.audio.playSfx("click");
          renderJd();
          try {
            this.jdResult = await analyzeJobFitLive(text);
          } catch (err) {
            this.jdResult = { error: err instanceof Error ? err.message : "Job-fit analysis failed." };
          } finally {
            this.jdPending = false;
            if (submitBtn) {
              submitBtn.disabled = false;
              submitBtn.textContent = "Analyze fit";
            }
            if (this.pgTab === "jd") renderJd();
          }
        });
      } else {
        modBody.innerHTML = `
          <div>
            <form class="pro-gb-form" data-pgb-form>
              <input type="text" name="name" class="pro-input" placeholder="Your name *" maxlength="60" required />
              <input type="text" name="message" class="pro-input" placeholder="Leave a note in Cloudflare D1..." maxlength="280" required />
              <button type="submit" class="pro-btn pro-btn-primary" data-pgb-submit>Post note</button>
            </form>
            <div class="gb-foot-row" style="margin-bottom:12px;">
              <div data-pgb-turnstile></div>
              <span class="pro-code-meta" data-pgb-status></span>
            </div>
            <div class="pro-gb-list" data-pgb-list></div>
          </div>
        `;
        const listEl = modBody.querySelector("[data-pgb-list]");
        const syncGb = () => {
          if (!listEl) return;
          if (!this.gbLoaded) {
            listEl.innerHTML = `<div class="pro-code-meta">Loading D1 guestbook…</div>`;
            return;
          }
          listEl.innerHTML = this.guestbookEntries.slice(0, 12).map((e) => `
            <div class="pro-gb-row">
              <div>
                <strong>${esc(e.name || e.author)}</strong>
                ${e.handle ? `<span class="pro-muted" style="font-size:13px;"> · ${esc(e.handle)}</span>` : ""}
                <p>${esc(e.message || e.msg)}</p>
              </div>
              <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
                <span class="pro-code-meta">${esc(e.created_at ? formatRelativeAge(e.created_at) : (e.date || ""))}</span>
                ${e.id ? `<button type="button" class="gb-upvote-btn${e.voted ? " is-voted" : ""}" data-pgb-upvote="${esc(e.id)}" aria-pressed="${Boolean(e.voted)}">▲ ${e.upvotes ?? 0}</button>` : ""}
              </div>
            </div>
          `).join("");

          listEl.querySelectorAll("[data-pgb-upvote]").forEach((btn) => {
            btn.addEventListener("click", async () => {
              const id = btn.dataset.pgbUpvote;
              const entry = this.guestbookEntries.find((item) => item.id === id);
              if (!entry || btn.disabled) return;
              btn.disabled = true;
              try {
                const res = await toggleGuestbookUpvoteLive(id);
                entry.voted = Boolean(res.voted);
                entry.upvotes = res.upvotes ?? entry.upvotes;
                this.os.audio.playSfx("click");
                syncGb();
              } catch {
                btn.disabled = false;
              }
            });
          });
        };
        syncGb();

        fetchGuestbookLive({ sort: "latest", limit: 24 })
          .then((res) => {
            this.guestbookEntries = res.entries;
            this.gbLoaded = true;
            if (this.pgTab === "guestbook") syncGb();
          })
          .catch(() => {
            if (!this.gbLoaded) {
              this.guestbookEntries = PLAYGROUND.guestbook.map((e) => ({
                name: e.author,
                handle: e.role,
                message: e.msg,
                date: e.date,
              }));
              this.gbLoaded = true;
            }
            if (this.pgTab === "guestbook") syncGb();
          });

        const tsEl = modBody.querySelector("[data-pgb-turnstile]");
        mountTurnstile(tsEl, {
          theme: this.theme === "dark" ? "dark" : "light",
          onToken: (tok) => { this.turnstileToken = tok; },
        }).then((api) => { this.turnstileApi = api; });

        const form = modBody.querySelector("[data-pgb-form]");
        const statusEl = modBody.querySelector("[data-pgb-status]");
        const submitBtn = modBody.querySelector("[data-pgb-submit]");
        form?.addEventListener("submit", async (e) => {
          e.preventDefault();
          const fd = new FormData(form);
          const name = String(fd.get("name") || "").trim();
          const message = String(fd.get("message") || "").trim();
          if (!name || !message) return;
          if (!this.turnstileToken) {
            if (statusEl) statusEl.textContent = "Complete Turnstile check first.";
            return;
          }
          if (submitBtn) submitBtn.disabled = true;
          if (statusEl) statusEl.textContent = "Saving to D1…";
          try {
            const res = await postGuestbookLive({ name, message, turnstileToken: this.turnstileToken });
            if (res.entry) this.guestbookEntries.unshift({ ...res.entry, upvotes: 0, voted: false });
            this.os.audio.playSfx("open");
            form.reset();
            if (statusEl) statusEl.textContent = "Saved to Cloudflare D1.";
            syncGb();
          } catch (err) {
            if (statusEl) statusEl.textContent = err instanceof Error ? err.message : "Submission failed.";
          } finally {
            if (submitBtn) submitBtn.disabled = false;
            this.turnstileApi?.reset();
          }
        });
      }
    };

    body.querySelectorAll("[data-ppg]").forEach((b) => {
      b.addEventListener("click", () => {
        if (this.pgTab === b.dataset.ppg) return;
        this.pgTab = b.dataset.ppg;
        this.os.audio.playSfx("click");
        renderModule();
      });
    });

    renderModule();
  }

  // ---------- SCHEDULE APPOINTMENT (LIVE GOOGLE CALENDAR WIDGET) ----------
  renderSchedule() {
    const body = this.container.querySelector("[data-pro-schedule-body]");
    if (!body) return;
    this.schedulerApi?.destroy?.();
    this.schedulerApi = mountSchedulerWidget(body, {
      variant: "pro",
      audio: this.os.audio,
      getTheme: () => this.theme,
    });
  }

  // ---------- CONTACT (SEPARATE DIRECT MESSAGE -> DISCORD WORKER) ----------
  renderContact() {
    const body = this.container.querySelector("[data-pro-contact-body]");
    if (!body) return;
    let sending = false;

    body.innerHTML = `
      <div class="pro-contact-grid">
        <div class="pro-contact-aside">
          <p class="pro-contact-blurb">
            Have an internship opportunity, engineering project, or question? Drop a direct message here — it routes straight to my Discord via Cloudflare Workers.
          </p>
          <dl class="pro-contact-meta">
            <div>
              <dt>Email</dt>
              <dd><a href="mailto:${esc(PROFILE.email)}" class="pro-code-meta pro-link">${esc(PROFILE.email)}</a></dd>
            </div>
            <div>
              <dt>Location</dt>
              <dd>Bandung, Indonesia (WIB / GMT+7)</dd>
            </div>
            <div>
              <dt>Response</dt>
              <dd>Usually within 24 hours</dd>
            </div>
          </dl>
          <div class="pro-contact-socials">
            ${PROFILE.socials.map((s) => `<a href="${s.url}" target="_blank" rel="noopener noreferrer" class="pro-link">${esc(s.label)} ${SVG_EXT}</a>`).join("")}
          </div>
        </div>

        <div>
          <form class="pro-mail-form" data-pro-mail-form>
            <div class="pro-field-row-2">
              <div class="pro-field">
                <label for="pm-name">Name <span aria-hidden="true">*</span></label>
                <input id="pm-name" name="name" type="text" class="pro-input" placeholder="Your name" required maxlength="80" autocomplete="name" />
              </div>
              <div class="pro-field">
                <label for="pm-email">Email <span aria-hidden="true">*</span></label>
                <input id="pm-email" name="email" type="email" class="pro-input" placeholder="you@company.com" required maxlength="120" autocomplete="email" />
              </div>
            </div>
            <div class="pro-field">
              <label for="pm-msg">Message <span aria-hidden="true">*</span></label>
              <textarea id="pm-msg" name="message" class="pro-textarea" rows="5" placeholder="Write your message..." required maxlength="2000"></textarea>
            </div>
            <div class="pro-mail-foot">
              <span class="pro-muted" data-pro-mail-status aria-live="polite" style="font-size:13px;">Direct message via Discord worker</span>
              <button type="submit" class="pro-btn pro-btn-primary" data-pro-mail-submit>Send message</button>
            </div>
          </form>
        </div>
      </div>
    `;

    const form = body.querySelector("[data-pro-mail-form]");
    const statusEl = body.querySelector("[data-pro-mail-status]");
    const submitBtn = body.querySelector("[data-pro-mail-submit]");

    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (sending) return;
      const fd = new FormData(form);
      const name = String(fd.get("name") || "").trim();
      const email = String(fd.get("email") || "").trim();
      const message = String(fd.get("message") || "").trim();
      if (!name || !email || !message) {
        statusEl.textContent = "Please fill in your name, email, and message.";
        statusEl.className = "pro-err";
        return;
      }

      sending = true;
      submitBtn.disabled = true;
      submitBtn.textContent = "Sending…";
      statusEl.textContent = "Sending message…";
      statusEl.className = "pro-muted";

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
        statusEl.textContent = "Message sent! Haris will reply soon.";
        statusEl.className = "pro-ok";
        this.os.audio.playSfx("win");
        form.reset();
      } catch (err) {
        statusEl.textContent = err?.message || `Failed to send — email ${PROFILE.email} directly.`;
        statusEl.className = "pro-err";
      } finally {
        sending = false;
        submitBtn.disabled = false;
        submitBtn.textContent = "Send message";
      }
    });
  }
}
