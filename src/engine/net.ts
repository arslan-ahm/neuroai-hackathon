/**
 * Lesion Lab's neural network, written from scratch so that the same code
 * trains it, tests it and runs it in the browser.
 *
 *   image (784) -> early layer (128) -> cortical sheet (20 x 20) -> digit (10)
 *
 * Two choices make the sheet behave a little like cortex:
 *  1. Neighbouring sheet neurons are pushed to respond alike during training.
 *  2. Sheet neurons can only excite the output, never inhibit it.
 */
export const PIXELS = 784;
export const EARLY = 128;
export const SIDE = 20;
export const SHEET = SIDE * SIDE;
export const DIGITS = 10;

export interface Net {
  w1: Float32Array; b1: Float32Array;
  w2: Float32Array; b2: Float32Array;
  w3: Float32Array; b3: Float32Array;
}
export type ParamName = keyof Net;
export const PARAMS: [ParamName, number][] = [
  ["w1", PIXELS * EARLY], ["b1", EARLY],
  ["w2", EARLY * SHEET], ["b2", SHEET],
  ["w3", SHEET * DIGITS], ["b3", DIGITS],
];
export const PARAM_COUNT = PARAMS.reduce((n, [, size]) => n + size, 0);

/** Small seeded random generator, so every experiment can be repeated. */
export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createNet(seed: number): Net {
  const random = rng(seed);
  const net = {} as Net;
  for (const [name, size] of PARAMS) net[name] = new Float32Array(size);
  const r1 = Math.sqrt(6 / PIXELS), r2 = Math.sqrt(6 / EARLY);
  for (let i = 0; i < net.w1.length; i++) net.w1[i] = (random() * 2 - 1) * r1;
  for (let i = 0; i < net.w2.length; i++) net.w2[i] = (random() * 2 - 1) * r2;
  for (let i = 0; i < net.w3.length; i++) net.w3[i] = random() * 0.1;
  return net;
}

export function cloneNet(net: Net): Net {
  const out = {} as Net;
  for (const [name] of PARAMS) out[name] = net[name].slice();
  return out;
}

export function packNet(net: Net): Float32Array {
  const out = new Float32Array(PARAM_COUNT);
  let at = 0;
  for (const [name, size] of PARAMS) { out.set(net[name], at); at += size; }
  return out;
}

export function unpackNet(flat: Float32Array): Net {
  if (flat.length !== PARAM_COUNT) throw new Error(`Model file has ${flat.length} numbers, expected ${PARAM_COUNT}`);
  const net = {} as Net;
  let at = 0;
  for (const [name, size] of PARAMS) { net[name] = flat.slice(at, at + size); at += size; }
  return net;
}

/** out[o..] = relu(x W + b), skipping zero inputs. */
function reluLayer(x: Float32Array, xo: number, nx: number, w: Float32Array, b: Float32Array, out: Float32Array, o: number, n: number) {
  for (let j = 0; j < n; j++) out[o + j] = b[j];
  for (let i = 0; i < nx; i++) {
    const v = x[xo + i];
    if (v === 0) continue;
    const row = i * n;
    for (let j = 0; j < n; j++) out[o + j] += v * w[row + j];
  }
  for (let j = 0; j < n; j++) if (out[o + j] < 0) out[o + j] = 0;
}

export function earlyActivity(net: Net, images: Float32Array, count: number): Float32Array {
  const out = new Float32Array(count * EARLY);
  for (let s = 0; s < count; s++) reluLayer(images, s * PIXELS, PIXELS, net.w1, net.b1, out, s * EARLY, EARLY);
  return out;
}

export function sheetActivity(net: Net, early: Float32Array, count: number): Float32Array {
  const out = new Float32Array(count * SHEET);
  for (let s = 0; s < count; s++) reluLayer(early, s * EARLY, EARLY, net.w2, net.b2, out, s * SHEET, SHEET);
  return out;
}

