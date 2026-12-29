import * as THREE from 'three';

/**
 * Refined Golden-Hour Procedural PBR Texture Suite for CITY TYCOON 3D v2.
 * Calibrated for bright, sunlit architectural limestone, crisp reflective sky-azure curtain glass,
 * restrained warm interior office accents (no dark nighttime yellow-dot grid!), rich mowed turf,
 * realistic fine asphalt, and shimmering water ripples.
 */

export interface FacadePbrSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
}

export interface WorldTextureSuite {
  artDeco: FacadePbrSet;
  modernGlass: FacadePbrSet;
  neoclassical: FacadePbrSet;
  outerBlock: FacadePbrSet;
  asphaltMap: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  parkGrassMap: THREE.CanvasTexture;
  sidewalkMap: THREE.CanvasTexture;
  porcelainBump: THREE.CanvasTexture;
  stadiumPitchMap: THREE.CanvasTexture;
  helipadMap: THREE.CanvasTexture;
  waterNormalMap: THREE.CanvasTexture;
  cloudPuffMap: THREE.CanvasTexture;
}

let cachedSuite: WorldTextureSuite | null = null;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function configureTex(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 16;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createFacadeSet(opts: {
  seed: number;
  cols: number;
  rows: number;
  stoneBase: string;
  stoneHighlight: string;
  mullionColor: string;
  glassTop: string;
  glassMid: string;
  glassBottom: string;
  litWarm: string;
  litChance: number;
  stoneRough: number;
  glassRough: number;
  hasCorniceBands?: boolean;
  verticalRibs?: boolean;
}): FacadePbrSet {
  const W = 512;
  const H = 512;
  const rand = mulberry32(opts.seed);

  const cMap = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  const cBump = document.createElement('canvas');
  const cEmis = document.createElement('canvas');
  cMap.width = cRough.width = cBump.width = cEmis.width = W;
  cMap.height = cRough.height = cBump.height = cEmis.height = H;

  const gMap = cMap.getContext('2d')!;
  const gRough = cRough.getContext('2d')!;
  const gBump = cBump.getContext('2d')!;
  const gEmis = cEmis.getContext('2d')!;

  // Sunlit limestone / architectural cladding base
  gMap.fillStyle = opts.stoneBase;
  gMap.fillRect(0, 0, W, H);
  const sR = Math.round(opts.stoneRough * 255);
  gRough.fillStyle = `rgb(${sR},${sR},${sR})`;
  gRough.fillRect(0, 0, W, H);
  gBump.fillStyle = '#E0E0E0';
  gBump.fillRect(0, 0, W, H);
  gEmis.fillStyle = '#000000';
  gEmis.fillRect(0, 0, W, H);

  // Subtle horizontal stone ashlar tonal variation
  for (let y = 0; y < H; y += 8) {
    const shade = (rand() - 0.5) * 10;
    gMap.fillStyle = shade > 0 ? `rgba(255,250,242,${shade / 255})` : `rgba(40,46,56,${-shade / 255})`;
    gMap.fillRect(0, y, W, 8);
  }

  const cellW = W / opts.cols;
  const cellH = H / opts.rows;
  const padX = cellW * (opts.verticalRibs ? 0.22 : 0.16);
  const padY = cellH * 0.19;
  const winW = cellW - padX * 2;
  const winH = cellH - padY * 2;
  const gR = Math.round(opts.glassRough * 255);

  for (let r = 0; r < opts.rows; r++) {
    const y0 = r * cellH;
    // Projecting architectural spandrel cornice band every 4 floors
    if (opts.hasCorniceBands && r % 4 === 0) {
      gMap.fillStyle = opts.stoneHighlight;
      gMap.fillRect(0, y0, W, 6);
      gMap.fillStyle = 'rgba(42, 48, 60, 0.18)';
      gMap.fillRect(0, y0 + 6, W, 3);
      gBump.fillStyle = '#FFFFFF';
      gBump.fillRect(0, y0, W, 6);
    }

    for (let c = 0; c < opts.cols; c++) {
      const x0 = c * cellW;
      const wx = x0 + padX;
      const wy = y0 + padY;

      // Vertical sunlit stone pier highlight
      gMap.fillStyle = opts.stoneHighlight;
      gMap.fillRect(x0, y0, Math.max(3, padX * 0.58), cellH);

      // Subtle dark bronze / steel frame recess
      gMap.fillStyle = opts.mullionColor;
      gMap.fillRect(wx - 1.5, wy - 1.5, winW + 3, winH + 3);
      gBump.fillStyle = '#4A4A4A';
      gBump.fillRect(wx - 1, wy - 1, winW + 2, winH + 2);

      // Daylight golden-hour glass reflection gradient (sky-reflecting top, deep slate-blue interior)
      const isLit = rand() < opts.litChance;
      const grad = gMap.createLinearGradient(wx, wy, wx, wy + winH);
      if (isLit) {
        grad.addColorStop(0, '#C5D5E2');
        grad.addColorStop(0.35, opts.litWarm);
        grad.addColorStop(1, '#B39368');
      } else {
        grad.addColorStop(0, opts.glassTop);
        grad.addColorStop(0.45, opts.glassMid);
        grad.addColorStop(1, opts.glassBottom);
      }
      gMap.fillStyle = grad;
      gMap.fillRect(wx, wy, winW, winH);

      // Subtle diagonal sky reflection glint on daylight panes
      if (!isLit && rand() < 0.45) {
        gMap.fillStyle = 'rgba(255, 246, 232, 0.18)';
        gMap.fillRect(wx, wy, winW, winH * 0.36);
      }

      // Crisp limestone sill below window
      gMap.fillStyle = opts.stoneHighlight;
      gMap.fillRect(wx - 1.5, wy + winH + 1, winW + 3, 2.5);

      // Smooth reflective glass in roughness map
      gRough.fillStyle = `rgb(${gR},${gR},${gR})`;
      gRough.fillRect(wx, wy, winW, winH);

      // Recessed pane in bump map
      gBump.fillStyle = '#585858';
      gBump.fillRect(wx, wy, winW, winH);

      // Soft warm interior sunset glow (very restrained so buildings read as daylight!)
      if (isLit) {
        const strength = 0.42 + rand() * 0.35;
        const rv = Math.round(255 * strength);
        const gv = Math.round(218 * strength);
        const bv = Math.round(156 * strength);
        gEmis.fillStyle = `rgb(${rv},${gv},${bv})`;
        gEmis.fillRect(wx + 1, wy + 1, winW - 2, winH - 2);
      }
    }
  }

  return {
    map: configureTex(cMap, 1, 1, true),
    roughnessMap: configureTex(cRough, 1, 1, false),
    bumpMap: configureTex(cBump, 1, 1, false),
    emissiveMap: configureTex(cEmis, 1, 1, true),
  };
}

function createAsphaltTextures(): { map: THREE.CanvasTexture; roughness: THREE.CanvasTexture } {
  const S = 512;
  const rand = mulberry32(4211);
  const cMap = document.createElement('canvas');
  const cRough = document.createElement('canvas');
  cMap.width = cRough.width = S;
  cMap.height = cRough.height = S;
  const gM = cMap.getContext('2d')!;
  const gR = cRough.getContext('2d')!;

  gM.fillStyle = '#323943';
  gM.fillRect(0, 0, S, S);
  gR.fillStyle = '#D8D8D8';
  gR.fillRect(0, 0, S, S);

  for (let i = 0; i < 6500; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const v = 42 + Math.floor(rand() * 24);
    gM.fillStyle = `rgb(${v},${v + 4},${v + 10})`;
    gM.fillRect(x, y, 2, 2);
    const rv = 195 + Math.floor(rand() * 48);
    gR.fillStyle = `rgb(${rv},${rv},${rv})`;
    gR.fillRect(x, y, 2, 2);
  }

  gM.fillStyle = 'rgba(22, 26, 34, 0.18)';
  gM.fillRect(S * 0.22, 0, S * 0.14, S);
  gM.fillRect(S * 0.64, 0, S * 0.14, S);

  return {
    map: configureTex(cMap, 4, 4, true),
    roughness: configureTex(cRough, 4, 4, false),
  };
}

function createParkGrassTexture(): THREE.CanvasTexture {
  const S = 512;
  const rand = mulberry32(7331);
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;

  g.fillStyle = '#4B7D3E';
  g.fillRect(0, 0, S, S);

  // Lush golden-hour botanical turf variation
  for (let i = 0; i < 460; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const r = 10 + rand() * 30;
    const warm = rand() > 0.44;
    g.fillStyle = warm ? 'rgba(136, 178, 84, 0.14)' : 'rgba(38, 72, 36, 0.15)';
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }

  for (let i = 0; i < 3600; i++) {
    const x = rand() * S;
    const y = rand() * S;
    g.fillStyle = rand() > 0.5 ? 'rgba(168, 202, 108, 0.18)' : 'rgba(30, 58, 30, 0.16)';
    g.fillRect(x, y, 2, 3);
  }

  return configureTex(c, 3, 3, true);
}

function createSidewalkTexture(): THREE.CanvasTexture {
  const S = 512;
  const rand = mulberry32(9091);
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;

  g.fillStyle = '#CFC6B6';
  g.fillRect(0, 0, S, S);

  const step = 64;
  for (let y = 0; y < S; y += step) {
    for (let x = 0; x < S; x += step) {
      const delta = Math.round((rand() - 0.5) * 14);
      g.fillStyle = `rgb(${208 + delta},${199 + delta},${184 + delta})`;
      g.fillRect(x + 1, y + 1, step - 2, step - 2);
    }
  }
  g.strokeStyle = 'rgba(92, 84, 72, 0.22)';
  g.lineWidth = 2;
  for (let p = 0; p <= S; p += step) {
    g.beginPath();
    g.moveTo(p, 0);
    g.lineTo(p, S);
    g.stroke();
    g.beginPath();
    g.moveTo(0, p);
    g.lineTo(S, p);
    g.stroke();
  }
  return configureTex(c, 4, 4, true);
}

function createPorcelainBumpTexture(): THREE.CanvasTexture {
  const S = 256;
  const rand = mulberry32(1199);
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  g.fillStyle = '#808080';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 4500; i++) {
    const v = 120 + Math.floor(rand() * 16);
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(rand() * S, rand() * S, 2, 2);
  }
  return configureTex(c, 2, 2, false);
}

