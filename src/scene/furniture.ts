/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { MaterialLibrary } from './materials';
import { TextureSet } from './textures';

export interface Collider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function addColliderBox(
  colliders: Collider[],
  cx: number,
  cz: number,
  w: number,
  d: number,
  rotY = 0
) {
  // Compute world-aligned AABB for rotated rectangle
  const cos = Math.abs(Math.cos(rotY));
  const sin = Math.abs(Math.sin(rotY));
  const hw = (w * cos + d * sin) * 0.5;
  const hd = (w * sin + d * cos) * 0.5;
  colliders.push({
    minX: cx - hw,
    maxX: cx + hw,
    minZ: cz - hd,
    maxZ: cz + hd,
  });
}

function mkBox(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  cast = true
) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}

function mkCyl(
  rTop: number,
  rBot: number,
  h: number,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  segs = 16
) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, segs), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** Multi-part modern sofa (2-seater or 3-seater) facing +Z */
export function createSofa(
  mats: MaterialLibrary,
  w = 1.85,
  d = 0.88,
  fabricMat?: THREE.Material,
  accentMat?: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const fab = fabricMat ?? mats.fabricCream;
  const acc = accentMat ?? mats.pillowAccent1;

  // Tapered dark walnut legs with brushed brass ferrules
  const legPositions = [
    [-w / 2 + 0.12, -d / 2 + 0.12],
    [w / 2 - 0.12, -d / 2 + 0.12],
    [-w / 2 + 0.12, d / 2 - 0.12],
    [w / 2 - 0.12, d / 2 - 0.12],
  ];
  for (const [lx, lz] of legPositions) {
    g.add(mkCyl(0.024, 0.018, 0.11, mats.walnut, lx, 0.075, lz, 10));
    g.add(mkCyl(0.019, 0.016, 0.032, mats.brass, lx, 0.016, lz, 10));
  }

  // Base walnut plinth, subtle brass accent trim & upholstered seat deck
  g.add(mkBox(w, 0.055, d - 0.04, mats.walnut, 0, 0.145, 0));
  g.add(mkBox(w + 0.008, 0.014, d - 0.03, mats.brass, 0, 0.178, 0, false));
  g.add(mkBox(w, 0.15, d, fab, 0, 0.258, 0));

  // Sculpted wide armrests with walnut outer cheek trim
  const armW = 0.16;
  g.add(mkBox(armW, 0.42, d, fab, -w / 2 + armW / 2, 0.46, 0));
  g.add(mkBox(armW, 0.42, d, fab, w / 2 - armW / 2, 0.46, 0));
  g.add(mkBox(0.02, 0.3, d - 0.1, mats.walnut, -w / 2 - 0.008, 0.4, 0, false));
  g.add(mkBox(0.02, 0.3, d - 0.1, mats.walnut, w / 2 + 0.008, 0.4, 0, false));

  // Draped knit throw blanket over left armrest
  g.add(mkBox(armW + 0.03, 0.028, 0.42, acc, -w / 2 + armW / 2, 0.682, 0.12, false));
  g.add(mkBox(0.028, 0.26, 0.42, acc, -w / 2 - 0.016, 0.56, 0.12, false));
  g.add(mkBox(0.028, 0.16, 0.42, acc, -w / 2 + armW + 0.014, 0.6, 0.12, false));

  // Backrest frame + angled seat/back cushions with center seam tufts
  g.add(mkBox(w - armW * 2, 0.56, 0.16, fab, 0, 0.58, -d / 2 + 0.08));

  const seats = w > 2.1 ? 3 : 2;
  const innerW = w - armW * 2;
  const cw = innerW / seats;
  for (let i = 0; i < seats; i++) {
    const cx = -innerW / 2 + cw * (i + 0.5);
    g.add(mkBox(cw - 0.035, 0.14, d - 0.18, fab, cx, 0.405, 0.07));
    const backCush = mkBox(cw - 0.045, 0.42, 0.14, fab, cx, 0.65, -d / 2 + 0.205);
    backCush.rotation.x = -0.14;
    g.add(backCush);
    // Subtle dark recessed tuft button on back cushion
    const tuft = mkCyl(0.016, 0.016, 0.02, mats.walnut, cx, 0.66, -d / 2 + 0.278, 8);
    tuft.rotation.x = Math.PI / 2 - 0.14;
    g.add(tuft);
  }

  // Layered throw pillows
  const p1 = mkBox(0.32, 0.32, 0.09, acc, -w / 2 + armW + 0.18, 0.61, -d / 2 + 0.31);
  p1.rotation.set(-0.2, 0.35, 0.1);
  g.add(p1);
  const p2 = mkBox(0.3, 0.3, 0.09, mats.pillowAccent2, w / 2 - armW - 0.18, 0.6, -d / 2 + 0.32);
  p2.rotation.set(-0.22, -0.35, -0.1);
  g.add(p2);
  const p3 = mkBox(0.24, 0.22, 0.08, mats.bedSheet, w / 2 - armW - 0.36, 0.56, -d / 2 + 0.37);
  p3.rotation.set(-0.24, -0.18, 0.06);
  g.add(p3);

  return g;
}

/** Multi-part modern accent armchair facing +Z */
export function createArmchair(
  mats: MaterialLibrary,
  fabricMat?: THREE.Material,
  accentMat?: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const fab = fabricMat ?? mats.fabricTaupe;
  const w = 0.78;
  const d = 0.78;

  for (const [lx, lz] of [
    [-0.3, -0.28],
    [0.3, -0.28],
    [-0.3, 0.28],
    [0.3, 0.28],
  ]) {
    g.add(mkCyl(0.022, 0.016, 0.2, mats.walnut, lx, 0.125, lz, 8));
    g.add(mkCyl(0.016, 0.014, 0.03, mats.brass, lx, 0.015, lz, 8));
  }
  // Curved-feel walnut outer cradle & upholstered seat
  g.add(mkBox(w + 0.02, 0.05, d + 0.02, mats.walnut, 0, 0.22, 0));
  g.add(mkBox(w, 0.13, d, fab, 0, 0.295, 0));
  g.add(mkBox(w - 0.2, 0.11, d - 0.16, fab, 0, 0.41, 0.06));
  g.add(mkBox(0.11, 0.36, d - 0.06, fab, -w / 2 + 0.055, 0.49, 0));
  g.add(mkBox(0.11, 0.36, d - 0.06, fab, w / 2 - 0.055, 0.49, 0));
  // Slim walnut armrest caps
  g.add(mkBox(0.075, 0.024, d - 0.18, mats.walnut, -w / 2 + 0.055, 0.68, 0.02, false));
  g.add(mkBox(0.075, 0.024, d - 0.18, mats.walnut, w / 2 - 0.055, 0.68, 0.02, false));
  const back = mkBox(w - 0.06, 0.48, 0.13, fab, 0, 0.56, -d / 2 + 0.09);
  back.rotation.x = -0.15;
  g.add(back);
  if (accentMat) {
    const pil = mkBox(0.28, 0.22, 0.08, accentMat, 0, 0.54, -0.15);
    pil.rotation.x = -0.25;
    g.add(pil);
  }
  return g;
}

