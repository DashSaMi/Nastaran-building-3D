/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { TextureSet } from './textures';

export interface MaterialLibrary {
  wall: THREE.MeshStandardMaterial;
  ceiling: THREE.MeshStandardMaterial;
  baseboard: THREE.MeshStandardMaterial;
  columnYellow: THREE.MeshStandardMaterial;
  marbleFloor: THREE.MeshStandardMaterial;
  oakFloor: THREE.MeshStandardMaterial;
  travertineFloor: THREE.MeshStandardMaterial;
  bathFloor: THREE.MeshStandardMaterial;
  bathWall: THREE.MeshStandardMaterial;
  balconyDeck: THREE.MeshStandardMaterial;
  voidWall: THREE.MeshStandardMaterial;
  stairStone: THREE.MeshStandardMaterial;
  walnut: THREE.MeshStandardMaterial;
  lightOak: THREE.MeshStandardMaterial;
  darkMetal: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  brushedSteel: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  porcelain: THREE.MeshStandardMaterial;
  counterDark: THREE.MeshStandardMaterial;
  counterLight: THREE.MeshStandardMaterial;
  cabinetWhite: THREE.MeshStandardMaterial;
  cabinetTaupe: THREE.MeshStandardMaterial;
  fabricCream: THREE.MeshStandardMaterial;
  fabricTaupe: THREE.MeshStandardMaterial;
  fabricSlate: THREE.MeshStandardMaterial;
  pillowAccent1: THREE.MeshStandardMaterial;
  pillowAccent2: THREE.MeshStandardMaterial;
  pillowAccent3: THREE.MeshStandardMaterial;
  bedSheet: THREE.MeshStandardMaterial;
  bedDuvetLight: THREE.MeshStandardMaterial;
  bedDuvetSage: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  glassRailing: THREE.MeshStandardMaterial;
  showerGlass: THREE.MeshStandardMaterial;
  mirror: THREE.MeshStandardMaterial;
  tvScreen: THREE.MeshStandardMaterial;
  emissiveWarm: THREE.MeshStandardMaterial;
  emissiveCool: THREE.MeshStandardMaterial;
  leafDark: THREE.MeshStandardMaterial;
  leafBright: THREE.MeshStandardMaterial;
  soil: THREE.MeshStandardMaterial;
  ceramicPot: THREE.MeshStandardMaterial;
  rugNeutral: THREE.MeshStandardMaterial;
  rugWarm: THREE.MeshStandardMaterial;
  elevatorFloor: THREE.MeshStandardMaterial;
  elevatorCop: THREE.MeshBasicMaterial;
  hallCall: THREE.MeshBasicMaterial;
  garageFloor: THREE.MeshStandardMaterial;
  garageAisle: THREE.MeshStandardMaterial;
  garageWall: THREE.MeshStandardMaterial;
  garageLineYellow: THREE.MeshStandardMaterial;
  garageLineWhite: THREE.MeshStandardMaterial;
  garageHazardBlack: THREE.MeshStandardMaterial;
  storageDoor: THREE.MeshStandardMaterial;
  carWhite: THREE.MeshStandardMaterial;
  carSilver: THREE.MeshStandardMaterial;
  carCharcoal: THREE.MeshStandardMaterial;
  carNavy: THREE.MeshStandardMaterial;
  carSage: THREE.MeshStandardMaterial;
  tireRubber: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createMaterials(tex: TextureSet, isSoftwareGl: boolean): MaterialLibrary {
  const created: THREE.Material[] = [];
  const reg = <T extends THREE.Material>(m: T): T => {
    created.push(m);
    return m;
  };

  // Clone helper for textures that need custom repeat per floor/room
  const repeat = (t: THREE.CanvasTexture, x: number, y: number) => {
    const c = t.clone();
    c.repeat.set(x, y);
    c.needsUpdate = true;
    return c;
  };

  const wall = reg(
    new THREE.MeshStandardMaterial({
      map: tex.plasterMap,
      color: 0xf7f3ec,
      roughness: 0.88,
      metalness: 0.0,
    })
  );

  const ceiling = reg(
    new THREE.MeshStandardMaterial({
      color: 0xfaf7f2,
      roughness: 0.92,
      metalness: 0.0,
    })
  );

  const baseboard = reg(
    new THREE.MeshStandardMaterial({
      color: 0x4b3d32,
      roughness: 0.55,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  // CAD standard structural concrete column yellow (high visibility, matte non-glare finish)
  const columnYellow = reg(
    new THREE.MeshStandardMaterial({
      color: 0xf0be28,
      roughness: 0.72,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  const marbleFloor = reg(
    new THREE.MeshStandardMaterial({
      map: repeat(tex.marbleMap, 4, 4),
      roughnessMap: repeat(tex.marbleRough, 4, 4),
      roughness: 0.25,
      metalness: 0.06,
    })
  );

  const oakFloor = reg(
    new THREE.MeshStandardMaterial({
      map: repeat(tex.oakParquetMap, 5, 5),
      bumpMap: repeat(tex.oakParquetBump, 5, 5),
      bumpScale: 0.008,
      roughness: 0.52,
      metalness: 0.0,
    })
  );

  const travertineFloor = reg(
    new THREE.MeshStandardMaterial({
      map: repeat(tex.travertineMap, 3, 3),
      roughness: 0.42,
      metalness: 0.02,
    })
  );

  const bathFloor = reg(
    new THREE.MeshStandardMaterial({
      map: repeat(tex.bathTileMap, 2, 2),
      roughness: 0.32,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );

  const bathWall = reg(
    new THREE.MeshStandardMaterial({
      map: repeat(tex.bathWallTileMap, 2, 2),
      roughness: 0.22,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  const balconyDeck = reg(
    new THREE.MeshStandardMaterial({
      map: repeat(tex.balconyDeckMap, 2, 3),
      bumpMap: repeat(tex.balconyDeckBump, 2, 3),
      bumpScale: 0.02,
      roughness: 0.72,
      metalness: 0.0,
    })
  );

  const voidWall = reg(
    new THREE.MeshStandardMaterial({
      map: repeat(tex.voidWallMap, 2, 3),
      roughness: 0.85,
      metalness: 0.0,
    })
  );

  const stairStone = reg(
    new THREE.MeshStandardMaterial({
      map: tex.stairStoneMap,
      roughness: 0.45,
      metalness: 0.04,
    })
  );

  const walnut = reg(
    new THREE.MeshStandardMaterial({
      map: tex.walnutWoodMap,
      roughness: 0.46,
      metalness: 0.04,
    })
  );

  const lightOak = reg(
    new THREE.MeshStandardMaterial({
      color: 0xc9ab82,
      roughness: 0.5,
      metalness: 0.0,
    })
  );

  const darkMetal = reg(
    new THREE.MeshStandardMaterial({
      color: 0x26292e,
      roughness: 0.35,
      metalness: 0.82,
    })
  );

  const chrome = reg(
    new THREE.MeshStandardMaterial({
      color: 0xe6ebf0,
      roughness: 0.14,
      metalness: 0.96,
    })
  );

  const brushedSteel = reg(
    new THREE.MeshStandardMaterial({
      map: tex.brushedSteelMap,
      color: 0xd8dde2,
      roughness: 0.28,
      metalness: 0.88,
    })
  );

  const brass = reg(
    new THREE.MeshStandardMaterial({
      color: 0xc7a35f,
      roughness: 0.28,
      metalness: 0.88,
    })
  );

  const porcelain = reg(
    new THREE.MeshStandardMaterial({
      color: 0xfbfbfa,
      roughness: 0.12,
      metalness: 0.06,
    })
  );

  const counterDark = reg(
    new THREE.MeshStandardMaterial({
      color: 0x2f3134,
      roughness: 0.22,
      metalness: 0.08,
    })
  );

  const counterLight = reg(
    new THREE.MeshStandardMaterial({
      color: 0xede8df,
      roughness: 0.2,
      metalness: 0.04,
    })
  );

  const cabinetWhite = reg(
    new THREE.MeshStandardMaterial({
      color: 0xf0ece4,
      roughness: 0.38,
      metalness: 0.02,
    })
  );

  const cabinetTaupe = reg(
    new THREE.MeshStandardMaterial({
      color: 0x9b9082,
      roughness: 0.44,
      metalness: 0.02,
    })
  );

  const fabricCream = reg(
    new THREE.MeshStandardMaterial({
      map: tex.fabricLightMap,
      roughness: 0.9,
      metalness: 0.0,
    })
  );

  const fabricTaupe = reg(
    new THREE.MeshStandardMaterial({
      map: tex.fabricWarmMap,
      roughness: 0.9,
      metalness: 0.0,
    })
  );

  const fabricSlate = reg(
    new THREE.MeshStandardMaterial({
      map: tex.fabricSlateMap,
      roughness: 0.9,
      metalness: 0.0,
    })
  );

  const pillowAccent1 = reg(new THREE.MeshStandardMaterial({ color: 0xb6704e, roughness: 0.9 }));
  const pillowAccent2 = reg(new THREE.MeshStandardMaterial({ color: 0x5c7268, roughness: 0.9 }));
  const pillowAccent3 = reg(new THREE.MeshStandardMaterial({ color: 0xd0a96e, roughness: 0.9 }));

  const bedSheet = reg(new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.88 }));
  const bedDuvetLight = reg(new THREE.MeshStandardMaterial({ color: 0xded6c8, roughness: 0.92 }));
  const bedDuvetSage = reg(new THREE.MeshStandardMaterial({ color: 0x86948a, roughness: 0.92 }));

  const glass = reg(
    new THREE.MeshStandardMaterial({
      color: 0xdceeff,
      transparent: true,
      opacity: isSoftwareGl ? 0.24 : 0.22,
      roughness: 0.08,
      metalness: 0.1,
      depthWrite: false,
    })
  );

  const glassRailing = reg(
    new THREE.MeshStandardMaterial({
      color: 0xd6e8f2,
      transparent: true,
      opacity: 0.32,
      roughness: 0.06,
      metalness: 0.12,
      depthWrite: false,
    })
  );

  const showerGlass = reg(
    new THREE.MeshStandardMaterial({
      color: 0xd8ecef,
      transparent: true,
      opacity: 0.28,
      roughness: 0.06,
      metalness: 0.08,
      depthWrite: false,
    })
  );

  const mirror = reg(
    new THREE.MeshStandardMaterial({
      color: 0xe6edf2,
      roughness: 0.04,
      metalness: 0.98,
    })
  );

  const tvScreen = reg(
    new THREE.MeshStandardMaterial({
      color: 0x101317,
      roughness: 0.08,
      metalness: 0.45,
    })
  );

  const emissiveWarm = reg(
    new THREE.MeshStandardMaterial({
      color: 0xfff5e0,
      emissive: 0xffdfad,
      emissiveIntensity: 1.6,
      roughness: 0.2,
    })
  );

  const emissiveCool = reg(
    new THREE.MeshStandardMaterial({
      color: 0xf4f8ff,
      emissive: 0xe3eeff,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    })
  );

  const leafDark = reg(new THREE.MeshStandardMaterial({ color: 0x3b5c37, roughness: 0.72 }));
  const leafBright = reg(new THREE.MeshStandardMaterial({ color: 0x5c8048, roughness: 0.68 }));
  const soil = reg(new THREE.MeshStandardMaterial({ color: 0x3c2f23, roughness: 0.95 }));
  const ceramicPot = reg(new THREE.MeshStandardMaterial({ color: 0xe4ddd0, roughness: 0.42 }));

  const rugNeutral = reg(
    new THREE.MeshStandardMaterial({
      map: tex.rugPatternMap,
      roughness: 0.95,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  const rugWarm = reg(
    new THREE.MeshStandardMaterial({
      map: tex.rugWarmMap,
      roughness: 0.95,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  const elevatorFloor = reg(
    new THREE.MeshStandardMaterial({
      color: 0x26292d,
      roughness: 0.2,
      metalness: 0.25,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );

  const elevatorCop = reg(new THREE.MeshBasicMaterial({ map: tex.elevatorCopMap }));
  const hallCall = reg(new THREE.MeshBasicMaterial({ map: tex.hallCallMap }));

  // Parking & Storage (انباری) Level Materials
  const garageFloor = reg(
    new THREE.MeshStandardMaterial({
      color: 0x7a8086,
      roughness: 0.68,
      metalness: 0.04,
    })
  );
  const garageAisle = reg(
    new THREE.MeshStandardMaterial({
      color: 0x5c6268,
      roughness: 0.78,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const garageWall = reg(
    new THREE.MeshStandardMaterial({
      color: 0xd8dce0,
      roughness: 0.88,
      metalness: 0.0,
    })
  );
  const garageLineYellow = reg(
    new THREE.MeshStandardMaterial({
      color: 0xf0be28,
      roughness: 0.56,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const garageLineWhite = reg(
    new THREE.MeshStandardMaterial({
      color: 0xf0f2f4,
      roughness: 0.62,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const garageHazardBlack = reg(
    new THREE.MeshStandardMaterial({
      color: 0x1e2024,
      roughness: 0.55,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const storageDoor = reg(
    new THREE.MeshStandardMaterial({
      color: 0x4e606e,
      roughness: 0.42,
      metalness: 0.52,
    })
  );
  const carWhite = reg(new THREE.MeshStandardMaterial({ color: 0xebeff2, roughness: 0.24, metalness: 0.25 }));
  const carSilver = reg(new THREE.MeshStandardMaterial({ color: 0xaab2ba, roughness: 0.26, metalness: 0.65 }));
  const carCharcoal = reg(new THREE.MeshStandardMaterial({ color: 0x2c323a, roughness: 0.28, metalness: 0.55 }));
  const carNavy = reg(new THREE.MeshStandardMaterial({ color: 0x2a4262, roughness: 0.26, metalness: 0.45 }));
  const carSage = reg(new THREE.MeshStandardMaterial({ color: 0x5d7267, roughness: 0.28, metalness: 0.35 }));
  const tireRubber = reg(new THREE.MeshStandardMaterial({ color: 0x1c1e21, roughness: 0.88, metalness: 0.0 }));

  return {
    wall,
    ceiling,
    baseboard,
    columnYellow,
    marbleFloor,
    oakFloor,
    travertineFloor,
    bathFloor,
    bathWall,
    balconyDeck,
    voidWall,
    stairStone,
    walnut,
    lightOak,
    darkMetal,
    chrome,
    brushedSteel,
    brass,
    porcelain,
    counterDark,
    counterLight,
    cabinetWhite,
    cabinetTaupe,
    fabricCream,
    fabricTaupe,
    fabricSlate,
    pillowAccent1,
    pillowAccent2,
    pillowAccent3,
    bedSheet,
    bedDuvetLight,
    bedDuvetSage,
    glass,
    glassRailing,
    showerGlass,
    mirror,
    tvScreen,
    emissiveWarm,
    emissiveCool,
    leafDark,
    leafBright,
    soil,
    ceramicPot,
    rugNeutral,
    rugWarm,
    elevatorFloor,
    elevatorCop,
    hallCall,
    garageFloor,
    garageAisle,
    garageWall,
    garageLineYellow,
    garageLineWhite,
    garageHazardBlack,
    storageDoor,
    carWhite,
    carSilver,
    carCharcoal,
    carNavy,
    carSage,
    tireRubber,
    dispose: () => {
      created.forEach((m) => m.dispose());
    },
  };
}
