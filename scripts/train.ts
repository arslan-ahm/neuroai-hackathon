/** bun scripts/train.ts [name] [seed] [plain]   default: the model the app ships. */
import { loadMnist, toFloat } from "./data";
import * as N from "../src/engine/net";
import { BRAIN_LIKE, PLAIN, intact, shuffled } from "../src/engine/lab";

const [name = "main", seed = "1", kind = "brain"] = process.argv.slice(2);
const EPOCHS = 3, BATCH = 64;
const train = await loadMnist("train");
const X = toFloat(train.pixels), net = N.createNet(Number(seed)), random = N.rng(Number(seed) + 100);
const trainer = new N.Trainer(net, intact(), { lr: 0.001, ...(kind === "plain" ? PLAIN : BRAIN_LIKE), frozenEarly: false });
const steps = Math.floor(train.labels.length / BATCH);
for (let e = 0; e < EPOCHS; e++) {
  trainer.opt.lr = [0.001, 0.0007, 0.0003][e];
  const order = shuffled(train.labels.length, random);
  let loss = 0;
  for (let s = 0; s < steps; s++) loss += trainer.step(X, train.labels, order.slice(s * BATCH, (s + 1) * BATCH));
  console.log(`${name} epoch ${e + 1} loss ${(loss / steps).toFixed(3)}`);
}
await Bun.write(`data/${name}.bin`, N.packNet(net));

if (name === "main") {
  await Bun.write("public/model/net.bin", N.packNet(net));
  // Balanced image packs for the browser: practice from the training split, scoring from the test split.
  const pack = async (split: "train" | "t10k", each: number, out: string) => {
    const d = split === "train" ? train : await loadMnist(split);
    const labels: number[] = [], bytes: Uint8Array[] = [];
    for (let k = 0; k < 10; k++) {
      let n = 0;
      for (let s = 0; n < each; s++) if (d.labels[s] === k) {
        labels.push(k); bytes.push(d.pixels.subarray(s * N.PIXELS, (s + 1) * N.PIXELS)); n++;
      }
    }
    await Bun.write(`public/model/${out}.bin`, new Blob([new Uint8Array(labels), ...bytes] as BlobPart[]));
  };
  await pack("train", 200, "practice");
  await pack("t10k", 100, "test");
}
