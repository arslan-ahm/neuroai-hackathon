import { useLayoutEffect, useRef } from "react";
import { Star } from "@phosphor-icons/react";

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// A nerve cell: a body with short branches, and one long wire that carries the signal.
const Neuron = ({ x, y, size, turn, wait }: { x: string; y: string; size: number; turn: number; wait: number }) => (
  <svg className="neuron" viewBox="0 0 300 160" style={{ left: x, top: y, width: size, rotate: `${turn}deg`, animationDelay: `${-wait}s` }}>
    <path d="M58 80 C40 62 34 46 14 40 M58 80 C38 82 28 92 8 92 M58 80 C46 100 44 118 26 134 M58 80 C62 56 74 44 72 20 M58 80 C66 104 78 112 80 138 M30 58 L16 66 M37 110 L20 108" />
    <path className="wire" d="M58 80 C120 70 150 112 200 88 S250 62 262 76 M262 76 L288 58 M262 76 L292 80 M262 76 L282 100" />
    <circle cx="58" cy="80" r="23" />
    <path className="pulse" pathLength={100} d="M58 80 C120 70 150 112 200 88 S250 62 262 76" style={{ animationDelay: `${wait}s` }} />
  </svg>
);

/** Quiet nerve cells behind the game, passing signals along. */
export const Neurons = () => (
  <div className="neurons" aria-hidden>
    <Neuron x="-3%" y="12%" size={330} turn={-14} wait={0} />
    <Neuron x="27%" y="7%" size={210} turn={24} wait={2.1} />
    <Neuron x="78%" y="9%" size={300} turn={158} wait={1.2} />
    <Neuron x="-5%" y="74%" size={300} turn={18} wait={3.2} />
    <Neuron x="83%" y="66%" size={340} turn={196} wait={0.6} />
  </div>
);

/** The storm that strikes Pip. It has a face, because it is a character too. */
export const Cloud = () => (
  <svg className="cloud" viewBox="0 0 200 120" aria-hidden>
    <path className="c-body" d="M46 104 C18 104 8 86 14 70 C18 56 32 50 42 52 C44 28 66 14 88 20 C102 4 138 8 144 36 C168 32 188 48 186 72 C184 94 168 104 150 104 Z" />
    <path className="c-face" d="M66 54 L86 62 M134 54 L114 62 M88 88 Q100 78 112 88" /><circle cx="80" cy="70" r="6" /><circle cx="120" cy="70" r="6" />
  </svg>
);

/** The name of the level, stamped on screen for a moment. It never blocks a tap. */
export const Splash = ({ name }: { name: string }) => (
  <div className="splash" aria-hidden>
    <svg viewBox="-110 -110 220 220"><path d={Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * Math.PI * 2, r = i % 2 ? 86 : 107; return `${i ? "L" : "M"}${(Math.sin(a) * r).toFixed(1)} ${(-Math.cos(a) * r).toFixed(1)}`; }).join("") + "Z"} /></svg>
    <b>{name}!</b>
  </div>
);

/** A star that was just won flies up to its level. */
export function StarFlight({ level, onEnd }: { level: number; onEnd(): void }) {
  const el = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const to = document.querySelectorAll("nav button svg")[level]?.getBoundingClientRect(), from = document.querySelector(".board")?.getBoundingClientRect(), star = el.current!;
    if (!to || !from || still()) { onEnd(); return; }
    const place = (x: number, y: number, k: number, turn: number) => `translate(${x}px, ${y}px) scale(${k}) rotate(${turn}deg)`;
    const x0 = from.left + from.width / 2 - 60, y0 = from.top + from.height / 2 - 60, x1 = to.left + to.width / 2 - 60, y1 = to.top + to.height / 2 - 60;
    const run = star.animate([
      { transform: place(x0, y0 + 40, 0.5, -80), opacity: 0, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
      { transform: place(x0, y0, 1.25, 0), opacity: 1, offset: 0.34 },
      { transform: place(x0, y0, 1.15, 0), opacity: 1, offset: 0.5, easing: "cubic-bezier(0.77, 0, 0.175, 1)" },
      { transform: place(x1, y1, 0.18, 216), opacity: 1 },
    ], { duration: 1250, delay: 750, fill: "backwards" });
    run.onfinish = onEnd;
    return () => run.cancel();
  }, [level]);
  return <div className="star-fly" ref={el} aria-hidden><Star weight="fill" /></div>;
}
