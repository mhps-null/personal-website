// Haris OS — Real Pixel Window Manager, Desktop Icon Rails, Bottom Dock,
// Right-Click Context Menu & ⌘K Command Launcher
import { APP_DEFS, mountAppContent } from "./apps.js";
import { ProfessionalPortfolioView } from "./pro.js";
import { getPixelIconSVG } from "./icons.js";
import { PixelWidgetsDrawer } from "./widgets_drawer.js";

export class HarisWindowManager {
  constructor({ desktopEl, windowsLayerEl, leftRailEl, rightRailEl, dockEl, menuBarEl, contextMenuEl, paletteEl, docLayerEl, sky, audio }) {
    this.desktopEl = desktopEl;
    this.windowsLayerEl = windowsLayerEl;
    this.leftRailEl = leftRailEl;
    this.rightRailEl = rightRailEl;
    this.dockEl = dockEl;
    this.menuBarEl = menuBarEl;
    this.contextMenuEl = contextMenuEl;
    this.paletteEl = paletteEl;
    this.docLayerEl = docLayerEl;
    this.sky = sky;
    this.audio = audio;

    this.windows = new Map(); // id -> { el, bodyEl, api, minimized, maximized, prevRect }
    this.zCounter = 20;
    this.focusedId = null;
    this.skyAutoSync = this.loadInitialSkySyncPref();
    this.skySyncedWeather = null;
    this.skyMode = this.loadInitialSkyMode();
    this.reducedMotion = this.loadInitialMotionPref();
    this.docMode = false;
    this.proView = new ProfessionalPortfolioView(docLayerEl, this);
    this.globalSwitchEl = document.getElementById("global-mode-switch");
    this.cascadeOffset = 0;

    this.buildRails();
    this.buildDock();
    this.wireMenuBar();
    this.wireGlobalModeSwitch();
    this.wireContextMenu();
    this.wirePalette();
    this.wireGlobalKeys();
    this.startClock();

    const drawerEl = document.getElementById("os-widget-drawer");
    const triggerBtnEl = this.menuBarEl.querySelector("[data-menu-widgets]");
    if (drawerEl && triggerBtnEl) {
      this.widgetsDrawer = new PixelWidgetsDrawer({ drawerEl, triggerBtnEl, os: this });
    }

    this.audio.onChange(() => {
      this.syncMenuAudio();
      this.widgetsDrawer?.syncQuickControls?.();
    });
    this.syncMenuAudio();
    this.setReducedMotion(this.reducedMotion, { persist: false, silent: true });
    this.watchSystemColorScheme();
    this.syncScrollbarGutter();
    this.syncGlobalSwitch();
  }