/** Round upholstered accent pouf / ottoman (Unit 4 terrace edge) */
export function createPouf(mats: MaterialLibrary, fabricMat?: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  g.add(mkCyl(0.26, 0.26, 0.06, mats.brass, 0, 0.03, 0, 20));
  g.add(mkCyl(0.28, 0.27, 0.34, fabricMat ?? mats.fabricTaupe, 0, 0.22, 0, 20));
  const top = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.45),
    fabricMat ?? mats.fabricTaupe
  );
  top.scale.y = 0.26;
  top.position.y = 0.37;
  top.castShadow = true;
  g.add(top);
  return g;
}

/** Marble-top coffee table with slim bronze metal legs and ceramic vase */
export function createCoffeeTable(
  mats: MaterialLibrary,
  w = 1.2,
  d = 0.65,
  round = false
): THREE.Group {
  const g = new THREE.Group();
  if (round) {
    const r = Math.min(w, d) * 0.5;
    g.add(mkCyl(r, r, 0.042, mats.counterLight, 0, 0.385, 0, 28));
    g.add(mkCyl(r + 0.008, r + 0.008, 0.022, mats.brass, 0, 0.36, 0, 28));
    g.add(mkCyl(r * 0.52, r * 0.62, 0.34, mats.walnut, 0, 0.175, 0, 20));
    g.add(mkCyl(r * 0.64, r * 0.66, 0.026, mats.brass, 0, 0.013, 0, 20));
  } else {
    g.add(mkBox(w, 0.044, d, mats.counterLight, 0, 0.39, 0));
    g.add(mkBox(w - 0.04, 0.024, d - 0.04, mats.brass, 0, 0.356, 0, false));
    for (const [lx, lz] of [
      [-w / 2 + 0.08, -d / 2 + 0.08],
      [w / 2 - 0.08, -d / 2 + 0.08],
      [-w / 2 + 0.08, d / 2 - 0.08],
      [w / 2 - 0.08, d / 2 - 0.08],
    ]) {
      g.add(mkCyl(0.018, 0.015, 0.32, mats.darkMetal, lx, 0.2, lz, 10));
      g.add(mkCyl(0.017, 0.014, 0.045, mats.brass, lx, 0.0225, lz, 10));
    }
    // Lower walnut shelf
    g.add(mkBox(w - 0.2, 0.028, d - 0.2, mats.walnut, 0, 0.145, 0));
  }
  // Walnut styling tray, stacked art books, ceramic vase & glowing candle
  g.add(mkBox(0.32, 0.018, 0.24, mats.walnut, -0.1, 0.422, 0.02, false));
  g.add(mkBox(0.24, 0.028, 0.17, mats.bedSheet, -0.12, 0.446, 0.02, false));
  g.add(mkBox(0.2, 0.026, 0.14, mats.pillowAccent2, -0.11, 0.474, 0.02, false));
  g.add(mkCyl(0.036, 0.032, 0.068, mats.ceramicPot, 0.01, 0.466, -0.04, 12));
  g.add(mkCyl(0.046, 0.072, 0.18, mats.ceramicPot, 0.19, 0.5, -0.03, 14));
  g.add(mkCyl(0.012, 0.018, 0.09, mats.leafBright, 0.19, 0.62, -0.03, 8));
  return g;
}

/** Side end table with warm table lamp */
export function createSideTable(mats: MaterialLibrary, withLamp = true): THREE.Group {
  const g = new THREE.Group();
  g.add(mkCyl(0.26, 0.26, 0.036, mats.counterLight, 0, 0.525, 0, 20));
  g.add(mkCyl(0.268, 0.268, 0.02, mats.brass, 0, 0.502, 0, 20));
  g.add(mkCyl(0.022, 0.028, 0.48, mats.darkMetal, 0, 0.255, 0, 12));
  g.add(mkCyl(0.18, 0.19, 0.024, mats.brass, 0, 0.012, 0, 20));
  if (withLamp) {
    g.add(mkCyl(0.055, 0.085, 0.21, mats.ceramicPot, 0, 0.645, 0, 14));
    g.add(mkCyl(0.012, 0.012, 0.13, mats.brass, 0, 0.785, 0, 10));
    const shade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.165, 0.21, 16),
      mats.emissiveWarm
    );
    shade.position.y = 0.865;
    g.add(shade);
    g.add(mkCyl(0.014, 0.014, 0.022, mats.brass, 0, 0.985, 0, 10));
  }
  return g;
}

/** Modern Dining Chair facing +Z */
function createDiningChair(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  for (const [lx, lz] of [
    [-0.18, -0.17],
    [0.18, -0.17],
    [-0.18, 0.17],
    [0.18, 0.17],
  ]) {
    g.add(mkCyl(0.018, 0.013, 0.4, mats.walnut, lx, 0.24, lz, 8));
    g.add(mkCyl(0.013, 0.011, 0.045, mats.brass, lx, 0.0225, lz, 8));
  }
  g.add(mkBox(0.44, 0.055, 0.42, mats.fabricTaupe, 0, 0.46, 0));
  g.add(mkBox(0.42, 0.022, 0.4, mats.walnut, 0, 0.425, 0, false));
  const back = mkBox(0.42, 0.34, 0.055, mats.fabricTaupe, 0, 0.68, -0.19);
  back.rotation.x = -0.1;
  g.add(back);
  g.add(mkBox(0.43, 0.022, 0.032, mats.walnut, 0, 0.855, -0.205, false));
  return g;
}

