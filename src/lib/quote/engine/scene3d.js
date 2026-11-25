/*
 * Parametric 3D model of the proposed plant: the building (floors from the quote),
 * elevated HDG tables built from the real module count, size, tilt and clear height,
 * plus lightning arrester, conduit, ground-floor inverter, earthing pits and net meter.
 * Renders once to an image; returns the image and 2D positions of callout anchors.
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { arrayPlacement } from "./calc.js";

const rad = Math.PI / 180;

/* ---------- textures ---------- */
function cellTexture(size = 1024) {
  const w = size / 2,
    h = size;
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const g = cv.getContext("2d");
  g.fillStyle = "#c9d0d8"; // frame gap / edge
  g.fillRect(0, 0, w, h);
  const cols = 6,
    rows = 24;
  const margin = w * 0.018,
    gap = w * 0.006,
    mid = h * 0.01;
  const cw = (w - margin * 2 - gap * (cols - 1)) / cols;
  const ch = (h - margin * 2 - mid - gap * (rows - 2)) / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = margin + c * (cw + gap);
      const y = margin + r * (ch + gap) + (r >= rows / 2 ? mid - gap : 0);
      const tint = (r * 7 + c * 13) % 5;
      const grd = g.createLinearGradient(x, y, x + cw, y + ch);
      grd.addColorStop(0, `rgb(${18 + tint},${27 + tint},${48 + tint * 2})`);
      grd.addColorStop(1, `rgb(${10 + tint},${15 + tint},${29 + tint})`);
      g.fillStyle = grd;
      g.fillRect(x, y, cw, ch);
      g.strokeStyle = "rgba(140,155,185,0.28)";
      g.lineWidth = Math.max(0.6, w / 1000);
      for (let b = 1; b <= 10; b++) {
        const bx = x + (cw * b) / 11;
        g.beginPath();
        g.moveTo(bx, y + 1);
        g.lineTo(bx, y + ch - 1);
        g.stroke();
      }
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function skyTexture() {
  const cv = document.createElement("canvas");
  cv.width = 8;
  cv.height = 512;
  const g = cv.getContext("2d");
  const grd = g.createLinearGradient(0, 0, 0, 512);
  grd.addColorStop(0, "#cfe0f2");
  grd.addColorStop(0.5, "#eef3f9");
  grd.addColorStop(1, "#e4e9f0");
  g.fillStyle = grd;
  g.fillRect(0, 0, 8, 512);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ---------- helpers ---------- */
function mats() {
  const cells = cellTexture();
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...o });
  return {
    wall: std("#f4f5f7"),
    band: std("#dfe4eb"),
    roof: std("#cfd5de", { roughness: 0.96 }),
    cap: std("#e8ebf0"),
    glassWin: std("#33414d", { roughness: 0.18, metalness: 0.35, envMapIntensity: 1.2 }),
    frameWin: std("#dcd6ca"),
    door: std("#8e867a"),
    steel: std("#b8bfc6", { metalness: 0.75, roughness: 0.42, envMapIntensity: 1.1 }),
    steelDark: std("#9aa2aa", { metalness: 0.75, roughness: 0.45 }),
    concrete: std("#c3c9d2", { roughness: 1 }),
    frame: std("#d5d9dd", { metalness: 0.85, roughness: 0.3, envMapIntensity: 1.2 }),
    glass: new THREE.MeshPhysicalMaterial({ map: cells, roughness: 0.2, metalness: 0, clearcoat: 0.9, clearcoatRoughness: 0.05, envMapIntensity: 0.95 }),
    rear: std("#aeb8c3", { roughness: 0.5 }),
    tank: std("#1e2023", { roughness: 0.55 }),
    inverter: std("#c3202e", { roughness: 0.42 }),
    screen: std("#101418", { roughness: 0.2 }),
    box: std("#d6d9dc", { roughness: 0.6 }),
    conduit: std("#8d949b", { roughness: 0.6 }),
    ground: std("#e7eaef", { roughness: 1 }),
    compound: std("#e1e5eb"),
    pot: std("#b8744e", { roughness: 0.85 }),
    leaf: std("#6f8f58", { roughness: 0.9 }),
    leaf2: std("#8aa46c", { roughness: 0.9 }),
    trunk: std("#8b7355"),
    furniture: std("#eef1f5", { roughness: 0.7 }),
    brass: std("#c9a15a", { metalness: 0.6, roughness: 0.35 }),
  };
}

