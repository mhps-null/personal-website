// Living Bandung Pixel Worlds — Pure HTML5 2D Canvas Masterpiece Engine
// 0% WebGL · Strict integer pixel grid · Multi-layer parallax · Window-roof rain splashes
// Auto-pauses when tab is hidden or Professional Mode is active · Honors prefers-reduced-motion.

const WALLPAPERS = {
  day: "/assets/wall_day.webp",
  dusk: "/assets/wall_dusk.webp",
  night: "/assets/wall_night.webp",
};

// =========================================================================
// HAND-AUTHORED PIXEL SPRITE SHEETS (Saint11 / Pixel-Art-Animator craft)
// Legend: '.' transparent, 'W' bright sunlit highlight, 'M' mid body, 'D' shaded underside
// =========================================================================

// 6-frame Sleek Swallow / Egret (12x7) — pointed wings & forked tail, flying left -> right
const BIRD_HERO_FRAMES = [
  // Frame 0: High apex upstroke (sleek swept-back wings!)
  [
    "...W........",
    "....WW......",
    ".....WD.....",
    "M....MMM.WW.",
    ".MMMMMMMWD..",
    "M...DDD.....",
    "............",
  ],
  // Frame 1: Upper downstroke sweeping forward
  [
    "............",
    "..WW........",
    "...WWW......",
    "M...MMMMMWW.",
    ".MMMMMMMMD..",
    "M....DDD....",
    "............",
  ],
  // Frame 2: Full outstretched soar (crisp glide!)
  [
    "............",
    "............",
    "...WWWWW....",
    "MM..MMMMMWW.",
    ".MMMMMMMMD..",
    "M....DDDD...",
    "............",
  ],
  // Frame 3: Power downstroke
  [
    "............",
    "............",
    "............",
    "M...MMMMMWW.",
    ".MMMMMMMMD..",
    "M..DDDWW....",
    "....DD......",
  ],
  // Frame 4: Full lower wing tuck
  [
    "............",
    "............",
    "............",
    "M....MMMMWW.",
    ".MMMMMMMMD..",
    "M...DDD.....",
    "...DD.......",
  ],
  // Frame 5: Recovery upsweep
  [
    "............",
    ".....W......",
    "....WW......",
    "M...MMMMMWW.",
    ".MMMMMMMMD..",
    "M....DDD....",
    "............",
  ],
];

// 4-frame Mid-distance bird (7x5)
const BIRD_MID_FRAMES = [
  [
    ".W...W.",
    "..W.W..",
    "...M...",
    ".......",
    ".......",
  ],
  [
    ".......",
    "WW...WW",
    "..MMM..",
    ".......",
    ".......",
  ],
  [
    ".......",
    ".......",
    "WW.M.WW",
    "..DDD..",
    ".......",
  ],
  [
    ".......",
    ".......",
    "...M...",
    "..D.D..",
    ".D...D.",
  ],
];

// 2-frame Fluttering Butterfly (5x4)
const BUTTERFLY_FRAMES = [
  [
    "W...W",
    "WM.MW",
    ".WDW.",
    "..D..",
  ],
  [
    ".W.W.",
    ".WMW.",
    "..D..",
    ".....",
  ],
];

// Shaded Pixel Hot-Air Balloon (9x12) — top-left light source!
// R: sunlit coral, C: warm cream stripe, B: shaded terracotta, K: dark rigging/basket, G: flame glow
const BALLOON_SPRITE = [
  "...RRR...",
  "..RRCBB..",
  ".RRRCCBB.",
  ".RCRCRCB.",
  ".RCRCRCB.",
  ".RCRCRCB.",
  "..RCBGB..",
  "...RBB...",
  "...K.K...",
  "....G....",
  "...KKK...",
  "...KKK...",
];

// 3 Organic Feathered Multi-Puff Pixel Cloud Templates (scale=1 matches fine backdrop pixel grain!)
// T: sunlit crown, M: body puff, S: hue-shifted atmospheric shadow underside
const CLOUD_SPRITES = [
  [
    "..........TTTTTT............",
    ".......TTTTTTTTTTTT.........",
    ".....TTTTTMMMMMMTTTT..TTT...",
    "..TTTTMMMMMMMMMMMMMTTTTMT...",
    ".TTTMMMMMMMMMMMMMMMMMMMMMT..",
    "TTMMMMMMMMMMMMMMMMMMMMMMMMS.",
    ".MMMMMMMMMMMMMMMMMMMMMMMMSS.",
    "...SSSSSSSSSSSSSSSSSSSSSS...",
    "......SSSSSSSSSSSSSSS.......",
  ],
  [
    "......TTTTTTT...............",
    "...TTTTTTTTTTTT....TTTT.....",
    ".TTTTMMMMMMMMMTTTTTTMMTT....",
    "TTMMMMMMMMMMMMMMMMMMMMMMT...",
    ".MMMMMMMMMMMMMMMMMMMMMMMSS..",
    "...SSSSSSSSSSSSSSSSSSSS.....",
  ],
  [
    "....TTTTT.....",
    "..TTTTMMTTT...",
    ".TTMMMMMMMMT..",
    "..SSSSSSSSSS..",
  ],
];

// Glowing Pixel Sky Lantern (5x6)
const LANTERN_SPRITE = [
  ".RRR.",
  "RWWWR",
  "RWYWR",
  "RWWWR",
  ".RYR.",
  "..G..",
];

export class BandungSkyEngine {
  constructor(canvas, onTelemetry) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.onTelemetry = onTelemetry;
    this.mode = "day";
    this.images = {};
    this.ready = {};
    this.rafId = null;
    this.lastTime = 0;
    this.frameMs = 0.4;
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.pixelScale = 3;

    // Smooth cursor parallax state (-1..+1)
    this.targetPtrX = 0;
    this.targetPtrY = 0;
    this.ptrX = 0;
    this.ptrY = 0;

    // Cached foreground collision surfaces (open OS windows & bottom dock) for real rain splashes!
    this.surfaces = [];
    this.lastSurfaceScan = 0;

    this.initEntities();
    this.preloadWallpapers();
    this.handleResize = this.resize.bind(this);
    window.addEventListener("resize", this.handleResize);

