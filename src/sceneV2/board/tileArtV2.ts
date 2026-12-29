import * as THREE from 'three';
import { BoardSpace } from '../../core/types';
import { AppLanguage, translateSpaceShort } from '../../i18n/i18n';
import { getLoadedLogoV2 } from '../logoCacheV2';
import { STRIP_DEPTH, TileTransform } from '../worldLayout';

/**
 * Luxury Ivory-Porcelain High-Resolution Tile Art Generator (SceneV2).
 *
 * Every tile texture is drawn upright in world XZ (+X right, +Z down), matching
 * the effortless readability of the golden-hour reference image:
 *  - Warm cream-ivory porcelain surface (#F6F1E6) with subtle radial depth
 *  - Crisp dark-bronze outer border and colored jewel-satin district band
 *  - Large, sharp, aspect-preserved official company SVG logos
 *  - Bespoke illustrated corners (GO, JUST VISITING, FREE PARKING, GO TO JAIL)
 *  - Bespoke Chance (?), golden Community Chest, and Tax icons
 */

function shadeHex(hex: string, pct: number): string {
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + Math.round(255 * pct)));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + Math.round(255 * pct)));
  const b = Math.max(0, Math.min(255, (n & 255) + Math.round(255 * pct)));
  return `rgb(${r},${g},${b})`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPorcelainBase(ctx: CanvasRenderingContext2D, W: number, H: number) {
  // Warm sunlit ivory porcelain radial gradient
  const grad = ctx.createRadialGradient(W * 0.42, H * 0.36, Math.min(W, H) * 0.08, W * 0.5, H * 0.5, Math.max(W, H) * 0.78);
  grad.addColorStop(0, '#FCF9F1');
  grad.addColorStop(0.65, '#F5EFE2');
  grad.addColorStop(1, '#E6DEC9');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle top/left inner porcelain specular bevel
  ctx.strokeStyle = 'rgba(255, 253, 248, 0.85)';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, W - 16, H - 16);

  // Crisp dark-bronze collector frame border
  ctx.strokeStyle = '#3E362C';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, W - 10, H - 10);

  // Fine hairline inner inset
  ctx.strokeStyle = 'rgba(116, 102, 82, 0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, W - 36, H - 36);
}

function drawTreasureChestIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number) {
  ctx.save();
  ctx.translate(cx, cy);
  const w = size * 1.15;
  const h = size * 0.82;

  // Soft shadow
  ctx.fillStyle = 'rgba(30, 22, 12, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, h * 0.46, w * 0.54, h * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();

  // Lower wooden chest body
  const woodGrad = ctx.createLinearGradient(0, -h * 0.1, 0, h * 0.44);
  woodGrad.addColorStop(0, '#7B4E24');
  woodGrad.addColorStop(1, '#4C2E14');
  ctx.fillStyle = woodGrad;
  drawRoundedRect(ctx, -w * 0.48, -h * 0.08, w * 0.96, h * 0.52, 10);
  ctx.fill();

  // Curved chest lid
  const lidGrad = ctx.createLinearGradient(0, -h * 0.48, 0, -h * 0.02);
  lidGrad.addColorStop(0, '#B9803B');
  lidGrad.addColorStop(0.5, '#8A5624');
  lidGrad.addColorStop(1, '#5D3918');
  ctx.fillStyle = lidGrad;
  ctx.beginPath();
  ctx.moveTo(-w * 0.5, -h * 0.06);
  ctx.quadraticCurveTo(-w * 0.48, -h * 0.52, 0, -h * 0.52);
  ctx.quadraticCurveTo(w * 0.48, -h * 0.52, w * 0.5, -h * 0.06);
  ctx.closePath();
  ctx.fill();

  // Golden treasure gleam peeking through seam
  ctx.fillStyle = '#FFD75E';
  ctx.fillRect(-w * 0.44, -h * 0.1, w * 0.88, h * 0.08);

  // Ornate brass straps
  const brass = ctx.createLinearGradient(-w * 0.5, 0, w * 0.5, 0);
  brass.addColorStop(0, '#D49E35');
  brass.addColorStop(0.5, '#F9DB7B');
  brass.addColorStop(1, '#B88324');
  ctx.fillStyle = brass;
  ctx.fillRect(-w * 0.34, -h * 0.46, w * 0.1, h * 0.9);
  ctx.fillRect(w * 0.24, -h * 0.46, w * 0.1, h * 0.9);

  // Brass rim border
  ctx.strokeStyle = '#3A2814';
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, -w * 0.48, -h * 0.08, w * 0.96, h * 0.52, 10);
  ctx.stroke();

  // Center golden clasp & keyhole
  ctx.fillStyle = '#F7CD5B';
  ctx.strokeStyle = '#3A2814';
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, -w * 0.12, -h * 0.16, w * 0.24, h * 0.28, 7);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#2B1F14';
  ctx.beginPath();
  ctx.arc(0, -h * 0.04, size * 0.045, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-size * 0.022, -h * 0.03, size * 0.044, size * 0.075);

  ctx.restore();
}

function drawQuestionMarkIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.font = `900 ${Math.round(size * 1.48)}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Soft crisp shadow
  ctx.fillStyle = 'rgba(20, 48, 86, 0.24)';
  ctx.fillText('?', 6, 9);

  // Rich cobalt-azure gradient
  const grad = ctx.createLinearGradient(0, -size * 0.7, 0, size * 0.7);
  grad.addColorStop(0, '#368BE0');
  grad.addColorStop(0.55, '#1D64B5');
  grad.addColorStop(1, '#12427E');
  ctx.fillStyle = grad;
  ctx.fillText('?', 0, 2);

  // Crisp subtle outline
  ctx.strokeStyle = '#0F3363';
  ctx.lineWidth = 3;
  ctx.strokeText('?', 0, 2);
  ctx.restore();
}

function drawMoneyBagIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, isLuxury: boolean) {
  ctx.save();
  ctx.translate(cx, cy);

  if (isLuxury) {
    // Faceted royal sapphire-diamond gem for Luxury Tax
    const r = size * 0.56;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.92);
    ctx.lineTo(r * 0.85, -r * 0.28);
    ctx.lineTo(0, r * 0.95);
    ctx.lineTo(-r * 0.85, -r * 0.28);
    ctx.closePath();
    const g = ctx.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, '#6BC5F8');
    g.addColorStop(0.5, '#2563EB');
    g.addColorStop(1, '#1E3A8A');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-r * 0.85, -r * 0.28);
    ctx.lineTo(r * 0.85, -r * 0.28);
    ctx.moveTo(-r * 0.32, -r * 0.28);
    ctx.lineTo(0, -r * 0.92);
    ctx.lineTo(r * 0.32, -r * 0.28);
    ctx.lineTo(0, r * 0.95);
    ctx.lineTo(-r * 0.32, -r * 0.28);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Classic dark velvet money sack with golden $ (matching reference INCOME TAX)
  const r = size * 0.54;
  ctx.fillStyle = 'rgba(20,24,32,0.18)';
  ctx.beginPath();
  ctx.ellipse(0, r * 0.92, r * 0.82, r * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Sack top frill
  ctx.fillStyle = '#333A46';
  ctx.beginPath();
  ctx.moveTo(-r * 0.36, -r * 0.96);
  ctx.lineTo(r * 0.36, -r * 0.96);
  ctx.lineTo(r * 0.2, -r * 0.52);
  ctx.lineTo(-r * 0.2, -r * 0.52);
  ctx.closePath();
  ctx.fill();

  // Sack belly
  const bagGrad = ctx.createRadialGradient(-r * 0.25, 0, r * 0.1, 0, r * 0.15, r);
  bagGrad.addColorStop(0, '#4B5563');
  bagGrad.addColorStop(1, '#1F252F');
  ctx.fillStyle = bagGrad;
  ctx.beginPath();
  ctx.moveTo(-r * 0.22, -r * 0.52);
  ctx.bezierCurveTo(-r * 1.05, -r * 0.1, -r * 0.98, r * 0.88, 0, r * 0.88);
  ctx.bezierCurveTo(r * 0.98, r * 0.88, r * 1.05, -r * 0.1, r * 0.22, -r * 0.52);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#11161E';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Gold ribbon tie
  ctx.fillStyle = '#F2C14E';
  drawRoundedRect(ctx, -r * 0.28, -r * 0.6, r * 0.56, r * 0.15, 6);
  ctx.fill();

  // Gold $ symbol
  ctx.fillStyle = '#F8D46B';
  ctx.font = `900 ${Math.round(size * 0.58)}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('$', 0, r * 0.22);
  ctx.restore();
}

