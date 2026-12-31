/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Simple deterministic pseudo-random helper for repeatable procedural textures */
function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export interface TextureSet {
  marbleMap: THREE.CanvasTexture;
  marbleRough: THREE.CanvasTexture;
  oakParquetMap: THREE.CanvasTexture;
  oakParquetBump: THREE.CanvasTexture;
  travertineMap: THREE.CanvasTexture;
  bathTileMap: THREE.CanvasTexture;
  bathWallTileMap: THREE.CanvasTexture;
  balconyDeckMap: THREE.CanvasTexture;
  balconyDeckBump: THREE.CanvasTexture;
  plasterMap: THREE.CanvasTexture;
  walnutWoodMap: THREE.CanvasTexture;
  brushedSteelMap: THREE.CanvasTexture;
  fabricLightMap: THREE.CanvasTexture;
  fabricWarmMap: THREE.CanvasTexture;
  fabricSlateMap: THREE.CanvasTexture;
  rugPatternMap: THREE.CanvasTexture;
  rugWarmMap: THREE.CanvasTexture;
  elevatorCopMap: THREE.CanvasTexture;
  hallCallMap: THREE.CanvasTexture;
  voidWallMap: THREE.CanvasTexture;
  artMaps: THREE.CanvasTexture[];
  stairStoneMap: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): TextureSet {
  const aniso = Math.min(maxAnisotropy || 1, 8);
  const all: THREE.CanvasTexture[] = [];
  const reg = (t: THREE.CanvasTexture) => {
    all.push(t);
    return t;
  };

  // 1. Polished cream/beige Calacatta marble tiles (Lobby & Common Corridors)
  const [mCanvas, mCtx] = makeCanvas(512, 512);
  const [mrCanvas, mrCtx] = makeCanvas(512, 512);
  {
    const rand = seededRandom(101);
    mCtx.fillStyle = '#efeae0';
    mCtx.fillRect(0, 0, 512, 512);
    mrCtx.fillStyle = '#303030';
    mrCtx.fillRect(0, 0, 512, 512);

    // Subtle tonal tile variation (2x2 large format tiles per repeat)
    for (let gy = 0; gy < 2; gy++) {
      for (let gx = 0; gx < 2; gx++) {
        const shade = 232 + Math.floor(rand() * 14);
        mCtx.fillStyle = `rgb(${shade}, ${shade - 5}, ${shade - 13})`;
        mCtx.fillRect(gx * 256, gy * 256, 256, 256);

        // Delicate veining per tile
        mCtx.save();
        mCtx.beginPath();
        mCtx.rect(gx * 256, gy * 256, 256, 256);
        mCtx.clip();
        for (let v = 0; v < 5; v++) {
          let vx = gx * 256 + rand() * 256;
          let vy = gy * 256 + rand() * 256;
          mCtx.beginPath();
          mCtx.moveTo(vx, vy);
          mCtx.strokeStyle =
            v % 2 === 0
              ? `rgba(175, 165, 150, ${0.14 + rand() * 0.14})`
              : `rgba(195, 178, 148, ${0.1 + rand() * 0.1})`;
          mCtx.lineWidth = 1 + rand() * 3.5;
          for (let s = 0; s < 10; s++) {
            vx += (rand() - 0.35) * 44;
            vy += (rand() - 0.4) * 34;
            mCtx.lineTo(vx, vy);
          }
          mCtx.stroke();
        }
        mCtx.restore();
      }
    }

    // Crisp fine grout lines
    mCtx.strokeStyle = '#c8c0b4';
    mCtx.lineWidth = 3;
    mrCtx.strokeStyle = '#b0b0b0';
    mrCtx.lineWidth = 4;
    for (const p of [0, 256]) {
      mCtx.beginPath();
      mCtx.moveTo(p, 0);
      mCtx.lineTo(p, 512);
      mCtx.moveTo(0, p);
      mCtx.lineTo(512, p);
      mCtx.stroke();

      mrCtx.beginPath();
      mrCtx.moveTo(p, 0);
      mrCtx.lineTo(p, 512);
      mrCtx.moveTo(0, p);
      mrCtx.lineTo(512, p);
      mrCtx.stroke();
    }
  }
  const marbleMap = reg(finalizeTexture(mCanvas, 1, 1, aniso, true));
  const marbleRough = reg(finalizeTexture(mrCanvas, 1, 1, aniso, false));

  // 2. Warm honey oak plank parquet flooring (Living rooms, dining, bedrooms)
  const [oCanvas, oCtx] = makeCanvas(512, 512);
  const [obCanvas, obCtx] = makeCanvas(512, 512);
  {
    const rand = seededRandom(202);
    oCtx.fillStyle = '#c9a67a';
    oCtx.fillRect(0, 0, 512, 512);
    obCtx.fillStyle = '#909090';
    obCtx.fillRect(0, 0, 512, 512);

    const rows = 8;
    const rowH = 512 / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      const offset = (r % 3) * 170;
      const plankCols = 3;
      const colW = 512 / plankCols;
      for (let c = -1; c <= plankCols; c++) {
        const x = c * colW + offset;
        const rCol = 192 + Math.floor((rand() - 0.5) * 28);
        const gCol = 156 + Math.floor((rand() - 0.5) * 24);
        const bCol = 114 + Math.floor((rand() - 0.5) * 20);
        oCtx.fillStyle = `rgb(${rCol},${gCol},${bCol})`;
        oCtx.fillRect(x, y, colW, rowH);

        // Wood grain streaks
        for (let g = 0; g < 16; g++) {
          const gy = y + rand() * rowH;
          oCtx.fillStyle = `rgba(${rCol - 24},${gCol - 22},${bCol - 18},${0.08 + rand() * 0.14})`;
          oCtx.fillRect(x, gy, colW, 1 + rand() * 2);
        }

        // Subtle plank joints
        oCtx.strokeStyle = 'rgba(110, 82, 52, 0.45)';
        oCtx.lineWidth = 2;
        oCtx.strokeRect(x, y, colW, rowH);

        obCtx.strokeStyle = '#303030';
        obCtx.lineWidth = 3;
        obCtx.strokeRect(x, y, colW, rowH);
      }
    }
  }
  const oakParquetMap = reg(finalizeTexture(oCanvas, 1, 1, aniso, true));
  const oakParquetBump = reg(finalizeTexture(obCanvas, 1, 1, aniso, false));

  // 3. Matte travertine large-format tiles (Kitchens)
  const [trCanvas, trCtx] = makeCanvas(512, 512);
  {
    const rand = seededRandom(303);
    trCtx.fillStyle = '#ddd6ca';
    trCtx.fillRect(0, 0, 512, 512);
    for (let gy = 0; gy < 2; gy++) {
      for (let gx = 0; gx < 2; gx++) {
        const base = 216 + Math.floor(rand() * 14);
        trCtx.fillStyle = `rgb(${base},${base - 6},${base - 14})`;
        trCtx.fillRect(gx * 256, gy * 256, 256, 256);
        for (let i = 0; i < 40; i++) {
          trCtx.fillStyle = `rgba(165, 152, 134, ${0.06 + rand() * 0.1})`;
          trCtx.fillRect(
            gx * 256 + rand() * 220,
            gy * 256 + rand() * 250,
            24 + rand() * 40,
            2 + rand() * 3
          );
        }
      }
    }
    trCtx.strokeStyle = '#b4ab9d';
    trCtx.lineWidth = 3;
    for (const p of [0, 256]) {
      trCtx.beginPath();
      trCtx.moveTo(p, 0);
      trCtx.lineTo(p, 512);
      trCtx.moveTo(0, p);
      trCtx.lineTo(512, p);
      trCtx.stroke();
    }
  }
  const travertineMap = reg(finalizeTexture(trCanvas, 1, 1, aniso, true));

  // 4. Bathroom floor ceramic grid tiles (light grey/white with dark grout)
  const [btCanvas, btCtx] = makeCanvas(512, 512);
  {
    const rand = seededRandom(404);
    const cells = 4;
    const size = 512 / cells;
    for (let r = 0; r < cells; r++) {
      for (let c = 0; c < cells; c++) {
        const v = 224 + Math.floor(rand() * 16);
        btCtx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
        btCtx.fillRect(c * size, r * size, size, size);
        // Subtle speckle
        for (let s = 0; s < 12; s++) {
          btCtx.fillStyle = 'rgba(180,185,190,0.22)';
          btCtx.fillRect(c * size + rand() * size, r * size + rand() * size, 3, 3);
        }
        btCtx.strokeStyle = '#a4acb2';
        btCtx.lineWidth = 4;
        btCtx.strokeRect(c * size, r * size, size, size);
      }
    }
  }
  const bathTileMap = reg(finalizeTexture(btCanvas, 1, 1, aniso, true));

  // 5. Bathroom wall tiles (horizontal subway/ceramic glossy tiles)
  const [bwCanvas, bwCtx] = makeCanvas(512, 512);
  {
    const rand = seededRandom(405);
    const rows = 8;
    const cols = 4;
    const rh = 512 / rows;
    const cw = 512 / cols;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const v = 238 + Math.floor(rand() * 12);
        bwCtx.fillStyle = `rgb(${v},${v},${v - 2})`;
        bwCtx.fillRect(c * cw, r * rh, cw, rh);
        bwCtx.strokeStyle = '#c5cbcf';
        bwCtx.lineWidth = 3;
        bwCtx.strokeRect(c * cw, r * rh, cw, rh);
      }
    }
  }
  const bathWallTileMap = reg(finalizeTexture(bwCanvas, 1, 1, aniso, true));

  // 6. Ribbed warm teak wood decking (Balconies & Recessed Terrace)
  const [bdCanvas, bdCtx] = makeCanvas(512, 512);
  const [bdbCanvas, bdbCtx] = makeCanvas(512, 512);
  {
    const rand = seededRandom(505);
    const slats = 12;
    const sh = 512 / slats;
    bdCtx.fillStyle = '#2d2116';
    bdCtx.fillRect(0, 0, 512, 512);
    bdbCtx.fillStyle = '#141414';
    bdbCtx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < slats; i++) {
      const y = i * sh;
      const rCol = 152 + Math.floor((rand() - 0.5) * 24);
      const gCol = 104 + Math.floor((rand() - 0.5) * 18);
      const bCol = 62 + Math.floor((rand() - 0.5) * 12);
      bdCtx.fillStyle = `rgb(${rCol},${gCol},${bCol})`;
      bdCtx.fillRect(0, y + 3, 512, sh - 6);
      bdbCtx.fillStyle = '#dcdcdc';
      bdbCtx.fillRect(0, y + 3, 512, sh - 6);
      for (let g = 0; g < 10; g++) {
        bdCtx.fillStyle = `rgba(95, 58, 30, ${0.12 + rand() * 0.14})`;
        bdCtx.fillRect(0, y + 4 + rand() * (sh - 8), 512, 1.5);
      }
    }
  }
  const balconyDeckMap = reg(finalizeTexture(bdCanvas, 1, 1, aniso, true));
  const balconyDeckBump = reg(finalizeTexture(bdbCanvas, 1, 1, aniso, false));

  // 7. Smooth warm off-white plaster walls
  const [pCanvas, pCtx] = makeCanvas(256, 256);
  {
    const rand = seededRandom(606);
    pCtx.fillStyle = '#f3efe8';
    pCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1800; i++) {
      const v = 232 + Math.floor(rand() * 20);
      pCtx.fillStyle = `rgba(${v},${v - 4},${v - 10},0.16)`;
      pCtx.fillRect(rand() * 256, rand() * 256, 2, 2);
    }
  }
  const plasterMap = reg(finalizeTexture(pCanvas, 2, 2, aniso, true));

  // 8. Warm walnut wood grain (Doors, cabinets, closets, furniture)
  const [wCanvas, wCtx] = makeCanvas(512, 512);
  {
    const rand = seededRandom(707);
    wCtx.fillStyle = '#7c5638';
    wCtx.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 512; x += 2) {
      const tone = 112 + Math.floor(Math.sin(x * 0.08) * 14 + (rand() - 0.5) * 18);
      wCtx.fillStyle = `rgb(${tone + 14},${tone - 18},${tone - 42})`;
      wCtx.fillRect(x, 0, 2, 512);
    }
  }
  const walnutWoodMap = reg(finalizeTexture(wCanvas, 1, 1, aniso, true));

  // 9. Brushed stainless steel (Elevator cabin, fridge, range hood)
  const [ssCanvas, ssCtx] = makeCanvas(256, 256);
  {
    const rand = seededRandom(808);
    ssCtx.fillStyle = '#cfd4d9';
    ssCtx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y++) {
      const v = 195 + Math.floor((rand() - 0.5) * 28);
      ssCtx.fillStyle = `rgba(${v},${v + 2},${v + 5},0.35)`;
      ssCtx.fillRect(0, y, 256, 1);
    }
  }
  const brushedSteelMap = reg(finalizeTexture(ssCanvas, 1, 1, aniso, true));

  // 10. Fabric textures (sofas, armchairs, bedding)
  const makeFabric = (baseHex: string, seed: number) => {
    const [fc, fx] = makeCanvas(128, 128);
    const rand = seededRandom(seed);
    fx.fillStyle = baseHex;
    fx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 4) {
      for (let x = 0; x < 128; x += 4) {
        const light = rand() > 0.5;
        fx.fillStyle = light ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
        fx.fillRect(x, y, 2, 2);
        fx.fillRect(x + 2, y + 2, 2, 2);
      }
    }
    return reg(finalizeTexture(fc, 3, 3, aniso, true));
  };
  const fabricLightMap = makeFabric('#e5dfd4', 901);
  const fabricWarmMap = makeFabric('#c6b49d', 902);
  const fabricSlateMap = makeFabric('#5f6d78', 903);

  // 11. Woven modern rugs
  const makeRug = (bg: string, accent: string, border: string) => {
    const [rc, rx] = makeCanvas(512, 512);
    rx.fillStyle = bg;
    rx.fillRect(0, 0, 512, 512);
    rx.strokeStyle = border;
    rx.lineWidth = 22;
    rx.strokeRect(24, 24, 464, 464);
    rx.strokeStyle = accent;
    rx.lineWidth = 5;
    rx.strokeRect(52, 52, 408, 408);
    // Subtle geometric diamond weave
    rx.strokeStyle = accent;
    rx.globalAlpha = 0.25;
    rx.lineWidth = 2;
    for (let i = 80; i < 440; i += 60) {
      rx.beginPath();
      rx.moveTo(i, 60);
      rx.lineTo(i + 30, 256);
      rx.lineTo(i, 452);
      rx.stroke();
    }
    rx.globalAlpha = 1;
    return reg(finalizeTexture(rc, 1, 1, aniso, true));
  };
  const rugPatternMap = makeRug('#dfd9ce', '#8d8170', '#beb4a4');
  const rugWarmMap = makeRug('#d8cec0', '#9f6c47', '#b9a892');

  // 12. Elevator Car Operating Panel (COP) — Crisp illuminated buttons & floor indicator
  const [copCanvas, copCtx] = makeCanvas(256, 768);
  {
    // Dark brushed obsidian/steel face plate
    const grad = copCtx.createLinearGradient(0, 0, 256, 768);
    grad.addColorStop(0, '#1e2126');
    grad.addColorStop(0.5, '#16191d');
    grad.addColorStop(1, '#1f2328');
    copCtx.fillStyle = grad;
    copCtx.fillRect(0, 0, 256, 768);
    copCtx.strokeStyle = '#6c747e';
    copCtx.lineWidth = 6;
    copCtx.strokeRect(6, 6, 244, 756);

    // Digital Floor Display Window
    copCtx.fillStyle = '#07090b';
    copCtx.fillRect(28, 34, 200, 120);
    copCtx.strokeStyle = '#3c434d';
    copCtx.lineWidth = 3;
    copCtx.strokeRect(28, 34, 200, 120);

    // Glowing amber/cyan floor readout
    copCtx.fillStyle = '#ffb84d';
    copCtx.font = 'bold 74px monospace';
    copCtx.textAlign = 'center';
    copCtx.fillText('3', 148, 118);
    copCtx.fillStyle = '#63d9a8';
    copCtx.font = 'bold 42px sans-serif';
    copCtx.fillText('▲', 72, 108);

    // Helper for circular backlit elevator buttons
    const drawBtn = (cx: number, cy: number, label: string, active = false, color = '#d6e3f0') => {
      // Halo glow
      if (active) {
        const g = copCtx.createRadialGradient(cx, cy, 20, cx, cy, 42);
        g.addColorStop(0, 'rgba(255, 190, 90, 0.75)');
        g.addColorStop(1, 'rgba(255, 190, 90, 0)');
        copCtx.fillStyle = g;
        copCtx.beginPath();
        copCtx.arc(cx, cy, 42, 0, Math.PI * 2);
        copCtx.fill();
      }
      // Outer metallic ring
      copCtx.beginPath();
      copCtx.arc(cx, cy, 31, 0, Math.PI * 2);
      copCtx.fillStyle = active ? '#ffcb70' : '#8a929b';
      copCtx.fill();
      // Inner button cap
      copCtx.beginPath();
      copCtx.arc(cx, cy, 25, 0, Math.PI * 2);
      copCtx.fillStyle = '#252930';
      copCtx.fill();
      // Label
      copCtx.fillStyle = active ? '#ffd480' : color;
      copCtx.font = 'bold 22px sans-serif';
      copCtx.textAlign = 'center';
      copCtx.textBaseline = 'middle';
      copCtx.fillText(label, cx, cy + 1);
    };

    // Floor buttons grid: 5,4 / 3,2 / 1,G / B1
    drawBtn(78, 224, '4');
    drawBtn(178, 224, '5');
    drawBtn(78, 304, '2');
    drawBtn(178, 304, '3', true);
    drawBtn(78, 384, 'G');
    drawBtn(178, 384, '1');
    drawBtn(78, 464, 'B2');
    drawBtn(178, 464, 'B1');

    // Divider line
    copCtx.strokeStyle = '#3c434d';
    copCtx.lineWidth = 2;
    copCtx.beginPath();
    copCtx.moveTo(30, 520);
    copCtx.lineTo(226, 520);
    copCtx.stroke();

    // Door & Utility buttons
    drawBtn(78, 578, '<|>', false, '#a5f3fc');
    drawBtn(178, 578, '>|<', false, '#a5f3fc');
    drawBtn(78, 660, '☎', false, '#93c5fd');
    drawBtn(178, 660, '🔔', false, '#fcd34d');

    // Capacity label
    copCtx.fillStyle = '#9aa3ad';
    copCtx.font = '14px sans-serif';
    copCtx.fillText('1000 KG · 13 PERS', 128, 728);
  }
  const elevatorCopMap = reg(finalizeTexture(copCanvas, 1, 1, aniso, true));
  elevatorCopMap.wrapS = THREE.ClampToEdgeWrapping;
  elevatorCopMap.wrapT = THREE.ClampToEdgeWrapping;

  // 13. Exterior Hall Call Panel
  const [hcCanvas, hcCtx] = makeCanvas(128, 320);
  {
    hcCtx.fillStyle = '#1b1f24';
    hcCtx.fillRect(0, 0, 128, 320);
    hcCtx.strokeStyle = '#8b939d';
    hcCtx.lineWidth = 4;
    hcCtx.strokeRect(4, 4, 120, 312);
    hcCtx.fillStyle = '#080a0c';
    hcCtx.fillRect(20, 22, 88, 74);
    hcCtx.fillStyle = '#ffb84d';
    hcCtx.font = 'bold 48px monospace';
    hcCtx.textAlign = 'center';
    hcCtx.fillText('3', 64, 76);

    const drawCallBtn = (cy: number, arrow: string, lit: boolean) => {
      hcCtx.beginPath();
      hcCtx.arc(64, cy, 28, 0, Math.PI * 2);
      hcCtx.fillStyle = lit ? '#ffcb70' : '#858e98';
      hcCtx.fill();
      hcCtx.beginPath();
      hcCtx.arc(64, cy, 22, 0, Math.PI * 2);
      hcCtx.fillStyle = '#242930';
      hcCtx.fill();
      hcCtx.fillStyle = lit ? '#ffd480' : '#d6e2ef';
      hcCtx.font = 'bold 26px sans-serif';
      hcCtx.textBaseline = 'middle';
      hcCtx.fillText(arrow, 64, cy + 1);
    };
    drawCallBtn(158, '▲', true);
    drawCallBtn(240, '▼', false);
  }
  const hallCallMap = reg(finalizeTexture(hcCanvas, 1, 1, aniso, true));
  hallCallMap.wrapS = THREE.ClampToEdgeWrapping;
  hallCallMap.wrapT = THREE.ClampToEdgeWrapping;

  // 14. Light-well exterior stucco stone wall
  const [vwCanvas, vwCtx] = makeCanvas(512, 512);
  {
    const rand = seededRandom(111);
    vwCtx.fillStyle = '#e8e4dc';
    vwCtx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 128) {
      for (let x = 0; x < 512; x += 256) {
        const v = 224 + Math.floor(rand() * 14);
        vwCtx.fillStyle = `rgb(${v},${v - 3},${v - 8})`;
        vwCtx.fillRect(x, y, 256, 128);
        vwCtx.strokeStyle = '#cbc4b8';
        vwCtx.lineWidth = 3;
        vwCtx.strokeRect(x, y, 256, 128);
      }
    }
  }
  const voidWallMap = reg(finalizeTexture(vwCanvas, 1, 1, aniso, true));

  // 15. Staircase light stone treads
  const [stCanvas, stCtx] = makeCanvas(256, 256);
  {
    const rand = seededRandom(123);
    stCtx.fillStyle = '#d8d3cb';
    stCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 600; i++) {
      const v = 200 + Math.floor(rand() * 35);
      stCtx.fillStyle = `rgba(${v},${v - 3},${v - 8},0.25)`;
      stCtx.fillRect(rand() * 256, rand() * 256, 4 + rand() * 8, 2);
    }
    // Anti-slip grooves along edge
    stCtx.fillStyle = '#8b8378';
    stCtx.fillRect(0, 232, 256, 4);
    stCtx.fillRect(0, 240, 256, 4);
  }
  const stairStoneMap = reg(finalizeTexture(stCanvas, 1, 1, aniso, true));

  // 16. Minimalist framed artwork canvases
  const makeArt = (palette: [string, string, string, string]) => {
    const [ac, ax] = makeCanvas(256, 320);
    ax.fillStyle = palette[0];
    ax.fillRect(0, 0, 256, 320);
    ax.fillStyle = palette[1];
    ax.beginPath();
    ax.arc(128, 128, 86, 0, Math.PI * 2);
    ax.fill();
    ax.fillStyle = palette[2];
    ax.fillRect(46, 180, 164, 96);
    ax.strokeStyle = palette[3];
    ax.lineWidth = 6;
    ax.beginPath();
    ax.moveTo(46, 100);
    ax.quadraticCurveTo(128, 220, 210, 130);
    ax.stroke();
    const tex = reg(finalizeTexture(ac, 1, 1, aniso, true));
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  };
  const artMaps = [
    makeArt(['#efeae0', '#c87f55', '#324856', '#d8b279']),
    makeArt(['#eae6df', '#4d6a6d', '#c8b498', '#2c3539']),
    makeArt(['#f2ede4', '#d1a36b', '#6d7a6e', '#3a332d']),
  ];

  return {
    marbleMap,
    marbleRough,
    oakParquetMap,
    oakParquetBump,
    travertineMap,
    bathTileMap,
    bathWallTileMap,
    balconyDeckMap,
    balconyDeckBump,
    plasterMap,
    walnutWoodMap,
    brushedSteelMap,
    fabricLightMap,
    fabricWarmMap,
    fabricSlateMap,
    rugPatternMap,
    rugWarmMap,
    elevatorCopMap,
    hallCallMap,
    voidWallMap,
    artMaps,
    stairStoneMap,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