    window.addEventListener("pointermove", (e) => {
      if (this.reducedMotion || this.w <= 0 || this.h <= 0) return;
      this.targetPtrX = (e.clientX / this.w - 0.5) * 2;
      this.targetPtrY = (e.clientY / this.h - 0.5) * 2;
    }, { passive: true });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.stop();
      else if (!this.reducedMotion) this.start();
    });
    this.resize();
  }

  isReducedMotion() {
    return this.reducedMotion;
  }

  setReducedMotion(reduced) {
    const next = Boolean(reduced);
    this.reducedMotion = next;
    if (next) {
      this.stop();
      this.ptrX = 0;
      this.ptrY = 0;
      this.targetPtrX = 0;
      this.targetPtrY = 0;
      this.lightning.active = false;
      this.lightning.flashAlpha = 0;
      this.renderFrame(performance.now());
    } else {
      if (!document.hidden) this.start();
    }
  }

  preloadWallpapers() {
    for (const [key, src] of Object.entries(WALLPAPERS)) {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        this.ready[key] = true;
        if (key === this.mode) this.renderFrame(performance.now());
      };
      img.src = src;
      this.images[key] = img;
    }
  }

  initEntities() {
    // 1. Multi-layer fine-grain shaded pixel clouds (scale=1 matches backdrop pixel density seamlessly!)
    this.clouds = [
      { x: 0.04, y: 0.09, kind: 0, scale: 1, speed: 0.0040, depth: 0.25, alpha: 0.42 },
      { x: 0.42, y: 0.06, kind: 1, scale: 1, speed: 0.0028, depth: 0.16, alpha: 0.36 },
      { x: 0.78, y: 0.13, kind: 0, scale: 1, speed: 0.0035, depth: 0.22, alpha: 0.40 },
      { x: 0.24, y: 0.22, kind: 2, scale: 1, speed: 0.0052, depth: 0.34, alpha: 0.34 },
      { x: 0.64, y: 0.23, kind: 2, scale: 1, speed: 0.0046, depth: 0.30, alpha: 0.32 },
      { x: 0.92, y: 0.08, kind: 1, scale: 1, speed: 0.0031, depth: 0.18, alpha: 0.35 },
    ];

    // 2. Clearly visible 3-tier animated pixel bird flocks (framed beautifully around OS windows!)
    this.heroBirds = [
      { x: 0.10, y: 0.15, vx: 0.042, vy: 0.0, phase: 0.0, bobAmp: 5, bobFreq: 2.1, dir: 1 },
      { x: 0.05, y: 0.18, vx: 0.041, vy: 0.0, phase: 1.7, bobAmp: 4, bobFreq: 2.3, dir: 1 },
      { x: 0.01, y: 0.12, vx: 0.043, vy: 0.0, phase: 3.1, bobAmp: 5, bobFreq: 2.0, dir: 1 },
      { x: 0.64, y: 0.11, vx: 0.036, vy: 0.0, phase: 2.4, bobAmp: 4, bobFreq: 2.4, dir: 1 },
      { x: 0.60, y: 0.14, vx: 0.037, vy: 0.0, phase: 4.5, bobAmp: 4, bobFreq: 2.2, dir: 1 },
      { x: 0.84, y: 0.27, vx: -0.045, vy: 0.0, phase: 0.8, bobAmp: 6, bobFreq: 2.5, dir: -1 },
      { x: 0.14, y: 0.48, vx: 0.034, vy: 0.0, phase: 2.1, bobAmp: 5, bobFreq: 2.2, dir: 1 },
    ];

    // Mid-distance 4-frame flock (7x5)
    this.midBirds = Array.from({ length: 8 }, (_, i) => ({
      x: (i * 0.14 + 0.05) % 1.0,
      y: 0.20 + (i % 4) * 0.055,
      vx: (i % 3 === 0 ? -1 : 1) * (0.022 + (i % 3) * 0.006),
      phase: i * 1.1,
    }));

    // Distant silhouette gliders (5x3)
    this.farBirds = Array.from({ length: 7 }, (_, i) => ({
      x: (i * 0.17 + 0.12) % 1.0,
      y: 0.34 + (i % 3) * 0.04,
      vx: 0.012 + (i % 3) * 0.003,
      phase: i * 1.6,
    }));

    // Interactive spawned burst swallows (when user clicks Day sky!)
    this.extraBirds = [];

    // 3. Distant sunlit hot-air balloon (Day)
    this.balloon = { x: 0.84, y: 0.28, baseY: 0.28, phase: 0, speed: 0.0018 };

    // 4. Meadow fluttering 2-frame pixel butterflies & wind petals (Day)
    this.butterflies = [
      { x: 0.12, y: 0.83, vx: 0.018, phase: 0.0, col: "#FBBF24", accent: "#FEF08A" },
      { x: 0.28, y: 0.88, vx: -0.014, phase: 2.2, col: "#60A5FA", accent: "#E0F2FE" },
      { x: 0.76, y: 0.84, vx: -0.016, phase: 4.1, col: "#FB7185", accent: "#FFE4E6" },
      { x: 0.89, y: 0.89, vx: 0.015, phase: 1.3, col: "#FDE047", accent: "#FFFFFF" },
    ];

    this.petals = Array.from({ length: 24 }, (_, i) => ({
      x: ((i * 47 + 13) % 100) / 100,
      y: 0.45 + ((i * 31 + 7) % 52) / 100,
      vx: 0.016 + (i % 4) * 0.005,
      vy: 0.006 + (i % 3) * 0.003,
      phase: i * 0.9,
      kind: i % 3, // 0: dandelion seed, 1: pink petal, 2: sunlit pollen
    }));

    // 5. Dusk Bandung Valley Express Train (glides visibly along lower terrace ridge below open windows!)
    this.train = {
      x: 0.06,
      y: 0.815,
      speed: 0.024,
      cars: 5,
      steamTimer: 0,
    };
    this.steamPuffs = [];

    // 6. Dusk Ascending Glowing Sky Lanterns
    this.lanterns = Array.from({ length: 7 }, (_, i) => ({
      x: 0.08 + ((i * 15 + 5) % 86) / 100,
      y: 0.20 + (i * 0.11),
      vy: -(0.010 + (i % 3) * 0.004),
      phase: i * 1.4,
      scale: i % 3 === 0 ? 1 : 0.85,
    }));

    // 7. Dusk & Night Stars + Warm Valley Fireflies / Basin Town Lights
    this.stars = Array.from({ length: 54 }, (_, i) => ({
      x: ((i * 73 + 19) % 100) / 100,
      y: ((i * 37 + 5) % 42) / 100,
      size: i % 6 === 0 ? 2 : 1,
      phase: i * 0.9,
      speed: 1.2 + (i % 4) * 0.55,
    }));

    this.fireflies = Array.from({ length: 28 }, (_, i) => ({
      x: ((i * 53 + 11) % 94 + 3) / 100,
      y: 0.58 + ((i * 29 + 5) % 38) / 100,
      phase: i * 1.3,
      vx: (i % 2 === 0 ? 1 : -1) * (0.003 + (i % 3) * 0.0015),
      ampY: 0.011 + (i % 3) * 0.004,
    }));

    // 8. Night Monsoon Heavy 3-Tier Slanted Rainstorm + Splashes + Puddle Ripples + Lightning!
    this.rainFar = Array.from({ length: 135 }, (_, i) => ({
      x: ((i * 37 + 11) % 125) / 100 - 0.12,
      y: ((i * 59 + 3) % 100) / 100,
      speed: 0.88 + (i % 5) * 0.08,
      len: 5 + (i % 3),
    }));
    this.rainMid = Array.from({ length: 145 }, (_, i) => ({
      x: ((i * 43 + 17) % 125) / 100 - 0.12,
      y: ((i * 71 + 9) % 100) / 100,
      speed: 1.35 + (i % 5) * 0.11,
      len: 8 + (i % 3),
    }));
    this.rainNear = Array.from({ length: 82 }, (_, i) => ({
      x: ((i * 61 + 23) % 125) / 100 - 0.12,
      y: ((i * 83 + 13) % 100) / 100,
      speed: 1.85 + (i % 4) * 0.15,
      len: 11 + (i % 4),
    }));

    this.splashes = []; // { x, y, age, maxAge }
    this.ripples = [];  // { x, y, age, maxAge }

    // Valley drifting storm mist layers (Night)
    this.mist = [
      { x: 0.0, y: 0.68, w: 0.48, speed: 0.009, alpha: 0.14 },
      { x: 0.45, y: 0.74, w: 0.55, speed: 0.013, alpha: 0.16 },
      { x: 0.80, y: 0.63, w: 0.42, speed: 0.007, alpha: 0.12 },
    ];

    // Forked pixel lightning state (Night / Live Storm)
    this.weatherOverride = null; // null | "clear" | "cloudy" | "rain" | "storm"
    this.lightning = {
      active: false,
      age: 0,
      duration: 0.55,
      nextAt: 3200,
      segments: [],
      originX: 0.5,
      flashAlpha: 0,
    };
  }

  // Interactive sky easter-egg triggered when clicking empty sky on Haris OS!
  triggerSkyClick(clientX, clientY) {
    if (this.reducedMotion || this.w <= 0 || this.h <= 0) return;
    const nx = clientX / this.w;
    const ny = clientY / this.h;

    if (this.mode === "day") {
      // Launch 3 lively pixel swallows swooping outward from click point!
      const dir = nx > 0.5 ? -1 : 1;
      for (let i = 0; i < 3; i++) {
        this.extraBirds.push({
          x: nx - dir * i * 0.025,
          y: ny + (i - 1) * 0.025,
          vx: dir * (0.052 + i * 0.006),
          vy: -0.012 - i * 0.003,
          phase: i * 1.5,
          dir,
          life: 16,
        });
      }
      if (this.extraBirds.length > 15) this.extraBirds.splice(0, this.extraBirds.length - 15);
    } else if (this.mode === "dusk") {
      // Release a warm glowing sky lantern upward from click point!
      this.lanterns.push({
        x: nx,
        y: ny,
        vy: -(0.015 + Math.random() * 0.005),
        phase: Math.random() * Math.PI * 2,
        scale: 1,
        custom: true,
      });
      if (this.lanterns.length > 16) this.lanterns.shift();
    } else if (this.mode === "night") {
      // Summon an instant dramatic forked pixel lightning bolt!
      this.spawnLightning(nx, performance.now());
    }
  }

  spawnLightning(originX, now) {
    const segments = [];
    const buildBolt = (x0, y0, yEnd, spread, depth) => {
      let cx = x0;
      let cy = y0;
      const steps = depth === 0 ? 11 : 5;
      const dy = (yEnd - y0) / steps;
      for (let s = 0; s < steps; s++) {
        const nx = Math.max(0.05, Math.min(0.95, cx + (Math.random() - 0.5) * spread));
        const ny = cy + dy;
        segments.push({ x1: cx, y1: cy, x2: nx, y2: ny, thick: depth === 0 ? 2 : 1 });
        // Fork sub-branch organically
        if (depth === 0 && (s === 3 || s === 6) && Math.random() < 0.85) {
          const branchDir = Math.random() < 0.5 ? -1 : 1;
          buildBolt(nx, ny, Math.min(0.68, ny + 0.14 + Math.random() * 0.10), spread * 0.85, 1);
          segments.push({
            x1: nx, y1: ny,
            x2: nx + branchDir * (0.03 + Math.random() * 0.04),
            y2: ny + 0.05,
            thick: 1,
          });
        }
        cx = nx;
        cy = ny;
      }
    };
    buildBolt(originX, 0.03, 0.50 + Math.random() * 0.14, 0.055, 0);

    this.lightning = {
      active: true,
      age: 0,
      duration: 0.52,
      nextAt: now + 7500 + Math.random() * 7500,
      segments,
      originX,
      flashAlpha: 1,
    };
  }

  scanCollisionSurfaces(now) {
    if (now - this.lastSurfaceScan < 180) return;
    this.lastSurfaceScan = now;
    const list = [];
    // Collect top borders of open visible Haris OS windows so heavy rain splashes off them!
    document.querySelectorAll(".os-window").forEach((el) => {
      if (el.hidden) return;
      const r = el.getBoundingClientRect();
      if (r.width > 40 && r.top > 40 && r.top < this.h - 40) {
        list.push({ x1: r.left, x2: r.right, y: r.top });
      }
    });
    const dock = document.getElementById("os-dock");
    if (dock) {
      const dr = dock.getBoundingClientRect();
      if (dr.width > 40) list.push({ x1: dr.left, x2: dr.right, y: dr.top });
    }
    this.surfaces = list;
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.pixelScale = this.w < 640 ? 2 : 3;
    this.canvas.width = Math.floor(this.w * dpr);
    this.canvas.height = Math.floor(this.h * dpr);
    this.canvas.style.width = `${this.w}px`;
    this.canvas.style.height = `${this.h}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
    this.renderFrame(performance.now());
  }

  setWeatherOverride(weather) {
    const valid = ["clear", "cloudy", "rain", "storm"];
    this.weatherOverride = valid.includes(weather) ? weather : null;
    if (!this.isStormingNow()) {
      this.lightning.active = false;
      this.lightning.flashAlpha = 0;
    } else if (!this.reducedMotion) {
      this.lightning.nextAt = performance.now() + 1800;
    }
    if (!this.isRainingNow()) {
      this.splashes.length = 0;
      this.ripples.length = 0;
    }
    this.renderFrame(performance.now());
  }

  isRainingNow() {
    if (this.weatherOverride === "rain" || this.weatherOverride === "storm") return true;
    if (this.weatherOverride === "clear" || this.weatherOverride === "cloudy") return false;
    return this.mode === "night";
  }

  isStormingNow() {
    if (this.weatherOverride === "storm") return true;
    if (this.weatherOverride === "clear" || this.weatherOverride === "cloudy" || this.weatherOverride === "rain") return false;
    return this.mode === "night";
  }

  setMode(mode) {
    if (!WALLPAPERS[mode]) return;
    this.mode = mode;
    if (this.isStormingNow() && !this.reducedMotion) {
      // Trigger a memorable welcome lightning flash shortly after switching to Night!
      this.lightning.nextAt = performance.now() + 1800;
    } else {
      this.lightning.active = false;
      this.lightning.flashAlpha = 0;
    }
    this.renderFrame(performance.now());
  }

  start() {
    if (this.reducedMotion) {
      this.stop();
      this.renderFrame(performance.now());
      return;
    }
    if (this.rafId) return;
    this.lastTime = performance.now();
    const tick = (now) => {
      if (this.reducedMotion) {
        this.rafId = null;
        return;
      }
      const dt = Math.min((now - this.lastTime) / 1000, 0.08);
      this.lastTime = now;

      // Save 100% CPU when Professional Mode covers the OS desktop!
      if (!document.body.classList.contains("is-doc-mode")) {
        this.update(dt, now);
        const t0 = performance.now();
        this.renderFrame(now);
        const elapsed = performance.now() - t0;
        this.frameMs = this.frameMs * 0.9 + elapsed * 0.1;
        if (this.onTelemetry && Math.floor(now / 1500) !== Math.floor((now - dt * 1000) / 1500)) {
          this.onTelemetry(this.frameMs);
        }
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  update(dt, now) {
    // Damped cursor parallax
    const ease = Math.min(1, dt * 4.5);
    this.ptrX += (this.targetPtrX - this.ptrX) * ease;
    this.ptrY += (this.targetPtrY - this.ptrY) * ease;

    // Clouds drift faster in storm Night mode!
    const cloudMult = this.mode === "night" ? 2.4 : 1.0;
    for (const c of this.clouds) {
      c.x += c.speed * cloudMult * dt;
      if (c.x > 1.18) c.x = -0.22;
    }

    if (this.mode === "day") {
      // Hero swallows + Mid & Far flocks
      for (const b of this.heroBirds) {
        b.x += b.vx * dt;
        b.phase += dt * 7.2;
        if (b.dir > 0 && b.x > 1.09) b.x = -0.08;
        if (b.dir < 0 && b.x < -0.09) b.x = 1.08;
      }
      for (const b of this.midBirds) {
        b.x += b.vx * dt;
        b.phase += dt * 6.4;
        if (b.vx > 0 && b.x > 1.06) b.x = -0.06;
        if (b.vx < 0 && b.x < -0.06) b.x = 1.06;
      }
      for (const b of this.farBirds) {
        b.x += b.vx * dt;
        b.phase += dt * 5.0;
        if (b.x > 1.06) b.x = -0.05;
      }
      for (let i = this.extraBirds.length - 1; i >= 0; i--) {
        const b = this.extraBirds[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vy *= 0.985;
        b.phase += dt * 9.0;
        b.life -= dt;
        if (b.life <= 0 || b.x < -0.15 || b.x > 1.15 || b.y < -0.15) {
          this.extraBirds.splice(i, 1);
        }
      }

      // Hot-air balloon gentle bob & drift
      this.balloon.phase += dt * 1.1;
      this.balloon.x -= this.balloon.speed * dt;
      if (this.balloon.x < -0.06) this.balloon.x = 1.06;

      // Fluttering butterflies
      for (const bf of this.butterflies) {
        bf.phase += dt * 8.5;
        bf.x += bf.vx * dt;
        if (bf.x > 0.98) { bf.x = 0.98; bf.vx = -Math.abs(bf.vx); }
        if (bf.x < 0.02) { bf.x = 0.02; bf.vx = Math.abs(bf.vx); }
      }

      // Wind-swept dandelion seeds & meadow petals (with subtle cursor breeze!)
      for (const pt of this.petals) {
        pt.phase += dt * 2.2;
        pt.x += (pt.vx + this.ptrX * 0.008) * dt;
        pt.y += (pt.vy + Math.sin(pt.phase) * 0.006) * dt;
        if (pt.x > 1.04) pt.x = -0.04;
        if (pt.y > 1.02) { pt.y = 0.42 + Math.random() * 0.25; pt.x = Math.random(); }
      }
    } else if (this.mode === "dusk") {
      // Homing dusk birds gliding across glowing horizon
      for (const b of this.midBirds) {
        b.x += Math.abs(b.vx) * 0.85 * dt;
        b.phase += dt * 5.8;
        if (b.x > 1.06) b.x = -0.06;
      }

      // Bandung Valley Sunset Express Train + Animated 4-Frame Steam Puffs!
      this.train.x += this.train.speed * dt;
      if (this.train.x > 1.24) this.train.x = -0.22;
      this.train.steamTimer += dt;
      if (this.train.steamTimer > 0.22 && this.train.x > -0.02 && this.train.x < 1.02) {
        this.train.steamTimer = 0;
        this.steamPuffs.push({
          x: this.train.x + 0.088, // right above front locomotive chimney!
          y: this.train.y - 0.012,
          age: 0,
          maxAge: 1.9,
        });
      }
      for (let i = this.steamPuffs.length - 1; i >= 0; i--) {
        const sp = this.steamPuffs[i];
        sp.age += dt;
        sp.y -= 0.016 * dt;
        sp.x -= 0.006 * dt;
        if (sp.age >= sp.maxAge) this.steamPuffs.splice(i, 1);
      }

      // Ascending glowing sky lanterns
      for (let i = this.lanterns.length - 1; i >= 0; i--) {
        const l = this.lanterns[i];
        l.phase += dt * 1.4;
        l.y += l.vy * dt;
        l.x += Math.sin(l.phase) * 0.004 * dt;
        if (l.y < -0.08) {
          if (l.custom) {
            this.lanterns.splice(i, 1);
          } else {
            l.y = 1.04;
            l.x = 0.06 + Math.random() * 0.88;
          }
        }
      }

      // Valley fireflies
      for (const ff of this.fireflies) {
        ff.x += ff.vx * dt;
        if (ff.x < 0.02) ff.x = 0.98;
        if (ff.x > 0.98) ff.x = 0.02;
      }
    }

    // Rain / Monsoon precipitation engine (runs in Night default OR whenever Bandung live weather is rain/storm!)
    if (this.isRainingNow()) {
      this.scanCollisionSurfaces(now);

      const t = now * 0.001;
      const isDayRain = this.mode !== "night";
      const isLightRain = this.weatherOverride === "rain" && isDayRain;
      const speedMult = isLightRain ? 0.88 : 1.0;
      const windX = (isLightRain ? -0.18 : -0.24) - Math.sin(t * 0.42) * 0.06;

      const stepRain = (drops, canSplash, splashProb) => {
        for (const d of drops) {
          const prevY = d.y * this.h;
          d.y += d.speed * speedMult * dt;
          d.x += windX * d.speed * speedMult * dt;
          const curX = d.x * this.w;
          const curY = d.y * this.h;

          // Real collision splash against open OS window rooftops & bottom dock!
          if (canSplash && this.splashes.length < 36) {
            for (const s of this.surfaces) {
              if (prevY <= s.y && curY >= s.y && curX >= s.x1 + 4 && curX <= s.x2 - 4) {
                if (Math.random() < splashProb) {
                  this.splashes.push({ x: curX, y: s.y, age: 0, maxAge: 0.24 });
                  d.y = -Math.random() * 0.12;
                  d.x = Math.random() * 1.25;
                  break;
                }
              }
            }
          }

          if (d.y > 0.965) {
            if (canSplash && Math.random() < (isLightRain ? 0.34 : 0.42) && this.ripples.length < 24) {
              this.ripples.push({
                x: curX,
                y: this.h * (0.945 + Math.random() * 0.048),
                age: 0,
                maxAge: 0.52,
              });
              if (this.splashes.length < 38) {
                this.splashes.push({ x: curX, y: this.h * 0.96, age: 0, maxAge: 0.22 });
              }
            }
            d.y = -0.06 - Math.random() * 0.14;
            d.x = Math.random() * 1.32;
          }
          if (d.x < -0.15) d.x += 1.30;
        }
      };

      stepRain(this.rainFar, false, 0);
      stepRain(this.rainMid, true, isLightRain ? 0.26 : 0.28);
      stepRain(this.rainNear, true, isLightRain ? 0.44 : 0.55);

      for (let i = this.splashes.length - 1; i >= 0; i--) {
        this.splashes[i].age += dt;
        if (this.splashes[i].age >= this.splashes[i].maxAge) this.splashes.splice(i, 1);
      }
      for (let i = this.ripples.length - 1; i >= 0; i--) {
        this.ripples[i].age += dt;
        if (this.ripples[i].age >= this.ripples[i].maxAge) this.ripples.splice(i, 1);
      }
    }

    if (this.mode === "night") {
      // Drifting valley mist
      for (const m of this.mist) {
        m.x += m.speed * dt;
        if (m.x > 1.15) m.x = -m.w - 0.1;
      }
    }

    // Forked pixel lightning timer & double-flicker envelope (Night monsoon or live thunderstorm!)
    if (this.isStormingNow()) {
      if (!this.lightning.active && now >= this.lightning.nextAt) {
        this.spawnLightning(0.14 + Math.random() * 0.72, now);
      } else if (this.lightning.active) {
        this.lightning.age += dt;
        const p = this.lightning.age / this.lightning.duration;
        if (p >= 1) {
          this.lightning.active = false;
          this.lightning.flashAlpha = 0;
        } else if (p < 0.10) {
          this.lightning.flashAlpha = 1.0;
        } else if (p < 0.20) {
          this.lightning.flashAlpha = 0.22;
        } else if (p < 0.36) {
          this.lightning.flashAlpha = 0.92;
        } else {
          this.lightning.flashAlpha = Math.max(0, 1 - (p - 0.36) / 0.64) * 0.55;
        }
      }
    }
  }

  snap(v) {
    const p = this.pixelScale;
    return Math.floor(v / p) * p;
  }

  drawSprite(grid, x, y, palette, scale = 1, flipX = false, alpha = 1) {
    const ctx = this.ctx;
    const p = this.pixelScale * scale;
    const sx = this.snap(x);
    const sy = this.snap(y);
    const cols = grid[0].length;
    if (alpha < 1) {
      ctx.save();
      ctx.globalAlpha = alpha;
    }
    for (let r = 0; r < grid.length; r++) {
      const row = grid[r];
      for (let c = 0; c < cols; c++) {
        const ch = row[flipX ? cols - 1 - c : c];
        if (ch === ".") continue;
        const color = palette[ch];
        if (!color) continue;
        ctx.fillStyle = color;
        ctx.fillRect(sx + c * p, sy + r * p, p, p);
      }
    }
    if (alpha < 1) ctx.restore();
  }

  drawPixelLine(x1, y1, x2, y2, color, thick = 1, alpha = 1) {
    const ctx = this.ctx;
    const p = this.pixelScale;
    let ix1 = Math.floor(x1 / p);
    let iy1 = Math.floor(y1 / p);
    const ix2 = Math.floor(x2 / p);
    const iy2 = Math.floor(y2 / p);
    const dx = Math.abs(ix2 - ix1);
    const dy = Math.abs(iy2 - iy1);
    const sx = ix1 < ix2 ? 1 : -1;
    const sy = iy1 < iy2 ? 1 : -1;
    let err = dx - dy;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    const sz = p * thick;
    let guard = 0;
    while (guard++ < 160) {
      ctx.fillRect(ix1 * p, iy1 * p, sz, p);
      if (ix1 === ix2 && iy1 === iy2) break;
      const e2 = err * 2;
      if (e2 > -dy) { err -= dy; ix1 += sx; }
      if (e2 < dx)  { err += dx; iy1 += sy; }
    }
    ctx.restore();
  }

  drawRainSplash(s) {
    const ctx = this.ctx;
    const p = this.pixelScale;
    const sx = this.snap(s.x);
    const sy = this.snap(s.y);
    const frame = Math.min(3, Math.floor((s.age / s.maxAge) * 4));
    ctx.fillStyle = frame <= 1 ? "rgba(224, 242, 254, 0.90)" : "rgba(147, 197, 253, 0.55)";
    if (frame === 0) {
      ctx.fillRect(sx - p, sy - p, p * 3, p);
    } else if (frame === 1) {
      ctx.fillRect(sx - p * 2, sy - p * 2, p, p);
      ctx.fillRect(sx, sy - p * 3, p, p);
      ctx.fillRect(sx + p * 2, sy - p * 2, p, p);
    } else if (frame === 2) {
      ctx.fillRect(sx - p * 3, sy - p * 2, p, p);
      ctx.fillRect(sx + p * 3, sy - p * 2, p, p);
    } else {
      ctx.fillRect(sx - p * 4, sy - p, p, p);
      ctx.fillRect(sx + p * 4, sy - p, p, p);
    }
  }

  drawPuddleRipple(rp) {
    const ctx = this.ctx;
    const p = this.pixelScale;
    const thin = Math.max(1, Math.floor(p * 0.55));
    const sx = this.snap(rp.x);
    const sy = this.snap(rp.y);
    const prog = rp.age / rp.maxAge;
    const rad = Math.floor(1 + prog * 7);
    const a = Math.max(0, (1 - prog) * 0.62);
    ctx.fillStyle = `rgba(186, 230, 253, ${a.toFixed(2)})`;
    // Razor-delicate flat isometric pixel water ring (1041uuu / Kingdom style!)
    ctx.fillRect(sx - rad * p, sy, p, thin);
    ctx.fillRect(sx + rad * p, sy, p, thin);
    if (rad >= 2) {
      const span = (rad * 2 - 1) * p;
      ctx.fillRect(sx - (rad - 1) * p, sy - thin * 2, span, thin);
      ctx.fillRect(sx - (rad - 1) * p, sy + thin * 2, span, thin);
    }
  }

  renderFrame(now) {
    const ctx = this.ctx;
    const w = this.w;
    const h = this.h;
    const img = this.images[this.mode];

    if (!this.ready[this.mode]) {
      const bg = this.mode === "day" ? "#A6CBEB" : this.mode === "dusk" ? "#4F3F6B" : "#111827";
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      return;
    }

    // Subtle cursor-reactive parallax on base artwork (bleed margin so edges never reveal gaps)
    const bleed = this.reducedMotion ? 0 : 12;
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const viewRatio = (w + bleed * 2) / (h + bleed * 2);
    let dw, dh, dx, dy;
    if (viewRatio > imgRatio) {
      dw = w + bleed * 2;
      dh = dw / imgRatio;
      dx = -bleed;
      dy = (h - dh) * 0.52;
    } else {
      dh = h + bleed * 2;
      dw = dh * imgRatio;
      dx = (w - dw) * 0.5;
      dy = -bleed;
    }
    const pxOff = this.reducedMotion ? 0 : -this.ptrX * 6;
    const pyOff = this.reducedMotion ? 0 : -this.ptrY * 4;

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, Math.floor(dx + pxOff), Math.floor(dy + pyOff), Math.ceil(dw), Math.ceil(dh));

    // When animations are paused / reduced motion is active, keep the tranquil still pixel artwork
    // cleanly rendered with zero frozen particles, zero raindrops, and 0% CPU overhead.
    if (this.reducedMotion) {
      if (this.mode === "night") {
        ctx.fillStyle = "rgba(8, 13, 25, 0.18)";
        ctx.fillRect(0, 0, w, h);
      }
      return;
    }

    const t = now * 0.001;
    const p = this.pixelScale;

    // =====================================================================
    // WORLD 1: DAY — BANDUNG MORNING MEADOW (OR LIVE RAINY BANDUNG!)
    // =====================================================================
    if (this.mode === "day") {
      const dayRain = this.isRainingNow();
      const dayCloudy = this.weatherOverride === "cloudy" || dayRain;

      // 1. Soft diagonal sunlit pixel god-rays (suppressed during live rain/overcast!)
      if (!dayCloudy) {
        ctx.save();
        for (let i = 0; i < 3; i++) {
          const beamX = (0.06 + i * 0.24 + Math.sin(t * 0.22 + i) * 0.03) * w;
          const beamW = (44 + i * 16);
          ctx.fillStyle = "rgba(255, 252, 224, 0.06)";
          ctx.beginPath();
          ctx.moveTo(beamX, 0);
          ctx.lineTo(beamX + beamW, 0);
          ctx.lineTo(beamX + beamW + h * 0.42, h);
          ctx.lineTo(beamX + h * 0.42, h);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // 2. Shaded pixel clouds (switch to heavy moody rain-cloud palette during live Bandung rain!)
      const dayCloudPal = dayRain
        ? { T: "#64748B", M: "#475569", S: "#334155" }
        : { T: "#FFFFFF", M: "#FAF6EB", S: "#CBE0F2" };
      for (const c of this.clouds) {
        const cx = c.x * w - this.ptrX * 14 * c.depth;
        const cy = c.y * h - this.ptrY * 8 * c.depth;
        this.drawSprite(CLOUD_SPRITES[c.kind], cx, cy, dayCloudPal, dayRain ? c.scale * 1.15 : c.scale, false, dayRain ? 0.86 : c.alpha);
      }

      // Fair-weather meadow life (tucks away realistically when Bandung is raining!)
      if (!dayRain) {
        // 3. Far sunlit hot-air balloon gently bobbing over the valley
        const balY = this.balloon.baseY * h + Math.sin(this.balloon.phase) * 7;
        const burnerGlow = Math.sin(t * 3.1) > 0.72 ? "#FEF08A" : "#FB923C";
        this.drawSprite(
          BALLOON_SPRITE,
          this.balloon.x * w - this.ptrX * 5,
          balY,
          { R: "#F97316", C: "#FEF3C7", B: "#C2410C", K: "#475569", G: burnerGlow },
          1,
          false,
          0.92
        );

        // 4. Distant gliding silhouette birds (Tier 3)
        ctx.fillStyle = "rgba(44, 72, 92, 0.55)";
        for (const b of this.farBirds) {
          const bx = this.snap(b.x * w - this.ptrX * 4);
          const by = this.snap(b.y * h + Math.sin(b.phase * 0.6) * 3);
          const up = Math.sin(b.phase) > 0;
          ctx.fillRect(bx, by, p, p);
          ctx.fillRect(bx - p * 2, up ? by - p : by + p, p * 2, p);
          ctx.fillRect(bx + p, up ? by - p : by + p, p * 2, p);
        }

        // 5. Mid-distance 4-frame flock (Tier 2)
        const midBirdPal = { W: "#F8FAFC", M: "#47627A", D: "#1E3347" };
        for (const b of this.midBirds) {
          const frame = Math.floor(Math.abs(b.phase)) % BIRD_MID_FRAMES.length;
          const bx = b.x * w - this.ptrX * 10;
          const by = b.y * h + Math.sin(b.phase * 0.5) * 4;
          this.drawSprite(BIRD_MID_FRAMES[frame], bx, by, midBirdPal, 1, b.vx < 0, 0.88);
        }

        // 6. Hero 6-Frame Pixel Swallows & Egrets (Tier 1)
        const heroBirdPal = { W: "#FFFFFF", M: "#334E68", D: "#162636" };
        const allHeroes = [...this.heroBirds, ...this.extraBirds];
        for (const b of allHeroes) {
          const frame = Math.floor(Math.abs(b.phase)) % BIRD_HERO_FRAMES.length;
          const bx = b.x * w - this.ptrX * 18;
          const by = b.y * h + Math.sin(b.phase * 0.35) * (b.bobAmp || 5);
          this.drawSprite(BIRD_HERO_FRAMES[frame], bx, by, heroBirdPal, 1, b.dir < 0, 0.96);
        }

        // 7. Fluttering 2-frame meadow pixel butterflies
        for (const bf of this.butterflies) {
          const frame = Math.floor(Math.abs(bf.phase)) % BUTTERFLY_FRAMES.length;
          const bx = bf.x * w - this.ptrX * 22;
          const by = bf.y * h + Math.sin(bf.phase * 0.45) * 8;
          this.drawSprite(
            BUTTERFLY_FRAMES[frame],
            bx,
            by,
            { W: bf.accent, M: bf.col, D: "#1E293B" },
            1,
            bf.vx < 0,
            0.95
          );
        }

        // 8. Wind-carried sunlit petals & dandelion seeds
        for (const pt of this.petals) {
          const px = this.snap(pt.x * w - this.ptrX * 24);
          const py = this.snap(pt.y * h + Math.sin(pt.phase) * 5);
          if (pt.kind === 0) {
            ctx.fillStyle = "rgba(255, 255, 245, 0.85)";
            ctx.fillRect(px, py, p, p);
            ctx.fillStyle = "rgba(255, 255, 245, 0.45)";
            ctx.fillRect(px - p, py - p, p, p);
          } else if (pt.kind === 1) {
            ctx.fillStyle = "rgba(255, 226, 232, 0.82)";
            ctx.fillRect(px, py, p * 2, p);
          } else {
            const glow = 0.35 + 0.45 * Math.abs(Math.sin(t + pt.phase));
            ctx.fillStyle = `rgba(255, 250, 210, ${glow.toFixed(2)})`;
            ctx.fillRect(px, py, p, p);
          }
        }
      }

    // =====================================================================
    // WORLD 2: DUSK — GOLDEN HOUR TERRACES, SUNSET EXPRESS & SKY LANTERNS
    // =====================================================================
    } else if (this.mode === "dusk") {
      const duskRain = this.isRainingNow();

      // 1. Twinkling early evening zenith stars (hidden behind overcast rain clouds)
      if (!duskRain) {
        for (let i = 0; i < 24; i++) {
          const s = this.stars[i];
          if (s.y > 0.26) continue;
          const a = 0.20 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
          ctx.fillStyle = `rgba(255, 236, 212, ${a.toFixed(2)})`;
          ctx.fillRect(this.snap(s.x * w), this.snap(s.y * h), p, p);
        }
      }

      // 2. Dusk clouds (stormy plum-slate clouds during live rain, coral-peach on clear sunset)
      const duskCloudPal = duskRain
        ? { T: "#463757", M: "#2E243D", S: "#1E162B" }
        : { T: "#764E78", M: "#C96E78", S: "#FFC28F" };
      for (const c of this.clouds) {
        const cx = c.x * w - this.ptrX * 14 * c.depth;
        const cy = c.y * h - this.ptrY * 8 * c.depth;
        this.drawSprite(CLOUD_SPRITES[c.kind], cx, cy, duskCloudPal, duskRain ? c.scale * 1.15 : c.scale, false, duskRain ? 0.88 : c.alpha * 0.95);
      }

      // 3. Silhouetted homing dusk bird flock (fair-weather only)
      if (!duskRain) {
        const duskBirdPal = { W: "#F59E7B", M: "#3A2040", D: "#211129" };
        for (let i = 0; i < 5; i++) {
          const b = this.midBirds[i];
          const frame = Math.floor(Math.abs(b.phase)) % BIRD_MID_FRAMES.length;
          this.drawSprite(
            BIRD_MID_FRAMES[frame],
            b.x * w - this.ptrX * 10,
            (0.24 + (i % 3) * 0.04) * h + Math.sin(b.phase * 0.5) * 4,
            duskBirdPal,
            1,
            false,
            0.90
          );
        }
      }

      // 4. Miniature Bandung Mountain Express Pixel Train + Rising 4-Frame Steam Puffs!
      const tx = this.snap(this.train.x * w - this.ptrX * 8);
      const ty = this.snap(this.train.y * h - this.ptrY * 3);
      // Subtle silhouetted rail track across the lower ridge
      ctx.fillStyle = "rgba(26, 16, 36, 0.55)";
      ctx.fillRect(0, ty + p * 3, w, p);
      ctx.fillStyle = "rgba(245, 168, 128, 0.22)";
      ctx.fillRect(0, ty + p * 3, w, Math.max(1, Math.floor(p * 0.4)));
      const carW = p * 8;
      const carGap = p;
      // Draw rising animated steam puffs first
      for (const sp of this.steamPuffs) {
        const prog = sp.age / sp.maxAge;
        const sx = this.snap(sp.x * w - this.ptrX * 8);
        const sy = this.snap(sp.y * h - this.ptrY * 3);
        const a = Math.max(0, (1 - prog) * 0.72);
        ctx.fillStyle = prog < 0.4 ? `rgba(255, 232, 206, ${a.toFixed(2)})` : `rgba(224, 174, 190, ${a.toFixed(2)})`;
        const rad = prog < 0.35 ? 2 : prog < 0.7 ? 3 : 4;
        ctx.fillRect(sx, sy, p * rad, p * 2);
      }
      // Draw 4 glowing passenger coaches + front locomotive
      for (let c = 0; c < this.train.cars; c++) {
        const cx = tx + c * (carW + carGap);
        const isLoco = c === this.train.cars - 1;
        // Soft warm amber reflection on ground beneath lit windows
        ctx.fillStyle = "rgba(254, 215, 102, 0.16)";
        ctx.fillRect(cx, ty + p * 3, carW, p * 2);
        // Dark plum-iron train body
        ctx.fillStyle = "#1F1329";
        ctx.fillRect(cx, ty, carW, p * 3);
        // Sunlit sunset-coral roof rim
        ctx.fillStyle = "#D46E78";
        ctx.fillRect(cx, ty, carW, p);
        if (isLoco) {
          // Chimney + glowing warm amber headlight cone!
          ctx.fillStyle = "#190E22";
          ctx.fillRect(cx + p * 5, ty - p * 2, p, p * 2);
          ctx.fillStyle = "#FEF08A";
          ctx.fillRect(cx + carW, ty + p, p, p);
          ctx.fillStyle = "rgba(254, 240, 138, 0.30)";
          ctx.fillRect(cx + carW + p, ty + p, p * 5, p);
          ctx.fillRect(cx + carW + p * 3, ty, p * 4, p * 3);
        } else {
          // Warm glowing passenger windows
          ctx.fillStyle = "#FDE047";
          ctx.fillRect(cx + p, ty + p, p, p);
          ctx.fillRect(cx + p * 3, ty + p, p, p);
          ctx.fillRect(cx + p * 5, ty + p, p, p);
          ctx.fillRect(cx + p * 7, ty + p, p, p);
        }
      }

      // 5. Ascending Glowing Pixel Sky Lanterns & Fireflies (fair-weather twilight only)
      if (!duskRain) {
        const lanternPal = { R: "#F97316", W: "#FEF08A", Y: "#FFFFFF", G: "#EA580C" };
        for (const l of this.lanterns) {
          const lx = this.snap(l.x * w - this.ptrX * 16);
          const ly = this.snap(l.y * h);
          const glowPulse = 0.14 + 0.08 * Math.sin(t * 2.8 + l.phase);
          ctx.fillStyle = `rgba(255, 196, 108, ${glowPulse.toFixed(2)})`;
          ctx.fillRect(lx - p * 2, ly - p, p * 9, p * 8);
          this.drawSprite(LANTERN_SPRITE, lx, ly, lanternPal, 1, false, 0.94);
        }

        for (const ff of this.fireflies) {
          const glow = 0.25 + 0.72 * (0.5 + 0.5 * Math.sin(t * 2.1 + ff.phase));
          const fx = this.snap(ff.x * w - this.ptrX * 20);
          const fy = this.snap((ff.y + Math.sin(t * 1.1 + ff.phase) * ff.ampY) * h);
          ctx.fillStyle = `rgba(255, 220, 120, ${(glow * 0.35).toFixed(2)})`;
          ctx.fillRect(fx - p, fy - p, p * 3, p * 3);
          ctx.fillStyle = `rgba(255, 245, 180, ${glow.toFixed(2)})`;
          ctx.fillRect(fx, fy, p, p);
        }
      }

    // =====================================================================
    // WORLD 3: NIGHT — BANDUNG MIDNIGHT SKY (MONSOON RAIN OR CLEAR SYNC)
    // =====================================================================
    } else {
      const raining = this.isRainingNow();
      const flash = this.lightning.active ? this.lightning.flashAlpha : 0;

      // 1. Night mood overlay & twinkling stars (more stars visible when synced to Clear Bandung night!)
      ctx.fillStyle = raining ? "rgba(8, 13, 25, 0.26)" : "rgba(8, 13, 25, 0.14)";
      ctx.fillRect(0, 0, w, h);

      const starLimit = raining ? 20 : this.stars.length;
      const starYCap = raining ? 0.18 : 0.42;
      for (let i = 0; i < starLimit; i++) {
        const s = this.stars[i];
        if (s.y > starYCap) continue;
        const a = (raining ? 0.12 : 0.24) + (raining ? 0.35 : 0.65) * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
        ctx.fillStyle = `rgba(186, 224, 255, ${a.toFixed(2)})`;
        ctx.fillRect(this.snap(s.x * w), this.snap(s.y * h), p * s.size, p * s.size);
      }

      // 2. Forked Pixel Lightning Bolt (only when storming!)
      if (this.lightning.active && flash > 0.08) {
        ctx.fillStyle = `rgba(165, 200, 255, ${(flash * 0.14).toFixed(3)})`;
        ctx.fillRect(0, 0, w, h * 0.65);

        const ox = this.snap(this.lightning.originX * w);
        ctx.fillStyle = `rgba(186, 224, 255, ${(flash * 0.28).toFixed(3)})`;
        ctx.fillRect(ox - p * 18, p * 2, p * 36, p * 12);
        ctx.fillStyle = `rgba(224, 242, 254, ${(flash * 0.32).toFixed(3)})`;
        ctx.fillRect(ox - p * 9, p * 4, p * 18, p * 7);

        for (const seg of this.lightning.segments) {
          this.drawPixelLine(seg.x1 * w, seg.y1 * h, seg.x2 * w, seg.y2 * h, "#60A5FA", seg.thick + 1, flash * 0.45);
          this.drawPixelLine(seg.x1 * w, seg.y1 * h, seg.x2 * w, seg.y2 * h, "#F0F9FF", seg.thick, flash * 0.96);
        }
      }

      // 3. Clouds (heavy storm clouds when raining, softer clouds when cloudy/clear)
      if (this.weatherOverride !== "clear") {
        const stormPal = flash > 0.25
          ? { T: "#1B263F", M: "#31456E", S: "#A5C8FF" }
          : { T: "#0E1526", M: "#1A253D", S: "#2B3B5E" };
        for (const c of this.clouds) {
          const cx = c.x * w - this.ptrX * 14 * c.depth;
          const cy = (c.y * 0.72) * h - this.ptrY * 6 * c.depth;
          this.drawSprite(CLOUD_SPRITES[c.kind], cx, cy, stormPal, 2, false, raining ? 0.72 : 0.44);
        }
      }

      // 4. Drifting Valley Mist Bands between volcanic ridges
      for (const m of this.mist) {
        const mx = this.snap(m.x * w - this.ptrX * 10);
        const my = this.snap(m.y * h);
        const mw = this.snap(m.w * w);
        ctx.fillStyle = `rgba(148, 178, 214, ${(m.alpha + flash * 0.06).toFixed(3)})`;
        ctx.fillRect(mx, my, mw, p * 4);
        ctx.fillRect(mx + p * 6, my - p * 2, mw - p * 12, p * 2);
      }

      // 5. Shimmering Distant Bandung Basin Lights
      for (let i = 0; i < 16; i++) {
        const ff = this.fireflies[i];
        const flicker = 0.28 + 0.58 * (0.5 + 0.5 * Math.sin(t * 1.8 + ff.phase));
        const lx = this.snap((0.20 + ff.x * 0.60) * w - this.ptrX * 6);
        const ly = this.snap((0.68 + (ff.y - 0.58) * 0.55) * h);
        ctx.fillStyle = `rgba(255, 206, 120, ${flicker.toFixed(2)})`;
        ctx.fillRect(lx, ly, p, p);
      }

      if (raining) {
        // 6. Rain-Slicked Bottom Water Puddle Strip & Shimmering Reflections
        const puddleTop = this.snap(h * 0.935);
        ctx.fillStyle = "rgba(8, 14, 28, 0.52)";
        ctx.fillRect(0, puddleTop, w, h - puddleTop);
        ctx.fillStyle = flash > 0.25 ? "rgba(186, 224, 255, 0.28)" : "rgba(100, 140, 196, 0.18)";
        ctx.fillRect(0, puddleTop, w, p);
        for (let i = 0; i < 14; i++) {
          const rx = this.snap(((i * 73 + 17) % 94 + 3) / 100 * w + Math.sin(t * 3 + i) * 3);
          const ry = this.snap(puddleTop + p * (2 + (i % 4)));
          const rw = p * (3 + (i % 3) * 2);
          const col = i % 3 === 0 ? "rgba(255, 210, 125, 0.24)" : "rgba(125, 196, 255, 0.22)";
          ctx.fillStyle = col;
          ctx.fillRect(rx, ry, rw, p);
        }
      }
    }

    // Live Rain & Splash Overlay (Night monsoon OR Day/Dusk synced to real Bandung rain/storm!)
    if (this.isRainingNow()) {
      const isDayRain = this.mode !== "night";
      const isLightRain = this.weatherOverride === "rain" && isDayRain;
      const flash = this.lightning.active ? this.lightning.flashAlpha : 0;

      if (isDayRain) {
        // Moody overcast rain veil + wet puddle strip so daytime Bandung rain is unmistakable!
        ctx.fillStyle = this.weatherOverride === "storm"
          ? "rgba(20, 32, 54, 0.44)"
          : "rgba(30, 48, 72, 0.32)";
        ctx.fillRect(0, 0, w, h);

        // Daytime thunderstorm lightning bolt if storming
        if (this.lightning.active && flash > 0.08) {
          ctx.fillStyle = `rgba(210, 232, 255, ${(flash * 0.22).toFixed(3)})`;
          ctx.fillRect(0, 0, w, h * 0.65);
          for (const seg of this.lightning.segments) {
            this.drawPixelLine(seg.x1 * w, seg.y1 * h, seg.x2 * w, seg.y2 * h, "#93C5FD", seg.thick + 1, flash * 0.5);
            this.drawPixelLine(seg.x1 * w, seg.y1 * h, seg.x2 * w, seg.y2 * h, "#FFFFFF", seg.thick, flash * 0.96);
          }
        }
      }

      const windSlope = (isLightRain ? -0.18 : -0.24) - Math.sin(t * 0.42) * 0.06;
      const drawRainLayer = (drops, tailColor, tipColor, alpha, pMult, widthPx) => {
        ctx.globalAlpha = alpha;
        for (const d of drops) {
          const rx = this.snap(d.x * w - this.ptrX * 16 * pMult);
          const ry = this.snap(d.y * h);
          const steps = isLightRain ? Math.max(5, Math.floor(d.len * 0.85)) : d.len;
          ctx.fillStyle = tailColor;
          for (let k = 0; k < steps - 1; k++) {
            const ox = Math.round(k * windSlope) * p;
            ctx.fillRect(rx + ox, ry + k * p, widthPx, p);
          }
          const tipOx = Math.round((steps - 1) * windSlope) * p;
          ctx.fillStyle = tipColor;
          ctx.fillRect(rx + tipOx, ry + (steps - 1) * p, widthPx, p);
        }
      };

      const thinW = Math.max(1, p - 1);
      ctx.save();
      if (isDayRain) {
        drawRainLayer(this.rainFar,  "#64748B", "#CBD5E1", 0.34, 0.3, thinW);
        drawRainLayer(this.rainMid,  "#CBD5E1", "#F8FAFC", 0.66, 0.7, thinW);
        drawRainLayer(this.rainNear, "#E2E8F0", "#FFFFFF", 0.88, 1.15, p);
      } else {
        drawRainLayer(this.rainFar,  "#64748B", "#94A3B8", 0.26, 0.3, thinW);
        drawRainLayer(this.rainMid,  "#60A5FA", "#BAE6FD", 0.56 + flash * 0.14, 0.7, thinW);
        drawRainLayer(this.rainNear, "#93C5FD", "#F0F9FF", 0.84 + flash * 0.14, 1.15, p);
      }
      ctx.restore();

      for (const s of this.splashes) this.drawRainSplash(s);
      for (const rp of this.ripples) this.drawPuddleRipple(rp);
    }
  }
}
