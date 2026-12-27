/** Drives the built site in Chrome. Needs: bun run build && bun run preview --port 4319 --strictPort */
import { chromium, type Page } from "playwright-core";

const URL = process.env.URL ?? "http://localhost:4319/", SHOTS = process.env.SHOTS;
const gpu = ["--use-angle=d3d11", "--ignore-gpu-blocklist"];
const browser = await chromium.launch({ channel: "chrome", timeout: 60000, args: gpu });
let failed = 0;
const check = (name: string, ok: boolean, detail: unknown = "") => { if (!ok) failed++; console.log(`${ok ? "ok  " : "FAIL"} ${name} ${detail}`); };
const score = (p: Page, k: number) => p.locator(".card .score").nth(k).innerText().then((t) => parseInt(t));
const title = (p: Page) => p.locator(".panel h2").innerText();
const press = (p: Page, name: string | RegExp) => p.getByRole("button", { name }).first().click();
const shot = async (p: Page, n: string, fullPage = false) => { if (SHOTS) { await p.waitForTimeout(900); await p.screenshot({ path: `${SHOTS}/${n}.png`, fullPage }); } };
const open = async (o: object, brain = true) => {
  const c = await browser.newContext(o), p = await c.newPage(), errors: string[] = [];
  p.setDefaultTimeout(60000);
  p.on("console", (m) => m.type() === "error" && errors.push(m.text())); p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(URL);
  if (brain) await p.locator(".brain.ready").waitFor();
  await p.locator(".pad-tools button:enabled").first().waitFor();
  return { p, errors };
};
const fits = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

const says = (p: Page) => p.locator(".bubble .sr").innerText().then((t) => t.replace(/\s+/g, " "));
const SEVEN = [[0.27, 0.25], [0.73, 0.25], [0.45, 0.82]], ONE = [[0.5, 0.18], [0.5, 0.84]];
const draw = async (p: Page, pts: number[][]) => {
  const b = (await p.locator(".sheet").boundingBox())!, at = (q: number[]) => [b.x + q[0] * b.width, b.y + q[1] * b.height] as const;
  await p.mouse.move(...at(pts[0])); await p.mouse.down(); for (const q of pts.slice(1)) await p.mouse.move(...at(q), { steps: 12 }); await p.mouse.up();
};
const heading = (p: Page, name: string | RegExp) => p.getByRole("heading", { name }).waitFor();

async function guidedStory() {
  const { p, errors } = await open({ viewport: { width: 1440, height: 900 }, colorScheme: "light" });
  check("opens by asking for a number", (await says(p)) === "Hi, I'm Pip. Write me a number!"); await shot(p, "n1-open");
  await draw(p, SEVEN); await heading(p, /Pip sees a 7/);
  const f = (await p.locator(".pip-face").boundingBox())!; check("Pip's face is large", f.width >= 300, Math.round(f.width));
  check("reads the visitor's 7", (await says(p)) === "That's a 7!"); await shot(p, "n2-read");
  await press(p, "Give Pip a stroke"); await heading(p, "Pip can't read your 7 any more.");
  check("the stroke makes it misread that same 7", /^Hmm. Is that an? [^7]/.test(await says(p)), await says(p));
  check("Pip looks confused", await p.locator(".pip.confused").isVisible());
  check("7s fail, 1s survive", (await score(p, 7)) <= 5 && (await score(p, 1)) >= 95); await shot(p, "n3-damage");
  await press(p, "What if it was spread out?"); await heading(p, "Take a guess."); await shot(p, "n4-guess");
  await press(p, "No, you won't"); await heading(p, "Surprise. It still can.");
  check("scattered damage spares it", (await score(p, 7)) >= 85 && (await says(p)).startsWith("It's a 7!"), await score(p, 7)); await shot(p, "n5-spread");
  await press(p, "Now help Pip recover"); await heading(p, "Choose Pip's therapy.");
  check("therapy starts from the one-spot stroke", (await score(p, 7)) <= 5); await shot(p, "n6-choose");
  const t = Date.now(); await press(p, /Practise every/); await p.waitForTimeout(2500); await shot(p, "n7-practise");
  await heading(p, "Pip learned again."); console.log(`info practice took ${(Date.now() - t) / 1000}s (about 9s on an idle computer)`);
  check("it reads the visitor's 7 again", (await says(p)) === "It's a 7 again. Thank you!" && (await p.locator(".pip.happy").isVisible()), await says(p));
  await press(p, /Practise only/); await heading(p, "The mix wins."); await shot(p, "n8-both");
  check("both plans stay side by side", (await p.locator(".plan-score").count()) === 2);
  await press(p, "See what you found"); await heading(p, "You ran a brain experiment.");
  check("results show three findings", (await p.locator(".found li").count()) === 3, (await p.locator(".found").innerText()).replace(/\s+/g, " ").slice(0, 400)); await shot(p, "n9-results");
  await press(p, "Play freely"); await heading(p, "Play freely.");
  check("free play starts healthy", (await p.locator(".card.wrong").count()) === 0); await shot(p, "n10-play");
  check("no sideways scroll", await fits(p)); check("no errors in the story", !errors.length, errors);
}