function drawFreeParkingCar(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number) {
  ctx.save();
  ctx.translate(cx, cy);
  const s = size * 0.54;

  // Soft shadow
  ctx.fillStyle = 'rgba(20, 20, 20, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.66, s * 0.82, s * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wheels
  ctx.fillStyle = '#1E242B';
  drawRoundedRect(ctx, -s * 0.72, s * 0.24, s * 0.3, s * 0.44, 8);
  ctx.fill();
  drawRoundedRect(ctx, s * 0.42, s * 0.24, s * 0.3, s * 0.44, 8);
  ctx.fill();

  // Classic cherry-red car body (front 3/4 view matching reference)
  const carGrad = ctx.createLinearGradient(0, -s * 0.75, 0, s * 0.48);
  carGrad.addColorStop(0, '#E8453C');
  carGrad.addColorStop(0.55, '#C82824');
  carGrad.addColorStop(1, '#8F1918');
  ctx.fillStyle = carGrad;
  ctx.strokeStyle = '#2B1818';
  ctx.lineWidth = 6;

  // Cabin
  drawRoundedRect(ctx, -s * 0.54, -s * 0.68, s * 1.08, s * 0.62, 22);
  ctx.fill();
  ctx.stroke();

  // Windshield
  ctx.fillStyle = '#D9EEFF';
  drawRoundedRect(ctx, -s * 0.42, -s * 0.56, s * 0.84, s * 0.38, 12);
  ctx.fill();
  ctx.strokeStyle = '#384654';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Hood / lower body
  ctx.fillStyle = carGrad;
  ctx.strokeStyle = '#2B1818';
  ctx.lineWidth = 6;
  drawRoundedRect(ctx, -s * 0.8, -s * 0.14, s * 1.6, s * 0.56, 18);
  ctx.fill();
  ctx.stroke();

  // Headlights
  ctx.fillStyle = '#FFF7D6';
  ctx.beginPath();
  ctx.arc(-s * 0.54, s * 0.12, s * 0.14, 0, Math.PI * 2);
  ctx.arc(s * 0.54, s * 0.12, s * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3C322A';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Chrome grill & bumper
  ctx.fillStyle = '#E2E8F0';
  drawRoundedRect(ctx, -s * 0.28, s * 0.04, s * 0.56, s * 0.2, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#CBD5E1';
  drawRoundedRect(ctx, -s * 0.72, s * 0.3, s * 1.44, s * 0.13, 6);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawJailIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number) {
  ctx.save();
  ctx.translate(cx, cy);
  const w = size * 0.92;
  const h = size * 0.92;

  // Inner orange-ochre framed cell backdrop
  ctx.fillStyle = '#E5B26B';
  drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 14);
  ctx.fill();

  // Silhouette behind bars
  ctx.fillStyle = '#374151';
  ctx.beginPath();
  ctx.arc(0, -h * 0.12, w * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, h * 0.24, w * 0.26, h * 0.22, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  // Crisp wrought-iron vertical bars
  ctx.fillStyle = '#1F2937';
  for (let i = -2; i <= 2; i++) {
    ctx.fillRect(i * (w * 0.175) - 6, -h / 2 + 6, 12, h - 12);
  }
  ctx.fillRect(-w / 2 + 6, -h * 0.26, w - 12, 10);
  ctx.fillRect(-w / 2 + 6, h * 0.2, w - 12, 10);

  // Outer heavy iron border
  ctx.strokeStyle = '#1F2937';
  ctx.lineWidth = 10;
  drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 14);
  ctx.stroke();
  ctx.restore();
}

function drawOfficerIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number) {
  ctx.save();
  ctx.translate(cx, cy);
  const s = size * 0.5;

  // Blue uniform torso
  ctx.fillStyle = '#1D4E89';
  ctx.strokeStyle = '#182436';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, s * 0.62, s * 0.66, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gold officer badge on chest
  ctx.fillStyle = '#F6C851';
  ctx.beginPath();
  ctx.arc(s * 0.22, s * 0.34, s * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.fillStyle = '#FAD3B2';
  ctx.beginPath();
  ctx.arc(0, -s * 0.08, s * 0.44, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Friendly eyes & whistle/smile
  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.arc(-s * 0.15, -s * 0.1, s * 0.06, 0, Math.PI * 2);
  ctx.arc(s * 0.15, -s * 0.1, s * 0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, s * 0.04, s * 0.14, 0.15, Math.PI - 0.15);
  ctx.stroke();

  // Peaked police cap
  ctx.fillStyle = '#1E40AF';
  ctx.beginPath();
  ctx.moveTo(-s * 0.58, -s * 0.38);
  ctx.quadraticCurveTo(0, -s * 0.96, s * 0.58, -s * 0.38);
  ctx.lineTo(s * 0.44, -s * 0.26);
  ctx.lineTo(-s * 0.44, -s * 0.26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cap visor & gold crest
  ctx.fillStyle = '#111827';
  drawRoundedRect(ctx, -s * 0.46, -s * 0.34, s * 0.92, s * 0.13, 6);
  ctx.fill();
  ctx.fillStyle = '#F6C851';
  ctx.beginPath();
  ctx.arc(0, -s * 0.56, s * 0.12, 0, Math.PI * 2);
  ctx.fill();

  // Pointing glove (left toward jail)
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#182436';
  ctx.lineWidth = 5;
  drawRoundedRect(ctx, -s * 1.05, s * 0.08, s * 0.48, s * 0.22, 10);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawGoCorner(ctx: CanvasRenderingContext2D, W: number, H: number, lang: AppLanguage) {
  ctx.save();
  // Diagonal bold GO / START text + bold crimson arrow matching reference
  ctx.translate(W * 0.5, H * 0.44);
  ctx.rotate(-Math.PI / 4.2);

  const label = lang === 'ru' ? 'СТАРТ' : 'GO';
  ctx.font = `900 ${lang === 'ru' ? 148 : 220}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(30, 26, 22, 0.18)';
  ctx.fillText(label, 8, 10);
  ctx.fillStyle = '#231F1D';
  ctx.fillText(label, 0, 0);

  // Subtle gold salary badge below text
  ctx.font = '800 50px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#1E7A4C';
  ctx.fillText('+$200', 0, 120);
  ctx.restore();

  // Iconic bold crimson arrow along bottom-left/bottom-right pointing left (toward Space 1)
  ctx.save();
  ctx.fillStyle = '#D12E28';
  ctx.strokeStyle = '#6E1310';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(W * 0.78, H * 0.8);
  ctx.lineTo(W * 0.34, H * 0.8);
  ctx.lineTo(W * 0.34, H * 0.7);
  ctx.lineTo(W * 0.14, H * 0.835);
  ctx.lineTo(W * 0.34, H * 0.96);
  ctx.lineTo(W * 0.34, H * 0.87);
  ctx.lineTo(W * 0.78, H * 0.87);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  maxWidth: number,
  fontSize: number,
  color: string,
  weight = 800
) {
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const rawLines = text.split('\n').filter(Boolean);
  const lines: string[] = [];
  ctx.font = `${weight} ${fontSize}px "Segoe UI", system-ui, sans-serif`;

  for (const raw of rawLines) {
    if (ctx.measureText(raw).width <= maxWidth) {
      lines.push(raw);
    } else {
      const words = raw.split(' ');
      let cur = '';
      for (const w of words) {
        const test = cur ? `${cur} ${w}` : w;
        if (ctx.measureText(test).width <= maxWidth || !cur) {
          cur = test;
        } else {
          lines.push(cur);
          cur = w;
        }
      }
      if (cur) lines.push(cur);
    }
  }

  const lineH = fontSize * 1.15;
  const startY = cy - ((lines.length - 1) * lineH) / 2;
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], cx, startY + i * lineH, maxWidth);
  }
}

export function createPorcelainTileTexture(
  space: BoardSpace,
  tile: TileTransform,
  lang: AppLanguage,
  mortgaged: boolean
): THREE.CanvasTexture {
  // Match tile physical aspect ratio closely so text & logos have zero stretching
  const W = tile.isCorner ? 768 : tile.sizeX >= tile.sizeZ ? 768 : 576;
  const H = tile.isCorner ? 768 : tile.sizeZ >= tile.sizeX ? 768 : 576;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  drawPorcelainBase(ctx, W, H);

  // Corner spaces (0, 10, 20, 30)
  if (tile.isCorner) {
    if (space.type === 'start') {
      drawGoCorner(ctx, W, H, lang);
    } else if (space.type === 'detention') {
      drawJailIcon(ctx, W * 0.5, H * 0.44, 300);
      drawWrappedText(
        ctx,
        lang === 'ru' ? 'ТЮРЬМА\nПРОСТО В ГОСТЯХ' : 'JUST\nVISITING',
        W * 0.5,
        H * 0.81,
        W - 80,
        lang === 'ru' ? 48 : 58,
        '#231F1D',
        900
      );
    } else if (space.type === 'plaza') {
      drawWrappedText(ctx, lang === 'ru' ? 'БЕСПЛАТНАЯ' : 'FREE', W * 0.5, H * 0.14, W - 70, 58, '#231F1D', 900);
      drawFreeParkingCar(ctx, W * 0.5, H * 0.5, 310);
      drawWrappedText(ctx, lang === 'ru' ? 'ПАРКОВКА' : 'PARKING', W * 0.5, H * 0.86, W - 70, 58, '#231F1D', 900);
    } else if (space.type === 'go_to_detention') {
      drawWrappedText(ctx, lang === 'ru' ? 'ОТПРАВЛЯЙТЕСЬ' : 'GO TO', W * 0.5, H * 0.14, W - 70, lang === 'ru' ? 46 : 62, '#231F1D', 900);
      drawOfficerIcon(ctx, W * 0.5, H * 0.51, 310);
      drawWrappedText(ctx, lang === 'ru' ? 'В ТЮРЬМУ' : 'JAIL', W * 0.5, H * 0.86, W - 70, 62, '#231F1D', 900);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 16;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  // Compute remaining ivory body rectangle after placing the jewel-satin district color bar
  const pad = 12;
  let bodyX = pad;
  let bodyY = pad;
  let bodyW = W - pad * 2;
  let bodyH = H - pad * 2;

  const hasColorStrip = Boolean(space.color && space.type === 'property');
  const stripPx = Math.round((STRIP_DEPTH / tile.depth) * Math.max(W, H)) + 16;

  if (hasColorStrip && space.color) {
    let sx = pad;
    let sy = pad;
    let sw = bodyW;
    let sh = stripPx;

    if (tile.stripEdge === 'north') {
      sx = pad;
      sy = pad;
      sw = W - pad * 2;
      sh = stripPx;
      bodyY += stripPx;
      bodyH -= stripPx;
    } else if (tile.stripEdge === 'east') {
      sx = W - pad - stripPx;
      sy = pad;
      sw = stripPx;
      sh = H - pad * 2;
      bodyW -= stripPx;
    } else if (tile.stripEdge === 'west') {
      sx = pad;
      sy = pad;
      sw = stripPx;
      sh = H - pad * 2;
      bodyX += stripPx;
      bodyW -= stripPx;
    }

    // Jewel-satin gradient color strip
    const grad =
      tile.stripEdge === 'north'
        ? ctx.createLinearGradient(sx, sy, sx, sy + sh)
        : ctx.createLinearGradient(sx, sy, sx + sw, sy);
    grad.addColorStop(0, shadeHex(space.color, 0.14));
    grad.addColorStop(0.5, space.color);
    grad.addColorStop(1, shadeHex(space.color, -0.14));
    ctx.fillStyle = grad;
    ctx.fillRect(sx, sy, sw, sh);

    // Crisp bronze divider border around strip
    ctx.strokeStyle = '#3E362C';
    ctx.lineWidth = 7;
    ctx.strokeRect(sx, sy, sw, sh);
  }

  const cx = bodyX + bodyW * 0.5;
  const cy = bodyY + bodyH * 0.5;
  const isWide = bodyW > bodyH;
  const label = translateSpaceShort(space.id, space.shortName, lang, Boolean(space.brand));

  if (space.type === 'pulse') {
    drawWrappedText(
      ctx,
      lang === 'ru' ? 'ШАНС' : 'CHANCE',
      cx,
      bodyY + bodyH * 0.18,
      bodyW - 36,
      isWide ? 48 : 50,
      '#24211E',
      900
    );
    drawQuestionMarkIcon(ctx, cx, bodyY + bodyH * 0.6, Math.min(bodyW, bodyH) * 0.44);
  } else if (space.type === 'civic') {
    drawWrappedText(
      ctx,
      lang === 'ru' ? 'ГОРОДСКАЯ\nКАЗНА' : 'COMMUNITY\nCHEST',
      cx,
      bodyY + bodyH * 0.21,
      bodyW - 32,
      isWide ? 42 : 44,
      '#24211E',
      900
    );
    drawTreasureChestIcon(ctx, cx, bodyY + bodyH * 0.66, Math.min(bodyW, bodyH) * 0.48);
  } else if (space.type === 'tax') {
    const isLuxury = space.id === 'luxury_tax';
    drawWrappedText(
      ctx,
      isLuxury ? (lang === 'ru' ? 'НАЛОГ НА\nРОСКОШЬ' : 'LUXURY\nTAX') : lang === 'ru' ? 'ПОДОХОДНЫЙ\nНАЛОГ' : 'INCOME\nTAX',
      cx,
      bodyY + bodyH * 0.19,
      bodyW - 28,
      isWide ? 38 : 42,
      '#24211E',
      900
    );
    drawMoneyBagIcon(ctx, cx, bodyY + bodyH * 0.55, Math.min(bodyW, bodyH) * 0.42, isLuxury);
    drawWrappedText(
      ctx,
      `-$${space.taxAmount ?? 100}`,
      cx,
      bodyY + bodyH * 0.87,
      bodyW - 32,
      isWide ? 46 : 48,
      '#B91C1C',
      900
    );
  } else {
    // Property, Transit (Car Dealership), or Utility
    const logoImg = space.brand ? getLoadedLogoV2(space.brand.companyId) : null;

    if (logoImg) {
      // Draw crisp official brand SVG prominently centered on porcelain tile
      const maxLogoW = bodyW * 0.84;
      const maxLogoH = bodyH * (isWide ? 0.54 : 0.5);
      const natW = logoImg.naturalWidth || 100;
      const natH = logoImg.naturalHeight || 100;
      const scale = Math.min(maxLogoW / natW, maxLogoH / natH);
      const drawW = natW * scale;
      const drawH = natH * scale;
      const logoCenterY = bodyY + bodyH * (isWide ? 0.42 : 0.4);
      ctx.drawImage(logoImg, cx - drawW / 2, logoCenterY - drawH / 2, drawW, drawH);
    } else if (space.brand) {
      // Stylized clean emblem fallback if SVG hasn't loaded yet
      const r = Math.min(bodyW, bodyH) * 0.22;
      ctx.fillStyle = space.brand.color;
      ctx.beginPath();
      ctx.arc(cx, bodyY + bodyH * 0.38, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `900 ${Math.round(r * 0.9)}px "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(space.brand.monogram, cx, bodyY + bodyH * 0.39);
    } else {
      // Classic street emblem accent
      ctx.fillStyle = space.color ?? '#2D5A8C';
      drawRoundedRect(ctx, cx - bodyW * 0.26, bodyY + bodyH * 0.22, bodyW * 0.52, bodyH * 0.06, 6);
      ctx.fill();
    }

    // Company / Street title
    const nameY = logoImg || space.brand ? bodyY + bodyH * 0.73 : cy - 8;
    const nameFont = isWide ? 36 : 38;
    drawWrappedText(ctx, label, cx, nameY, bodyW - 34, nameFont, '#221E1A', 800);

    // Classic price footer
    if (typeof space.price === 'number') {
      drawWrappedText(
        ctx,
        `$${space.price}`,
        cx,
        bodyY + bodyH * 0.9,
        bodyW - 30,
        isWide ? 38 : 42,
        '#4A4035',
        900
      );
    }
  }

  // Mortgaged stamp overlay
  if (mortgaged) {
    ctx.fillStyle = 'rgba(42, 36, 30, 0.34)';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate(-Math.PI / 7);
    ctx.fillStyle = 'rgba(153, 27, 27, 0.9)';
    drawRoundedRect(ctx, -W * 0.42, -40, W * 0.84, 80, 12);
    ctx.fill();
    ctx.fillStyle = '#FFF9EC';
    ctx.font = '900 46px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lang === 'ru' ? 'В ЗАЛОГЕ' : 'MORTGAGED', 0, 2);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 16;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
