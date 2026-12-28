import * as THREE from 'three';
import { COMPANY_BY_ID } from '../core/companyCatalog';
import { BoardSpace } from '../core/types';
import { getLanguage, translateSpaceShort, translateTier } from '../i18n/i18n';
import { getCachedLogoImage } from './logoImageCache';

export const SIDE_TEX = { w: 432, h: 600 }; // aspect 0.72 == SIDE_TILE_WIDTH / TILE_DEPTH (1.8667 / 2.6)
export const CORNER_TEX = { w: 576, h: 576 };

const FONT = '"Segoe UI", system-ui, -apple-system, Roboto, sans-serif';

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function paper(ctx: CanvasRenderingContext2D, w: number, h: number, base = '#202A3D') {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, base);
  g.addColorStop(0.65, '#192233');
  g.addColorStop(1, '#121926');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural stone paving texture
  let s = 17;
  for (let i = 0; i < 240; i++) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const x = ((s % 1000) / 1000) * w;
    s = (s * 1664525 + 1013904223) >>> 0;
    const y = ((s % 1000) / 1000) * h;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(x, y, 2.5, 2.5);
  }
}

function border(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.strokeStyle = 'rgba(120,145,185,0.38)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, w - 4, h - 4);
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(8, 8, w - 16, h - 16);
}

function centered(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  weight = 800
) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

function fitLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxW: number,
  size: number,
  color: string,
  lineH: number
) {
  const lines = text.split('\n');
  let fs = size;
  for (const l of lines) {
    ctx.font = `800 ${fs}px ${FONT}`;
    while (ctx.measureText(l).width > maxW && fs > 18) {
      fs -= 1;
      ctx.font = `800 ${fs}px ${FONT}`;
    }
  }
  lines.forEach((l, i) => centered(ctx, l, x, y + i * lineH, fs, color));
}

/**
 * Draws the company's individual logo on the 3D property tile inside a crisp white/ivory plaque,
 * preserving exact aspect ratio and brand colors, with a clean typographic fallback when decoding.
 */
function drawCompanyLogoPlaque(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  boxW: number,
  boxH: number,
  space: BoardSpace
) {
  const b = space.brand!;
  const company = COMPANY_BY_ID[b.companyId];
  const x0 = cx - boxW / 2;
  const y0 = cy - boxH / 2;

  ctx.save();
  ctx.shadowColor = 'rgba(24, 34, 48, 0.14)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  rr(ctx, x0, y0, boxW, boxH, 20);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(148, 134, 110, 0.36)';
  ctx.stroke();

  // Subtle top brand accent bar inside plaque
  ctx.save();
  rr(ctx, x0, y0, boxW, boxH, 20);
  ctx.clip();
  ctx.fillStyle = b.color;
  ctx.globalAlpha = 0.16;
  ctx.fillRect(x0, y0, boxW, 7);
  ctx.restore();

  const img = getCachedLogoImage(b.companyId);
  if (img) {
    const padX = 22;
    const padY = 16;
    const availW = boxW - padX * 2;
    const availH = boxH - padY * 2;
    const nw = img.naturalWidth || 240;
    const nh = img.naturalHeight || 120;
    const scale = Math.min(availW / nw, availH / nh);
    const dw = nw * scale;
    const dh = nh * scale;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, cx - dw / 2, cy - dh / 2 + 1, dw, dh);
  } else {
    // Clean typographic fallback (never a generic icon)
    const label = company ? company.name.toUpperCase() : b.monogram;
    let fs = label.length <= 5 ? 46 : Math.max(22, Math.floor((boxW - 36) / (label.length * 0.65)));
    ctx.font = `900 ${fs}px ${FONT}`;
    while (ctx.measureText(label).width > boxW - 34 && fs > 18) {
      fs -= 1;
      ctx.font = `900 ${fs}px ${FONT}`;
    }
    centered(ctx, label, cx, cy + fs * 0.34, fs, b.color, 900);
    ctx.fillStyle = b.accent;
    ctx.fillRect(cx - Math.min(70, (boxW - 60) / 2), cy + fs * 0.48, Math.min(140, boxW - 60), 4);
  }
  ctx.restore();
}