/** Class probabilities from sheet activity. alive[i] = 0 silences neuron i. */
export function readout(net: Net, sheet: Float32Array, count: number, alive: Uint8Array): Float32Array {
  const p = new Float32Array(count * DIGITS);
  for (let s = 0; s < count; s++) {
    const po = s * DIGITS, so = s * SHEET;
    for (let k = 0; k < DIGITS; k++) p[po + k] = net.b3[k];
    for (let i = 0; i < SHEET; i++) {
      const v = sheet[so + i];
      if (v === 0 || !alive[i]) continue;
      for (let k = 0; k < DIGITS; k++) p[po + k] += v * net.w3[i * DIGITS + k];
    }
    softmax(p, po);
  }
  return p;
}

function softmax(p: Float32Array, o: number) {
  let max = -Infinity, sum = 0;
  for (let k = 0; k < DIGITS; k++) if (p[o + k] > max) max = p[o + k];
  for (let k = 0; k < DIGITS; k++) sum += p[o + k] = Math.exp(p[o + k] - max);
  for (let k = 0; k < DIGITS; k++) p[o + k] /= sum;
}

export function argmax(p: ArrayLike<number>, o = 0, n = DIGITS): number {
  let best = 0;
  for (let k = 1; k < n; k++) if (p[o + k] > p[o + best]) best = k;
  return best;
}

export interface Score { overall: number; perDigit: number[] }

export function score(probs: Float32Array, labels: Uint8Array): Score {
  const hit = new Array(DIGITS).fill(0), total = new Array(DIGITS).fill(0);
  for (let s = 0; s < labels.length; s++) {
    total[labels[s]]++;
    if (argmax(probs, s * DIGITS) === labels[s]) hit[labels[s]]++;
  }
  return {
    overall: hit.reduce((a, b) => a + b, 0) / labels.length,
    perDigit: hit.map((h, k) => (total[k] ? h / total[k] : 0)),
  };
}

export const gridDistance = (i: number, j: number) =>
  Math.hypot((i % SIDE) - (j % SIDE), Math.floor(i / SIDE) - Math.floor(j / SIDE));

/** Every neuron within a short reach of each neuron, itself included. */
const NEARBY = Array.from({ length: SHEET }, (_, i) => Array.from({ length: SHEET }, (_, j) => j).filter((j) => gridDistance(i, j) <= 2.5));

/** For each digit, the living sheet position with the densest wiring around it. */
export function mainPatches(net: Net, alive: Uint8Array): number[] {
  return Array.from({ length: DIGITS }, (_, k) => {
    const near = new Float32Array(SHEET).fill(-1);
    for (let i = 0; i < SHEET; i++) if (alive[i]) for (const j of NEARBY[i]) {
      if (alive[j]) near[i] += net.w3[j * DIGITS + k];
    }
    return argmax(near, 0, SHEET);
  });
}

export interface TrainOptions {
  lr: number;
  /** Strength of the "neighbours respond alike" pressure. */
  smooth: number;
  /** Energy cost on sheet activity. */
  sparse: number;
  /** Flat pull to zero on every sheet-to-output wire. */
  wiring: number;
  /** Extra pull that grows with the distance from that output's main patch. */
  wireLength: number;
  /** Keep the early layer fixed, so batches hold early activity, not pixels. */
  frozenEarly: boolean;
}

export class Trainer {
  readonly grad = {} as Net;
  private m = {} as Net;
  private v = {} as Net;
  private t = 0;
  private hubs: number[] = [];
  constructor(readonly net: Net, readonly alive: Uint8Array, readonly opt: TrainOptions) {
    for (const [name, size] of PARAMS) {
      this.grad[name] = new Float32Array(size);
      this.m[name] = new Float32Array(size);
      this.v[name] = new Float32Array(size);
    }
  }

