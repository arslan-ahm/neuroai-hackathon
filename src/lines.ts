import { an, list } from "./words";

/** Everything Pip says. */
export const LINES = {
  hello: () => "Hi, I'm Pip! Write me a number.",
  read: (k: number) => `That's ${an(k)}! It lights up these cells. Remember where they are.`,
  aim: (k: number) => `Now strike my brain! Can you hit my ${k} cells and make me forget them?`,
  forgot: (saw: number, k: number) => `Is that ${an(saw)}? You made me forget your ${k}!`,
  forgotMost: (k: number) => `I can still read yours, but I miss most other ${k}s now.`,
  almost: (saw: number, k: number) => `Yours looks like ${an(saw)}. I still read most ${k}s. Aim for the middle.`,
  hint: (k: number) => `I still read most ${k}s. Here's a hint: my ${k} cells are marked now.`,
  close: (k: number) => `So close! I still see ${an(k)}. Aim for the middle.`,
  missed: (hit: number, k: number) => `Missed! Those were my ${hit}s. I still see ${an(k)}.`,
  quiet: (k: number) => `Missed! Those cells were quiet. I still see ${an(k)}.`,
  guess: (k: number) => `What if just as many cells die, but sprinkled all over? Will I still read ${k}s?`,
  spared: (guessed: boolean, n: number) => `${guessed ? "You got it!" : "Surprise!"} I read ${n} out of 100. Each skill lost a little, so none was wiped out.`,
  notSpared: (guessed: boolean, n: number) => `${guessed ? "You got it!" : "Surprise!"} I read ${n} out of 100. Too many of my cells were hit.`,
  choose: () => "Back to my stroke. Healthy cells must learn the lost job. What should I practise?",
  practising: () => "I'm practising! Dead cells stay dead, so watch the others learn.",
  healed: (k: number, n: number) => `It's ${an(k)} again! And the others? I read ${n} out of 100.`,
  forgotOthers: (k: number, n: number) => `It's ${an(k)} again! But I forgot others. I read ${n} out of 100.`,
  notYours: (saw: number, k: number) => `I know more ${k}s now. Yours looks like ${an(saw)}.`,
  perfect: () => "We did it! Thank you!",
  thanks: () => "Thanks for playing! Pick a level above to win its star.",
  another: () => "Write me another number.",
  anywhere: () => "Strike me anywhere, as often as you like!",
  damage: (saw: number | null, gone: number, lost: number[]) => `${saw === null ? "" : `I see ${an(saw)}. `}${gone} of my cells are gone. ${lost.length ? `I struggle with ${list(lost)}.` : "But I'm fine."}`,
};