/** Dining Table set (4-person or 8-person) oriented along Z */
export function createDiningSet(
  mats: MaterialLibrary,
  seats: 4 | 8,
  w = seats === 8 ? 1.05 : 0.9,
  d = seats === 8 ? 2.25 : 1.3
): THREE.Group {
  const g = new THREE.Group();
  // Oval/rounded rectangular table top
  g.add(mkBox(w, 0.05, d - 0.12, mats.walnut, 0, 0.745, 0));
  g.add(mkBox(w - 0.12, 0.05, d, mats.walnut, 0, 0.745, 0));
  // Pedestal legs
  if (seats === 8) {
    g.add(mkBox(0.18, 0.72, 0.18, mats.darkMetal, 0, 0.36, -d * 0.28));
    g.add(mkBox(0.18, 0.72, 0.18, mats.darkMetal, 0, 0.36, d * 0.28));
    g.add(mkBox(0.08, 0.08, d * 0.56, mats.darkMetal, 0, 0.14, 0));
  } else {
    for (const [lx, lz] of [
      [-w / 2 + 0.14, -d / 2 + 0.14],
      [w / 2 - 0.14, -d / 2 + 0.14],
      [-w / 2 + 0.14, d / 2 - 0.14],
      [w / 2 - 0.14, d / 2 - 0.14],
    ]) {
      g.add(mkBox(0.045, 0.72, 0.045, mats.darkMetal, lx, 0.36, lz));
    }
  }
  // Centerpiece linen runner, ceramic bowl & decorative fruit/orbs
  g.add(mkBox(0.28, 0.008, d - 0.32, mats.bedSheet, 0, 0.774, 0, false));
  g.add(mkCyl(0.16, 0.09, 0.075, mats.ceramicPot, 0, 0.815, 0, 16));
  g.add(mkCyl(0.045, 0.04, 0.045, mats.pillowAccent1, -0.05, 0.86, 0.02, 10));
  g.add(mkCyl(0.04, 0.036, 0.04, mats.pillowAccent3, 0.05, 0.858, -0.03, 10));
  // Place settings (ceramic dinner plates)
  const plateZs = seats === 8 ? [-0.68, 0, 0.68] : [-0.3, 0.3];
  for (const pz of plateZs) {
    g.add(mkCyl(0.115, 0.095, 0.016, mats.porcelain, -w / 2 + 0.19, 0.779, pz, 14));
    g.add(mkCyl(0.115, 0.095, 0.016, mats.porcelain, w / 2 - 0.19, 0.779, pz, 14));
  }

  // Chairs
  if (seats === 8) {
    const zOffsets = [-0.68, 0, 0.68];
    for (const zo of zOffsets) {
      const cL = createDiningChair(mats);
      cL.position.set(-w / 2 - 0.24, 0, zo);
      cL.rotation.y = Math.PI / 2;
      g.add(cL);

      const cR = createDiningChair(mats);
      cR.position.set(w / 2 + 0.24, 0, zo);
      cR.rotation.y = -Math.PI / 2;
      g.add(cR);
    }
    const cN = createDiningChair(mats);
    cN.position.set(0, 0, -d / 2 - 0.24);
    cN.rotation.y = 0;
    g.add(cN);

    const cS = createDiningChair(mats);
    cS.position.set(0, 0, d / 2 + 0.24);
    cS.rotation.y = Math.PI;
    g.add(cS);
  } else {
    const zOffsets = [-0.3, 0.3];
    for (const zo of zOffsets) {
      const cL = createDiningChair(mats);
      cL.position.set(-w / 2 - 0.24, 0, zo);
      cL.rotation.y = Math.PI / 2;
      g.add(cL);

      const cR = createDiningChair(mats);
      cR.position.set(w / 2 + 0.24, 0, zo);
      cR.rotation.y = -Math.PI / 2;
      g.add(cR);
    }
  }

  return g;
}

/** Floating low walnut TV console + slatted feature wall backing + soundbar + TV facing +Z */
export function createTVUnit(mats: MaterialLibrary, w = 1.9): THREE.Group {
  const g = new THREE.Group();
  // Low walnut credenza with recessed dark plinth & brass handles
  g.add(mkBox(w - 0.08, 0.08, 0.36, mats.darkMetal, 0, 0.04, 0.19, false));
  g.add(mkBox(w, 0.44, 0.42, mats.walnut, 0, 0.31, 0.21));
  g.add(mkBox(w + 0.02, 0.03, 0.44, mats.counterLight, 0, 0.545, 0.22));
  g.add(mkBox(0.008, 0.38, 0.01, mats.darkMetal, 0, 0.31, 0.424, false));
  g.add(mkBox(0.32, 0.016, 0.02, mats.brass, -w * 0.28, 0.42, 0.432, false));
  g.add(mkBox(0.32, 0.016, 0.02, mats.brass, w * 0.28, 0.42, 0.432, false));
  // Subtle console styling (ceramic vase + stacked books)
  g.add(mkBox(0.24, 0.03, 0.16, mats.bedSheet, -w * 0.32, 0.576, 0.23, false));
  g.add(mkCyl(0.042, 0.06, 0.16, mats.ceramicPot, w * 0.36, 0.64, 0.22, 12));
  // Slim matte-black soundbar under screen
  const tvW = Math.min(1.45, w - 0.25);
  const tvH = tvW * 0.56;
  g.add(mkBox(tvW * 0.66, 0.062, 0.075, mats.darkMetal, 0, 0.68, 0.06, false));
  // Accent slatted walnut backing strip behind TV (offset 20mm from wall to avoid z-fight)
  const slatCount = Math.max(8, Math.round(w / 0.14));
  const sw = w / slatCount;
  for (let i = 0; i < slatCount; i++) {
    const sx = -w / 2 + sw * (i + 0.5);
    g.add(mkBox(sw * 0.52, 1.55, 0.022, mats.walnut, sx, 1.32, 0.024, false));
  }
  // Wall-mounted flat-screen TV
  g.add(mkBox(tvW + 0.04, tvH + 0.04, 0.04, mats.darkMetal, 0, 1.32, 0.075));
  g.add(mkBox(tvW, tvH, 0.016, mats.tvScreen, 0, 1.32, 0.105, false));
  return g;
}

