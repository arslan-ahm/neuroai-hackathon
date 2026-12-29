import { evaluate, imageSet, intact, tuning, type ImageSet, type Tuning } from "./lab";
import { PIXELS, mainPatches, sheetActivity, unpackNet, type Net, type Score } from "./net";

export interface Start { healthyNet: Net; test: ImageSet; healthySheet: Float32Array; healthy: Score; healthyTuning: Tuning; hubs: number[] }
export type StartMessage = { start: Start } | { practice: ImageSet } | { error: string };

const post = (m: StartMessage, give: ArrayBufferLike[] = []) => (self as unknown as Worker).postMessage(m, give as ArrayBuffer[]);

/** Prepares the network away from the page, so the page never freezes while it opens. */
self.onmessage = async ({ data: folder }: MessageEvent<string>) => {
  const file = async (name: string) => {
    const res = await fetch(`${folder}${name}.bin`);
    if (!res.ok) throw new Error(`Could not load ${name} (HTTP ${res.status})`);
    return res.arrayBuffer();
  };
  const open = (net: Net, buf: ArrayBuffer): ImageSet => {
    const bytes = new Uint8Array(buf), count = bytes.length / (PIXELS + 1);
    if (!Number.isInteger(count)) throw new Error("An image file is incomplete");
    const images = new Float32Array(bytes.length - count);
    for (let i = 0; i < images.length; i++) images[i] = bytes[count + i] / 255;
    return imageSet(net, images, bytes.slice(0, count));
  };
  try {
    const [n, t] = await Promise.all([file("net"), file("test")]);
    const healthyNet = unpackNet(new Float32Array(n)), test = open(healthyNet, t);
    const healthySheet = sheetActivity(healthyNet, test.early, test.labels.length);
    post({ start: { healthyNet, test, healthySheet, healthy: evaluate(healthyNet, test, intact()), healthyTuning: tuning(healthySheet, test.labels), hubs: mainPatches(healthyNet, intact()) } }, [test.images.buffer, test.early.buffer, healthySheet.buffer]);
    // Practice images are needed only on the last level, so they come after the page has opened.
    const practice = open(healthyNet, await file("practice"));
    post({ practice }, [practice.images.buffer, practice.early.buffer]);
  } catch (e) { post({ error: (e as Error).message }); }
};
