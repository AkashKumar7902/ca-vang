// The look, all of it: every colour, light and material of the 3D world. Nothing else in this folder
// names a colour, so the world can be repainted here.
import * as THREE from "three";

export const C = {
  /** What the houses fade towards. */
  calm: "#e6c39a",
  goods: ["#b98a5e", "#8c6a55", "#d9b98c", "#7d8a7a", "#a3705a"],
  /* sky and air: a warm late afternoon after rain */
  skyTop: "#2a6f8f",
  skyMiddle: "#8cc3bd",
  skyLow: "#ffd59a",
  sun: "#fff0c2",
  cloud: "#fff2dc",
  haze: "#f4cf9f",
  towers: ["#8fb0aa", "#a5b7a6", "#c2bd9f"],

  /* the ground */
  road: "#575b66",
  roadPatch: "#4e525d",
  paint: "#f6efdd",
  dash: "#f2b92e",
  kerb: "#d8cbb0",
  kerbRed: "#c9513f",
  walk: "#b9a88e",
  walkTile: "#a99779",
  grass: "#5f8f4e",
  drain: "#3a3d44",

  /* shophouses */
  walls: ["#f3c65f", "#7fc4b0", "#f0917c", "#f5e3c0", "#8fb7d6", "#e8a94f", "#c9d49a", "#f2b8b0", "#dccfb4"],
  trim: "#fff4dd",
  shutters: ["#2f7d6b", "#3b6a8f", "#8a4b32", "#4f7f45"],
  dark: "#2b2a35",
  glassPane: "#4a6f7d",
  lampLit: "#ffd98a",
  roof: "#b7573f",
  steel: "#c9d3d6",
  rail: "#3c4a50",
  awnings: [
    ["#d8432f", "#fff1d6"],
    ["#1f7a66", "#fff1d6"],
    ["#2c5f9e", "#fff1d6"],
    ["#f0a020", "#fff1d6"],
  ],
  signs: ["#d8332b", "#1f5fbf", "#0f7a5a", "#f2a413", "#fff4dd", "#5a2f86"],
  wire: "#26272e",
  pole: "#9b9a94",
  trunk: "#7a5a40",
  leaf: ["#3f7f45", "#58993f", "#2f6b4a", "#7aa83f"],
  pot: "#b5552f",
  flower: ["#ff5d8f", "#ffd23f", "#ff7b39"],
  stool: ["#e23d35", "#2f73d8", "#23a06b"],

  /* people and traffic */
  skin: "#d9a06f",
  hair: "#1f1a1e",
  shirts: ["#f4efe2", "#3f86d8", "#e4572e", "#f2b134", "#6fbf73", "#a86bc9", "#ff8fab", "#2f4858"],
  trousers: ["#2f3a56", "#4b4038", "#5a6b7a", "#24303a"],
  helmets: ["#ffd23f", "#e63946", "#f6f1e4", "#2a9d8f", "#f77f00", "#4361ee"],
  scooters: ["#d62839", "#1d70a2", "#f1f1ee", "#2b2d34", "#1fa187", "#f4a62a"],
  tyre: "#1d1e24",
  chrome: "#d9dfe2",
  carBlue: "#2f74d0",
  carGrey: "#b9c2c8",
  carGlass: "#26343f",
  white: "#fbfaf4",
  cross: "#e02f2a",
  leafHat: "#ecd9a0",

  /* lamps */
  red: "#ff3527",
  amber: "#ffb81f",
  green: "#2be07a",
  lampOff: "#33363c",
  casing: "#23262c",
  beam: "#fff4c4",
  brake: "#ff2a1c",
  blink: "#ffa200",

  /* inside the car */
  dash1: "#b9432f",
  dash2: "#8f3024",
  dashTop: "#3a2a2c",
  cream: "#f8ecd2",
  piping: "#ffb03a",
  pillar: "#e9dabb",
  roofLining: "#efe2c6",
  seat: "#2f8f86",
  seatDark: "#22706a",
  belt: "#24272d",
  wheelRim: "#3a2622",
  dialFace: "#fff8e6",
  needle: "#e0342a",
  bonnet: "#f7e9c9",

  /* the goldfish and its bowl */
  fish: "#ff8414",
  fishLight: "#ffbf5c",
  fishDeep: "#e85c07",
  fin: "#ffa63f",
  finEdge: "#ffd592",
  eyeWhite: "#fffdf4",
  pupil: "#17131f",
  mouth: "#8a2412",
  water: "#5fd0dc",
  waterTop: "#c9f6f3",
  glass: "#eafffb",
  gravel: "#e6cf9c",
  weed: "#2fa36b",
} as const;

