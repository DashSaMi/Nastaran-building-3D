/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { batchStaticMeshes } from './batchStatic';
import { BuiltFloor } from './buildFloor';
import { Collider, addColliderBox } from './furniture';
import { MaterialLibrary } from './materials';

/**
 * Exact dimensions directly from CAD sheet `BASEMENT -1` (`image_d3c28fe9.png`):
 * - Width (X): 0.00 -> 19.24 m (Grid A=0.20, B=8.21, C=14.26, D=14.91, E=19.04)
 * - Length (Z): 0.00 -> 40.96 m (~788–800 m² total: 25.15 m tower + 15.81 m south extension `AREA=302 M2`)
 * - Height (Y): 0.00 (CAD -2.40 floor) -> 2.90 m (exposed concrete ceiling soffit with drop beams)
 */
const W = 19.24;
const D = 40.96;
const H = 2.9;
const WALL_T = 0.25;
const EXT_Z = 25.15; // Boundary between Tower (484 m²) and South Courtyard Extension (302 m²)

/** Procedural honed ashlar stone cladding for the heavy elevator & staircase core (`سنگ محکم`) */
function makeHeavyStoneMaterial(dark = false): THREE.MeshStandardMaterial {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = dark ? '#34373c' : '#8b8479';
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const colW = size / cols;
    const offset = r % 2 === 0 ? 0 : colW / 2;
    for (let col = -1; col <= cols; col++) {
      const bx = col * colW + offset;
      const by = r * rowH;
      const tone = ((r * 13 + col * 7) & 3) * 6;
      const base = dark ? 48 + tone : 134 + tone;
      ctx.fillStyle = dark
        ? `rgb(${base}, ${base + 2}, ${base + 5})`
        : `rgb(${base + 8}, ${base + 2}, ${base - 8})`;
      ctx.fillRect(bx + 3, by + 3, colW - 6, rowH - 6);

      // Subtle mineral veining / granite speckle
      for (let i = 0; i < 48; i++) {
        const sx = bx + 5 + ((i * 37 + r * 19) % (colW - 10));
        const sy = by + 5 + ((i * 23 + col * 13) % (rowH - 10));
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.09)';
        ctx.fillRect(sx, sy, 3, 2);
      }
    }
  }

  // Deep recessed architectural mortar seams
  ctx.strokeStyle = dark ? '#1f2226' : '#57524a';
  ctx.lineWidth = 4;
  for (let r = 0; r <= rows; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * rowH);
    ctx.lineTo(size, r * rowH);
    ctx.stroke();
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 1.5);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  return new THREE.MeshStandardMaterial({
    map,
    roughness: dark ? 0.42 : 0.62,
    metalness: dark ? 0.14 : 0.06,
  });
}

/** Procedural garage concrete floor (distinguishes main tower epoxy vs south extension hatched deck) */
function makeGarageFloorMaterial(hatched: boolean): THREE.MeshStandardMaterial {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = hatched ? '#62686f' : '#7a8086';
  ctx.fillRect(0, 0, size, size);

  // Subtle concrete aggregate noise
  for (let i = 0; i < 6500; i++) {
    const x = (i * 73) % size;
    const y = (i * 197 + Math.floor(i / 7) * 31) % size;
    const v = hatched ? 84 + ((i * 23) % 24) : 112 + ((i * 29) % 26);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 4},0.16)`;
    ctx.fillRect(x, y, 3, 3);
  }

  if (hatched) {
    // Subtle anti-slip diagonal brushed concrete grooves matching hatched `AREA=302 M2` CAD zone
    ctx.strokeStyle = 'rgba(38,42,48,0.22)';
    ctx.lineWidth = 2;
    for (let i = -size; i < size * 2; i += 28) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i - size, size);
      ctx.stroke();
    }
  } else {
    // Subtle tire-wear longitudinal tracks
    ctx.fillStyle = 'rgba(60,64,70,0.12)';
    ctx.fillRect(105, 0, 54, size);
    ctx.fillRect(350, 0, 54, size);
  }

  // Saw-cut concrete expansion joints
  ctx.strokeStyle = 'rgba(36,40,44,0.36)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, size / 2);
  ctx.lineTo(size, size / 2);
  ctx.moveTo(size / 2, 0);
  ctx.lineTo(size / 2, size);
  ctx.stroke();

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, hatched ? 4 : 5);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  return new THREE.MeshStandardMaterial({
    map,
    roughness: hatched ? 0.78 : 0.62,
    metalness: 0.05,
  });
}

/** Procedural diagonal chevron ribbed concrete texture matching the CAD ramp hatching */
function makeChevronRampMaterial(): THREE.MeshStandardMaterial {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#555b62';
  ctx.fillRect(0, 0, 256, 512);
  ctx.strokeStyle = '#d4aa2a';
  ctx.lineWidth = 6;
  for (let y = -64; y < 576; y += 36) {
    ctx.beginPath();
    ctx.moveTo(0, y + 48);
    ctx.lineTo(128, y);
    ctx.lineTo(256, y + 48);
    ctx.stroke();
  }
  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1, 2);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.85, metalness: 0.02 });
}

/** Procedural black-and-yellow diagonal hazard stripe wrap for lower 1.20 m of columns */
function makeHazardStripeMat(): THREE.MeshStandardMaterial {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f0be28';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#181a1e';
  for (let i = -256; i < 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 32, 0);
    ctx.lineTo(i - 224, 256);
    ctx.lineTo(i - 256, 256);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  return new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.55,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
}

function makeColumnTagMat(gridLabel: string, sizeCm = 45): THREE.MeshBasicMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 88;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#181a1f';
  ctx.fillRect(0, 0, 256, 88);
  ctx.strokeStyle = '#f0be28';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 84);
  ctx.strokeStyle = '#f0be28';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(18, 26, 36, 36);
  ctx.beginPath();
  ctx.moveTo(12, 44);
  ctx.lineTo(60, 44);
  ctx.moveTo(36, 20);
  ctx.lineTo(36, 68);
  ctx.stroke();
  ctx.fillStyle = '#f7d25b';
  ctx.font = 'bold 30px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(gridLabel, 74, 34);
  ctx.fillStyle = '#e5e7eb';
  ctx.font = 'bold 18px monospace';
  ctx.fillText(`${sizeCm}×${sizeCm} cm`, 74, 62);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 2;
  return new THREE.MeshBasicMaterial({ map: t });
}

function makeTextMat(
  title: string,
  sub: string,
  bg: string,
  fg: string,
  subFg = '#f0be28',
  w = 256,
  h = 96,
  polygonOffset = false
): THREE.MeshBasicMaterial {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  if (sub) {
    ctx.fillStyle = fg;
    ctx.font = `bold ${Math.round(h * 0.36)}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, w / 2, h * 0.36);

    ctx.fillStyle = subFg;
    ctx.font = `bold ${Math.round(h * 0.22)}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(sub, w / 2, h * 0.72);
  } else {
    ctx.fillStyle = fg;
    ctx.font = `bold ${Math.round(h * 0.54)}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, w / 2, h / 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  return new THREE.MeshBasicMaterial({
    map: tex,
    polygonOffset,
    polygonOffsetFactor: polygonOffset ? -3 : 0,
    polygonOffsetUnits: polygonOffset ? -3 : 0,
  });
}