/** Complete kitchen base cabinet run with sink or cooktop, upper cabinets, LED under-glow */
export function createKitchenRun(
  mats: MaterialLibrary,
  length: number,
  options: {
    hasSink?: boolean;
    hasStove?: boolean;
    hasUpper?: boolean;
    hasHood?: boolean;
  } = {}
): THREE.Group {
  const g = new THREE.Group();
  const depth = 0.62;
  const counterH = 0.88;

  // Recessed kick toe
  g.add(mkBox(length, 0.1, depth - 0.08, mats.darkMetal, 0, 0.05, depth / 2 - 0.04));
  // Base cabinet body
  g.add(mkBox(length, counterH - 0.14, depth, mats.cabinetTaupe, 0, 0.1 + (counterH - 0.14) / 2, depth / 2));
  // Dark quartz countertop
  g.add(mkBox(length + 0.02, 0.04, depth + 0.03, mats.counterDark, 0, counterH - 0.02, depth / 2 + 0.01));
  // Backsplash
  g.add(mkBox(length, 0.6, 0.025, mats.counterLight, 0, counterH + 0.3, 0.0125));

  // Door divisions & pulls
  const doors = Math.max(2, Math.round(length / 0.55));
  const dw = length / doors;
  for (let i = 0; i < doors; i++) {
    const dx = -length / 2 + dw * (i + 0.5);
    g.add(mkBox(dw - 0.025, counterH - 0.2, 0.02, mats.cabinetWhite, dx, 0.1 + (counterH - 0.14) / 2, depth + 0.008));
    g.add(mkBox(0.14, 0.018, 0.022, mats.darkMetal, dx, counterH - 0.18, depth + 0.026));
  }

  if (options.hasSink) {
    // Undermount stainless basin & gooseneck faucet
    g.add(mkBox(0.66, 0.03, 0.44, mats.brushedSteel, 0, counterH - 0.005, depth * 0.5));
    g.add(mkBox(0.58, 0.032, 0.36, mats.darkMetal, 0, counterH - 0.002, depth * 0.5));
    g.add(mkCyl(0.016, 0.022, 0.28, mats.chrome, 0, counterH + 0.14, 0.14, 10));
    g.add(mkBox(0.024, 0.024, 0.18, mats.chrome, 0, counterH + 0.27, 0.22));
    g.add(mkCyl(0.014, 0.014, 0.05, mats.chrome, 0, counterH + 0.25, 0.3, 10));
  }

  if (options.hasStove) {
    // Glass induction / gas cooktop
    g.add(mkBox(0.64, 0.02, 0.5, mats.tvScreen, 0, counterH + 0.008, depth * 0.52));
    for (const [bx, bz] of [
      [-0.16, -0.11],
      [0.16, -0.11],
      [-0.16, 0.11],
      [0.16, 0.11],
    ]) {
      g.add(mkCyl(0.075, 0.075, 0.015, mats.darkMetal, bx, counterH + 0.022, depth * 0.52 + bz, 16));
    }
    // Built-in oven below
    g.add(mkBox(0.6, 0.56, 0.04, mats.tvScreen, 0, 0.48, depth + 0.018));
    g.add(mkBox(0.46, 0.025, 0.03, mats.chrome, 0, 0.72, depth + 0.04));
  }

  if (options.hasUpper) {
    const upperD = 0.36;
    const upperY = 1.98;
    const upperH = 0.92;
    // Upper cabinet doors & crown trim molding
    g.add(mkBox(length, upperH, upperD, mats.cabinetWhite, 0, upperY, upperD / 2));
    g.add(mkBox(length + 0.02, 0.045, upperD + 0.03, mats.cabinetTaupe, 0, upperY + upperH / 2 + 0.022, upperD / 2 + 0.01, false));
    // Under-cabinet warm LED strip
    g.add(mkBox(length - 0.1, 0.02, 0.04, mats.emissiveWarm, 0, upperY - upperH / 2 - 0.012, upperD - 0.06, false));
    if (options.hasHood) {
      g.add(mkBox(0.72, 0.12, 0.48, mats.brushedSteel, 0, 1.62, 0.24));
    }
  }

  // Subtle countertop kitchen decor (cutting board & ceramic canisters when space permits)
  if (!options.hasSink && !options.hasStove && length >= 1.0) {
    g.add(mkBox(0.34, 0.024, 0.24, mats.lightOak, -length * 0.25, counterH + 0.014, depth * 0.52, false));
    g.add(mkCyl(0.055, 0.055, 0.13, mats.ceramicPot, length * 0.26, counterH + 0.065, 0.2, 12));
    g.add(mkCyl(0.048, 0.048, 0.1, mats.cabinetTaupe, length * 0.36, counterH + 0.05, 0.23, 12));
  }

  return g;
}

/** Side-by-side brushed stainless steel refrigerator facing +Z */
export function createFridge(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  g.add(mkBox(0.84, 1.86, 0.72, mats.brushedSteel, 0, 0.93, 0.36));
  // Split doors seam & tall handles
  g.add(mkBox(0.012, 1.8, 0.02, mats.darkMetal, 0, 0.93, 0.725));
  g.add(mkBox(0.028, 0.65, 0.04, mats.chrome, -0.055, 1.15, 0.75));
  g.add(mkBox(0.028, 0.65, 0.04, mats.chrome, 0.055, 1.15, 0.75));
  // Water dispenser recess
  g.add(mkBox(0.22, 0.3, 0.02, mats.tvScreen, -0.2, 1.15, 0.726));
  return g;
}

/** Compact single-width bottom-freezer brushed stainless refrigerator facing +Z */
export function createCompactFridge(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const w = 0.64;
  const h = 1.7;
  const d = 0.62;
  // Recessed dark plinth base
  g.add(mkBox(w - 0.04, 0.06, d - 0.06, mats.darkMetal, 0, 0.03, d / 2 - 0.02, false));
  // Main brushed steel body (bottom freezer + upper fridge)
  g.add(mkBox(w, h - 0.06, d, mats.brushedSteel, 0, 0.06 + (h - 0.06) / 2, d / 2));
  // Lower freezer drawer horizontal seam & sleek recessed bar handles
  g.add(mkBox(w - 0.01, 0.014, 0.016, mats.darkMetal, 0, 0.62, d + 0.004, false));
  g.add(mkBox(0.024, 0.34, 0.032, mats.chrome, w / 2 - 0.08, 1.05, d + 0.024, false));
  g.add(mkBox(0.28, 0.024, 0.032, mats.chrome, 0, 0.56, d + 0.024, false));
  return g;
}

