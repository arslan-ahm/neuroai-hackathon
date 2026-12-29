import { SHEET, SIDE } from "../src/engine/net";

export const W = 460, H = 350;
const GAP = 15.5; // space between neighbouring dots

export interface BrainFile { count: number; position: Float32Array; index: Uint16Array; sheet: Float32Array }
export interface Layout { at: [number, number][]; faces: Float32Array }

/** The brain surface made by scripts/brain.py. */
export function openBrain(buf: ArrayBuffer): BrainFile {
  const [count, faces] = new Uint32Array(buf, 0, 2);
  let at = 8;
  const raw = new Int16Array(buf, at, count * 3); at += count * 6;
  const index = new Uint16Array(buf, at, faces * 3); at += faces * 6;
  const grid = new Uint16Array(buf, at, count * 2);
  const position = new Float32Array(count * 2);
  // Seen from the left side: front to back, and up.
  for (let i = 0; i < count; i++) { position[i * 2] = -raw[i * 3 + 1] / 32767; position[i * 2 + 1] = raw[i * 3 + 2] / 32767; }
  return { count, position, index, sheet: Float32Array.from(grid, (v) => (v === 65535 ? -1 : v / 3000)) };
}

/** Where each of the 400 cells sits on a flat side view of the brain. */
export function layOut(f: BrainFile): Layout {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let v = 0; v < f.count; v++) {
    const x = f.position[v * 2], y = f.position[v * 2 + 1];
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  const k = Math.min((W - 32) / (x1 - x0), (H - 32) / (y1 - y0));
  const X = (v: number) => W / 2 + (f.position[v * 2] - (x0 + x1) / 2) * k, Y = (v: number) => H / 2 - (f.position[v * 2 + 1] - (y0 + y1) / 2) * k;
  const sum = new Float64Array(SHEET * 3);
  for (let v = 0; v < f.count; v++) {
    if (f.sheet[v * 2] < 0) continue;
    const c = Math.min(SIDE - 1, Math.round(f.sheet[v * 2])), r = Math.min(SIDE - 1, Math.round(f.sheet[v * 2 + 1])), i = (r * SIDE + c) * 3;
    sum[i] += X(v); sum[i + 1] += Y(v); sum[i + 2]++;
  }
  const at = Array.from({ length: SHEET }, (_, i): [number, number] => {
    if (!sum[i * 3 + 2]) { // no surface point rounds to this cell, so take the nearest one
      let best = -1, near = Infinity;
      for (let v = 0; v < f.count; v++) { const d = f.sheet[v * 2] < 0 ? Infinity : Math.hypot(f.sheet[v * 2] - (i % SIDE), f.sheet[v * 2 + 1] - Math.floor(i / SIDE)); if (d < near) { near = d; best = v; } }
      if (best < 0) throw new Error("This brain file has no place for the cells");
      return [X(best) + (i % 3) * 0.1, Y(best) + (i % 5) * 0.1]; // never exactly on top of each other
    }
    return [sum[i * 3] / sum[i * 3 + 2], sum[i * 3 + 1] / sum[i * 3 + 2]];
  });
  // Push crowded cells apart so each one can be seen and hit.
  for (let pass = 0; pass < 60; pass++) for (let i = 0; i < SHEET; i++) for (let j = i + 1; j < SHEET; j++) {
    const dx = at[j][0] - at[i][0], dy = at[j][1] - at[i][1], d = Math.hypot(dx, dy) || 0.01;
    if (d < GAP) { const p = ((GAP - d) / d) * 0.25; at[i][0] -= dx * p; at[i][1] -= dy * p; at[j][0] += dx * p; at[j][1] += dy * p; }
  }
  return { at, faces: Float32Array.from({ length: f.index.length * 2 }, (_, q) => (q & 1 ? Y : X)(f.index[q >> 1])) };
}
