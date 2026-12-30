// Haris OS — Right-Docked Pixel Control Strip & Live Widgets Drawer
// Grounded in Classic Mac Control Strip, Teenage Engineering hardware restraint,
// and Linear/Raycast typographic density:
// - 0% desktop clutter, 0% decorative dot spam, 0% dashed divider soup
// - Unified 3-column hardware toggle strip (Animations · Music · SFX)
// - 3 live Cloudflare Worker feeds:
//   1) Now (Discord presence + #1 Heavy Rotation YT Music + #1 Most-Played Steam)
//   2) Next Slot (Google Calendar FreeBusy + visitor TZ conversion only when non-WIB + Book CTA)
//   3) GitHub (Live GraphQL contribution summary + compact 2-line commit ledger)

import { NOW_FEED_ENDPOINT } from "./nowfeed.js";
import { WORKER_BASE, getJakartaNow } from "./scheduler.js";
import { formatRichText } from "./playground_api.js";

const GITHUB_TELEMETRY_ENDPOINT =
  "https://playground-worker.mhps-null.workers.dev/api/github/telemetry";
const ASK_HARIS_ENDPOINT =
  "https://playground-worker.mhps-null.workers.dev/api/ai/ask";
const BANDUNG_WEATHER_ENDPOINT =
  "https://api.open-meteo.com/v1/forecast?latitude=-6.8915&longitude=107.6107&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,is_day,wind_speed_10m&timezone=Asia%2FJakarta";

const QUICK_ASK_PROMPTS = [
  { label: "Tech stack?", q: "What programming languages and tech stack does Haris use?" },
  { label: "Top projects?", q: "What are Haris's top 3 engineering projects?" },
  { label: "PC specs?", q: "What are the specs of Haris's custom PC workstation?" },
];

const DAY_START = 7 * 60; // 07:00 WIB
const DAY_END = 21 * 60;  // 21:00 WIB

const DISCORD_STATUS_MAP = {
  online: { label: "Online", cls: "is-online" },
  idle: { label: "Idle", cls: "is-idle" },
  dnd: { label: "Busy", cls: "is-dnd" },
  offline: { label: "Offline", cls: "is-offline" },
};

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const SVG_EXT = `<svg class="wdg-ext-ico" width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 2h6v6M10 2L3 9"/></svg>`;
const SVG_NOTE = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M9 18V6l11-2v12"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>`;

// Crisp 1:1 native pixel weather sprites (zero blurry scaling)
const WX_ICONS = {
  sun: `<svg width="15" height="15" viewBox="0 0 15 15" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M7 1h1v2H7V1Zm0 11h1v2H7v-2ZM1 7h2v1H1V7Zm11 0h2v1h-2V7ZM2 2h1v1H2V2Zm1 1h1v1H3V3Zm9-1h1v1h-1V2Zm-1 1h1v1h-1V3ZM3 11h1v1H3v-1Zm-1 1h1v1H2v-1Zm9-1h1v1h-1v-1Zm1 1h1v1h-1v-1ZM5 4h5v1h1v5h-1v1H5v-1H4V5h1V4Z"/></svg>`,
  moon: `<svg width="16" height="16" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M6 1h2v1H6V1ZM4 2h3v1H4V2ZM3 3h3v1H3V3ZM2 4h3v2H2V4ZM1 6h3v3H1V6Zm0 3h4v1H1V9Zm1 1h4v1H2v-1Zm0 1h5v1H2v-1Zm1 1h10v1H3v-1Zm1 1h8v1H4v-1Zm2 1h4v1H6v-1Zm7-4h1v1h-1v-1Zm-2 1h3v1h-3v-1ZM11 2h1v1h-1V2Zm-1 1h3v1h-3V3Zm1 1h1v1h-1V4Z"/></svg>`,
  cloud: `<svg width="16" height="16" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M6 4h4v1H6V4ZM5 5h6v1H5V5ZM3 6h9v1H3V6ZM2 7h11v1H2V7ZM1 8h13v1H1V8Zm0 1h14v2H1V9Zm1 2h12v1H2v-1Z"/></svg>`,
  rain: `<svg width="16" height="16" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M6 2h4v1H6V2ZM5 3h6v1H5V3ZM3 4h9v1H3V4ZM2 5h11v1H2V5ZM1 6h13v1H1V6Zm0 1h14v1H1V7Zm1 1h12v1H2V8ZM4 10h1v1H4v-1Zm4 0h1v1H8v-1Zm4 0h1v1h-1v-1ZM3 11h1v2H3v-2Zm4 0h1v2H7v-2Zm4 0h1v2h-1v-2Z"/></svg>`,
};

