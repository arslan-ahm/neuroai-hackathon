# Devpost submission text

**Name:** Lesion Lab
**Tagline:** What happens when an AI has a stroke?

## Inspiration
A small stroke can take away one ability, such as recognising faces, and leave others working. We wanted to let people see why, using a network they can damage safely.

## What it does
You write a number, and Pip, a small AI with a 3D brain, reads it. One coloured area of that brain became the expert on your number. Give that area a stroke and Pip misreads your own handwriting, while the other numbers still work. Then you guess what happens if the same damage is scattered, choose a practice plan, and watch the surviving cells learn the lost job until Pip can read your number again. The last page puts your own measurements next to what is known about real brains. For example, a small stroke can take away reading but leave writing.

## How we built it
We wrote the neural network from scratch in TypeScript. During training, neighbouring neurons are pushed to respond alike and long connections cost more. Patches for each digit formed without being placed. We then mapped its 400 neurons onto a real human brain template and drew it with three.js, so every colour you see is the network's actual state. Everything runs in the browser.

## Challenges
Our first networks barely noticed a stroke, because each digit had several backup patches. Adding a cost for long connections, as real brains have, gave each digit one main patch.

Our first interface was a grid of numbers that only made sense to us. We rebuilt it around the visitor's own handwriting and a character who says what the network sees, with one action per step.

## What we learned
- One stroke cost the worst-hit digit 51 points on average. The same damage scattered cost 2.
- Practising only the lost digits brought them back to nearly 100%, but the other digits fell to 28%. Mixed practice reached 94% and kept the others at 96%.

## What's next
Test more random starts, let people design their own practice plans, and try richer images than digits.

## Built with
TypeScript, React, three.js, Vite, Bun, Nilearn, MNIST, Claude Code

---

# Demo video script (about 90 seconds)

Turn on Pip's voice (speaker button) before recording.

1. **0:00** Opening screen. "What happens when an AI has a stroke?" Write a 7.
2. **0:10** "Pip reads it. This purple area became its expert on 7s, and nobody told it to."
3. **0:20** Press Give Pip a stroke. "Same handwriting, but now it sees another number. It gets none of the 7s right, and the rest still works."
4. **0:34** Take a guess. "What if just as many cells die, but scattered?" Answer. "It can still read. Where damage lands matters more than how much."
5. **0:46** Practise every number. "Dead cells never come back, so the healthy ones learn the job." Wait for Pip to read the 7 again.
6. **1:00** Practise only 7. "It learns the 7 but forgets other numbers."
7. **1:12** See what you found. "These are my own results, next to what we know about real brains. Some people can still write after a stroke, but not read."
8. **1:22** The science. "We measured this over 144 strokes. It is a teaching model, not a medical tool."

Practice takes about 10 seconds on an idle computer. Close other programs before recording.
