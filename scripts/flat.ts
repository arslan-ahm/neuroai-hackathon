/** Draws the flat brain once, so the site does not have to: 400 cell positions and one outline. */
import { H, W, layOut, openBrain } from "./layout";

const { at, faces } = layOut(openBrain(await Bun.file("data/brain.bin").arrayBuffer()));
const EDGE = 12.5; // tissue around the outermost surface point
const on = new Uint8Array(W * H);
for (let q = 0; q < faces.length; q += 6) {
  const [ax, ay, bx, by, cx, cy] = faces.subarray(q, q + 6), area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  if (!area) continue;
  for (let y = Math.floor(Math.min(ay, by, cy)); y <= Math.max(ay, by, cy); y++) for (let x = Math.floor(Math.min(ax, bx, cx)); x <= Math.max(ax, bx, cx); x++) {
    const u = ((x - ax) * (cy - ay) - (y - ay) * (cx - ax)) / area, v = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / area;
    if (u >= -0.01 && v >= -0.01 && u + v <= 1.01) on[y * W + x] = 1;
  }
}
const grown = new Uint8Array(W * H), R = Math.ceil(EDGE);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (on[y * W + x]) for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
  if (Math.hypot(i, j) <= EDGE && x + i >= 0 && x + i < W && y + j >= 0 && y + j < H) grown[(y + j) * W + x + i] = 1;
}
// Walk along the border between tissue and background, then smooth the pixel steps away.
const is = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && grown[y * W + x] === 1;
const next = new Map<string, [number, number]>();
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (is(x, y)) {
  if (!is(x, y - 1)) next.set(`${x},${y}`, [x + 1, y]);
  if (!is(x + 1, y)) next.set(`${x + 1},${y}`, [x + 1, y + 1]);
  if (!is(x, y + 1)) next.set(`${x + 1},${y + 1}`, [x, y + 1]);
  if (!is(x - 1, y)) next.set(`${x},${y + 1}`, [x, y]);
}
let border: [number, number][] = [];
while (next.size) {
  const loop: [number, number][] = [];
  for (let key = next.keys().next().value!; next.has(key); ) { const p = next.get(key)!; next.delete(key); loop.push(p); key = p.join(); }
  if (loop.length > border.length) border = loop;
}
const n = border.length, soft = border.map((_, i) => [0, 1].map((a) => { let s = 0; for (let k = -5; k <= 5; k++) s += border[(i + k + n) % n][a]; return s / 11; })).filter((_, i) => i % 7 === 0);
const mid = (i: number) => [0, 1].map((a) => ((soft[i][a] + soft[(i + 1) % soft.length][a]) / 2).toFixed(1)).join(" ");
const outline = `M${mid(soft.length - 1)}` + soft.map((p, i) => `Q${p.map((v) => v.toFixed(1)).join(" ")} ${mid(i)}`).join("") + "Z";
await Bun.write("src/brain/flat.json", JSON.stringify({ w: W, h: H, at: at.map((p) => p.map((v) => +v.toFixed(1))), outline }) + "\n");
console.log(at.length, "cells,", soft.length, "outline points");