function describeWmoCode(code, isDay, precipMm = 0) {
  const c = Number(code);
  const p = Number(precipMm) || 0;
  if (c >= 95) return { label: "Thunderstorm", condition: "storm", icon: "rain" };
  if (c === 65 || c === 82 || p >= 2.5) return { label: "Heavy rain", condition: "storm", icon: "rain" };
  if ((c >= 61 && c <= 67) || (c >= 80 && c <= 81) || c === 55) return { label: "Rain", condition: "rain", icon: "rain" };
  if (c === 53) return { label: "Rain", condition: "rain", icon: "rain" };
  if (c === 51 || c === 56 || c === 57 || p > 0) return { label: "Light rain", condition: "rain", icon: "rain" };
  if (c === 0) return { label: "Clear", condition: "clear", icon: isDay ? "sun" : "moon" };
  if (c === 1) return { label: "Mostly clear", condition: "clear", icon: isDay ? "sun" : "moon" };
  if (c === 2) return { label: "Partly cloudy", condition: "cloudy", icon: "cloud" };
  if (c === 3) return { label: "Overcast", condition: "cloudy", icon: "cloud" };
  if (c === 45 || c === 48) return { label: "Foggy", condition: "cloudy", icon: "cloud" };
  return { label: "Cloudy", condition: "cloudy", icon: "cloud" };
}

function getBandungLiveSkyMode() {
  const { totalMin } = getJakartaNow();
  if (totalMin >= 5 * 60 + 30 && totalMin < 17 * 60) return "day";
  if (totalMin >= 17 * 60 && totalMin < 19 * 60) return "dusk";
  return "night";
}

