import { useEffect, useRef } from "react";
import { PIXELS } from "./engine/net";
import type { ImageSet } from "./engine/lab";

/** While the AI practises, some of the actual practice images fly into the brain. */
export function PracticeFlight({ set, only }: { set: ImageSet; only: number[] | null }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const pool = Array.from(set.labels.keys()).filter((s) => !only || only.includes(set.labels[s]));
    const timer = setInterval(() => {
      const box = layer.current;
      if (!box || document.hidden) return;
      const s = pool[Math.floor(Math.random() * pool.length)], c = document.createElement("canvas");
      c.width = c.height = 28;
      const g = c.getContext("2d")!, out = g.createImageData(28, 28);
      for (let i = 0; i < PIXELS; i++) out.data.set([24, 27, 62, set.images[s * PIXELS + i] * 255], i * 4);
      g.putImageData(out, 0, 0);
      box.append(c);
      const w = box.clientWidth, h = box.clientHeight, y0 = h * (0.15 + Math.random() * 0.6);
      const x1 = w * (0.4 + Math.random() * 0.2), y1 = h * (0.34 + Math.random() * 0.14);
      const at = (x: number, y: number, k: number) => `translate(${x}px, ${y}px) scale(${k})`;
      c.animate(
        [
          { transform: at(-70, y0, 0.9), opacity: 0 },
          { transform: at(w * 0.14, y0 * 0.8 + y1 * 0.2, 1), opacity: 1, offset: 0.3 },
          { transform: at(x1, y1, 0.3), opacity: 0 },
        ],
        { duration: 1100, easing: "cubic-bezier(0.77, 0, 0.175, 1)" },
      ).finished.then(() => c.remove(), () => c.remove());
    }, 170);
    return () => { clearInterval(timer); layer.current?.replaceChildren(); };
  }, [set, only]);
  return <div className="flight" ref={layer} aria-hidden />;
}
