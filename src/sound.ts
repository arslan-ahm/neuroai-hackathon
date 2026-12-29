/** Short game sounds, made in the browser. Each note is [frequency, start, length] in seconds. */
const SOUNDS = {
  read: ["sine", [523, 0, 0.12], [784, 0.09, 0.2]],
  zap: ["sawtooth", [880, 0, 0.05], [420, 0.04, 0.06], [130, 0.09, 0.24]],
  miss: ["triangle", [330, 0, 0.12], [247, 0.12, 0.2]],
  star: ["triangle", [659, 0, 0.1], [880, 0.09, 0.1], [1319, 0.18, 0.28]],
  win: ["triangle", [523, 0, 0.14], [659, 0.13, 0.14], [784, 0.26, 0.14], [1047, 0.39, 0.45]],
} as const;
let audio: AudioContext | null = null;

export function play(name: keyof typeof SOUNDS) {
  if (typeof AudioContext === "undefined") return;
  audio ??= new AudioContext();
  void audio.resume();
  const [type, ...notes] = SOUNDS[name];
  for (const [frequency, start, length] of notes) {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + start;
    o.type = type; o.frequency.value = frequency;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.11, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + length);
  }
}
