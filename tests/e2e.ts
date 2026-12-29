/** Plays the built game in Chrome. Needs: bun run build. Run one scenario with: node tests/e2e.ts story */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { chromium, type Page } from "playwright-core";

const SHOTS = process.env.SHOTS, TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const server = createServer(async (q, r) => {
  const path = q.url!.split("?")[0], file = path === "/" ? "/index.html" : path;
  try { const body = await readFile(join("dist", file)); r.setHeader("content-type", TYPES[extname(file)] ?? "application/octet-stream"); r.end(body); } catch { r.statusCode = 404; r.end(); }
}).listen(0);
const URL = `http://localhost:${(server.address() as { port: number }).port}/`;
const browser = await chromium.launch({ channel: "chrome", timeout: 60000 });
let failed = 0;
const check = (name: string, ok: boolean, detail: unknown = "") => { if (!ok) failed++; console.log(`${ok ? "ok  " : "FAIL"} ${name} ${detail}`); };
const press = (p: Page, name: string | RegExp) => p.locator(".act, .pad, .side, .oops").getByRole("button", { name }).first().click();
const level = (p: Page, name: string) => p.locator("nav button", { hasText: name }).click();
const score = (p: Page, k: number) => p.locator(".scores li span").nth(k).innerText().then(Number);
const says = (p: Page) => p.locator(".bubble .sr").innerText().then((t) => t.replace(/\s+/g, " "));
const saying = async (p: Page, t: RegExp) => { await p.locator(".bubble .sr").filter({ hasText: t }).waitFor(); return says(p); };
const stars = (p: Page) => p.locator("nav .won").count();
const shot = async (p: Page, n: string, wait = 1500, fullPage = false) => { if (SHOTS) { await p.waitForTimeout(wait); await p.screenshot({ path: `${SHOTS}/${n}.png`, fullPage }); } };
const fits = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const onScreen = async (p: Page, s: string) => p.locator(s).evaluateAll((els) => els.every((e) => { const r = e.getBoundingClientRect(); return r.bottom <= innerHeight && r.top >= 0 && r.right <= innerWidth && r.left >= 0; }));
const open = async (o: object) => {
  const c = await browser.newContext(o), p = await c.newPage(), errors: string[] = [];
  p.setDefaultTimeout(60000);
  p.on("console", (m) => m.type() === "error" && errors.push(m.text())); p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(URL); await p.locator(".pad-tools button:enabled").first().waitFor();
  return { p, errors };
};
const SEVEN = [[0.27, 0.25], [0.73, 0.25], [0.45, 0.82]], ONE = [[0.5, 0.18], [0.5, 0.84]];
const draw = async (p: Page, pts: number[][]) => {
  const b = (await p.locator(".sheet").boundingBox())!, at = (q: number[]) => [b.x + q[0] * b.width, b.y + q[1] * b.height] as const;
  await p.mouse.move(...at(pts[0])); await p.mouse.down(); for (const q of pts.slice(1)) await p.mouse.move(...at(q), { steps: 12 }); await p.mouse.up();
};
/** Clicks the brain itself where a number's cells are, as a player does. */
const aim = async (p: Page, k: number) => { const b = (await p.locator(`.tag[data-k="${k}"]`).boundingBox())!; await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 4 }); await p.mouse.down(); await p.waitForTimeout(120); await p.mouse.up(); };

