import { useEffect, useRef } from "react";
import { Eraser, Shuffle } from "@phosphor-icons/react";
import { PIXELS } from "./engine/net";
import { normaliseDrawing } from "./engine/drawing";

/** The number the visitor follows through the whole story. */
export interface Mine {
  image: Float32Array; // as the network sees it
  ink: string; // as the visitor sees it
  byHand: boolean; // false when it came from the test handwriting
}

const SIZE = 280;
const INK = "#181b3e";
/** Time to lift the pen between two strokes of the same number, as in 4 or 5. */
const PEN_UP = 850;

export function inkOf(image: Float32Array): string {
  const small = document.createElement("canvas"), big = document.createElement("canvas");
  small.width = small.height = 28; big.width = big.height = SIZE;
  const s = small.getContext("2d")!, b = big.getContext("2d")!, px = s.createImageData(28, 28);
  for (let i = 0; i < PIXELS; i++) px.data.set([24, 27, 62, image[i] * 255], i * 4);
  s.putImageData(px, 0, 0);
  b.imageSmoothingQuality = "high";
  b.drawImage(small, 0, 0, SIZE, SIZE);
  return big.toDataURL();
}

interface Props { mine: Mine | null; onMine(m: Mine | null): void; onPick(): void; ready: boolean }

export function DrawPad({ mine, onMine, onPick, ready }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const last = useRef<[number, number] | null>(null);
  const wait = useRef(0);
  const shown = useRef<string | null>(null);
  const fresh = useRef(false); // the next touch starts a new number

  const context = () => ref.current!.getContext("2d", { willReadFrequently: true })!;
  const wipe = () => context().clearRect(0, 0, SIZE, SIZE);
  useEffect(() => () => clearTimeout(wait.current), []);
  // Show a number that did not come from this pad.
  useEffect(() => {
    if ((mine?.ink ?? null) === shown.current) return;
    shown.current = mine?.ink ?? null;
    clearTimeout(wait.current);
    wipe();
    fresh.current = !!mine;
    if (!mine) return;
    const img = new Image();
    img.onload = () => { if (shown.current === mine.ink && fresh.current) { wipe(); context().drawImage(img, 0, 0); } };
    img.src = mine.ink;
  }, [mine]);

  const point = (e: React.PointerEvent): [number, number] => {
    const r = ref.current!.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * SIZE, ((e.clientY - r.top) / r.height) * SIZE];
  };
  const line = (e: React.PointerEvent) => {
    if (!last.current) return;
    const c = context(), p = point(e);
    c.strokeStyle = INK; c.lineWidth = 23; c.lineCap = c.lineJoin = "round";
    c.beginPath(); c.moveTo(...last.current); c.lineTo(p[0] + 0.01, p[1]); c.stroke();
    last.current = p;
  };
  const start = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!ready || e.button) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    clearTimeout(wait.current);
    // A finished number makes room for the next one. The page keeps still until that one is read.
    if (fresh.current) { wipe(); fresh.current = false; }
    e.currentTarget.parentElement!.classList.add("used");
    last.current = point(e); line(e);
  };
  const lift = () => {
    if (!last.current) return;
    last.current = null;
    wait.current = window.setTimeout(() => {
      const rgba = context().getImageData(0, 0, SIZE, SIZE).data, ink = new Float32Array(SIZE * SIZE);
      for (let i = 0; i < ink.length; i++) ink[i] = rgba[i * 4 + 3] / 255;
      const image = normaliseDrawing(ink, SIZE);
      if (!image) return;
      shown.current = ref.current!.toDataURL(); fresh.current = true;
      onMine({ image, ink: shown.current, byHand: true });
    }, PEN_UP);
  };

  return (
    <div className="pad">
      <div className={`sheet ${mine ? "used" : ""}`}>
        <canvas ref={ref} width={SIZE} height={SIZE} role="img" aria-label="Drawing area. Write one number from 0 to 9, or use the button to pick one." onPointerDown={start} onPointerMove={line} onPointerUp={lift} onPointerCancel={lift} />
        <svg className="hint" viewBox="0 0 100 100" aria-hidden><path pathLength={1} d="M30 27 H70 L46 78" /></svg>
      </div>
      <div className="pad-tools">
        <button disabled={!ready} onClick={() => { clearTimeout(wait.current); onPick(); }}><Shuffle aria-hidden />Pick for me</button>
        {mine && <button onClick={(e) => { clearTimeout(wait.current); e.currentTarget.closest(".pad")!.querySelector(".sheet")!.classList.remove("used"); onMine(null); }}><Eraser aria-hidden />Clear</button>}
      </div>
    </div>
  );
}
