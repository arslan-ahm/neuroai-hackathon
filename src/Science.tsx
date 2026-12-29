import { useEffect, useRef } from "react";
import { SHEET, SIDE } from "./engine/net";
import { intact, scatter, strokeCells } from "./engine/lab";
import { RecoveryChart } from "./RecoveryChart";
import { COLOURS } from "./palette";
import results from "./results.json";

const { damage, rehab } = results;
const points = (v: number) => Math.round(v * 100);
const curve = (p: { hit: number[]; rest: number[] }) => p.hit.map((lost, i) => ({ images: i * rehab.imagesPerPoint, lost, rest: p.rest[i] }));
const mixed = curve(rehab.mixed), only = curve(rehab.lost);
const oneSpot = intact();
for (const i of strokeCells(oneSpot, 9 * SIDE + 10, results.radius)) oneSpot[i] = 0;
const spread = scatter(damage.main.neurons, 5);

const Cells = ({ alive }: { alive: Uint8Array }) => (
  <svg viewBox={`0 0 ${SIDE} ${SIDE}`} aria-hidden>
    {Array.from({ length: SHEET }, (_, i) => <circle key={i} cx={(i % SIDE) + 0.5} cy={Math.floor(i / SIDE) + 0.5} r={0.34} className={alive[i] ? "" : "dead"} />)}
  </svg>
);

export function Science() {
  const ref = useRef<HTMLElement>(null);
  // Each block settles in once, the first time it is seen.
  useEffect(() => {
    const watch = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("seen"); watch.unobserve(e.target); } }), { rootMargin: "0px 0px -12% 0px" });
    ref.current!.querySelectorAll(".reveal").forEach((el) => watch.observe(el));
    return () => watch.disconnect();
  }, []);
  return (<div className="ground">
    <svg className="hills" viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden><path d="M0 60 C180 10 330 8 520 46 S880 92 1080 44 S1340 14 1440 40 V91 H0 Z" /></svg>
    <section className="science" id="science" ref={ref}>
      <h2>We tested it properly</h2>
      <article className="reveal versus">
        <h3>One spot is far worse than many</h3>
        <figure><Cells alive={oneSpot} /><figcaption><b className="bad">{points(damage.main.focal.worstDrop)} points lost</b>when {damage.main.neurons} dead cells sit together</figcaption></figure>
        <figure><Cells alive={spread} /><figcaption><b>{points(damage.main.scattered.worstDrop)} points lost</b>when {damage.main.neurons} dead cells are scattered</figcaption></figure>
        <p>We tried {damage.main.strokes} strokes and measured the worst-hit number each time. An ordinary AI, trained without brain-like rules, lost only {points(damage.plain.focal.worstDrop)} points either way, because it never forms areas.</p>
      </article>
      <article className="reveal">
        <h3>Drilling one skill erases the others</h3>
        <div className="charts">
          <figure><figcaption>Practising every number</figcaption><RecoveryChart history={mixed} hasLost /></figure>
          <figure><figcaption>Practising only what was lost</figcaption><RecoveryChart history={only} hasLost /></figure>
        </div>
        <p>Averages from {rehab.strokes} strokes, scored on handwriting the AI never practised on. Researchers call this catastrophic forgetting.</p>
      </article>
      <article className="reveal rules">
        <h3>Two brain rules made the areas appear</h3>
        <p><svg viewBox="0 0 200 84" aria-hidden>{[0, 1, 2].flatMap((r) => [0, 1, 2, 3, 4, 5].map((c) => <circle key={`${r}${c}`} cx={24 + c * 30} cy={14 + r * 28} r="10" style={{ fill: COLOURS[c < 3 ? 7 : 3] }} />))}</svg><strong>Neighbours think alike.</strong> Cells next to each other were rewarded for reacting to the same things.</p>
        <p><svg viewBox="0 0 200 84" aria-hidden><path className="w-short" d="M20 60 Q36 40 52 60" /><path className="w-long" d="M20 60 Q100 -40 180 60" /><circle cx="20" cy="62" r="13" /><circle cx="54" cy="62" r="13" /><circle cx="180" cy="62" r="13" /></svg><strong>Long wires cost more.</strong> Real brains save energy with short connections, so ours had to as well.</p>
        <p>After 60,000 handwritten numbers, one area per number had formed. Your own visual brain also has areas that prefer certain things, such as faces, places or words.</p>
      </article>
      <article className="reveal limits">
        <h3>What this can't tell you</h3>
        <p>Pip is a teaching model with {SHEET} main cells. Its answers come from the network, but we wrote its sentences, and it has no feelings. It can't predict anyone's symptoms or recovery, and it isn't advice about therapy. The brain shape is a real human template, but we chose where to place the AI's cells on it. Those spots don't handle numbers in your head.</p>
      </article>
      <footer>
        <p>Handwriting: MNIST by Yann LeCun, Corinna Cortes and Christopher Burges. Brain surface: fsaverage by FreeSurfer, through Nilearn. Everything runs in your browser, and your drawings never leave it.</p>
      </footer>
    </section>
  </div>);
}