async function story() {
  const { p, errors } = await open({ viewport: { width: 1440, height: 900 }, colorScheme: "light" });
  check("opens by asking for a number", (await says(p)) === "Hi, I'm Pip! Write me a number."); await shot(p, "g1");
  await draw(p, SEVEN); check("reads the visitor's 7", (await saying(p, /That's/)).startsWith("That's a 7!")); await shot(p, "g2a", 850); await shot(p, "g2", 1900);
  check("teaching wins a star", (await stars(p)) === 1);
  check("only the 7 label shows", (await p.locator(".flat .tag:not(.hid)").allInnerTexts()).join() === "7");
  await p.evaluate(() => scrollTo({ top: 300, behavior: "instant" })); await p.locator(".act button.primary").evaluate((b: HTMLElement) => b.click()); await saying(p, /strike my brain/);
  check("a new level starts at the top, without gliding", (await p.evaluate(() => scrollY)) === 0); await shot(p, "g3splash", 450);
  check("labels are hidden, so the player must remember", (await p.locator(".flat .tag:not(.hid)").count()) === 0); await shot(p, "g3");
  await aim(p, 1); check("a miss says what was hit", /Missed! Those were my 1s. I still see a 7/.test(await saying(p, /Missed/)), await says(p)); await shot(p, "g4");
  check("the miss used one shot and no star", (await p.locator(".shots .used").count()) === 1 && (await stars(p)) === 1);
  await aim(p, 7); check("a hit makes it misread that same 7", /^Is that an? [^7]\? You made me forget your 7!$/.test(await saying(p, /forget your/)), await says(p)); await shot(p, "g5bolt", 170);
  check("Pip looks confused", await p.locator(".pip.confused").isVisible()); await shot(p, "g5", 2300);
  check("7s fail, 1s are back", (await score(p, 7)) <= 5 && (await score(p, 1)) >= 95, `${await score(p, 7)} ${await score(p, 1)}`);
  await press(p, "Next level"); await saying(p, /sprinkled/); await shot(p, "g6");
  await press(p, "Yes"); check("scattered damage spares it", /^You got it! I read 9\d out of 100/.test(await saying(p, /got it/)) && (await score(p, 7)) >= 85, await says(p)); await shot(p, "g7rain", 350); await shot(p, "g7", 2000);
  await press(p, "Next level"); await saying(p, /What should I practise/); check("healing starts from the one-spot stroke", (await score(p, 7)) <= 5); await shot(p, "g8");
  const t = Date.now(); await press(p, "Only 7"); await saying(p, /practising/); await shot(p, "g9", 2200);
  await saying(p, /forgot others/); console.log(`info practice took ${(Date.now() - t) / 1000}s`); check("drilling costs the others and wins no star", (await stars(p)) === 3 && (await p.locator(".scores .bad").count()) > 0, await says(p)); await shot(p, "g10");
  await press(p, "Try every number"); check("mixed practice brings the 7 back", /^It's a 7 again! And the others\? I read 9\d out of 100/.test(await saying(p, /And the others/)), await says(p)); check("healing wins the last star", (await stars(p)) === 4); await shot(p, "g11", 2300);
  await press(p, "Finish"); await p.getByRole("heading", { name: "Perfect score!" }).waitFor(); await shot(p, "g12", 900);
  check("the end shows three findings", (await p.locator(".found li").count()) === 3, (await p.locator(".found").innerText()).replace(/\s+/g, " ").slice(0, 330));
  await press(p, "Free play"); await saying(p, /Strike me anywhere/); await aim(p, 3); await aim(p, 4); check("free play adds strokes", /cells are gone/.test(await saying(p, /cells are gone/)) && (await score(p, 3)) < 60 && (await score(p, 4)) < 60, await says(p)); await shot(p, "g13");
  await p.getByRole("button", { name: "Write another number" }).click(); await draw(p, ONE); check("free play reads a new number", /I see a/.test(await saying(p, /I see a/)), await says(p));
  await press(p, "Heal"); await saying(p, /Strike me anywhere/); check("healing restores every number", (await p.locator(".scores .bad").count()) === 0);
  await level(p, "Teach"); await saying(p, /Hi, I'm Pip/); check("won stars stay when a level is replayed", (await stars(p)) === 4);
  check("no sideways scroll", await fits(p)); check("no errors in the story", !errors.length, errors);
}

async function phone() {
  const { p, errors } = await open({ viewport: { width: 375, height: 667 }, colorScheme: "dark", hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  check("phone: paper and button fit", await onScreen(p, ".sheet, .pad-tools button")); await shot(p, "p1");
  await press(p, "Pick for me"); await saying(p, /That's/); await p.waitForTimeout(600); check("phone: buttons fit after reading", await onScreen(p, ".act button, .flat")); await shot(p, "p2", 2000);
  await press(p, "Next level"); await saying(p, /strike my brain/); await p.waitForTimeout(600); check("phone: brain and scores fit", await onScreen(p, ".flat, .scores")); await shot(p, "p3");
  const k = Number((await says(p)).match(/my (\d) cells/)![1]), b = (await p.locator(`.tag[data-k="${k}"]`).boundingBox())!; await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
  await saying(p, /forget your|can still read yours/); await p.waitForTimeout(600); check("phone: a tap strikes the right cells", (await score(p, k)) < 50 && (await onScreen(p, ".act button"))); await shot(p, "p4", 1700);
  await press(p, "Next level"); await press(p, "No"); check("phone: a wrong guess wins no star", /^Surprise!/.test(await saying(p, /Surprise/)) && (await stars(p)) === 2); await shot(p, "p5", 1700);
  await press(p, "Next level"); await saying(p, /What should I practise/); await p.waitForTimeout(600); check("phone: both plans fit", await onScreen(p, ".act button")); await shot(p, "p6");
  await press(p, "Every number"); await saying(p, /practising/); await shot(p, "p7", 1500); await saying(p, /And the others/); await p.waitForTimeout(600); check("phone: result buttons fit", await onScreen(p, ".act button")); await shot(p, "p8", 1500);
  await press(p, "Finish"); await p.getByRole("heading", { name: "You won 3 of 4 stars" }).waitFor(); await shot(p, "p9", 900, true);
  for (const el of await p.locator(".reveal").all()) { await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(150); }
  check("science sections all appear", (await p.locator(".reveal:not(.seen)").count()) === 0);
  check("no sideways scroll on phone", await fits(p)); check("no errors on phone", !errors.length, errors);
}

async function keyboardAndJumps() {
  const { p, errors } = await open({ viewport: { width: 1024, height: 768 }, colorScheme: "light", reducedMotion: "reduce" });
  await shot(p, "t1", 300); await level(p, "Heal"); await saying(p, /What should I practise/);
  check("jumping ahead supplies a number and a stroke", (await score(p, 7)) <= 5 && (await stars(p)) === 0); await shot(p, "t2", 500);
  await press(p, "Every number"); await saying(p, /practising/); await level(p, "Guess"); await saying(p, /sprinkled/); check("leaving during practice puts the stroke back", (await score(p, 7)) <= 5 && (await p.locator(".progress").count()) === 0);
  await level(p, "Strike"); await saying(p, /strike my brain/);
  for (const k of [1, 3, 6]) { await p.locator(`.tag[data-k="${k}"]`).focus(); await p.keyboard.press("Enter"); await saying(p, k === 6 ? /hint/ : new RegExp(`my ${k}s`)); }
  check("three misses reveal the cells", (await p.locator(".tag.hinted").innerText()) === "7"); await shot(p, "t3", 500);
  await press(p, "Strike for me"); await saying(p, /forget your 7/); check("a helped strike wins no star", (await stars(p)) === 0);
  await level(p, "Teach"); await draw(p, ONE); await saying(p, /That's a 1/); await press(p, "Write again"); await draw(p, SEVEN); check("a number can be written again", (await saying(p, /That's a 7/)).startsWith("That's a 7!"));
  await p.getByRole("button", { name: /Switch to dark/ }).click(); await shot(p, "t4", 500); await p.reload(); await p.locator(".pad-tools button:enabled").first().waitFor();
  check("colour choice is remembered", (await p.evaluate(() => document.documentElement.dataset.theme)) === "dark");
  check("no sideways scroll on tablet", await fits(p)); check("no errors with keyboard", !errors.length, errors);
}

async function badNetwork() {
  const c = await browser.newContext({ viewport: { width: 1280, height: 720 } }), p = await c.newPage(); p.setDefaultTimeout(60000);
  await p.route("**/model/net.bin", (r) => r.fulfill({ status: 500 }));
  await p.goto(URL); await p.getByRole("alert").waitFor(); await p.locator("#boot").waitFor({ state: "detached" }); await shot(p, "e1", 400);
  await p.unroute("**/model/net.bin"); await press(p, "Try again"); await press(p, "Pick for me"); await saying(p, /That's/);
  check("a failed download can be retried", (await p.locator(".flat circle").count()) >= 400);
}

/** On a slow connection the opening animation shows until Pip can play, and practice waits for its images. */
async function opening() {
  const c = await browser.newContext({ viewport: { width: 1280, height: 800 } }), p = await c.newPage(); p.setDefaultTimeout(60000);
  await p.addInitScript(() => { const w = window as unknown as { long: number[] }; w.long = []; new PerformanceObserver((l) => l.getEntries().forEach((e) => w.long.push(Math.round(e.duration)))).observe({ type: "longtask", buffered: true }); });
  let send = () => {}; const held = new Promise<void>((r) => { send = r; });
  await p.route("**/model/test.bin", async (r) => { await new Promise((ok) => setTimeout(ok, 1500)); await r.continue(); });
  await p.route("**/model/practice.bin", async (r) => { await held; await r.continue(); });
  await p.goto(URL); check("the opening animation shows first", await p.getByText("Waking Pip up").isVisible()); await shot(p, "b1", 300);
  await p.locator("#boot").waitFor({ state: "detached" }); check("it leaves when Pip can play", await p.locator(".pad-tools button:enabled").isVisible());
  const long = await p.evaluate(() => (window as unknown as { long: number[] }).long); console.log("info longest freezes while opening", long.sort((a, b) => b - a).slice(0, 3), "ms");
  await level(p, "Heal"); await press(p, "Every number"); await saying(p, /practising/); await p.waitForTimeout(500); const before = await score(p, 7); send();
  await saying(p, /And the others/); check("practice waits for its images, then works", before <= 5 && (await score(p, 7)) >= 80, `${before} ${await score(p, 7)}`);
}

/** Sound stays off until asked, and stops when switched off. */
async function sound() {
  const c = await browser.newContext({ viewport: { width: 1280, height: 800 } }), p = await c.newPage(), errors: string[] = []; p.setDefaultTimeout(60000);
  p.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  // Only real effects count: a silent 0.05 s clip prepares the players on the first touch.
  await p.addInitScript(() => { const w = window as unknown as { played: number }; w.played = 0; const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { this.addEventListener("playing", () => { if (this.duration > 0.1) w.played++; }, { once: true }); return play.call(this); }; });
  const played = () => p.evaluate(() => (window as unknown as { played: number }).played), more = (n: number) => p.waitForFunction((n) => (window as unknown as { played: number }).played > n, n), toggle = p.getByRole("button", { name: "Sound" });
  await p.goto(URL); await press(p, "Pick for me"); await saying(p, /That's/); await p.waitForTimeout(700); check("sound is off at first", (await played()) === 0, await played());
  await toggle.click(); await more(0); check("switching it on makes a noise", true);
  await press(p, "Next level"); await p.locator(".flat > svg").waitFor(); const before = await played(); await p.locator('.tag[data-k="1"]').focus(); await p.keyboard.press("Enter"); await more(before); check("a strike makes a noise", true);
  await toggle.click(); await p.waitForTimeout(500); const quiet = await played(); await p.keyboard.press("Tab"); await p.locator('.tag[data-k="1"]').focus(); await p.keyboard.press("Enter"); await p.waitForTimeout(1000); check("nothing plays when switched off", (await played()) === quiet);
  check("no errors with sound", !errors.length, errors);
}

/** Frames per second while the most things move. */
async function smooth() {
  const { p } = await open({ viewport: { width: 1440, height: 900 } });
  const fps = () => p.evaluate(() => new Promise<number>((done) => { let n = 0; const t0 = performance.now(), f = () => { n++; const t = performance.now() - t0; if (t < 3000) requestAnimationFrame(f); else done(Math.round((n / t) * 1000)); }; requestAnimationFrame(f); }));
  await level(p, "Strike"); await p.waitForTimeout(1500); console.log("info strike level", await fps(), "frames a second");
  await level(p, "Heal"); await p.waitForTimeout(1500); await press(p, "Every number"); await p.waitForTimeout(500); console.log("info practice", await fps(), "frames a second");
}

const all = { story, phone, keyboardAndJumps, badNetwork, opening, sound, smooth };
const chosen = Object.entries(all).filter(([name]) => process.argv.length < 3 || process.argv.includes(name));
if (!chosen.length) throw new Error(`Unknown scenario. Use one of: ${Object.keys(all).join(", ")}`);
for (const [name, run] of chosen) await run().catch((e) => { failed++; console.log("FAIL", name, String(e).slice(0, 500)); });
await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 3000))]);
console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
