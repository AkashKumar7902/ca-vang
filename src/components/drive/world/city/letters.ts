// Painted boards for the ward's own buildings, each on its own small canvas: a name over a gate, a film
// poster, a banner. Every word is scenery; none is a word the product uses.
import * as THREE from "three";

export interface Paint {
  ground: string;
  ink: string;
  /** A line round the edge. */
  frame?: boolean;
  hand?: boolean;
}

type Pen = CanvasRenderingContext2D;
const DOTS = 110;

/** A flat board w × h metres, facing +z, painted by `paint` in a space of `DOTS` to the metre. */
export function board(w: number, h: number, paint: (pen: Pen, w: number, h: number) => void, both = false): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> {
  const canvas = document.createElement("canvas");
  const dots = Math.min(DOTS, 1024 / w, 1024 / h);
  canvas.width = Math.round(w * dots);
  canvas.height = Math.round(h * dots);
  const pen = canvas.getContext("2d")!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const draw = () => {
    pen.save();
    pen.scale(dots / DOTS, dots / DOTS);
    paint(pen, w * DOTS, h * DOTS);
    pen.restore();
    texture.needsUpdate = true;
  };
  draw();
  // Once the page's typefaces are in, once more with the right letters.
  void document.fonts?.ready.then(draw, () => {});
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture, side: both ? THREE.DoubleSide : THREE.FrontSide }));
  mesh.userData.redraw = draw;
  return mesh;
}

export function free(mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>) {
  mesh.material.map?.dispose();
  mesh.material.dispose();
  mesh.geometry.dispose();
}

export function words(text: string, { ground, ink, frame, hand }: Paint) {
  return (pen: Pen, w: number, h: number) => {
    const styles = getComputedStyle(document.body);
    const family = (hand && styles.getPropertyValue("--hand").trim()) || styles.fontFamily || "sans-serif";
    pen.fillStyle = ground;
    pen.fillRect(0, 0, w, h);
    if (frame) {
      pen.strokeStyle = ink;
      pen.lineWidth = Math.max(3, h * 0.035);
      pen.strokeRect(h * 0.08, h * 0.08, w - h * 0.16, h - h * 0.16);
    }
    pen.fillStyle = ink;
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    let size = h * 0.62;
    do pen.font = `${hand ? 400 : 700} ${size}px ${family}`;
    while (pen.measureText(text).width > w * 0.88 && (size *= 0.94) > 8);
    pen.fillText(text, w / 2, h * 0.53);
  };
}

/** The cinema's hand-painted poster: a boat, a river, a very large moon. */
export function poster(pen: Pen, w: number, h: number) {
  const sky = pen.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#22506e");
  sky.addColorStop(0.6, "#e98a5a");
  sky.addColorStop(1, "#f6c765");
  pen.fillStyle = sky;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = "#fff0c2";
  pen.beginPath();
  pen.arc(w * 0.66, h * 0.36, h * 0.24, 0, 7);
  pen.fill();
  // hills, river
  pen.fillStyle = "#1f4a55";
  pen.beginPath();
  pen.moveTo(0, h * 0.66);
  pen.quadraticCurveTo(w * 0.2, h * 0.42, w * 0.42, h * 0.64);
  pen.quadraticCurveTo(w * 0.7, h * 0.52, w, h * 0.66);
  pen.lineTo(w, h);
  pen.lineTo(0, h);
  pen.fill();
  pen.fillStyle = "#2f8fa0";
  pen.fillRect(0, h * 0.7, w, h * 0.3);
  pen.fillStyle = "#fff0c2";
  for (let i = 0; i < 5; i++) pen.fillRect(w * (0.58 + 0.02 * (i % 2)), h * (0.74 + i * 0.045), w * (0.16 - i * 0.02), h * 0.014);
  // someone in a leaf hat, large, looking at the river
  pen.fillStyle = "#c7362b";
  pen.beginPath();
  pen.moveTo(w * 0.1, h);
  pen.quadraticCurveTo(w * 0.12, h * 0.6, w * 0.25, h * 0.58);
  pen.quadraticCurveTo(w * 0.4, h * 0.6, w * 0.42, h);
  pen.fill();
  pen.fillStyle = "#e6b184";
  pen.beginPath();
  pen.ellipse(w * 0.26, h * 0.46, w * 0.055, h * 0.12, 0, 0, 7);
  pen.fill();
  pen.fillStyle = "#1f1a1e";
  pen.fillRect(w * 0.195, h * 0.38, w * 0.045, h * 0.3);
  pen.fillStyle = "#f0dca6";
  pen.beginPath();
  pen.moveTo(w * 0.09, h * 0.42);
  pen.lineTo(w * 0.255, h * 0.14);
  pen.lineTo(w * 0.42, h * 0.42);
  pen.quadraticCurveTo(w * 0.255, h * 0.48, w * 0.09, h * 0.42);
  pen.fill();
  pen.strokeStyle = "#fff4dd";
  pen.lineWidth = h * 0.03;
  pen.strokeRect(0, 0, w, h);
}

/** A camera, for the board on the camera's pole: says it without a word. */
export function cameraSign(pen: Pen, w: number, h: number) {
  pen.fillStyle = "#1f5fbf";
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = pen.fillStyle = "#fbfaf4";
  pen.lineWidth = w * 0.04;
  pen.strokeRect(w * 0.06, h * 0.06, w * 0.88, h * 0.88);
  pen.save();
  pen.translate(w * 0.48, h * 0.42);
  pen.rotate(0.24);
  pen.fillRect(-w * 0.24, -h * 0.12, w * 0.42, h * 0.24);
  pen.beginPath();
  pen.moveTo(w * 0.19, -h * 0.05);
  pen.lineTo(w * 0.31, -h * 0.12);
  pen.lineTo(w * 0.31, h * 0.12);
  pen.lineTo(w * 0.19, h * 0.05);
  pen.fill();
  pen.restore();
  pen.fillRect(w * 0.42, h * 0.56, w * 0.07, h * 0.2);
  pen.fillRect(w * 0.26, h * 0.74, w * 0.4, h * 0.06);
}
