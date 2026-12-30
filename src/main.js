// Haris OS 4.0 — Production Entry Point (Dual-Mode Pixel OS + Professional Portfolio)
import "./styles.css";
import "./pro.css";

import { inject } from "@vercel/analytics";
import { injectSpeedInsights } from "@vercel/speed-insights";

import { BandungSkyEngine } from "./os/sky.js";
import { RetroAudioEngine } from "./os/audio.js";
import { HarisWindowManager } from "./os/wm.js";
import { applySelectedLogo } from "./os/logo_switcher.js";

function resolveRouteTarget(pathname, hash) {
  const clean = pathname.replace(/\/+$/, "") || "/";
  if (clean === "/custom-pc") return { app: "custompc" };
  if (clean === "/playground") return { app: "playground", opts: { tab: "github" } };
  if (clean === "/playground/github") return { app: "playground", opts: { tab: "github" } };
  if (clean === "/playground/guestbook") return { app: "playground", opts: { tab: "guestbook" } };
  if (clean === "/playground/now") return { app: "playground", opts: { tab: "now" } };
  if (clean === "/playground/ai") return { app: "playground", opts: { tab: "ask" } };
  if (clean === "/playground/jd") return { app: "playground", opts: { tab: "jd" } };
  if (clean === "/schedule" || hash === "#schedule") return { app: "schedule" };
  if (clean === "/contact" || hash === "#contact") return { app: "contact" };
  return null;
}

function boot() {
  // Vercel production telemetry (only on deployed hosts; avoids 404 on local preview)
  try {
    const host = window.location.hostname;
    if (host && host !== "localhost" && host !== "127.0.0.1") {
      inject();
      injectSpeedInsights();
    }
  } catch {
    // Ignore telemetry init errors
  }

  const skyCanvas = document.getElementById("sky-canvas");
  const telemetryEl = document.querySelector("[data-telemetry]");

  const sky = new BandungSkyEngine(skyCanvas, (frameMs) => {
    if (telemetryEl) {
      telemetryEl.textContent = `${frameMs.toFixed(1)}ms · 0% WebGL`;
    }
  });
  sky.start();

  const audio = new RetroAudioEngine();

  const wm = new HarisWindowManager({
    desktopEl: document.getElementById("os-desktop"),
    windowsLayerEl: document.getElementById("windows-layer"),
    leftRailEl: document.getElementById("rail-left"),
    rightRailEl: document.getElementById("rail-right"),
    dockEl: document.getElementById("os-dock"),
    menuBarEl: document.getElementById("os-menubar"),
    contextMenuEl: document.getElementById("os-context-menu"),
    paletteEl: document.getElementById("os-palette"),
    docLayerEl: document.getElementById("clean-doc-layer"),
    sky,
    audio,
  });

  window.HARIS_OS = wm;

  const params = new URLSearchParams(window.location.search);
  const initSky = params.get("sky");
  if (initSky && ["day", "dusk", "night"].includes(initSky)) {
    wm.setSkyMode(initSky, { persist: false, autoSync: false });
  } else {
    wm.setSkyMode(wm.loadInitialSkyMode(), { persist: false, autoSync: wm.skyAutoSync });
  }

  // Open Haris.md immediately at t = 0ms (zero splash screen!)
  wm.openApp("haris");
  applySelectedLogo();

  // Preserve deep-linked legacy paths (/custom-pc, /playground/now, /playground/ai, /playground/guestbook, #schedule)
  const routeTarget = resolveRouteTarget(window.location.pathname, window.location.hash);
  if (routeTarget) {
    wm.openApp(routeTarget.app, routeTarget.opts || {});
  }

  const extraApp = params.get("app");
  if (extraApp && extraApp !== "haris") {
    wm.openApp(extraApp);
  }

  // Default: Pro mode for first-time visitors. OS mode is used for explicit
  // ?mode=os or legacy OS deep links (/playground/*, /custom-pc, ?app=...).
  const initMode = params.get("mode");
  const hasOsDeepLink = Boolean(routeTarget) || Boolean(extraApp && extraApp !== "haris");
  const wantsOs = initMode === "os" || (!initMode && hasOsDeepLink);
  if (!wantsOs) {
    wm.setDocMode(true, { silent: true });
    const qTheme = params.get("theme");
    if (qTheme === "dark" || qTheme === "light") {
      wm.proView.setTheme(qTheme, { persist: false });
    }
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}