async function phone() {
  const { p, errors } = await open({ viewport: { width: 375, height: 740 }, colorScheme: "dark", hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await shot(p, "p1-open");
  const pad = (await p.locator(".sheet").boundingBox())!;
  const pick = (await p.getByRole("button", { name: "Pick for me" }).boundingBox())!;
  check("phone: the pick button is not cut off", pick.x + pick.width <= 365, Math.round(pick.x + pick.width));
  check("phone: the pad is on the first screen", pad.y + pad.height <= 740, Math.round(pad.y + pad.height));
  await press(p, "Pick for me"); await heading(p, /Pip sees a/); await p.waitForTimeout(1000); await shot(p, "p2-read");
  const go = (await p.getByRole("button", { name: "Give Pip a stroke" }).boundingBox())!;
  check("phone: the next button is on screen", go.y + go.height <= 740, Math.round(go.y + go.height));
  const face = (await p.locator(".pip-shell").boundingBox())!, low = Math.max(...(await p.locator(".label button").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().bottom))));
  check("phone: Pip's face hides no label", low <= face.y + 4, `${Math.round(low)} above ${Math.round(face.y)}`);
  await press(p, "Give Pip a stroke"); await shot(p, "p3-damage");
  await press(p, "What if it was spread out?"); await press(p, "Yes, you will"); await shot(p, "p4-spread"); await press(p, "Now help Pip recover"); await shot(p, "p5-choose");
  await press(p, "Results"); await heading(p, "Your experiment isn't finished."); await shot(p, "p6-unfinished");
  await press(p, "Continue the experiment"); await heading(p, "Choose Pip's therapy.");
  check("unfinished results lead back to the missing part", true);
  for (const el of await p.locator(".reveal").all()) { await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(150); }
  check("science sections all appear", (await p.locator(".reveal:not(.seen)").count()) === 0);
  const small = await p.evaluate(() => [...document.querySelectorAll("button")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && Math.max(r.height, r.width) < 32; }).length);
  check("no tiny touch targets", small === 0, small); check("no sideways scroll on phone", await fits(p)); check("no errors on phone", !errors.length, errors);
}

async function tabletKeyboardAndJumps() {
  const { p, errors } = await open({ viewport: { width: 1024, height: 768 }, colorScheme: "light", reducedMotion: "reduce" });
  await shot(p, "t1-open");
  await p.locator(".label button").nth(4).focus(); await p.keyboard.press("Enter"); await heading(p, /Pip sees a 4/);
  await p.keyboard.press("Tab"); check("keyboard: a brain label supplies a number", true);
  await press(p, "Clear"); check("clear goes back to the start", (await says(p)) === "Hi, I'm Pip. Write me a number!");
  await draw(p, ONE); await heading(p, /Pip sees a 1/); await draw(p, SEVEN); await heading(p, /Pip sees a 7/);
  check("a new number replaces the old one", (await says(p)) === "That's a 7!");
  await p.getByRole("button", { name: "Write", exact: true }).click();
  await p.getByRole("button", { name: "Recover", exact: true }).click(); await heading(p, "Choose Pip's therapy.");
  check("jumping ahead supplies a number and a stroke", (await score(p, 7)) <= 5); await shot(p, "t2-jump");
  await p.getByRole("button", { name: "Damage", exact: true }).click(); await p.locator(".card").nth(4).focus(); await p.keyboard.press("Enter");
  await heading(p, "Pip forgot how to read 4s."); check("a card moves the stroke", (await score(p, 4)) <= 5 && (await score(p, 7)) >= 90);
  await press(p, /Switch to dark/); await shot(p, "t3-dark");
  await p.reload(); await p.locator(".pad-tools button:enabled").first().waitFor();
  check("theme choice is remembered", (await p.evaluate(() => document.documentElement.dataset.theme)) === "dark");
  check("no sideways scroll on tablet", await fits(p)); check("no errors with keyboard", !errors.length, errors);
}