  /** Fills this.grad and returns the batch loss. */
  backward(input: Float32Array, labels: Uint8Array, idx: ArrayLike<number>): number {
    const { net, grad: g, alive, opt } = this;
    for (const [name] of PARAMS) g[name].fill(0);
    const n = idx.length;
    const h = new Float32Array(EARLY), a = new Float32Array(SHEET);
    const p = new Float32Array(DIGITS), da = new Float32Array(SHEET), dh = new Float32Array(EARLY), active = new Uint16Array(SHEET);
    let loss = 0;
    for (let q = 0; q < n; q++) {
      const s = idx[q];
      if (opt.frozenEarly) h.set(input.subarray(s * EARLY, (s + 1) * EARLY));
      else reluLayer(input, s * PIXELS, PIXELS, net.w1, net.b1, h, 0, EARLY);
      reluLayer(h, 0, EARLY, net.w2, net.b2, a, 0, SHEET);
      for (let i = 0; i < SHEET; i++) if (!alive[i]) a[i] = 0;
      p.set(net.b3);
      for (let i = 0; i < SHEET; i++) {
        const v = a[i];
        if (v !== 0) for (let k = 0; k < DIGITS; k++) p[k] += v * net.w3[i * DIGITS + k];
      }
      softmax(p, 0);
      loss -= Math.log(p[labels[s]] + 1e-12);
      p[labels[s]] -= 1;
      for (let k = 0; k < DIGITS; k++) g.b3[k] += p[k] / n;
      for (let i = 0; i < SHEET; i++) {
        let d = 0;
        const v = a[i] / n;
        for (let k = 0; k < DIGITS; k++) {
          d += p[k] * net.w3[i * DIGITS + k];
          g.w3[i * DIGITS + k] += p[k] * v;
        }
        da[i] = d + opt.sparse;
        loss += opt.sparse * a[i];
      }
      if (opt.smooth) {
        const pair = (i: number, j: number) => {
          if (!alive[i] || !alive[j]) return;
          const diff = a[i] - a[j];
          loss += 0.5 * opt.smooth * diff * diff;
          da[i] += opt.smooth * diff;
          da[j] -= opt.smooth * diff;
        };
        for (let i = 0; i < SHEET; i++) {
          if (i % SIDE < SIDE - 1) pair(i, i + 1);
          if (i < SHEET - SIDE) pair(i, i + SIDE);
        }
      }
      let live = 0;
      for (let i = 0; i < SHEET; i++) {
        // No activity means no gradient; damaged neurons never learn.
        da[i] = a[i] > 0 ? da[i] / n : 0;
        g.b2[i] += da[i];
        if (da[i] !== 0) active[live++] = i;
      }
      for (let j = 0; j < EARLY; j++) {
        const hv = h[j];
        dh[j] = 0;
        if (hv === 0) continue;
        const row = j * SHEET;
        let d = 0;
        for (let q = 0; q < live; q++) {
          const i = active[q];
          d += da[i] * net.w2[row + i];
          g.w2[row + i] += da[i] * hv;
        }
        dh[j] = d;
      }
      if (!opt.frozenEarly) {
        for (let j = 0; j < EARLY; j++) g.b1[j] += dh[j];
        for (let i = 0; i < PIXELS; i++) {
          const x = input[s * PIXELS + i];
          if (x === 0) continue;
          for (let j = 0; j < EARLY; j++) g.w1[i * EARLY + j] += dh[j] * x;
        }
      }
    }
    return loss / n;
  }

  step(input: Float32Array, labels: Uint8Array, idx: ArrayLike<number>): number {
    const loss = this.backward(input, labels, idx);
    const { net, opt } = this;
    this.t++;
    const c1 = 1 - 0.9 ** this.t, c2 = Math.sqrt(1 - 0.999 ** this.t);
    for (const [name, size] of PARAMS) {
      if (opt.frozenEarly && (name === "w1" || name === "b1")) continue;
      const w = net[name], g = this.grad[name], m = this.m[name], v = this.v[name];
      for (let i = 0; i < size; i++) {
        m[i] = 0.9 * m[i] + 0.1 * g[i];
        v[i] = 0.999 * v[i] + 0.001 * g[i] * g[i];
        w[i] -= (opt.lr * m[i]) / c1 / (Math.sqrt(v[i]) / c2 + 1e-8);
      }
    }
    if (opt.wireLength && this.t % 100 === 1) this.hubs = mainPatches(net, this.alive);
    for (let i = 0; i < SHEET; i++) {
      if (!this.alive[i]) continue;
      for (let k = 0; k < DIGITS; k++) {
        const cost = opt.wiring + (opt.wireLength ? (opt.wireLength * gridDistance(i, this.hubs[k])) / SIDE : 0);
        const at = i * DIGITS + k;
        net.w3[at] = Math.max(0, net.w3[at] - opt.lr * cost);
      }
    }
    return loss;
  }
}
