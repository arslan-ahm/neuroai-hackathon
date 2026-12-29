import { useCallback, useEffect, useRef, useState } from "react";
import { cloneNet, readout, score, type Net, type Score } from "./engine/net";
import type { PracticeJob, PracticeUpdate } from "./engine/practice.worker";
import type { Start, StartMessage } from "./engine/start.worker";
import { damaged, intact, lostDigits, scatter, strokeCells, type ImageSet, type Tuning } from "./engine/lab";

export type Plan = "mixed" | "lost";
export interface Point { images: number; lost: number; rest: number }
export interface Strike { centre: number; at: number }
export const SESSION = 6000; // practice images
const SESSION_MS = 9000;

const average = (s: Score, keep: (k: number) => boolean) => {
  const v = s.perDigit.filter((_, k) => keep(k));
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
};

export function useLab() {
  const [lab, setLab] = useState<Start | null>(null);
  const [practice, setPractice] = useState<ImageSet | null>(null); // arrives a little later
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const net = useRef<Net>(null!);
  const sheet = useRef<Float32Array>(null!);
  const [alive, setAlive] = useState<Uint8Array>(intact);
  const [now, setNow] = useState<Score | null>(null);
  const [tuned, setTuned] = useState<Tuning | null>(null);
  const [lost, setLost] = useState<number[]>([]);
  const [history, setHistory] = useState<Point[]>([]);
  const [running, setRunning] = useState(false);
  const [plan, setPlanState] = useState<Plan>("mixed");
  const [strike, setStrike] = useState<Strike | null>(null);
  const [stroke, setStroke] = useState<Uint8Array | null>(null); // the focal lesion, while its scattered twin is shown
  const [netVersion, setNetVersion] = useState(0);

  useEffect(() => {
    setError(null);
    const worker = new Worker(new URL("./engine/start.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<StartMessage>) => {
      if ("error" in data) setError(data.error);
      else if ("practice" in data) { setPractice(data.practice); worker.terminate(); }
      else {
        net.current = cloneNet(data.start.healthyNet); sheet.current = data.start.healthySheet;
        setNow(data.start.healthy); setTuned(data.start.healthyTuning); setLab(data.start);
      }
    };
    worker.onerror = (e) => setError(e.message || "Pip's brain did not start");
    worker.postMessage(new URL(`${import.meta.env.BASE_URL}model/`, document.baseURI).href);
    return () => worker.terminate();
  }, [attempt]);

  /** Show a new pattern of damage on the current network. */
  const damage = useCallback((next: Uint8Array) => {
    if (!lab) return;
    setRunning(false); setHistory([]); setAlive(next);
    const s = score(readout(net.current, sheet.current, lab.test.labels.length, next), lab.test.labels);
    const l = lostDigits(lab.healthy, s);
    setNow(s); setLost(l);
    if (!l.length) setPlanState("mixed");
  }, [lab]);

  const restoreNet = useCallback(() => {
    if (!lab) return;
    net.current = cloneNet(lab.healthyNet);
    sheet.current = lab.healthySheet;
    setTuned(lab.healthyTuning); setNetVersion((v) => v + 1);
  }, [lab]);

  const hit = useCallback((centre: number, radius: number, fresh = false) => {
    if (!lab) return;
    if (fresh || stroke) restoreNet();
    const next = fresh ? intact() : (stroke ?? alive).slice();
    const cells = strokeCells(next, centre, radius);
    if (!cells.length) return;
    for (const i of cells) next[i] = 0;
    setStroke(null); setStrike({ centre, at: performance.now() });
    damage(next);
  }, [lab, alive, stroke, damage, restoreNet]);

  const toggleScatter = useCallback(() => {
    restoreNet(); setStrike(null);
    if (stroke) { setStroke(null); damage(stroke); }
    else { setStroke(alive); damage(scatter(damaged(alive), 11)); }
  }, [alive, stroke, damage, restoreNet]);

  const reset = useCallback(() => { restoreNet(); setStroke(null); setStrike(null); damage(intact()); }, [damage, restoreNet]);

  /** Practise from the moment after the damage, so both plans get the same start. */
  const practise = useCallback((p: Plan) => {
    if (p === "lost" && !lost.length) return;
    restoreNet(); damage(alive);
    setPlanState(p); setRunning(true);
  }, [alive, lost, damage, restoreNet]);

  useEffect(() => {
    if (!running || !lab || !now || !practice) return;
    const point = (images: number, s: Score): Point => ({ images, lost: average(s, (k) => lost.includes(k)), rest: average(s, (k) => !lost.includes(k)) });
    setHistory([point(0, now)]);
    const worker = new Worker(new URL("./engine/practice.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<PracticeUpdate>) => {
      net.current = data.net; sheet.current = data.sheet;
      setNow(data.now); setTuned(data.tuned); setNetVersion((v) => v + 1);
      setHistory((h) => [...h, point(data.images, data.now)]);
      if (data.done) setRunning(false);
    };
    worker.onerror = (e) => { setRunning(false); setError(e.message || "Practice stopped unexpectedly"); };
    const job: PracticeJob = { net: net.current, practice, test: lab.test, alive, only: plan === "lost" ? lost : null, images: SESSION, ms: SESSION_MS };
    worker.postMessage(job);
    return () => worker.terminate();
    // Practice restarts only when these change; the rest is read once at the start.
  }, [running, plan, lab, practice]);

  return {
    lab, practice, error, retry: () => setAttempt((a) => a + 1), net, netVersion, alive, now, tuned, lost, history, running, plan, strike,
    scattered: stroke !== null, dead: damaged(alive), hit, toggleScatter, reset, practise,
    finished: !running && (history.at(-1)?.images ?? 0) >= SESSION, stop: () => setRunning(false),
  };
}
export type LabState = ReturnType<typeof useLab>;
