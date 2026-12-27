/**
 * Measures every number the site and README quote.
 *   bun scripts/experiment.ts damage   focal vs scattered damage, three networks
 *   bun scripts/experiment.ts rehab    two practice plans after a stroke to each digit's patch
 *   bun scripts/experiment.ts merge    writes src/results.json
 */
import * as N from "../src/engine/net";
import * as L from "../src/engine/lab";
import { toFloat } from "./data";

const RADIUS = 4.5, PASSES = 12;
const net = async (name: string) => N.unpackNet(new Float32Array(await Bun.file(`data/${name}.bin`).arrayBuffer()));
const pack = async (n: N.Net, name: string, count: number) => {
  const b = new Uint8Array(await Bun.file(`public/model/${name}.bin`).arrayBuffer());
  return L.imageSet(n, toFloat(b.subarray(count)), b.subarray(0, count));
};
const mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length;
const part = process.argv[2];

if (part === "damage") {
  const out: Record<string, unknown> = {};
  for (const name of ["main", "seed2", "plain"]) {
    const n = await net(name), test = await pack(n, "test", 1000), sheet = N.sheetActivity(n, test.early, 1000);
    const acc = (alive: Uint8Array) => N.score(N.readout(n, sheet, 1000, alive), test.labels);
    const healthy = acc(L.intact());
    const worst = (s: N.Score) => Math.max(...healthy.perDigit.map((h, k) => h - s.perDigit[k]));
    const focal: number[] = [], spread: number[] = [], focalAll: number[] = [], spreadAll: number[] = [];
    // Every possible stroke centre whose full circle fits on the sheet.
    for (let y = 4; y < 16; y++) for (let x = 4; x < 16; x++) {
      const alive = L.intact(), cells = L.strokeCells(alive, y * N.SIDE + x, RADIUS);
      for (const i of cells) alive[i] = 0;
      const f = acc(alive), s = acc(L.scatter(cells.length, y * 100 + x));
      focal.push(worst(f)); spread.push(worst(s)); focalAll.push(f.overall); spreadAll.push(s.overall);
    }
    const t = L.tuning(sheet, test.labels);
    let same = 0, pairs = 0;
    for (let i = 0; i < N.SHEET; i++) for (const j of [i % 20 < 19 ? i + 1 : -1, i < 380 ? i + 20 : -1]) {
      if (j < 0 || t.digit[i] < 0 || t.digit[j] < 0) continue;
      pairs++; if (t.digit[i] === t.digit[j]) same++;
    }
    out[name] = { healthy, strokes: focal.length, neurons: L.strokeCells(L.intact(), 210, RADIUS).length, neighboursAgree: same / pairs,
      focal: { worstDrop: mean(focal), overall: mean(focalAll) }, scattered: { worstDrop: mean(spread), overall: mean(spreadAll) } };
    console.log(name, JSON.stringify(out[name]));
    if (name !== "plain") for (let y = 0; y < 20; y++) console.log(Array.from(t.digit.slice(y * 20, y * 20 + 20), (d) => (d < 0 ? "." : d)).join(" "));
  }
  await Bun.write("data/damage.json", JSON.stringify(out));
}

if (part === "rehab") {
  const base = await net("main"), test = await pack(base, "test", 1000), practice = await pack(base, "practice", 2000);
  const healthy = L.evaluate(base, test, L.intact()), hubs = N.mainPatches(base, L.intact());
  const plans: Record<string, { hit: number[][]; rest: number[][] }> = { mixed: { hit: [], rest: [] }, lost: { hit: [], rest: [] } };
  for (let d = 0; d < 10; d++) {
    const alive = L.intact();
    for (const i of L.strokeCells(alive, hubs[d], RADIUS)) alive[i] = 0;
    const hurt = L.evaluate(base, test, alive), lost = L.lostDigits(healthy, hurt);
    console.log(`stroke on ${d}: lost [${lost}] ${hurt.perDigit.map((v) => Math.round(v * 100)).join(" ")}`);
    if (!lost.length) continue;
    for (const plan of ["mixed", "lost"]) {
      const n = N.cloneNet(base), r = new L.Rehab(n, practice, alive, plan === "mixed" ? null : lost);
      const hit: number[] = [], rest: number[] = [];
      const log = (s: N.Score) => { hit.push(mean(lost.map((k) => s.perDigit[k]))); rest.push(mean(s.perDigit.filter((_, k) => !lost.includes(k)))); };
      log(hurt);
      // Both plans are compared after the same number of practice images.
      for (let p = 1; p <= PASSES; p++) { while (r.seen < p * 500) r.step(); log(L.evaluate(n, test, alive)); }
      plans[plan].hit.push(hit); plans[plan].rest.push(rest);
    }
  }
  const avg = (rows: number[][]) => rows[0].map((_, c) => mean(rows.map((r) => r[c])));
  const out = { strokes: plans.mixed.hit.length, imagesPerPoint: 500, mixed: { hit: avg(plans.mixed.hit), rest: avg(plans.mixed.rest) }, lost: { hit: avg(plans.lost.hit), rest: avg(plans.lost.rest) } };
  console.log(JSON.stringify(out, (_, v) => (typeof v === "number" ? Number(v.toFixed(3)) : v)));
  await Bun.write("data/rehab.json", JSON.stringify(out));
}

if (part === "merge") {
  const round = (_: string, v: unknown) => (typeof v === "number" ? Number(v.toFixed(4)) : v);
  await Bun.write("src/results.json", JSON.stringify({ radius: RADIUS, damage: await Bun.file("data/damage.json").json(), rehab: await Bun.file("data/rehab.json").json() }, round, 1));
}
