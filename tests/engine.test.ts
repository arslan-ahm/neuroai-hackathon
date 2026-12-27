import { describe, expect, test } from "bun:test";
import * as N from "../src/engine/net";
import * as L from "../src/engine/lab";
import { normaliseDrawing } from "../src/engine/drawing";

const image = (seed: number, count = 1) => { const r = N.rng(seed); return Float32Array.from({ length: N.PIXELS * count }, () => (r() > 0.7 ? r() : 0)); };
const opt = { lr: 0.001, smooth: 0.02, sparse: 0.001, wiring: 0, wireLength: 0, frozenEarly: false };

describe("network", () => {
  test("backprop matches numerical gradients in every layer", () => {
    const net = N.createNet(3), alive = L.intact(); alive[5] = 0;
    // Work in the training loss with float32 weights, so compare against a wide step.
    const x = image(1, 4), y = Uint8Array.of(3, 7, 0, 7), idx = [0, 1, 2, 3];
    const t = new N.Trainer(net, alive, opt);
    t.backward(x, y, idx);
    const g = N.cloneNet(t.grad);
    for (const [name] of N.PARAMS) {
      const top = Array.from(g[name], (v, i) => [Math.abs(v), i]).sort((a, b) => b[0] - a[0]).slice(0, 5);
      for (const [, i] of top) {
        const w = net[name][i], e = 2e-3;
        net[name][i] = w + e; const up = t.backward(x, y, idx);
        net[name][i] = w - e; const down = t.backward(x, y, idx);
        net[name][i] = w;
        const numeric = (up - down) / (2 * e);
        expect(Math.abs(numeric - g[name][i]) / (Math.abs(numeric) + 1e-3)).toBeLessThan(0.05);
      }
    }
  });
  test("pack and unpack round trip, wrong size refused", () => {
    const net = N.createNet(1);
    expect(N.unpackNet(N.packNet(net))).toEqual(net);
    expect(() => N.unpackNet(new Float32Array(3))).toThrow("expected");
  });
  test("a silenced neuron cannot affect the answer", () => {
    const net = N.createNet(2), alive = L.intact(), sheet = new Float32Array(N.SHEET); alive[9] = 0;
    const before = N.readout(net, sheet, 1, alive); sheet[9] = 50;
    expect(N.readout(net, sheet, 1, alive)).toEqual(before);
    expect(N.readout(net, sheet, 1, L.intact())).not.toEqual(before);
  });
  test("score counts per digit", () => {
    const p = new Float32Array(30); p[2] = 1; p[12] = 1; p[25] = 1;
    const s = N.score(p, Uint8Array.of(2, 3, 5));
    expect(s.overall).toBeCloseTo(2 / 3); expect(s.perDigit[2]).toBe(1); expect(s.perDigit[3]).toBe(0);
  });
});

describe("lesions", () => {
  test("a stroke is round, stays on the sheet and skips dead neurons", () => {
    const alive = L.intact();
    expect(L.strokeCells(alive, 0, 1).sort((a, b) => a - b)).toEqual([0, 1, N.SIDE]);
    alive[1] = 0;
    expect(L.strokeCells(alive, 0, 1)).not.toContain(1);
    expect(L.strokeCells(L.intact(), 19, 1)).not.toContain(20); // no wrap to the next row
  });
  test("scatter damages exactly the same number, repeatably", () => {
    expect(L.damaged(L.scatter(57, 4))).toBe(57);
    expect(L.scatter(57, 4)).toEqual(L.scatter(57, 4));
    expect(L.damaged(L.scatter(9999, 4))).toBe(N.SHEET);
  });
  test("a digit is lost only after a real drop", () => {
    const s = (v: number) => ({ overall: v, perDigit: new Array(10).fill(v) });
    const now = s(0.95); now.perDigit[4] = 0.5;
    expect(L.lostDigits(s(0.95), now)).toEqual([4]);
  });
});

describe("rehab", () => {
  test("never revives dead neurons or changes the early layer", () => {
    const net = N.createNet(5), before = N.cloneNet(net), alive = L.intact(); alive[40] = 0;
    const set = L.imageSet(net, image(8, 40), Uint8Array.from({ length: 40 }, (_, i) => i % 10));
    const r = new L.Rehab(net, set, alive, null);
    for (let i = 0; i < 5; i++) r.step();
    expect(net.w1).toEqual(before.w1); expect(net.b1).toEqual(before.b1);
    expect(net.b2[40]).toBe(before.b2[40]);
    expect(net.w3.slice(400, 410)).toEqual(before.w3.slice(400, 410));
    for (let j = 0; j < N.EARLY; j++) expect(net.w2[j * N.SHEET + 40]).toBe(before.w2[j * N.SHEET + 40]);
    expect(net.w3).not.toEqual(before.w3);
    expect(Math.min(...net.w3)).toBeGreaterThanOrEqual(0);
    expect(r.seen).toBe(160);
  });
  test("works with a pool smaller than one batch, refuses an empty one", () => {
    const net = N.createNet(5), set = L.imageSet(net, image(8, 10), Uint8Array.from({ length: 10 }, (_, i) => i));
    const r = new L.Rehab(net, set, L.intact(), [3]); r.step(); expect(r.seen).toBeGreaterThan(0);
    expect(() => new L.Rehab(net, set, L.intact(), [])).toThrow();
  });
});

describe("drawings", () => {
  const size = 224, blank = () => new Float32Array(size * size);
  const box = (x0: number, y0: number, w: number, h: number) => { const a = blank(); for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) a[y * size + x] = 1; return a; };
  test("no ink gives nothing", () => expect(normaliseDrawing(blank(), size)).toBeNull());
  test("size and position do not matter", () => {
    const a = normaliseDrawing(box(10, 10, 40, 80), size)!, b = normaliseDrawing(box(100, 40, 80, 160), size)!;
    expect(a).toEqual(b);
    const rows = Array.from({ length: 28 }, (_, y) => a.slice(y * 28, y * 28 + 28).some((v) => v > 0)).filter(Boolean).length;
    expect(rows).toBe(20);
  });
  test("a single dot does not crash", () => expect(normaliseDrawing(box(0, 0, 1, 1), size)!.some((v) => v > 0)).toBe(true));
});
