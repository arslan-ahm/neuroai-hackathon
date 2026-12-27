import { gunzipSync } from "node:zlib";

export const FILES = ["train-images-idx3-ubyte", "train-labels-idx1-ubyte", "t10k-images-idx3-ubyte", "t10k-labels-idx1-ubyte"];

async function idx(name: string, header: number): Promise<Uint8Array> {
  const file = Bun.file(`data/${name}.gz`);
  if (!(await file.exists())) throw new Error("MNIST is missing. Run: bun run data");
  return new Uint8Array(gunzipSync(new Uint8Array(await file.arrayBuffer()))).subarray(header);
}

export async function loadMnist(split: "train" | "t10k") {
  return { pixels: await idx(`${split}-images-idx3-ubyte`, 16), labels: await idx(`${split}-labels-idx1-ubyte`, 8) };
}

export const toFloat = (pixels: Uint8Array) => Float32Array.from(pixels, (v) => v / 255);
