import {
  BufferAttribute, BufferGeometry, Color, DirectionalLight, Group, HemisphereLight, Mesh, MeshStandardMaterial,
  PerspectiveCamera, Raycaster, Scene, Vector2, Vector3, WebGLRenderer,
} from "three";
import { SHEET, SIDE, gridDistance } from "../engine/net";
import type { Tuning } from "../engine/lab";
import { COLOURS } from "../palette";

const lin = (hex: string) => new Color(hex); // three converts to linear light
const AREA = COLOURS.map(lin), HOT = lin("#ff3b30"), DEAD = lin("#241a2b"), GLOW = lin("#ffffff");
const TISSUE = { light: lin("#f1e6ea"), dark: lin("#c9bfd2") };
/** How the brain sits in Pip's glass head. */
const VIEW = { distance: 3.95, x: 0, y: 0.02, yaw: 0.04, sway: 0.07 };

export interface BrainFile { count: number; position: Float32Array; index: Uint16Array; sheet: Float32Array; fold: Uint8Array }

export function openBrain(buf: ArrayBuffer): BrainFile {
  const [count, faces] = new Uint32Array(buf, 0, 2);
  let at = 8;
  const raw = new Int16Array(buf, at, count * 3); at += count * 6;
  const index = new Uint16Array(buf, at, faces * 3); at += faces * 6;
  const grid = new Uint16Array(buf, at, count * 2); at += count * 4;
  const position = new Float32Array(count * 3);
  // Anatomical axes (right, front, up) to screen axes, looking at the left side of the brain.
  for (let i = 0; i < count; i++) {
    position[i * 3] = -raw[i * 3 + 1] / 32767;
    position[i * 3 + 1] = raw[i * 3 + 2] / 32767;
    position[i * 3 + 2] = -raw[i * 3] / 32767;
  }
  return { count, position, index, fold: new Uint8Array(buf, at, count), sheet: Float32Array.from(grid, (v) => (v === 65535 ? -1 : v / 3000)) };
}

interface Handlers { onPick(neuron: number | null): void; onHover(neuron: number | null): void }

export class BrainScene {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(26, 1, 0.1, 30);
  private brain = new Group();
  private mesh: Mesh<BufferGeometry, MeshStandardMaterial>;
  private colour: BufferAttribute;
  private onSheet: number[] = [];
  private shown = new Float32Array(SHEET * 3);
  private amount = new Float32Array(SHEET); // how strongly a neuron tints the tissue
  private glow = new Float32Array(SHEET);
  private due = new Float64Array(SHEET);
  private wasAlive = new Uint8Array(SHEET).fill(1);
  private tuned: Tuning | null = null;
  private alive: Uint8Array = new Uint8Array(SHEET).fill(1);
  private focus: number | null = null;
  private anchors: Vector3[] = [];
  private labels: HTMLElement[] = [];
  private drag = { yaw: 0, pitch: 0, active: false };
  private frame = 0;
  private last = 0;
  private visible = true;
  private practising = false;
  private dirty = true;
  private shake = 0;
  private tissue = TISSUE.light;
  private cleanup: (() => void)[] = [];

  constructor(private box: HTMLElement, private file: BrainFile, private still: boolean, private on: Handlers) {
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    const canvas = this.renderer.domElement;
    canvas.setAttribute("aria-hidden", "true");
    box.prepend(canvas);

    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(file.position, 3));
    geo.setIndex(new BufferAttribute(file.index, 1));
    geo.computeVertexNormals();
    this.colour = new BufferAttribute(new Float32Array(file.count * 3), 3);
    geo.setAttribute("color", this.colour);
    this.mesh = new Mesh(geo, new MeshStandardMaterial({ vertexColors: true, roughness: 0.52, metalness: 0 }));
    this.brain.add(this.mesh);
    const key = new DirectionalLight("#fff6ee", 2.1), rim = new DirectionalLight("#9db4ff", 1.1);
    key.position.set(-2, 3.2, 4); rim.position.set(3.5, -0.5, -1.5);
    this.scene.add(this.brain, new HemisphereLight("#ffffff", "#b9b4dc", 1.75), key, rim);
    for (let i = 0; i < file.count; i++) if (file.sheet[i * 2] >= 0) this.onSheet.push(i);

