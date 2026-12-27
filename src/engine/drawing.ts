import { PIXELS } from "./net";

/**
 * Turns a drawing into the format the network grew up with: the ink is scaled
 * to fit 20 x 20 and its centre of mass is placed in the middle of 28 x 28.
 * Returns null when there is no ink.
 */
export function normaliseDrawing(ink: ArrayLike<number>, size: number): Float32Array | null {
  let x0 = size, y0 = size, x1 = -1, y1 = -1;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (ink[y * size + x] > 0.1) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (x1 < 0) return null;
  const scale = Math.max(x1 - x0 + 1, y1 - y0 + 1) / 20;
  const w = Math.max(1, Math.round((x1 - x0 + 1) / scale)), h = Math.max(1, Math.round((y1 - y0 + 1) / scale));
  const small = new Float32Array(w * h);
  let mass = 0, mx = 0, my = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    // Average a 4 x 4 grid of samples under each output pixel.
    let sum = 0;
    for (let a = 0; a < 16; a++) {
      const sx = Math.min(size - 1, Math.floor(x0 + (x + ((a % 4) + 0.5) / 4) * scale));
      const sy = Math.min(size - 1, Math.floor(y0 + (y + (Math.floor(a / 4) + 0.5) / 4) * scale));
      sum += ink[sy * size + sx];
    }
    const v = (small[y * w + x] = sum / 16);
    mass += v; mx += v * x; my += v * y;
  }
  const out = new Float32Array(PIXELS);
  if (!mass) return null;
  const ox = Math.round(13.5 - mx / mass), oy = Math.round(13.5 - my / mass);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const tx = x + ox, ty = y + oy;
    if (tx >= 0 && tx < 28 && ty >= 0 && ty < 28) out[ty * 28 + tx] = small[y * w + x];
  }
  return out;
}