/** Detailed Bed (single or double/king) with headboard pointing -Z, foot toward +Z */
export function createBed(
  mats: MaterialLibrary,
  isDouble = true,
  duvetMat?: THREE.Material,
  withNightstands = true
): THREE.Group {
  const g = new THREE.Group();
  const w = isDouble ? 1.72 : 1.05;
  const l = 2.08;
  const duvet = duvetMat ?? mats.bedDuvetLight;

  // Platform wood frame with brass corner trim accent
  g.add(mkBox(w + 0.12, 0.24, l + 0.1, mats.walnut, 0, 0.14, 0));
  g.add(mkBox(w + 0.13, 0.018, l + 0.11, mats.brass, 0, 0.05, 0, false));
  // Tall upholstered fluted headboard with walnut border frame
  g.add(mkBox(w + 0.34, 1.18, 0.09, mats.walnut, 0, 0.59, -l / 2 + 0.005));
  const panels = isDouble ? 6 : 4;
  const panelW = (w + 0.18) / panels;
  for (let i = 0; i < panels; i++) {
    const px = -(w + 0.18) / 2 + panelW * (i + 0.5);
    g.add(mkBox(panelW - 0.024, 1.06, 0.065, mats.fabricTaupe, px, 0.6, -l / 2 + 0.062, false));
  }
  // Mattress
  g.add(mkBox(w, 0.24, l - 0.06, mats.bedSheet, 0, 0.38, 0.03));
  // Folded duvet covering bottom 70%
  g.add(mkBox(w + 0.06, 0.22, l * 0.68, duvet, 0, 0.43, l * 0.16));
  // Accent bed runner strip + folded corner blanket
  g.add(mkBox(w + 0.09, 0.058, 0.36, mats.pillowAccent1, 0, 0.538, l * 0.34, false));

  // Layered Plush Pillows
  if (isDouble) {
    for (const px of [-0.4, 0.4]) {
      const p = mkBox(0.62, 0.17, 0.4, mats.bedSheet, px, 0.59, -l / 2 + 0.32);
      p.rotation.x = 0.26;
      g.add(p);
      const accP = mkBox(0.42, 0.14, 0.28, mats.pillowAccent2, px, 0.57, -l / 2 + 0.54);
      accP.rotation.x = 0.3;
      g.add(accP);
    }
  } else {
    const p = mkBox(0.66, 0.17, 0.4, mats.bedSheet, 0, 0.59, -l / 2 + 0.32);
    p.rotation.x = 0.26;
    g.add(p);
    const accP = mkBox(0.44, 0.14, 0.26, mats.pillowAccent1, 0, 0.57, -l / 2 + 0.54);
    accP.rotation.x = 0.3;
    g.add(accP);
  }

  // Nightstands + bedside lamps
  if (withNightstands) {
    const nsSides = isDouble ? [-w / 2 - 0.34, w / 2 + 0.34] : [w / 2 + 0.34];
    for (const sx of nsSides) {
      g.add(mkBox(0.46, 0.48, 0.42, mats.walnut, sx, 0.24, -l / 2 + 0.22));
      g.add(mkBox(0.22, 0.015, 0.02, mats.brass, sx, 0.36, -l / 2 + 0.44));
      g.add(mkCyl(0.055, 0.075, 0.16, mats.ceramicPot, sx, 0.56, -l / 2 + 0.22, 12));
      g.add(mkCyl(0.09, 0.12, 0.16, mats.emissiveWarm, sx, 0.72, -l / 2 + 0.22, 14));
    }
  }

  return g;
}

/** 0.60m deep floor-to-ceiling built-in wardrobe closet facing +Z */
export function createWardrobe(
  mats: MaterialLibrary,
  w: number,
  h = 2.65,
  d = 0.6
): THREE.Group {
  const g = new THREE.Group();
  // Recessed dark kick plinth + cabinet body + crown molding
  g.add(mkBox(w - 0.04, 0.08, d - 0.06, mats.darkMetal, 0, 0.04, d / 2 - 0.02, false));
  g.add(mkBox(w, h - 0.14, d, mats.cabinetWhite, 0, 0.08 + (h - 0.14) / 2, d / 2));
  g.add(mkBox(w + 0.025, 0.06, d + 0.04, mats.walnut, 0, h - 0.03, d / 2 + 0.014, false));

  // Proud shaker panel doors & tall slim brushed brass pulls (offset cleanly past body)
  const panels = Math.max(2, Math.round(w / 0.65));
  const pw = w / panels;
  for (let i = 0; i < panels; i++) {
    const px = -w / 2 + pw * (i + 0.5);
    const doorH = h - 0.18;
    const doorY = 0.09 + doorH / 2;
    g.add(mkBox(pw - 0.026, doorH, 0.022, mats.cabinetTaupe, px, doorY, d + 0.013));
    g.add(mkBox(pw - 0.14, doorH - 0.18, 0.012, mats.cabinetWhite, px, doorY, d + 0.026, false));
    g.add(mkBox(0.016, 0.54, 0.022, mats.brass, px + pw * 0.34, 1.18, d + 0.04, false));
  }
  return g;
}

/** Modern study desk with chair facing +Z (chair sits in front on +Z) */
export function createDeskAndChair(mats: MaterialLibrary, w = 1.15, d = 0.58): THREE.Group {
  const g = new THREE.Group();
  // Desktop & steel frame
  g.add(mkBox(w, 0.04, d, mats.lightOak, 0, 0.74, d / 2));
  for (const [lx, lz] of [
    [-w / 2 + 0.06, 0.06],
    [w / 2 - 0.06, 0.06],
    [-w / 2 + 0.06, d - 0.06],
    [w / 2 - 0.06, d - 0.06],
  ]) {
    g.add(mkBox(0.035, 0.72, 0.035, mats.darkMetal, lx, 0.36, lz));
  }
  // Open laptop / desk lamp prop
  g.add(mkBox(0.32, 0.015, 0.22, mats.brushedSteel, -0.1, 0.768, d * 0.52));
  const screen = mkBox(0.32, 0.2, 0.012, mats.tvScreen, -0.1, 0.87, d * 0.4);
  screen.rotation.x = -0.18;
  g.add(screen);
  g.add(mkCyl(0.07, 0.07, 0.02, mats.darkMetal, w / 2 - 0.22, 0.77, 0.2, 14));
  g.add(mkBox(0.02, 0.32, 0.02, mats.brass, w / 2 - 0.22, 0.92, 0.2));
  // Chair tucked in front
  const chair = createDiningChair(mats);
  chair.position.set(0, 0, d + 0.3);
  chair.rotation.y = Math.PI;
  g.add(chair);
  return g;
}

/**
 * AUTHENTIC IRANIAN SQUAT TOILET (توالت ایرانی)
 * Flush-floor recessed ceramic basin with ribbed foot treads, central drain,
 * flush pipe/valve on back wall (-Z), and handheld shattaf/bidet hose.
 */
export function createIranianToilet(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  // Slightly raised waterproof marble border frame flush with floor
  g.add(mkBox(0.68, 0.03, 0.84, mats.counterLight, 0, 0.015, 0));
  // White porcelain slab deck
  g.add(mkBox(0.56, 0.036, 0.72, mats.porcelain, 0, 0.022, 0));
  // Dark recessed inner basin cavity
  g.add(mkBox(0.24, 0.018, 0.44, mats.darkMetal, 0, 0.035, 0.02));
  // Deep circular drain opening toward front (+Z)
  g.add(mkCyl(0.085, 0.085, 0.01, mats.counterDark, 0, 0.042, 0.16, 16));
  // Raised non-slip ribbed foot treads on left & right sides
  for (const fx of [-0.19, 0.19]) {
    g.add(mkBox(0.13, 0.024, 0.32, mats.porcelain, fx, 0.042, 0.02));
    for (let r = -0.11; r <= 0.11; r += 0.055) {
      g.add(mkBox(0.1, 0.008, 0.016, mats.counterDark, fx, 0.055, r + 0.02));
    }
  }
  // Curved front splash rim
  g.add(mkBox(0.26, 0.045, 0.06, mats.porcelain, 0, 0.046, -0.24));

  // Wall-mounted flush valve & chrome downpipe (at back wall -Z)
  g.add(mkCyl(0.018, 0.018, 1.05, mats.chrome, 0, 0.54, -0.37, 12));
  g.add(mkBox(0.09, 0.09, 0.08, mats.chrome, 0, 1.05, -0.35));
  // Wall-mounted bidet sprayer / شیلنگ توالت on side
  g.add(mkBox(0.06, 0.06, 0.05, mats.chrome, 0.25, 0.58, -0.37));
  g.add(mkCyl(0.012, 0.012, 0.46, mats.chrome, 0.25, 0.35, -0.35, 8));
  return g;
}

