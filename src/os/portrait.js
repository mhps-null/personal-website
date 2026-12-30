// Portrait image engine
// Draws Haris's real photo (/assets/haris.webp) onto a canvas using pure HTML5 2D Canvas.

export class PortraitEngine {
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

  render(canvas) {
    if (!canvas) return;
    if (!this.loaded) {
      this.waiters.push(() => this.render(canvas));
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

    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.img, sx, sy, minSide, minSide, 0, 0, size, size);
  }
}
