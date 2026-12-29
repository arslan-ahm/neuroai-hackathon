// Everything plays through <audio> elements. An AudioContext would freeze the page, for a second or more
// on a busy laptop, while it opens the speakers.
const RATE = 24000;
/** Short game sounds. Each note is [frequency, start, length] in seconds. */
const SOUNDS = {
  read: ["sine", [523, 0, 0.12], [784, 0.09, 0.2]],
  zap: ["sawtooth", [880, 0, 0.05], [420, 0.04, 0.06], [130, 0.09, 0.24]],
  miss: ["triangle", [330, 0, 0.12], [247, 0.12, 0.2]],
  star: ["triangle", [659, 0, 0.1], [880, 0.09, 0.1], [1319, 0.18, 0.28]],
  win: ["triangle", [523, 0, 0.14], [659, 0.13, 0.14], [784, 0.26, 0.14], [1047, 0.39, 0.45]],
} as const;
type Sound = keyof typeof SOUNDS;
const WAVES = { sine: (p: number) => Math.sin(p * 2 * Math.PI), triangle: (p: number) => 1 - 4 * Math.abs(p - 0.5), sawtooth: (p: number) => 2 * p - 1 };

/** The notes as a WAV file. */
function wav(name: Sound | null): ArrayBuffer {
  const [type, ...notes] = name ? SOUNDS[name] : (["sine"] as const);
  const count = Math.ceil(RATE * Math.max(0.05, ...notes.map(([, start, length]) => start + length + 0.02))), mix = new Float32Array(count);
  for (const [frequency, start, length] of notes) for (let i = 0; i < length * RATE; i++) {
    const t = i / RATE, loud = 0.11 * Math.min(1, t / 0.012) * Math.exp((-6.5 * t) / length);
    mix[Math.floor(start * RATE) + i] += loud * WAVES[type]((t * frequency) % 1);
  }
  const buf = new ArrayBuffer(44 + count * 2), v = new DataView(buf), text = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); v.setUint32(4, 36 + count * 2, true); text(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, RATE, true); v.setUint32(28, RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); text(36, "data"); v.setUint32(40, count * 2, true);
  mix.forEach((s, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 32767, true));
  return buf;
}

const urls = new Map<Sound | null, string>();
const url = (name: Sound | null) => { let u = urls.get(name); if (!u) urls.set(name, (u = URL.createObjectURL(new Blob([wav(name)], { type: "audio/wav" })))); return u; };
const effects = [new Audio(), new Audio()];
let turn = 0;

export function play(name: Sound) {
  const a = effects[turn++ % effects.length];
  a.src = url(name); a.play().catch(() => {});
}

/** iPhones only let an audio element play later on if a touch has started it once. */
function unlock() {
  removeEventListener("pointerup", unlock); removeEventListener("keydown", unlock);
  for (const a of effects) if (!a.src) { a.src = url(null); a.play().catch(() => {}); }
}
addEventListener("pointerup", unlock); addEventListener("keydown", unlock);
