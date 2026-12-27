import { Rehab, tuning, type ImageSet, type Tuning } from "./lab";
import { readout, score, sheetActivity, type Net, type Score } from "./net";

export interface PracticeJob { net: Net; practice: ImageSet; test: ImageSet; alive: Uint8Array; only: number[] | null; images: number; ms: number }
export interface PracticeUpdate { images: number; net: Net; sheet: Float32Array; now: Score; tuned: Tuning; done: boolean }

/** Time between two tests on unseen images, in milliseconds. */
const BETWEEN_TESTS = 360;

/** Practises away from the page, so the animation never waits for the learning. */
self.onmessage = async ({ data: job }: MessageEvent<PracticeJob>) => {
  const rehab = new Rehab(job.net, job.practice, job.alive, job.only), began = performance.now(), count = job.test.labels.length;
  while (rehab.seen < job.images) {
    // Learn until the schedule says enough. A slow computer learns for the whole gap,
    // so it falls back on fewer tests rather than on a longer wait.
    const next = performance.now() + BETWEEN_TESTS;
    do rehab.step(); while (rehab.seen < job.images && performance.now() < next && (rehab.seen / job.images) * job.ms < next - began);
    const wait = next - performance.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    const sheet = sheetActivity(job.net, job.test.early, count);
    const update: PracticeUpdate = {
      images: rehab.seen, net: job.net, sheet, done: rehab.seen >= job.images,
      now: score(readout(job.net, sheet, count, job.alive), job.test.labels), tuned: tuning(sheet, job.test.labels),
    };
    self.postMessage(update);
  }
};
