export const list = (d: number[]) => (d.length < 2 ? d.join("") : `${d.slice(0, -1).join(", ")} and ${d.at(-1)}`);
export const percent = (v: number) => `${Math.round(v * 100)}%`;
/** "a 7", but "an 8". */
export const an = (k: number) => `${k === 8 ? "an" : "a"} ${k}`;
