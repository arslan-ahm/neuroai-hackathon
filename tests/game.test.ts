import { beforeAll, describe, expect, test } from "bun:test";
import { PIXELS, SHEET, SIDE, mainPatches, unpackNet, type Net, type Score } from "../src/engine/net";
import { evaluate, imageSet, intact, scatter, strokeCells, type ImageSet } from "../src/engine/lab";
import { H, W, layOut, openBrain } from "../src/brain/layout";

/** The files the site really ships, so a level can never become impossible to win. */
const bytes = (name: string) => Bun.file(`public/model/${name}.bin`).arrayBuffer();
let net: Net, set: ImageSet, healthy: Score, hubs: number[], at: [number, number][];
beforeAll(async () => {
  net = unpackNet(new Float32Array(await bytes("net")));
  const pack = new Uint8Array(await bytes("test")), n = pack.length / (PIXELS + 1);
  set = imageSet(net, Float32Array.from(pack.subarray(n), (v) => v / 255), pack.slice(0, n));
  healthy = evaluate(net, set, intact()); hubs = mainPatches(net, intact());
  at = layOut(openBrain(await bytes("brain"))).at;
});
const hit = (k: number) => { const alive = intact(); for (const i of strokeCells(alive, hubs[k], 4.5)) alive[i] = 0; return alive; };

describe("the game can be won with every number", () => {
  test.each([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])("a stroke on the middle of the %d cells makes Pip forget them", (k) => {
    expect(healthy.perDigit[k]).toBeGreaterThan(0.9);
    expect(evaluate(net, set, hit(k)).perDigit[k]).toBeLessThan(0.5);
  });
  test.each([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])("the same number of cells, sprinkled, spares number %d", (k) => {
    const dead = hit(k).reduce((n, v) => n + (v ? 0 : 1), 0);
    expect(evaluate(net, set, scatter(dead, 11)).perDigit[k]).toBeGreaterThan(0.85);
  });
});

describe("the flat brain", () => {
  test("gives all 400 cells their own place inside the picture", () => {
    expect(at).toHaveLength(SHEET);
    for (const [x, y] of at) { expect(x).toBeGreaterThan(5); expect(x).toBeLessThan(W - 5); expect(y).toBeGreaterThan(5); expect(y).toBeLessThan(H - 5); }
  });
  test("keeps dots apart, so each can be hit", () => {
    let near = Infinity;
    for (let i = 0; i < SHEET; i++) for (let j = i + 1; j < SHEET; j++) near = Math.min(near, Math.hypot(at[i][0] - at[j][0], at[i][1] - at[j][1]));
    expect(near).toBeGreaterThan(11);
  });
  test("keeps neighbours in the network next to each other on screen", () => {
    let beside = 0, count = 0;
    for (let i = 0; i < SHEET; i++) if (i % SIDE < SIDE - 1) { beside += Math.hypot(at[i][0] - at[i + 1][0], at[i][1] - at[i + 1][1]); count++; }
    expect(beside / count).toBeLessThan(32);
  });
  test("refuses a file without any place for the cells", () => {
    expect(() => layOut({ count: 3, position: new Float32Array([0, 0, 1, 0, 0, 1]), index: new Uint16Array([0, 1, 2]), sheet: new Float32Array(6).fill(-1) })).toThrow("no place");
  });
});
