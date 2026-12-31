/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { batchStaticMeshes } from './batchStatic';
import { MaterialLibrary } from './materials';
import { TextureSet } from './textures';
import {
  Collider,
  addColliderBox,
  createArmchair,
  createBed,
  createCoffeeTable,
  createCompactFridge,
  createDeskAndChair,
  createDiningSet,
  createDownlight,
  createFireStairDoor,
  createFramedArt,
  createFridge,
  createIranianToilet,
  createKitchenRun,
  createOpenDoor,
  createPendantLight,
  createPlant,
  createPouf,
  createShoeCoatUnit,
  createShowerEnclosure,
  createSideTable,
  createSofa,
  createTVUnit,
  createVanitySink,
  createWardrobe,
  createWesternToilet,
} from './furniture';

const H = 3.0; // Standard ceiling height (m)
const DOOR_H = 2.18;
const WIN_SILL = 0.85;
const WIN_TOP = 2.4;

/** Opening interval along a wall: [start, end, bottomY, topY, hasGlass?] */
type Opening = {
  a: number;
  b: number;
  bottom: number;
  top: number;
  kind: 'door' | 'arch' | 'window' | 'slider';
  glassMat?: THREE.Material;
  frame?: boolean;
};

export interface BuiltFloor {
  group: THREE.Group;
  colliders: Collider[];
  spawnPosition: THREE.Vector3;
  spawnYaw: number;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

export function buildTypicalFloor(
  mats: MaterialLibrary,
  tex: TextureSet,
  isSoftwareGl: boolean,
  isMobile = false
): BuiltFloor {
  const group = new THREE.Group();
  const colliders: Collider[] = [];

  // --- HELPER: solid wall box + optional baseboard + collider ---
  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    collide = false,
    castShadow = true
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    group.add(mesh);
    if (collide) {
      colliders.push({
        minX: x - w * 0.5,
        maxX: x + w * 0.5,
        minZ: z - d * 0.5,
        maxZ: z + d * 0.5,
      });
    }
    return mesh;
  };

  const addBaseboardX = (x1: number, x2: number, z: number, thick: number) => {
    const len = x2 - x1;
    if (len < 0.08) return;
    addBox(len, 0.1, thick + 0.025, (x1 + x2) / 2, 0.05, z, mats.baseboard, false, false);
  };

  const addBaseboardZ = (z1: number, z2: number, x: number, thick: number) => {
    const len = z2 - z1;
    if (len < 0.08) return;
    addBox(thick + 0.025, 0.1, len, x, 0.05, (z1 + z2) / 2, mats.baseboard, false, false);
  };

  /** Wall running East-West along Z with cleanly sliced openings (doors, arches, windows, sliders) */
  const wallX = (
    x1: number,
    x2: number,
    z: number,
    thick: number,
    openings: Opening[] = [],
    mat: THREE.Material = mats.wall,
    withBaseboard = true
  ) => {
    const sorted = [...openings].sort((o1, o2) => o1.a - o2.a);
    let cursor = x1;
    for (const op of sorted) {
      const a = Math.max(op.a, x1);
      const b = Math.min(op.b, x2);
      if (a > cursor + 0.01) {
        const len = a - cursor;
        addBox(len, H, thick, cursor + len / 2, H / 2, z, mat, true, true);
        if (withBaseboard) addBaseboardX(cursor, a, z, thick);
      }
      // Sill below window
      if (op.bottom > 0.02) {
        addBox(b - a, op.bottom, thick, (a + b) / 2, op.bottom / 2, z, mat, true, true);
        if (withBaseboard) addBaseboardX(a, b, z, thick);
      }
      // Lintel above opening
      if (op.top < H - 0.02) {
        const lh = H - op.top;
        addBox(b - a, lh, thick, (a + b) / 2, op.top + lh / 2, z, mat, false, true);
      }
      // Optional window glass & mullions
      if (op.kind === 'window') {
        const wh = op.top - op.bottom;
        const wc = (a + b) / 2;
        const wy = op.bottom + wh / 2;
        addBox(b - a, wh, 0.02, wc, wy, z, op.glassMat ?? mats.glass, true, false);
        addBox(b - a, 0.05, 0.09, wc, op.bottom + 0.025, z, mats.darkMetal, false, false);
        addBox(b - a, 0.05, 0.09, wc, op.top - 0.025, z, mats.darkMetal, false, false);
        addBox(0.05, wh, 0.09, a + 0.025, wy, z, mats.darkMetal, false, false);
        addBox(0.05, wh, 0.09, b - 0.025, wy, z, mats.darkMetal, false, false);
        if (b - a > 1.3) {
          addBox(0.04, wh, 0.07, wc, wy, z, mats.darkMetal, false, false);
        }
      } else if (op.kind === 'slider') {
        // Wide sliding balcony glass door: half open so player walks straight out!
        const sw = b - a;
        const half = sw * 0.48;
        const wh = op.top - op.bottom;
        const wy = op.bottom + wh / 2;
        // Fixed glass panel on left half
        addBox(half, wh, 0.025, a + half / 2, wy, z, mats.glass, true, false);
        addBox(half, 0.05, 0.08, a + half / 2, op.bottom + 0.025, z, mats.darkMetal, false, false);
        addBox(half, 0.05, 0.08, a + half / 2, op.top - 0.025, z, mats.darkMetal, false, false);
        addBox(0.05, wh, 0.08, a + 0.025, wy, z, mats.darkMetal, false, false);
        addBox(0.05, wh, 0.08, a + half - 0.025, wy, z, mats.darkMetal, false, false);
        // Track rail at top & threshold (recessed 5mm inside opening so never coplanar with lintel)
        addBox(sw - 0.02, 0.04, 0.1, (a + b) / 2, op.top - 0.026, z, mats.darkMetal, false, false);
        addBox(sw - 0.02, 0.025, 0.12, (a + b) / 2, 0.014, z, mats.darkMetal, false, false);
        // Second panel tucked slightly open behind left panel (visual only)
        addBox(half * 0.92, wh - 0.06, 0.02, a + half * 0.56, wy, z + 0.055, mats.glass, false, false);
      }
      cursor = b;
    }
    if (cursor < x2 - 0.01) {
      const len = x2 - cursor;
      addBox(len, H, thick, cursor + len / 2, H / 2, z, mat, true, true);
      if (withBaseboard) addBaseboardX(cursor, x2, z, thick);
    }
  };

  /** Wall running North-South along X with cleanly sliced openings */
  const wallZ = (
    z1: number,
    z2: number,
    x: number,
    thick: number,
    openings: Opening[] = [],
    mat: THREE.Material = mats.wall,
    withBaseboard = true
  ) => {
    const sorted = [...openings].sort((o1, o2) => o1.a - o2.a);
    let cursor = z1;
    for (const op of sorted) {
      const a = Math.max(op.a, z1);
      const b = Math.min(op.b, z2);
      if (a > cursor + 0.01) {
        const len = a - cursor;
        addBox(thick, H, len, x, H / 2, cursor + len / 2, mat, true, true);
        if (withBaseboard) addBaseboardZ(cursor, a, x, thick);
      }
      if (op.bottom > 0.02) {
        addBox(thick, op.bottom, b - a, x, op.bottom / 2, (a + b) / 2, mat, true, true);
        if (withBaseboard) addBaseboardZ(a, b, x, thick);
      }
      if (op.top < H - 0.02) {
        const lh = H - op.top;
        addBox(thick, lh, b - a, x, op.top + lh / 2, (a + b) / 2, mat, false, true);
      }
      if (op.kind === 'window') {
        const wh = op.top - op.bottom;
        const wc = (a + b) / 2;
        const wy = op.bottom + wh / 2;
        addBox(0.02, wh, b - a, x, wy, wc, op.glassMat ?? mats.glass, true, false);
        addBox(0.09, 0.05, b - a, x, op.bottom + 0.025, wc, mats.darkMetal, false, false);
        addBox(0.09, 0.05, b - a, x, op.top - 0.025, wc, mats.darkMetal, false, false);
        addBox(0.09, wh, 0.05, x, wy, a + 0.025, mats.darkMetal, false, false);
        addBox(0.09, wh, 0.05, x, wy, b - 0.025, mats.darkMetal, false, false);
        if (b - a > 1.3) {
          addBox(0.07, wh, 0.04, x, wy, wc, mats.darkMetal, false, false);
        }
      } else if (op.kind === 'slider') {
        const sw = b - a;
        const half = sw * 0.48;
        const wh = op.top - op.bottom;
        const wy = op.bottom + wh / 2;
        addBox(0.025, wh, half, x, wy, a + half / 2, mats.glass, true, false);
        addBox(0.08, 0.05, half, x, op.bottom + 0.025, a + half / 2, mats.darkMetal, false, false);
        addBox(0.08, 0.05, half, x, op.top - 0.025, a + half / 2, mats.darkMetal, false, false);
        addBox(0.08, wh, 0.05, x, wy, a + 0.025, mats.darkMetal, false, false);
        addBox(0.08, wh, 0.05, x, wy, a + half - 0.025, mats.darkMetal, false, false);
        addBox(0.1, 0.04, sw - 0.02, x, op.top - 0.026, (a + b) / 2, mats.darkMetal, false, false);
        addBox(0.12, 0.025, sw - 0.02, x, 0.014, (a + b) / 2, mats.darkMetal, false, false);
        addBox(0.02, wh - 0.06, half * 0.92, x + 0.055, wy, a + half * 0.56, mats.glass, false, false);
      }
      cursor = b;
    }
    if (cursor < z2 - 0.01) {
      const len = z2 - cursor;
      addBox(thick, H, len, x, H / 2, cursor + len / 2, mat, true, true);
      if (withBaseboard) addBaseboardZ(cursor, z2, x, thick);
    }
  };

  /** Floor patch with slight Y offset to prevent z-fighting */
  const addFloor = (
    x1: number,
    x2: number,
    z1: number,
    z2: number,
    mat: THREE.Material,
    y = 0.005
  ) => {
    const w = x2 - x1;
    const d = z2 - z1;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
    mesh.receiveShadow = true;
    group.add(mesh);
  };

