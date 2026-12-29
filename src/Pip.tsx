import { useEffect, useRef } from "react";

export type Mood = "calm" | "happy" | "confused" | "worried" | "thinking";
const MOUTH: Record<Mood, string> = { calm: "M86 141 Q100 153 114 141", happy: "M80 137 Q100 166 120 137 Z", confused: "M82 146 Q91 137 100 146 T118 146", worried: "M87 149 Q100 138 113 149", thinking: "M92 145 H108" };
const WORD_MS = 60;
export type Wear = "pencil" | "helmet" | "dizzy" | "wonder" | "bandage" | "gym" | "party" | null;

/** What Pip wears or holds on each level. */
const Outfit = ({ wear }: { wear: Wear }) => {
  switch (wear) {
    case "pencil": return <g className="pencil"><path className="o-red" d="M178 128 L190 60 L204 63 L192 131 Z" /><path className="o-cream" d="M190 60 L200 42 L204 63 Z" /><path className="b-pupil" d="M196 49 L200 42 L201.5 50 Z" /></g>;
    case "helmet": return <g><path className="o-cream" d="M42 70 C42 30 68 10 100 10 C132 10 158 30 158 70 Z" /><path className="o-red" d="M88 11 Q100 8 112 11 L114 70 H86 Z" /><rect className="o-cream o-edge" x="32" y="62" width="136" height="13" rx="6.5" /></g>;
    case "dizzy": return <><Bandage />{[0, 1, 2].map((i) => <circle key={i} className="o-red orbit" r="8" style={{ animationDelay: `${i * -0.6}s` }} />)}</>;
    case "wonder": return <><Bandage /><text className="q q1" x="152" y="42">?</text><text className="q q2" x="18" y="58">?</text></>;
    case "bandage": return <Bandage />;
    case "gym": return <path className="o-red" d="M37 80 Q100 54 163 80 L168 95 Q100 68 32 95 Z" />;
    case "party": return <g><path className="o-red" d="M100 -26 L132 44 Q100 54 68 44 Z" /><path className="o-stripe" d="M88 2 L118 14 M78 24 L128 40" /><circle className="o-cream" cx="100" cy="-26" r="10" /></g>;
    default: return null;
  }
};
const Bandage = () => <g transform="rotate(-24 62 58)"><rect className="o-cream" x="32" y="47" width="62" height="21" rx="10.5" /><path className="b-dots" d="M57 53 V53.1 M57 62 V62.1 M68 53 V53.1 M68 62 V62.1" /></g>;

/** Only voices on this device are used, so nothing Pip says is sent anywhere. */
const deviceVoice = () => window.speechSynthesis?.getVoices().find((v) => v.localService && v.lang.startsWith("en"));

/** The AI as a character. Its words and its face follow what the network really answers. */
export function Pip({ mood, text, sound, wear }: { mood: Mood; text: string; sound: boolean; wear: Wear }) {
  const el = useRef<SVGSVGElement>(null);
  const words = text.split(" ");
  // The eyes follow the pointer, and so the pen.
  useEffect(() => {
    const look = (e: PointerEvent) => {
      const r = el.current?.getBoundingClientRect();
      if (!r) return;
      const x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2, d = Math.max(140, Math.hypot(x, y));
      el.current!.style.setProperty("--x", `${((x / d) * 8).toFixed(1)}px`); el.current!.style.setProperty("--y", `${((y / d) * 8).toFixed(1)}px`);
    };
    addEventListener("pointermove", look, { passive: true });
    return () => removeEventListener("pointermove", look);
  }, []);
  useEffect(() => {
    const v = sound && deviceVoice();
    if (!v) return;
    const say = new SpeechSynthesisUtterance(text);
    say.voice = v; say.lang = v.lang; say.pitch = 1.35; say.rate = 1.05;
    speechSynthesis.speak(say);
    return () => speechSynthesis.cancel();
  }, [sound, text]);

  return (
    <div className={`pip ${mood}`}>
      <div className="bubble">
        <span className="sr" role="status">{text}</span>
        <p key={text} aria-hidden>{words.map((w, i) => <span key={i} style={{ animationDelay: `${i * WORD_MS}ms` }}>{w}{" "}</span>)}</p>
      </div>
      <svg ref={el} className="buddy" viewBox="0 0 200 206" role="img" aria-label={`Pip, the AI. It looks ${mood}.`}>
        <ellipse className="b-shadow" cx="100" cy="198" rx="56" ry="7" />
        <g className="b-all" key={mood}>
          {wear !== "helmet" && wear !== "party" && <><path className="b-line" d="M100 34 Q98 18 110 12" /><circle className="b-body b-tip" cx="113" cy="11" r="8" /></>}
          {wear === "gym" ? <g className="lift"><path className="b-line" d="M36 126 Q8 104 22 58 M164 126 Q192 104 178 58" /><path className="o-bar" d="M-6 46 H206" /><rect className="o-weight" x="-26" y="18" width="20" height="56" rx="8" /><rect className="o-weight" x="206" y="18" width="20" height="56" rx="8" /></g>
            : <><path className="b-line arm-l" d="M34 132 Q14 136 12 118" /><path className="b-line arm-r" d="M166 132 Q186 136 188 118" /></>}
          <path className="b-line" d="M78 184 V196 M122 184 V196" />
          <path className="b-body" d="M28 122 C28 64 58 32 100 32 C142 32 172 64 172 122 C172 168 144 188 100 188 C56 188 28 168 28 122Z" />
          {mood === "happy" ? <path className="b-ink" d="M56 108 Q71 86 86 108 M114 108 Q129 86 144 108" /> : <g className="b-eyes">
            <circle className="b-eye" cx="71" cy="104" r="21" /><circle className="b-eye" cx="129" cy="104" r="21" />
            <g className="b-look"><circle className="b-pupil" cx="71" cy="104" r="11" /><circle className="b-pupil" cx="129" cy="104" r="11" /><circle className="b-eye" cx="75" cy="99" r="3.6" /><circle className="b-eye" cx="133" cy="99" r="3.6" /></g>
          </g>}
          {mood === "worried" && <path className="b-ink" d="M52 80 L78 70 M148 80 L122 70" />}
          {mood === "confused" && <path className="b-ink" d="M52 74 L82 78 M118 70 Q130 60 146 68" />}
          <path className={mood === "happy" ? "b-ink fill" : "b-ink"} d={MOUTH[mood]} />
          <Outfit wear={wear} />
          <ellipse key={text} className="b-talk" cx="100" cy="146" rx="11" ry="9" style={{ animationIterationCount: Math.max(2, Math.ceil((words.length * WORD_MS) / 160)) }} />
        </g>
      </svg>
    </div>
  );
}
