// Real-Time Bit-Depth & 4x4 Ordered Bayer Dither Portrait Engine
// Operates directly on Haris's real photo (/assets/haris.webp) using pure HTML5 2D Canvas.

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

const GB_PALETTE = [
  [15, 56, 15],
  [48, 98, 48],
  [139, 172, 15],
  [196, 214, 132],
];

export const PORTRAIT_MODES = [
  { id: "real", label: "Real", meta: "24-bit RGB · Native" },
  { id: "8bit", label: "8-Bit", meta: "64-Color · 64×64 Grid" },
  { id: "gb", label: "Game Boy", meta: "4-Tone DMG · Bayer 4×4" },
  { id: "1bit", label: "1-Bit", meta: "Mac Plus 1-Bit · Ordered Dither" },
];

export class PixelPortraitEngine {
  constructor(src) {
    this.src = src;
    this.img = new Image();
    this.loaded = false;
    this.img.onload = () => {
      this.loaded = true;
      for (const cb of this.waiters) cb();
      this.waiters = [];
    };
    this.waiters = [];
    this.img.src = src;
  }

  render(canvas, mode = "real") {
    if (!canvas) return;
    if (!this.loaded) {
      this.waiters.push(() => this.render(canvas, mode));
      return;
    }

    const size = 240;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");

    // Center-crop square source
    const minSide = Math.min(this.img.naturalWidth, this.img.naturalHeight);
    const sx = (this.img.naturalWidth - minSide) / 2;
    const sy = Math.max(0, (this.img.naturalHeight - minSide) * 0.25);

    if (mode === "real") {
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(this.img, sx, sy, minSide, minSide, 0, 0, size, size);
      return;
    }

    const res = mode === "8bit" ? 64 : mode === "gb" ? 80 : 96;
    const off = document.createElement("canvas");
    off.width = res;
    off.height = res;
    const octx = off.getContext("2d");
    octx.imageSmoothingEnabled = true;
    octx.drawImage(this.img, sx, sy, minSide, minSide, 0, 0, res, res);

    const imgData = octx.getImageData(0, 0, res, res);
    const data = imgData.data;

    for (let y = 0; y < res; y++) {
      for (let x = 0; x < res; x++) {
        const idx = (y * res + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const bayer = (BAYER_4X4[y & 3][x & 3] + 0.5) / 16 - 0.5;

        if (mode === "8bit") {
          // 4 levels per channel + gentle Bayer dither = crisp 64-color 16-bit/8-bit posterization
          const quant = (v) => {
            const adj = Math.max(0, Math.min(255, v + bayer * 42));
            return Math.round(adj / 64) * 64;
          };
          data[idx] = Math.min(255, quant(r));
          data[idx + 1] = Math.min(255, quant(g));
          data[idx + 2] = Math.min(255, quant(b));
        } else if (mode === "gb") {
          // Luminance + 4x4 Bayer into authentic 4-tone Game Boy palette
          const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          const level = Math.max(0, Math.min(3, Math.floor((lum + bayer * 0.28) * 4)));
          const col = GB_PALETTE[level];
          data[idx] = col[0];
          data[idx + 1] = col[1];
          data[idx + 2] = col[2];
        } else if (mode === "1bit") {
          // Macintosh Plus 1-bit ordered dither with gentle midtone lift for facial clarity
          const rawLum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
          const lum = Math.pow(rawLum, 0.84);
          const lit = lum + bayer * 0.56 > 0.44;
          data[idx] = lit ? 248 : 23;
          data[idx + 1] = lit ? 246 : 26;
          data[idx + 2] = lit ? 240 : 31;
        }
      }
    }

    octx.putImageData(imgData, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, 0, 0, res, res, 0, 0, size, size);
  }
}
