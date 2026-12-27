// The few marks that say something without a word: a fright, a question, a camera's flash; and
// the street's own noises in loud letters, never more than one at a time.
import * as THREE from "three";
import { C } from "./look";

export type Noise = "BÍP BÍP!" | "TIN TIN!" | "TÒ TE!" | "KÉÉÉT!";
export type MarkId = "?" | "!" | "flash" | Noise;
const isNoise = (id: MarkId): id is Noise => id.length > 2 && id !== "flash";

const STYLE: Record<MarkId, { paper: string; ink: string }> = {
  "?": { paper: "#fffdf6", ink: "#3f2f9a" },
  "!": { paper: "#ffdf40", ink: "#c21f26" },
  "BÍP BÍP!": { paper: "#ffdf40", ink: "#c21f26" },
  "TIN TIN!": { paper: "#fffdf6", ink: "#1f4fa8" },
  "TÒ TE!": { paper: "#ff4338", ink: "#fffdf6" },
  "KÉÉÉT!": { paper: "#fffdf6", ink: "#2b2a35" },
  flash: { paper: "#ffffff", ink: "#ffffff" },
};

const textures = new Map<MarkId, THREE.CanvasTexture>();

function draw(id: MarkId): THREE.CanvasTexture {
  const known = textures.get(id);
  if (known) return known;
  const { paper, ink } = STYLE[id];
  const canvas = document.createElement("canvas");
  const wide = isNoise(id) ? 2 : 1;
  canvas.width = 256 * wide;
  canvas.height = 256;
  const pen = canvas.getContext("2d")!;
  const family = getComputedStyle(document.documentElement).getPropertyValue("--font-hand") || "cursive";
  const paint = () => {
    pen.clearRect(0, 0, 256 * wide, 256);
    pen.save();
    pen.translate(128 * wide, 128);
    pen.lineCap = pen.lineJoin = "round";
    if (id === "flash") {
      const glow = pen.createRadialGradient(0, 0, 8, 0, 0, 126);
      glow.addColorStop(0, "#fff");
      glow.addColorStop(0.25, "rgba(255,255,255,.9)");
      glow.addColorStop(1, "rgba(255,255,255,0)");
      pen.fillStyle = glow;
      pen.fillRect(-128, -128, 256, 256);
      pen.fillStyle = "#fff";
      for (let i = 0; i < 4; i++) {
        pen.rotate(Math.PI / 4);
        pen.beginPath();
        pen.ellipse(0, 0, i % 2 ? 124 : 80, 5, 0, 0, Math.PI * 2);
        pen.fill();
      }
    } else if (isNoise(id)) {
      pen.beginPath();
      for (let i = 0; i < 30; i++) {
        const a = (i / 30) * Math.PI * 2 + 0.1;
        const r = i % 2 ? 0.76 : 0.97 - (i % 3) * 0.05;
        pen.lineTo(Math.cos(a) * r * 240, Math.sin(a) * r * 118);
      }
      pen.closePath();
      pen.lineWidth = 14;
      pen.strokeStyle = C.dark;
      pen.stroke();
      pen.fillStyle = paper;
      pen.fill();
      pen.fillStyle = ink;
      pen.textAlign = "center";
      pen.textBaseline = "middle";
      pen.font = `400 104px ${family}, sans-serif`;
      pen.rotate(-0.06);
      pen.fillText(id, 0, 6);
    } else {
      pen.beginPath();
      pen.arc(0, 0, 104, 0, Math.PI * 2);
      pen.lineWidth = 14;
      pen.strokeStyle = C.dark;
      pen.stroke();
      pen.fillStyle = paper;
      pen.fill();
      pen.fillStyle = ink;
      pen.textAlign = "center";
      pen.textBaseline = "middle";
      pen.font = `400 176px ${family}, sans-serif`;
      pen.fillText(id, 0, 10);
    }
    pen.restore();
  };
  paint();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  textures.set(id, texture);
  void document.fonts?.load(`400 100px ${family}`, id).then(() => {
    paint();
    texture.needsUpdate = true;
  }, () => {});
  return texture;
}

/** Every mark, drawn before it is needed. */
export const allMarks = () => (["?", "!", "flash", "BÍP BÍP!", "TIN TIN!", "TÒ TE!", "KÉÉÉT!"] as const).map(draw);

/** A mark that pops up over someone and is gone again. */
export class Marks {
  readonly node = new THREE.Group();
  private live: { id: MarkId; sprite: THREE.Sprite; follow: () => THREE.Vector3 | null; age: number; lasts: number; size: number; wide: number; noise: Noise | null }[] = [];

  /** `follow` says where it hangs, every frame; null hides it. */
  add(id: MarkId, size: number, lasts: number, follow: () => THREE.Vector3 | null) {
    // One loud thing at a time: the newer takes the place of the older.
    if (isNoise(id) || id === "!") {
      const loud = (mark: { noise: Noise | null; id: MarkId }) => mark.noise !== null || mark.id === "!";
      for (const { sprite } of this.live.filter(loud)) this.drop(sprite);
      this.live = this.live.filter((mark) => !loud(mark));
    }
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: draw(id), transparent: true, depthTest: false, fog: false }));
    sprite.renderOrder = 20;
    sprite.scale.setScalar(0.001);
    this.node.add(sprite);
    this.live.push({ id, sprite, follow, age: 0, lasts, size, wide: isNoise(id) ? 2 : 1, noise: isNoise(id) ? id : null });
  }

  tick(dt: number) {
    this.live = this.live.filter((mark) => {
      mark.age += dt;
      const at = mark.follow();
      if (mark.age > mark.lasts) {
        this.drop(mark.sprite);
        return false;
      }
      mark.sprite.visible = at !== null;
      if (at) mark.sprite.position.copy(at);
      const u = Math.min(1, mark.age / 0.2);
      const pop = u < 1 ? 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2 : 1; // past its size and back
      const out = Math.min(1, (mark.lasts - mark.age) / 0.12);
      const shake = 1 + 0.05 * Math.sin(mark.age * 34) * (mark.lasts < 5 ? 1 : 0);
      const size = Math.max(0.001, mark.size * pop * out * shake);
      mark.sprite.scale.set(size * mark.wide, size, 1);
      return true;
    });
  }

  /** The loud word now in the air. */
  get noise(): Noise | null {
    return this.live.find((mark) => mark.noise)?.noise ?? null;
  }

  clear() {
    for (const { sprite } of this.live) this.drop(sprite);
    this.live = [];
  }

  private drop(sprite: THREE.Sprite) {
    this.node.remove(sprite);
    sprite.material.dispose();
  }
}
