import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowCounterClockwise, Barbell, Lightning, Moon, SpeakerHigh, SpeakerSlash, Sun } from "@phosphor-icons/react";
import { BrainView } from "./brain/BrainView";
import { DrawPad, inkOf, type Mine } from "./DrawPad";
import { NumberCards } from "./NumberCards";
import { Pip, deviceVoice, type Mood } from "./Pip";
import { PracticeFlight } from "./PracticeFlight";
import { Results, type Outcome, type Record as Found } from "./Results";
import { Science } from "./Science";
import { PIXELS, SHEET, argmax } from "./engine/net";
import { intact, read } from "./engine/lab";
import { COLOURS } from "./palette";
import { SESSION, useLab, type Plan } from "./useLab";
import { an, list, percent } from "./words";

const STEPS = ["Write", "Damage", "Compare", "Recover", "Results"] as const;
type Step = (typeof STEPS)[number] | "Play";
const SIZES = [["Small", 3], ["Medium", 4.5], ["Large", 6]] as const;
const MEDIUM = 4.5;
const WHOLE = intact();

const Num = ({ k }: { k: number }) => <b className="num" style={{ "--c": COLOURS[k] } as React.CSSProperties}>{k}</b>;

export function App() {
  const state = useLab();
  const { lab, error, now, tuned, alive, dead, lost, history, running, plan, strike, scattered, finished, net, netVersion } = state;
  const [step, setStep] = useState<Step>("Write");
  const [mine, setMine] = useState<Mine | null>(null);
  const [target, setTarget] = useState(7); // the number whose area was hit
  const [guess, setGuess] = useState<boolean | null>(null);
  const [found, setFound] = useState<Found | null>(null);
  const [focus, setFocus] = useState<number | null>(null);
  const [radius, setRadius] = useState(MEDIUM);
  const [theme, setTheme] = useState(document.documentElement.dataset.theme!);
  const [voice, setVoice] = useState(false);
  const [canTalk, setCanTalk] = useState(false);
  const [narrow, setNarrow] = useState(() => matchMedia("(max-width: 899px)").matches);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  // What the healthy AI and the present AI make of the visitor's number.
  const meant = useMemo(() => (lab && mine ? argmax(read(lab.healthyNet, mine.image, WHOLE)) : null), [lab, mine]);
  const answer = useMemo(() => (lab && mine ? argmax(read(net.current, mine.image, alive)) : null), [lab, mine, alive, net, netVersion]);

  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => {
    const q = matchMedia("(max-width: 899px)"), f = () => setNarrow(q.matches);
    q.addEventListener("change", f); return () => q.removeEventListener("change", f);
  }, []);
  // Browsers can find their voices a little after the page opens.
  useEffect(() => {
    const synth = window.speechSynthesis, f = () => setCanTalk(!!deviceVoice());
    f(); synth?.addEventListener?.("voiceschanged", f); return () => synth?.removeEventListener?.("voiceschanged", f);
  }, []);
  // Move keyboard and screen reader users to the new step.
  useEffect(() => { if (moved.current) { heading.current?.focus({ preventScroll: true }); scrollTo({ top: 0 }); } }, [step]);
  // Remember what this run measured, for the results.
  useEffect(() => {
    if (step === "Write" || step === "Results" || step === "Play" || !dead || !now || scattered || history.length) return;
    const hit = now.perDigit[target];
    setFound((f) => (f?.digit === target ? { ...f, hit } : { digit: target, hit }));
  }, [step, dead, now, target, alive, scattered, history.length]);
  useEffect(() => { if (step === "Compare" && scattered && now) setFound((f) => f && { ...f, spread: now.perDigit[target] }); }, [step, scattered, now, target]);
  useEffect(() => {
    if (finished && step === "Recover") { const h = history.at(-1)!; setFound((f) => f && { ...f, [plan]: { lost: h.lost, rest: h.rest } }); }
  }, [finished, step, history, plan]);
  // The number travels from the paper to the area that will read it.
  useEffect(() => {
    if (!mine || meant === null || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const from = document.querySelector(".sheet")?.getBoundingClientRect(), to = document.querySelectorAll(".label button")[meant]?.getBoundingClientRect();
    if (!from || !to) return;
    const img = new Image(from.width, from.height);
    img.src = mine.ink; img.className = "sent"; img.alt = "";
    document.body.append(img);
    const x = to.left + to.width / 2 - from.left - from.width / 2, y = to.top + to.height / 2 - from.top - from.height / 2;
    img.style.left = `${from.left}px`; img.style.top = `${from.top + scrollY}px`;
    img.animate([{ transform: "none", opacity: 1 }, { transform: `translate(${x * 0.8}px, ${y * 0.8}px) scale(0.4)`, opacity: 1, offset: 0.75 }, { transform: `translate(${x}px, ${y}px) scale(0.12)`, opacity: 0 }], { duration: 620, easing: "cubic-bezier(0.77, 0, 0.175, 1)" }).finished.finally(() => img.remove());
  }, [mine, meant]);

  /** Real handwriting that the healthy AI reads correctly. */
  const sample = useCallback((k: number, any = false): Mine => {
    const { labels, images } = lab!.test, start = Math.floor(Math.random() * labels.length);
    for (let q = 0; q < labels.length; q++) {
      const s = (start + q) % labels.length, image = images.slice(s * PIXELS, (s + 1) * PIXELS);
      // Skip writing that runs into the edge of the paper.
      const edge = image.some((v, i) => v > 0.1 && (i < 56 || i >= PIXELS - 56 || i % 28 < 2 || i % 28 > 25));
      if ((any || labels[s] === k) && !edge && argmax(read(lab!.healthyNet, image, WHOLE)) === labels[s]) return { image, ink: inkOf(image), byHand: false };
    }
    throw new Error(`No handwriting for ${k}`);
  }, [lab]);

  const write = (m: Mine | null) => { setMine(m); setFocus(null); };
  const strikeArea = (k: number) => { setFocus(null); setTarget(k); setGuess(null); setFound(null); state.hit(lab!.hubs[k], MEDIUM, true); };

  const go = (to: Step) => {
    if (!lab || !now) return;
    moved.current = true;
    setFocus(null);
    if (to === "Write") { state.reset(); setMine(null); setFound(null); setGuess(null); }
    else if (to === "Play") { state.reset(); setRadius(MEDIUM); }
    else {
      // Every step works on its own: jumping ahead supplies the number and the stroke it needs.
      const m = mine ?? sample(7), k = argmax(read(lab.healthyNet, m.image, WHOLE));
      if (!mine) setMine(m);
      if (to === "Compare") setGuess(null);
      if (to === "Results") state.stop(); // shows what was measured, and offers whatever is missing
      else if (!found) strikeArea(k);
      else if (step === "Play" || history.length) state.hit(lab.hubs[target], MEDIUM, true);
      else if (scattered) state.toggleScatter();
    }
    setStep(to);
  };

  const onArea = (k: number) => {
    if (!lab || running) return;
    if (step === "Write") { if (mine) { strikeArea(k); moved.current = true; setStep("Damage"); } else write(sample(k)); }
    else if (step === "Damage") strikeArea(k);
    else if (step === "Play") { setFocus(null); state.hit(lab.hubs[k], radius); }
    else setFocus(k);
  };
  const onNeuron = (n: number | null) => {
    if (n === null || !lab || !tuned) return;
    if (step === "Play") { if (!running) state.hit(n, radius); return; }
    const d = lab.healthyTuning.digit[n];
    if (d >= 0) onArea(d);
  };

  const flip = () => { const t = theme === "dark" ? "light" : "dark"; localStorage.setItem("theme", t); setTheme(t); };
  const gone = lab && now ? lab.healthy.perDigit.map((h, k) => h - now.perDigit[k] >= 0.1) : [];
  const live = history.at(-1), whose = mine?.byHand ? "your" : "this";
  const forgot = mine !== null && answer !== meant;
  const title = (text: React.ReactNode) => <h2 ref={heading} tabIndex={-1}>{text}</h2>;

  const panel = () => {
    if (!lab || !now) return null;
    switch (step) {
      case "Write": return null;
      case "Damage": {
        const own = meant === target, others = lost.filter((k) => k !== target);
        return <>
          {title(own && forgot ? <>Pip can't read {whose} {target} any more.</> : <>Pip forgot how to read {target}s.</>)}
          <p>The stroke killed {dead} of Pip's {SHEET} cells. It now gets <strong>{Math.round(now.perDigit[target] * 100)} out of 100</strong> {target}s right. {others.length ? <>The cells next door handled {list(others)}, so it struggles there too.</> : "Every other number still works."}</p>
          <button className="primary big" onClick={() => go("Compare")}>What if it was spread out?</button>
          <p className="small">{narrow ? "Tap" : "Click"} another area to move the stroke.</p>
        </>;
      }
      case "Compare": {
        const reads = now.perDigit[target] >= 0.85;
        return !scattered ? <>
          {title("Take a guess.")}
          <p>Now {dead} cells die again, but scattered all over instead of in one spot. Will Pip still read {target}s?</p>
          <div className="row">
            <button className="primary big" onClick={() => { setGuess(true); state.toggleScatter(); }}>Yes, you will</button>
            <button className="primary big" onClick={() => { setGuess(false); state.toggleScatter(); }}>No, you won't</button>
          </div>
        </> : <>
          {title(guess === reads ? "You got it right." : reads ? "Surprise. It still can." : "Surprise. It can't.")}
          <p>It lost just as many cells, yet it reads <strong>{Math.round(now.perDigit[target] * 100)} out of 100</strong> {target}s. {reads ? "Every area lost a little, so no skill was wiped out." : "Too many of the cells it needed were hit."}</p>
          <button className="primary big" onClick={() => go("Recover")}>Now help Pip recover</button>
        </>;
      }
      case "Recover": {
        const only = lost.length ? list(lost) : String(target), { mixed, lost: drill } = found ?? {};
        // The words follow the measured result, never the expected one.
        const both = mixed && drill, costly = drill && drill.rest < 0.85, better = both && drill.rest < mixed.rest - 0.05;
        return <>
          {title(running ? "Watch Pip relearn." : both ? (better ? "The mix wins." : "Compare the plans.") : costly ? "It worked, at a price." : mixed || drill ? "Pip learned again." : "Choose Pip's therapy.")}
          <p>{running ? "Dead cells stay dead. The healthy ones are learning their job."
            : both ? (better ? `Drilling ${only} pushed out other skills. Mixed practice repaired the loss and kept the rest.` : "Both plans brought the lost skill back. Compare what happened to the others.")
            : drill ? (costly ? `It reads ${only} again, but look at the others. It started forgetting them.` : `It reads ${only} again. Now try the other plan.`)
            : mixed ? `The healthy cells took over. Would it be better to practise only ${only}?`
            : "Dead cells never come back, so the healthy ones must learn their job. How should it practise?"}</p>
          <div className="plans">
            {(["mixed", "lost"] as const).map((k: Plan) => {
              const on = running && plan === k, o: Outcome | undefined = on ? live : found?.[k];
              return (
                <button key={k} className={`plan ${on ? "on" : ""} ${!running && !found?.[k] ? "fresh" : ""}`} disabled={running || (k === "lost" && !lost.length && !history.length)} onClick={() => state.practise(k)}>
                  <span className="plan-name"><Barbell aria-hidden />{k === "mixed" ? "Practise every number" : `Practise only ${only}`}</span>
                  {o ? <span className="plan-score"><span><b>{percent(o.lost)}</b>of {only}</span><span className={o.rest < 0.8 ? "bad" : ""}><b>{percent(o.rest)}</b>of the others</span></span>
                    : <span className="plan-hint">{k === "mixed" ? "A bit of everything, 0 to 9" : "Drill what was lost"}</span>}
                  {on && <i className="plan-progress" style={{ transform: `scaleX(${Math.min(1, (live?.images ?? 0) / SESSION)})` }} />}
                </button>
              );
            })}
          </div>
          {both && !running && <button className="primary big" onClick={() => go("Results")}>See what you found</button>}
        </>;
      }
      case "Results": {
        const full = found?.spread !== undefined && found.mixed && found.lost;
        return <>
          {title(full ? "You ran a brain experiment." : "Your experiment isn't finished.")}
          {found && <Results r={found} />}
          {!full && <p>{found?.spread === undefined ? "Compare one spot with scattered damage to fill in this page." : "Try both practice plans to fill in this page."}</p>}
          <div className="row">
            {!full && <button className="primary big" onClick={() => go(found?.spread === undefined ? "Compare" : "Recover")}>Continue the experiment</button>}
            {full && <button className="primary big" onClick={() => go("Play")}>Play freely</button>}
            {full && <button className="big" onClick={() => go("Write")}>Write a new number</button>}
          </div>
        </>;
      }
      case "Play": return <>
        {title("Play freely.")}
        <p role="status">{running ? `Practising. It reads ${percent(now.overall)} of all numbers.` : dead === SHEET ? "Every cell is dead, so nothing is left to learn with. Heal it to go on."
          : dead ? `${dead} of ${SHEET} cells are dead. ${lost.length ? `It struggles with ${list(lost)}.` : "It still reads every number."}` : `${narrow ? "Tap" : "Click"} the brain anywhere to place a stroke. Write numbers to test it.`}</p>
        <div className="row">
          {running ? <button className="primary" onClick={state.stop}>Stop practice</button> : <button className="primary" disabled={!dead || dead === SHEET} onClick={() => state.practise("mixed")}><Barbell aria-hidden />Practise</button>}
          <button disabled={!dead} onClick={state.reset}><ArrowCounterClockwise aria-hidden />Heal it</button>
        </div>
        <div className="tabs" role="group" aria-label="Stroke size">{SIZES.map(([name, r]) => <button key={name} aria-pressed={radius === r} onClick={() => setRadius(r)}>{name}</button>)}</div>
      </>;
    }
  };

  const at = STEPS.indexOf(step as (typeof STEPS)[number]), writing = step === "Write", padded = writing || step === "Play";
  // Pip says what the network answers right now. Only the wording is ours.
  const odd = gone.findIndex((g, k) => g && k !== target);
  const [mood, line]: [Mood, string] =
    writing && !mine ? ["calm", "Hi, I'm Pip. Write me a number!"]
    : answer === null || meant === null ? (dead ? ["confused", "Something feels different. Write me a number."] : ["calm", "Write me a number, or tap my brain."])
    : dead === SHEET ? ["confused", "I can't tell any more."]
    : writing ? ["happy", `That's ${an(answer)}!`]
    : step === "Damage" ? (forgot ? ["confused", `Hmm. Is that ${an(answer)}?`] : ["worried", `I still see ${an(answer)}, but ${target}s look strange.`])
    : step === "Compare" ? (!scattered ? ["worried", `Will I still know my ${target}s?`] : forgot ? ["confused", `Hmm. Is that ${an(answer)}?`] : ["happy", `It's ${an(answer)}! I can still read it.`])
    : step === "Recover" && running ? (forgot ? ["thinking", `Let me think. Is it ${an(answer)}?`] : ["happy", `Oh! That's ${an(answer)}!`])
    : step === "Recover" && finished ? (forgot ? ["worried", `I still see ${an(answer)}. Let's try more.`] : odd >= 0 && plan === "lost" ? ["worried", `It's ${an(answer)}! But now ${odd}s look strange.`] : ["happy", `It's ${an(answer)} again. Thank you!`])
    : step === "Recover" ? ["worried", forgot ? `I see ${an(answer)}. Can you help me?` : `Can you help me with ${target}s?`]
    : step === "Results" ? (found?.spread !== undefined && found.mixed && found.lost ? ["happy", "Thanks for helping me learn!"] : ["calm", "We're not finished yet."])
    : forgot ? ["confused", `Hmm. Is that ${an(answer)}?`] : [running ? "thinking" : "happy", `I see ${an(answer)}.`];
  return (
    <>
      <header>
        <button className="brand" onClick={() => go("Write")}>Lesion Lab</button>
        <nav className="steps" aria-label="Steps">
          {STEPS.map((s, i) => <button key={s} aria-current={s === step ? "step" : undefined} className={i < at ? "done" : ""} onClick={() => go(s)}>{s}</button>)}
        </nav>
        <div className="header-end">
          <a href="#science">The science</a>
          {canTalk && <button className="icon" aria-pressed={voice} onClick={() => setVoice(!voice)} aria-label="Pip's voice">{voice ? <SpeakerHigh aria-hidden /> : <SpeakerSlash aria-hidden />}</button>}
          <button className="icon" onClick={flip} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} colours`}>{theme === "dark" ? <Sun aria-hidden /> : <Moon aria-hidden />}</button>
        </div>
      </header>
      <main>
        <div className={`stage at-${step.toLowerCase()} ${mine ? "has-mine" : ""}`}>
          {!error && (
            <Pip mood={lab ? mood : "thinking"} text={lab ? line : "Waking up"} voice={voice} struck={strike?.at}>
              {lab && tuned && (
                <BrainView
                  tuned={tuned} alive={alive} hubs={lab.hubs} strike={strike} theme={theme} practising={running} gone={gone}
                  focus={focus !== null ? (gone[focus] ? null : focus) : writing ? meant : null}
                  invite={writing && mine ? meant : null} labelAction={writing && !mine ? "Show a number for" : step === "Compare" || step === "Recover" || step === "Results" ? "Show" : "Damage"}
                  onArea={onArea} onNeuron={onNeuron} onFocus={setFocus}
                />
              )}
              {running && lab && <PracticeFlight set={lab.practice} only={plan === "lost" ? lost : null} />}
            </Pip>
          )}
          <div className="panel">
            {error ? <div role="alert" className="copy"><h2>Pip did not load.</h2><p>{error}. Check your connection, then try again.</p><button className="primary" onClick={state.retry}>Try again</button></div> : <>
              {writing && <div className="copy" key={mine ? "read" : "empty"}>
                {mine && meant !== null ? <>
                  {title(<>Pip sees {meant === 8 ? "an" : "a"} <Num k={meant} />.</>)}
                  <p>Pip has {SHEET} artificial brain cells. The lit ones became its experts on {meant}s.</p>
                </> : <>
                  <h1 ref={heading} tabIndex={-1}>What happens when an AI has a stroke?</h1>
                  <p>Meet Pip, a small artificial brain. Write it a number, damage it, then help it recover.</p>
                </>}
              </div>}
              {!padded && <div className={`copy ${mine && step !== "Results" ? "follows" : ""}`} key={`${step}-${scattered}`}>
                {mine && step !== "Results" && <img className="mine" src={mine.ink} alt={`The number being followed, ${meant}`} />}
                {panel()}
              </div>}
              {step === "Play" && <div className="copy">{panel()}</div>}
              {padded && <DrawPad mine={mine} ready={!!lab} onMine={write} onPick={() => write(sample(0, true))} />}
              {writing && mine && meant !== null && <div className="copy" key="act"><button className="primary big" onClick={() => go("Damage")}><Lightning weight="fill" aria-hidden />Give Pip a stroke</button></div>}
            </>}
          </div>
          {!writing && step !== "Results" && <NumberCards state={state} focus={focus} action={step === "Damage" || step === "Play" ? "Damage" : "Show"} onPick={onArea} onFocus={setFocus} />}
        </div>
        <Science />
      </main>
    </>
  );
}
