import { useEffect, useRef } from "react";

export type Mood = "calm" | "happy" | "confused" | "worried" | "thinking";
const MOUTH: Record<Mood, string> = { calm: "M144 82 Q160 93 176 82", happy: "M138 76 Q160 106 182 76", confused: "M138 90 Q149 76 160 87 T182 85", worried: "M144 92 Q160 78 176 92", thinking: "M150 88 H172" };
const WORD_MS = 75;

/** Only voices on this device are used, so nothing Pip says is sent anywhere. */
export const deviceVoice = () => window.speechSynthesis?.getVoices().find((v) => v.localService && v.lang.startsWith("en"));

interface Props { mood: Mood; text: string; voice: boolean; struck: number | undefined; children: React.ReactNode }

/** The AI as one character: its brain in a glass head, its face below. Its words follow what the network really answers. */
export function Pip({ mood, text, voice, struck, children }: Props) {
  const body = useRef<HTMLDivElement>(null);
  const face = useRef<SVGSVGElement>(null);
  const words = text.split(" ");

  // Pip's eyes follow the pointer, and so the pen.
  useEffect(() => {
    const look = (e: PointerEvent) => {
      const el = face.current, r = el?.getBoundingClientRect();
      if (!el || !r) return;
      const x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2, d = Math.max(160, Math.hypot(x, y));
      el.style.setProperty("--x", `${((x / d) * 20).toFixed(1)}px`); el.style.setProperty("--y", `${((y / d) * 9).toFixed(1)}px`);
    };
    addEventListener("pointermove", look, { passive: true });
    return () => removeEventListener("pointermove", look);
  }, []);
  // A stroke jolts the whole head. Good news makes it hop.
  const move = (frames: Keyframe[], duration: number) => { if (!matchMedia("(prefers-reduced-motion: reduce)").matches) body.current?.animate(frames, { duration, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }); };
  useEffect(() => {
    if (struck) move([{ transform: "none" }, { transform: "translateX(-14px) rotate(-3deg)" }, { transform: "translateX(11px) rotate(2.4deg)" }, { transform: "translateX(-6px) rotate(-1.2deg)" }, { transform: "none" }], 620);
  }, [struck]);
  useEffect(() => {
    if (mood === "happy") move([{ transform: "none" }, { transform: "translateY(-16px)" }, { transform: "translateY(0) scale(1.012, 0.985)" }, { transform: "none" }], 560);
  }, [mood]);
  useEffect(() => {
    const v = voice && deviceVoice();
    if (!v) return;
    const say = new SpeechSynthesisUtterance(text);
    say.voice = v; say.lang = v.lang; say.pitch = 1.35; say.rate = 1.05;
    speechSynthesis.speak(say);
    return () => speechSynthesis.cancel();
  }, [voice, text]);

  return (
    <div className={`pip ${mood}`}>
      <div className="bubble">
        <span className="sr" role="status">{text}</span>
        <p key={text} aria-hidden>{words.map((w, i) => <span key={i} className={/^\d/.test(w) ? "said-n" : ""} style={{ animationDelay: `${i * WORD_MS}ms` }}>{w}{" "}</span>)}</p>
      </div>
      <div className="pip-body" ref={body}>
        <div className="dome">{children}</div>
        <svg className="pip-face" ref={face} viewBox="-16 0 352 132" role="img" aria-label={`Pip, the AI. It looks ${mood}.`}>
          <rect className="pip-ear" x="-14" y="38" width="36" height="60" rx="18" /><rect className="pip-ear" x="298" y="38" width="36" height="60" rx="18" />
          <rect className="pip-shell" x="0" y="0" width="320" height="130" rx="58" />
          <rect className="pip-screen" x="24" y="16" width="272" height="98" rx="46" />
          <g className="pip-look">
            <g className="pip-eyes"><rect className="eye left" x="94" y="34" width="24" height="40" rx="12" /><rect className="eye right" x="202" y="34" width="24" height="40" rx="12" /></g>
            <g className="pip-joy"><path d="M88 62 Q106 32 124 62" /><path d="M196 62 Q214 32 232 62" /></g>
            <path className="pip-mouth" d={MOUTH[mood]} />
            <ellipse key={text} className="pip-talk" cx="160" cy="87" rx="15" ry="11" style={{ animationIterationCount: Math.max(2, Math.ceil((words.length * WORD_MS) / 170)) }} />
          </g>
        </svg>
      </div>
    </div>
  );
}
