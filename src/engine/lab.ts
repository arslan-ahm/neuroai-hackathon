import {
  DIGITS, EARLY, SHEET, SIDE, Trainer, argmax, earlyActivity, gridDistance, readout, rng, score, sheetActivity,
  type Net, type Score, type TrainOptions,
} from "./net";

/** The learning rules used while the network first grows up. */
export const BRAIN_LIKE = { smooth: 0.02, sparse: 0.001, wiring: 0, wireLength: 2 };
/** The same network without the two brain-like pressures. */
export const PLAIN = { smooth: 0, sparse: 0.001, wiring: 0, wireLength: 0 };

export const REHAB: TrainOptions = { lr: 0.005, ...BRAIN_LIKE, frozenEarly: true };
export const BATCH = 32;
/** A digit counts as lost once it falls this far below its healthy score. */
export const LOST_DROP = 0.1;

export interface ImageSet { images: Float32Array; labels: Uint8Array; early: Float32Array }

export function imageSet(net: Net, images: Float32Array, labels: Uint8Array): ImageSet {
  return { images, labels, early: earlyActivity(net, images, labels.length) };
}

export const intact = () => new Uint8Array(SHEET).fill(1);
export const damaged = (alive: Uint8Array) => alive.reduce((n, v) => n + (v ? 0 : 1), 0);

/** Living neurons inside a round stroke. */
export function strokeCells(alive: Uint8Array, centre: number, radius: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < SHEET; i++) if (alive[i] && gridDistance(i, centre) <= radius) out.push(i);
  return out;
}

/** The same amount of damage as an existing lesion, spread at random. */
export function scatter(count: number, seed: number): Uint8Array {
  const alive = intact(), order = shuffled(SHEET, rng(seed));
  for (let q = 0; q < Math.min(count, SHEET); q++) alive[order[q]] = 0;
  return alive;
}

export function shuffled(n: number, random: () => number): number[] {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export interface Tuning {
  /** Digit each neuron answers to most, or -1 if it stays silent. */
  digit: Int8Array;
  /** 0 = answers to every digit alike, 1 = answers to one digit only. */
  selectivity: Float32Array;
}

export function tuning(sheet: Float32Array, labels: Uint8Array): Tuning {
  const mean = new Float32Array(SHEET * DIGITS), count = new Float32Array(DIGITS);
  for (let s = 0; s < labels.length; s++) {
    count[labels[s]]++;
    for (let i = 0; i < SHEET; i++) mean[i * DIGITS + labels[s]] += sheet[s * SHEET + i];
  }
  const digit = new Int8Array(SHEET), selectivity = new Float32Array(SHEET);
  for (let i = 0; i < SHEET; i++) {
    let sum = 0;
    for (let k = 0; k < DIGITS; k++) sum += mean[i * DIGITS + k] /= count[k] || 1;
    const best = argmax(mean, i * DIGITS), top = mean[i * DIGITS + best], rest = (sum - top) / (DIGITS - 1);
    digit[i] = top > 0.05 ? best : -1;
    selectivity[i] = top > 0.05 ? (top - rest) / (top + rest) : 0;
  }
  return { digit, selectivity };
}

export function lostDigits(healthy: Score, now: Score): number[] {
  return healthy.perDigit.flatMap((h, k) => (h - now.perDigit[k] >= LOST_DROP ? [k] : []));
}

export function evaluate(net: Net, set: ImageSet, alive: Uint8Array): Score {
  return score(readout(net, sheetActivity(net, set.early, set.labels.length), set.labels.length, alive), set.labels);
}

/** Practice sessions for a damaged network. Dead neurons stay dead. */
export class Rehab {
  private trainer: Trainer;
  private pool: number[];
  private queue: number[] = [];
  private random: () => number;
  seen = 0;
  constructor(net: Net, private set: ImageSet, alive: Uint8Array, only: number[] | null, seed = 7) {
    this.trainer = new Trainer(net, alive, REHAB);
    this.random = rng(seed);
    this.pool = [];
    for (let s = 0; s < set.labels.length; s++) if (!only || only.includes(set.labels[s])) this.pool.push(s);
    if (!this.pool.length) throw new Error("There is nothing to practise");
  }
  /** Learn from one batch of images. */
  step() {
    if (this.queue.length < BATCH) this.queue.push(...shuffled(this.pool.length, this.random).map((i) => this.pool[i]));
    const idx = this.queue.splice(0, BATCH);
    this.trainer.step(this.set.early, this.set.labels, idx);
    this.seen += idx.length;
  }
}

/** Read one 28 x 28 image. */
export function read(net: Net, image: Float32Array, alive: Uint8Array): Float32Array {
  return readout(net, sheetActivity(net, earlyActivity(net, image, 1), 1), 1, alive);
}

export { EARLY, SIDE, SHEET, DIGITS };