/**
 * AUTHENTIC MODERN WESTERN TOILET (توالت فرنگی)
 * Back wall is at -Z, front of bowl faces +Z.
 */
export function createWesternToilet(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  // Ceramic cistern tank against back wall
  g.add(mkBox(0.38, 0.38, 0.18, mats.porcelain, 0, 0.58, -0.28));
  g.add(mkBox(0.4, 0.03, 0.2, mats.porcelain, 0, 0.785, -0.28));
  // Chrome dual-flush button on top
  g.add(mkCyl(0.026, 0.026, 0.018, mats.chrome, 0, 0.805, -0.28, 14));
  // Pedestal base
  g.add(mkCyl(0.14, 0.16, 0.36, mats.porcelain, 0, 0.18, -0.02, 18));
  g.add(mkBox(0.3, 0.36, 0.36, mats.porcelain, 0, 0.18, -0.14));
  // Sculpted elongated porcelain bowl
  const bowl = mkCyl(0.19, 0.14, 0.14, mats.porcelain, 0, 0.37, 0.08, 22);
  bowl.scale.set(0.95, 1, 1.2);
  g.add(bowl);
  // Contoured lid / seat rim
  const lid = mkCyl(0.195, 0.195, 0.032, mats.porcelain, 0, 0.45, 0.08, 22);
  lid.scale.set(0.95, 1, 1.22);
  g.add(lid);
  // Wall-mounted shattaf bidet sprayer & toilet paper holder
  g.add(mkBox(0.08, 0.04, 0.06, mats.chrome, 0.28, 0.62, -0.34));
  g.add(mkCyl(0.026, 0.026, 0.1, mats.bedSheet, 0.28, 0.62, -0.29, 12));
  return g;
}

/** Floating Vanity Sink with backlit wall mirror (back wall at -Z, faces +Z) */
export function createVanitySink(mats: MaterialLibrary, w = 0.72): THREE.Group {
  const g = new THREE.Group();
  // Floating wood cabinet
  g.add(mkBox(w, 0.44, 0.46, mats.walnut, 0, 0.6, -0.23));
  // Stone countertop
  g.add(mkBox(w + 0.04, 0.04, 0.48, mats.counterLight, 0, 0.84, -0.24));
  // Vessel porcelain sink basin
  g.add(mkCyl(0.19, 0.15, 0.11, mats.porcelain, 0, 0.91, -0.22, 20));
  g.add(mkCyl(0.03, 0.03, 0.02, mats.chrome, 0, 0.96, -0.22, 12));
  // Chrome mixer faucet
  g.add(mkCyl(0.015, 0.02, 0.2, mats.chrome, 0, 0.96, -0.39, 10));
  g.add(mkBox(0.02, 0.02, 0.14, mats.chrome, 0, 1.05, -0.33));
  // Backlit wall mirror above
  const mw = Math.min(w, 0.66);
  g.add(mkBox(mw + 0.05, 0.82, 0.025, mats.emissiveWarm, 0, 1.56, -0.02, false));
  g.add(mkBox(mw, 0.76, 0.032, mats.mirror, 0, 1.56, -0.022));
  return g;
}

/** Glass Shower Enclosure with raised curb, rain showerhead & linear drain */
export function createShowerEnclosure(
  mats: MaterialLibrary,
  w = 0.95,
  d = 0.95,
  glassSide: 'front' | 'left' | 'right' = 'front'
): THREE.Group {
  const g = new THREE.Group();
  // Raised marble curb tray
  g.add(mkBox(w, 0.07, d, mats.counterLight, 0, 0.035, 0));
  // Stainless linear drain
  g.add(mkBox(w * 0.6, 0.012, 0.06, mats.chrome, 0, 0.072, -d / 2 + 0.14));
  // Rain showerhead & riser pipe on back wall (-Z)
  g.add(mkCyl(0.014, 0.014, 1.25, mats.chrome, 0, 1.48, -d / 2 + 0.04, 10));
  g.add(mkBox(0.022, 0.022, 0.34, mats.chrome, 0, 2.08, -d / 2 + 0.18));
  g.add(mkCyl(0.11, 0.11, 0.02, mats.chrome, 0, 2.06, -d / 2 + 0.34, 18));
  // Mixer valve
  g.add(mkBox(0.16, 0.06, 0.05, mats.chrome, 0, 1.08, -d / 2 + 0.05));

  // Clear tempered glass screen
  if (glassSide === 'front') {
    g.add(mkBox(w * 0.62, 2.05, 0.02, mats.showerGlass, -w * 0.19, 1.08, d / 2 - 0.02, false));
    g.add(mkBox(w * 0.62, 0.03, 0.04, mats.darkMetal, -w * 0.19, 2.1, d / 2 - 0.02));
  } else if (glassSide === 'right') {
    g.add(mkBox(0.02, 2.05, d * 0.68, mats.showerGlass, w / 2 - 0.02, 1.08, -d * 0.16, false));
    g.add(mkBox(0.04, 0.03, d * 0.68, mats.darkMetal, w / 2 - 0.02, 2.1, -d * 0.16));
  } else {
    g.add(mkBox(0.02, 2.05, d * 0.68, mats.showerGlass, -w / 2 + 0.02, 1.08, -d * 0.16, false));
    g.add(mkBox(0.04, 0.03, d * 0.68, mats.darkMetal, -w / 2 + 0.02, 2.1, -d * 0.16));
  }
  return g;
}

