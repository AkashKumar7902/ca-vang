// The goldfish's whole mind, as paper you can see: one note on a clip in front of you, the others lying
// on the dashboard; and the ticket under the wiper.
import * as THREE from "three";
import { t } from "@/lib/i18n/strings";
import type { Note, StampId } from "@/lib/drive/types";
import { Kit } from "./kit";
import { C, type Look } from "./look";

const PAPER = { cream: "#fffdf6", edge: "#e8dfc8", ink: "#3f2f9a", other: "#4d4a57", said: "#1f1a1e", gold: "#ffb52e", seal: "#d1202f", pass: "#1f8f5f" };
const [W, H] = [768, 560];
/** Metres across the note on the clip; on an upright screen a little less, so that all of it is in the picture. */
const WIDE = 0.66;
const TALL = 0.9;
const SHELF = 8;

const hand = () => `${getComputedStyle(document.documentElement).getPropertyValue("--font-hand") || "cursive"}, "Patrick Hand", cursive`;
const lang = () => (document.documentElement.lang === "en" ? "en" : "vi");

type Pen = CanvasRenderingContext2D;

interface Run {
  text: string;
  x: number;
  y: number;
  /** Where it starts in the note's text. */
  from: number;
}

/** Breaks the words into lines at the largest size that fits. */
function layout(pen: Pen, text: string, width: number, height: number, family: string): { size: number; runs: Run[] } {
  for (let size = 132; ; size -= 6) {
    pen.font = `400 ${size}px ${family}`;
    const runs: Run[] = [];
    let [x, y] = [0, size];
    for (const match of text.matchAll(/\S+\s*/g)) {
      const word = match[0].trimEnd();
      if (x > 0 && x + pen.measureText(word).width > width) [x, y] = [0, y + size * 1.02];
      runs.push({ text: match[0], x, y, from: match.index });
      x += pen.measureText(match[0]).width;
    }
    if (size <= 42 || (y + size * 0.2 < height && runs.every((run) => pen.measureText(run.text.trimEnd()).width <= width))) return { size, runs };
  }
}

function paint(pen: Pen, note: Note, stamp: number) {
  const family = hand();
  pen.clearRect(0, 0, W, H);
  pen.fillStyle = PAPER.cream;
  pen.fillRect(0, 0, W, H);
  pen.strokeStyle = PAPER.edge;
  pen.lineWidth = 8;
  pen.strokeRect(4, 4, W - 8, H - 8);
  const someone = note.hand === "someone";
  const top = someone ? 124 : 30;
  if (someone) {
    pen.fillStyle = PAPER.said;
    pen.font = `400 96px ${family}`;
    pen.fillText(t(lang(), "drive.someoneSaid"), 40, 104);
  }
  const pale = note.state === "pale" ? 0.24 : note.state === "struck" ? 0.55 : 1;
  const { size, runs } = layout(pen, note.text, W - 76, H - top - 26, family);
  const until = note.state === "wet" ? Math.round(note.text.length * (note.written ?? 1)) : note.text.length;
  pen.save();
  pen.translate(38, top);
  pen.font = `400 ${size}px ${family}`;
  if (note.quote && note.state !== "wet") {
    const [from, to] = note.quote;
    pen.fillStyle = PAPER.gold;
    for (const run of runs) {
      const [a, b] = [Math.max(from, run.from) - run.from, Math.min(to, run.from + run.text.length) - run.from];
      if (b <= a) continue;
      const left = pen.measureText(run.text.slice(0, a)).width;
      pen.fillRect(run.x + left - 2, run.y + size * 0.1, pen.measureText(run.text.slice(0, b)).width - left + 4, size * 0.12);
    }
  }
  for (const run of runs) {
    // The app's own opening words stand paler than what was really said.
    for (let i = 0; i < run.text.length; ) {
      const lead = run.from + i < note.lead;
      const stop = lead ? Math.min(run.text.length, note.lead - run.from) : run.text.length;
      const shown = run.text.slice(i, Math.max(i, Math.min(stop, until - run.from)));
      pen.globalAlpha = pale * (lead ? 0.42 : 1);
      pen.fillStyle = someone ? PAPER.other : PAPER.ink;
      pen.fillText(shown, run.x + pen.measureText(run.text.slice(0, i)).width, run.y);
      i = stop;
    }
  }
  pen.restore();
  if (note.state === "struck") {
    pen.strokeStyle = PAPER.seal;
    pen.lineWidth = 12;
    pen.lineCap = "round";
    for (const y of new Set(runs.map((run) => run.y))) {
      const line = runs.filter((run) => run.y === y);
      const last = line[line.length - 1];
      pen.font = `400 ${size}px ${family}`;
      pen.beginPath();
      pen.moveTo(30, top + y - size * 0.26);
      pen.lineTo(46 + last.x + pen.measureText(last.text.trimEnd()).width, top + y - size * 0.32);
      pen.stroke();
    }
  }
  if (note.state === "kept" || stamp > 0) {
    const word = t(lang(), "drive.stamp.pass");
    const s = note.state === "kept" ? 1 : stamp;
    pen.save();
    pen.translate(W - 150, H - 96);
    pen.rotate(-0.16);
    pen.scale(s, s);
    pen.globalAlpha = 0.92;
    pen.font = "800 84px system-ui, sans-serif";
    const w = pen.measureText(word).width;
    pen.lineWidth = 11;
    pen.strokeStyle = pen.fillStyle = PAPER.pass;
    pen.fillStyle = PAPER.cream;
    pen.fillRect(-w / 2 - 26, -60, w + 52, 120);
    pen.strokeRect(-w / 2 - 26, -60, w + 52, 120);
    pen.fillStyle = PAPER.pass;
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.fillText(word, 0, 5);
    pen.restore();
  }
}