  getSystemDark() {
    try {
      return Boolean(window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
    } catch {
      return false;
    }
  }

  getBandungLiveSky() {
    const wib = new Date(Date.now() + 7 * 3600000);
    const mins = wib.getUTCHours() * 60 + wib.getUTCMinutes();
    if (mins >= 5 * 60 + 30 && mins < 17 * 60) return "day";
    if (mins >= 17 * 60 && mins < 19 * 60) return "dusk";
    return "night";
  }

  loadInitialSkySyncPref() {
    try {
      const q = new URLSearchParams(window.location.search).get("sky");
      if (q === "day" || q === "dusk" || q === "night") return false;
      const saved = localStorage.getItem("haris_sky_pref");
      if (saved === "day" || saved === "dusk" || saved === "night") return false;
    } catch {}
    return true; // Default: live Bandung sky + weather sync ON!
  }

  loadInitialSkyMode() {
    try {
      const saved = localStorage.getItem("haris_sky_pref");
      if (saved === "day" || saved === "dusk" || saved === "night") return saved;
    } catch {}
    return this.getBandungLiveSky();
  }

  watchSystemColorScheme() {
    try {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      const onChange = (e) => {
        const dark = Boolean(e.matches);
        if (!localStorage.getItem("haris_pro_theme_pref")) {
          this.proView.setTheme(dark ? "dark" : "light", { persist: false });
        }
      };
      if (mq.addEventListener) mq.addEventListener("change", onChange);
      else if (mq.addListener) mq.addListener(onChange);
    } catch {}
  }

  loadInitialMotionPref() {
    try {
      const saved = localStorage.getItem("haris_motion_pref");
      if (saved === "off") return true;
      if (saved === "on") return false;
    } catch {}
    try {
      return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch {
      return false;
    }
  }

  setReducedMotion(reduced, { persist = true, silent = false } = {}) {
    this.reducedMotion = Boolean(reduced);
    document.documentElement.dataset.motion = this.reducedMotion ? "reduced" : "full";
    this.sky.setReducedMotion(this.reducedMotion);
    if (persist) {
      try {
        localStorage.setItem("haris_motion_pref", this.reducedMotion ? "off" : "on");
      } catch {}
    }

    // Sync top bar integrated Pause/Play transport button
    const motionBtn = this.menuBarEl.querySelector("[data-menu-motion]");
    if (motionBtn) {
      motionBtn.classList.toggle("is-paused", this.reducedMotion);
      motionBtn.setAttribute("aria-pressed", String(this.reducedMotion));
      motionBtn.setAttribute(
        "aria-label",
        this.reducedMotion ? "Resume background and UI animations" : "Pause background and UI animations"
      );
      motionBtn.title = this.reducedMotion
        ? "Animations paused (0% canvas CPU) · Click to resume"
        : "Pause animations (static wallpaper, 0% CPU)";
      const pauseIco = motionBtn.querySelector(".motion-ico-pause");
      const playIco = motionBtn.querySelector(".motion-ico-play");
      if (pauseIco) pauseIco.toggleAttribute("hidden", this.reducedMotion);
      if (playIco) playIco.toggleAttribute("hidden", !this.reducedMotion);
    }

    // Sync right-click context menu label
    const ctxMotion = this.contextMenuEl?.querySelector("[data-ctx-motion]");
    if (ctxMotion) {
      ctxMotion.textContent = this.reducedMotion
        ? "Resume Animations (Living Sky)"
        : "Pause Animations (Static Mode)";
    }

    // Sync Live Widgets & Controls drawer switch
    this.widgetsDrawer?.syncQuickControls?.();

    if (!silent) this.audio.playSfx("click");
  }

  toggleReducedMotion() {
    this.setReducedMotion(!this.reducedMotion);
  }

  syncScrollbarGutter() {
    // Measure exact OS vertical scrollbar width so #global-mode-switch stays pixel-locked
    // across Haris OS & Professional Mode and NEVER overlaps the scrollbar.
    let sb = 0;
    if (this.docLayerEl && !this.docLayerEl.hidden) {
      sb = Math.max(0, this.docLayerEl.offsetWidth - this.docLayerEl.clientWidth);
    } else {
      const probe = document.createElement("div");
      probe.style.cssText = "position:fixed;top:-9999px;width:100px;height:100px;overflow-y:scroll;scrollbar-width:thin;visibility:hidden;pointer-events:none;";
      document.body.appendChild(probe);
      sb = Math.max(0, probe.offsetWidth - probe.clientWidth);
      probe.remove();
    }
    document.documentElement.style.setProperty("--sb-w", `${sb}px`);
  }

  getSkyMode() {
    return this.skyMode;
  }

  setSkyMode(mode, { persist = true, weather = null, autoSync = null } = {}) {
    if (!["day", "dusk", "night"].includes(mode)) return;
    this.skyMode = mode;
    if (autoSync !== null) {
      this.skyAutoSync = Boolean(autoSync);
    } else if (persist && !weather) {
      this.skyAutoSync = false;
    }
    this.skySyncedWeather = weather || null;
    document.documentElement.dataset.sky = mode;
    this.sky.setMode(mode);
    this.sky.setWeatherOverride(weather || null);
    if (persist) {
      try {
        localStorage.setItem("haris_sky_pref", this.skyAutoSync ? "sync" : mode);
      } catch {}
    }
    this.menuBarEl.querySelectorAll("[data-sky-btn]").forEach((b) => {
      const active = b.dataset.skyBtn === mode;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-pressed", String(active));
    });
    this.widgetsDrawer?.syncWeatherState?.();
    this.syncGlobalSwitch();
  }

  syncGlobalSwitch() {
    if (!this.globalSwitchEl) return;
    const tone = this.docMode
      ? this.proView.theme === "dark"
        ? "dark"
        : "light"
      : this.skyMode === "day"
      ? "light"
      : "dark";
    this.globalSwitchEl.dataset.switchTone = tone;
    this.globalSwitchEl.querySelectorAll("[data-mode-btn]").forEach((b) => {
      const isDocBtn = b.dataset.modeBtn === "doc";
      const active = isDocBtn === this.docMode;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-pressed", String(active));
    });
    // Sync spacer width exactly to rendered switch width (0px overlap guarantee!)
    const w = Math.ceil(this.globalSwitchEl.getBoundingClientRect().width);
    if (w > 0) {
      document.documentElement.style.setProperty("--mode-switch-w", `${w}px`);
    }
  }

  wireGlobalModeSwitch() {
    if (!this.globalSwitchEl) return;
    this.globalSwitchEl.querySelectorAll("[data-mode-btn]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.setDocMode(btn.dataset.modeBtn === "doc");
      });
    });
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(() => this.syncGlobalSwitch());
      ro.observe(this.globalSwitchEl);
    }
    window.addEventListener("resize", () => {
      this.syncScrollbarGutter();
      this.syncGlobalSwitch();
      this.clampWindowsToViewport();
    });
  }

  clampWindowsToViewport() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (vw < 768) return; // mobile CSS handles responsive full-card sizing cleanly
    const topBar = 46;
    const dockSpace = 72;
    const railGuard = vw >= 1040 ? 248 : 24;
    for (const [, win] of this.windows) {
      if (win.maximized) continue;
      const curW = parseFloat(win.el.style.width) || 640;
      const curH = parseFloat(win.el.style.height) || 480;
      const curX = parseFloat(win.el.style.left) || 12;
      const curY = parseFloat(win.el.style.top) || topBar + 12;
      const maxW = Math.max(320, vw - railGuard);
      const maxH = Math.max(260, vh - topBar - dockSpace - 18);
      const nextW = Math.min(curW, maxW);
      const nextH = Math.min(curH, maxH);
      const minX = vw >= 1040 ? 124 : 12;
      const maxX = Math.max(minX, vw - nextW - minX);
      win.el.style.width = `${nextW}px`;
      win.el.style.height = `${nextH}px`;
      win.el.style.left = `${Math.max(minX, Math.min(maxX, curX))}px`;
      win.el.style.top = `${Math.max(topBar + 8, Math.min(vh - dockSpace - nextH - 8, curY))}px`;
    }
  }

  setDocMode(enabled, { silent = false } = {}) {
    this.docMode = Boolean(enabled);
    if (this.docMode) this.widgetsDrawer?.close?.();
    document.body.classList.toggle("is-doc-mode", this.docMode);
    if (this.docMode) {
      const firstMount = !this.proView.mounted;
      if (firstMount) {
        let savedPro = null;
        try { savedPro = localStorage.getItem("haris_pro_theme_pref"); } catch {}
        const initTheme = savedPro === "dark" || savedPro === "light"
          ? savedPro
          : (this.getSystemDark() ? "dark" : "light");
        this.proView.setTheme(initTheme, { persist: false });
        this.proView.mount();
      }
      this.docLayerEl.hidden = false;
      if (firstMount) this.docLayerEl.scrollTop = 0;
      this.syncScrollbarGutter();
      requestAnimationFrame(() => this.proView.syncScrollSpy?.());
    } else {
      this.proView.stopQueensTimer();
      this.docLayerEl.hidden = true;
    }
    this.syncGlobalSwitch();
    // Sync shareable URL cleanly (?mode=pro for HRD / CV links!)
    try {
      const url = new URL(window.location.href);
      if (this.docMode) url.searchParams.set("mode", "pro");
      else url.searchParams.delete("mode");
      window.history.replaceState({}, "", url.toString());
    } catch {}
    if (!silent) this.audio.playSfx("click");
  }

  toggleDocMode() {
    this.setDocMode(!this.docMode);
  }

  buildRails() {
    const makeIconBtn = (def) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "desk-icon";
      btn.dataset.appIcon = def.id;
      btn.title = `${def.label} — ${def.desc}`;
      btn.innerHTML = `
        <span class="desk-icon-sprite">${getPixelIconSVG(def.icon, 36)}</span>
        <span class="desk-icon-label">${def.label}</span>
      `;
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.openApp(def.id);
      });
      return btn;
    };

    for (const def of Object.values(APP_DEFS)) {
      const el = makeIconBtn(def);
      if (def.rail === "left") this.leftRailEl.appendChild(el);
      else this.rightRailEl.appendChild(el);
    }
  }

  buildDock() {
    this.dockEl.innerHTML = "";
    const pinned = Object.values(APP_DEFS).filter((d) => d.dock);
    for (const def of pinned) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "dock-item";
      btn.dataset.dockApp = def.id;
      btn.title = def.label;
      btn.setAttribute("aria-label", `Open ${def.label}`);
      btn.innerHTML = `
        <span class="dock-sprite">${getPixelIconSVG(def.icon, 28)}</span>
        <span class="dock-tip mono-xs">${def.label}</span>
        <span class="dock-pip" aria-hidden="true"></span>
      `;
      btn.addEventListener("click", () => {
        const win = this.windows.get(def.id);
        if (win && !win.minimized && this.focusedId === def.id) {
          this.minimizeWindow(def.id); // true 2-way toggle!
        } else {
          this.openApp(def.id);
        }
      });
      this.dockEl.appendChild(btn);
    }
  }

  syncDockAndRails() {
    this.dockEl.querySelectorAll("[data-dock-app]").forEach((btn) => {
      const id = btn.dataset.dockApp;
      const win = this.windows.get(id);
      btn.classList.toggle("is-running", Boolean(win));
      btn.classList.toggle("is-focused", Boolean(win && !win.minimized && this.focusedId === id));
    });

    document.querySelectorAll("[data-app-icon]").forEach((btn) => {
      const id = btn.dataset.appIcon;
      btn.classList.toggle("is-active", id === this.focusedId && this.windows.has(id) && !this.windows.get(id).minimized);
    });

    const activeLabel = this.menuBarEl.querySelector("[data-active-app]");
    if (activeLabel) {
      const def = this.focusedId ? APP_DEFS[this.focusedId] : null;
      activeLabel.textContent = def ? def.label : "Desktop";
    }
  }

  computeInitialPosition(def) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const topBar = 46;
    const dockSpace = 72;
    // Keep windows strictly clear of left/right desktop icon rails on >= 1040px screens
    const railGuard = vw >= 1040 ? 248 : 24;
    const w = Math.min(def.width, Math.max(300, vw - railGuard));
    const h = Math.min(def.height, Math.max(280, vh - topBar - dockSpace - 18));

    // First window (Haris.md) opens dead center cleanly framed between icon rails!
    if (this.windows.size === 0) {
      return {
        w,
        h,
        x: Math.max(12, Math.round((vw - w) / 2)),
        y: Math.max(topBar + 10, Math.round(topBar + (vh - topBar - dockSpace - h) / 2)),
      };
    }

    // Subsequent windows open with tasteful staggered offset inside safe viewport
    const step = (this.cascadeOffset % 5) * 28;
    this.cascadeOffset++;
    const minX = vw >= 1040 ? 124 : 12;
    const maxX = Math.max(minX, vw - w - minX);
    const baseX = Math.round((vw - w) / 2) + (this.cascadeOffset % 2 === 0 ? 48 : -48) + step - 40;
    const baseY = topBar + 22 + step;

    return {
      w,
      h,
      x: Math.max(minX, Math.min(maxX, baseX)),
      y: Math.max(topBar + 10, Math.min(vh - dockSpace - h - 8, baseY)),
    };
  }

  openApp(id, opts = {}) {
    const def = APP_DEFS[id];
    if (!def) return;

    if (this.docMode) this.setDocMode(false);

    const existing = this.windows.get(id);
    if (existing) {
      if (existing.minimized) {
        existing.minimized = false;
        existing.el.hidden = false;
      }
      this.focusWindow(id);
      if (opts.projectId && existing.api?.selectProject) existing.api.selectProject(opts.projectId);
      if (opts.runCommand && existing.api?.runCommand) existing.api.runCommand(opts.runCommand);
      if (opts.tab && existing.api?.selectTab) existing.api.selectTab(opts.tab);
      if (opts.date && existing.api?.selectSlot) existing.api.selectSlot(opts);
      this.audio.playSfx("click");
      return;
    }

    const pos = this.computeInitialPosition(def);
    const el = document.createElement("section");
    el.className = "os-window";
    el.dataset.winId = id;
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-label", def.title);
    el.style.width = `${pos.w}px`;
    el.style.height = `${pos.h}px`;
    el.style.left = `${pos.x}px`;
    el.style.top = `${pos.y}px`;

    el.innerHTML = `
      <header class="win-titlebar" data-drag-handle>
        <div class="win-controls">
          <button type="button" class="win-ctl ctl-close" data-win-close aria-label="Close ${def.label}" title="Close">×</button>
          <button type="button" class="win-ctl ctl-min" data-win-min aria-label="Minimize ${def.label}" title="Minimize">_</button>
          <button type="button" class="win-ctl ctl-max" data-win-max aria-label="Maximize ${def.label}" title="Maximize">□</button>
        </div>
        <div class="win-title-pill">
          <span class="win-title-icon">${getPixelIconSVG(def.icon, 16)}</span>
          <span class="win-title-text">${def.title}</span>
        </div>
        <div class="win-controls-spacer" aria-hidden="true"></div>
      </header>
      <div class="win-body" data-win-body></div>
    `;

    const bodyEl = el.querySelector("[data-win-body]");
    const winState = {
      id,
      el,
      bodyEl,
      api: null,
      minimized: false,
      maximized: false,
      prevRect: null,
    };

    this.windows.set(id, winState);
    this.windowsLayerEl.appendChild(el);
    winState.api = mountAppContent(id, bodyEl, this, opts);

    el.addEventListener("pointerdown", () => this.focusWindow(id));
    el.querySelector("[data-win-close]").addEventListener("click", (e) => {
      e.stopPropagation();
      this.closeWindow(id);
    });
    el.querySelector("[data-win-min]").addEventListener("click", (e) => {
      e.stopPropagation();
      this.minimizeWindow(id);
    });
    el.querySelector("[data-win-max]").addEventListener("click", (e) => {
      e.stopPropagation();
      this.toggleMaximize(id);
    });

    this.wireDrag(el, el.querySelector("[data-drag-handle]"), winState);
    this.focusWindow(id);
    this.audio.playSfx("open");
  }

  focusWindow(id) {
    const win = this.windows.get(id);
    if (!win) return;
    this.zCounter++;
    win.el.style.zIndex = String(this.zCounter);
    this.focusedId = id;
    for (const [k, w] of this.windows.entries()) {
      w.el.classList.toggle("is-focused", k === id);
    }
    this.syncDockAndRails();
  }

  closeWindow(id) {
    const win = this.windows.get(id);
    if (!win) return;
    if (win.api?.destroy) win.api.destroy();
    win.el.remove();
    this.windows.delete(id);
    this.audio.playSfx("close");
    // Focus topmost remaining visible window
    let topWin = null;
    for (const w of this.windows.values()) {
      if (!w.minimized && (!topWin || Number(w.el.style.zIndex) > Number(topWin.el.style.zIndex))) {
        topWin = w;
      }
    }
    this.focusedId = topWin ? topWin.id : null;
    if (topWin) this.focusWindow(topWin.id);
    else this.syncDockAndRails();
  }

  minimizeWindow(id) {
    const win = this.windows.get(id);
    if (!win) return;
    win.minimized = true;
    win.el.hidden = true;
    this.audio.playSfx("click");
    let topWin = null;
    for (const w of this.windows.values()) {
      if (!w.minimized && (!topWin || Number(w.el.style.zIndex) > Number(topWin.el.style.zIndex))) {
        topWin = w;
      }
    }
    this.focusedId = topWin ? topWin.id : null;
    if (topWin) this.focusWindow(topWin.id);
    else this.syncDockAndRails();
  }

  toggleMaximize(id) {
    const win = this.windows.get(id);
    if (!win) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (!win.maximized) {
      win.prevRect = {
        left: win.el.style.left,
        top: win.el.style.top,
        width: win.el.style.width,
        height: win.el.style.height,
      };
      win.el.style.left = "14px";
      win.el.style.top = "52px";
      win.el.style.width = `${vw - 28}px`;
      win.el.style.height = `${vh - 130}px`;
      win.maximized = true;
    } else if (win.prevRect) {
      Object.assign(win.el.style, win.prevRect);
      win.maximized = false;
    }
    win.el.classList.toggle("is-maximized", win.maximized);
    this.audio.playSfx("click");
  }

  tidyWindows() {
    const open = [...this.windows.values()].filter((w) => !w.minimized);
    if (!open.length) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const topBar = 46;
    const dockSpace = 76;

    if (open.length === 2 && vw >= 1120) {
      // Side-by-side clean tiling when 2 windows are open on desktop!
      const gap = 16;
      const sidePad = 112;
      const availW = vw - sidePad * 2 - gap;
      const wEach = Math.floor(availW / 2);
      const hEach = Math.min(540, vh - topBar - dockSpace - 20);
      const y = topBar + Math.max(10, Math.round((vh - topBar - dockSpace - hEach) / 2));
      open.forEach((win, i) => {
        win.maximized = false;
        win.el.classList.remove("is-maximized");
        win.el.style.width = `${wEach}px`;
        win.el.style.height = `${hEach}px`;
        win.el.style.left = `${sidePad + i * (wEach + gap)}px`;
        win.el.style.top = `${y}px`;
      });
    } else {
      open.forEach((win, i) => {
        const def = APP_DEFS[win.id];
        const w = Math.min(def.width, vw - 40);
        const h = Math.min(def.height, vh - topBar - dockSpace - 24);
        const x = Math.min(vw - w - 16, Math.max(116, Math.round((vw - w) / 2) - 40 + i * 32));
        const y = Math.min(vh - dockSpace - h - 10, topBar + 16 + i * 30);
        win.maximized = false;
        win.el.classList.remove("is-maximized");
        win.el.style.width = `${w}px`;
        win.el.style.height = `${h}px`;
        win.el.style.left = `${x}px`;
        win.el.style.top = `${y}px`;
      });
    }
    this.audio.playSfx("click");
  }

  wireDrag(winEl, handleEl, winState) {
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let origX = 0;
    let origY = 0;

    handleEl.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button") || window.innerWidth < 768) return;
      if (winState.maximized) return;
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      origX = parseFloat(winEl.style.left) || 0;
      origY = parseFloat(winEl.style.top) || 0;
      handleEl.setPointerCapture(e.pointerId);
      winEl.classList.add("is-dragging");
      e.preventDefault();
    });

    handleEl.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      const maxX = window.innerWidth - 140;
      const maxY = window.innerHeight - 100;
      const nx = Math.max(-winEl.offsetWidth + 140, Math.min(maxX, origX + dx));
      const ny = Math.max(46, Math.min(maxY, origY + dy));
      winEl.style.left = `${nx}px`;
      winEl.style.top = `${ny}px`;
    });

    const endDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      winEl.classList.remove("is-dragging");
      try { handleEl.releasePointerCapture(e.pointerId); } catch {}
    };
    handleEl.addEventListener("pointerup", endDrag);
    handleEl.addEventListener("pointercancel", endDrag);

    // Double-click titlebar toggles maximize
    handleEl.addEventListener("dblclick", (e) => {
      if (e.target.closest("button")) return;
      this.toggleMaximize(winState.id);
    });
  }

  wireMenuBar() {
    this.menuBarEl.querySelectorAll("[data-sky-btn]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.setSkyMode(btn.dataset.skyBtn);
        this.audio.playSfx("click");
      });
    });

    this.menuBarEl.querySelector("[data-menu-tidy]")?.addEventListener("click", () => this.tidyWindows());
    this.menuBarEl.querySelector("[data-menu-palette]")?.addEventListener("click", () => this.openPalette());
    this.menuBarEl.querySelector("[data-menu-clock]")?.addEventListener("click", () => this.openApp("schedule"));
    this.menuBarEl.querySelector("[data-menu-motion]")?.addEventListener("click", () => this.toggleReducedMotion());
    this.menuBarEl.querySelector("[data-menu-sfx]")?.addEventListener("click", () => this.audio.toggleSfx());
    this.menuBarEl.querySelector("[data-menu-music]")?.addEventListener("click", () => this.audio.toggleMusic());
    this.menuBarEl.querySelector("[data-menu-home]")?.addEventListener("click", () => this.openApp("haris"));
  }

  syncMenuAudio() {
    const st = this.audio.getState();
    const sfxBtn = this.menuBarEl.querySelector("[data-menu-sfx]");
    if (sfxBtn) {
      sfxBtn.classList.toggle("is-muted", !st.sfxEnabled);
      sfxBtn.setAttribute("aria-pressed", String(st.sfxEnabled));
      sfxBtn.title = st.sfxEnabled ? "UI click sound effects: On (click to mute)" : "UI click sound effects: Muted (click to enable)";
      const sfxTxt = sfxBtn.querySelector(".sfx-text");
      if (sfxTxt) sfxTxt.textContent = st.sfxEnabled ? "SFX" : "Muted";
    }
    const btn = this.menuBarEl.querySelector("[data-menu-music]");
    if (!btn) return;
    btn.classList.toggle("is-playing", st.playing);
    btn.setAttribute("aria-pressed", String(st.playing));
    btn.title = st.playing ? `Playing: ${st.track.title} (click to pause)` : "Play background lo-fi music";
  }

  wireContextMenu() {
    const menu = this.contextMenuEl;
    const hide = () => { menu.hidden = true; };

    this.desktopEl.addEventListener("contextmenu", (e) => {
      if (e.target.closest(".os-window") || e.target.closest(".os-menubar") || e.target.closest(".os-dock")) return;
      e.preventDefault();
      const x = Math.min(window.innerWidth - 220, e.clientX);
      const y = Math.min(window.innerHeight - 280, Math.max(42, e.clientY));
      menu.style.left = `${x}px`;
      menu.style.top = `${y}px`;
      menu.hidden = false;
    });

    document.addEventListener("click", (e) => {
      if (!e.target.closest(".os-context-menu")) hide();
    });

    // Interactive living sky click: Day = spawn swallows, Dusk = release sky lantern, Night = summon forked lightning!
    this.desktopEl.addEventListener("click", (e) => {
      if (this.docMode) return;
      if (e.target.closest(".os-window, .os-menubar, .os-dock, .desk-rail, .os-context-menu, .global-mode-switch, .os-widget-drawer")) return;
      this.sky.triggerSkyClick(e.clientX, e.clientY);
      this.audio.playSfx(this.skyMode === "night" ? "open" : "click");
    });

    menu.querySelectorAll("[data-ctx]").forEach((item) => {
      item.addEventListener("click", () => {
        const act = item.dataset.ctx;
        hide();
        if (act.startsWith("app:")) this.openApp(act.slice(4));
        else if (act.startsWith("sky:")) this.setSkyMode(act.slice(4));
        else if (act === "motion") this.toggleReducedMotion();
        else if (act === "tidy") this.tidyWindows();
        else if (act === "music") this.audio.toggleMusic();
        else if (act === "doc") this.setDocMode(true);
      });
    });
  }

  wirePalette() {
    const modal = this.paletteEl;
    const input = modal.querySelector("[data-pal-input]");
    const list = modal.querySelector("[data-pal-list]");

    const actions = [
      ...Object.values(APP_DEFS).map((a) => ({
        title: `Open ${a.label}`,
        sub: a.desc,
        icon: a.icon,
        run: () => this.openApp(a.id),
      })),
      { title: "Toggle Widgets Panel", sub: "Quick controls, live status, next slot & GitHub commits", icon: "playground", run: () => this.widgetsDrawer?.toggle?.() },
      { title: "Toggle Animations (Pause / Resume Motion)", sub: "Static pixel wallpaper & 0% canvas CPU for battery or focus", icon: "haris", run: () => this.toggleReducedMotion() },
      { title: "Sky: Bandung Day Meadow", sub: "Light tactile paper OS palette", icon: "haris", run: () => this.setSkyMode("day") },
      { title: "Sky: Bandung Golden Dusk", sub: "Warm sunset terracotta OS palette", icon: "haris", run: () => this.setSkyMode("dusk") },
      { title: "Sky: Bandung Starry Night", sub: "Nocturnal volcanic dark OS palette", icon: "haris", run: () => this.setSkyMode("night") },
      { title: "Toggle 8-Bit Lo-Fi Synth", sub: "Pure Web Audio API chiptune player", icon: "synth", run: () => this.audio.toggleMusic() },
      { title: "Tidy / Tile Open Windows", sub: "Arrange windows neatly on screen", icon: "projects", run: () => this.tidyWindows() },
      { title: "Switch to Professional Mode", sub: "Swiss-editorial pixel portfolio for HRD & hiring managers", icon: "doc", run: () => this.setDocMode(true) },
    ];

    const renderList = (query = "") => {
      const q = query.trim().toLowerCase();
      const hits = q ? actions.filter((a) => (a.title + " " + a.sub).toLowerCase().includes(q)) : actions;
      list.innerHTML = hits.slice(0, 9).map((a, i) => `
        <button type="button" class="pal-item ${i === 0 ? "is-first" : ""}" data-pal-idx="${i}">
          <span class="pal-icon">${getPixelIconSVG(a.icon, 20)}</span>
          <span class="pal-text">
            <strong>${a.title}</strong>
            <span class="mono-xs muted">${a.sub}</span>
          </span>
        </button>
      `).join("") || `<div class="pal-empty mono-xs muted">No matching commands.</div>`;

      list.querySelectorAll("[data-pal-idx]").forEach((btn, i) => {
        btn.addEventListener("click", () => {
          this.closePalette();
          hits[i].run();
        });
      });
      this._palHits = hits;
    };

    this.openPalette = () => {
      modal.hidden = false;
      input.value = "";
      renderList("");
      setTimeout(() => input.focus(), 10);
      this.audio.playSfx("click");
    };

    this.closePalette = () => {
      modal.hidden = true;
    };

    input.addEventListener("input", () => renderList(input.value));
    input.addEventListener("keydown", (e) => {
      if (e.key === "Escape") this.closePalette();
      if (e.key === "Enter" && this._palHits?.length) {
        e.preventDefault();
        this.closePalette();
        this._palHits[0].run();
      }
    });

    modal.addEventListener("click", (e) => {
      if (e.target === modal) this.closePalette();
    });
  }

  wireGlobalKeys() {
    document.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (this.paletteEl.hidden) this.openPalette();
        else this.closePalette();
      } else if (e.key === "Escape") {
        if (!this.paletteEl.hidden) this.closePalette();
        if (!this.contextMenuEl.hidden) this.contextMenuEl.hidden = true;
      }
    });
  }

  startClock() {
    const clockEl = this.menuBarEl.querySelector("[data-wib-clock]");
    const update = () => {
      if (!clockEl) return;
      try {
        const fmt = new Intl.DateTimeFormat("en-GB", {
          timeZone: "Asia/Jakarta",
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        }).format(new Date());
        clockEl.textContent = `${fmt} WIB`;
      } catch {
        clockEl.textContent = "WIB";
      }
    };
    update();
    setInterval(update, 15000);
  }
}