function box(w, h, d, m, x = 0, y = 0, z = 0, { cast = true, receive = true } = {}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}
function cyl(r, h, m, x, y, z, seg = 24) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
/** Box beam between two points. */
function beam(a, b, t, m) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(t, len, t), m);
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
function tree(x, z, s = 1, M) {
  const g = new THREE.Group();
  g.add(cyl(0.12 * s, 2.2 * s, M.trunk, 0, 1.1 * s, 0, 10));
  const blobs = [
    [0, 3.1, 0, 1.25],
    [0.7, 2.7, 0.3, 0.9],
    [-0.6, 2.8, -0.2, 0.95],
    [0.1, 3.7, -0.3, 0.85],
  ];
  blobs.forEach(([bx, by, bz, r], i) => {
    const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(r * s, 1), i % 2 ? M.leaf2 : M.leaf);
    mesh.position.set(bx * s, by * s, bz * s);
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
  });
  g.position.set(x, 0, z);
  return g;
}
function plant(x, y, z, M, s = 1) {
  const g = new THREE.Group();
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * s, 0.15 * s, 0.34 * s, 16), M.pot);
  p.position.y = 0.17 * s;
  p.castShadow = p.receiveShadow = true;
  g.add(p);
  const l = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3 * s, 1), M.leaf);
  l.position.y = 0.52 * s;
  l.castShadow = true;
  g.add(l);
  g.position.set(x, y, z);
  return g;
}