  /** Ceiling patch with optional recessed downlight grid */
  const addCeiling = (x1: number, x2: number, z1: number, z2: number, y = H) => {
    const w = x2 - x1;
    const d = z2 - z1;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mats.ceiling);
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
    mesh.receiveShadow = false;
    group.add(mesh);
  };

  /** Place a glass balustrade railing along X or Z with collider */
  const addRailingX = (x1: number, x2: number, z: number) => {
    const len = x2 - x1;
    const cx = (x1 + x2) / 2;
    addBox(len, 1.02, 0.03, cx, 0.56, z, mats.glassRailing, true, false);
    addBox(len, 0.045, 0.06, cx, 1.09, z, mats.darkMetal, false, false);
    addBox(len, 0.06, 0.08, cx, 0.03, z, mats.darkMetal, false, false);
    const posts = Math.max(2, Math.round(len / 1.4));
    for (let i = 0; i <= posts; i++) {
      const px = x1 + (len / posts) * i;
      addBox(0.045, 1.08, 0.045, px, 0.54, z, mats.darkMetal, false, false);
    }
  };

  const addRailingZ = (z1: number, z2: number, x: number) => {
    const len = z2 - z1;
    const cz = (z1 + z2) / 2;
    addBox(0.03, 1.02, len, x, 0.56, cz, mats.glassRailing, true, false);
    addBox(0.06, 0.045, len, x, 1.09, cz, mats.darkMetal, false, false);
    addBox(0.08, 0.06, len, x, 0.03, cz, mats.darkMetal, false, false);
    const posts = Math.max(2, Math.round(len / 1.4));
    for (let i = 0; i <= posts; i++) {
      const pz = z1 + (len / posts) * i;
      addBox(0.045, 1.08, 0.045, x, 0.54, pz, mats.darkMetal, false, false);
    }
  };

  /** Rely on the bright balanced global lighting rig + IBL instead of dozens of per-room PointLights */
  const addSoftLight = (_x: number, _y: number, _z: number, _intensity: number, _dist: number, _color = 0xfff0d8) => {
    void isMobile;
  };

  /** Place an open hinged modern door cleanly inside a wall gap */
  const placeDoorX = (cx: number, z: number, width: number, swingSide: 1 | -1, swingDir: 1 | -1) => {
    const door = createOpenDoor(mats, width, DOOR_H, swingSide, swingDir);
    door.position.set(cx, 0, z);
    group.add(door);
  };

  const placeDoorZ = (x: number, cz: number, width: number, swingSide: 1 | -1, swingDir: 1 | -1) => {
    const door = createOpenDoor(mats, width, DOOR_H, swingSide, swingDir);
    door.position.set(x, 0, cz);
    door.rotation.y = Math.PI / 2;
    group.add(door);
  };

  /** Sleek dark-walnut portal frame wrapped proud past wall faces (zero z-fighting!) */
  const addArchTrimZ = (x: number, z1: number, z2: number, topY = 2.28) => {
    const w = z2 - z1;
    // Inner wrapped jamb depth 0.22m clears 0.12-0.20m walls cleanly
    addBox(0.22, topY - 0.01, 0.055, x, (topY - 0.01) / 2, z1 + 0.028, mats.walnut, false, false);
    addBox(0.22, topY - 0.01, 0.055, x, (topY - 0.01) / 2, z2 - 0.028, mats.walnut, false, false);
    addBox(0.22, 0.06, w + 0.02, x, topY - 0.025, (z1 + z2) / 2, mats.walnut, false, false);
    // Proud outer architrave casing trim overlapping wall face edges
    addBox(0.242, topY + 0.04, 0.052, x, (topY + 0.04) / 2, z1 - 0.008, mats.walnut, false, false);
    addBox(0.242, topY + 0.04, 0.052, x, (topY + 0.04) / 2, z2 + 0.008, mats.walnut, false, false);
    addBox(0.246, 0.058, w + 0.12, x, topY + 0.025, (z1 + z2) / 2, mats.walnut, false, false);
  };

  /** Line bathroom walls with ceramic wall tiles */
  const addBathTileLining = (x1: number, x2: number, z1: number, z2: number, skipSide: 'N' | 'S' | 'E' | 'W') => {
    const t = 0.015;
    if (skipSide !== 'N') addBox(x2 - x1 - 0.02, 2.4, t, (x1 + x2) / 2, 1.2, z1 + 0.01, mats.bathWall, false, false);
    if (skipSide !== 'S') addBox(x2 - x1 - 0.02, 2.4, t, (x1 + x2) / 2, 1.2, z2 - 0.01, mats.bathWall, false, false);
    if (skipSide !== 'W') addBox(t, 2.4, z2 - z1 - 0.02, x1 + 0.01, 1.2, (z1 + z2) / 2, mats.bathWall, false, false);
    if (skipSide !== 'E') addBox(t, 2.4, z2 - z1 - 0.02, x2 - 0.01, 1.2, (z1 + z2) / 2, mats.bathWall, false, false);
  };

  // =========================================================================
  // 0. EXTERIOR CONTEXT (sky horizon ground plane far below typical floor)
  // =========================================================================
  const groundMat = new THREE.MeshStandardMaterial({ color: 0xc8c4ba, roughness: 0.95 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(9.6, -12.0, 12.5);
  group.add(ground);

  // Subtle exterior facade skirt below slab so balconies look mounted on a real building
  addBox(19.6, 12.0, 25.5, 9.62, -6.15, 12.575, mats.voidWall, false, false);

  // Structural concrete floor slab (under interior — skip holes under Light Wells)
  // Left wing slab
  addBox(3.3, 0.25, 25.15, 1.65, -0.125, 12.575, mats.wall, false, false);
  // Right wing slab
  addBox(3.3, 0.25, 25.15, 17.59, -0.125, 12.575, mats.wall, false, false);
  // North middle slab split around the true open Stairwell Shaft (X=8.37..10.87, Z=3.55..7.45)!
  addBox(5.15, 0.25, 8.75, 5.795, -0.125, 4.375, mats.wall, false, false); // Under Unit 1
  addBox(5.15, 0.25, 8.75, 13.445, -0.125, 4.375, mats.wall, false, false); // Under Unit 2
  addBox(2.5, 0.25, 3.55, 9.62, -0.125, 1.775, mats.wall, false, false); // Under Unit 2 Kitchen
  addBox(2.5, 0.25, 1.3, 9.62, -0.125, 8.1, mats.wall, false, false); // Staircase ground landing slab
  // South middle slab (south of voids)
  addBox(12.8, 0.25, 12.5, 9.62, -0.125, 18.92, mats.wall, false, false);
  // Central core & side corridors slab (between voids)
  addBox(6.75, 0.25, 4.1, 9.62, -0.125, 10.7, mats.wall, false, false);

  // =========================================================================
  // 1. FLOOR FINISHES & CEILINGS (Exact Room-by-Room)
  // =========================================================================
  // Central Core, Elevator Lobby & Both Common Corridors — Polished Marble
  addFloor(6.25, 12.99, 8.7, 12.7, mats.marbleFloor, 0.008);
  addCeiling(6.25, 12.99, 8.7, 12.7);
  // Staircase ground landing stone ONLY (shaft Z=3.55..7.45 remains open up & down!)
  addFloor(8.35, 10.9, 7.45, 8.7, mats.stairStone, 0.011);
  // Upper-floor landing slab soffit above staircase entrance + full stairwell ceiling above next floor
  addBox(2.54, 0.22, 1.25, 9.62, H + 0.11, 8.075, mats.wall, false, true);
  addCeiling(8.2, 11.0, 3.5, 8.7, 5.2);

  // Unit 1 (NW, 85 m²) Floors
  addFloor(0.2, 3.2, 0.9, 10.8, mats.oakFloor, 0.008); // West bedroom wing + corridor
  addFloor(0.2, 3.2, 0.2, 0.9, mats.balconyDeck, 0.01); // Small NW balcony
  addFloor(3.2, 8.25, 0.2, 4.95, mats.oakFloor, 0.008); // Living room (4.91 x 5.15)
  addFloor(3.2, 6.8, 4.95, 7.3, mats.travertineFloor, 0.008); // Dining + upper kitchen
  addFloor(3.2, 5.55, 7.3, 8.7, mats.travertineFloor, 0.008); // Kitchen south bay (west of foyer wall)
  addFloor(5.55, 8.25, 7.3, 8.7, mats.marbleFloor, 0.01); // Exact 140cm deep enclosed entrance foyer
  addFloor(6.85, 8.17, 5.05, 7.3, mats.bathFloor, 0.014); // U1 Guest WC (north of 140cm foyer)
  addFloor(0.2, 1.9, 4.4, 6.9, mats.bathFloor, 0.014); // U1 Full Bath
  addCeiling(0.2, 8.25, 0.2, 8.7);
  addCeiling(0.2, 3.2, 8.7, 10.8);

  // Unit 2 (NE, 97.38 m²) Floors — Exact CAD 480×147cm balcony, 270cm compact kitchen, 500×550cm living, 170cm foyer!
  addFloor(16.05, 19.04, 0.2, 10.8, mats.oakFloor, 0.008); // East bedroom wing extends full north to outer wall
  addFloor(11.15, 16.05, 0.2, 1.65, mats.balconyDeck, 0.01); // North Balcony (4.80 × 1.47m across living room ONLY)
  addFloor(11.15, 16.05, 1.65, 7.0, mats.oakFloor, 0.008); // Living Room (5.00 × 5.50m)
  addFloor(8.3, 11.15, 0.2, 3.5, mats.travertineFloor, 0.008); // U2 Kitchen (compact 2.70m wide north of stair)
  addFloor(11.0, 14.05, 7.0, 8.7, mats.marbleFloor, 0.008); // Foyer (exact 1.70m deep)
  addFloor(14.05, 16.05, 7.0, 8.65, mats.bathFloor, 0.014); // U2 Guest WC (2.00 × 1.60m)
  addFloor(17.24, 19.04, 4.25, 6.7, mats.bathFloor, 0.014); // U2 Full Bath
  addCeiling(8.3, 19.04, 0.2, 8.7);
  addCeiling(16.05, 19.04, 8.7, 10.8);

  // Unit 3 (SW, 115 m²) Floors
  addFloor(0.2, 3.2, 10.8, 25.05, mats.oakFloor, 0.008); // West master wing
  addFloor(6.25, 8.37, 12.7, 14.95, mats.marbleFloor, 0.008); // Exact 180+40cm × 220cm Foyer
  addFloor(3.2, 6.25, 14.5, 17.6, mats.travertineFloor, 0.008); // Kitchen
  addFloor(6.25, 8.37, 14.95, 17.6, mats.oakFloor, 0.008); // Dining area south of foyer portal
  addFloor(3.2, 8.37, 17.6, 23.6, mats.oakFloor, 0.008); // Living + Dining
  addFloor(3.2, 8.37, 23.6, 25.05, mats.balconyDeck, 0.01); // South Balcony (5.30 x 1.40)
  addFloor(4.3, 6.25, 12.75, 14.4, mats.bathFloor, 0.014); // U3 Guest WC
  addFloor(0.2, 1.9, 14.95, 17.05, mats.bathFloor, 0.014); // U3 North Bath
  addFloor(0.2, 1.9, 17.05, 19.75, mats.bathFloor, 0.014); // U3 South Bath
  addCeiling(0.2, 3.2, 10.8, 25.05);
  addCeiling(3.2, 8.37, 12.7, 23.6);

  // Unit 4 (SE, 148.66 m²) Floors
  addFloor(15.85, 19.04, 10.8, 25.05, mats.oakFloor, 0.008); // East bed + master wing & widened vestibule
  addFloor(12.95, 15.85, 12.7, 15.8, mats.oakFloor, 0.008); // Inner bedroom (2.90m wide)
  addFloor(8.45, 12.95, 12.7, 14.95, mats.marbleFloor, 0.008); // Exact 240+40cm × 220cm Foyer
  addFloor(8.45, 15.99, 14.95, 20.3, mats.oakFloor, 0.008); // Grand Living / Family / Dining (north)
  addFloor(8.45, 13.0, 20.3, 23.05, mats.oakFloor, 0.008); // Formal seating (south-west)
  addFloor(13.0, 15.99, 20.3, 25.05, mats.travertineFloor, 0.008); // Full Kitchen (3.00 × 4.75m extending to south wall!)
  addFloor(8.45, 13.0, 23.05, 25.05, mats.balconyDeck, 0.01); // Exact 4.50 × 2.00m BAL- (only in front of living room!)
  addFloor(8.52, 10.2, 12.75, 14.95, mats.bathFloor, 0.014); // U4 Guest WC (160 × 220cm)
  addFloor(17.34, 19.04, 14.15, 16.55, mats.bathFloor, 0.014); // U4 North Bath
  addFloor(17.34, 19.04, 16.55, 19.25, mats.bathFloor, 0.014); // U4 South Bath
  addCeiling(15.85, 19.04, 10.8, 25.05);
  addCeiling(8.45, 16.05, 12.7, 23.05);
  addCeiling(13.0, 16.05, 23.05, 25.05); // Full ceiling over southern kitchen extension

  // =========================================================================
  // 2. EXTERIOR PERIMETER WALLS & WINDOWS
  // =========================================================================
  // North Exterior Wall (Z = 0.10) — with large panoramic windows & balconies
  wallX(0.0, 19.24, 0.1, 0.2, [
    // Unit 1 small NW balcony opening
    { a: 0.4, b: 2.95, bottom: 0, top: 2.6, kind: 'arch' },
    // Unit 1 living north window
    { a: 3.7, b: 7.6, bottom: 0.4, top: 2.55, kind: 'window' },
    // Unit 2 kitchen north window
    { a: 8.85, b: 10.55, bottom: 1.05, top: 2.45, kind: 'window' },
    // Unit 2 north balcony front open to sky (stops at living room X≈16.00)
    { a: 11.15, b: 15.95, bottom: 0, top: 2.8, kind: 'arch' },
    // Unit 2 NE Bedroom true north exterior window (NO balcony strip!)
    { a: 16.65, b: 18.35, bottom: WIN_SILL, top: WIN_TOP, kind: 'window' },
  ]);
  // North balcony safety railings
  addRailingX(0.2, 3.15, 0.12);
  addRailingX(11.05, 16.05, 0.12);

  // South Exterior Wall (Z = 25.05) — open balconies with railings, kitchen south window, bedroom windows
  wallX(0.0, 19.24, 25.05, 0.2, [
    { a: 0.75, b: 2.45, bottom: WIN_SILL, top: WIN_TOP, kind: 'window' },
    { a: 3.25, b: 8.37, bottom: 0, top: 2.9, kind: 'arch' }, // U3 balcony
    { a: 8.57, b: 13.0, bottom: 0, top: 2.9, kind: 'arch' }, // U4 BAL- (exact 4.50m width!)
    { a: 13.45, b: 15.1, bottom: 1.0, top: 2.45, kind: 'window' }, // U4 Kitchen south exterior window
    { a: 16.65, b: 18.45, bottom: WIN_SILL, top: WIN_TOP, kind: 'window' },
  ]);
  addRailingX(3.25, 8.37, 24.98);
  addRailingX(8.57, 13.0, 24.98);

  // West Exterior Wall (X = 0.10) — bedroom & bath frosted windows
  wallZ(0.0, 25.15, 0.1, 0.2, [
    { a: 1.65, b: 3.05, bottom: WIN_SILL, top: WIN_TOP, kind: 'window' },
    { a: 5.2, b: 6.1, bottom: 1.45, top: 2.35, kind: 'window' },
    { a: 7.9, b: 9.4, bottom: WIN_SILL, top: WIN_TOP, kind: 'window' },
    { a: 11.9, b: 13.4, bottom: WIN_SILL, top: WIN_TOP, kind: 'window' },
    { a: 15.7, b: 16.4, bottom: 1.45, top: 2.35, kind: 'window' },
    { a: 18.1, b: 18.9, bottom: 1.45, top: 2.35, kind: 'window' },
    { a: 21.8, b: 23.8, bottom: WIN_SILL, top: WIN_TOP, kind: 'window' },
  ]);

  // East Exterior Wall (X = 19.14) — bedroom & bath windows
  wallZ(0.0, 25.15, 19.14, 0.2, [
    { a: 1.65, b: 3.15, bottom: WIN_SILL, top: WIN_TOP, kind: 'window' },
    { a: 5.1, b: 6.0, bottom: 1.45, top: 2.35, kind: 'window' },
    { a: 7.8, b: 9.2, bottom: WIN_SILL, top: WIN_TOP, kind: 'window' },
    { a: 11.7, b: 13.1, bottom: WIN_SILL, top: WIN_TOP, kind: 'window' },
    { a: 14.9, b: 15.8, bottom: 1.45, top: 2.35, kind: 'window' },
    { a: 17.4, b: 18.3, bottom: 1.45, top: 2.35, kind: 'window' },
    { a: 21.6, b: 23.6, bottom: WIN_SILL, top: WIN_TOP, kind: 'window' },
  ]);

  // =========================================================================
  // 3. TWO TRUE OPEN LIGHT WELLS ("VOID", 3.00 × 4.00m)
  // =========================================================================
  const buildVoidShaft = (x1: number, x2: number, z1: number, z2: number) => {
    const cx = (x1 + x2) / 2;
    const cz = (z1 + z2) / 2;
    const w = x2 - x1;
    const d = z2 - z1;
    // Vertical shaft walls going down 8m and up 4m open to bright sky above
    addBox(w, 8.0, 0.16, cx, -4.0, z1, mats.voidWall, false, false);
    addBox(w, 8.0, 0.16, cx, -4.0, z2, mats.voidWall, false, false);
    addBox(0.16, 8.0, d, x1, -4.0, cz, mats.voidWall, false, false);
    addBox(0.16, 8.0, d, x2, -4.0, cz, mats.voidWall, false, false);
    // Low parapet rim around shaft top
    addBox(w, 2.2, 0.14, cx, H + 1.1, z1, mats.voidWall, false, false);
    addBox(w, 2.2, 0.14, cx, H + 1.1, z2, mats.voidWall, false, false);
    addBox(0.14, 2.2, d, x1, H + 1.1, cz, mats.voidWall, false, false);
    addBox(0.14, 2.2, d, x2, H + 1.1, cz, mats.voidWall, false, false);
    // Daylight well fill is handled by the global sky hemisphere + directional rig (zero extra shader light loops)
  };
  buildVoidShaft(3.25, 6.25, 8.7, 12.7); // West Void
  buildVoidShaft(12.99, 15.99, 8.7, 12.7); // East Void

  // Void enclosing walls on this floor (with bright daylight overlook windows!)
  wallX(3.25, 6.25, 8.7, 0.14, [{ a: 3.7, b: 5.8, bottom: 0.9, top: 2.4, kind: 'window' }], mats.wall);
  wallX(3.25, 6.25, 12.7, 0.14, [{ a: 4.5, b: 5.9, bottom: 1.45, top: 2.35, kind: 'window' }], mats.wall);
  wallZ(8.7, 12.7, 3.25, 0.14, [{ a: 9.1, b: 10.3, bottom: 0.9, top: 2.4, kind: 'window' }], mats.wall);
  wallZ(8.7, 12.7, 6.25, 0.14, [{ a: 9.7, b: 11.7, bottom: 0.95, top: 2.4, kind: 'window' }], mats.wall);

  wallX(12.99, 15.99, 8.7, 0.14, [{ a: 14.5, b: 15.65, bottom: 1.45, top: 2.35, kind: 'window' }], mats.wall);
  wallX(12.99, 15.99, 12.7, 0.14, [{ a: 13.5, b: 15.4, bottom: 0.9, top: 2.4, kind: 'window' }], mats.wall);
  wallZ(8.7, 12.7, 12.99, 0.14, [{ a: 9.7, b: 11.7, bottom: 0.95, top: 2.4, kind: 'window' }], mats.wall);
  wallZ(8.7, 12.7, 15.99, 0.14, [{ a: 11.1, b: 12.3, bottom: 0.9, top: 2.4, kind: 'window' }], mats.wall);

  // =========================================================================
  // 3B. STRUCTURAL COLUMNS ("ستون‌ها" — CAD Standard 45×45 cm, Yellow, Grid A–E × 1–5)
  // =========================================================================
  const createColumnTagMat = (gridLabel: string, sizeCm: number) => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 88;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#181b20';
    ctx.fillRect(0, 0, 256, 88);
    ctx.strokeStyle = '#f0be28';
    ctx.lineWidth = 5;
    ctx.strokeRect(4, 4, 248, 80);
    // Tiny CAD crosshair icon on left
    ctx.strokeStyle = '#f0be28';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(18, 26, 36, 36);
    ctx.beginPath();
    ctx.moveTo(12, 44);
    ctx.lineTo(60, 44);
    ctx.moveTo(36, 20);
    ctx.lineTo(36, 68);
    ctx.stroke();
    // Grid axis + dimension text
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
  };

  const addColumn = (cx: number, cz: number, gridLabel: string, size = 0.45) => {
    const sizeCm = Math.round(size * 100);
    // Main CAD yellow structural concrete shaft
    addBox(size, H - 0.01, size, cx, (H - 0.01) / 2, cz, mats.columnYellow, true, true);
    // Dark technical CAD base plinth & ceiling collar (offset proud to avoid z-fighting)
    addBox(size + 0.03, 0.1, size + 0.03, cx, 0.05, cz, mats.darkMetal, false, false);
    addBox(size + 0.026, 0.045, size + 0.026, cx, H - 0.026, cz, mats.darkMetal, false, false);
    // Crisp vertical dark CAD corner edge lines
    const cornerOff = size / 2 - 0.002;
    for (const [ox, oz] of [
      [-cornerOff, -cornerOff],
      [cornerOff, -cornerOff],
      [-cornerOff, cornerOff],
      [cornerOff, cornerOff],
    ]) {
      addBox(0.016, H - 0.02, 0.016, cx + ox, (H - 0.02) / 2, cz + oz, mats.darkMetal, false, false);
    }
    // Physical CAD grid tag on all 4 faces at clear eye-line height (2.12m)
    const tagMat = createColumnTagMat(gridLabel, sizeCm);
    const tagGeo = new THREE.PlaneGeometry(0.28, 0.096);
    const faceDist = size / 2 + 0.008;
    const tagY = 2.12;
    const faces: ReadonlyArray<[number, number, number]> = [
      [0, faceDist, 0],            // +Z (South)
      [0, -faceDist, Math.PI],     // -Z (North)
      [faceDist, 0, Math.PI / 2],  // +X (East)
      [-faceDist, 0, -Math.PI / 2] // -X (West)
    ];
    for (const [fx, fz, rotY] of faces) {
      const m = new THREE.Mesh(tagGeo, tagMat);
      m.position.set(cx + fx, tagY, cz + fz);
      m.rotation.y = rotY;
      group.add(m);
    }
  };

  const structuralColumns: ReadonlyArray<[number, number, string]> = [
    // Row 1 (North)
    [0.3, 0.9, 'A-1'],      // Unit 1 NW bedroom / balcony
    [8.32, 0.9, 'B-1'],     // Unit 1 ↔ Unit 2 kitchen party wall
    [18.94, 0.9, 'E-1'],    // Unit 2 NE bedroom east wall
    // Row 2 (Mid-North)
    [0.3, 4.4, 'A-2'],      // Unit 1 Full Bath north wall
    [8.32, 3.55, 'B-2'],    // Staircase NW / Unit 2 kitchen SW
    [10.97, 3.55, 'C-2'],   // Staircase NE / Unit 2 kitchen SE
    [18.94, 4.25, 'E-2'],   // Unit 2 Full Bath north wall
    // Row 3 (Central Core South Line)
    [0.3, 12.7, 'A-3'],     // Unit 3 NW Master west wall
    [8.4, 12.7, 'B-3'],     // Elevator SW / Unit 3 foyer NE / Unit 4 Guest WC NW
    [10.97, 12.7, 'C-3'],   // Elevator SE / Unit 4 Guest WC NE / Unit 4 foyer NW
    [18.94, 12.7, 'E-3'],   // Unit 4 NE bedroom east wall
    // Row 4 (Mid-South)
    [0.3, 17.05, 'A-4'],    // Unit 3 bath divider west wall
    [8.45, 17.55, 'B-4'],   // Unit 3 ↔ Unit 4 living party wall
    [18.94, 16.55, 'E-4'],  // Unit 4 bath divider east wall
    // Row 5 (South Facade)
    [0.3, 24.85, 'A-5'],    // Unit 3 SW Master corner
    [8.45, 24.85, 'B-5'],   // Unit 3 ↔ Unit 4 south balcony party wall
    [18.94, 24.85, 'E-5'],  // Unit 4 SE Master corner
  ];
  for (const [colX, colZ, label] of structuralColumns) {
    addColumn(colX, colZ, label);
  }

  // =========================================================================
  // 4. CENTRAL CORE: WALKABLE ELEVATOR, STAIRCASE & BOTH 1.80×4.00m CORRIDORS
  // =========================================================================
  // Structural East/West walls of the Central Core (X = 8.27 and X = 10.97)
  // X = 8.27 starts at Z = 0.20 so Unit 1 (85 m²) & Unit 2 (97.38 m²) are 100% separated by a solid floor-to-ceiling wall!
  // North archways (Z = 8.85..10.35) connect staircase lobby; South openings (Z = 11.00..12.20) are the TWO-SIDED ELEVATOR DOORS!
  wallZ(0.2, 12.7, 8.27, 0.2, [
    { a: 8.85, b: 10.35, bottom: 0, top: 2.55, kind: 'arch' }, // West Staircase Lobby archway
    { a: 11.0, b: 12.2, bottom: 0, top: 2.25, kind: 'arch' }, // WEST Elevator Door (opens into West Common Corridor!)
  ]);
  wallZ(3.5, 12.7, 10.97, 0.2, [
    { a: 8.85, b: 10.35, bottom: 0, top: 2.55, kind: 'arch' }, // East Staircase Lobby archway
    { a: 11.0, b: 12.2, bottom: 0, top: 2.25, kind: 'arch' }, // EAST Elevator Door (opens into East Common Corridor!)
  ]);

  // Helper: physical 3D architectural brass/slate plaque mounted above each apartment entrance door
  const createUnitDoorPlaque = (
    unitTitle: string,
    directionFa: string,
    areaText: string,
    cx: number,
    z: number,
    facingSouth: boolean
  ) => {
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    // Deep slate architectural background
    const bg = ctx.createLinearGradient(0, 0, 768, 256);
    bg.addColorStop(0, '#1e2228');
    bg.addColorStop(0.5, '#15181d');
    bg.addColorStop(1, '#1d2127');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 768, 256);

    // Double brushed-brass frame border
    ctx.strokeStyle = '#d4af68';
    ctx.lineWidth = 8;
    ctx.strokeRect(12, 12, 744, 232);
    ctx.strokeStyle = 'rgba(212, 175, 104, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 24, 720, 208);

    // RTL Persian text rendering
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Top row: Unit number + Persian direction
    ctx.fillStyle = '#e7c98a';
    ctx.font = 'bold 46px Tahoma, Arial, sans-serif';
    ctx.fillText(`${unitTitle}  —  ${directionFa}`, 384, 98);

    // Subtle divider line
    ctx.strokeStyle = 'rgba(212, 175, 104, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(140, 146);
    ctx.lineTo(628, 146);
    ctx.stroke();

    // Bottom row: Exact apartment area
    ctx.direction = 'ltr';
    ctx.fillStyle = '#f5f2eb';
    ctx.font = 'bold 44px Tahoma, Arial, sans-serif';
    ctx.fillText(areaText, 384, 192);

    const plaqueTex = new THREE.CanvasTexture(canvas);
    plaqueTex.colorSpace = THREE.SRGBColorSpace;
    plaqueTex.wrapS = THREE.ClampToEdgeWrapping;
    plaqueTex.wrapT = THREE.ClampToEdgeWrapping;
    plaqueTex.anisotropy = 4;

    const plaqueW = 0.96;
    const plaqueH = 0.32;
    const plaqueY = 2.48;
    const zOffset = facingSouth ? 0.095 : -0.095;

    // Brass backing plate
    addBox(plaqueW + 0.04, plaqueH + 0.04, 0.03, cx, plaqueY, z + zOffset, mats.brass, false, false);

    const faceMat = new THREE.MeshBasicMaterial({ map: plaqueTex });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(plaqueW, plaqueH), faceMat);
    face.position.set(cx, plaqueY, z + zOffset + (facingSouth ? 0.017 : -0.017));
    if (!facingSouth) face.rotation.y = Math.PI;
    group.add(face);
  };

  // West Common Corridor North/South Apartment Entrance Doors
  wallX(6.25, 8.27, 8.7, 0.16, [{ a: 6.75, b: 7.75, bottom: 0, top: DOOR_H, kind: 'door' }]);
  placeDoorX(7.25, 8.7, 1.0, 1, -1); // Unit 1 Entrance Door (East hinge, swings inward North against east wall!)
  createUnitDoorPlaque('واحد ۱', 'شمال غربی', '85 m²  ·  ۸۵ متر مربع', 7.25, 8.7, true);

  wallX(6.25, 8.27, 12.7, 0.16, [{ a: 6.75, b: 7.75, bottom: 0, top: DOOR_H, kind: 'door' }]);
  placeDoorX(7.25, 12.7, 1.0, -1, 1); // Unit 3 Entrance Door (West hinge, swings inward South matching image_5e6d3def.png!)
  createUnitDoorPlaque('واحد ۳', 'جنوب غربی', '115 m²  ·  ۱۱۵ متر مربع', 7.25, 12.7, false);

  // East Common Corridor North/South Apartment Entrance Doors
  wallX(10.97, 12.99, 8.7, 0.16, [{ a: 11.45, b: 12.45, bottom: 0, top: DOOR_H, kind: 'door' }]);
  placeDoorX(11.95, 8.7, 1.0, 1, -1); // Unit 2 Entrance Door (open inward North!)
  createUnitDoorPlaque('واحد ۲', 'شمال شرقی', '97.38 m²  ·  ۹۷.۳۸ متر مربع', 11.95, 8.7, true);

  wallX(10.97, 12.99, 12.7, 0.16, [{ a: 11.45, b: 12.45, bottom: 0, top: DOOR_H, kind: 'door' }]);
  placeDoorX(11.95, 12.7, 1.0, 1, 1); // Unit 4 Entrance Door (East hinge, swings South against 40cm shoe cabinet matching image_b7716174.png!)
  createUnitDoorPlaque('واحد ۴', 'جنوب شرقی', '148.66 m²  ·  ۱۴۸.۶۶ متر مربع', 11.95, 12.7, false);

  // Lobby & Common Corridor recessed ceiling lights + soft warm lighting
  for (const [lx, lz] of [
    [9.62, 9.55],
    [7.27, 9.65],
    [7.27, 11.6],
    [11.97, 9.65],
    [11.97, 11.6],
  ]) {
    group.add(createDownlight(mats, lx, H, lz));
  }
  addSoftLight(9.62, 2.75, 9.55, 2.6, 8, 0xfff3de);
  addSoftLight(7.27, 2.75, 10.7, 2.0, 7, 0xfff3de);
  addSoftLight(11.97, 2.75, 10.7, 2.0, 7, 0xfff3de);

  // Decorative wall art in corridors facing lobby
  const artW = createFramedArt(mats, tex, 0, 0.72, 0.92);
  artW.position.set(6.34, 1.55, 10.7);
  artW.rotation.y = Math.PI / 2;
  group.add(artW);

  // ---- DOUBLE-SIDED WALKABLE ELEVATOR CABIN (200 × 220 cm, Doors open WEST & EAST!) ----
  // Cabin X = 8.62..10.62 (2.00 m W–E), Z = 10.50..12.70 (2.20 m N–S)
  // SOLID North wall (Z = 10.52) & South wall (Z = 12.70) separating elevator from staircase lobby & south core!
  wallX(8.27, 10.97, 10.52, 0.18, []);
  wallX(8.27, 10.97, 12.7, 0.18, []);

  // Continuous dark marble elevator floor spanning both West & East sliding thresholds
  addFloor(8.2, 11.04, 10.56, 12.64, mats.elevatorFloor, 0.018);

  // WEST Sliding Stainless Steel Door Frame & Recessed Jamb Pocket (X = 8.27..8.62)
  addBox(0.36, 2.28, 0.08, 8.45, 1.14, 11.0, mats.brushedSteel, false, true);
  addBox(0.36, 2.28, 0.08, 8.45, 1.14, 12.2, mats.brushedSteel, false, true);
  addBox(0.42, 0.12, 1.28, 8.45, 2.29, 11.6, mats.brushedSteel, false, true);
  // Slid-open stainless leaves tucked into North & South pockets
  addBox(0.04, 2.2, 0.36, 8.58, 1.1, 10.8, mats.brushedSteel, false, false);
  addBox(0.04, 2.2, 0.36, 8.58, 1.1, 12.4, mats.brushedSteel, false, false);
  // Chrome West threshold track
  addBox(0.18, 0.025, 1.24, 8.32, 0.0125, 11.6, mats.chrome, false, false);

  // EAST Sliding Stainless Steel Door Frame & Recessed Jamb Pocket (X = 10.62..10.97)
  addBox(0.36, 2.28, 0.08, 10.79, 1.14, 11.0, mats.brushedSteel, false, true);
  addBox(0.36, 2.28, 0.08, 10.79, 1.14, 12.2, mats.brushedSteel, false, true);
  addBox(0.42, 0.12, 1.28, 10.79, 2.29, 11.6, mats.brushedSteel, false, true);
  // Slid-open stainless leaves tucked into North & South pockets
  addBox(0.04, 2.2, 0.36, 10.66, 1.1, 10.8, mats.brushedSteel, false, false);
  addBox(0.04, 2.2, 0.36, 10.66, 1.1, 12.4, mats.brushedSteel, false, false);
  // Chrome East threshold track
  addBox(0.18, 0.025, 1.24, 10.92, 0.0125, 11.6, mats.chrome, false, false);

  // Exterior Hall Call Panels on BOTH corridors (West Corridor facing -X, East Corridor facing +X)
  const hcWest = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.44, 0.18), mats.hallCall);
  hcWest.position.set(8.15, 1.32, 10.74);
  group.add(hcWest);
  const hcEast = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.44, 0.18), mats.hallCall);
  hcEast.position.set(11.09, 1.32, 10.74);
  group.add(hcEast);

  // Solid brushed steel North & South cabin walls (2.00 m W–E) + walnut lower wainscot + mirrors + chrome handrails
  addBox(2.04, 2.7, 0.06, 9.62, 1.35, 10.62, mats.brushedSteel, true, true);
  addBox(2.04, 2.7, 0.06, 9.62, 1.35, 12.58, mats.brushedSteel, true, true);
  // Walnut lower wainscot panels
  addBox(1.96, 0.72, 0.04, 9.62, 0.56, 10.67, mats.walnut, false, false);
  addBox(1.96, 0.72, 0.04, 9.62, 0.56, 12.53, mats.walnut, false, false);
  // Mirrors on both North & South cabin walls
  addBox(1.24, 1.28, 0.02, 9.62, 1.66, 10.68, mats.mirror, false, false);
  addBox(1.28, 0.03, 0.03, 9.62, 2.31, 10.68, mats.chrome, false, false);
  addBox(1.28, 0.03, 0.03, 9.62, 1.01, 10.68, mats.chrome, false, false);
  addBox(1.24, 1.28, 0.02, 9.62, 1.66, 12.52, mats.mirror, false, false);
  addBox(1.28, 0.03, 0.03, 9.62, 2.31, 12.52, mats.chrome, false, false);
  addBox(1.28, 0.03, 0.03, 9.62, 1.01, 12.52, mats.chrome, false, false);
  // Chrome handrails along both North & South walls
  addBox(1.76, 0.04, 0.04, 9.62, 0.9, 10.76, mats.chrome, false, false);
  addBox(1.76, 0.04, 0.04, 9.62, 0.9, 12.44, mats.chrome, false, false);
  // Elevator Cabin Ceiling + recessed warm-white LED panel
  addBox(2.3, 0.08, 2.04, 9.62, 2.74, 11.6, mats.brushedSteel, false, false);
  addBox(1.42, 0.03, 1.12, 9.62, 2.69, 11.6, mats.emissiveCool, false, false);
  addSoftLight(9.62, 2.5, 11.6, 2.8, 4.5, 0xfff8ef);

  // Solid closing fillers in corners outside 2.00m cabin depth (north & south of door pockets)
  addBox(0.32, 2.7, 0.44, 8.45, 1.35, 10.74, mats.brushedSteel, true, false);
  addBox(0.32, 2.7, 0.44, 8.45, 1.35, 12.46, mats.brushedSteel, true, false);
  addBox(0.32, 2.7, 0.44, 10.79, 1.35, 10.74, mats.brushedSteel, true, false);
  addBox(0.32, 2.7, 0.44, 10.79, 1.35, 12.46, mats.brushedSteel, true, false);

  // DUAL ILLUMINATED COP BUTTON PANELS inside cabin (one beside West door, one beside East door)
  const copNorthBack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.06, 0.04), mats.darkMetal);
  copNorthBack.position.set(8.8, 1.38, 10.69);
  group.add(copNorthBack);
  const copNorthFace = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 1.0), mats.elevatorCop);
  copNorthFace.position.set(8.8, 1.38, 10.715); // Facing South (+Z) into cabin
  group.add(copNorthFace);

  const copSouthBack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.06, 0.04), mats.darkMetal);
  copSouthBack.position.set(10.44, 1.38, 12.51);
  group.add(copSouthBack);
  const copSouthFace = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 1.0), mats.elevatorCop);
  copSouthFace.position.set(10.44, 1.38, 12.485); // Facing North (-Z) into cabin
  copSouthFace.rotation.y = Math.PI;
  group.add(copSouthFace);

  // ---- STAIRCASE ("راه‌پله", X = 8.37..10.87, Z = 3.55..8.70) ----
  // Full multi-story stairwell shaft walls (extending down to lower level -2.8m and up to +5.2m)
  wallX(8.37, 10.87, 3.55, 0.18, []);
  addBox(2.7, 2.8, 0.18, 9.62, -1.4, 3.55, mats.wall, false, true);
  addBox(2.7, 2.2, 0.18, 9.62, 4.1, 3.55, mats.wall, false, true);
  addBox(0.2, 2.8, 5.15, 8.27, -1.4, 6.125, mats.wall, false, true);
  addBox(0.2, 2.2, 5.15, 8.27, 4.1, 6.125, mats.wall, false, true);
  addBox(0.2, 2.8, 5.15, 10.97, -1.4, 6.125, mats.wall, false, true);
  addBox(0.2, 2.2, 5.15, 10.97, 4.1, 6.125, mats.wall, false, true);
  addBox(2.7, 2.8, 0.18, 9.62, -1.4, 8.7, mats.wall, false, true);
  addBox(2.7, 2.2, 0.18, 9.62, 4.1, 8.7, mats.wall, false, true);
  // Lower basement floor closing bottom of stairwell shaft cleanly
  addFloor(8.3, 10.95, 3.55, 8.7, mats.stairStone, -2.8);

  // Single fire-rated stairwell door at lobby entrance (Z = 8.70, X = 8.85..9.85, propped open onto landing!)
  wallX(8.37, 10.87, 8.7, 0.18, [
    { a: 8.85, b: 9.85, bottom: 0, top: 2.22, kind: 'arch' },
  ]);
  const stairDoor = createFireStairDoor(mats, 1.0, 2.2);
  stairDoor.position.set(9.35, 0, 8.7);
  group.add(stairDoor);

  // Helper to build a full stair flight with stone treads, anti-slip step nosings & sloped underside concrete soffit
  const buildStairFlight = (
    cx: number,
    w: number,
    yStart: number,
    zStart: number,
    risers: number,
    dy: number,
    dz: number
  ) => {
    const absDy = Math.abs(dy);
    const absDz = Math.abs(dz);
    const frontDir = dy > 0 ? -Math.sign(dz) : Math.sign(dz);
    for (let i = 0; i < risers; i++) {
      const yTop = yStart + (i + 1) * dy;
      const stepZ = zStart + (i + 0.5) * dz;
      // Solid stone step block
      addBox(w, absDy + 0.04, absDz + 0.025, cx, yTop - (absDy + 0.04) * 0.5, stepZ, mats.stairStone, false, true);
      // Anti-slip dark-metal front step nosing
      addBox(
        w - 0.02,
        0.022,
        0.032,
        cx,
        yTop - 0.006,
        stepZ + frontDir * (absDz * 0.5 - 0.004),
        mats.darkMetal,
        false,
        false
      );
    }
    // Continuous sloped concrete structural soffit beneath the steps
    const run = risers * absDz;
    const rise = risers * absDy;
    const diag = Math.hypot(run, rise);
    const angle = Math.atan2(rise, run);
    const slab = addBox(
      w - 0.02,
      0.16,
      diag,
      cx,
      yStart + risers * dy * 0.5 - 0.14,
      zStart + risers * dz * 0.5,
      mats.wall,
      false,
      true
    );
    slab.rotation.x = Math.sign(dy) * -Math.sign(dz) * angle;
  };

  // Helper to build vertical steel balusters + brushed chrome sloped handrail along a flight
  const buildFlightRail = (
    x: number,
    yStart: number,
    zStart: number,
    risers: number,
    dy: number,
    dz: number
  ) => {
    const run = risers * Math.abs(dz);
    const rise = risers * Math.abs(dy);
    const diag = Math.hypot(run, rise);
    const angle = Math.atan2(rise, run);
    for (let i = 0; i <= risers; i++) {
      const py = yStart + i * dy + 0.45;
      const pz = zStart + i * dz;
      addBox(0.032, 0.9, 0.032, x, py, pz, mats.darkMetal, false, false);
    }
    const rail = addBox(
      0.048,
      0.04,
      diag + 0.12,
      x,
      yStart + risers * dy * 0.5 + 0.91,
      zStart + risers * dz * 0.5,
      mats.chrome,
      false,
      false
    );
    rail.rotation.x = Math.sign(dy) * -Math.sign(dz) * angle;
  };

  // 1. West Flight going UP (y = 0 → +1.50m, 9 risers, X = 8.38..9.52)
  buildStairFlight(8.95, 1.14, 0, 7.45, 9, 1.5 / 9, -0.31);
  buildFlightRail(9.53, 0, 7.45, 9, 1.5 / 9, -0.31);
  buildFlightRail(8.42, 0, 7.45, 9, 1.5 / 9, -0.31);

  // Intermediate North Landing (+1.50m, Z = 3.55..4.66)
  addBox(2.5, 0.18, 1.16, 9.62, 1.41, 4.13, mats.stairStone, false, true);
  addBox(2.5, 0.1, 0.04, 9.62, 1.55, 3.65, mats.baseboard, false, false);

  // 2. Upper Return Flight going UP to Next Floor (y = +1.50 → +3.00m, 9 risers, X = 9.72..10.86)
  buildStairFlight(10.29, 1.14, 1.5, 4.66, 9, 1.5 / 9, 0.31);
  buildFlightRail(9.71, 1.5, 4.66, 9, 1.5 / 9, 0.31);
  buildFlightRail(10.82, 1.5, 4.66, 9, 1.5 / 9, 0.31);

  // 3. East Flight going DOWN (y = 0 → -1.50m, 9 risers, X = 9.72..10.86)
  buildStairFlight(10.29, 1.14, 0, 7.45, 9, -1.5 / 9, -0.31);
  buildFlightRail(9.71, 0, 7.45, 9, -1.5 / 9, -0.31);
  buildFlightRail(10.82, 0, 7.45, 9, -1.5 / 9, -0.31);

  // Lower Intermediate Landing (-1.50m) & Lower Return Flight (-1.50 → -2.67m)
  addBox(2.5, 0.18, 1.16, 9.62, -1.59, 4.13, mats.stairStone, false, true);
  buildStairFlight(8.95, 1.14, -1.5, 4.66, 7, -1.5 / 9, 0.31);

  // Protective landing guardrail across top of East DOWN flight (Z = 7.45, X = 9.71..10.86)
  addBox(1.18, 0.045, 0.055, 10.29, 0.92, 7.45, mats.chrome, false, false);
  for (const gx of [9.71, 9.94, 10.17, 10.4, 10.63, 10.84]) {
    addBox(0.032, 0.92, 0.032, gx, 0.46, 7.45, mats.darkMetal, false, false);
  }

  // Warm stairwell wall sconces & multi-level lighting
  addBox(0.14, 0.28, 0.06, 9.62, 2.35, 3.66, mats.emissiveWarm, false, false);
  addBox(0.06, 0.28, 0.14, 8.4, 2.15, 6.2, mats.emissiveWarm, false, false);
  addSoftLight(9.62, 2.6, 7.8, 1.8, 6.5, 0xfff3de);
  addSoftLight(9.62, 3.6, 4.2, 2.0, 7.5, 0xfff3de);
  addSoftLight(10.25, -0.35, 5.4, 1.6, 6.5, 0xfff3de);

  // INVISIBLE COLLISION BARRIER across staircase landing just inside the single fire door
  // Lets player step onto the landing inside the door and see the full UP & DOWN flights safely on this floor!
  colliders.push({
    minX: 8.37,
    maxX: 10.87,
    minZ: 7.45,
    maxZ: 7.72,
  });

  // =========================================================================
  // 5. UNIT 1 — NORTH-WEST (85 m²) — Exact match to image_6089d543.png
  // =========================================================================
  // NW Balcony sliding glass door separating bedroom from balcony (Z = 0.90)
  wallX(0.2, 3.15, 0.9, 0.14, [
    { a: 0.55, b: 2.65, bottom: 0, top: 2.45, kind: 'slider' },
  ]);

  // Divider between West Bedrooms/Balcony & Living / Kitchen (X = 3.15)
  // Extends all the way north to Z = 0.20 so the NW Balcony is ONLY accessible from inside the NW Bedroom!
  // SOLID along both bedrooms; ONLY the single 1.15m framed privacy portal (Z = 4.45..5.60) opens to bedroom hallway!
  wallZ(0.2, 10.8, 3.15, 0.14, [
    { a: 4.45, b: 5.6, bottom: 0, top: 2.28, kind: 'arch' },
  ]);
  addArchTrimZ(3.15, 4.45, 5.6, 2.28);

  // U1 NW Bedroom (X=0.2..3.15, Z=0.9..4.4) — Single bed + nightstand (NW), desk on West wall, closet on South wall
  wallX(0.2, 3.15, 4.4, 0.12, [{ a: 2.05, b: 2.95, bottom: 0, top: DOOR_H, kind: 'door' }]);
  placeDoorX(2.5, 4.4, 0.9, 1, -1);
  const u1Bed1 = createBed(mats, false, mats.bedDuvetLight, true);
  u1Bed1.position.set(1.24, 0, 2.08);
  u1Bed1.rotation.y = Math.PI / 2;
  group.add(u1Bed1);
  addColliderBox(colliders, 1.24, 2.08, 2.08, 1.08);
  const u1Desk1 = createDeskAndChair(mats, 0.95, 0.48);
  u1Desk1.position.set(0.24, 0, 3.16);
  u1Desk1.rotation.y = Math.PI / 2;
  group.add(u1Desk1);
  const u1Ward1 = createWardrobe(mats, 1.6);
  u1Ward1.position.set(1.08, 0, 4.34);
  u1Ward1.rotation.y = Math.PI;
  group.add(u1Ward1);
  addColliderBox(colliders, 1.08, 4.04, 1.6, 0.6);

  // U1 Full Bathroom (1.63 × 2.40, X=0.2..1.9, Z=4.4..6.9)
  wallZ(4.4, 6.9, 1.9, 0.12, [{ a: 5.2, b: 6.0, bottom: 0, top: DOOR_H, kind: 'door' }]);
  placeDoorZ(1.9, 5.6, 0.8, -1, -1);
  wallX(0.2, 3.15, 6.9, 0.12, [{ a: 2.05, b: 2.95, bottom: 0, top: DOOR_H, kind: 'door' }]);
  placeDoorX(2.5, 6.9, 0.9, 1, 1);
  addBathTileLining(0.2, 1.9, 4.4, 6.9, 'E');
  // Fixtures matching CAD: Shower (north), Vanity sink (west), Western toilet (south-east facing west)
  const u1Shower = createShowerEnclosure(mats, 0.9, 0.92, 'front');
  u1Shower.position.set(0.7, 0, 4.92);
  group.add(u1Shower);
  const u1Sink = createVanitySink(mats, 0.62);
  u1Sink.position.set(0.22, 0, 6.18);
  u1Sink.rotation.y = -Math.PI / 2;
  group.add(u1Sink);
  const u1WC = createWesternToilet(mats);
  u1WC.position.set(1.48, 0, 6.45);
  u1WC.rotation.y = -Math.PI / 2;
  group.add(u1WC);

  // U1 Mid-West Bedroom (X=0.2..3.15, Z=6.9..10.8) — Closet on North wall, desk on West wall, Double bed against South wall!
  wallX(0.2, 3.15, 10.8, 0.18, []); // Party wall U1 ↔ U3
  const u1Ward2 = createWardrobe(mats, 1.25);
  u1Ward2.position.set(0.88, 0, 6.98);
  group.add(u1Ward2);
  addColliderBox(colliders, 0.88, 7.28, 1.25, 0.6);
  // Small structural recess/column pillar next to closet matching CAD drawing
  addBox(0.38, H, 0.48, 1.72, H / 2, 7.2, mats.wall, true, true);
  const u1Desk2 = createDeskAndChair(mats, 0.88, 0.48);
  u1Desk2.position.set(0.24, 0, 8.06);
  u1Desk2.rotation.y = Math.PI / 2;
  group.add(u1Desk2);
  const u1Bed2 = createBed(mats, true, mats.bedDuvetSage, true);
  u1Bed2.position.set(1.64, 0, 9.66);
  u1Bed2.rotation.y = Math.PI; // Headboard against South wall facing North!
  group.add(u1Bed2);
  addColliderBox(colliders, 1.64, 9.66, 1.72, 2.08);

  // U1 Living Room (SIT-R, X=3.25..8.17, Z=0.2..4.95)
  const u1Rug = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 2.7), mats.rugNeutral);
  u1Rug.rotation.x = -Math.PI / 2;
  u1Rug.position.set(5.95, 0.014, 2.48);
  group.add(u1Rug);

  const u1Sofa1 = createSofa(mats, 1.85, 0.84, mats.fabricCream, mats.pillowAccent1);
  u1Sofa1.position.set(5.55, 0, 1.12);
  group.add(u1Sofa1);
  addColliderBox(colliders, 5.55, 1.12, 1.85, 0.84);
  const u1Side1 = createSideTable(mats, true);
  u1Side1.position.set(7.05, 0, 1.05);
  group.add(u1Side1);

  const u1Sofa2 = createSofa(mats, 1.85, 0.84, mats.fabricCream, mats.pillowAccent2);
  u1Sofa2.position.set(5.55, 0, 3.82);
  u1Sofa2.rotation.y = Math.PI;
  group.add(u1Sofa2);
  addColliderBox(colliders, 5.55, 3.82, 1.85, 0.84);
  const u1Side2 = createSideTable(mats, true);
  u1Side2.position.set(7.05, 0, 3.92);
  group.add(u1Side2);

  // Coffee table oriented North-South between sofas & 3 east armchairs (matching CAD)
  const u1CT = createCoffeeTable(mats, 0.62, 1.18);
  u1CT.position.set(5.98, 0, 2.47);
  group.add(u1CT);
  addColliderBox(colliders, 5.98, 2.47, 0.62, 1.18);

  for (const az of [1.78, 2.48, 3.18]) {
    const ac = createArmchair(mats, mats.fabricTaupe, mats.pillowAccent3);
    ac.position.set(7.38, 0, az);
    ac.rotation.y = -Math.PI / 2;
    group.add(ac);
  }
  const u1TV = createTVUnit(mats, 1.85);
  u1TV.position.set(3.26, 0, 2.48);
  u1TV.rotation.y = Math.PI / 2;
  group.add(u1TV);
  const u1Plant = createPlant(mats, 0.95);
  u1Plant.position.set(3.95, 0, 0.72);
  group.add(u1Plant);

  // U1 Open L-Shaped Kitchen + 4-Person Dining (X=3.25..6.85, Z=4.95..8.70)
  // Compact single-width fridge flush against West wall right beside West counter (Z=5.47..6.11)
  const u1Fridge = createCompactFridge(mats);
  u1Fridge.position.set(3.25, 0, 5.79);
  u1Fridge.rotation.y = Math.PI / 2;
  group.add(u1Fridge);
  addColliderBox(colliders, 3.56, 5.79, 0.62, 0.64);

  // West counter runs Z=6.12..8.00
  const u1KitW = createKitchenRun(mats, 1.88, { hasSink: true, hasUpper: true });
  u1KitW.position.set(3.25, 0, 7.06);
  u1KitW.rotation.y = Math.PI / 2;
  group.add(u1KitW);
  addColliderBox(colliders, 3.56, 7.06, 0.62, 1.88);

  // Seamless corner filler block joining West & South kitchen counters
  addBox(0.62, 0.86, 0.62, 3.56, 0.43, 8.31, mats.cabinetTaupe, true, true);
  addBox(0.64, 0.04, 0.64, 3.56, 0.87, 8.31, mats.counterDark, false, false);

  // South counter runs along Void wall up to Foyer West wall X=5.55 (no upper cabinets so Void window stays bright!)
  const u1KitS = createKitchenRun(mats, 1.56, { hasStove: true, hasUpper: false });
  u1KitS.position.set(4.65, 0, 8.62);
  u1KitS.rotation.y = Math.PI;
  group.add(u1KitS);
  addColliderBox(colliders, 4.65, 8.31, 1.56, 0.62);

  const u1Dining = createDiningSet(mats, 4, 0.92, 1.25);
  u1Dining.position.set(5.48, 0, 5.85);
  group.add(u1Dining);
  addColliderBox(colliders, 5.48, 5.85, 0.92, 1.25);
  const u1Pend = createPendantLight(mats, H, 0.9);
  u1Pend.position.set(5.48, 0, 5.85);
  group.add(u1Pend);

  // U1 Enclosed 140cm Foyer Partition + Modern Shoe Cabinet & Coat Rack (جاکفشی و رخت‌آویز مدرن)
  wallZ(7.3, 8.7, 5.55, 0.12, []);
  addBox(1.3, 0.16, 0.14, 6.2, H - 0.08, 7.3, mats.wall, false, false); // Portal header beam X=5.55..6.85
  const u1FoyerUnit = createShoeCoatUnit(mats, 0.88, 0.24);
  u1FoyerUnit.position.set(6.14, 0, 8.62); // Flush on South foyer wall facing North INTO foyer
  u1FoyerUnit.rotation.y = Math.PI;
  group.add(u1FoyerUnit);
  addColliderBox(colliders, 6.14, 8.5, 0.88, 0.24);

  // U1 Guest WC (X=6.85..8.17, Z=5.05..7.30) — North of exact 140cm Entrance Foyer (Z=7.30..8.70)
  wallX(6.85, 8.17, 5.05, 0.12, []); // North wall
  wallZ(5.05, 7.3, 6.85, 0.12, []); // West wall facing dining room
  wallX(6.85, 8.17, 7.3, 0.12, [{ a: 6.95, b: 7.7, bottom: 0, top: DOOR_H, kind: 'door' }]); // South door facing foyer!
  placeDoorX(7.325, 7.3, 0.75, -1, -1); // Swings inward North against West wall
  addBathTileLining(6.85, 8.17, 5.05, 7.3, 'S');
  // Exact fixtures from image_6089d543.png: Western toilet on West wall facing East, Vanity sink on East wall facing West
  const u1GuestToilet = createWesternToilet(mats);
  u1GuestToilet.position.set(7.25, 0, 5.65);
  u1GuestToilet.rotation.y = Math.PI / 2;
  group.add(u1GuestToilet);
  const u1GuestSink = createVanitySink(mats, 0.52);
  u1GuestSink.position.set(8.15, 0, 6.62);
  u1GuestSink.rotation.y = Math.PI / 2;
  group.add(u1GuestSink);

  // Soft interior lighting Unit 1
  addSoftLight(5.6, 2.75, 2.5, 2.5, 9);
  addSoftLight(5.3, 2.75, 6.3, 2.2, 7.5);
  addSoftLight(7.1, 2.75, 8.0, 1.5, 5); // Bright warm foyer light right inside entrance door!
  addSoftLight(1.6, 2.75, 2.5, 1.5, 6);
  addSoftLight(1.6, 2.75, 8.8, 1.5, 6);

  // =========================================================================
  // 6. UNIT 2 — NORTH-EAST (97.38 m²) — Exact CAD match to image_0da1d519.png
  // =========================================================================
  // U2 Kitchen (270cm compact zone directly north of Staircase, X=8.37..11.15, Z=0.20..3.55)
  const u2KitW = createKitchenRun(mats, 2.15, { hasSink: true, hasUpper: true });
  u2KitW.position.set(8.37, 0, 1.85);
  u2KitW.rotation.y = Math.PI / 2;
  group.add(u2KitW);
  addColliderBox(colliders, 8.68, 1.85, 0.62, 2.15);

  // Corner filler cabinet joining West & South kitchen runs
  addBox(0.62, 0.86, 0.62, 8.68, 0.43, 3.16, mats.cabinetTaupe, true, true);
  addBox(0.64, 0.04, 0.64, 8.68, 0.87, 3.16, mats.counterDark, false, false);

  const u2KitS = createKitchenRun(mats, 1.55, { hasStove: true, hasUpper: true, hasHood: true });
  u2KitS.position.set(9.76, 0, 3.45);
  u2KitS.rotation.y = Math.PI;
  group.add(u2KitS);
  addColliderBox(colliders, 9.76, 3.16, 1.55, 0.62);

  const u2Fridge = createFridge(mats);
  u2Fridge.position.set(10.68, 0, 0.62);
  u2Fridge.rotation.y = 0;
  group.add(u2Fridge);
  addColliderBox(colliders, 10.68, 0.56, 0.84, 0.72);

  // Compact 4-person Dining Table tucked neatly inside Kitchen threshold (keeps Kitchen compact like CAD!)
  const u2Dining = createDiningSet(mats, 4, 0.84, 1.12);
  u2Dining.position.set(10.5, 0, 1.92);
  group.add(u2Dining);
  addColliderBox(colliders, 10.5, 1.92, 0.84, 1.12);
  const u2Pend = createPendantLight(mats, H, 0.85);
  u2Pend.position.set(10.5, 0, 1.92);
  group.add(u2Pend);

  // Subtle architectural header beam + balcony divider defining the 270cm Kitchen boundary (X = 11.15)
  wallZ(0.2, 1.65, 11.15, 0.14, []); // West wall of BAL- closing kitchen's north-east corner
  addBox(0.14, 0.18, 1.9, 11.15, H - 0.09, 2.6, mats.wall, false, false);

  // U2 North Balcony sliding glass door line (BAL- 480×147cm, Z = 1.65)
  wallX(11.15, 16.05, 1.65, 0.14, [
    { a: 12.15, b: 15.15, bottom: 0, top: 2.5, kind: 'slider' },
  ]);
  const u2BalcPlant1 = createPlant(mats, 0.95);
  u2BalcPlant1.position.set(11.65, 0, 0.88);
  group.add(u2BalcPlant1);
  const u2BalcPlant2 = createPlant(mats, 0.85);
  u2BalcPlant2.position.set(15.45, 0, 0.88);
  group.add(u2BalcPlant2);

  // U2 Living Room (SIT-R: 500 × 550cm, X=11.15..16.05, Z=1.65..7.05)
  const u2Rug = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 2.9), mats.rugWarm);
  u2Rug.rotation.x = -Math.PI / 2;
  u2Rug.position.set(13.6, 0.014, 3.65);
  group.add(u2Rug);

  const u2Sofa1 = createSofa(mats, 1.85, 0.84, mats.fabricCream, mats.pillowAccent2);
  u2Sofa1.position.set(13.75, 0, 2.38);
  group.add(u2Sofa1);
  addColliderBox(colliders, 13.75, 2.38, 1.85, 0.84);

  const u2Sofa2 = createSofa(mats, 1.85, 0.84, mats.fabricCream, mats.pillowAccent1);
  u2Sofa2.position.set(13.75, 0, 4.98);
  u2Sofa2.rotation.y = Math.PI;
  group.add(u2Sofa2);
  addColliderBox(colliders, 13.75, 4.98, 1.85, 0.84);

  const u2CT = createCoffeeTable(mats, 1.15, 0.65);
  u2CT.position.set(13.75, 0, 3.68);
  group.add(u2CT);
  addColliderBox(colliders, 13.75, 3.68, 1.15, 0.65);

  for (const az of [2.98, 3.68, 4.38]) {
    const ac = createArmchair(mats, mats.fabricSlate, mats.pillowAccent3);
    ac.position.set(12.15, 0, az);
    ac.rotation.y = Math.PI / 2;
    group.add(ac);
  }
  // TV centered at Z=3.45 (width=1.65 -> Z=2.625..4.275) — completely clear of hallway portal Z=4.65..5.85!
  const u2TV = createTVUnit(mats, 1.65);
  u2TV.position.set(15.98, 0, 3.45);
  u2TV.rotation.y = -Math.PI / 2;
  group.add(u2TV);

  // U2 Entrance Foyer Partition + Modern Shoe Cabinet & Coat Rack (جاکفشی و رخت‌آویز مدرن)
  wallX(10.97, 12.6, 7.0, 0.14, []);
  wallZ(7.0, 7.45, 12.57, 0.12, []); // Crisp CAD L-return framing the foyer niche
  addBox(1.48, 0.18, 0.14, 13.31, H - 0.09, 7.0, mats.wall, false, false); // Portal header beam X=12.57..14.05
  const u2FoyerUnit = createShoeCoatUnit(mats, 0.9, 0.24);
  u2FoyerUnit.position.set(13.22, 0, 8.62); // Flush on South foyer wall facing North INTO foyer
  u2FoyerUnit.rotation.y = Math.PI;
  group.add(u2FoyerUnit);
  addColliderBox(colliders, 13.22, 8.5, 0.9, 0.24);

  // U2 Guest WC (200 × 160cm, X=14.05..16.05, Z=7.00..8.65 — matches image_0da1d519.png & image_94c2bdf5.png!)
  wallZ(7.0, 8.65, 14.05, 0.12, [{ a: 7.75, b: 8.5, bottom: 0, top: DOOR_H, kind: 'door' }]);
  placeDoorZ(14.05, 8.125, 0.75, -1, 1); // South hinge, swings inward East along south wall
  wallX(14.05, 16.05, 7.0, 0.12, []);
  addBathTileLining(14.05, 16.05, 7.0, 8.65, 'W');
  const u2GuestSink = createVanitySink(mats, 0.54);
  u2GuestSink.position.set(14.75, 0, 7.06);
  u2GuestSink.rotation.y = Math.PI; // Flush on North wall facing South
  group.add(u2GuestSink);
  const u2GuestIranian = createIranianToilet(mats);
  u2GuestIranian.position.set(15.55, 0, 7.48);
  u2GuestIranian.rotation.y = -Math.PI / 2; // NE facing West
  group.add(u2GuestIranian);
  const u2GuestWestern = createWesternToilet(mats);
  u2GuestWestern.position.set(15.52, 0, 8.22);
  u2GuestWestern.rotation.y = -Math.PI / 2; // SE facing West
  group.add(u2GuestWestern);

  // U2 East Bedroom Wing (X=16.05..19.04, Z=0.20..10.80)
  // Hallway privacy portal (Z = 4.65..5.85, 1.20m wide) sits cleanly right south of TV (Z = 2.625..4.275) with ZERO overlap!
  wallZ(0.2, 10.8, 16.05, 0.14, [
    { a: 4.65, b: 5.85, bottom: 0, top: 2.28, kind: 'arch' }, // 1.20m framed privacy entry close to TV
  ]);
  addArchTrimZ(16.05, 4.65, 5.85, 2.28);

  // U2 NE Bedroom (3.00 × 4.00m, true CAD outer north wall!) — Door on SOUTH wall right beside full bath!
  wallX(16.05, 19.04, 4.25, 0.12, [{ a: 16.2, b: 17.05, bottom: 0, top: DOOR_H, kind: 'door' }]);
  placeDoorX(16.625, 4.25, 0.85, -1, -1);
  const u2Bed1 = createBed(mats, true, mats.bedDuvetLight, true);
  u2Bed1.position.set(17.95, 0, 1.75);
  u2Bed1.rotation.y = -Math.PI / 2;
  group.add(u2Bed1);
  addColliderBox(colliders, 17.95, 1.75, 2.08, 1.72);
  const u2Ward1 = createWardrobe(mats, 1.68);
  u2Ward1.position.set(18.08, 0, 4.19);
  u2Ward1.rotation.y = Math.PI;
  group.add(u2Ward1);
  addColliderBox(colliders, 18.08, 3.89, 1.68, 0.6);

  // U2 Full Bathroom (1.80 × 2.30m) — Right between NE Master Bed door and Mid-East Bed door!
  wallZ(4.25, 6.7, 17.24, 0.12, [{ a: 5.05, b: 5.85, bottom: 0, top: DOOR_H, kind: 'door' }]);
  placeDoorZ(17.24, 5.45, 0.8, 1, 1);
  wallX(16.05, 19.04, 6.7, 0.12, [{ a: 16.2, b: 17.05, bottom: 0, top: DOOR_H, kind: 'door' }]); // Mid-East Bed door beside full bath!
  placeDoorX(16.625, 6.7, 0.85, -1, 1);
  addBathTileLining(17.24, 19.04, 4.25, 6.7, 'W');
  const u2Shower = createShowerEnclosure(mats, 0.9, 0.92, 'left');
  u2Shower.position.set(18.55, 0, 4.8);
  group.add(u2Shower);
  const u2Sink = createVanitySink(mats, 0.66);
  u2Sink.position.set(18.96, 0, 5.6);
  u2Sink.rotation.y = Math.PI / 2; // Flush on East wall facing West!
  group.add(u2Sink);
  const u2WC = createWesternToilet(mats);
  u2WC.position.set(18.56, 0, 6.24);
  u2WC.rotation.y = -Math.PI / 2;
  group.add(u2WC);

  // U2 Mid-East Bedroom (3.00 × ~3.40 clear + 0.60m north closet) — Door on NORTH wall right beside full bath!
  wallX(16.05, 19.04, 10.8, 0.18, []); // Party wall U2 ↔ U4
  const u2Ward2 = createWardrobe(mats, 1.66);
  u2Ward2.position.set(18.08, 0, 6.78);
  group.add(u2Ward2);
  addColliderBox(colliders, 18.08, 7.08, 1.66, 0.6);
  const u2Bed2 = createBed(mats, false, mats.bedDuvetSage, true);
  u2Bed2.position.set(17.95, 0, 8.95);
  u2Bed2.rotation.y = -Math.PI / 2;
  group.add(u2Bed2);
  addColliderBox(colliders, 17.95, 8.95, 2.08, 1.15);
  const u2Desk2 = createDeskAndChair(mats, 1.0, 0.52);
  u2Desk2.position.set(16.7, 0, 10.68);
  u2Desk2.rotation.y = Math.PI;
  group.add(u2Desk2);

  addSoftLight(13.6, 2.75, 4.0, 2.8, 9);
  addSoftLight(9.7, 2.75, 2.1, 2.0, 6);
  addSoftLight(17.6, 2.75, 2.5, 1.5, 6);
  addSoftLight(17.6, 2.75, 8.8, 1.5, 6);

  // =========================================================================
  // 7. UNIT 3 — SOUTH-WEST (115 m²) — Exact match to image_5e6d3def.png
  // =========================================================================
  // Center party wall separating Unit 3 (SW) & Unit 4 (SE)
  wallZ(12.7, 25.05, 8.45, 0.2, []);

  // Slim pantry / utility shaft alcove west of Guest WC (fills X=3.25..4.30 south of West Void matching CAD)
  addBox(0.98, H, 1.56, 3.74, H / 2, 13.56, mats.wall, true, true);
  // Decorative front recess/door panel on pantry shaft facing South? Keep clean solid wall backing kitchen.

  // U3 Guest WC / Powder Room (X=4.30..6.25, Z=12.75..14.40)
  // Door on EAST wall facing Entrance Foyer! South wall is 100% solid behind Kitchen!
  wallZ(12.75, 14.4, 4.3, 0.12, []);
  wallX(4.3, 6.25, 14.4, 0.12, []);
  wallZ(12.75, 14.4, 6.25, 0.12, [{ a: 13.45, b: 14.2, bottom: 0, top: DOOR_H, kind: 'door' }]);
  placeDoorZ(6.25, 13.825, 0.75, -1, -1); // South hinge, swings inward West along south wall!
  addBathTileLining(4.3, 6.25, 12.75, 14.4, 'E');
  // Exact fixtures from image_5e6d3def.png: Western toilet (NW facing E), Iranian squat toilet (SW facing E), Vanity sink (NE facing S)
  const u3GuestWestern = createWesternToilet(mats);
  u3GuestWestern.position.set(4.74, 0, 13.18);
  u3GuestWestern.rotation.y = Math.PI / 2;
  group.add(u3GuestWestern);
  const u3GuestIranian = createIranianToilet(mats);
  u3GuestIranian.position.set(4.78, 0, 13.92);
  u3GuestIranian.rotation.y = Math.PI / 2;
  group.add(u3GuestIranian);
  const u3GuestSink = createVanitySink(mats, 0.56);
  u3GuestSink.position.set(5.55, 0, 12.8);
  u3GuestSink.rotation.y = Math.PI; // Back flush on North wall, basin facing South!
  group.add(u3GuestSink);

  // U3 Entrance Foyer Modern Built-In Shoe Cabinet & Coat Rack on East wall + 100cm East partition & 120cm portal
  const u3FoyerUnit = createShoeCoatUnit(mats, 1.78, 0.3);
  u3FoyerUnit.position.set(8.35, 0, 13.85);
  u3FoyerUnit.rotation.y = -Math.PI / 2;
  group.add(u3FoyerUnit);
  addColliderBox(colliders, 8.2, 13.85, 0.3, 1.78);
  wallX(7.45, 8.45, 14.95, 0.12, []); // Exact 100cm East foyer partition
  addBox(1.2, 0.16, 0.14, 6.85, H - 0.08, 14.95, mats.wall, false, false); // Exact 120cm portal header beam

  // U3 Open L-Shaped Kitchen (X=3.25..6.25, Z=14.52..17.05) — North wall now 100% solid & unobstructed!
  // Corner filler cabinet joining West & North runs seamlessly
  addBox(0.62, 0.86, 0.62, 3.56, 0.43, 14.83, mats.cabinetTaupe, true, true);
  addBox(0.64, 0.04, 0.64, 3.56, 0.87, 14.83, mats.counterDark, false, false);

  const u3KitN = createKitchenRun(mats, 1.5, { hasStove: true, hasUpper: true, hasHood: true });
  u3KitN.position.set(4.62, 0, 14.52);
  group.add(u3KitN);
  addColliderBox(colliders, 4.62, 14.83, 1.5, 0.62);

  const u3Fridge = createFridge(mats);
  u3Fridge.position.set(5.8, 0, 14.54);
  group.add(u3Fridge); // Back against North wall, faces South into kitchen
  addColliderBox(colliders, 5.8, 14.9, 0.84, 0.72);

  const u3KitW = createKitchenRun(mats, 1.9, { hasSink: true, hasUpper: true });
  u3KitW.position.set(3.25, 0, 16.09);
  u3KitW.rotation.y = Math.PI / 2;
  group.add(u3KitW);
  addColliderBox(colliders, 3.56, 16.09, 0.62, 1.9);

  // U3 8-Person Dining Table right beside Kitchen!
  const u3Dining = createDiningSet(mats, 8, 1.05, 2.25);
  u3Dining.position.set(6.3, 0, 17.05);
  group.add(u3Dining);
  addColliderBox(colliders, 6.3, 17.05, 1.05, 2.25);
  const u3Pend = createPendantLight(mats, H, 1.25);
  u3Pend.position.set(6.3, 0, 17.05);
  group.add(u3Pend);

  // U3 Expansive Formal Living / Sitting Room (X=3.25..8.35, Z=18.3..23.6)
  const u3Rug = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 3.6), mats.rugNeutral);
  u3Rug.rotation.x = -Math.PI / 2;
  u3Rug.position.set(5.8, 0.014, 21.0);
  group.add(u3Rug);

  const u3SofaN = createSofa(mats, 1.95, 0.88, mats.fabricCream, mats.pillowAccent1);
  u3SofaN.position.set(5.75, 0, 19.35);
  group.add(u3SofaN);
  addColliderBox(colliders, 5.75, 19.35, 1.95, 0.88);
  const u3SideN = createSideTable(mats, true);
  u3SideN.position.set(4.1, 0, 19.32);
  group.add(u3SideN);

  const u3SofaS = createSofa(mats, 1.95, 0.88, mats.fabricCream, mats.pillowAccent2);
  u3SofaS.position.set(5.75, 0, 22.55);
  u3SofaS.rotation.y = Math.PI;
  group.add(u3SofaS);
  addColliderBox(colliders, 5.75, 22.55, 1.95, 0.88);
  const u3SideS = createSideTable(mats, true);
  u3SideS.position.set(4.1, 0, 22.55);
  group.add(u3SideS);

  const u3CT = createCoffeeTable(mats, 0.68, 1.25);
  u3CT.position.set(5.15, 0, 20.95);
  group.add(u3CT);
  addColliderBox(colliders, 5.15, 20.95, 0.68, 1.25);

  for (const az of [20.1, 20.95, 21.8]) {
    const ac = createArmchair(mats, mats.fabricTaupe, mats.pillowAccent3);
    ac.position.set(3.95, 0, az);
    ac.rotation.y = Math.PI / 2;
    group.add(ac);
  }
  // Angled accent chair & small angled ottoman matching image_5e6d3def.png in SE corner
  const u3Accent = createArmchair(mats, mats.fabricSlate, mats.pillowAccent1);
  u3Accent.position.set(7.45, 0, 21.95);
  u3Accent.rotation.y = -Math.PI * 0.72;
  group.add(u3Accent);
  const u3AccentTable = createCoffeeTable(mats, 0.42, 0.78);
  u3AccentTable.position.set(6.92, 0, 22.52);
  u3AccentTable.rotation.y = -Math.PI * 0.28;
  group.add(u3AccentTable);

  const u3TV = createTVUnit(mats, 2.0);
  u3TV.position.set(8.34, 0, 20.95);
  u3TV.rotation.y = -Math.PI / 2;
  group.add(u3TV);

  // U3 South Balcony sliding glass door line (Z = 23.6)
  wallX(3.25, 8.37, 23.6, 0.16, [
    { a: 4.1, b: 7.5, bottom: 0, top: 2.5, kind: 'slider' },
  ]);
  const u3BalcPlant = createPlant(mats, 1.05);
  u3BalcPlant.position.set(3.85, 0, 24.3);
  group.add(u3BalcPlant);

  // U3 West Master Bedroom Wing (X=0.2..3.15, Z=10.8..25.05)
  // SOLID along Kitchen (10.8..17.05) AND Lower Master Bedroom (18.25..25.05);
  // SINGLE crisp 1.20m central vestibule portal (Z = 17.05..18.25) connects to BOTH Master Suite doors!
  wallZ(10.8, 25.05, 3.15, 0.14, [
    { a: 17.05, b: 18.25, bottom: 0, top: 2.28, kind: 'arch' }, // Central vestibule portal
  ]);
  addArchTrimZ(3.15, 17.05, 18.25, 2.28);

  // U3 Upper Master Bedroom (Z=10.8..14.95) — Open north hallway directly from Upper Master Suite door!
  wallX(0.2, 1.9, 14.95, 0.12, []); // Solid north wall behind u3N Bath (corridor X=1.90..3.15 stays open into bedroom!)
  const u3BedN = createBed(mats, false, mats.bedDuvetLight, true);
  u3BedN.position.set(1.22, 0, 11.95);
  group.add(u3BedN); // Headboard flush against North wall Z=10.80 facing South!
  addColliderBox(colliders, 1.22, 11.95, 1.08, 2.08);
  const u3DeskN = createDeskAndChair(mats, 1.05, 0.52);
  u3DeskN.position.set(1.05, 0, 14.86);
  u3DeskN.rotation.y = Math.PI; // Flush against South bath wall facing North
  group.add(u3DeskN);

  // U3 Central Vestibule doors opening NORTH into Upper Master Suite (Z=17.05) and SOUTH into Lower Master Suite (Z=18.25)!
  wallX(0.2, 3.15, 17.05, 0.12, [{ a: 2.0, b: 2.9, bottom: 0, top: DOOR_H, kind: 'door' }]);
  placeDoorX(2.45, 17.05, 0.9, 1, -1); // East hinge, swings inward North against East wall (bath door stays 100% clear!)
  wallX(1.9, 3.15, 18.25, 0.12, [{ a: 2.0, b: 2.9, bottom: 0, top: DOOR_H, kind: 'door' }]);
  placeDoorX(2.45, 18.25, 0.9, 1, 1); // East hinge, swings inward South against East wall (bath door stays 100% clear!)

  // U3 North Full Bath (X=0.2..1.9, Z=14.95..17.05)
  wallZ(14.95, 19.75, 1.9, 0.12, [
    { a: 15.95, b: 16.75, bottom: 0, top: DOOR_H, kind: 'door' }, // u3N Bath door (south half)
    { a: 18.8, b: 19.6, bottom: 0, top: DOOR_H, kind: 'door' }, // u3S Bath door (south end)
  ]);
  placeDoorZ(1.9, 16.35, 0.8, -1, -1); // South hinge, swings inward West
  placeDoorZ(1.9, 19.2, 0.8, -1, -1); // South hinge, swings inward West
  addBathTileLining(0.2, 1.9, 14.95, 17.05, 'E');
  // Exact fixtures from image_5e6d3def.png: Shower (NW), Vanity sink (NE facing South), Western toilet (SW facing East)
  const u3NShower = createShowerEnclosure(mats, 0.86, 0.86, 'front');
  u3NShower.position.set(0.65, 0, 15.42);
  group.add(u3NShower);
  const u3NSink = createVanitySink(mats, 0.54);
  u3NSink.position.set(1.48, 0, 15.05);
  u3NSink.rotation.y = Math.PI; // Flush on North wall facing South
  group.add(u3NSink);
  const u3NWC = createWesternToilet(mats);
  u3NWC.position.set(0.6, 0, 16.58);
  u3NWC.rotation.y = Math.PI / 2; // Flush on West wall facing East
  group.add(u3NWC);

  // U3 South Full Bath (X=0.2..1.9, Z=17.05..19.75)
  wallX(0.2, 1.9, 19.75, 0.12, []); // Solid south bath wall (corridor X=1.90..3.15 stays open into SW Master Bedroom!)
  addBathTileLining(0.2, 1.9, 17.05, 19.75, 'E');
  // Exact fixtures from image_5e6d3def.png: Shower (NW), Western toilet (Mid-W facing East), Vanity sink (SW facing East)
  const u3SShower = createShowerEnclosure(mats, 0.88, 0.9, 'front');
  u3SShower.position.set(0.66, 0, 17.56);
  group.add(u3SShower);
  const u3SWC = createWesternToilet(mats);
  u3SWC.position.set(0.6, 0, 18.42);
  u3SWC.rotation.y = Math.PI / 2; // Flush on West wall facing East
  group.add(u3SWC);
  const u3SSink = createVanitySink(mats, 0.58);
  u3SSink.position.set(0.22, 0, 19.24);
  u3SSink.rotation.y = -Math.PI / 2; // Flush on West wall facing East!
  group.add(u3SSink);

  // U3 SW Master Bedroom (X=0.2..3.15, Z=19.75..25.05) — Closet + pillar on North wall, double bed W, desk E!
  const u3MWard = createWardrobe(mats, 1.25);
  u3MWard.position.set(0.88, 0, 19.83);
  group.add(u3MWard);
  addColliderBox(colliders, 0.88, 20.13, 1.25, 0.6);
  addBox(0.36, H, 0.44, 1.72, H / 2, 20.04, mats.wall, true, true);
  const u3MBed = createBed(mats, true, mats.bedDuvetSage, true);
  u3MBed.position.set(1.3, 0, 22.7);
  u3MBed.rotation.y = Math.PI / 2;
  group.add(u3MBed);
  addColliderBox(colliders, 1.3, 22.7, 2.08, 1.72);
  const u3MDesk = createDeskAndChair(mats, 1.0, 0.52);
  u3MDesk.position.set(3.04, 0, 24.3);
  u3MDesk.rotation.y = -Math.PI / 2; // Flush against East wall facing West
  group.add(u3MDesk);

  addSoftLight(5.8, 2.75, 16.5, 2.5, 8);
  addSoftLight(5.8, 2.75, 21.0, 2.8, 10);
  addSoftLight(1.6, 2.75, 12.6, 1.5, 6);
  addSoftLight(1.6, 2.75, 22.5, 1.6, 6);

  // =========================================================================
  // 8. UNIT 4 — SOUTH-EAST (148.66 m²) — Exact match to image_f773d45a.png
  // =========================================================================
  // U4 Guest WC (exact 160 × 220cm: X=8.52..10.2, Z=12.75..14.95)
  wallZ(12.75, 14.95, 10.2, 0.12, [{ a: 13.6, b: 14.35, bottom: 0, top: DOOR_H, kind: 'door' }]);
  placeDoorZ(10.2, 13.975, 0.75, -1, -1); // South hinge, swings inward West along south wall
  wallX(8.52, 10.2, 14.95, 0.12, []);
  addBathTileLining(8.52, 10.2, 12.75, 14.95, 'E');
  // Exact fixtures from image_b7716174.png: Vanity sink (N facing S), Western toilet (Mid-W facing E), Iranian squat toilet (SW facing E)
  const u4GuestSink = createVanitySink(mats, 0.56);
  u4GuestSink.position.set(9.58, 0, 12.8);
  u4GuestSink.rotation.y = Math.PI; // Flush on North wall facing South
  group.add(u4GuestSink);
  const u4GuestWestern = createWesternToilet(mats);
  u4GuestWestern.position.set(8.94, 0, 13.62);
  u4GuestWestern.rotation.y = Math.PI / 2;
  group.add(u4GuestWestern);
  const u4GuestIranian = createIranianToilet(mats);
  u4GuestIranian.position.set(8.96, 0, 14.46);
  u4GuestIranian.rotation.y = Math.PI / 2;
  group.add(u4GuestIranian);

  // U4 Inner Bedroom (2.90 × 3.00, directly south of East Void, X=12.99..15.85, Z=12.75..15.8)
  wallZ(12.75, 15.8, 12.99, 0.14, []); // West wall toward foyer/dining
  wallX(12.99, 15.85, 15.8, 0.14, []); // South wall toward TV lounge
  wallZ(12.75, 15.8, 15.85, 0.14, [{ a: 14.1, b: 14.95, bottom: 0, top: DOOR_H, kind: 'door' }]);
  placeDoorZ(15.85, 14.525, 0.85, 1, -1);
  const u4InnerBed = createBed(mats, false, mats.bedDuvetLight, true);
  u4InnerBed.position.set(14.05, 0, 13.92);
  u4InnerBed.rotation.y = Math.PI / 2;
  group.add(u4InnerBed);
  addColliderBox(colliders, 14.05, 13.92, 2.08, 1.1);
  const u4InnerWard = createWardrobe(mats, 1.55);
  u4InnerWard.position.set(14.05, 0, 15.72);
  u4InnerWard.rotation.y = Math.PI;
  group.add(u4InnerWard);
  addColliderBox(colliders, 14.05, 15.42, 1.55, 0.6);

  // U4 South Foyer Partition (exact CAD 160cm solid nib X=11.40..12.99 + 120cm open portal X=10.20..11.40 at Z=14.95!)
  wallX(11.4, 12.99, 14.95, 0.12, []);
  addBox(1.2, 0.16, 0.14, 10.8, H - 0.08, 14.95, mats.wall, false, false);

  // MODERN SHOE CABINET & COAT RACK (جاکفشی و رخت‌آویز مدرن) flush along the East wall of the foyer — leaves entry 100% open!
  const u4FoyerUnit = createShoeCoatUnit(mats, 1.82, 0.3);
  u4FoyerUnit.position.set(12.92, 0, 13.85);
  u4FoyerUnit.rotation.y = -Math.PI / 2;
  group.add(u4FoyerUnit);
  addColliderBox(colliders, 12.77, 13.85, 0.3, 1.82);

  // U4 GRAND OPEN LIVING / FAMILY / DINING AREA (7.50 × 8.23)
  const u4Dining = createDiningSet(mats, 8, 1.08, 2.35);
  u4Dining.position.set(10.15, 0, 17.0);
  group.add(u4Dining);
  addColliderBox(colliders, 10.15, 17.0, 1.08, 2.35);
  const u4Pend = createPendantLight(mats, H, 1.3);
  u4Pend.position.set(10.15, 0, 17.0);
  group.add(u4Pend);

  // U4 West-South Formal Seating Cluster
  const u4RugFormal = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.2), mats.rugNeutral);
  u4RugFormal.rotation.x = -Math.PI / 2;
  u4RugFormal.position.set(10.55, 0.014, 20.6);
  group.add(u4RugFormal);

  const u4SofaN = createSofa(mats, 1.9, 0.86, mats.fabricCream, mats.pillowAccent2);
  u4SofaN.position.set(10.65, 0, 19.25);
  group.add(u4SofaN);
  addColliderBox(colliders, 10.65, 19.25, 1.9, 0.86);
  const u4SideNW = createSideTable(mats, true);
  u4SideNW.position.set(9.12, 0, 19.12);
  group.add(u4SideNW);

  const u4SofaS = createSofa(mats, 1.9, 0.86, mats.fabricCream, mats.pillowAccent1);
  u4SofaS.position.set(10.65, 0, 22.05);
  u4SofaS.rotation.y = Math.PI;
  group.add(u4SofaS);
  addColliderBox(colliders, 10.65, 22.05, 1.9, 0.86);
  const u4SideSW = createSideTable(mats, true);
  u4SideSW.position.set(9.12, 0, 22.08);
  group.add(u4SideSW);

  const u4CT = createCoffeeTable(mats, 0.65, 1.18);
  u4CT.position.set(10.45, 0, 20.65);
  group.add(u4CT);
  addColliderBox(colliders, 10.45, 20.65, 0.65, 1.18);

  for (const az of [19.8, 20.65, 21.5]) {
    const ac = createArmchair(mats, mats.fabricTaupe, mats.pillowAccent3);
    ac.position.set(9.12, 0, az);
    ac.rotation.y = Math.PI / 2;
    group.add(ac);
  }

  // U4 East Family TV Lounge (Clean 90° L-sectional sofa with ZERO overlap + square coffee table!)
  const u4RugTV = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.8), mats.rugWarm);
  u4RugTV.rotation.x = -Math.PI / 2;
  u4RugTV.position.set(14.15, 0.014, 18.2);
  group.add(u4RugTV);

  const secN = createSofa(mats, 2.4, 0.86, mats.fabricSlate, mats.pillowAccent3);
  secN.position.set(14.0, 0, 16.95);
  group.add(secN);
  addColliderBox(colliders, 14.0, 16.95, 2.4, 0.86);

  const secW = createSofa(mats, 2.1, 0.86, mats.fabricSlate, mats.pillowAccent1);
  secW.position.set(13.23, 0, 18.43);
  secW.rotation.y = Math.PI / 2;
  group.add(secW);
  addColliderBox(colliders, 13.23, 18.43, 0.86, 2.1);

  const u4SqCT = createCoffeeTable(mats, 0.9, 0.9, false);
  u4SqCT.position.set(14.55, 0, 18.4);
  group.add(u4SqCT);
  addColliderBox(colliders, 14.55, 18.4, 0.9, 0.9);

  const u4TV = createTVUnit(mats, 1.9);
  u4TV.position.set(15.96, 0, 18.25);
  u4TV.rotation.y = -Math.PI / 2;
  group.add(u4TV);

  // U4 FULL OPEN KITCHEN (X=13.00..15.99, Z=20.30..25.05, 3.00 × 4.75m — matches image_bf532a78.png & image_2336a9b0.png!)
  // Partial ~33% wing wall on East side shielding the north edge of the East kitchen cabinets from TV lounge
  wallX(15.0, 16.05, 20.3, 0.14, []);
  // Subtle ceiling beam spanning the wide open kitchen entrance (X=13.00..15.00)
  addBox(2.0, 0.14, 0.18, 14.0, H - 0.07, 20.3, mats.wall, false, false);

  // East wall continuous kitchen cabinetry: Sink run + Stove/Hood run + SE Fridge
  const u4KitE1 = createKitchenRun(mats, 2.0, { hasSink: true, hasUpper: true });
  u4KitE1.position.set(15.96, 0, 21.65);
  u4KitE1.rotation.y = -Math.PI / 2;
  group.add(u4KitE1);
  addColliderBox(colliders, 15.65, 21.65, 0.62, 2.0);

  const u4KitE2 = createKitchenRun(mats, 1.45, { hasStove: true, hasUpper: true, hasHood: true });
  u4KitE2.position.set(15.96, 0, 23.38);
  u4KitE2.rotation.y = -Math.PI / 2;
  group.add(u4KitE2);
  addColliderBox(colliders, 15.65, 23.38, 0.62, 1.45);

  const u4Fridge = createFridge(mats);
  u4Fridge.position.set(15.96, 0, 24.54);
  u4Fridge.rotation.y = -Math.PI / 2;
  group.add(u4Fridge);
  addColliderBox(colliders, 15.6, 24.54, 0.72, 0.84);

  // Sunny low prep counter along South exterior window wall (hasUpper: false so daylight pours in; shifted slightly East so balcony slider X=13.00 stays wide clear!)
  const u4KitS = createKitchenRun(mats, 1.5, { hasUpper: false });
  u4KitS.position.set(14.32, 0, 24.94);
  u4KitS.rotation.y = Math.PI;
  group.add(u4KitS);
  addColliderBox(colliders, 14.32, 24.63, 1.5, 0.62);

  // Breakfast Bar Peninsula along West edge of kitchen (X=13.05, Z=20.90..22.95) + 3 elevated round bar stools!
  // Leaves wide open entry straight from TV Lounge (X=13.33..15.00, Z=20.30)!
  addBox(0.56, 0.9, 2.05, 13.05, 0.45, 21.925, mats.walnut, true, true);
  addBox(0.68, 0.045, 2.12, 12.99, 0.92, 21.925, mats.counterLight, false, false);
  for (const [pi, pz] of [
    [0, 21.22],
    [1, 21.92],
    [2, 22.62],
  ] as const) {
    const stool = createPouf(mats, pi === 1 ? mats.pillowAccent3 : mats.fabricTaupe);
    stool.position.set(12.46, 0, pz);
    stool.scale.set(0.86, 1.48, 0.86);
    group.add(stool);
  }
  const u4KitPend = createPendantLight(mats, H, 1.1);
  u4KitPend.position.set(13.05, 0, 21.925);
  u4KitPend.rotation.y = Math.PI / 2;
  group.add(u4KitPend);

  // Walk-through sliding glass door separating indoor Kitchen (X=13.0..15.99) from outdoor BAL- (X=8.45..13.0)!
  wallZ(23.05, 25.05, 13.0, 0.14, [
    { a: 23.15, b: 24.3, bottom: 0, top: 2.45, kind: 'slider' },
  ]);

  // U4 MAIN SOUTH BALCONY (BAL-, exact 4.50 × 2.00m: X=8.45..13.00, Z=23.05..25.05!)
  wallX(8.45, 13.0, 23.05, 0.16, [
    { a: 9.4, b: 12.2, bottom: 0, top: 2.5, kind: 'slider' },
  ]);
  // Potted greenery on the 4.50 × 2.00m balcony (kept clear of both the living room & kitchen balcony sliders!)
  const tp1 = createPlant(mats, 1.0);
  tp1.position.set(11.85, 0, 24.55);
  group.add(tp1);
  const tp2 = createPlant(mats, 0.85);
  tp2.position.set(9.1, 0, 24.25);
  group.add(tp2);

  // U4 East Bedroom Wing (X=15.85..19.04 vestibule, X=16.05..19.04 Master/Living boundary)
  // Vestibule space between Inner Bedroom, Mid-East Bedroom & Master Bedroom shifts LEFT to X=15.85 matching image_498acfc3.png!
  wallZ(16.92, 25.05, 16.05, 0.14, []);
  addArchTrimZ(15.92, 15.82, 16.92, 2.28);
  wallX(15.85, 16.05, 12.75, 0.14, []);
  wallZ(10.8, 12.75, 16.05, 0.14, []);

  // U4 Middle-East Bedroom (3.00 × 3.20, Z=10.8..14.15)
  wallX(15.85, 19.04, 14.15, 0.12, [{ a: 16.18, b: 17.03, bottom: 0, top: DOOR_H, kind: 'door' }]);
  placeDoorX(16.605, 14.15, 0.85, -1, -1);
  const u4MidBed = createBed(mats, false, mats.bedDuvetLight, true);
  u4MidBed.position.set(17.95, 0, 12.15);
  u4MidBed.rotation.y = -Math.PI / 2;
  group.add(u4MidBed);
  addColliderBox(colliders, 17.95, 12.15, 2.08, 1.15);
  const u4MidDesk = createDeskAndChair(mats, 1.0, 0.54);
  u4MidDesk.position.set(18.96, 0, 13.45);
  u4MidDesk.rotation.y = -Math.PI / 2;
  group.add(u4MidDesk);

  // U4 Two Stacked Full Bathrooms (along east facade, X=17.34..19.04)
  // North Bath opens into the shared East bedroom corridor; South Bath is EN-SUITE inside SE Master Bedroom!
  wallZ(14.15, 19.25, 17.34, 0.12, [
    { a: 14.8, b: 15.6, bottom: 0, top: DOOR_H, kind: 'door' }, // Shared hallway bath door
    { a: 17.35, b: 18.15, bottom: 0, top: DOOR_H, kind: 'door' }, // Private SE Master en-suite bath door!
  ]);
  placeDoorZ(17.34, 15.2, 0.8, 1, 1);
  placeDoorZ(17.34, 17.75, 0.8, 1, 1); // North hinge, swings inward East clear of shower & Master entry!
  wallX(17.34, 19.04, 16.55, 0.12, []); // Divider between North Bath and Master en-suite Bath
  // SE Master Bedroom entry door moved NORTH to Z=16.92, spanning from widened left vestibule wall X=15.85 to 17.34!
  wallX(15.85, 17.34, 16.92, 0.12, [{ a: 16.12, b: 17.02, bottom: 0, top: DOOR_H, kind: 'door' }]);
  placeDoorX(16.57, 16.92, 0.9, 1, 1); // East hinge, swings inward South into private Master suite!
  // South wall of en-suite bath ONLY (vestibule X=16.05..17.34 stays 100% open into Master Bedroom!)
  wallX(17.34, 19.04, 19.25, 0.12, []);

  addBathTileLining(17.34, 19.04, 14.15, 16.55, 'W');
  const u4NShower = createShowerEnclosure(mats, 0.88, 0.9, 'left');
  u4NShower.position.set(18.54, 0, 14.72);
  group.add(u4NShower);
  const u4NSink = createVanitySink(mats, 0.58);
  u4NSink.position.set(18.98, 0, 15.55);
  u4NSink.rotation.y = Math.PI / 2; // Flush on East wall facing West!
  group.add(u4NSink);
  const u4NWC = createWesternToilet(mats);
  u4NWC.position.set(18.55, 0, 16.12);
  u4NWC.rotation.y = -Math.PI / 2;
  group.add(u4NWC);

  // SE Master En-Suite Bathroom — exact fixtures from image_357edce0.png (Shower N, Western toilet W facing E, Sink E facing W)
  addBathTileLining(17.34, 19.04, 16.55, 19.25, 'W');
  const u4SShower = createShowerEnclosure(mats, 0.9, 0.86, 'left');
  u4SShower.position.set(18.54, 0, 17.05);
  group.add(u4SShower);
  const u4SWC = createWesternToilet(mats);
  u4SWC.position.set(17.78, 0, 18.62);
  u4SWC.rotation.y = Math.PI / 2; // Flush on West wall facing East!
  group.add(u4SWC);
  const u4SSink = createVanitySink(mats, 0.62);
  u4SSink.position.set(18.98, 0, 18.55);
  u4SSink.rotation.y = Math.PI / 2; // Flush on East wall facing West!
  group.add(u4SSink);

  // U4 SE Master Bedroom (3.00 × 5.02 + private en-suite foyer, X=16.05..19.04, Z=16.92..25.05 — matches image_357edce0.png!)
  // Closet alcove stub wall on West side of wardrobe
  wallZ(19.25, 19.93, 17.34, 0.12, []);
  const u4MWard = createWardrobe(mats, 1.62);
  u4MWard.position.set(18.19, 0, 19.33);
  group.add(u4MWard);
  addColliderBox(colliders, 18.19, 19.63, 1.62, 0.6);
  const u4MDesk = createDeskAndChair(mats, 1.0, 0.54);
  u4MDesk.position.set(18.96, 0, 21.05);
  u4MDesk.rotation.y = -Math.PI / 2; // Flush against East wall facing West (keeps South window open!)
  group.add(u4MDesk);
  const u4MBed = createBed(mats, true, mats.bedDuvetSage, true);
  u4MBed.position.set(17.95, 0, 23.15);
  u4MBed.rotation.y = -Math.PI / 2;
  group.add(u4MBed);
  addColliderBox(colliders, 17.92, 23.15, 2.08, 1.72);

  // Soft interior lighting Unit 4
  addSoftLight(10.5, 2.75, 17.0, 2.6, 10);
  addSoftLight(10.7, 2.75, 20.8, 2.8, 10);
  addSoftLight(14.3, 2.75, 18.0, 2.8, 10);
  addSoftLight(14.5, 2.75, 21.8, 2.4, 7.5); // Warm bright kitchen lighting
  addSoftLight(17.5, 2.75, 22.4, 1.8, 7);
  addSoftLight(14.5, 2.75, 14.1, 1.5, 6);

  // Skip heavy shadow flags if software GL
  if (isSoftwareGl) {
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).castShadow = false;
        (obj as THREE.Mesh).receiveShadow = false;
      }
    });
  }

  // Batch all static meshes by material + shadow flags to slash draw calls from ~2,500+ to ~70
  const batchedGroup = batchStaticMeshes(group);

  return {
    group: batchedGroup,
    colliders,
    // Spawn in West Common Corridor facing EAST (+X) directly at the open West door of the 200×220cm double-sided elevator!
    spawnPosition: new THREE.Vector3(7.25, 1.65, 11.6),
    spawnYaw: -Math.PI / 2,
    bounds: { minX: 0.45, maxX: 18.78, minZ: 0.45, maxZ: 24.7 },
  };
}
