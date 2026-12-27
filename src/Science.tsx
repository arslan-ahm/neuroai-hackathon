import { useEffect, useRef } from "react";
import { SHEET, SIDE } from "./engine/net";
import { intact, scatter, strokeCells } from "./engine/lab";
import { RecoveryChart } from "./RecoveryChart";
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
  return (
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
        <p><strong>Neighbours think alike.</strong> Cells next to each other were rewarded for reacting to the same things.</p>
        <p><strong>Long wires cost more.</strong> Real brains save energy with short connections, so ours had to as well.</p>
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
  );
}