    const size = new ResizeObserver(() => this.resize());
    size.observe(box);
    const seen = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; if (this.visible) this.wake(); });
    seen.observe(box);
    this.cleanup.push(() => size.disconnect(), () => seen.disconnect());
    this.pointer(canvas);
    this.resize();
    this.wake();
  }

  private pointer(canvas: HTMLCanvasElement) {
    let start: { x: number; y: number; yaw: number; pitch: number } | null = null, moved = false;
    const listen = <K extends keyof HTMLElementEventMap>(type: K, fn: (e: HTMLElementEventMap[K]) => void) => {
      canvas.addEventListener(type, fn); this.cleanup.push(() => canvas.removeEventListener(type, fn));
    };
    listen("pointerdown", (e) => { start = { x: e.clientX, y: e.clientY, yaw: this.drag.yaw, pitch: this.drag.pitch }; moved = false; });
    listen("pointermove", (e) => {
      if (start) {
        const dx = e.clientX - start.x, dy = e.clientY - start.y;
        if (!moved && Math.hypot(dx, dy) > 6) { moved = true; canvas.setPointerCapture(e.pointerId); this.on.onHover(null); }
        if (moved) {
          this.drag = { active: true, yaw: start.yaw + dx * 0.007, pitch: Math.max(-0.6, Math.min(0.6, start.pitch + (e.pointerType === "mouse" ? dy * 0.004 : 0))) };
        }
      } else if (e.pointerType === "mouse") {
        const n = this.neuronAt(e);
        canvas.style.cursor = n === null ? "grab" : "pointer";
        this.on.onHover(n);
      }
    });
    listen("pointerup", (e) => { if (start && !moved) this.on.onPick(this.neuronAt(e)); start = null; this.drag.active = false; });
    listen("pointercancel", () => { start = null; this.drag.active = false; });
    listen("pointerleave", () => this.on.onHover(null));
  }

  private ray = new Raycaster();
  /** The neuron drawn under the pointer, or null off the mapped cortex. */
  private neuronAt(e: PointerEvent): number | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.ray.setFromCamera(new Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this.camera);
    const hit = this.ray.intersectObject(this.mesh)[0];
    if (!hit?.face) return null;
    const x = this.file.sheet[hit.face.a * 2], y = this.file.sheet[hit.face.a * 2 + 1];
    return x < 0 ? null : Math.round(y) * SIDE + Math.round(x);
  }

  setTheme(theme: string) { this.tissue = theme === "dark" ? TISSUE.dark : TISSUE.light; this.dirty = true; }
  setFocus(digit: number | null) { this.focus = digit; this.dirty = true; }
  setPractising(on: boolean) { this.practising = on; }

  setLabels(labels: HTMLElement[], hubs: number[]) {
    this.labels = labels;
    this.labelSize = labels[0]?.offsetWidth || 44;
    this.anchors = hubs.map((hub) => {
      let best = this.onSheet[0], cost = Infinity;
      for (const v of this.onSheet) {
        // Close to the middle of the area, and on the outer surface rather than down in a fold.
        const off = Math.hypot(this.file.sheet[v * 2] - (hub % SIDE), this.file.sheet[v * 2 + 1] - Math.floor(hub / SIDE));
        const d = off - 2.5 * this.file.position[v * 3 + 2];
        if (off < 1.6 && d < cost) { cost = d; best = v; }
      }
      return new Vector3().fromArray(this.file.position, best * 3);
    });
  }

  /** Show the network's present state. New damage spreads outwards from `centre`. */
  setNeurons(tuned: Tuning, alive: Uint8Array, centre: number | null) {
    const now = performance.now();
    let struck = false;
    for (let i = 0; i < SHEET; i++) {
      if (alive[i] !== this.wasAlive[i] || !this.tuned) {
        const wait = this.still ? 0 : !this.tuned ? 250 + gridDistance(i, 190) * 70 : centre !== null ? gridDistance(i, centre) * 85 : Math.random() * 420;
        this.due[i] = now + wait;
        if (!alive[i]) struck = true;
      }
      this.wasAlive[i] = alive[i];
    }
    if (struck && centre !== null && !this.still) this.shake = 1;
    this.tuned = tuned; this.alive = alive; this.dirty = true;
  }

  private resize() {
    const w = this.box.clientWidth, h = this.box.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.labelSize = this.labels[0]?.offsetWidth || 44;
    this.wake();
  }

  private wake() { cancelAnimationFrame(this.frame); this.last = performance.now(); this.frame = requestAnimationFrame(this.tick); }

  private tick = (now: number) => {
    if (!this.visible) return;
    const dt = Math.min(0.05, Math.max(0, now - this.last) / 1000);
    this.last = now;
    this.paint(now, dt);
    this.place(now, dt);
    this.renderer.render(this.scene, this.camera);
    this.moveLabels();
    this.frame = requestAnimationFrame(this.tick);
  };

  private paint(now: number, dt: number) {
    if (!this.tuned) return;
    if (this.practising && !this.still) {
      for (let q = 0; q < 5; q++) { const i = Math.floor(Math.random() * SHEET); if (this.alive[i]) this.glow[i] = 0.75; }
      this.dirty = true;
    }
    if (!this.dirty) return;
    const ease = this.still ? 1 : 1 - Math.exp(-dt * 9);
    let busy = false;
    for (let i = 0; i < SHEET; i++) {
      if (now < this.due[i]) { busy = true; continue; }
      const d = this.tuned.digit[i], dead = !this.alive[i];
      const hot = dead && now - this.due[i] < 420 && !this.still;
      const to = hot ? HOT : dead ? DEAD : d < 0 ? this.tissue : AREA[d];
      const dim = this.focus !== null && !dead && d !== this.focus;
      const want = dead ? 0.96 : d < 0 ? 0 : (0.62 + 0.38 * this.tuned.selectivity[i]) * (dim ? 0.22 : 1);
      const o = i * 3, rate = hot ? Math.min(1, ease * 2.5) : ease;
      const c = this.shown;
      const gap = Math.abs(to.r - c[o]) + Math.abs(to.g - c[o + 1]) + Math.abs(to.b - c[o + 2]) + Math.abs(want - this.amount[i]) + this.glow[i];
      c[o] += (to.r - c[o]) * rate; c[o + 1] += (to.g - c[o + 1]) * rate; c[o + 2] += (to.b - c[o + 2]) * rate;
      this.amount[i] += (want - this.amount[i]) * rate;
      this.glow[i] *= Math.exp(-dt * 4);
      if (gap > 0.004 || hot) busy = true;
    }
    this.dirty = busy;

    const { sheet, fold, count } = this.file, out = this.colour.array as Float32Array, t = this.tissue;
    for (let v = 0; v < count; v++) {
      const shade = 1.04 - 0.62 * (fold[v] / 255) ** 1.4;
      let r = t.r, g = t.g, b = t.b;
      const sx = sheet[v * 2], sy = sheet[v * 2 + 1];
      if (sx >= 0) {
        // Blend the four nearest neurons so areas have soft, organic borders.
        const x0 = Math.min(SIDE - 2, Math.floor(sx)), y0 = Math.min(SIDE - 2, Math.floor(sy)), fx = sx - x0, fy = sy - y0;
        let mr = 0, mg = 0, mb = 0;
        for (let q = 0; q < 4; q++) {
          const i = (y0 + (q >> 1)) * SIDE + x0 + (q & 1), w = (q & 1 ? fx : 1 - fx) * (q >> 1 ? fy : 1 - fy), a = this.amount[i], l = this.glow[i], o = i * 3;
          const cr = t.r + (this.shown[o] - t.r) * a, cg = t.g + (this.shown[o + 1] - t.g) * a, cb = t.b + (this.shown[o + 2] - t.b) * a;
          mr += w * (cr + (GLOW.r - cr) * l); mg += w * (cg + (GLOW.g - cg) * l); mb += w * (cb + (GLOW.b - cb) * l);
        }
        r = mr; g = mg; b = mb;
      }
      out[v * 3] = r * shade; out[v * 3 + 1] = g * shade; out[v * 3 + 2] = b * shade;
    }
    this.colour.needsUpdate = true;
  }

  private place(now: number, dt: number) {
    const v = VIEW;
    if (!this.drag.active) { const back = Math.exp(-dt * 0.9); this.drag.yaw *= back; this.drag.pitch *= back; }
    const sway = this.still ? 0 : Math.sin(now / 2600) * v.sway;
    this.shake *= Math.exp(-dt * 7);
    this.brain.rotation.set(0.06 + this.drag.pitch, v.yaw + sway + this.drag.yaw, 0);
    this.brain.position.set(v.x + Math.sin(now / 17) * 0.028 * this.shake, v.y + Math.cos(now / 13) * 0.02 * this.shake, 0);
    // Step back on narrow screens so the whole brain always fits.
    this.camera.position.z = v.distance * Math.max(1, 1.36 / this.camera.aspect);
    this.brain.updateMatrixWorld();
  }

  private p = new Vector3();
  private spots = new Float32Array(20);
  private labelSize = 44;
  private moveLabels() {
    const w = this.box.clientWidth, h = this.box.clientHeight, s = this.spots, gap = this.labelSize * 1.1;
    this.anchors.forEach((a, k) => {
      this.p.copy(a); this.p.z += 0.06;
      this.p.applyMatrix4(this.brain.matrixWorld).project(this.camera);
      s[k * 2] = ((this.p.x + 1) / 2) * w; s[k * 2 + 1] = ((1 - this.p.y) / 2) * h;
    });
    // Nudge crowded labels apart so each one stays easy to tap.
    for (let pass = 0; pass < 4; pass++) for (let a = 0; a < 10; a++) for (let b = a + 1; b < 10; b++) {
      const dx = s[b * 2] - s[a * 2], dy = s[b * 2 + 1] - s[a * 2 + 1], d = Math.hypot(dx, dy) || 1;
      if (d >= gap) continue;
      const push = (gap - d) / 2 / d;
      s[a * 2] -= dx * push; s[a * 2 + 1] -= dy * push; s[b * 2] += dx * push; s[b * 2 + 1] += dy * push;
    }
    // Stay clear of the face below the glass.
    const lowest = h - this.labelSize * 0.55;
    for (let k = 0; k < 10; k++) s[k * 2 + 1] = Math.min(s[k * 2 + 1], lowest);
    // The areas are on one side, so the labels fade together when it turns away.
    const facing = Math.max(0, Math.min(1, (Math.cos(this.brain.rotation.y) - 0.15) * 4));
    this.labels.forEach((el, k) => {
      el.style.transform = `translate(${s[k * 2]}px, ${s[k * 2 + 1]}px) translate(-50%, -50%)`;
      el.style.opacity = String(facing); el.style.visibility = facing ? "visible" : "hidden";
    });
  }

  dispose() {
    cancelAnimationFrame(this.frame); this.visible = false;
    this.cleanup.forEach((f) => f());
    this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