/* ================================================================== */
/** Builds the whole scene (building, array, equipment, lights) from the quote. Shared by images and the live viewer. */
function buildScene(q, c) {
  const M = mats();
  const scene = new THREE.Scene();
  scene.background = skyTexture();

  const floors = Math.max(0, Math.round(+q.site.floors || 0)) + 1;
  const FH = 3.1;
  const P = arrayPlacement({
    tables: c.tables,
    module: q.system.module,
    tilt: +q.site.tilt,
    roofW: +q.site.roofWidth,
    roofD: +q.site.roofDepth,
    arrangement: q.system.layout.arrangement,
    lat: +q.site.latitude,
  });
  const W = P.RW,
    D = P.RD,
    H = floors * FH;
  const T = (+q.site.tilt || 15) * rad;
  const clear = (+q.site.clearHeightFt || 8) * 0.3048;
  const X = (px) => -W / 2 + px; // plan x -> world x (east)
  const Z = (py) => -D / 2 + py; // plan y -> world z (south)
  const anchors = {};

  /* ---------- ground, plot ---------- */
  const ground = new THREE.Mesh(new THREE.CircleGeometry(90, 64), M.ground);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  // compound wall on the far sides only, so nothing hides the ground-floor equipment
  const cw = W + 6,
    cd = D + 7;
  const wallH = 1.4;
  scene.add(box(cw, wallH, 0.2, M.compound, 0, wallH / 2, -cd / 2));
  scene.add(box(0.2, wallH, cd, M.compound, -cw / 2, wallH / 2, 0));
  scene.add(tree(-cw / 2 - 3.5, cd / 2 - 3, 1.15, M));
  scene.add(tree(cw / 2 + 4.5, -cd / 2 + 4, 1.3, M));
  scene.add(tree(-cw / 2 - 3, -cd / 2 + 2, 1.0, M));

  /* ---------- building ---------- */
  scene.add(box(W, H, D, M.wall, 0, H / 2, 0));
  for (let f = 1; f <= floors; f++) {
    const y = f * FH - 0.06;
    scene.add(box(W + 0.12, 0.16, D + 0.12, M.band, 0, y, 0));
  }
  // windows on south (+z) and east (+x) faces
  const winW = 1.5,
    winH = 1.35;
  for (let f = 0; f < floors; f++) {
    const y = f * FH + 1.55;
    const nS = Math.max(2, Math.floor(W / 3.2));
    for (let i = 0; i < nS; i++) {
      const x = -W / 2 + (W / nS) * (i + 0.5);
      if (f === 0 && i === Math.floor(nS / 2)) {
        scene.add(box(1.4, 2.3, 0.08, M.door, x, 1.15, D / 2 + 0.02));
        continue;
      }
      scene.add(box(winW + 0.16, winH + 0.16, 0.06, M.frameWin, x, y, D / 2 + 0.02, { cast: false }));
      scene.add(box(winW, winH, 0.08, M.glassWin, x, y, D / 2 + 0.03, { cast: false }));
    }
    const nE = Math.max(3, Math.floor(D / 3.4));
    for (let i = 0; i < nE; i++) {
      const z = -D / 2 + (D / nE) * (i + 0.5);
      if (f === 0 && i === nE - 1) continue; // leave wall free for the inverter
      scene.add(box(0.06, winH + 0.16, winW + 0.16, M.frameWin, W / 2 + 0.02, y, z, { cast: false }));
      scene.add(box(0.08, winH, winW, M.glassWin, W / 2 + 0.03, y, z, { cast: false }));
    }
  }

  /* ---------- roof ---------- */
  const R = H; // roof level
  scene.add(box(W - 0.02, 0.04, D - 0.02, M.roof, 0, R + 0.02, 0, { cast: false }));
  const ph = 1.0,
    pt = P.pt;
  scene.add(box(W, ph, pt, M.wall, 0, R + ph / 2, -D / 2 + pt / 2));
  scene.add(box(W, ph, pt, M.wall, 0, R + ph / 2, D / 2 - pt / 2));
  scene.add(box(pt, ph, D, M.wall, -W / 2 + pt / 2, R + ph / 2, 0));
  scene.add(box(pt, ph, D, M.wall, W / 2 - pt / 2, R + ph / 2, 0));
  scene.add(box(W + 0.08, 0.06, pt + 0.08, M.cap, 0, R + ph + 0.03, -D / 2 + pt / 2));
  scene.add(box(W + 0.08, 0.06, pt + 0.08, M.cap, 0, R + ph + 0.03, D / 2 - pt / 2));
  scene.add(box(pt + 0.08, 0.06, D + 0.08, M.cap, -W / 2 + pt / 2, R + ph + 0.03, 0));
  scene.add(box(pt + 0.08, 0.06, D + 0.08, M.cap, W / 2 - pt / 2, R + ph + 0.03, 0));
  // stair headroom (north-west) with door and tanks
  const mW = 3.2,
    mD = 4.2,
    mH = 2.7;
  const mx = X(pt + mW / 2),
    mz = Z(pt + mD / 2);
  scene.add(box(mW, mH, mD, M.wall, mx, R + mH / 2, mz));
  scene.add(box(mW + 0.14, 0.12, mD + 0.14, M.cap, mx, R + mH + 0.06, mz));
  scene.add(box(0.95, 2.05, 0.06, M.door, mx + 0.6, R + 1.03, mz + mD / 2 + 0.02, { cast: false }));
  for (const tx of [-0.7, 0.7]) {
    scene.add(cyl(0.58, 1.15, M.tank, mx + tx, R + mH + 0.12 + 0.58, mz - 0.9, 28));
    scene.add(cyl(0.22, 0.1, M.tank, mx + tx, R + mH + 0.12 + 1.2, mz - 0.9, 16));
  }

  /* ---------- elevated tables ---------- */
  const moduleT = 0.035;
  const stack = 0.16;
  P.tables.forEach((t, ti) => {
    const zN = Z(t.y),
      zS = Z(t.y + t.d);
    const xW = X(t.x),
      xE = X(t.x + t.w);
    const planeY = (z) => R + clear + (zS - z) * Math.tan(T);
    // modules
    for (let r = 0; r < t.rows; r++) {
      for (let cc = 0; cc < t.cols; cc++) {
        if (r * t.cols + cc >= t.modules) continue;
        const k = t.rows - 1 - r; // k = 0 is the lowest (south) row
        const sMid = k * (P.ml + P.gap) + P.ml / 2;
        const g = new THREE.Group();
        const fr = box(P.mw, moduleT, P.ml, M.frame, 0, 0, 0);
        const gl = box(P.mw - 0.02, 0.006, P.ml - 0.02, M.glass, 0, moduleT / 2 + 0.001, 0, { cast: false });
        const rear = box(P.mw - 0.02, 0.004, P.ml - 0.02, M.rear, 0, -moduleT / 2 - 0.001, 0, { cast: false });
        g.add(fr, gl, rear);
        g.rotation.x = T;
        const x = xW + cc * (P.mw + P.gap) + P.mw / 2;
        const z = zS - sMid * Math.cos(T);
        g.position.set(x, R + clear + sMid * Math.sin(T) + moduleT / 2, z);
        g.traverse((o) => {
          if (o.isMesh) o.castShadow = true;
        });
        scene.add(g);
      }
    }
    if (ti === 0) anchors.modules = new THREE.Vector3((xW + xE) / 2, planeY((zN + zS) / 2) + 0.1, (zN + zS) / 2);
    // columns, pedestals, rafters
    const pairs = Math.max(2, Math.round(t.w / 2.4) + 1);
    const colXs = Array.from({ length: pairs }, (_, k) => xW + 0.35 + (k * (t.w - 0.7)) / (pairs - 1));
    const zF = zS - 0.55,
      zB = zN + 0.55;
    colXs.forEach((cx, k) => {
      for (const cz of [zF, zB]) {
        const top = planeY(cz) - stack;
        scene.add(cyl(0.2, 0.3, M.concrete, cx, R + 0.15, cz, 28));
        scene.add(box(0.3, 0.02, 0.3, M.steelDark, cx, R + 0.31, cz));
        scene.add(box(0.12, top - (R + 0.32), 0.12, M.steel, cx, (top + R + 0.32) / 2, cz));
        if (ti === 0 && k === colXs.length - 1 && cz === zF) {
          anchors.structure = new THREE.Vector3(cx, R + clear * 0.62, cz);
          anchors.pedestal = new THREE.Vector3(cx, R + 0.15, cz + 0.2);
        }
      }
      // rafter along the slope
      const a = new THREE.Vector3(cx, planeY(zS + 0.05) - stack + 0.04, zS + 0.05);
      const b = new THREE.Vector3(cx, planeY(zN - 0.05) - stack + 0.04, zN - 0.05);
      scene.add(beam(a, b, 0.08, M.steel));
      // cross bracing front to back
      const fTop = planeY(zF) - stack - 0.3,
        bTop = planeY(zB) - stack - 0.3;
      scene.add(beam(new THREE.Vector3(cx, R + 0.6, zF), new THREE.Vector3(cx, bTop, zB), 0.045, M.steelDark));
      scene.add(beam(new THREE.Vector3(cx, fTop, zF), new THREE.Vector3(cx, R + 0.6, zB), 0.045, M.steelDark));
    });
    // purlins across the table
    const purlins = t.rows * 2;
    for (let i = 0; i < purlins; i++) {
      const s = (P.slope / purlins) * (i + 0.5);
      const z = zS - s * Math.cos(T);
      const y = planeY(z) - 0.06;
      const p = box(t.w + 0.1, 0.042, 0.042, M.steel, (xW + xE) / 2, y, z);
      p.rotation.x = T;
      scene.add(p);
    }
    // longitudinal ties between column tops (front and back)
    for (const cz of [zF, zB]) {
      const y = planeY(cz) - stack - 0.02;
      scene.add(box(colXs.at(-1) - colXs[0], 0.06, 0.06, M.steelDark, (colXs[0] + colXs.at(-1)) / 2, y, cz));
    }
  });

  /* ---------- terrace life under the array ---------- */
  const t0 = P.tables[P.tables.length - 1];
  if (t0) {
    const cxm = X(t0.x + t0.w * 0.3),
      czm = Z(t0.y + t0.d * 0.55);
    scene.add(cyl(0.45, 0.04, M.furniture, cxm, R + 0.74, czm, 28));
    scene.add(cyl(0.05, 0.72, M.steelDark, cxm, R + 0.37, czm, 10));
    for (const [dx, dz] of [
      [-0.8, 0.1],
      [0.8, -0.1],
    ]) {
      scene.add(box(0.45, 0.06, 0.45, M.furniture, cxm + dx, R + 0.45, czm + dz));
      scene.add(box(0.45, 0.45, 0.05, M.furniture, cxm + dx, R + 0.7, czm + dz - 0.22));
      scene.add(box(0.04, 0.45, 0.04, M.steelDark, cxm + dx, R + 0.22, czm + dz));
    }
  }
  for (let i = 0; i < 6; i++) scene.add(plant(-W / 2 + 0.6 + i * 1.1, R, D / 2 - 0.55, M, 1));
  for (let i = 0; i < 4; i++) scene.add(plant(-W / 2 + 0.55, R, D / 2 - 1.8 - i * 1.2, M, 0.9));

  /* ---------- lightning arrester ---------- */
  // mast just outside the north-east corner of the first table, above everything on the roof
  const tA = P.tables[0];
  const laX = tA ? X(tA.x + tA.w) + 0.45 : W / 2 - 0.5,
    laZ = tA ? Z(tA.y) + 0.35 : -D / 2 + 0.5;
  const topArray = R + clear + P.rise;
  const laH = Math.max(topArray - R + 1.6, 4.5);
  scene.add(box(0.3, 0.04, 0.3, M.steelDark, laX, R + 0.02, laZ));
  scene.add(cyl(0.035, laH, M.steel, laX, R + laH / 2, laZ, 12));
  const spike = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.4, 12), M.brass);
  spike.position.set(laX, R + laH + 0.2, laZ);
  spike.castShadow = true;
  scene.add(spike);
  anchors.la = new THREE.Vector3(laX, R + laH + 0.25, laZ);

  /* ---------- conduit down the east facade ---------- */
  const cz = D / 2 - 1.6;
  const lastT = P.tables[P.tables.length - 1];
  const runY = R + 0.08;
  if (lastT) {
    const startX = X(lastT.x + lastT.w) - 0.2;
    const startZ = Z(lastT.y + lastT.d) - 0.55;
    scene.add(beam(new THREE.Vector3(startX, runY, startZ), new THREE.Vector3(W / 2 - pt - 0.1, runY, startZ), 0.05, M.conduit));
    scene.add(beam(new THREE.Vector3(W / 2 - pt - 0.1, runY, startZ), new THREE.Vector3(W / 2 - pt - 0.1, runY, cz), 0.05, M.conduit));
    scene.add(beam(new THREE.Vector3(W / 2 - pt - 0.1, runY, cz), new THREE.Vector3(W / 2 - pt - 0.1, R + ph + 0.1, cz), 0.05, M.conduit));
    scene.add(beam(new THREE.Vector3(W / 2 - pt - 0.1, R + ph + 0.1, cz), new THREE.Vector3(W / 2 + 0.06, R + ph + 0.1, cz), 0.05, M.conduit));
  }
  scene.add(beam(new THREE.Vector3(W / 2 + 0.06, R + ph + 0.1, cz), new THREE.Vector3(W / 2 + 0.06, 2.1, cz), 0.055, M.conduit));
  anchors.conduit = new THREE.Vector3(W / 2 + 0.06, H * 0.55, cz);

  /* ---------- inverter, boxes, meter on the ground floor ---------- */
  const invY = 1.55;
  scene.add(box(0.2, 0.62, 0.5, M.inverter, W / 2 + 0.1, invY, cz));
  scene.add(box(0.02, 0.1, 0.22, M.screen, W / 2 + 0.205, invY + 0.12, cz));
  scene.add(box(0.14, 0.34, 0.28, M.box, W / 2 + 0.07, invY + 0.05, cz - 0.62));
  scene.add(box(0.14, 0.34, 0.28, M.box, W / 2 + 0.07, invY + 0.05, cz + 0.62));
  scene.add(box(0.12, 0.08, 1.7, M.conduit, W / 2 + 0.06, invY - 0.45, cz));
  anchors.inverter = new THREE.Vector3(W / 2 + 0.2, invY, cz);
  scene.add(box(0.14, 0.42, 0.3, M.box, W / 2 + 0.07, 1.5, D / 2 - 0.45));
  anchors.meter = new THREE.Vector3(W / 2 + 0.14, 1.5, D / 2 - 0.45);

  /* ---------- earthing pits ---------- */
  for (let i = 0; i < 3; i++) {
    const ex = W / 2 + 1.3,
      ez = cz - 1.4 + i * 1.4;
    scene.add(box(0.45, 0.1, 0.45, M.concrete, ex, 0.05, ez));
    scene.add(box(0.3, 0.02, 0.3, M.steelDark, ex, 0.11, ez));
    if (i === 1) anchors.earthing = new THREE.Vector3(ex, 0.12, ez);
  }

  /* ---------- lights ---------- */
  scene.add(new THREE.HemisphereLight("#eaf1f8", "#cbb795", 0.5));
  const sun = new THREE.DirectionalLight("#fff0d6", 3.8);
  const sunEl = 46 * rad,
    sunAz = 224 * rad; // afternoon sun from the south-west (azimuth from north, clockwise)
  const dist = 90;
  sun.position.set(Math.sin(sunAz) * Math.cos(sunEl) * dist, Math.sin(sunEl) * dist, -Math.cos(sunAz) * Math.cos(sunEl) * dist);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  const sc = Math.max(W, D) * 1.25 + 10;
  Object.assign(sun.shadow.camera, { left: -sc, right: sc, top: sc, bottom: -sc, near: 1, far: 240 });
  sun.shadow.bias = -0.0002;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 3;
  scene.add(sun);

  const arrayCenter = new THREE.Vector3(X(P.x0 + P.layoutW / 2), R + clear * 0.55, Z(P.y0 + P.layoutD / 2));
  const cams = {
    // hero: the terrace and the array, from the south-east
    roof: { fov: 21, az: 34, el: 37, target: arrayCenter.clone().add(new THREE.Vector3(0.4, 0.1, 0.6)), fitH: (P.layoutW * 0.83 + P.layoutD * 0.56) / 2 + 0.9, fitV: ((P.layoutD * 0.83 + P.layoutW * 0.56) * 0.6 + 3.4) / 2 + 0.8 },
    // slice: full height of the south-east corner, where the cables come down
    building: { fov: 30, az: 58, el: 10, target: new THREE.Vector3(W / 2 - 0.6, (H + clear) * 0.5 - 0.6, D / 2 - 2.0), fitH: 3.5, fitV: (H + clear + 4.2) / 2 },
  };

  return { scene, cams, anchors };
}

