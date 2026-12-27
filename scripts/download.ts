import { FILES } from "./data";

for (const name of FILES) {
  const path = `data/${name}.gz`;
  if (await Bun.file(path).exists()) { console.log(`have ${name}`); continue; }
  const res = await fetch(`https://storage.googleapis.com/cvdf-datasets/mnist/${name}.gz`);
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  console.log(`${name}: ${await Bun.write(path, res)} bytes`);
}