function makeB1CopMat(): THREE.MeshBasicMaterial {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1b1f25';
  ctx.fillRect(0, 0, 160, 512);
  ctx.strokeStyle = '#525b66';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 152, 504);

  ctx.fillStyle = '#090b0f';
  ctx.fillRect(24, 24, 112, 74);
  ctx.fillStyle = '#ff9f2e';
  ctx.font = 'bold 46px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('B1', 80, 62);

  const labels = ['5', '4', '3', '2', '1', 'G', 'B1', '◀▶', '🔔'];
  labels.forEach((lbl, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const bx = idx === 8 ? 80 : col === 0 ? 48 : 112;
    const by = 148 + row * 68;
    const active = lbl === 'B1';
    ctx.beginPath();
    ctx.arc(bx, by, 23, 0, Math.PI * 2);
    ctx.fillStyle = active ? '#f59e0b' : '#2d333c';
    ctx.fill();
    ctx.lineWidth = active ? 3 : 2;
    ctx.strokeStyle = active ? '#fde68a' : '#85909e';
    ctx.stroke();
    ctx.fillStyle = active ? '#111827' : '#e5e7eb';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(lbl, bx, by + 1);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  return new THREE.MeshBasicMaterial({ map: tex });
}

/**
 * Rebuild `BASEMENT -1` exactly matching attached CAD sheet `image_d3c28fe9.png`:
 * - Footprint: `19.24 × 40.96 m` (~788–800 m²: 484 m² tower + 302 m² courtyard extension)
 * - 24 exact parking stalls (`PARKING = 24`) matching every single stall orientation & cluster
 * - 12 private `انباری` storage units (2 rows × 6) in the South-West hatched wing (`X=0.25..4.20, Z=25.45..40.55`)
 * - North-East chevron vehicle ramp (`X=14.91..19.04, Z=0.25..8.45`, `SL=15%`)
 * - Heavy honed ashlar stone (`سنگ محکم`) Elevator & Staircase Core with solid granite plinths, pilasters & steps
 */
export function buildParkingFloor(
  mats: MaterialLibrary,
  isSoftwareGl: boolean
): BuiltFloor {
  const group = new THREE.Group();
  const colliders: Collider[] = [];

  const towerFloorMat = makeGarageFloorMaterial(false);
  const extFloorMat = makeGarageFloorMaterial(true);
  const heavyStoneMat = makeHeavyStoneMaterial(false);
  const heavyStoneDarkMat = makeHeavyStoneMaterial(true);
  const hazardMat = makeHazardStripeMat();
  const chevronRampMat = makeChevronRampMaterial();
  const fireRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.32, metalness: 0.45 });
  const galvMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.42, metalness: 0.78 });
  const daylightMat = new THREE.MeshBasicMaterial({ color: 0xeaf4ff });
  const b1CopMat = makeB1CopMat();

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    cast = false,
    receive = true
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = receive;
    group.add(m);
    return m;
  };

  // =========================================================================
  // 1. TWO-ZONE ~800 m² FLOOR SLAB, CEILING, DROP BEAMS & RETAINING WALLS
  // =========================================================================
  // Main Tower Basement Zone (484 m²: Z = 0.00 -> 25.15 m)
  addBox(W, 0.22, EXT_Z, W / 2, -0.11, EXT_Z / 2, towerFloorMat, false, true);
  // South Courtyard Hatched Extension (`AREA=302 M2`: Z = 25.15 -> 40.96 m)
  const extD = D - EXT_Z;
  addBox(W, 0.22, extD, W / 2, -0.11, EXT_Z + extD / 2, extFloorMat, false, true);

  // Subtle brass/yellow expansion joint strip marking Axis 5 (Tower -> 302 m² Extension)
  addBox(W - 0.5, 0.018, 0.14, W / 2, 0.009, EXT_Z, mats.garageLineYellow, false, false);

  // Ceiling slab split cleanly around the North-East ramp daylight cutout (X=14.91..19.04, Z=0.00..8.50)
  addBox(14.91, 0.24, D, 14.91 / 2, H + 0.12, D / 2, mats.garageWall, false, false);
  addBox(W - 14.91, 0.24, D - 8.5, 14.91 + (W - 14.91) / 2, H + 0.12, 8.5 + (D - 8.5) / 2, mats.garageWall, false, false);

  // Structural concrete drop beams along Axes 1–8
  for (const bz of [0.35, 4.06, 12.36, 17.1, 24.8, 25.45, 33.0, 40.55]) {
    if (bz < 8.5) {
      addBox(14.7, 0.28, 0.36, 7.55, H - 0.14, bz, mats.garageWall, false, false);
    } else {
      addBox(W - 0.4, 0.28, 0.38, W / 2, H - 0.14, bz, mats.garageWall, false, false);
    }
  }

  // Perimeter Retaining Walls (0.25 m reinforced concrete; North open at ramp X=14.91..19.04)
  addBox(14.91, H, WALL_T, 14.91 / 2, H / 2, WALL_T / 2, mats.garageWall);
  addColliderBox(colliders, 14.91 / 2, WALL_T / 2, 14.91, WALL_T);

  addBox(W, H, WALL_T, W / 2, H / 2, D - WALL_T / 2, mats.garageWall);
  addColliderBox(colliders, W / 2, D - WALL_T / 2, W, WALL_T);

  addBox(WALL_T, H, D, WALL_T / 2, H / 2, D / 2, mats.garageWall);
  addColliderBox(colliders, WALL_T / 2, D / 2, WALL_T, D);

  addBox(WALL_T, H, D, W - WALL_T / 2, H / 2, D / 2, mats.garageWall);
  addColliderBox(colliders, W - WALL_T / 2, D / 2, WALL_T, D);

  // Yellow safety stripe & dark baseboard along retaining walls
  addBox(W - 0.5, 0.14, 0.02, W / 2, 1.0, D - WALL_T - 0.015, mats.garageLineYellow, false, false);
  addBox(0.02, 0.14, D - 0.5, WALL_T + 0.015, 1.0, D / 2, mats.garageLineYellow, false, false);
  addBox(0.02, 0.14, D - 8.8, W - WALL_T - 0.015, 1.0, 8.6 + (D - 8.8) / 2, mats.garageLineYellow, false, false);

  // Main central driving aisle band (X = 9.00..14.10, Z = 12.40..40.55 — 5.10 m wide clear!)
  addBox(5.1, 0.01, 28.2, 11.55, 0.005, 26.5, mats.garageAisle, false, true);
  // Subtle directional floor arrows
  const arrowMat = makeTextMat('↑', '', '#5c6268', '#f0f2f4', '#f0f2f4', 128, 128, true);
  for (const [ax, az, rot] of [
    [10.45, 19.5, 0],
    [12.65, 19.5, Math.PI],
    [10.45, 29.0, 0],
    [12.65, 29.0, Math.PI],
    [10.45, 36.8, 0],
    [12.65, 36.8, Math.PI],
  ]) {
    const ar = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), arrowMat);
    ar.rotation.x = -Math.PI / 2;
    ar.rotation.z = rot;
    ar.position.set(ax, 0.014, az);
    group.add(ar);
  }
  // Yellow speed bumps near bottom of NE ramp landing
  for (const sz of [10.8, 11.3]) {
    addBox(3.4, 0.06, 0.22, 16.95, 0.03, sz, mats.garageLineYellow, false, true);
  }

  // Floor markings showing `PARKING = 24` & `AREA = 302 M2` (subtle architectural floor stencils)
  const capMat = makeTextMat('PARKING = 24', 'BASEMENT -1  ·  ~800 m²', '#7a8086', '#f0f2f4', '#f0be28', 512, 112, true);
  const capDecal = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 0.83), capMat);
  capDecal.rotation.x = -Math.PI / 2;
  capDecal.position.set(11.55, 0.015, 14.55);
  group.add(capDecal);

  const extDecalMat = makeTextMat('انباری‌ها و پارکینگ', 'AREA = 302 M²', '#62686f', '#e5e7eb', '#f0be28', 512, 112, true);
  const extDecal = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.78), extDecalMat);
  extDecal.rotation.x = -Math.PI / 2;
  extDecal.position.set(11.55, 0.015, 27.6);
  group.add(extDecal);

  // =========================================================================
  // 2. HEAVY STONE (`سنگ محکم`) CENTRAL CORE — ELEVATOR & STAIRCASE
  //    Aligned 100% with TYP-PLAN (`X = 8.32..10.97`, Stair Z=3.55..8.55, Elev Z=10.10..12.40)
  // =========================================================================
  // Solid polished dark granite core plinth slab beneath lobby, elevator & staircase
  addBox(3.4, 0.032, 9.6, 9.62, 0.016, 8.15, heavyStoneDarkMat, false, true);

  // ---- ELEVATOR SHAFT & HEAVY STONE CLADDING (X = 8.32..10.92, Z = 10.10..12.40) ----
  // Solid North & South heavy honed stone walls wrapping elevator shaft
  addBox(2.68, H, 0.28, 9.62, H / 2, 10.02, heavyStoneMat, true, true);
  addColliderBox(colliders, 9.62, 10.02, 2.68, 0.28);
  addBox(2.68, H, 0.28, 9.62, H / 2, 12.48, heavyStoneMat, true, true);
  addColliderBox(colliders, 9.62, 12.48, 2.68, 0.28);

  // Dark granite base plinth band around exterior stone walls
  addBox(2.74, 0.28, 0.34, 9.62, 0.14, 10.02, heavyStoneDarkMat, false, false);
  addBox(2.74, 0.28, 0.34, 9.62, 0.14, 12.48, heavyStoneDarkMat, false, false);

  // Double-sided East & West stone portal frames (matching double-sided elevator directly above on F1!)
  const addStoneElevatorPortal = (x: number, isEast: boolean) => {
    const dir = isEast ? 1 : -1;
    // Heavy stone side piers framing doorway (Z=10.65..11.85 wide open!)
    addBox(0.32, H, 0.56, x, H / 2, 10.35, heavyStoneMat, true, true);
    addColliderBox(colliders, x, 10.35, 0.32, 0.56);
    addBox(0.32, H, 0.56, x, H / 2, 12.15, heavyStoneMat, true, true);
    addColliderBox(colliders, x, 12.15, 0.32, 0.56);
    // Solid heavy stone lintel header above stainless door
    addBox(0.36, H - 2.26, 1.48, x, 2.26 + (H - 2.26) / 2, 11.25, heavyStoneMat, true, true);
    // Proud beveled dark granite architrave trim
    addBox(0.08, 2.34, 0.14, x + dir * 0.17, 1.17, 10.6, heavyStoneDarkMat, false, false);
    addBox(0.08, 2.34, 0.14, x + dir * 0.17, 1.17, 11.9, heavyStoneDarkMat, false, false);
    addBox(0.09, 0.14, 1.48, x + dir * 0.17, 2.32, 11.25, heavyStoneDarkMat, false, false);
    // Stainless steel inner jamb & slid-open leaves
    addBox(0.24, 2.24, 0.06, x - dir * 0.06, 1.12, 10.66, mats.brushedSteel, false, true);
    addBox(0.24, 2.24, 0.06, x - dir * 0.06, 1.12, 11.84, mats.brushedSteel, false, true);
    addBox(0.04, 2.18, 0.3, x - dir * 0.16, 1.09, 10.52, mats.brushedSteel, false, false);
    addBox(0.04, 2.18, 0.3, x - dir * 0.16, 1.09, 11.98, mats.brushedSteel, false, false);
    // Chrome floor threshold track
    addBox(0.24, 0.025, 1.24, x, 0.032, 11.25, mats.chrome, false, false);

    // Exterior Hall Call Panel mounted cleanly on the heavy stone pier
    const hc = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.44, 0.18), mats.hallCall);
    hc.position.set(x + dir * 0.18, 1.32, 10.38);
    group.add(hc);

    // Crisp illuminated stone-mounted signage above door
    const signMat = makeTextMat('آسانسور · ELEVATOR', 'B1 ↔ F1', '#181a1f', '#ffffff', '#f0be28', 448, 92);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 0.28), signMat);
    sign.position.set(x + dir * 0.22, 2.59, 11.25);
    sign.rotation.y = isEast ? Math.PI / 2 : -Math.PI / 2;
    group.add(sign);
  };
  addStoneElevatorPortal(8.36, false);
  addStoneElevatorPortal(10.88, true);

  // Elevator Cabin Interior: honed dark stone floor, brushed steel walls, walnut wainscot, mirrors, chrome handrails & B1 COP
  addBox(2.36, 0.036, 2.12, 9.62, 0.018, 11.25, heavyStoneDarkMat, false, true);
  addBox(2.22, 2.66, 0.06, 9.62, 1.33, 10.22, mats.brushedSteel, false, true);
  addBox(2.22, 2.66, 0.06, 9.62, 1.33, 12.28, mats.brushedSteel, false, true);
  addBox(2.14, 0.72, 0.04, 9.62, 0.56, 10.27, mats.walnut, false, false);
  addBox(2.14, 0.72, 0.04, 9.62, 0.56, 12.23, mats.walnut, false, false);
  addBox(1.32, 1.24, 0.02, 9.62, 1.64, 10.28, mats.mirror, false, false);
  addBox(1.32, 1.24, 0.02, 9.62, 1.64, 12.22, mats.mirror, false, false);
  addBox(1.9, 0.04, 0.04, 9.62, 0.9, 10.36, mats.chrome, false, false);
  addBox(1.9, 0.04, 0.04, 9.62, 0.9, 12.14, mats.chrome, false, false);
  addBox(2.32, 0.08, 2.1, 9.62, 2.7, 11.25, mats.brushedSteel, false, false);
  addBox(1.42, 0.03, 1.12, 9.62, 2.65, 11.25, mats.emissiveCool, false, false);

  // Dual illuminated B1 COP panels inside cabin
  addBox(0.3, 1.02, 0.04, 8.82, 1.38, 10.29, mats.darkMetal, false, false);
  const copN = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.96), b1CopMat);
  copN.position.set(8.82, 1.38, 10.315);
  group.add(copN);

  addBox(0.3, 1.02, 0.04, 10.42, 1.38, 12.21, mats.darkMetal, false, false);
  const copS = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.96), b1CopMat);
  copS.position.set(10.42, 1.38, 12.185);
  copS.rotation.y = Math.PI;
  group.add(copS);

  // ---- STAIRCASE WITH HEAVY STONE ENCLOSURE & GRANITE STEPS (X = 8.32..10.92, Z = 3.55..8.55) ----
  // Thick solid stone masonry walls enclosing the stairwell bay
  addBox(2.68, H, 0.28, 9.62, H / 2, 3.55, heavyStoneMat, true, true);
  addColliderBox(colliders, 9.62, 3.55, 2.68, 0.28);
  addBox(0.28, H, 5.05, 8.32, H / 2, 6.05, heavyStoneMat, true, true);
  addColliderBox(colliders, 8.32, 6.05, 0.28, 5.05);
  addBox(0.28, H, 5.05, 10.92, H / 2, 6.05, heavyStoneMat, true, true);
  addColliderBox(colliders, 10.92, 6.05, 0.28, 5.05);

  // Heavy dark granite base plinth wrapping stairwell exterior
  addBox(2.74, 0.28, 0.34, 9.62, 0.14, 3.55, heavyStoneDarkMat, false, false);
  addBox(0.34, 0.28, 5.1, 8.32, 0.14, 6.05, heavyStoneDarkMat, false, false);
  addBox(0.34, 0.28, 5.1, 10.92, 0.14, 6.05, heavyStoneDarkMat, false, false);

  // South stone portal wall opening to stone Elevator/Staircase Landing (Z = 8.55, X = 8.95..10.29 open!)
  addBox(0.64, H, 0.26, 8.64, H / 2, 8.55, heavyStoneMat, true, true);
  addColliderBox(colliders, 8.64, 8.55, 0.64, 0.26);
  addBox(0.64, H, 0.26, 10.6, H / 2, 8.55, heavyStoneMat, true, true);
  addColliderBox(colliders, 10.6, 8.55, 0.64, 0.26);
  addBox(1.42, H - 2.26, 0.28, 9.62, 2.26 + (H - 2.26) / 2, 8.55, heavyStoneMat, true, true);
  // Beveled dark granite portal architrave
  addBox(0.14, 2.34, 0.32, 8.92, 1.17, 8.55, heavyStoneDarkMat, false, false);
  addBox(0.14, 2.34, 0.32, 10.32, 1.17, 8.55, heavyStoneDarkMat, false, false);
  addBox(1.54, 0.14, 0.34, 9.62, 2.32, 8.55, heavyStoneDarkMat, false, false);

  // Propped-open double fire-rated stairwell doors
  for (const [hx, ang] of [
    [8.99, 1.1],
    [10.25, -1.1],
  ]) {
    const dg = new THREE.Group();
    dg.position.set(hx, 0, 8.42);
    dg.rotation.y = ang;
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.62, 2.16, 0.05), mats.storageDoor);
    leaf.position.set(hx < 9.62 ? 0.31 : -0.31, 1.08, 0);
    dg.add(leaf);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.08), mats.chrome);
    bar.position.set(hx < 9.62 ? 0.31 : -0.31, 1.02, 0.04);
    dg.add(bar);
    group.add(dg);
  }

  // Solid granite & concrete ascending double-flight staircase with bullnose yellow safety nosings & chrome handrails
  for (let i = 0; i < 12; i++) {
    const sy = 0.11 + i * 0.185;
    const sz = 7.45 - i * 0.28;
    // West UP flight (solid stone risers/treads)
    addBox(1.12, 0.19, 0.3, 9.04, sy, sz, mats.stairStone, false, true);
    addBox(1.12, 0.018, 0.04, 9.04, sy + 0.098, sz + 0.13, mats.garageLineYellow, false, false);
  }
  // Upper return landing visible inside shaft + chrome central divider handrail
  addBox(2.36, 0.22, 1.05, 9.62, 2.28, 4.15, heavyStoneDarkMat, false, true);
  const stRail = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 3.8, 10), mats.chrome);
  stRail.position.set(9.62, 1.98, 6.0);
  stRail.rotation.x = Math.PI / 2 - 0.56;
  group.add(stRail);
  for (const [bx, by, bz] of [
    [9.62, 0.65, 7.2],
    [9.62, 1.15, 6.3],
    [9.62, 1.65, 5.4],
  ]) {
    addBox(0.03, 0.9, 0.03, bx, by, bz, mats.darkMetal, false, false);
  }
  addBox(1.4, 0.03, 0.6, 9.62, H - 0.03, 7.5, mats.emissiveWarm, false, false);
  // Subtle collision barrier keeping player safely on lower stone landing
  addColliderBox(colliders, 9.62, 7.55, 2.4, 0.3);

  const stSignMat = makeTextMat('راه‌پله · STAIRS', 'سنگ محکم · به همکف ↑', '#181a1f', '#ffffff', '#6ee7b7', 448, 88);
  const stSign = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 0.25), stSignMat);
  stSign.position.set(9.62, 2.58, 8.71);
  group.add(stSign);

  // Red Fire Hose & Extinguisher Cabinet mounted beside stone core
  addBox(0.2, 0.86, 0.66, 8.08, 1.3, 9.25, fireRedMat, false, false);
  addBox(0.02, 0.56, 0.42, 7.97, 1.32, 9.25, mats.glass, false, false);
  const fhMat = makeTextMat('آتش‌نشانی', 'FIRE HOSE', '#991b1b', '#ffffff', '#fde68a', 256, 72);
  const fhSign = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.16), fhMat);
  fhSign.position.set(8.16, 1.88, 9.25);
  fhSign.rotation.y = -Math.PI / 2;
  group.add(fhSign);

  // =========================================================================
  // 3. NORTH-EAST CHEVRON VEHICLE RAMP (CAD: X=14.91..19.04, Z=0.25..8.45, SL=15%)
  // =========================================================================
  const rampW = 3.7;
  const rampCx = 16.95;
  const rampZStart = 8.45;
  const rampZEnd = 0.25;
  const rampRun = rampZStart - rampZEnd;
  const rampRise = 2.45;
  const rampLen = Math.hypot(rampRun, rampRise);
  const rampAngle = Math.atan2(rampRise, rampRun);

  const rampSlab = new THREE.Mesh(new THREE.BoxGeometry(rampW, 0.22, rampLen), chevronRampMat);
  rampSlab.position.set(rampCx, rampRise / 2 - 0.08, (rampZStart + rampZEnd) / 2);
  rampSlab.rotation.x = rampAngle;
  group.add(rampSlab);

  // Side retaining wall separating ramp from P04 & North-East driving bay + raised yellow curbs
  addBox(0.24, H + 0.5, rampRun, 14.95, (H + 0.5) / 2, (rampZStart + rampZEnd) / 2, mats.garageWall);
  addColliderBox(colliders, 14.95, (rampZStart + rampZEnd) / 2, 0.24, rampRun);
  for (const sx of [15.18, 18.72]) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, rampLen), mats.garageLineYellow);
    curb.position.set(sx, rampRise / 2 + 0.14, (rampZStart + rampZEnd) / 2);
    curb.rotation.x = rampAngle;
    group.add(curb);
  }
  // Daylight portal at North street entrance
  addBox(rampW + 0.2, 2.8, 0.08, rampCx, 3.6, 0.22, daylightMat, false, false);
  const rampSignMat = makeTextMat('رمپ ورود و خروج ↑', 'SL = 15%  ·  STREET LEVEL', '#14181e', '#ffffff', '#6ee7b7', 512, 92);
  const rampSign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.46), rampSignMat);
  rampSign.position.set(rampCx, 2.48, 8.62);
  group.add(rampSign);
  // Subtle invisible barrier partway up the ramp so player looks straight up to daylight
  addColliderBox(colliders, rampCx, 5.4, rampW, 0.35);

  // =========================================================================
  // 4. EXACT SOUTH-WEST `انباری` STORAGE WING (12 ROOMS: 2 ROWS × 6 ALONG CORRIDOR)
  //    Matches CAD sheet `image_d3c28fe9.png` (`X = 0.25..4.25, Z = 25.45..40.55`)
  // =========================================================================
  const stZ0 = 25.45;
  const stZ1 = 40.55;
  const stLen = stZ1 - stZ0; // 15.10 m -> 6 units × 2.51 m each
  const unitD = stLen / 6;
  const westRowX = 1.6; // West storage room front wall (depth 1.35 m)
  const eastRowX = 2.9; // East storage room front wall (depth 1.35 m)
  // Central pedestrian hallway between West & East rows: X = 1.60..2.90 (1.30 m wide, open at Z=25.45!)

  // Light stone/tile floor running down the `انباری` corridor
  addBox(1.36, 0.02, stLen, 2.25, 0.01, (stZ0 + stZ1) / 2, mats.travertineFloor, false, true);
  // Solid outer East wall separating `انباری` rooms from parked cars `P13–P15`, `P19–P21`
  addBox(0.22, H, stLen, 4.25, H / 2, (stZ0 + stZ1) / 2, heavyStoneMat);
  addColliderBox(colliders, 4.25, (stZ0 + stZ1) / 2, 0.22, stLen);
  // Header beam + warm banner sign marking the North entrance to `انباری‌ها`
  addBox(4.0, 0.55, 0.24, 2.25, H - 0.275, stZ0, heavyStoneDarkMat);
  const stBannerMat = makeTextMat('انباری‌ها · STORAGE', '۱۲ واحد اختصاصی  (S-01 — S-12)', '#181c22', '#f0be28', '#e5e7eb', 512, 92);
  const stBanner = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.5), stBannerMat);
  stBanner.position.set(2.25, 2.52, stZ0 - 0.14);
  stBanner.rotation.y = Math.PI;
  group.add(stBanner);

  // Build 6 rooms along West row (S-01..S-06) + 6 rooms along East row (S-07..S-12)
  for (const side of ['W', 'E'] as const) {
    const isWest = side === 'W';
    const frontX = isWest ? westRowX : eastRowX;
    const roomCx = isWest ? 0.92 : 3.58;
    const doorRot = isWest ? Math.PI / 2 : -Math.PI / 2;

    for (let i = 0; i < 6; i++) {
      const num = isWest ? i + 1 : i + 7;
      const zMid = stZ0 + i * unitD + unitD / 2;
      const zWall = stZ0 + i * unitD;

      // Cross divider wall between storage rooms
      if (i > 0) {
        addBox(1.36, H, 0.1, roomCx, H / 2, zWall, mats.garageWall);
      }

      // Front wall framing left/right of 0.85 m doorway
      addBox(0.1, H, (unitD - 0.86) / 2, frontX, H / 2, zMid - 0.43 - (unitD - 0.86) / 4, mats.garageWall);
      addBox(0.1, H, (unitD - 0.86) / 2, frontX, H / 2, zMid + 0.43 + (unitD - 0.86) / 4, mats.garageWall);
      addBox(0.12, H - 2.15, 0.92, frontX, 2.15 + (H - 2.15) / 2, zMid, mats.garageWall);

      const leaveOpen = num === 2 || num === 8;
      if (leaveOpen) {
        // Propped-open steel storage door showing metal shelves & boxes inside
        const dg = new THREE.Group();
        dg.position.set(frontX, 0, zMid - 0.42);
        dg.rotation.y = isWest ? -0.9 : 0.9;
        const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.08, 0.84), mats.storageDoor);
        leaf.position.set(0, 1.04, 0.42);
        dg.add(leaf);
        group.add(dg);

        // Interior slatted shelf + boxes
        const sx = isWest ? 0.55 : 3.92;
        addBox(0.42, 0.03, 1.4, sx, 0.6, zMid, mats.darkMetal, false, false);
        addBox(0.42, 0.03, 1.4, sx, 1.2, zMid, mats.darkMetal, false, false);
        addBox(0.32, 0.34, 0.42, sx, 0.78, zMid - 0.3, mats.lightOak, false, false);
        addBox(0.34, 0.28, 0.36, sx, 0.75, zMid + 0.32, mats.cabinetTaupe, false, false);
        addBox(0.32, 0.3, 0.4, sx, 1.36, zMid, mats.lightOak, false, false);
      } else {
        addBox(0.05, 2.08, 0.84, frontX, 1.04, zMid, mats.storageDoor, false, true);
        addBox(0.08, 0.18, 0.04, frontX + (isWest ? 0.05 : -0.05), 1.02, zMid + 0.32, mats.chrome, false, false);
      }

      // Solid collider closing storage unit interiors (walk comfortably down 1.30 m corridor!)
      addColliderBox(colliders, roomCx, zMid, 1.32, unitD - 0.04);

      // Door number plaque
      const pMat = makeTextMat(`انباری ${num}`, `S-${String(num).padStart(2, '0')}`, '#181c22', '#ffffff', '#f0be28', 224, 80);
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.19), pMat);
      pl.position.set(frontX + (isWest ? 0.075 : -0.075), 2.34, zMid);
      pl.rotation.y = doorRot;
      group.add(pl);
    }
  }

  // Warm overhead linear LEDs down the `انباری` pedestrian hallway
  for (const lz of [27.5, 32.5, 37.5]) {
    addBox(0.16, 0.04, 1.8, 2.25, H - 0.06, lz, mats.darkMetal, false, false);
    addBox(0.1, 0.03, 1.7, 2.25, H - 0.08, lz, mats.emissiveWarm, false, false);
  }

  // =========================================================================
  // 5. YELLOW 45×45 cm CAD STRUCTURAL COLUMNS (`A–E × 1–8`) + HAZARD STRIPES
  // =========================================================================
  const columns: ReadonlyArray<[number, number, string, boolean]> = [
    // Row 1
    [0.32, 0.38, 'A-1', false],
    [8.32, 0.38, 'B-1', true],
    [14.35, 0.38, 'C-1', false],
    [18.92, 0.38, 'E-1', false],
    // Row 2
    [0.32, 4.06, 'A-2', false],
    [8.32, 4.06, 'B-2', true],
    [10.92, 4.06, 'C-2', true],
    [18.92, 4.06, 'E-2', false],
    // Row 3 (Elevator Core line)
    [0.32, 12.36, 'A-3', false],
    [8.32, 12.36, 'B-3', true],
    [10.92, 12.36, 'C-3', true],
    [18.92, 12.36, 'E-3', false],
    // Row 4
    [0.32, 17.1, 'A-4', false],
    [8.32, 17.1, 'B-4', true],
    [18.92, 17.1, 'E-4', false],
    // Row 5 / 6 (Tower <-> 302 m² Extension joint)
    [0.32, 24.95, 'A-5', false],
    [4.25, 25.15, 'S-5', true],
    [8.85, 25.15, 'B-5', true],
    [14.15, 25.15, 'C-5', true],
    [18.92, 25.15, 'E-5', false],
    // Row 7
    [0.32, 33.0, 'A-7', false],
    [4.25, 33.0, 'S-7', true],
    [8.85, 33.0, 'B-7', true],
    [14.15, 33.0, 'C-7', true],
    [18.92, 33.0, 'E-7', false],
    // Row 8
    [0.32, 40.55, 'A-8', false],
    [4.25, 40.55, 'S-8', false],
    [8.85, 40.55, 'B-8', false],
    [14.15, 40.55, 'C-8', false],
    [18.92, 40.55, 'E-8', false],
  ];

  const colTagGeo = new THREE.PlaneGeometry(0.28, 0.096);
  for (const [cx, cz, label, interior] of columns) {
    addBox(0.45, H - 0.01, 0.45, cx, (H - 0.01) / 2, cz, mats.columnYellow, false, true);
    addBox(0.48, 0.09, 0.48, cx, 0.045, cz, mats.darkMetal, false, false);
    if (interior) {
      addBox(0.466, 1.15, 0.466, cx, 0.66, cz, hazardMat, false, false);
    }
    const tagMat = makeColumnTagMat(label, 45);
    const fd = 0.236;
    for (const [fx, fz, rotY] of [
      [0, fd, 0],
      [0, -fd, Math.PI],
      [fd, 0, Math.PI / 2],
      [-fd, 0, -Math.PI / 2],
    ] as ReadonlyArray<[number, number, number]>) {
      const m = new THREE.Mesh(colTagGeo, tagMat);
      m.position.set(cx + fx, 2.02, cz + fz);
      m.rotation.y = rotY;
      group.add(m);
    }
    addColliderBox(colliders, cx, cz, 0.45, 0.45);
  }

  // =========================================================================
  // 6. EXACT 24 PARKING STALLS (`P01–P24`) MATCHING `image_d3c28fe9.png`!
  // =========================================================================
  const carMats = [mats.carWhite, mats.carSilver, mats.carCharcoal, mats.carNavy, mats.carSage];

  const addParkedCar = (x: number, z: number, rotY: number, bodyMat: THREE.Material) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.54, 4.1), bodyMat);
    body.position.y = 0.55;
    g.add(body);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.46, 2.1), bodyMat);
    cabin.position.set(0, 1.03, -0.16);
    g.add(cabin);
    const wb = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.32, 1.92), mats.tvScreen);
    wb.position.set(0, 1.0, -0.16);
    g.add(wb);
    const fg = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.34, 0.06), mats.tvScreen);
    fg.position.set(0, 1.0, 0.88);
    fg.rotation.x = -0.34;
    g.add(fg);
    const rg = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.32, 0.06), mats.tvScreen);
    rg.position.set(0, 1.0, -1.2);
    rg.rotation.x = 0.34;
    g.add(rg);
    const wGeo = new THREE.CylinderGeometry(0.31, 0.31, 0.22, 12);
    wGeo.rotateZ(Math.PI / 2);
    const rGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.24, 10);
    rGeo.rotateZ(Math.PI / 2);
    for (const [wx, wz] of [
      [-0.84, 1.24],
      [0.84, 1.24],
      [-0.84, -1.24],
      [0.84, -1.24],
    ]) {
      const tire = new THREE.Mesh(wGeo, mats.tireRubber);
      tire.position.set(wx, 0.31, wz);
      g.add(tire);
      const rim = new THREE.Mesh(rGeo, mats.chrome);
      rim.position.set(wx, 0.31, wz);
      g.add(rim);
    }
    for (const hx of [-0.6, 0.6]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.05), mats.emissiveCool);
      hl.position.set(hx, 0.6, 2.05);
      g.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.05), fireRedMat);
      tl.position.set(hx, 0.66, -2.05);
      g.add(tl);
    }
    group.add(g);
    const isEW = Math.abs(Math.sin(rotY)) > 0.7;
    addColliderBox(colliders, x, z, isEW ? 4.18 : 1.84, isEW ? 1.84 : 4.18);
  };

  type Stall = { id: string; x: number; z: number; rotY: number; w: number; l: number; car?: number };
  const stalls: Stall[] = [
    // A. North-West 3 vertical cars (Bay 2–3, facing South)
    { id: 'P01', x: 1.75, z: 9.35, rotY: 0, w: 2.24, l: 4.7, car: 0 },
    { id: 'P02', x: 4.15, z: 9.35, rotY: 0, w: 2.24, l: 4.7 },
    { id: 'P03', x: 6.55, z: 9.35, rotY: 0, w: 2.24, l: 4.7, car: 2 },

    // B. North-East 1 vertical car between stairwell & ramp
    { id: 'P04', x: 13.05, z: 5.75, rotY: 0, w: 2.32, l: 4.75, car: 1 },

    // C. Bay 4–5 West: 1 vertical car against West wall + 3 horizontal cars facing East
    { id: 'P05', x: 2.05, z: 20.95, rotY: 0, w: 2.32, l: 4.8, car: 3 },
    { id: 'P06', x: 6.62, z: 18.6, rotY: Math.PI / 2, w: 2.22, l: 4.6, car: 4 },
    { id: 'P07', x: 6.62, z: 21.0, rotY: Math.PI / 2, w: 2.22, l: 4.6 },
    { id: 'P08', x: 6.62, z: 23.4, rotY: Math.PI / 2, w: 2.22, l: 4.6, car: 0 },

    // D. Bay 3–5 East: 1 horizontal car (Bay 3–4) + 3 horizontal cars (Bay 4–5) facing West
    { id: 'P09', x: 16.55, z: 15.65, rotY: -Math.PI / 2, w: 2.22, l: 4.6 },
    { id: 'P10', x: 16.55, z: 18.6, rotY: -Math.PI / 2, w: 2.22, l: 4.6, car: 2 },
    { id: 'P11', x: 16.55, z: 21.0, rotY: -Math.PI / 2, w: 2.22, l: 4.6 },
    { id: 'P12', x: 16.55, z: 23.4, rotY: -Math.PI / 2, w: 2.22, l: 4.6, car: 1 },

    // E. South Extension Bay 6–7 (`AREA=302 M2`): 3 West + 3 East horizontal cars
    { id: 'P13', x: 6.62, z: 26.9, rotY: Math.PI / 2, w: 2.22, l: 4.6 },
    { id: 'P14', x: 6.62, z: 29.2, rotY: Math.PI / 2, w: 2.22, l: 4.6, car: 3 },
    { id: 'P15', x: 6.62, z: 31.5, rotY: Math.PI / 2, w: 2.22, l: 4.6 },
    { id: 'P16', x: 16.55, z: 26.9, rotY: -Math.PI / 2, w: 2.22, l: 4.6, car: 0 },
    { id: 'P17', x: 16.55, z: 29.2, rotY: -Math.PI / 2, w: 2.22, l: 4.6 },
    { id: 'P18', x: 16.55, z: 31.5, rotY: -Math.PI / 2, w: 2.22, l: 4.6, car: 4 },

    // F. South Extension Bay 7–8 (`AREA=302 M2`): 3 West + 3 East horizontal cars
    { id: 'P19', x: 6.62, z: 34.45, rotY: Math.PI / 2, w: 2.22, l: 4.6, car: 1 },
    { id: 'P20', x: 6.62, z: 36.8, rotY: Math.PI / 2, w: 2.22, l: 4.6 },
    { id: 'P21', x: 6.62, z: 39.15, rotY: Math.PI / 2, w: 2.22, l: 4.6 },
    { id: 'P22', x: 16.55, z: 34.45, rotY: -Math.PI / 2, w: 2.22, l: 4.6 },
    { id: 'P23', x: 16.55, z: 36.8, rotY: -Math.PI / 2, w: 2.22, l: 4.6, car: 2 },
    { id: 'P24', x: 16.55, z: 39.15, rotY: -Math.PI / 2, w: 2.22, l: 4.6, car: 3 },
  ];

  for (const s of stalls) {
    const sg = new THREE.Group();
    sg.position.set(s.x, 0, s.z);
    sg.rotation.y = s.rotY;

    const lineL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.014, s.l), mats.garageLineWhite);
    lineL.position.set(-s.w / 2, 0.008, 0);
    sg.add(lineL);
    const lineR = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.014, s.l), mats.garageLineWhite);
    lineR.position.set(s.w / 2, 0.008, 0);
    sg.add(lineR);
    const lineBack = new THREE.Mesh(new THREE.BoxGeometry(s.w + 0.09, 0.014, 0.09), mats.garageLineWhite);
    lineBack.position.set(0, 0.008, -s.l / 2);
    sg.add(lineBack);

    const stopBar = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.095, 0.14), mats.garageLineYellow);
    stopBar.position.set(0, 0.048, -s.l / 2 + 0.78);
    sg.add(stopBar);

    const numBg = s.z > EXT_Z ? '#62686f' : '#7a8086';
    const numMat = makeTextMat(s.id, '', numBg, '#f0f2f4', '#f0be28', 160, 96, true);
    const numPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.52), numMat);
    numPlane.rotation.x = -Math.PI / 2;
    numPlane.position.set(0, 0.015, s.l / 2 - 0.58);
    sg.add(numPlane);

    group.add(sg);
    if (s.car !== undefined) {
      addParkedCar(s.x, s.z, s.rotY, carMats[s.car % carMats.length]);
    }
  }

  // =========================================================================
  // 7. OVERHEAD HVAC DUCTS, CABLE TRAYS & LINEAR LED TUBE FIXTURES
  // =========================================================================
  addBox(0.58, 0.28, 30.0, 12.85, H - 0.22, 25.0, galvMat, false, false);
  addBox(0.32, 0.08, 30.0, 9.55, H - 0.16, 25.0, galvMat, false, false);

  for (const lz of [15.0, 20.0, 26.8, 31.8, 36.8]) {
    addBox(0.16, 0.04, 2.2, 11.55, H - 0.07, lz, mats.darkMetal, false, false);
    addBox(0.11, 0.03, 2.1, 11.55, H - 0.09, lz, mats.emissiveCool, false, false);
  }
  for (const [lx, lz] of [
    [4.4, 5.2],
    [13.0, 10.6],
    [6.6, 15.0],
    [16.5, 11.2],
    [6.6, 21.0],
    [16.5, 21.0],
    [6.6, 30.0],
    [16.5, 30.0],
    [6.6, 37.5],
    [16.5, 37.5],
  ]) {
    addBox(2.0, 0.04, 0.16, lx, H - 0.07, lz, mats.darkMetal, false, false);
    addBox(1.9, 0.03, 0.11, lx, H - 0.09, lz, mats.emissiveCool, false, false);
  }

  if (isSoftwareGl) {
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).castShadow = false;
        (obj as THREE.Mesh).receiveShadow = false;
      }
    });
  }

  const batchedGroup = batchStaticMeshes(group);

  return {
    group: batchedGroup,
    colliders,
    // Spawn on the East stone elevator apron facing West directly into the open double-sided heavy stone elevator!
    spawnPosition: new THREE.Vector3(12.2, 1.65, 11.25),
    spawnYaw: Math.PI / 2,
    bounds: { minX: 0.49, maxX: W - 0.49, minZ: 0.49, maxZ: D - 0.49 },
  };
}
