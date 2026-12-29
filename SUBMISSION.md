# Devpost submission text

**Name:** Lesion Lab
**Tagline:** What happens when an AI has a stroke?

## Inspiration
A small stroke can take away one ability, such as recognising faces, and leave others working. We wanted to let people see why, using a network they can damage safely.

## What it does
Lesion Lab is a game with four levels. You write a number, and Pip, a small AI, shows you which of its 400 brain cells read it. You then have to hit those cells from memory. If you do, Pip misreads your own handwriting, while the other numbers still work. Next you guess what happens if the same damage is scattered. Last, you choose a practice plan and watch the surviving cells learn the lost job until Pip can read your number again. You win a star on each level. The last page puts your own measurements next to what is known about real brains. For example, a small stroke can take away reading but leave writing.

## How we built it
We wrote the neural network from scratch in TypeScript. During training, neighbouring neurons are pushed to respond alike and long connections cost more. Patches for each digit formed without being placed. We then placed its 400 neurons on the outline of a real human brain template, one dot each, so every colour you see is the network's actual state. Everything runs in the browser.

## Challenges
Our first networks barely noticed a stroke, because each digit had several backup patches. Adding a cost for long connections, as real brains have, gave each digit one main patch.

Our first interface was a grid of numbers that only made sense to us. We rebuilt it as a game around the visitor's own handwriting and a character who says what the network sees, with one action per level.

## What we learned
- One stroke cost the worst-hit digit 51 points on average. The same damage scattered cost 2.
- Practising only the lost digits brought them back to nearly 100%, but the other digits fell to 28%. Mixed practice reached 94% and kept the others at 96%.

## What's next
Test more random starts, let people design their own practice plans, and try richer images than digits.

## Built with
TypeScript, React, SVG, Vite, Bun, Nilearn, MNIST, Claude Code

---

# Demo video script (about 90 seconds)

Turn on the sound (speaker button) before recording.

1. **0:00** Opening screen. "What happens when an AI has a stroke?" Write a 7.
2. **0:10** "Pip reads it, and these purple cells light up. They became its experts on 7s, and nobody told them to."
3. **0:18** Strike level. Miss once on purpose. "Wrong cells. Now it can't read 1s, but it still sees my 7." Then hit the purple cells.
4. **0:32** "Same handwriting, but now it sees another number. It gets almost none of the 7s right, and the rest still works."
5. **0:40** Guess level. "What if just as many cells die, but sprinkled all over?" Press Yes. "It can still read. Where damage lands matters more than how much."
6. **0:50** Heal level. Press Only 7. "It learns the 7 but forgets other numbers." Then press Try every number. "Dead cells never come back, so the healthy ones learn the job."
7. **1:14** Finish. "These are my own results, next to what we know about real brains. Some people can still write after a stroke, but not read."
8. **1:22** Scroll to the science. "We measured this over 144 strokes. It is a teaching model, not a medical tool."

Each practice takes about 10 seconds on an idle computer. Close other programs before recording.
