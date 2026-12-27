import { COLOURS } from "./palette";
import { percent } from "./words";

/** What the visitor measured in their own run. */
export interface Record { digit: number; hit: number; spread?: number; mixed?: Outcome; lost?: Outcome }
export interface Outcome { lost: number; rest: number }

const Figure = ({ v, bad, children }: { v: number; bad?: boolean; children: React.ReactNode }) => <span className={bad ? "bad" : ""}><b>{percent(v)}</b>{children}</span>;

/** The visitor's own numbers, each beside what is known about real brains. */
export function Results({ r }: { r: Record }) {
  const seven = `${r.digit}s`;
  return (
    <ul className="found" style={{ "--c": COLOURS[r.digit] } as React.CSSProperties}>
      {r.spread !== undefined && <li>
        <h3>{r.hit < r.spread - 0.1 ? "Where damage lands matters" : "This stroke was a mild one"}</h3>
        <p className="figures"><Figure v={r.hit} bad>of {seven} after one spot</Figure><Figure v={r.spread}>after scattered damage</Figure></p>
        <p>In people, one small stroke can take away <a href="https://www.ncbi.nlm.nih.gov/books/NBK557669/" target="_blank" rel="noreferrer">reading but leave writing</a>.</p>
      </li>}
      {r.mixed && <li>
        <h3>{r.mixed.lost > r.hit + 0.1 ? "Healthy cells can take over" : "Practice was not enough here"}</h3>
        <p className="figures"><Figure v={r.hit} bad>before practice</Figure><Figure v={r.mixed.lost}>after it</Figure></p>
        <p>In monkeys, <a href="https://doi.org/10.1126/science.272.5269.1791" target="_blank" rel="noreferrer">training after a stroke</a> reshaped the healthy area next door.</p>
      </li>}
      {r.mixed && r.lost && <li>
        <h3>{r.lost.rest < r.mixed.rest - 0.05 ? "Drilling one thing has a price" : "Both plans kept the rest"}</h3>
        <p className="figures"><Figure v={r.lost.rest} bad={r.lost.rest < 0.85}>of the others after drilling</Figure><Figure v={r.mixed.rest}>after mixed practice</Figure></p>
        <p>This one is an AI problem. People forget <a href="https://en.wikipedia.org/wiki/Catastrophic_interference" target="_blank" rel="noreferrer">far more gradually</a>.</p>
      </li>}
    </ul>
  );
}
