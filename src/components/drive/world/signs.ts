// Shop signs, painted on one canvas so the whole street shares one picture.
import * as THREE from "three";
import { C } from "./look";

/** What a street in this city sells. [words, ground, letters] */
const SHOPS: readonly (readonly [string, string, string])[] = [
  ["CÀ PHÊ", "#5a3421", "#ffe9c4"],
  ["PHỞ BÒ", "#d8332b", "#fff4dd"],
  ["BÁNH MÌ", "#f2a413", "#7a1f12"],
  ["CƠM TẤM", "#0f7a5a", "#fff4dd"],
  ["SỬA XE", "#1f5fbf", "#fff4dd"],
  ["HỚT TÓC", "#fff4dd", "#c7362b"],
  ["TẠP HÓA", "#d8332b", "#ffe14d"],
  ["NHÀ THUỐC", "#0f7a5a", "#ffffff"],
  ["HOA TƯƠI", "#ff8fb0", "#7a1540"],
  ["MAY ĐO", "#5a2f86", "#ffe9c4"],
  ["TRÀ SỮA", "#ffc6d5", "#8a2f52"],
  ["CÁ CẢNH", "#1a8fa6", "#fff4dd"],
  ["NƯỚC MÍA", "#7aa83f", "#fffbe0"],
  ["ĐIỆN MÁY", "#1b2a5c", "#ffd23f"],
  ["BÚN CHẢ", "#fff4dd", "#1f5fbf"],
  ["CHÈ", "#2a9d8f", "#fff4dd"],
];
export const SHOP_COUNT = SHOPS.length;
/** Which board has these words. */
export const shopNumber = (words: string) => Math.max(0, SHOPS.findIndex(([name]) => name === words));
const ACROSS = 2;
const [W, H] = [512, 128];

export function signTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = W * ACROSS;
  canvas.height = (H * SHOPS.length) / ACROSS;
  const pen = canvas.getContext("2d")!;
  const draw = () => {
    // The page's own typeface has every Vietnamese letter.
    const family = getComputedStyle(document.body).fontFamily || "sans-serif";
    SHOPS.forEach(([words, ground, letters], i) => {
      const [x, y] = [(i % ACROSS) * W, Math.floor(i / ACROSS) * H];
      pen.fillStyle = ground;
      pen.fillRect(x, y, W, H);
      pen.strokeStyle = letters;
      pen.lineWidth = 5;
      pen.strokeRect(x + 9, y + 9, W - 18, H - 18);
      pen.fillStyle = letters;
      pen.textAlign = "center";
      pen.textBaseline = "middle";
      let size = 78;
      do pen.font = `700 ${size}px ${family}`;
      while (pen.measureText(words).width > W - 60 && (size -= 4) > 20);
      pen.fillText(words, x + W / 2, y + H / 2 + 5);
      // sun-bleached: a sign is there to be recognised, not to be read before the traffic light
      pen.globalAlpha = 0.46;
      pen.fillStyle = C.calm;
      pen.fillRect(x, y, W, H);
      pen.globalAlpha = 1;
    });
  };
  draw();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  void document.fonts?.load("700 78px " + (getComputedStyle(document.body).fontFamily || "sans-serif"), "PHỞ").then(() => {
    draw();
    texture.needsUpdate = true;
  }, () => {});
  return texture;
}

/** Collects sign boards and makes them one mesh. */
export class Boards {
  private readonly position: number[] = [];
  private readonly uv: number[] = [];
  private readonly index: number[] = [];

  /** A board w × h centred at p, facing along ry. */
  add(shop: number, w: number, h: number, at: THREE.Matrix4) {
    const i = shop % SHOPS.length;
    const rows = SHOPS.length / ACROSS;
    const [u, v] = [(i % ACROSS) / ACROSS, 1 - (Math.floor(i / ACROSS) + 1) / rows];
    const base = this.position.length / 3;
    for (const [sx, sy] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) {
      const p = new THREE.Vector3(sx * w, sy * h, 0).applyMatrix4(at);
      this.position.push(p.x, p.y, p.z);
      this.uv.push(u + (sx + 0.5) / ACROSS, v + (sy + 0.5) / rows);
    }
    this.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  build(): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(this.position, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    geometry.setIndex(this.index);
    return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: signTexture(), color: C.trim }));
  }
}