function createStadiumPitchTexture(): THREE.CanvasTexture {
  const W = 512;
  const H = 320;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;

  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    g.fillStyle = i % 2 === 0 ? '#4E943D' : '#5FA84B';
    g.fillRect((i * W) / stripes, 0, W / stripes + 1, H);
  }

  g.strokeStyle = 'rgba(255, 252, 245, 0.94)';
  g.lineWidth = 4;
  const m = 28;
  g.strokeRect(m, m, W - m * 2, H - m * 2);

  g.beginPath();
  g.moveTo(W / 2, m);
  g.lineTo(W / 2, H - m);
  g.stroke();

  g.beginPath();
  g.arc(W / 2, H / 2, 42, 0, Math.PI * 2);
  g.stroke();

  g.fillStyle = '#FFFFFF';
  g.beginPath();
  g.arc(W / 2, H / 2, 4, 0, Math.PI * 2);
  g.fill();

  g.strokeRect(m, H / 2 - 72, 74, 144);
  g.strokeRect(W - m - 74, H / 2 - 72, 74, 144);
  g.strokeRect(m, H / 2 - 34, 28, 68);
  g.strokeRect(W - m - 28, H / 2 - 34, 28, 68);

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 16;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createHelipadTexture(): THREE.CanvasTexture {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;

  g.fillStyle = '#3E4652';
  g.fillRect(0, 0, S, S);

  g.strokeStyle = 'rgba(255,255,255,0.06)';
  g.lineWidth = 2;
  for (let p = 64; p < S; p += 64) {
    g.beginPath();
    g.moveTo(p, 0);
    g.lineTo(p, S);
    g.stroke();
    g.beginPath();
    g.moveTo(0, p);
    g.lineTo(S, p);
    g.stroke();
  }

  g.strokeStyle = '#EEF2F6';
  g.lineWidth = 18;
  g.beginPath();
  g.arc(S / 2, S / 2, 188, 0, Math.PI * 2);
  g.stroke();

  g.strokeStyle = '#F5C451';
  g.lineWidth = 6;
  g.beginPath();
  g.arc(S / 2, S / 2, 162, 0, Math.PI * 2);
  g.stroke();

  g.fillStyle = '#F8FAFC';
  const barW = 36;
  const hHeight = 200;
  const hSpread = 124;
  g.fillRect(S / 2 - hSpread / 2 - barW / 2, S / 2 - hHeight / 2, barW, hHeight);
  g.fillRect(S / 2 + hSpread / 2 - barW / 2, S / 2 - hHeight / 2, barW, hHeight);
  g.fillRect(S / 2 - hSpread / 2, S / 2 - 18, hSpread, 36);

  g.fillStyle = '#FBBF24';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.beginPath();
    g.arc(S / 2 + Math.cos(a) * 218, S / 2 + Math.sin(a) * 218, 7, 0, Math.PI * 2);
    g.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 16;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createWaterNormalMap(): THREE.CanvasTexture {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const img = g.createImageData(S, S);
  const data = img.data;

  const tau = Math.PI * 2;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const v = y / S;
      const dx =
        Math.cos(u * tau * 3 + v * tau * 2) * 0.45 +
        Math.cos(u * tau * 7 - v * tau * 5) * 0.28 +
        Math.cos(u * tau * 11 + v * tau * 9) * 0.16;
      const dy =
        Math.sin(v * tau * 4 - u * tau * 2) * 0.45 +
        Math.sin(v * tau * 6 + u * tau * 6) * 0.28 +
        Math.sin(v * tau * 13 - u * tau * 7) * 0.16;
      const nx = dx * 0.38;
      const ny = dy * 0.38;
      const nz = Math.sqrt(Math.max(0.01, 1 - nx * nx - ny * ny));
      const idx = (y * S + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return configureTex(c, 3, 3, false);
}

function createCloudPuffTexture(): THREE.CanvasTexture {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;

  g.clearRect(0, 0, S, S);
  const puffs = [
    { x: 128, y: 128, r: 98, a: 0.78 },
    { x: 84, y: 136, r: 68, a: 0.62 },
    { x: 174, y: 134, r: 70, a: 0.6 },
    { x: 120, y: 94, r: 66, a: 0.56 },
    { x: 148, y: 152, r: 60, a: 0.5 },
  ];
  for (const p of puffs) {
    const grad = g.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.r);
    grad.addColorStop(0, `rgba(255, 250, 242, ${p.a})`);
    grad.addColorStop(0.52, `rgba(250, 240, 228, ${p.a * 0.52})`);
    grad.addColorStop(1, 'rgba(246, 236, 224, 0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    g.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function getWorldTexturesV2(): WorldTextureSuite {
  if (cachedSuite) return cachedSuite;

  const asphalt = createAsphaltTextures();

  cachedSuite = {
    // Bright sunlit ivory limestone + cool daylight reflective sky-blue glass (matching reference!)
    artDeco: createFacadeSet({
      seed: 101,
      cols: 6,
      rows: 14,
      stoneBase: '#E5DDD0',
      stoneHighlight: '#F5F0E4',
      mullionColor: '#5B6470',
      glassTop: '#96B2CC',
      glassMid: '#63809E',
      glassBottom: '#3E536A',
      litWarm: '#E6CFA0',
      litChance: 0.14,
      stoneRough: 0.74,
      glassRough: 0.15,
      hasCorniceBands: true,
      verticalRibs: true,
    }),
    // Sleek daylight silver-and-sky-blue architectural curtain wall
    modernGlass: createFacadeSet({
      seed: 202,
      cols: 8,
      rows: 16,
      stoneBase: '#B9C4CF',
      stoneHighlight: '#E2E9F0',
      mullionColor: '#546474',
      glassTop: '#A4C2DC',
      glassMid: '#6E91B2',
      glassBottom: '#435E79',
      litWarm: '#EBD4A8',
      litChance: 0.16,
      stoneRough: 0.46,
      glassRough: 0.12,
      hasCorniceBands: true,
    }),
    // Sunlit European Beaux-Arts warm cream limestone
    neoclassical: createFacadeSet({
      seed: 303,
      cols: 8,
      rows: 6,
      stoneBase: '#E5D9C4',
      stoneHighlight: '#F5EEE0',
      mullionColor: '#5C5449',
      glassTop: '#7D96AE',
      glassMid: '#51667B',
      glassBottom: '#354556',
      litWarm: '#E8CE9C',
      litChance: 0.14,
      stoneRough: 0.82,
      glassRough: 0.22,
      hasCorniceBands: true,
    }),
    // Bright sunlit sandstone/limestone outer city blocks (zero harsh yellow nighttime grid!)
    outerBlock: createFacadeSet({
      seed: 404,
      cols: 8,
      rows: 10,
      stoneBase: '#D9CFC0',
      stoneHighlight: '#EDE5D7',
      mullionColor: '#66625B',
      glassTop: '#8BA2B8',
      glassMid: '#637689',
      glassBottom: '#485766',
      litWarm: '#E2C99A',
      litChance: 0.08,
      stoneRough: 0.82,
      glassRough: 0.26,
      hasCorniceBands: true,
    }),
    asphaltMap: asphalt.map,
    asphaltRoughness: asphalt.roughness,
    parkGrassMap: createParkGrassTexture(),
    sidewalkMap: createSidewalkTexture(),
    porcelainBump: createPorcelainBumpTexture(),
    stadiumPitchMap: createStadiumPitchTexture(),
    helipadMap: createHelipadTexture(),
    waterNormalMap: createWaterNormalMap(),
    cloudPuffMap: createCloudPuffTexture(),
  };

  return cachedSuite;
}
