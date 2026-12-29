import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowCounterClockwise, Barbell, Lightning, Moon, PencilSimple, SpeakerHigh, SpeakerSlash, Star, Sun } from "@phosphor-icons/react";
import { FlatBrain, loadFlat } from "./brain/FlatBrain";
import { DrawPad, inkOf, type Mine } from "./DrawPad";
import { Pip, type Mood, type Wear } from "./Pip";
import { PracticeFlight } from "./PracticeFlight";
import { Results, type Record as Found } from "./Results";
import { Neurons, Splash, StarFlight } from "./Scenery";
import { Science } from "./Science";
import { PIXELS, argmax } from "./engine/net";
import { intact, read } from "./engine/lab";
import { COLOURS } from "./palette";
import { play } from "./sound";
import { SESSION, useLab, type Plan } from "./useLab";
import { an, list } from "./words";

const LEVELS = ["Teach", "Strike", "Guess", "Heal"] as const;
const TEACH = 0, STRIKE = 1, GUESS = 2, HEAL = 3, END = 4, FREE = 5;
const SHOTS = 3;
const SIZES = [["Small", 3], ["Medium", 4.5], ["Large", 6]] as const;
const MEDIUM = 4.5;
const WHOLE = intact();
const NO_STARS = [false, false, false, false];
const of100 = (v: number) => `${Math.round(v * 100)} out of 100`;
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function App() {
  const state = useLab();
  const { lab, error, now, tuned, alive, dead, lost, history, running, plan, strike, scattered, finished, net, netVersion } = state;
  const [level, setLevel] = useState<number>(TEACH);
  const [stars, setStars] = useState(NO_STARS);
  const [mine, setMine] = useState<Mine | null>(null);
  const [writing, setWriting] = useState(false); // the paper is open during free play
  const [shots, setShots] = useState(0);
  const [guess, setGuess] = useState<boolean | null>(null);
  const [found, setFound] = useState<Found | null>(null);
  const [radius, setRadius] = useState(MEDIUM);
  const [theme, setTheme] = useState(document.documentElement.dataset.theme!);
  const [sound, setSound] = useState(false);
  const [flying, setFlying] = useState<number | null>(null); // a star on its way to its level
  const landed = useCallback(() => setFlying(null), []);
  const heading = useRef<HTMLHeadingElement>(null);
  const spot = useRef<number | null>(null); // where the winning stroke landed
  const paper = useRef<DOMRect | null>(null);
  const moved = useRef(false);

  // What the healthy AI and the present AI make of the visitor's number.
  const meant = useMemo(() => (lab && mine ? argmax(read(lab.healthyNet, mine.image, WHOLE)) : null), [lab, mine]);
  const answer = useMemo(() => (lab && mine ? argmax(read(net.current, mine.image, alive)) : null), [lab, mine, alive, net, netVersion]);
  const right = now && meant !== null ? now.perDigit[meant] : 0; // how often it still reads that number
  const forgot = dead > 0 && !scattered && !history.length && meant !== null && lost.includes(meant) && (answer !== meant || right < 0.5);
  const holds = right >= 0.85;
  const end = finished ? history.at(-1)! : null;
  const healed = !!end && end.lost > 0.8 && end.rest > 0.85;

  const noise = useCallback((n: Parameters<typeof play>[0]) => { if (sound) play(n); }, [sound]);
  const award = (l: number) => { if (!stars[l]) { setStars((s) => s.map((v, i) => v || i === l)); setFlying(l); noise("star"); } };

  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => { loadFlat().catch(() => {}); }, []); // the brain view reports a failure itself
  useEffect(() => { if (moved.current) { heading.current?.focus({ preventScroll: true }); scrollTo({ top: 0 }); } }, [level]);
  // A pressed button can disappear with the step it belonged to. Keep the keyboard's place.
  useEffect(() => { if (moved.current && document.activeElement === document.body) heading.current?.focus({ preventScroll: true }); }, [level, forgot, running, guess, writing]);
  // Stars, each for something the network really did.
  useEffect(() => { if (level === TEACH && meant !== null) award(TEACH); }, [level, meant]);
  useEffect(() => { if (level === STRIKE && forgot && shots > 0 && shots <= SHOTS) award(STRIKE); }, [level, forgot, shots]);
  useEffect(() => { if (level === GUESS && scattered && guess !== null) { if (guess === holds) award(GUESS); else noise("miss"); } }, [level, scattered, guess]);
  useEffect(() => { if (level === HEAL && end) { if (healed) award(HEAL); else noise("miss"); } }, [level, end]);
  useEffect(() => { if (strike && level !== END) noise("zap"); }, [strike]);
  // Remember what this run measured, for the last page.
  useEffect(() => { if (level >= STRIKE && level <= HEAL && forgot) setFound((f) => (f?.digit === meant && f.hit === right ? f : { digit: meant!, hit: right })); }, [level, forgot, meant, right]);
  useEffect(() => { if (level === GUESS && scattered) setFound((f) => f && { ...f, spread: right }); }, [level, scattered, right]);
  useEffect(() => { if (level === HEAL && end) setFound((f) => f && { ...f, [plan]: { lost: end.lost, rest: end.rest } }); }, [level, end, plan]);
  // The number flies from the paper to the cells that read it.
  useEffect(() => {
    const from = paper.current; paper.current = null;
    if (!from || !mine || meant === null || still()) return;
    const frame = requestAnimationFrame(() => {
      const to = document.querySelector(`.tag[data-k="${meant}"]`)?.getBoundingClientRect();
      if (!to) return;
      const img = new Image(from.width, from.height);
      img.src = mine.ink; img.className = "sent"; img.alt = ""; document.body.append(img);
      img.style.left = `${from.left}px`; img.style.top = `${from.top + scrollY}px`;
      const x = to.left + to.width / 2 - from.left - from.width / 2, y = to.top + to.height / 2 - from.top - from.height / 2;
      img.animate([{ transform: "none", opacity: 1 }, { transform: `translate(${x * 0.8}px, ${y * 0.8}px) scale(0.4)`, opacity: 1, offset: 0.75 }, { transform: `translate(${x}px, ${y}px) scale(0.12)`, opacity: 0 }], { duration: 640, easing: "cubic-bezier(0.77, 0, 0.175, 1)" }).finished.finally(() => img.remove());
    });
    return () => cancelAnimationFrame(frame);
  }, [mine, meant]);

  /** Real handwriting that the healthy AI reads correctly. */
  const sample = useCallback((k = Math.floor(Math.random() * 10)): Mine => {
    const { labels, images } = lab!.test, start = Math.floor(Math.random() * labels.length);
    for (let q = 0; q < labels.length; q++) {
      const s = (start + q) % labels.length, image = images.slice(s * PIXELS, (s + 1) * PIXELS);
      // Skip writing that runs into the edge of the paper.
      const edge = image.some((v, i) => v > 0.1 && (i < 56 || i >= PIXELS - 56 || i % 28 < 2 || i % 28 > 25));
      if (labels[s] === k && !edge && argmax(read(lab!.healthyNet, image, WHOLE)) === k) return { image, ink: inkOf(image), byHand: false };
    }
    throw new Error(`No handwriting for ${k}`);
  }, [lab]);

  const write = (m: Mine | null) => { paper.current = m ? (document.querySelector(".sheet")?.getBoundingClientRect() ?? null) : null; if (m) noise("read"); setMine(m); setWriting(false); };
  const enter = (to: number) => { moved.current = true; setLevel(to); };
  const restart = () => { state.reset(); setMine(null); setFound(null); setGuess(null); setShots(0); spot.current = null; };

  /** Any level can be opened at any time. It gets the number and the stroke it needs. */
  const jump = (to: number) => {
    if (!lab) return;
    setWriting(false);
    if (to === TEACH) restart();
    else {
      const m = mine ?? sample(7), k = argmax(read(lab.healthyNet, m.image, WHOLE));
      if (!mine) setMine(m);
      if (to === STRIKE) { state.reset(); setShots(0); }
      else state.hit(spot.current ?? lab.hubs[k], MEDIUM, true);
      if (to !== HEAL) setGuess(null);
    }
    enter(to);
  };
  const shoot = useCallback((cell: number) => { setShots((n) => n + 1); spot.current = cell; state.hit(cell, MEDIUM, true); }, [state.hit]);
  const add = useCallback((cell: number) => state.hit(cell, radius), [state.hit, radius]);
  const answerGuess = (g: boolean) => { setGuess(g); state.toggleScatter(); };
  const flip = () => { const t = theme === "dark" ? "light" : "dark"; localStorage.setItem("theme", t); setTheme(t); };

  const gone = useMemo(() => (lab && now ? lab.healthy.perDigit.map((h, k) => h - now.perDigit[k] >= 0.1) : []), [lab, now]);
  const struck = level === STRIKE && dead > 0 && strike && lab ? lab.healthyTuning.digit[strike.centre] : -1;
  const hinted = level === STRIKE && shots >= SHOTS && !forgot;
  const labels = useCallback((k: number) => (level === TEACH ? k === meant : level === STRIKE ? forgot || k === struck || (hinted && k === meant) : true), [level, meant, forgot, struck, hinted]);
  const only = lost.length > 2 ? "the lost ones" : lost.length ? list(lost) : `${meant ?? ""}`;
  const other: Plan = plan === "mixed" ? "lost" : "mixed";
  const planName = (p: Plan) => (p === "mixed" ? "Every number" : `Only ${only}`);
  const won = stars.filter(Boolean).length;
  const onPaper = (level === TEACH && !mine) || (level === FREE && writing);

  let mood: Mood = "calm", say = "", action: React.ReactNode = null;
  const next = (to: number, before?: () => void) => <button className="primary" onClick={() => { before?.(); enter(to); }}>Next level</button>;
  const train = (p: Plan, main = true) => <button key={p} className={main ? "primary" : ""} disabled={!lost.length || scattered} onClick={() => state.practise(p)}>{planName(p)}</button>;
  if (!lab) { mood = "thinking"; say = "Waking up"; }
  else if (level === TEACH) {
    if (meant === null) say = "Hi, I'm Pip! Write me a number.";
    else { mood = "happy"; say = `That's ${an(meant)}! It lights up these cells. Remember where they are.`; action = <><button onClick={() => write(null)}>Write again</button>{next(STRIKE, () => { state.reset(); setShots(0); })}</>; }
  } else if (level === STRIKE) {
    if (forgot) {
      mood = "confused";
      say = answer !== meant ? `Is that ${an(answer!)}? You made me forget your ${meant}!` : `I can still read yours, but I miss most other ${meant}s now.`;
      action = next(GUESS, () => setGuess(null));
    } else if (!dead) { mood = "worried"; say = `Now strike my brain! Can you hit my ${meant} cells and make me forget them?`; }
    else {
      mood = "happy";
      say = answer !== meant && !hinted ? `Yours looks like ${an(answer!)}, but I still read most ${meant}s. Aim for the middle.` : hinted && answer !== meant ? `I still read most ${meant}s! Here's a hint: they are marked now.` : hinted ? `I still see ${an(meant!)}! Here's a hint: my ${meant} cells are marked now.` : struck === meant ? `So close! I still see ${an(meant!)}. Aim for the middle.` : struck >= 0 ? `Missed! Those were my ${struck}s. I still see ${an(meant!)}.` : `Missed! Those cells were quiet. I still see ${an(meant!)}.`;
      if (hinted) action = <button className="primary" onClick={() => shoot(lab.hubs[meant!])}>Strike for me</button>;
    }
  } else if (level === GUESS) {
    if (guess === null || !scattered) {
      mood = "worried"; say = `What if just as many cells die, but sprinkled all over? Will I still read ${meant}s?`;
      action = <><button className="primary" onClick={() => answerGuess(true)}>Yes</button><button className="primary" onClick={() => answerGuess(false)}>No</button></>;
    } else {
      mood = holds ? "happy" : "worried";
      say = `${guess === holds ? "You got it!" : "Surprise!"} I read ${of100(right)}. ${holds ? "Each skill lost a little, so none was wiped out." : "Too many of my cells were hit."}`;
      action = next(HEAL, () => state.toggleScatter());
    }
  } else if (level === HEAL) {
    if (running) { mood = "thinking"; say = "I'm practising! Dead cells stay dead, so watch the others learn."; action = <div className="progress" role="progressbar" aria-label="Practice" aria-valuenow={Math.round(((history.at(-1)?.images ?? 0) / SESSION) * 100)}><Barbell aria-hidden /><i><b style={{ transform: `scaleX(${(history.at(-1)?.images ?? 0) / SESSION})` }} /></i></div>; }
    else if (end) {
      mood = healed ? "happy" : "worried";
      const mineBack = answer === meant ? `It's ${an(meant!)} again!` : `I know more ${meant}s now, but yours still looks like ${an(answer!)}.`;
      say = end.rest > 0.85 ? `${mineBack} And I read ${of100(end.rest)} of the others.` : `${mineBack} But I forgot others. I only read ${of100(end.rest)} of them.`;
      const tried = found?.[other];
      const finish = <button key="finish" className={healed || tried ? "primary" : ""} onClick={() => { noise("win"); enter(END); }}>Finish</button>;
      action = tried ? finish : healed ? <><button onClick={() => state.practise(other)}>Try {plan === "mixed" ? `only ${only}` : "every number"}</button>{finish}</> : <>{finish}<button className="primary" onClick={() => state.practise(other)}>Try {plan === "mixed" ? `only ${only}` : "every number"}</button></>;
    } else { mood = "worried"; say = "Back to my stroke. Healthy cells must learn the lost job. What should I practise?"; action = <>{train("mixed")}{train("lost")}</>; }
  } else if (level === END) { mood = "happy"; say = won === 4 ? "We did it! Thank you!" : "Thanks for playing! Pick a level above to win its star."; }
  else {
    mood = running ? "thinking" : dead && (lost.length || answer !== meant) ? "confused" : "happy";
    say = running ? "I'm practising!" : writing ? "Write me another number." : !dead ? "Strike me anywhere, as often as you like!" : `${answer !== null ? `I see ${an(answer)}. ` : ""}${dead} of my cells are gone${lost.length ? `, and I struggle with ${list(lost)}` : ", but I'm fine"}.`;
    if (!writing) action = <>
      <div className="sizes" role="group" aria-label="Stroke size">{SIZES.map(([n, r]) => <button key={n} aria-pressed={radius === r} onClick={() => setRadius(r)}>{n}</button>)}</div>
      <button disabled={!dead} onClick={state.reset}><ArrowCounterClockwise aria-hidden />Heal</button>
      <button className="primary" disabled={!lost.length || running} onClick={() => state.practise("mixed")}>Practise</button>
    </>;
  }

  const wear: Wear = level === TEACH ? "pencil" : level === STRIKE ? (forgot ? "dizzy" : "helmet") : level === GUESS ? (scattered && guess !== null ? "bandage" : "wonder") : level === END ? "party" : running ? "gym" : level === HEAL && !healed ? "bandage" : null;
  const onCell = running || !lab ? undefined : level === STRIKE && !forgot ? shoot : level === FREE ? add : undefined;
  return (
    <>
      <main className={`game ${level === TEACH ? "teach" : level === END ? "end" : ""} ${level === FREE ? "free" : ""}`}>
        <Neurons />
        <header>
          <button className="brand" onClick={() => { restart(); setStars(NO_STARS); setWriting(false); enter(TEACH); }}>Lesion Lab</button>
          <nav aria-label="Levels">
            {LEVELS.map((name, i) => (
              <button key={name} disabled={!lab} aria-current={i === level ? "step" : undefined} aria-label={`${name}, ${stars[i] ? "star won" : "no star yet"}`} onClick={() => jump(i)}>
                <Star key={`${stars[i]}`} className={stars[i] ? "won" : ""} weight={stars[i] ? "fill" : "bold"} aria-hidden />{name}
              </button>
            ))}
          </nav>
          <div className="tools">
            <a href="#science">The science</a>
            <button className="icon" aria-pressed={sound} aria-label="Sound" title="Sound" onClick={() => { if (!sound) play("read"); setSound(!sound); }}>{sound ? <SpeakerHigh /> : <SpeakerSlash />}</button>
            <button className="icon" aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} colours`} onClick={flip}>{theme === "dark" ? <Sun /> : <Moon />}</button>
          </div>
        </header>

        {error ? (
          <section className="oops" role="alert"><h1>Pip did not load.</h1><p>{error}. Check your connection, then try again.</p><button className="primary" onClick={state.retry}>Try again</button></section>
        ) : <>
          <section className="side">
            {level === TEACH && !mine ? <h1>What happens when an AI has a stroke?</h1> : <h2 className="sr" ref={heading} tabIndex={-1}>{level < END ? LEVELS[level] : level === END ? "Your results" : "Free play"}</h2>}
            <Pip mood={mood} text={say} sound={sound} wear={wear} />
            {level === STRIKE && !forgot && !hinted && <div className="shots" role="img" aria-label={`${SHOTS - shots} shots left`}>{Array.from({ length: SHOTS }, (_, i) => <Lightning key={i} weight={i < SHOTS - shots ? "fill" : "regular"} className={i < SHOTS - shots ? "" : "used"} />)}</div>}
          </section>

          <section className="board" key={level === END ? "end" : onPaper ? "paper" : "brain"}>
            {level === END ? <>
              <Confetti on={won === 4} />
              <div className="big-stars" aria-hidden>{stars.map((s, i) => <Star key={i} weight={s ? "fill" : "bold"} style={{ animationDelay: `${i * 130}ms` }} />)}</div>
              <h1>{won === 4 ? "Perfect score!" : `You won ${won} of 4 stars`}</h1>
              {found && (found.spread !== undefined || found.mixed) ? <Results r={found} /> : <p>Play the levels to fill in your results.</p>}
            </> : onPaper || !tuned || !lab ? <DrawPad mine={null} ready={!!lab} onMine={write} onPick={() => write(sample())} /> : <>
              <FlatBrain tuned={tuned} alive={alive} hubs={lab.hubs} gone={gone} strike={strike} focus={level === TEACH ? meant : null} labels={labels} hint={level === TEACH || hinted ? meant : null} storm={level === STRIKE || (level === FREE && !running)} rain={scattered} busy={running} radius={level === FREE ? radius : MEDIUM} onCell={onCell} />
              {running && <PracticeFlight set={lab.practice} only={plan === "lost" ? lost : null} />}
              {mine && (level === FREE ? <button className="mine" onClick={() => setWriting(true)} disabled={running} aria-label="Write another number"><img src={mine.ink} alt="" /><PencilSimple weight="fill" aria-hidden /></button> : <div className="mine"><img src={mine.ink} alt="The number you gave Pip" /></div>)}
            </>}
          </section>

          {level !== END && !onPaper && now && <section className="scores" aria-label="Right answers out of 100">
            <p>Right answers out of 100</p>
            <ol>{now.perDigit.map((v, k) => <li key={k} className={gone[k] ? "bad" : ""} style={{ "--c": COLOURS[k] } as React.CSSProperties}><b>{k}</b><span>{Math.round(v * 100)}</span></li>)}</ol>
          </section>}
          <div className="act" key={`${level}${mood}${running}${guess}${writing}`}>{level === END ? <><button onClick={() => { state.reset(); if (!mine) setMine(sample(7)); setRadius(MEDIUM); enter(FREE); }}>Free play</button><button className="primary" onClick={() => { restart(); setStars(NO_STARS); enter(TEACH); }}>Play again</button></> : action}</div>
          {moved.current && level <= HEAL && <Splash key={level} name={LEVELS[level]} />}
          {flying !== null && <StarFlight key={flying} level={flying} onEnd={landed} />}
        </>}
      </main>
      <Science />
    </>
  );
}

/** Pip's cells, thrown in the air for a perfect score. */
function Confetti({ on }: { on: boolean }) {
  const bits = useMemo(() => Array.from({ length: 36 }, (_, i) => ({ x: Math.random() * 100, drift: Math.random() * 160 - 80, delay: Math.random() * 500, c: COLOURS[i % 10] })), []);
  return on ? <div className="confetti" aria-hidden>{bits.map((b, i) => <i key={i} style={{ left: `${b.x}%`, background: b.c, animationDelay: `${b.delay}ms`, "--drift": `${b.drift}px` } as React.CSSProperties} />)}</div> : null;
}