class Sheet {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly pen: Pen;
  private readonly texture: THREE.CanvasTexture;
  private key = "";

  constructor(wide: number, scale: number) {
    const canvas = document.createElement("canvas");
    canvas.width = W * scale;
    canvas.height = H * scale;
    this.pen = canvas.getContext("2d")!;
    this.pen.scale(scale, scale);
    this.texture = new THREE.CanvasTexture(canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide, (wide * H) / W), new THREE.MeshBasicMaterial({ map: this.texture, side: THREE.DoubleSide, fog: false }));
    this.mesh.visible = false;
  }

  show(note: Note | null, stamp = 0) {
    this.mesh.visible = note !== null;
    const key = note ? JSON.stringify([note, Math.round(stamp * 12), lang()]) : "";
    if (!note || key === this.key) return;
    this.key = key;
    paint(this.pen, note, stamp);
    this.texture.needsUpdate = true;
  }

  /** The handwriting font has arrived: write it again. */
  again() {
    this.key = "";
  }

  dispose() {
    this.texture.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

export class Notes {
  readonly node = new THREE.Group();
  /** Where the clip holds the note, in the car's own axes. */
  readonly clip = new THREE.Vector3(0.44, 0.835, -0.5);
  wide = WIDE;
  private readonly hangs = new THREE.Vector3(0.4, 1.28, -0.965);
  private readonly front = new Sheet(WIDE, 1);
  private readonly shelf: Sheet[];
  private readonly ticket = new THREE.Group();
  private readonly holder: THREE.Mesh;
  private notes: readonly Note[] = [];
  private lands = 9;
  private slaps = 9;
  private stamped = -1;
  private clipped: Note | null = null;
  /** Seconds since the clip let go of its note; -1 while it holds. */
  private leaves = -1;

  constructor(look: Look) {
    const { mesh } = this.front;
    mesh.position.copy(this.clip);
    mesh.rotation.set(-0.2, 0, -0.02);
    mesh.renderOrder = 2;
    const clip = new Kit().box(0.13, 0.03, 0.03, C.chrome, 0, 0, 0).box(0.05, 0.05, 0.018, C.chrome, 0, 0.03, 0);
    this.holder = new THREE.Mesh(clip.build(), look.solid);
    this.stand(0);
    this.shelf = Array.from({ length: SHELF }, (_, i) => {
      const sheet = new Sheet(0.24, 0.4);
      sheet.mesh.position.set(0.72 - i * 0.12, 1.042 + (i % 3) * 0.004, -0.86 + (i % 2) * 0.05);
      sheet.mesh.rotation.set(-PI / 2 + 0.16, 0, ((i * 37) % 11) * 0.05 - 0.25);
      return sheet;
    });

    // the ticket: a slip of paper with a red seal, on the outside of the glass
    const paper = new Kit().box(0.3, 0.2, 0.003, PAPER.cream).box(0.2, 0.012, 0.004, C.steel, -0.02, 0.05, 0.001).box(0.15, 0.012, 0.004, C.steel, -0.045, 0.02, 0.001);
    paper.rod(0.05, 0.05, 0.005, PAPER.seal, 0.08, -0.035, 0.001, { rx: PI / 2 }, 20).rod(0.037, 0.037, 0.007, PAPER.cream, 0.08, -0.035, 0.001, { rx: PI / 2 }, 20).rod(0.03, 0.03, 0.009, PAPER.seal, 0.08, -0.035, 0.001, { rx: PI / 2 }, 20);
    this.ticket.add(new THREE.Mesh(paper.build(), look.both));
    this.ticket.visible = false;
    this.node.add(mesh, this.holder, this.ticket, ...this.shelf.map((sheet) => sheet.mesh));
    void document.fonts?.load(`400 60px ${hand()}`, "Đèn vàng").then(() => {
      for (const sheet of [this.front, ...this.shelf]) sheet.again();
      this.set(this.notes);
    }, () => {});
  }

  /** `tall` 0 to 1: on an upright screen everything moves in beside the bowl. */
  stand(tall: number) {
    const size = 1 - (1 - TALL) * tall;
    this.wide = WIDE * size;
    this.front.mesh.scale.setScalar(size);
    this.clip.set(0.44 - 0.28 * tall, 0.835 - 0.045 * tall, this.clip.z);
    this.hangs.x = 0.4 - 0.28 * tall;
    // By the right-hand corner: in the middle it sat on the words at the top of the paper.
    this.holder.position.copy(this.clip).add(new THREE.Vector3(0.24 * size, 0.25 * size, -0.03));
  }

  get ticketAt() {
    return this.ticket.position;
  }

  /** The words standing on the clip, for whoever counts what can be read. */
  get words(): string[] {
    const note = this.clipped;
    if (!note) return [];
    const shown = note.state === "wet" ? note.text.slice(0, Math.round(note.text.length * (note.written ?? 1))) : note.text;
    const words = note.hand === "someone" ? [t(lang(), "drive.someoneSaid"), shown] : [shown];
    return note.state === "kept" || this.stamped >= 0 ? [...words, t(lang(), "drive.stamp.pass")] : words;
  }

  set(notes: readonly Note[]) {
    this.notes = notes;
    const { clipped } = this;
    // A note that was driven stays on the clip, stamped or struck, until the clip lets go of it.
    const driven = clipped && this.leaves < 0 ? notes.find((note) => note.sentence === clipped.sentence && note.hand === clipped.hand) : undefined;
    const front = notes.findLast((note) => note.state === "wet" || note.state === "clipped") ?? driven ?? null;
    if (!front && clipped) {
      this.letGo();
      if (this.leaves < 0) this.drop();
      return this.lay(null);
    }
    if (front?.sentence !== clipped?.sentence || front?.hand !== clipped?.hand || this.leaves >= 0) this.lands = this.stamped = -1;
    this.leaves = -1;
    if (front && front.state === "clipped" && this.clipped?.state === "wet") this.lands = 0.12; // the ink is read: it snaps on
    if (this.lands < 0) this.lands = 0;
    this.clipped = front;
    this.front.show(front, this.stamped < 0 ? 0 : 1);
    this.holder.visible = front !== null;
    this.lay(front);
  }

  /** Everything but the one on the clip lies on the dashboard. */
  private lay(front: Note | null) {
    const rest = this.notes.filter((note) => note !== front).slice(-SHELF);
    this.shelf.forEach((sheet, i) => sheet.show(rest[i] ?? null));
  }

  private drop() {
    this.clipped = null;
    this.front.show(null);
    this.holder.visible = false;
  }

  /** The next question: a driven note goes from the clip, a wrong one out of the window. */
  letGo() {
    const { clipped } = this;
    if (!clipped || clipped.state === "wet" || clipped.state === "clipped" || this.leaves >= 0) return;
    this.leaves = 0;
    this.lay(null);
  }

  /** ĐẠT lands on the note that was driven. */
  pass() {
    if (this.clipped && this.stamped < 0) this.stamped = 0;
  }

  /** A new ride: nothing is earned yet, though the same words may have passed elsewhere. */
  fresh() {
    this.stamped = -1;
    if (this.leaves < 0) this.front.show(this.clipped);
  }

  /** Slapped under the wiper; null takes it away. */
  fine(kind: StampId | null, still = false) {
    const show = kind === "fine"; // nothing hangs there that costs nothing
    if (show && !this.ticket.visible) this.slaps = still ? 9 : 0;
    this.ticket.visible = show;
  }

  tick(dt: number) {
    this.lands += dt;
    this.slaps += dt;
    const { mesh } = this.front;
    const u = Math.min(1, this.lands / 0.28);
    mesh.position.copy(this.clip);
    mesh.position.y += (1 - u) ** 2 * 0.16;
    mesh.rotation.x = -0.2 - 0.5 * (1 - u) ** 2;
    if (this.leaves >= 0) {
      this.leaves += dt;
      const v = this.leaves / 0.45;
      const out = this.clipped?.state === "struck";
      mesh.position.x += v * v * (out ? 1.3 : 0.2);
      mesh.position.y += v * (out ? 0.35 : 0.2);
      mesh.position.z -= out ? 0 : v * 0.3;
      mesh.rotation.z = -0.02 - v * (out ? 1.4 : 0);
      if (v >= 1) {
        this.drop();
      }
    } else mesh.rotation.z = -0.02;
    if (this.stamped >= 0 && this.stamped < 1) {
      this.stamped = Math.min(1, this.stamped + dt / 0.22);
      this.front.show(this.clipped, 1 + 1.4 * (1 - this.stamped) ** 2);
    }
    const s = Math.min(1, this.slaps / 0.16);
    const flap = this.slaps < 1.2 ? 0.1 * Math.sin(this.slaps * 30) * Math.exp(-this.slaps * 5) : 0;
    this.ticket.position.copy(this.hangs);
    this.ticket.position.y += (1 - s) * 0.42;
    this.ticket.position.z += (1 - s) * 0.34;
    this.ticket.rotation.set(0.69 + flap, 0, 0.1 - (1 - s) * 0.5);
  }

  dispose() {
    for (const sheet of [this.front, ...this.shelf]) sheet.dispose();
  }
}

const { PI } = Math;
