import * as THREE from 'three';

let cachedWindowEmissive: THREE.CanvasTexture | null = null;
let cachedFacadeAlbedo: THREE.CanvasTexture | null = null;
let cachedFacadeRoughness: THREE.CanvasTexture | null = null;

const COLS = 10;
const ROWS = 20;

/**
 * Чёткая 1024×1024 архитектурная текстура дневного фасада:
 * выраженные межэтажные пояса, тонкие вертикальные импосты, вариация жалюзи/штор
 * и мягкий градиент отражения дневного неба внутри каждого окна.
 */
export function getExteriorFacadeAlbedoMap(): THREE.CanvasTexture {
  if (cachedFacadeAlbedo) return cachedFacadeAlbedo;

  const w = 1024;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#D7DADf';
  ctx.fillRect(0, 0, w, h);

  let seed = 8842;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const cellW = w / COLS;
  const cellH = h / ROWS;

  for (let r = 0; r < ROWS; r++) {
    const ry = r * cellH;
    // Архитектурный межэтажный пояс (spandrel) с тенью снизу и карнизным бликом сверху
    ctx.fillStyle = '#BCC1C9';
    ctx.fillRect(0, ry, w, 9);
    ctx.fillStyle = '#E6E9EE';
    ctx.fillRect(0, ry + 9, w, 3);
    ctx.fillStyle = '#9EA6B2';
    ctx.fillRect(0, ry + cellH - 3, w, 3);

    for (let c = 0; c < COLS; c++) {
      const px = c * cellW + 7;
      const py = ry + 13;
      const pw = cellW - 14;
      const ph = cellH - 18;

      // Глубина оконного откоса
      ctx.fillStyle = '#2B3746';
      ctx.fillRect(px - 2, py - 2, pw + 4, ph + 4);

      const shade = rand();
      const grad = ctx.createLinearGradient(0, py, 0, py + ph);
      if (shade < 0.35) {
        grad.addColorStop(0, '#627991');
        grad.addColorStop(0.55, '#4A5E75');
        grad.addColorStop(1, '#394B5F');
      } else if (shade < 0.72) {
        grad.addColorStop(0, '#7289A1');
        grad.addColorStop(0.5, '#597088');
        grad.addColorStop(1, '#44586E');
      } else if (shade < 0.90) {
        grad.addColorStop(0, '#7C8E9E');
        grad.addColorStop(1, '#526476');
      } else {
        grad.addColorStop(0, '#8A949E');
        grad.addColorStop(1, '#5C6773');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(px, py, pw, ph);

      // Лёгкая вариация внутренних жалюзи/штор в части окон
      const blind = rand();
      if (blind > 0.68) {
        const bh = ph * (0.28 + rand() * 0.36);
        ctx.fillStyle = blind > 0.85 ? 'rgba(218, 214, 206, 0.34)' : 'rgba(188, 198, 208, 0.28)';
        ctx.fillRect(px + 2, py + 2, pw - 4, bh);
      }

      // Верхний блик неба и острый центральный импост
      ctx.fillStyle = 'rgba(228, 238, 248, 0.22)';
      ctx.fillRect(px, py, pw, Math.max(4, ph * 0.2));
      ctx.fillStyle = '#2A3544';
      ctx.fillRect(px + pw * 0.5 - 1.5, py, 3, ph);
      // Тонкий горизонтальный ригель
      ctx.fillStyle = 'rgba(42, 53, 68, 0.65)';
      ctx.fillRect(px, py + ph * 0.62, pw, 2);
    }
  }

  // Чёткие вертикальные каменные/металлические пилоны
  for (let c = 0; c <= COLS; c++) {
    const lx = c * cellW;
    ctx.fillStyle = '#C6CBD2';
    ctx.fillRect(lx - 4, 0, 8, h);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.fillRect(lx - 4, 0, 2, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 1);
  tex.anisotropy = 16;
  tex.needsUpdate = true;
  cachedFacadeAlbedo = tex;
  return tex;
}

/**
 * 1024×1024 линейная карта шероховатости фасада:
 * гладкое стекло (#2E2E2E ≈ 0.18) против матовых поясов и пилонов (#DCDCDC ≈ 0.86).
 */
export function getExteriorFacadeRoughnessMap(): THREE.CanvasTexture {
  if (cachedFacadeRoughness) return cachedFacadeRoughness;

  const w = 1024;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Матовая бетонная/каменная основа (roughness ~0.86)
  ctx.fillStyle = '#DCDCDC';
  ctx.fillRect(0, 0, w, h);

  const cellW = w / COLS;
  const cellH = h / ROWS;

  for (let r = 0; r < ROWS; r++) {
    const ry = r * cellH;
    for (let c = 0; c < COLS; c++) {
      const px = c * cellW + 7;
      const py = ry + 13;
      const pw = cellW - 14;
      const ph = cellH - 18;
      // Гладкое зеркальное стекло (roughness ~0.18)
      ctx.fillStyle = '#2E2E2E';
      ctx.fillRect(px, py, pw, ph);
      // Тонкий матовый импост
      ctx.fillStyle = '#B8B8B8';
      ctx.fillRect(px + pw * 0.5 - 1.5, py, 3, ph);
      ctx.fillRect(px, py + ph * 0.62, pw, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 1);
  tex.anisotropy = 16;
  tex.needsUpdate = true;
  cachedFacadeRoughness = tex;
  return tex;
}

/**
 * 1024×1024 сдержанная карта деликатной внутренней подсветки окон (без неонового шума).
 */
export function getSkyscraperWindowEmissiveMap(): THREE.CanvasTexture {
  if (cachedWindowEmissive) return cachedWindowEmissive;

  const w = 1024;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, w, h);

  let seed = 3107;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const cellW = w / COLS;
  const cellH = h / ROWS;

  for (let r = 0; r < ROWS; r++) {
    const floorLit = rand() > 0.44;
    for (let c = 0; c < COLS; c++) {
      if (floorLit && rand() > 0.64) {
        const tone = rand();
        if (tone < 0.6) {
          ctx.fillStyle = 'rgba(232, 206, 168, 0.50)';
        } else if (tone < 0.88) {
          ctx.fillStyle = 'rgba(182, 204, 224, 0.42)';
        } else {
          ctx.fillStyle = 'rgba(222, 228, 234, 0.48)';
        }
        ctx.fillRect(c * cellW + 9, r * cellH + 15, cellW - 18, cellH - 22);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 1);
  tex.anisotropy = 16;
  tex.needsUpdate = true;
  cachedWindowEmissive = tex;
  return tex;
}