/** Render still images (editor preview, PDF). Returns { roof: { src, pins } }. */
export async function renderSystem(q, c, { views = [{ name: "roof", width: 2000, height: 2060 }, { name: "building", width: 840, height: 2060 }] } = {}) {
  const { scene, cams, anchors } = buildScene(q, c);
  /* ---------- renderer (shared by all views) ---------- */
  const canvas = document.createElement("canvas");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.98;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;

  const out = {};
  for (const v of views) {
    const cfg = cams[v.name];
    if (!cfg) continue;
    const camera = new THREE.PerspectiveCamera(cfg.fov, v.width / v.height, 0.5, 700);
    const tv = Math.tan((cfg.fov / 2) * rad);
    const th = tv * (v.width / v.height);
    const d = Math.max(cfg.fitV / tv, cfg.fitH / th);
    const az = cfg.az * rad,
      el = cfg.el * rad;
    camera.position.set(cfg.target.x + Math.sin(az) * Math.cos(el) * d, cfg.target.y + Math.sin(el) * d, cfg.target.z + Math.cos(az) * Math.cos(el) * d);
    camera.lookAt(cfg.target);
    camera.updateMatrixWorld();
    renderer.setSize(v.width, v.height, false);
    let src;
    try {
      const composer = new EffectComposer(renderer);
      composer.setSize(v.width, v.height);
      composer.addPass(new RenderPass(scene, camera));
      const ao = new GTAOPass(scene, camera, v.width, v.height);
      ao.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.6, thickness: 1.2, scale: 1.15, samples: 16 });
      ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
      ao.blendIntensity = 0.9;
      composer.addPass(ao);
      composer.addPass(new OutputPass());
      composer.render();
      src = canvas.toDataURL("image/jpeg", 0.9);
      ao.dispose?.();
      composer.dispose?.();
    } catch (err) {
      console.warn("post-processing failed, plain render", err);
      renderer.render(scene, camera);
      src = canvas.toDataURL("image/jpeg", 0.9);
    }
    const pins = {};
    for (const [k, p3] of Object.entries(anchors)) {
      const p = p3.clone().project(camera);
      const x = ((p.x + 1) / 2) * 100,
        y = ((1 - p.y) / 2) * 100;
      if (p.z < 1 && x > 4 && x < 96 && y > 4 && y < 96) pins[k] = { x: +x.toFixed(2), y: +y.toFixed(2) };
    }
    out[v.name] = { src, pins };
  }
  pmrem.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
  return out;
}

