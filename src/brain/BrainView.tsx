import { useEffect, useRef, useState } from "react";
import type { Tuning } from "../engine/lab";
import { COLOURS } from "../palette";
import type { Strike } from "../useLab";
import type { BrainScene } from "./BrainScene";

interface Props {
  tuned: Tuning; alive: Uint8Array; hubs: number[]; strike: Strike | null; focus: number | null; theme: string;
  practising: boolean; gone: boolean[]; invite: number | null; labelAction: string;
  onArea(digit: number): void; onNeuron(neuron: number | null): void; onFocus(digit: number | null): void;
}

export function BrainView(p: Props) {
  const box = useRef<HTMLDivElement>(null);
  const labels = useRef<HTMLDivElement[]>([]);
  const scene = useRef<BrainScene | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const live = useRef(p);
  live.current = p;

  useEffect(() => {
    let gone = false;
    (async () => {
      const [{ BrainScene, openBrain }, res] = await Promise.all([import("./BrainScene"), fetch(`${import.meta.env.BASE_URL}model/brain.bin`)]);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const file = openBrain(await res.arrayBuffer());
      if (gone) return;
      const digitAt = (n: number | null) => { const d = n === null ? -1 : live.current.tuned.digit[n]; return d < 0 ? null : d; };
      let hover: number | null = null;
      scene.current = new BrainScene(box.current!, file, matchMedia("(prefers-reduced-motion: reduce)").matches, {
        onPick: (n) => live.current.onNeuron(n),
        onHover: (n) => { const d = digitAt(n); if (d !== hover) { hover = d; live.current.onFocus(d); } },
      });
      setState("ready");
    })().catch(() => { if (!gone) setState("failed"); });
    return () => { gone = true; scene.current?.dispose(); scene.current = null; };
  }, []);

  const ready = state === "ready";
  useEffect(() => { if (ready) scene.current?.setLabels(labels.current, p.hubs); }, [ready, p.hubs]);
  useEffect(() => { if (ready) scene.current?.setTheme(p.theme); }, [ready, p.theme]);
  useEffect(() => { if (ready) scene.current?.setNeurons(p.tuned, p.alive, p.strike?.centre ?? null); }, [ready, p.tuned, p.alive, p.strike]);
  useEffect(() => { if (ready) scene.current?.setFocus(p.focus); }, [ready, p.focus]);
  useEffect(() => { if (ready) scene.current?.setPractising(p.practising); }, [ready, p.practising]);

  return (
    <div ref={box} className={`brain ${ready ? "ready" : ""}`}>
      {state === "loading" && <p className="brain-note" role="status">Waking up the brain</p>}
      {state === "failed" && <p className="brain-note">Your browser could not draw the 3D brain. Everything still works with the number cards.</p>}
      <div className={`labels ${ready ? "on" : ""}`}>
        {COLOURS.map((c, k) => (
          <div key={k} ref={(el) => { if (el) labels.current[k] = el; }} className="label">
            <button
              style={{ "--c": c } as React.CSSProperties} className={p.gone[k] ? "gone" : p.invite === k ? "invite" : ""} tabIndex={ready ? 0 : -1}
              aria-label={`${p.labelAction} the area for number ${k}`}
              // The brain sways, so hold on to the press even if the label moves away before release.
              onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
              onClick={() => p.onArea(k)} onMouseEnter={() => p.onFocus(k)} onMouseLeave={() => p.onFocus(null)}
              onFocus={() => p.onFocus(k)} onBlur={() => p.onFocus(null)}
            >{k}</button>
          </div>
        ))}
      </div>
    </div>
  );
}