/** Open Hinged Modern Wooden Door with proud wrapped architrave casing (zero z-fighting!) */
export function createOpenDoor(
  mats: MaterialLibrary,
  width = 0.88,
  height = 2.15,
  swingSide: 1 | -1 = 1,
  swingDir: 1 | -1 = 1
): THREE.Group {
  const g = new THREE.Group();
  // Deep wrapped inner jambs (0.22m clears 0.12-0.20m walls with zero coplanar overlap!)
  g.add(mkBox(0.055, height - 0.01, 0.22, mats.walnut, -width / 2 + 0.025, (height - 0.01) / 2, 0));
  g.add(mkBox(0.055, height - 0.01, 0.22, mats.walnut, width / 2 - 0.025, (height - 0.01) / 2, 0));
  g.add(mkBox(width, 0.06, 0.22, mats.walnut, 0, height - 0.025, 0));

  // Proud outer architrave casing molding wrapping both sides of wall opening cleanly
  g.add(mkBox(0.055, height + 0.05, 0.244, mats.walnut, -width / 2 - 0.008, (height + 0.05) / 2, 0));
  g.add(mkBox(0.055, height + 0.05, 0.244, mats.walnut, width / 2 + 0.008, (height + 0.05) / 2, 0));
  g.add(mkBox(width + 0.11, 0.062, 0.248, mats.walnut, 0, height + 0.028, 0));

  // Door leaf swung open ~86° so it never blocks walking path
  const pivot = new THREE.Group();
  pivot.position.set(swingSide * (width / 2 - 0.05), 0, 0);
  pivot.rotation.y = swingSide * swingDir * (Math.PI * 0.48);

  const leafW = width - 0.095;
  const leafH = height - 0.06;
  const leaf = mkBox(leafW, leafH, 0.048, mats.walnut, -swingSide * (leafW / 2), leafH / 2 + 0.008, 0);
  pivot.add(leaf);
  // Modern horizontal inlaid brass accent lines on both faces
  for (const gy of [0.58, 1.15, 1.68]) {
    pivot.add(mkBox(leafW - 0.12, 0.012, 0.054, mats.brass, -swingSide * (leafW / 2), gy, 0, false));
  }
  // Brushed-steel bottom kickplate
  pivot.add(mkBox(leafW - 0.02, 0.12, 0.053, mats.brushedSteel, -swingSide * (leafW / 2), 0.072, 0, false));
  // Escutcheon lockplates & sleek chrome lever handles on both sides
  pivot.add(mkBox(0.045, 0.18, 0.058, mats.chrome, -swingSide * (leafW - 0.11), 0.99, 0, false));
  pivot.add(mkBox(0.12, 0.024, 0.135, mats.chrome, -swingSide * (leafW - 0.11), 1.01, 0, false));
  g.add(pivot);
  return g;
}

/** Potted balcony / interior plant */
export function createPlant(mats: MaterialLibrary, scale = 1): THREE.Group {
  const g = new THREE.Group();
  g.add(mkCyl(0.19, 0.14, 0.38, mats.ceramicPot, 0, 0.19, 0, 14));
  g.add(mkCyl(0.17, 0.17, 0.04, mats.soil, 0, 0.37, 0, 14));
  // Stem & layered foliage spheres/cones
  g.add(mkCyl(0.02, 0.03, 0.56, mats.walnut, 0, 0.62, 0, 8));
  const blobs = [
    [0, 0.96, 0, 0.24, mats.leafDark],
    [0.14, 0.86, 0.1, 0.17, mats.leafBright],
    [-0.14, 0.88, -0.08, 0.18, mats.leafBright],
    [0.06, 1.12, -0.08, 0.15, mats.leafDark],
    [-0.08, 1.08, 0.11, 0.14, mats.leafBright],
  ] as const;
  for (const [bx, by, bz, br, mat] of blobs) {
    const s = new THREE.Mesh(new THREE.DodecahedronGeometry(br, 1), mat);
    s.position.set(bx, by, bz);
    s.castShadow = true;
    g.add(s);
  }
  g.scale.setScalar(scale);
  return g;
}

/** Hanging chandelier / pendant fixture over dining tables */
export function createPendantLight(mats: MaterialLibrary, ceilingY = 3.0, width = 1.0): THREE.Group {
  const g = new THREE.Group();
  g.add(mkBox(width * 0.5, 0.035, 0.08, mats.darkMetal, 0, ceilingY - 0.0175, 0, false));
  g.add(mkCyl(0.006, 0.006, 0.72, mats.darkMetal, -width * 0.22, ceilingY - 0.36, 0, 6));
  g.add(mkCyl(0.006, 0.006, 0.72, mats.darkMetal, width * 0.22, ceilingY - 0.36, 0, 6));
  // Linear brass bar + frosted glowing orbs
  g.add(mkBox(width, 0.035, 0.035, mats.brass, 0, ceilingY - 0.72, 0, false));
  for (const ox of [-width * 0.36, 0, width * 0.36]) {
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 10), mats.emissiveWarm);
    orb.position.set(ox, ceilingY - 0.8, 0);
    g.add(orb);
  }
  return g;
}

const framedArtMatCache = new WeakMap<TextureSet, Map<number, THREE.MeshStandardMaterial>>();

/** Framed minimal abstract painting on wall (back at -Z) */
export function createFramedArt(
  mats: MaterialLibrary,
  tex: TextureSet,
  idx: number,
  w = 0.85,
  h = 1.05
): THREE.Group {
  const g = new THREE.Group();
  g.add(mkBox(w + 0.06, h + 0.06, 0.035, mats.walnut, 0, 0, 0.0175, false));
  const artIdx = idx % tex.artMaps.length;
  let byTex = framedArtMatCache.get(tex);
  if (!byTex) {
    byTex = new Map();
    framedArtMatCache.set(tex, byTex);
  }
  let artMat = byTex.get(artIdx);
  if (!artMat) {
    artMat = new THREE.MeshStandardMaterial({
      map: tex.artMaps[artIdx],
      roughness: 0.65,
    });
    byTex.set(artIdx, artMat);
  }
  const canvas = new THREE.Mesh(new THREE.PlaneGeometry(w, h), artMat);
  canvas.position.set(0, 0, 0.038);
  g.add(canvas);
  return g;
}

/** Recessed ceiling LED downlight disk */
export function createDownlight(mats: MaterialLibrary, x: number, y: number, z: number): THREE.Mesh {
  const disk = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.02, 12), mats.emissiveWarm);
  disk.position.set(x, y - 0.01, z);
  return disk;
}