/** Which quote fields change the 3D model (for cache keys). */
export function sceneKey(q, c) {
  return JSON.stringify([c.tables, q.site.floors, q.site.tilt, q.site.clearHeightFt, q.site.roofWidth, q.site.roofDepth, q.system.layout, q.system.module.lengthMm, q.system.module.widthMm, q.site.inverterLocation]);
}

/**
 * Live 3D view in a canvas (customer page): drag to rotate, pinch or scroll to zoom,
 * slow auto-rotate until touched. onPins receives callout positions (percent of the
 * canvas) every frame so HTML pins can follow the model. Returns dispose().
 * @param {HTMLCanvasElement} canvas
 * @param {any} q
 * @param {any} c
 * @param {{ onPins?: (pins: Record<string, {x:number,y:number,visible:boolean}>) => void, autoRotate?: boolean }} [opts]
 */
export async function mountViewer(canvas, q, c, { onPins, autoRotate = true } = {}) {
  const { OrbitControls } = await import("three/addons/controls/OrbitControls.js");
  const { scene, cams, anchors } = buildScene(q, c);

  // Phones: lighter shadow map.
  scene.traverse((o) => {
    if (o.isDirectionalLight && o.shadow) o.shadow.mapSize.set(2048, 2048);
  });

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.98;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;

  const cfg = cams.roof;
  const size = () => ({ w: Math.max(1, canvas.clientWidth), h: Math.max(1, canvas.clientHeight) });
  let { w, h } = size();
  renderer.setSize(w, h, false);
  const camera = new THREE.PerspectiveCamera(Math.min(55, cfg.fov * 1.9), w / h, 0.3, 800);
  const tv = Math.tan((camera.fov / 2) * rad);
  const th = tv * camera.aspect;
  const d = Math.max(cfg.fitV / tv, cfg.fitH / th) * 1.08;
  const az = cfg.az * rad;
  const el = cfg.el * rad;
  camera.position.set(cfg.target.x + Math.sin(az) * Math.cos(el) * d, cfg.target.y + Math.sin(el) * d, cfg.target.z + Math.cos(az) * Math.cos(el) * d);
  camera.lookAt(cfg.target);

  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(cfg.target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = d * 0.3;
  controls.maxDistance = d * 1.8;
  controls.maxPolarAngle = 84 * rad;
  controls.autoRotate = autoRotate;
  controls.autoRotateSpeed = 0.7;
  const stopAuto = () => {
    controls.autoRotate = false;
  };
  controls.addEventListener("start", stopAuto);

  const ro = new ResizeObserver(() => {
    ({ w, h } = size());
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  });
  ro.observe(canvas);

  const v = new THREE.Vector3();
  let raf = 0;
  let running = true;
  const tick = () => {
    if (!running) return;
    controls.update();
    renderer.render(scene, camera);
    if (onPins) {
      const pins = {};
      for (const [k, p3] of Object.entries(anchors)) {
        v.copy(p3).project(camera);
        const x = ((v.x + 1) / 2) * 100;
        const y = ((1 - v.y) / 2) * 100;
        pins[k] = { x, y, visible: v.z < 1 && x > 2 && x < 98 && y > 2 && y < 98 };
      }
      onPins(pins);
    }
    raf = requestAnimationFrame(tick);
  };
  tick();

  const onVisibility = () => {
    if (document.hidden) {
      running = false;
      cancelAnimationFrame(raf);
    } else if (!running) {
      running = true;
      tick();
    }
  };
  document.addEventListener("visibilitychange", onVisibility);

  return {
    resetView() {
      camera.position.set(cfg.target.x + Math.sin(az) * Math.cos(el) * d, cfg.target.y + Math.sin(el) * d, cfg.target.z + Math.cos(az) * Math.cos(el) * d);
      controls.target.copy(cfg.target);
      controls.autoRotate = true;
    },
    dispose() {
      running = false;
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVisibility);
      ro.disconnect();
      controls.removeEventListener("start", stopAuto);
      controls.dispose();
      pmrem.dispose();
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        const m = o.material;
        if (m) (Array.isArray(m) ? m : [m]).forEach((mm) => {
          for (const key of Object.keys(mm)) if (mm[key] && mm[key].isTexture) mm[key].dispose();
          mm.dispose();
        });
      });
      renderer.dispose();
    },
  };
}