function esc(str = "") {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

function toMin(t) {
  const [h, m] = String(t).split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

function fromMin(total) {
  return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
}

function parseDateStr(str) {
  const [y, m, d] = str.split("-").map(Number);
  return { y, m: m - 1, d };
}

function addDays(dateStr, delta) {
  const { y, m, d } = parseDateStr(dateStr);
  const dt = new Date(Date.UTC(y, m, d + delta));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

function formatShortDate(dateStr) {
  const { y, m, d } = parseDateStr(dateStr);
  const dow = DAYS_SHORT[new Date(Date.UTC(y, m, d)).getUTCDay()];
  return `${dow}, ${MONTHS_SHORT[m]} ${d}`;
}

function formatRelativeTime(isoDate) {
  if (!isoDate) return "";
  const diffMs = Date.now() - new Date(isoDate).getTime();
  if (!Number.isFinite(diffMs)) return "";
  const sec = Math.max(0, Math.floor(diffMs / 1000));
  if (sec < 60) return "now";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h`;
  const days = Math.floor(hr / 24);
  if (days < 30) return `${days}d`;
  const mo = Math.floor(days / 30);
  return mo < 12 ? `${mo}mo` : `${Math.floor(mo / 12)}y`;
}

function formatElapsedSince(startedAtMs) {
  if (!startedAtMs) return null;
  const diffSec = Math.max(0, Math.floor((Date.now() - startedAtMs) / 1000));
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m`;
  return "now";
}

function getVisitorTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Jakarta";
  } catch {
    return "Asia/Jakarta";
  }
}

function formatConvertedSlot(dateStr, startTime, endTime, visitorTz) {
  if (!visitorTz || visitorTz === "Asia/Jakarta") {
    return null; // Never emit redundant "Same timezone" filler when visitor is already in WIB
  }
  try {
    const startUtc = new Date(`${dateStr}T${startTime}:00+07:00`);
    const endUtc = new Date(`${dateStr}T${endTime}:00+07:00`);
    const tf = new Intl.DateTimeFormat("en-GB", {
      timeZone: visitorTz,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const tzShort =
      new Intl.DateTimeFormat("en-US", {
        timeZone: visitorTz,
        timeZoneName: "short",
      })
        .formatToParts(startUtc)
        .find((p) => p.type === "timeZoneName")?.value || visitorTz;
    const dayFmt = new Intl.DateTimeFormat("en-CA", {
      timeZone: visitorTz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const visDay = dayFmt.format(startUtc);
    const dayTag = visDay !== dateStr ? ` (${formatShortDate(visDay)})` : "";
    return `${tf.format(startUtc)}–${tf.format(endUtc)} ${tzShort}${dayTag}`;
  } catch {
    return null;
  }
}

function findNextOpenSlotOnDate(dateStr, busySlots, nowWib) {
  const isToday = dateStr === nowWib.dateStr;
  const sorted = [...(busySlots || [])]
    .map((b) => ({ s: toMin(b.start), e: toMin(b.end) }))
    .filter((b) => b.e > b.s)
    .sort((a, b) => a.s - b.s);

  let liveNowStatus = null;
  if (isToday) {
    if (nowWib.totalMin < DAY_START) {
      liveNowStatus = { kind: "closed", text: "Opens 07:00" };
    } else if (nowWib.totalMin >= DAY_END) {
      liveNowStatus = { kind: "closed", text: "After hours" };
    } else {
      const currentBusy = sorted.find((b) => nowWib.totalMin >= b.s && nowWib.totalMin < b.e);
      if (currentBusy) {
        liveNowStatus = { kind: "busy", text: `Busy until ${fromMin(currentBusy.e)}` };
      } else {
        const nextBusy = sorted.find((b) => b.s > nowWib.totalMin);
        const until = nextBusy ? fromMin(nextBusy.s) : "21:00";
        liveNowStatus = { kind: "open", text: `Open until ${until}` };
      }
    }
  }

  let minStart = DAY_START;
  if (isToday) {
    const raw = Math.max(DAY_START, nowWib.totalMin + 15);
    minStart = Math.ceil(raw / 15) * 15;
  }

  for (const dur of [60, 30]) {
    for (let s = minStart; s + dur <= DAY_END; s += 15) {
      const e = s + dur;
      const overlaps = sorted.some((b) => s < b.e && e > b.s);
      if (!overlaps) {
        return {
          liveNowStatus,
          slot: { date: dateStr, startTime: fromMin(s), endTime: fromMin(e), durMin: dur },
        };
      }
    }
  }

  return { liveNowStatus, slot: null };
}

export class PixelWidgetsDrawer {
  constructor({ drawerEl, triggerBtnEl, os }) {
    this.drawerEl = drawerEl;
    this.triggerBtnEl = triggerBtnEl;
    this.os = os;
    this.isOpen = false;
    this.loading = false;
    this.lastFetchedAt = 0;

    this.nowData = null;
    this.availData = null;
    this.githubData = null;
    this.weatherData = null;
    this.askHistory = [];
    this.askPending = false;
    this.askState = null; // { q, answer, durationMs, error }

    this.buildShell();
    this.wireEvents();
    this.fetchAll();
  }

  buildShell() {
    this.drawerEl.innerHTML = `
      <!-- Unified 3-Column Pixel Control Strip (flush under top menu bar — zero fake window titlebar) -->
      <div class="wdg-ctrl-strip" role="group" aria-label="OS quick controls">
        <button type="button" class="wdg-ctrl-cell" role="switch" aria-checked="true" data-wdg-motion-switch aria-label="Toggle sky and UI animations" title="Toggle living sky and UI motion (0% canvas CPU when off)">
          <span class="wdg-ctrl-name">Animations</span>
          <span class="wdg-ctrl-foot">
            <span class="px-switch-track"><i class="px-switch-thumb" aria-hidden="true"></i></span>
            <span class="wdg-ctrl-val" data-wdg-motion-lbl>On</span>
          </span>
        </button>

        <button type="button" class="wdg-ctrl-cell" role="switch" aria-checked="false" data-wdg-music-toggle aria-label="Toggle background lo-fi music" title="Toggle Web Audio lo-fi background track">
          <span class="wdg-ctrl-name">Music</span>
          <span class="wdg-ctrl-foot">
            <span class="px-switch-track"><i class="px-switch-thumb" aria-hidden="true"></i></span>
            <span class="wdg-ctrl-val" data-wdg-music-state>Off</span>
          </span>
        </button>

        <button type="button" class="wdg-ctrl-cell" role="switch" aria-checked="true" data-wdg-sfx-toggle aria-label="Toggle UI sound effects" title="Toggle pixel UI click sounds">
          <span class="wdg-ctrl-name">UI SFX</span>
          <span class="wdg-ctrl-foot">
            <span class="px-switch-track"><i class="px-switch-thumb" aria-hidden="true"></i></span>
            <span class="wdg-ctrl-val" data-wdg-sfx-state>On</span>
          </span>
        </button>
      </div>

      <div class="wdg-body" data-wdg-body>
        <!-- Section 1: Now (Discord + #1 YT Music + #1 Highest-Hour Steam) -->
        <section class="wdg-section" aria-label="Now activity">
          <div class="wdg-sec-head">
            <h3>Now</h3>
            <button type="button" class="wdg-sec-link" data-wdg-open-now>Full feed →</button>
          </div>
          <div data-wdg-now-slot>
            <div class="wdg-skel"></div>
          </div>
        </section>

        <!-- Section 2: Next Slot (Google Calendar FreeBusy + Auto TZ) -->
        <section class="wdg-section" aria-label="Next available slot">
          <div class="wdg-sec-head">
            <h3>Next Slot</h3>
            <span class="wdg-avail-badge" data-wdg-avail-status></span>
          </div>
          <div data-wdg-avail-slot>
            <div class="wdg-skel"></div>
          </div>
        </section>

        <!-- Section 3: GitHub Pulse -->
        <section class="wdg-section" aria-label="GitHub activity">
          <div class="wdg-sec-head">
            <h3>GitHub</h3>
            <button type="button" class="wdg-sec-link" data-wdg-open-gh>Heatmap →</button>
          </div>
          <div data-wdg-gh-slot>
            <div class="wdg-skel"></div>
          </div>
        </section>

        <!-- Section 4: Live Bandung Weather + Sync Sky -->
        <section class="wdg-section" aria-label="Bandung live weather">
          <div class="wdg-sec-head">
            <h3>Bandung Weather</h3>
            <span class="wdg-meta" data-wdg-wx-meta></span>
          </div>
          <div data-wdg-wx-slot>
            <div class="wdg-skel"></div>
          </div>
        </section>

        <!-- Section 5: Quick Ask Haris AI (Live Cloudflare Workers AI) -->
        <section class="wdg-section" aria-label="Ask Haris AI assistant">
          <div class="wdg-sec-head">
            <h3>Ask Haris AI</h3>
            <button type="button" class="wdg-sec-link" data-wdg-open-ask>Full chat →</button>
          </div>
          <form class="wdg-ask-form" data-wdg-ask-form>
            <input
              type="text"
              class="wdg-ask-input"
              data-wdg-ask-input
              placeholder="Ask AI about Haris's projects or stack…"
              maxlength="300"
              autocomplete="off"
              aria-label="Ask Haris AI assistant a question"
            />
            <button type="submit" class="wdg-ask-submit" data-wdg-ask-submit>Ask</button>
          </form>
          <div data-wdg-ask-out></div>
        </section>
      </div>

      <footer class="wdg-footer">
        <span data-wdg-updated>Syncing…</span>
        <div class="wdg-footer-actions">
          <button type="button" class="wdg-footer-btn" data-wdg-sync>Refresh</button>
          <button type="button" class="wdg-footer-btn" data-wdg-close aria-label="Close Widgets panel">Close</button>
        </div>
      </footer>
    `;

    this.syncBtnEl = this.drawerEl.querySelector("[data-wdg-sync]");
    this.closeBtnEl = this.drawerEl.querySelector("[data-wdg-close]");
    this.bodyEl = this.drawerEl.querySelector("[data-wdg-body]");
    this.nowSlotEl = this.drawerEl.querySelector("[data-wdg-now-slot]");
    this.availSlotEl = this.drawerEl.querySelector("[data-wdg-avail-slot]");
    this.availStatusEl = this.drawerEl.querySelector("[data-wdg-avail-status]");
    this.ghSlotEl = this.drawerEl.querySelector("[data-wdg-gh-slot]");
    this.wxSlotEl = this.drawerEl.querySelector("[data-wdg-wx-slot]");
    this.wxMetaEl = this.drawerEl.querySelector("[data-wdg-wx-meta]");
    this.askFormEl = this.drawerEl.querySelector("[data-wdg-ask-form]");
    this.askInputEl = this.drawerEl.querySelector("[data-wdg-ask-input]");
    this.askSubmitEl = this.drawerEl.querySelector("[data-wdg-ask-submit]");
    this.askOutEl = this.drawerEl.querySelector("[data-wdg-ask-out]");
    this.updatedEl = this.drawerEl.querySelector("[data-wdg-updated]");
    this.motionSwitchEl = this.drawerEl.querySelector("[data-wdg-motion-switch]");
    this.motionLblEl = this.drawerEl.querySelector("[data-wdg-motion-lbl]");
    this.musicToggleEl = this.drawerEl.querySelector("[data-wdg-music-toggle]");
    this.musicStateEl = this.drawerEl.querySelector("[data-wdg-music-state]");
    this.sfxToggleEl = this.drawerEl.querySelector("[data-wdg-sfx-toggle]");
    this.sfxStateEl = this.drawerEl.querySelector("[data-wdg-sfx-state]");
    this.syncQuickControls();
    this.renderAskOutput();
  }

  syncQuickControls() {
    const paused = Boolean(this.os.reducedMotion);
    if (this.motionSwitchEl) {
      this.motionSwitchEl.setAttribute("aria-checked", String(!paused));
      this.motionSwitchEl.classList.toggle("is-on", !paused);
    }
    if (this.motionLblEl) this.motionLblEl.textContent = paused ? "Static" : "On";

    const audioSt = this.os.audio?.getState?.();
    if (audioSt && this.musicToggleEl && this.sfxToggleEl) {
      this.musicToggleEl.classList.toggle("is-on", audioSt.playing);
      this.musicToggleEl.setAttribute("aria-checked", String(audioSt.playing));
      if (this.musicStateEl) this.musicStateEl.textContent = audioSt.playing ? "On" : "Off";

      this.sfxToggleEl.classList.toggle("is-on", audioSt.sfxEnabled);
      this.sfxToggleEl.setAttribute("aria-checked", String(audioSt.sfxEnabled));
      if (this.sfxStateEl) this.sfxStateEl.textContent = audioSt.sfxEnabled ? "On" : "Off";
    }
  }

  wireEvents() {
    this.triggerBtnEl?.addEventListener("click", (e) => {
      e.stopPropagation();
      this.toggle();
    });

    this.closeBtnEl?.addEventListener("click", () => this.close({ returnFocus: true }));

    this.syncBtnEl?.addEventListener("click", () => {
      this.os.audio.playSfx("click");
      this.fetchAll({ force: true });
    });

    this.motionSwitchEl?.addEventListener("click", () => {
      this.os.toggleReducedMotion();
    });

    this.musicToggleEl?.addEventListener("click", () => {
      this.os.audio.toggleMusic();
    });

    this.sfxToggleEl?.addEventListener("click", () => {
      this.os.audio.toggleSfx();
    });

    this.drawerEl.querySelector("[data-wdg-open-now]")?.addEventListener("click", () => {
      this.close();
      this.os.openApp("playground", { tab: "now" });
    });

    this.drawerEl.querySelector("[data-wdg-open-gh]")?.addEventListener("click", () => {
      this.close();
      this.os.openApp("playground", { tab: "github" });
    });

    this.drawerEl.querySelector("[data-wdg-open-ask]")?.addEventListener("click", () => {
      this.close();
      this.os.openApp("playground", { tab: "ask" });
    });

    this.askFormEl?.addEventListener("submit", (e) => {
      e.preventDefault();
      const q = this.askInputEl?.value?.trim() || "";
      if (!q || this.askPending) return;
      this.submitQuickAsk(q);
    });

    document.addEventListener("pointerdown", (e) => {
      if (!this.isOpen) return;
      if (e.target.closest("#os-widget-drawer") || e.target.closest("[data-menu-widgets]")) return;
      this.close();
    });

    document.addEventListener("keydown", (e) => {
      if (this.os.docMode) return;
      if (e.key === "Escape" && this.isOpen) {
        e.preventDefault();
        this.close({ returnFocus: true });
      }
    });
  }

  open() {
    if (this.os.docMode) this.os.setDocMode(false);
    this.isOpen = true;
    this.drawerEl.hidden = false;
    requestAnimationFrame(() => {
      this.drawerEl.classList.add("is-open");
    });
    this.syncTrigger();
    this.os.audio.playSfx("click");

    if (Date.now() - this.lastFetchedAt > 45000) {
      this.fetchAll();
    }
  }

  close({ returnFocus = false } = {}) {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.drawerEl.classList.remove("is-open");
    this.syncTrigger();
    window.setTimeout(() => {
      if (!this.isOpen) this.drawerEl.hidden = true;
    }, 220);
    if (returnFocus) this.triggerBtnEl?.focus();
  }

  toggle() {
    if (this.isOpen) this.close({ returnFocus: false });
    else this.open();
  }

  syncTrigger() {
    if (!this.triggerBtnEl) return;
    this.triggerBtnEl.classList.toggle("is-open", this.isOpen);
    this.triggerBtnEl.setAttribute("aria-expanded", String(this.isOpen));
    this.triggerBtnEl.title = this.isOpen ? "Close Widgets panel (Esc)" : "Widgets & quick controls";
  }

  async fetchAll({ force = false } = {}) {
    if (this.loading) return;
    this.loading = true;
    if (this.syncBtnEl) {
      this.syncBtnEl.disabled = true;
      this.syncBtnEl.textContent = "Syncing…";
    }

    const nowPromise = fetch(NOW_FEED_ENDPOINT, { headers: { Accept: "application/json" } })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);

    const ghPromise = fetch(GITHUB_TELEMETRY_ENDPOINT, { headers: { Accept: "application/json" } })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);

    const availPromise = this.fetchNextAvailability();

    const wxPromise = fetch(BANDUNG_WEATHER_ENDPOINT, { headers: { Accept: "application/json" } })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);

    const [nowJson, ghJson, availRes, wxJson] = await Promise.all([
      nowPromise,
      ghPromise,
      availPromise,
      wxPromise,
    ]);

    if (nowJson) this.nowData = nowJson;
    if (ghJson) this.githubData = ghJson;
    if (availRes) this.availData = availRes;
    if (wxJson?.current) this.weatherData = wxJson.current;

    this.lastFetchedAt = Date.now();
    this.loading = false;
    if (this.syncBtnEl) {
      this.syncBtnEl.disabled = false;
      this.syncBtnEl.textContent = "Refresh";
    }

    this.renderNowWidget();
    this.renderAvailWidget();
    this.renderGithubWidget();
    this.renderWeatherWidget();
    this.syncTrigger();

    if (this.updatedEl) {
      const wib = getJakartaNow();
      this.updatedEl.textContent = `Updated ${fromMin(wib.totalMin)} WIB${force ? " · live" : ""}`;
    }
  }

  async fetchNextAvailability() {
    const nowWib = getJakartaNow();
    const todayStr = nowWib.dateStr;
    const tomorrowStr = addDays(todayStr, 1);

    const fetchDay = async (d) => {
      try {
        const res = await fetch(`${WORKER_BASE}/api/calendar/availability?date=${encodeURIComponent(d)}`, {
          headers: { Accept: "application/json" },
        });
        if (!res.ok) return null;
        return await res.json();
      } catch {
        return null;
      }
    };

    const todayJson = await fetchDay(todayStr);
    const todayBusy = Array.isArray(todayJson?.busySlots) ? todayJson.busySlots : [];
    const todayEval = findNextOpenSlotOnDate(todayStr, todayBusy, nowWib);

    if (todayEval.slot) {
      return {
        live: todayJson?.live !== false && Boolean(todayJson),
        liveNowStatus: todayEval.liveNowStatus,
        slot: todayEval.slot,
        isTomorrow: false,
      };
    }

    const tmrJson = await fetchDay(tomorrowStr);
    const tmrBusy = Array.isArray(tmrJson?.busySlots) ? tmrJson.busySlots : [];
    const tmrEval = findNextOpenSlotOnDate(tomorrowStr, tmrBusy, nowWib);

    return {
      live: tmrJson?.live !== false && Boolean(tmrJson),
      liveNowStatus: todayEval.liveNowStatus || { kind: "closed", text: "After hours" },
      slot: tmrEval.slot || { date: tomorrowStr, startTime: "09:00", endTime: "10:00", durMin: 60 },
      isTomorrow: true,
    };
  }

  // ---------- WIDGET 1: NOW (DISCORD + #1 YT MUSIC + #1 HIGHEST-HOUR STEAM) ----------
  renderNowWidget() {
    const d = this.nowData;
    if (!d) {
      this.nowSlotEl.innerHTML = `<div class="wdg-empty">Activity feed unavailable.</div>`;
      return;
    }

    const discord = d.discord;
    const music = d.music;
    const steam = d.steam;

    // 1) Discord
    const ds = DISCORD_STATUS_MAP[discord?.discordStatus] || DISCORD_STATUS_MAP.offline;
    const platforms = discord?.activePlatforms
      ? Object.entries(discord.activePlatforms).filter(([, on]) => on).map(([k]) => k)
      : [];
    const topAct = Array.isArray(discord?.activities) && discord.activities.length ? discord.activities[0] : null;
    const elapsed = topAct?.startedAt ? formatElapsedSince(topAct.startedAt) : null;
    const discordMeta = platforms.length ? `${ds.label} · ${platforms[0]}` : ds.label;

    // 2) YT Music — #1 Heavy Rotation track
    const topTrack = Array.isArray(music?.tracks) && music.tracks.length ? music.tracks[0] : null;

    // 3) Steam — #1 Most Played game (highest total lifetime hours)
    const recentGames = Array.isArray(steam?.recentGames) ? steam.recentGames : [];
    const mostPlayedGame = recentGames.length
      ? [...recentGames].sort((a, b) => (b.playtimeTotalHours || 0) - (a.playtimeTotalHours || 0))[0]
      : null;
    const inGame = steam?.currentGame || null;

    this.nowSlotEl.innerHTML = `
      <div class="wdg-now-stack">
        <!-- Discord Presence (single crisp row) -->
        <div class="wdg-discord-block">
          <div class="wdg-discord-row">
            <span class="wdg-discord-id">
              <i class="nf-status-dot ${ds.cls}" aria-hidden="true"></i>
              <strong>${esc(discord?.username || "mharisputras")}</strong>
            </span>
            <span class="wdg-meta">Discord · ${esc(discordMeta)}</span>
          </div>
          ${topAct ? `
            <div class="wdg-sub-line">
              <span>${esc(topAct.name)}${topAct.details ? ` · ${esc(topAct.details)}` : ""}</span>
              ${elapsed ? `<span class="wdg-meta">${esc(elapsed)}</span>` : ""}
            </div>
          ` : (discord?.customStatus ? `<div class="wdg-sub-line">“${esc(discord.customStatus)}”</div>` : "")}
        </div>

        <!-- YouTube Music (#1 Heavy Rotation) -->
        ${topTrack ? `
          <a href="${esc(topTrack.url || music?.playlist?.url || "#")}" target="_blank" rel="noopener noreferrer" class="wdg-media-row">
            <div class="wdg-thumb-sq">
              ${topTrack.thumbnailUrl
                ? `<img src="${esc(topTrack.thumbnailUrl)}" alt="${esc(topTrack.title)}" loading="lazy" data-wdg-img /><span class="wdg-img-fb" hidden>${SVG_NOTE}</span>`
                : `<span class="wdg-img-fb">${SVG_NOTE}</span>`}
            </div>
            <div class="wdg-media-text">
              <div class="wdg-media-title">${esc(topTrack.title)}</div>
              <div class="wdg-media-sub">${esc(topTrack.artist)} · YouTube Music</div>
            </div>
            ${SVG_EXT}
          </a>
        ` : ""}

        <!-- Steam (#1 Highest-Hour Game) -->
        ${mostPlayedGame ? `
          <a href="${esc(mostPlayedGame.storeUrl || "#")}" target="_blank" rel="noopener noreferrer" class="wdg-media-row">
            <div class="wdg-thumb-wide">
              ${mostPlayedGame.headerUrl
                ? `<img src="${esc(mostPlayedGame.headerUrl)}" alt="${esc(mostPlayedGame.name)}" loading="lazy" data-wdg-img /><span class="wdg-img-fb" hidden>${esc(mostPlayedGame.name)}</span>`
                : `<span class="wdg-img-fb">${esc(mostPlayedGame.name)}</span>`}
            </div>
            <div class="wdg-media-text">
              <div class="wdg-media-title">${esc(mostPlayedGame.name)}</div>
              <div class="wdg-media-sub wdg-num">${mostPlayedGame.playtimeTotalHours}h played · Steam</div>
            </div>
            ${SVG_EXT}
          </a>
          ${inGame && String(inGame.appid) !== String(mostPlayedGame.appid) ? `
            <div class="wdg-ingame-note">
              <i class="nf-status-dot is-online" aria-hidden="true"></i>
              <span>In-game now: ${esc(inGame.name)}</span>
            </div>
          ` : ""}
        ` : ""}
      </div>
    `;

    this.nowSlotEl.querySelectorAll("[data-wdg-img]").forEach((img) => {
      img.addEventListener("error", () => {
        img.hidden = true;
        const fb = img.parentElement?.querySelector(".wdg-img-fb");
        if (fb) fb.hidden = false;
      });
    });
  }

  // ---------- WIDGET 2: NEXT SLOT + VISITOR TZ (ONLY IF NON-WIB) + COMPACT CTA ----------
  renderAvailWidget() {
    const a = this.availData;
    if (!a || !a.slot) {
      if (this.availStatusEl) this.availStatusEl.textContent = "";
      this.availSlotEl.innerHTML = `<div class="wdg-empty">Calendar unavailable.</div>`;
      return;
    }

    const { liveNowStatus, slot, isTomorrow } = a;
    if (this.availStatusEl) {
      this.availStatusEl.textContent = liveNowStatus ? liveNowStatus.text : "";
      this.availStatusEl.className = `wdg-avail-badge${liveNowStatus ? ` is-${liveNowStatus.kind}` : ""}`;
    }

    const visitorTz = getVisitorTimezone();
    const convText = formatConvertedSlot(slot.date, slot.startTime, slot.endTime, visitorTz);
    const dayLbl = isTomorrow ? `Tomorrow, ${formatShortDate(slot.date)}` : `Today, ${formatShortDate(slot.date)}`;

    this.availSlotEl.innerHTML = `
      <div class="wdg-avail-row">
        <div class="wdg-avail-info">
          <div class="wdg-avail-range wdg-num">${esc(slot.startTime)}–${esc(slot.endTime)} WIB</div>
          <div class="wdg-avail-sub">${esc(dayLbl)}${convText ? ` · ${esc(convText)}` : ""}</div>
        </div>
        <button type="button" class="px-btn px-btn-primary wdg-book-btn" data-wdg-quick-book>
          Book slot →
        </button>
      </div>
    `;

    this.availSlotEl.querySelector("[data-wdg-quick-book]")?.addEventListener("click", () => {
      this.close();
      this.os.openApp("schedule", {
        date: slot.date,
        startTime: slot.startTime,
        endTime: slot.endTime,
      });
    });
  }

  // ---------- WIDGET 3: GITHUB (1-LINE TABULAR SUMMARY + 2-LINE COMMIT LEDGER) ----------
  renderGithubWidget() {
    const g = this.githubData;
    if (!g) {
      this.ghSlotEl.innerHTML = `<div class="wdg-empty">GitHub telemetry unavailable.</div>`;
      return;
    }

    const s = g.summary;
    const pulse = Array.isArray(g.pulse) ? g.pulse.slice(0, 3) : [];
    const streakVal = s
      ? s.currentStreak > 0
        ? `${s.currentStreak}d`
        : `${s.longestStreak}d`
      : "—";
    const streakLbl = s && s.currentStreak > 0 ? "streak" : "best";

    this.ghSlotEl.innerHTML = `
      <div class="wdg-gh-body">
        ${s ? `
          <div class="wdg-gh-inline wdg-num">
            <span><strong>${s.totalContributions}</strong> 365d</span>
            <span><strong>${s.last7Days}</strong> 7d</span>
            <span><strong>${streakVal}</strong> ${streakLbl}</span>
          </div>
        ` : ""}

        ${pulse.length ? `
          <div class="wdg-pulse-list">
            ${pulse.map((item) => {
              const adds = item.stats?.additions;
              const dels = item.stats?.deletions;
              const hasDiff = adds != null && dels != null;
              return `
                <a href="${esc(item.url || item.repoUrl || "#")}" target="_blank" rel="noopener noreferrer" class="wdg-pulse-row">
                  <div class="wdg-pulse-title">${esc(item.title)}</div>
                  <div class="wdg-pulse-meta wdg-num">
                    <span class="wdg-pulse-left">
                      <span class="wdg-pulse-repo">${esc(item.repoShort || item.repo)}</span>
                      ${item.sha ? `<span>${esc(item.sha)}</span>` : ""}
                      ${hasDiff ? `<span class="wdg-diff-add">+${adds}</span><span class="wdg-diff-del">-${dels}</span>` : ""}
                    </span>
                    <span class="wdg-pulse-age">${esc(formatRelativeTime(item.date))}</span>
                  </div>
                </a>
              `;
            }).join("")}
          </div>
        ` : `<div class="wdg-empty">No recent commits found.</div>`}
      </div>
    `;
  }

  // ---------- WIDGET 4: LIVE BANDUNG WEATHER + SYNC SKY ----------
  syncWeatherState() {
    const btn = this.wxSlotEl?.querySelector("[data-wdg-sync-sky]");
    if (!btn) return;
    const synced = Boolean(this.os.skyAutoSync);
    btn.classList.toggle("is-active", synced);
    btn.setAttribute("aria-pressed", String(synced));
    btn.textContent = synced ? "Synced ✓" : "Sync sky";
    btn.title = synced
      ? "Synced to live Bandung time & weather · Click to return to manual sky"
      : "Match Haris OS sky & rain to live Bandung time and weather";
  }

  renderWeatherWidget() {
    const w = this.weatherData;
    if (!w) {
      if (this.wxMetaEl) this.wxMetaEl.textContent = "";
      this.wxSlotEl.innerHTML = `<div class="wdg-empty">Weather feed unavailable.</div>`;
      return;
    }

    const temp = Math.round(Number(w.temperature_2m));
    const humidity = Math.round(Number(w.relative_humidity_2m));
    const wind = Number(w.wind_speed_10m).toFixed(0);
    const info = describeWmoCode(w.weather_code, Boolean(w.is_day), w.precipitation);

    // If auto-sync is enabled (default ON!), automatically sync live Bandung sky & weather!
    if (this.os.skyAutoSync) {
      const targetSky = getBandungLiveSkyMode();
      if (this.os.skyMode !== targetSky || this.os.skySyncedWeather !== info.condition) {
        this.os.setSkyMode(targetSky, { persist: false, weather: info.condition, autoSync: true });
      }
    }

    const synced = Boolean(this.os.skyAutoSync);

    if (this.wxMetaEl) {
      this.wxMetaEl.textContent = `${humidity}% RH · ${wind} km/h`;
    }

    this.wxSlotEl.innerHTML = `
      <div class="wdg-wx-row">
        <div class="wdg-wx-main">
          <span class="wdg-wx-ico">${WX_ICONS[info.icon] || WX_ICONS.cloud}</span>
          <div class="wdg-wx-copy">
            <span class="wdg-wx-temp wdg-num">${temp}°C</span>
            <span class="wdg-wx-cond">${esc(info.label)}</span>
          </div>
        </div>
        <button
          type="button"
          class="wdg-outline-btn${synced ? " is-active" : ""}"
          data-wdg-sync-sky
          aria-pressed="${synced}"
        >${synced ? "Synced ✓" : "Sync sky"}</button>
      </div>
    `;

    this.wxSlotEl.querySelector("[data-wdg-sync-sky]")?.addEventListener("click", () => {
      if (this.os.skyAutoSync) {
        // 2nd click cleanly disables auto-sync & returns to normal crafted sky
        this.os.setSkyMode(this.os.skyMode, { persist: true, weather: null, autoSync: false });
      } else {
        const targetSky = getBandungLiveSkyMode();
        this.os.setSkyMode(targetSky, { persist: true, weather: info.condition, autoSync: true });
      }
      this.os.audio.playSfx("click");
      this.syncWeatherState();
    });
  }

  // ---------- WIDGET 5: QUICK ASK HARIS (LIVE CLOUDFLARE WORKERS AI) ----------
  async submitQuickAsk(question) {
    this.askPending = true;
    this.askState = { q: question, loading: true };
    if (this.askInputEl) this.askInputEl.value = "";
    if (this.askSubmitEl) {
      this.askSubmitEl.disabled = true;
      this.askSubmitEl.textContent = "…";
    }
    this.renderAskOutput();

    try {
      const res = await fetch(ASK_HARIS_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          question,
          history: this.askHistory.slice(-4),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.answer) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }

      this.askHistory.push(
        { role: "user", content: question },
        { role: "assistant", content: data.answer }
      );
      if (this.askHistory.length > 6) this.askHistory = this.askHistory.slice(-6);

      this.askState = {
        q: question,
        answer: data.answer,
        sources: Array.isArray(data.sources) ? data.sources : [],
        durationMs: data.meta?.durationMs || null,
      };
    } catch (err) {
      this.askState = {
        q: question,
        error: err instanceof Error ? err.message : "Unable to reach Ask Haris right now.",
      };
    } finally {
      this.askPending = false;
      if (this.askSubmitEl) {
        this.askSubmitEl.disabled = false;
        this.askSubmitEl.textContent = "Ask";
      }
      this.renderAskOutput();
    }
  }

  renderAskOutput() {
    if (!this.askOutEl) return;

    if (!this.askState) {
      this.askOutEl.innerHTML = `
        <div class="wdg-ask-chips">
          ${QUICK_ASK_PROMPTS.map((p, i) => `
            <button type="button" class="wdg-ask-chip" data-wdg-prompt="${i}">${esc(p.label)}</button>
          `).join("")}
        </div>
      `;
      this.askOutEl.querySelectorAll("[data-wdg-prompt]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const item = QUICK_ASK_PROMPTS[Number(btn.dataset.wdgPrompt)];
          if (!item || this.askPending) return;
          this.os.audio.playSfx("click");
          this.submitQuickAsk(item.q);
        });
      });
      return;
    }

    if (this.askState.loading) {
      this.askOutEl.innerHTML = `
        <div class="wdg-ask-reply is-loading">
          <div class="wdg-ask-q">${esc(this.askState.q)}</div>
          <div class="wdg-ask-text">Thinking via Workers AI…</div>
        </div>
      `;
      return;
    }

    if (this.askState.error) {
      this.askOutEl.innerHTML = `
        <div class="wdg-ask-reply is-err">
          <div class="wdg-ask-text">${esc(this.askState.error)}</div>
          <div class="wdg-ask-foot">
            <span></span>
            <button type="button" class="wdg-footer-btn" data-wdg-ask-clear>Clear</button>
          </div>
        </div>
      `;
    } else {
      const secText = this.askState.durationMs
        ? `Workers AI · ${(this.askState.durationMs / 1000).toFixed(1)}s`
        : "Workers AI";
      this.askOutEl.innerHTML = `
        <div class="wdg-ask-reply">
          <div class="wdg-ask-q">${esc(this.askState.q)}</div>
          <div class="wdg-ask-text">${formatRichText(this.askState.answer)}</div>
          ${this.askState.sources?.length ? `
            <div class="ask-sources">
              <span class="mono-xs muted">Sources</span>
              ${this.askState.sources.map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" class="ask-source-link">${esc(s.title)}</a>`).join("")}
            </div>
          ` : ""}
          <div class="wdg-ask-foot">
            <span>${esc(secText)}</span>
            <button type="button" class="wdg-footer-btn" data-wdg-ask-clear>Clear</button>
          </div>
        </div>
      `;
    }

    this.askOutEl.querySelector("[data-wdg-ask-clear]")?.addEventListener("click", () => {
      this.askState = null;
      this.renderAskOutput();
    });

    if (this.bodyEl && this.askState) {
      requestAnimationFrame(() => {
        this.bodyEl.scrollTop = this.bodyEl.scrollHeight;
      });
    }
  }
}
