import { memo, useEffect, useMemo, useState } from "react";
import { strokeCells, type Tuning } from "../engine/lab";
import { COLOURS } from "../palette";
import { Cloud } from "../Scenery";
import type { Strike } from "../useLab";
import { H, W, layOut, openBrain } from "./layout";

interface Flat { at: [number, number][]; outline: string }
let flat: Promise<Flat> | null = null;

async function load(): Promise<Flat> {
  const res = await fetch(`${import.meta.env.BASE_URL}model/brain.bin`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const { at, faces } = layOut(openBrain(await res.arrayBuffer()));
  // Every triangle of the surface, filled with one colour, leaves the outline of the brain.
  const c = document.createElement("canvas"); c.width = W * 2; c.height = H * 2;
  const g = c.getContext("2d")!; g.scale(2, 2); g.lineWidth = 25; g.lineJoin = "round"; g.beginPath();
  for (let q = 0; q < faces.length; q += 6) { g.moveTo(faces[q], faces[q + 1]); g.lineTo(faces[q + 2], faces[q + 3]); g.lineTo(faces[q + 4], faces[q + 5]); g.closePath(); }
  g.stroke(); g.fill();
  return { at, outline: `url(${c.toDataURL()})` };
}
export const loadFlat = () => (flat ??= load().catch((e) => { flat = null; throw e; }));

/** When a sprinkled drop lands on this cell, in ms. */
const lands = (i: number) => 260 + ((i * 53) % 700);
/** Lightning from the cloud down to a cell. */
const bolt = ([x, y]: [number, number]) => { const top = 26, h = y - top; return `M${x + 4} ${top} L${x - 13} ${top + h * 0.38} L${x + 9} ${top + h * 0.44} L${x - 9} ${top + h * 0.74} L${x + 7} ${top + h * 0.78} L${x} ${y}`; };

interface Props {
  tuned: Tuning; alive: Uint8Array; hubs: number[]; gone: boolean[]; strike: Strike | null;
  focus: number | null; // only this number's cells stay bright
  labels: (k: number) => boolean; hint: number | null;
  storm: boolean; rain: boolean; // one stroke, or damage sprinkled everywhere
  busy: boolean; radius: number; onCell?: (cell: number) => void;
}

/** Pip's brain: one dot for each real cell, in the colour of the number it reacts to most. */
export const FlatBrain = memo(function FlatBrain({ tuned, alive, hubs, gone, strike, focus, labels, hint, storm, rain, busy, radius, onCell }: Props) {
  const [f, setF] = useState<Flat | null>(null);
  const [failed, setFailed] = useState(false);
  const [aim, setAim] = useState<number | null>(null);
  const get = () => { setFailed(false); loadFlat().then(setF, () => setFailed(true)); };
  useEffect(get, []);
  const aimed = useMemo(() => new Set(onCell && aim !== null ? strokeCells(alive, aim, radius) : []), [onCell, aim, alive, radius]);

  const cellAt = (e: React.MouseEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H;
    let best = 0, near = Infinity;
    f!.at.forEach(([a, b], i) => { const d = Math.hypot(a - x, b - y); if (d < near) { near = d; best = i; } });
    return near < 36 ? best : null;
  };
  if (failed) return <div className="flat none"><p>Pip's brain did not load.</p><button onClick={get}>Try again</button></div>;
  if (!f) return <div className="flat none" role="status">Loading Pip's brain</div>;
  const from = strike && f.at[strike.centre], hub = focus === null ? null : f.at[hubs[focus]], above = aim !== null ? f.at[aim][0] : from ? from[0] : W * 0.36;
  const far = (x: number, y: number, o: [number, number]) => Math.hypot(x - o[0], y - o[1]);
  return (
    <div className={`flat ${onCell ? "tap" : ""}`}>
      <div className="outline" style={{ maskImage: f.outline, WebkitMaskImage: f.outline }} />
      <svg
        viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Pip's brain. Each dot is one artificial brain cell."
        onClick={(e) => { const c = onCell && cellAt(e); if (typeof c === "number") { setAim(null); onCell!(c); } }}
        onPointerMove={(e) => { if (onCell && e.pointerType === "mouse") { const c = cellAt(e); if (c !== aim) setAim(c); } }}
        onPointerLeave={() => setAim(null)}
      >
        {f.at.map(([x, y], i) => {
          const d = tuned.digit[i], live = !!alive[i], bright = focus === null || focus === d;
          return <circle
            key={i} cx={x} cy={y} r={!live || d < 0 ? 3.4 : bright ? 6.9 : 5}
            className={`${!live ? "dead" : d < 0 ? "quiet" : bright ? "" : "dim"} ${aimed.has(i) ? "aim" : ""} ${live && hub && focus === d ? "lit" : live && d >= 0 && !hub && i % (busy ? 6 : 17) === 3 ? "spark" : ""}`}
            // Cells die outwards from the place that was hit, or one by one as the drops land. A read number ripples out too.
            style={{ fill: live && d >= 0 ? COLOURS[d] : undefined, transitionDelay: live ? undefined : from ? `${Math.round(120 + far(x, y, from) * 2.4)}ms` : rain ? `${lands(i)}ms` : undefined, animationDelay: hub ? `${Math.round(560 + far(x, y, hub) * 5)}ms` : `${(i * 131) % 2400}ms` }}
          />;
        })}
        {rain && f.at.map(([x, y], i) => !alive[i] && <circle key={`d${i}`} className="drop" cx={x} cy={y} r="4.5" style={{ "--fall": `${-y - 20}px`, animationDelay: `${lands(i) - 260}ms` } as React.CSSProperties} />)}
        {from && <g key={strike.at} className="bolt"><path pathLength={1} d={bolt(from)} /><path pathLength={1} d={bolt(from)} /></g>}
      </svg>
      {storm && <div className="sky" style={{ transform: `translateX(${(above / W) * 100}%)` }}><Cloud /></div>}
      {from && <div key={strike.at} className="zap" aria-hidden style={{ left: `${(from[0] / W) * 100}%`, top: `${(from[1] / H) * 100}%` }} />}
      {hubs.map((h, k) => {
        const at = { "--c": COLOURS[k], left: `${(f.at[h][0] / W) * 100}%`, top: `${(f.at[h][1] / H) * 100}%` } as React.CSSProperties;
        const look = `tag ${labels(k) ? "" : "hid"} ${gone[k] ? "gone" : ""} ${hint === k ? "hinted" : ""}`;
        return onCell
          ? <button key={k} className={look} style={at} data-k={k} aria-label={`Strike the cells for number ${k}`} onClick={() => onCell(h)}>{k}</button>
          : <span key={k} className={look} style={at} data-k={k} aria-hidden>{k}</span>;
      })}
    </div>
  );
});
