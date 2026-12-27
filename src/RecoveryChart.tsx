import type { Point } from "./useLab";

const W = 420, H = 150, L = 34, R = 96, T = 10, B = 24;

export function RecoveryChart({ history, hasLost }: { history: Point[]; hasLost: boolean }) {
  const end = Math.max(6000, history.at(-1)?.images ?? 0);
  const x = (v: number) => L + (v / end) * (W - L - R), y = (v: number) => T + (1 - v) * (H - T - B);
  const path = (k: "lost" | "rest") => history.map((p, i) => `${i ? "L" : "M"}${x(p.images).toFixed(1)} ${y(p[k]).toFixed(1)}`).join("");
  const last = history.at(-1);
  let restY = last ? y(last.rest) : 0, lostY = last ? y(last.lost) : 0;
  if (last && hasLost && Math.abs(restY - lostY) < 15) { const mid = (restY + lostY) / 2, up = last.rest >= last.lost ? 1 : -1; restY = mid - 7.5 * up; lostY = mid + 7.5 * up; }
  const pc = (v: number) => `${Math.round(v * 100)}%`;
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img"
      aria-label={last ? `After ${last.images} practice images: ${hasLost ? `lost digits ${pc(last.lost)}, ` : ""}other digits ${pc(last.rest)}` : "Recovery chart, empty until practice starts"}>
      {[0, 0.5, 1].map((v) => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="grid" /><text x={L - 6} y={y(v) + 4} textAnchor="end">{pc(v)}</text></g>)}
      <text x={L} y={H - 6}>0</text>
      <text x={W - R} y={H - 6} textAnchor="end">{end.toLocaleString("en")} practice images</text>
      {last ? <>
        <path d={path("rest")} className="rest" /><text x={x(last.images) + 7} y={restY + 4} className="tag">Others {pc(last.rest)}</text>
        {hasLost && <><path d={path("lost")} className="lost" /><text x={x(last.images) + 7} y={lostY + 4} className="tag lost-tag">Lost {pc(last.lost)}</text></>}
      </> : <text x={(L + W - R) / 2} y={y(0.5) - 8} textAnchor="middle" className="tag">Starts when practice does</text>}
    </svg>
  );
}
