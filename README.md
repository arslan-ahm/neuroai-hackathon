# 🧠 Lesion Lab

**What happens when an AI has a stroke?**

Lesion Lab is a guided experiment that runs in your browser. You write a number, and Pip, a small AI, reads it. Then you damage the part of its brain that handles your number, watch it misread your own handwriting, and choose how it practises until it can read it again.

[What we found](#-what-we-found) | [Try it](#-try-it) | [How it works](#-how-it-works) | [Limits](#%EF%B8%8F-limits)

> [!IMPORTANT]
> This is a teaching model. It is not a simulation of a real brain and cannot predict anyone's symptoms or recovery.

## 🔬 What we found

**1. Where the damage lands matters more than how much there is.**
Each stroke removes 69 of 400 neurons. We tried 144 positions and measured the worst-hit digit.

| Network | One stroke | Same damage, scattered |
|---|---|---|
| 🧠 Brain-like | **loses 51 points** | loses 2 points |
| 💻 Ordinary | loses 2 points | loses 2 points |

A brain-like network trained from a different random start showed the same pattern (68 points against 2).

**2. Practising only the lost skill costs the others.**
Average of 10 strokes, one on each digit's patch, after 6,000 practice images.

| Practice plan | Lost digits | Other digits |
|---|---|---|
| Before practice | 15% | 97% |
| All digits | 94% | 96% |
| Lost digits only | nearly 100% | **28%** |

All scores use images the network never practised on. The healthy network reads 96.6% of them.

## ▶️ Try it

You need [Bun](https://bun.sh).

```bash
bun install
bun run dev
```

Each step has one clear thing to do:

| Step | What you do |
|---|---|
| ✍️ **Write** | Write a number and see which brain area reads it |
| ⚡ **Damage** | Give that area a stroke. Pip misreads your number |
| 🤔 **Compare** | Guess what happens if the same damage is spread out |
| 🏋️ **Recover** | Choose a practice plan, then try the other one |
| 📊 **Results** | See what you measured, next to what is known about real brains |

After that you can play freely, with any strokes and any numbers. The 3D brain sits inside Pip's glass head, and its face shows what is going on. Pip can also speak its lines. The voice is off until you turn it on, and it only uses voices on your device.

## 🧩 How it works

| Idea from the brain | What we did |
|---|---|
| Nearby neurons respond alike | Training penalises neighbours that respond differently |
| Long connections are expensive | Each digit's wires cost more the further they are from its densest patch |
| Long-range neurons mostly excite | Connections from the sheet to the answer can never be negative |
| Damaged neurons do not grow back | Practice changes only the neurons that survived |

Nobody told the network where to put each digit. The patches formed during training.

<details>
<summary><b>For developers</b></summary>

- The network, its training and the lesions are plain TypeScript in `src/engine`, with no machine learning library. The browser, the training script and the tests all run the same code.
- Shape: 784 pixels, 128 early neurons, a 20 x 20 sheet, 10 digits.
- The "ordinary" network keeps the excitatory rule but drops the first two pressures.
- The brain is drawn with three.js. Its colours are the network's real state, blended from the 400 neurons onto the cortex by `scripts/brain.py`.
- Practice runs in a web worker, so the animation stays smooth.
- There is no server, account, API key or tracking.

Reproduce every number:

```bash
bun run data                       # downloads MNIST
bun run brain                      # the brain surface
bun run train                      # the network the site uses
bun scripts/train.ts seed2 2       # second random start
bun scripts/train.ts plain 1 plain # ordinary network
bun run experiment damage && bun run experiment rehab && bun run experiment merge
```

Check the code:

```bash
bun run test
bun run build && bun run preview --port 4319 --strictPort   # then, in another terminal:
bun run e2e                                                 # needs Google Chrome and Node 24
```
</details>

## ⚠️ Limits

- 400 neurons and ten digits are far simpler than any brain.
- The network has one job, so "losing a skill" means losing a digit.
- Pip's answers come from the network. Its sentences were written by us, and it has no feelings.
- The brain shape is a real human template, but we chose where to place the AI's areas on it. Those places do not handle numbers in a real brain.
- The practice results come from one trained network and are not advice about therapy.

## 🙏 Credits

Handwriting from the [MNIST database](https://en.wikipedia.org/wiki/MNIST_database) by Yann LeCun, Corinna Cortes and Christopher Burges. Brain surface: the fsaverage template from [FreeSurfer](https://surfer.nmr.mgh.harvard.edu/), through [Nilearn](https://nilearn.github.io/). Built with help from Claude Code.