/** Minimalist modern foyer unit: matte-white shoe cabinet, marble top, frameless mirror & light coat pegs (back at z=0, faces +Z) */
export function createShoeCoatUnit(
  mats: MaterialLibrary,
  w = 0.94,
  d = 0.25
): THREE.Group {
  const g = new THREE.Group();
  const isWide = w >= 1.4;
  const shoeW = isWide ? w * 0.58 : w * 0.66;
  const rackW = w - shoeW;
  const shoeX = -w / 2 + shoeW / 2;
  const rackX = w / 2 - rackW / 2;

  // --- Matte-white recessed-plinth shoe cabinet (جاکفشی مدرن و ساده) ---
  g.add(mkBox(shoeW - 0.05, 0.06, d - 0.04, mats.darkMetal, shoeX, 0.03, d / 2 - 0.01, false));
  g.add(mkBox(shoeW - 0.01, 0.78, d, mats.cabinetWhite, shoeX, 0.45, d / 2));
  g.add(mkBox(shoeW + 0.01, 0.026, d + 0.014, mats.counterLight, shoeX, 0.853, d / 2 + 0.005));

  // Minimal hairline door seams & delicate slim brass pulls
  const doors = shoeW > 0.85 ? 3 : 2;
  const dw = (shoeW - 0.02) / doors;
  for (let i = 0; i < doors; i++) {
    const dx = shoeX - (shoeW - 0.02) / 2 + dw * (i + 0.5);
    if (i > 0) {
      g.add(mkBox(0.006, 0.74, 0.006, mats.cabinetTaupe, dx - dw / 2, 0.45, d + 0.002, false));
    }
    g.add(mkBox(0.012, 0.14, 0.012, mats.brass, dx + dw * 0.28, 0.69, d + 0.009, false));
  }

  // Frameless slim mirror with fine brass edge above cabinet
  const mw = Math.min(shoeW * 0.72, 0.54);
  const mh = 0.82;
  g.add(mkBox(mw + 0.018, mh + 0.018, 0.012, mats.brass, shoeX, 1.48, 0.006, false));
  g.add(mkBox(mw, mh, 0.016, mats.mirror, shoeX, 1.48, 0.01, false));

  // --- Minimalist Coat Peg Rail + Low Open Walnut Shelf ---
  g.add(mkBox(rackW - 0.04, 0.07, 0.022, mats.lightOak, rackX, 1.62, 0.011, false));
  const hooks = isWide ? 4 : 3;
  const pegSpan = Math.max(0.14, rackW - 0.14);
  for (let h = 0; h < hooks; h++) {
    const hx = rackX - pegSpan / 2 + (pegSpan / Math.max(1, hooks - 1)) * h;
    const peg = mkCyl(0.011, 0.013, 0.055, mats.brass, hx, 1.62, 0.042, 10);
    peg.rotation.x = Math.PI / 2;
    g.add(peg);
  }

  // Subtle floating walnut shelf matching wide or compact foyer
  g.add(mkBox(rackW - 0.04, 0.035, Math.min(d, 0.22), mats.lightOak, rackX, 0.42, Math.min(d, 0.22) / 2));

  return g;
}

/** Single fire-rated steel stairwell door with vertical vision glass, panic push-bar & closer, propped open on landing */
export function createFireStairDoor(
  mats: MaterialLibrary,
  width = 1.0,
  height = 2.2
): THREE.Group {
  const g = new THREE.Group();
  // Heavy brushed-steel fire-door frame & proud architrave casing (zero z-fighting!)
  g.add(mkBox(0.06, height - 0.01, 0.22, mats.darkMetal, -width / 2 + 0.026, (height - 0.01) / 2, 0));
  g.add(mkBox(0.06, height - 0.01, 0.22, mats.darkMetal, width / 2 - 0.026, (height - 0.01) / 2, 0));
  g.add(mkBox(width, 0.065, 0.22, mats.darkMetal, 0, height - 0.025, 0));
  g.add(mkBox(0.056, height + 0.05, 0.244, mats.darkMetal, -width / 2 - 0.006, (height + 0.05) / 2, 0));
  g.add(mkBox(0.056, height + 0.05, 0.244, mats.darkMetal, width / 2 + 0.006, (height + 0.05) / 2, 0));
  g.add(mkBox(width + 0.12, 0.064, 0.248, mats.darkMetal, 0, height + 0.028, 0));

  // Door leaf hinged on West jamb (-X) propped ~74° inward North (-Z) against floor doorstop
  const openAngle = Math.PI * 0.41;
  const pivot = new THREE.Group();
  pivot.position.set(-(width / 2 - 0.035), 0, 0);
  pivot.rotation.y = openAngle;

  const leafW = width - 0.07;
  const cx = leafW / 2;
  const glassW = 0.18;
  const glassX = leafW * 0.68;
  const leftSolidW = glassX - glassW / 2;
  const rightSolidW = leafW - (glassX + glassW / 2);

  // Floor doorstop positioned exactly under outer corner of propped-open door
  g.add(
    mkCyl(
      0.026,
      0.026,
      0.055,
      mats.darkMetal,
      -(width / 2 - 0.035) + (leafW - 0.08) * Math.cos(openAngle),
      0.0275,
      -(leafW - 0.08) * Math.sin(openAngle),
      12
    )
  );

  // Brushed-steel fire-rated leaf panels around open vision cutout
  pivot.add(mkBox(leftSolidW, height - 0.04, 0.055, mats.brushedSteel, leftSolidW / 2, (height - 0.04) / 2, 0));
  pivot.add(
    mkBox(
      rightSolidW,
      height - 0.04,
      0.055,
      mats.brushedSteel,
      glassX + glassW / 2 + rightSolidW / 2,
      (height - 0.04) / 2,
      0
    )
  );
  pivot.add(mkBox(glassW, 0.88, 0.055, mats.brushedSteel, glassX, 0.44, 0));
  pivot.add(mkBox(glassW, 0.26, 0.055, mats.brushedSteel, glassX, height - 0.17, 0));

  // Clear tempered fire-rated glass vision window + slim dark steel trim
  pivot.add(mkBox(glassW - 0.02, 1.0, 0.018, mats.glass, glassX, 1.39, 0, false));
  pivot.add(mkBox(glassW + 0.02, 0.03, 0.066, mats.darkMetal, glassX, 0.88, 0, false));
  pivot.add(mkBox(glassW + 0.02, 0.03, 0.066, mats.darkMetal, glassX, 1.9, 0, false));
  pivot.add(mkBox(0.025, 1.04, 0.066, mats.darkMetal, glassX - glassW / 2, 1.39, 0, false));
  pivot.add(mkBox(0.025, 1.04, 0.066, mats.darkMetal, glassX + glassW / 2, 1.39, 0, false));

  // Stainless panic push-bar (inside), lever handle (lobby side) & overhead hydraulic closer
  pivot.add(mkBox(leafW * 0.66, 0.045, 0.05, mats.chrome, cx, 1.02, -0.055, false));
  pivot.add(mkBox(0.12, 0.028, 0.08, mats.chrome, leafW - 0.09, 1.02, 0.05, false));
  pivot.add(mkBox(0.24, 0.055, 0.05, mats.darkMetal, 0.18, height - 0.1, 0.045, false));

  g.add(pivot);
  return g;
}