async function without3dAndBadNetwork() {
  const c = await browser.newContext({ viewport: { width: 1280, height: 800 } }), p = await c.newPage(); p.setDefaultTimeout(60000);
  await p.route("**/model/net.bin", (r) => r.fulfill({ status: 500 })); await p.route("**/model/brain.bin", (r) => r.fulfill({ status: 500 }));
  await p.goto(URL); await p.getByRole("alert").waitFor(); await shot(p, "e1-error");
  await p.unroute("**/model/net.bin"); await press(p, "Try again"); await press(p, "Pick for me"); await heading(p, /Pip sees a/);
  check("a failed load can be retried", true);
  await press(p, "Give Pip a stroke"); await p.locator(".card").nth(2).click(); await heading(p, /read (your |this )?2/);
  check("works without the 3D brain", (await score(p, 2)) <= 15 && (await p.getByText("could not draw the 3D brain").isVisible())); await shot(p, "e2-no3d");
}

/** The voice stays off until asked, uses a device voice only, and stops when switched off. */
async function voice() {
  const c = await browser.newContext({ viewport: { width: 1280, height: 800 } }), p = await c.newPage(); p.setDefaultTimeout(60000);
  await p.addInitScript(() => {
    const log: string[] = []; Object.assign(window, { log, SpeechSynthesisUtterance: class { text: string; constructor(text: string) { this.text = text; } } });
    const voices = [{ name: "online", lang: "en-US", localService: false }, { name: "device", lang: "en-GB", localService: true }];
    Object.defineProperty(window, "speechSynthesis", { value: { getVoices: () => voices, speak: (u: { text: string; voice: { name: string } }) => log.push(u.voice.name + ": " + u.text), cancel: () => log.push("stop") } });
  });
  const log = () => p.evaluate(() => (window as unknown as { log: string[] }).log.join(" | "));
  await p.goto(URL); await press(p, "Pick for me"); await heading(p, /Pip sees a/);
  check("voice is off at first", (await log()) === "", await log());
  await press(p, "Pip's voice"); check("voice speaks Pip's line on this device", /^device: That's an? \d!$/.test(await log()), await log());
  await press(p, "Pip's voice"); check("voice stops when switched off", (await log()).endsWith("stop"));
}

/** Presses labels like a finger does, for 150 ms, on a page slowed down four times. */
async function heldPresses() {
  const { p } = await open({ viewport: { width: 1440, height: 900 } });
  await press(p, "Pick for me"); await press(p, "Give Pip a stroke");
  const cdp = await p.context().newCDPSession(p); await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  let worked = 0; const tries = [7, 3, 8, 1, 6, 2];
  for (const k of tries) {
    const b = (await p.locator(".label button").nth(k).boundingBox())!;
    await p.mouse.move(b.x + b.width - 5, b.y + b.height / 2); await p.mouse.down(); await p.waitForTimeout(150); await p.mouse.up(); await p.waitForTimeout(500);
    if ((await title(p)).includes(String(k))) worked++;
  }
  check("held presses on a slow page all land", worked === tries.length, `${worked} of ${tries.length}`);
}

const all = { phone, tabletKeyboardAndJumps, without3dAndBadNetwork, voice, heldPresses, guidedStory };
// One at a time, so the pages do not slow each other down. Name one to run only that: node tests/e2e.ts guidedStory
const chosen = Object.entries(all).filter(([name]) => !process.argv[2] || name === process.argv[2]);
if (!chosen.length) throw new Error(`Unknown scenario. Use one of: ${Object.keys(all).join(", ")}`);
for (const [name, run] of chosen) await run().catch((e) => { failed++; console.log("FAIL", name, String(e).slice(0, 500)); });
await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 3000))]);
console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