export const LIGHT = {
  sky: "#fff1d8",
  ground: "#8a7a86",
  ambient: 1.55,
  sun: "#ffe2ae",
  sunPower: 2.1,
  /** Where the sun stands: low, ahead and to the left, so faces of the right-hand houses glow. */
  sunFrom: [-0.62, 0.62, -0.28] as const,
  hazeFrom: 26,
  hazeTo: 120,
};

/** Three flat steps of light: painted, not photographed. */
function steps(): THREE.DataTexture {
  const texture = new THREE.DataTexture(new Uint8Array([150, 205, 255]), 3, 1, THREE.RedFormat);
  texture.minFilter = texture.magFilter = THREE.NearestFilter;
  texture.needsUpdate = true;
  return texture;
}

export type Look = ReturnType<typeof makeLook>;

/** One set of materials for one renderer. Colours come from the vertices, so a whole street is one draw.
 *  `lite`: for machines that draw without a graphics card. The light is already in the colours (kit.ts). */
export function makeLook(lite = false) {
  const gradientMap = steps();
  const solid = lite ? new THREE.MeshBasicMaterial({ vertexColors: true }) : new THREE.MeshToonMaterial({ vertexColors: true, gradientMap });
  const both = lite
    ? new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })
    : new THREE.MeshToonMaterial({ vertexColors: true, gradientMap, side: THREE.DoubleSide });
  /** Lamps and lit windows: the same brightness whatever the sun does. */
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  const flat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const shade = new THREE.MeshBasicMaterial({ color: "#1c1830", transparent: true, opacity: 0.34, depthWrite: false });
  const halo = new THREE.MeshBasicMaterial({
    map: haloTexture(),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true,
    fog: false,
  });
  /** What lamps throw after dark: turned up and down as one. */
  const beam = halo.clone();
  const all = [solid, both, glow, flat, shade, halo, beam];
  return {
    lite,
    solid,
    both,
    glow,
    flat,
    shade,
    halo,
    beam,
    gradientMap,
    tint: (color: string) => {
      const material = new THREE.MeshToonMaterial({ color, gradientMap });
      all.push(material as never);
      return material;
    },
    dispose() {
      gradientMap.dispose();
      halo.map?.dispose();
      for (const material of all) material.dispose();
    },
  };
}

function haloTexture(): THREE.Texture {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const r = Math.hypot(x - 31.5, y - 31.5) / 32;
      const v = r >= 1 ? 0 : (1 - r) ** 2;
      data.set([255, 255, 255, Math.round(v * 255)], (y * size + x) * 4);
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** The sky: three bands blending into each other, and a soft sun. */
export function makeSky(): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color(C.skyTop) },
      middle: { value: new THREE.Color(C.skyMiddle) },
      low: { value: new THREE.Color(C.skyLow) },
      sun: { value: new THREE.Color(C.sun) },
      halo: { value: 0.55 },
      from: { value: new THREE.Vector3(...LIGHT.sunFrom).setY(0.3).normalize() },
    },
    vertexShader: "varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `
      varying vec3 way; uniform vec3 top, middle, low, sun, from; uniform float halo;
      void main() {
        vec3 d = normalize(way);
        float h = max(d.y, 0.0);
        vec3 c = mix(low, middle, smoothstep(0.0, 0.24, h));
        c = mix(c, top, smoothstep(0.2, 0.85, h));
        float s = max(dot(d, from), 0.0);
        c = mix(c, sun, smoothstep(0.9935, 0.9945, s) + halo * pow(s, 24.0));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 16), material);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  return sky;
}