export function createTileTexture(space: BoardSpace): THREE.CanvasTexture {
  const corner = space.index % 10 === 0;
  const { w, h } = corner ? CORNER_TEX : SIDE_TEX;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  paper(ctx, w, h);

  const lang = getLanguage();
  const displayShort = translateSpaceShort(space.id, space.shortName, lang, Boolean(space.brand));
  switch (space.type) {
    case 'start': {
      ctx.fillStyle = '#1F9D6B';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#FAF5EB';
      rr(ctx, 36, 36, w - 72, h - 72, 36);
      ctx.fill();
      ctx.strokeStyle = '#E0B652';
      ctx.lineWidth = 5;
      ctx.stroke();
      centered(ctx, lang === 'ru' ? 'СТАРТ' : 'START', w / 2, 254, 108, '#1F9D6B', 900);
      centered(ctx, lang === 'ru' ? 'ПОЛУЧИ $200' : 'COLLECT $200', w / 2, 344, 42, '#D64545', 900);
      ctx.fillStyle = '#D64545';
      ctx.beginPath();
      ctx.moveTo(w / 2 + 95, 424);
      ctx.lineTo(w / 2 - 58, 424);
      ctx.lineTo(w / 2 - 58, 390);
      ctx.lineTo(w / 2 - 138, 452);
      ctx.lineTo(w / 2 - 58, 514);
      ctx.lineTo(w / 2 - 58, 480);
      ctx.lineTo(w / 2 + 95, 480);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'detention': {
      ctx.fillStyle = '#DDD4C3';
      ctx.fillRect(0, 0, w, h);
      // Detention yard in the inner (upper-right) quadrant
      ctx.fillStyle = '#E68A1E';
      ctx.fillRect(176, 22, w - 198, 374);
      ctx.strokeStyle = '#1F2937';
      ctx.lineWidth = 8;
      ctx.strokeRect(176, 22, w - 198, 374);
      ctx.fillStyle = '#FAF5EB';
      ctx.fillRect(224, 72, w - 294, 192);
      ctx.fillStyle = '#334155';
      for (let bx = 252; bx < w - 84; bx += 42) ctx.fillRect(bx, 72, 12, 192);
      centered(ctx, lang === 'ru' ? 'ТЮРЬМА' : 'DETENTION', 176 + (w - 198) / 2, 338, 48, '#1E293B', 900);
      centered(ctx, lang === 'ru' ? 'ПРОСТО В ГОСТЯХ' : 'JUST VISITING', w / 2, 518, 38, '#334155', 800);
      break;
    }
    case 'plaza': {
      ctx.fillStyle = '#E4F3EA';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#1F9D6B';
      ctx.lineWidth = 14;
      ctx.strokeRect(28, 28, w - 56, h - 56);
      centered(ctx, 'P', w / 2, 282, 164, '#1F9D6B', 900);
      centered(ctx, lang === 'ru' ? 'БЕСПЛАТНАЯ' : 'FREE', w / 2, 388, 46, '#1E293B', 900);
      centered(ctx, lang === 'ru' ? 'ПАРКОВКА' : 'PARKING', w / 2, 454, 50, '#1E293B', 900);
      break;
    }
    case 'go_to_detention': {
      ctx.fillStyle = '#FBE8E8';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#D64545';
      ctx.lineWidth = 14;
      ctx.strokeRect(28, 28, w - 56, h - 56);
      centered(ctx, lang === 'ru' ? 'В' : 'GO TO', w / 2, 210, 68, '#D64545', 900);
      centered(ctx, lang === 'ru' ? 'ТЮРЬМУ' : 'DETENTION', w / 2, 296, 62, '#D64545', 900);
      centered(ctx, '!', w / 2, 452, 136, '#D64545', 900);
      break;
    }
    case 'property': {
      const stripH = Math.round(h * 0.22);
      ctx.fillStyle = space.color ?? '#8B5E3C';
      ctx.fillRect(0, 0, w, stripH);
      const sg = ctx.createLinearGradient(0, 0, 0, stripH);
      sg.addColorStop(0, 'rgba(255,255,255,0.32)');
      sg.addColorStop(0.5, 'rgba(255,255,255,0.04)');
      sg.addColorStop(1, 'rgba(0,0,0,0.18)');
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, w, stripH);
      // Gold metallic foil divider below district color header
      ctx.fillStyle = '#D6AC47';
      ctx.fillRect(0, stripH - 6, w, 4);
      ctx.fillStyle = 'rgba(30,41,59,0.28)';
      ctx.fillRect(0, stripH - 2, w, 2);

      if (space.brand) {
        drawCompanyLogoPlaque(ctx, w / 2, stripH + 92, w - 76, 128, space);
        fitLines(ctx, space.shortName, w / 2, stripH + 214, w - 44, 42, '#F1F5F9', 46);
        centered(ctx, translateTier(space.brand.tier, lang).toUpperCase(), w / 2, h - 98, 22, '#94A3B8', 800);
      } else {
        fitLines(ctx, displayShort, w / 2, stripH + 108, w - 44, 44, '#F1F5F9', 52);
      }

      // Price pill at bottom of deed card
      rr(ctx, w / 2 - 110, h - 80, 220, 54, 14);
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      ctx.fill();
      centered(ctx, `$${space.price}`, w / 2, h - 38, 50, '#F8FAFC', 900);
      break;
    }
    case 'transit': {
      ctx.fillStyle = '#2B3A4A';
      ctx.fillRect(0, 0, w, 24);
      fitLines(ctx, space.shortName, w / 2, 118, w - 44, 42, '#F1F5F9', 48);
      if (space.brand) {
        drawCompanyLogoPlaque(ctx, w / 2, 304, w - 76, 136, space);
      } else {
        // Fallback: stylised car silhouette (dealership without a brand marque)
        const cx = w / 2;
        const cy = 300;
        rr(ctx, cx - 96, cy - 26, 192, 58, 22);
        ctx.fillStyle = '#334155';
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(cx - 58, cy - 24);
        ctx.quadraticCurveTo(cx - 34, cy - 70, cx + 10, cy - 70);
        ctx.quadraticCurveTo(cx + 48, cy - 70, cx + 66, cy - 24);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#BEE6FF';
        ctx.beginPath();
        ctx.moveTo(cx - 42, cy - 30);
        ctx.quadraticCurveTo(cx - 26, cy - 58, cx + 8, cy - 58);
        ctx.quadraticCurveTo(cx + 34, cy - 58, cx + 48, cy - 30);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(cx - 58, cy + 32, 21, 0, Math.PI * 2);
        ctx.arc(cx + 58, cy + 32, 21, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#E5BD5B';
        ctx.beginPath();
        ctx.arc(cx - 58, cy + 32, 9, 0, Math.PI * 2);
        ctx.arc(cx + 58, cy + 32, 9, 0, Math.PI * 2);
        ctx.fill();
      }
      centered(ctx, `$${space.price}`, w / 2, h - 38, 50, '#F8FAFC', 900);
      break;
    }
    case 'utility': {
      const solar = space.id === 'solar_grid';
      ctx.fillStyle = solar ? '#E68A1E' : '#2D7DD2';
      ctx.fillRect(0, 0, w, 24);
      fitLines(ctx, space.shortName, w / 2, 116, w - 44, 40, '#F1F5F9', 46);
      if (space.brand) {
        drawCompanyLogoPlaque(ctx, w / 2, 304, w - 76, 136, space);
      } else {
        ctx.fillStyle = solar ? '#E68A1E' : '#2D7DD2';
        ctx.beginPath();
        ctx.arc(w / 2, 308, 72, 0, Math.PI * 2);
        ctx.fill();
        centered(ctx, solar ? '☀' : '≈', w / 2, 334, 74, '#FAF5EB', 900);
      }
      centered(ctx, `$${space.price}`, w / 2, h - 38, 50, '#F8FAFC', 900);
      break;
    }
    case 'tax': {
      ctx.fillStyle = '#D64545';
      ctx.fillRect(0, 0, w, 24);
      fitLines(ctx, displayShort, w / 2, 148, w - 44, 42, '#F1F5F9', 48);
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.arc(w / 2, 318, 64, 0, Math.PI * 2);
      ctx.stroke();
      centered(ctx, '$', w / 2, 344, 72, '#EF4444', 900);
      centered(ctx, lang === 'ru' ? `-$${space.taxAmount}` : `PAY $${space.taxAmount}`, w / 2, h - 38, 50, '#F8FAFC', 900);
      break;
    }
    case 'pulse': {
      ctx.fillStyle = '#FBF1DD';
      ctx.fillRect(0, 0, w, h);
      centered(ctx, lang === 'ru' ? 'МЕТРО' : 'METRO', w / 2, 124, 48, '#E68A1E', 900);
      centered(ctx, lang === 'ru' ? 'ПУЛЬС' : 'PULSE', w / 2, 178, 48, '#E68A1E', 900);
      centered(ctx, '?', w / 2, 436, 224, '#E68A1E', 900);
      break;
    }
    case 'civic': {
      ctx.fillStyle = '#EAF3FB';
      ctx.fillRect(0, 0, w, h);
      centered(ctx, lang === 'ru' ? 'КАЗНА' : 'CIVIC', w / 2, 124, 48, '#2D7DD2', 900);
      centered(ctx, lang === 'ru' ? 'ГОРОДА' : 'CHEST', w / 2, 178, 44, '#2D7DD2', 900);
      rr(ctx, w / 2 - 78, 244, 156, 124, 18);
      ctx.fillStyle = '#2D7DD2';
      ctx.fill();
      ctx.fillStyle = '#F0C14B';
      ctx.fillRect(w / 2 - 78, 292, 156, 20);
      ctx.fillRect(w / 2 - 18, 270, 36, 56);
      break;
    }
  }

  border(ctx, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}
