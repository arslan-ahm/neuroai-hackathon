import { useEffect, useMemo, useRef } from "react";
import { Check, X } from "@phosphor-icons/react";
import { DIGITS, PIXELS, argmax } from "./engine/net";
import { intact, read } from "./engine/lab";
import { COLOURS } from "./palette";
import { percent } from "./words";
import type { LabState } from "./useLab";

export function Handwriting({ image }: { image: Float32Array }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!.getContext("2d")!, out = c.createImageData(28, 28);
    // Ink only, so the paper colour comes from the page.
    for (let i = 0; i < PIXELS; i++) { out.data[i * 4] = 24; out.data[i * 4 + 1] = 27; out.data[i * 4 + 2] = 62; out.data[i * 4 + 3] = image[i] * 255; }
    c.putImageData(out, 0, 0);
  }, [image]);
  return <canvas ref={ref} width={28} height={28} aria-hidden />;
}

interface Props { state: LabState; focus: number | null; action: string; onPick(k: number): void; onFocus(k: number | null): void }

/** Ten real handwritten numbers with the AI's live answer under each. */
export function NumberCards({ state, focus, action, onPick, onFocus }: Props) {
  const { lab, now, net, netVersion, alive } = state;
  const examples = useMemo(() => {
    if (!lab) return [];
    const whole = intact(), { images, labels } = lab.test;
    return Array.from({ length: DIGITS }, (_, k) => {
      let pick = labels.indexOf(k);
      for (let s = pick; s < labels.length && labels[s] === k; s++) {
        const p = read(lab.healthyNet, images.subarray(s * PIXELS, (s + 1) * PIXELS), whole);
        if (argmax(p) === k && p[k] > 0.97) { pick = s; break; }
      }
      return images.slice(pick * PIXELS, (pick + 1) * PIXELS);
    });
  }, [lab]);
  // netVersion marks changes inside the mutable network.
  const answers = useMemo(() => examples.map((img) => argmax(read(net.current, img, alive))), [examples, alive, net, netVersion]);
  if (!lab || !now) return null;
  return (
    <section className="cards" aria-label="What the AI reads">
      <p className="cards-title"><b>Other people's handwriting.</b> Pip's answer, and how often it gets that number right.</p>
      <ul onMouseLeave={() => onFocus(null)}>
        {examples.map((img, k) => {
          const right = answers[k] === k, score = now.perDigit[k];
          return (
            <li key={k}>
              <button
                className={`card ${right ? "" : "wrong"} ${focus === k ? "focus" : ""}`} style={{ "--c": COLOURS[k] } as React.CSSProperties}
                aria-label={`Handwritten ${k}. The AI reads ${answers[k]}. It gets ${percent(score)} of them right. ${action} its area.`}
                onClick={() => onPick(k)} onMouseEnter={() => onFocus(k)} onFocus={() => onFocus(k)} onBlur={() => onFocus(null)}
              >
                <span className="paper"><Handwriting image={img} /></span>
                <span className="answer" key={answers[k]}>{right ? <Check weight="bold" aria-hidden /> : <X weight="bold" aria-hidden />}{answers[k]}</span>
                <span className="score">{percent(score)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
