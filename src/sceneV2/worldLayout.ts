import { MotionSample, TokenMotion } from './types';

/**
 * SINGLE SOURCE OF TRUTH for CITY TYCOON 3D v2 Golden-Hour Metropolis Board.
 *
 * World axes:
 *   +X = East (right on screen)
 *   +Z = South (bottom of screen, toward default hero camera)
 *   +Y = Up
 *
 * Board geometry:
 *   - Outer ring half-extent: BOARD_HALF = 12.6 (25.2 x 25.2 total)
 *   - 4 square corners: 2.9 x 2.9
 *   - 4 sides of 9 rectangular tiles filling the 19.4 inner span exactly with zero gaps
 *   - Inner living metropolis spans [-INNER_HALF..+INNER_HALF] = [-9.7..+9.7]
 *
 * Upright Readability Layout (matching reference art direction):
 *   - Every tile texture is oriented upright relative to the hero camera (+X right, +Z down).
 *   - Color strip placement keeps 3D houses/hotels behind/beside logos so they NEVER occlude text:
 *       bottom (1..9):  strip along North (-Z, inner) edge
 *       top (21..29):   strip along North (-Z, outer/back) edge
 *       left (11..19):  strip along East (+X, inner) edge
 *       right (31..39): strip along West (-X, inner) edge
 */

export const BOARD_HALF = 12.6;
export const BOARD_SIZE = BOARD_HALF * 2; // 25.2
export const CORNER_SIZE = 2.9;
export const INNER_HALF = BOARD_HALF - CORNER_SIZE; // 9.7
export const INNER_SPAN = INNER_HALF * 2; // 19.4
export const SIDE_TILE_COUNT = 9;
export const SIDE_TILE_WIDTH = INNER_SPAN / SIDE_TILE_COUNT; // 2.15555...
export const TILE_DEPTH = CORNER_SIZE; // 2.9
export const STRIP_DEPTH = 0.44;

// Strict vertical elevation hierarchy (eliminates all Z-fighting)
export const HARBOR_WATER_Y = -0.56;
export const OUTER_GROUND_Y = -0.32;
export const LAGOON_WATER_Y = -0.06;
export const CITY_ROAD_Y = 0.02;
export const PLAZA_MOAT_Y = 0.08;
export const CITY_SIDEWALK_Y = 0.11;
export const BOARD_PLINTH_Y = 0.14;
export const PLAZA_RING_Y = 0.16;
export const BOARD_GROUT_Y = 0.22;
export const TILE_TOP_Y = 0.32;
export const CURB_TOP_Y = 0.35;

export type TileSide = 'bottom' | 'left' | 'top' | 'right' | 'corner';
export type StripEdge = 'north' | 'south' | 'east' | 'west' | 'none';

export interface TileRect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface TileTransform {
  index: number;
  x: number;
  z: number;
  /** Outward-facing yaw used by camera framing and directional logic. */
  rotY: number;
  /** World X extent of this tile footprint. */
  sizeX: number;
  /** World Z extent of this tile footprint. */
  sizeZ: number;
  /** Legacy compatibility alias (extent along the side). */
  width: number;
  /** Legacy compatibility alias (depth perpendicular to side). */
  depth: number;
  isCorner: boolean;
  side: TileSide;
  stripEdge: StripEdge;
  rect: TileRect;
}

interface SideDef {
  side: Exclude<TileSide, 'corner'>;
  first: number;
  n: [number, number]; // outward normal (x, z)
  d: [number, number]; // direction of increasing index
  rotY: number;
  stripEdge: StripEdge;
}

const SIDE_DEFS: SideDef[] = [
  { side: 'bottom', first: 1, n: [0, 1], d: [-1, 0], rotY: 0, stripEdge: 'north' },
  { side: 'left', first: 11, n: [-1, 0], d: [0, -1], rotY: -Math.PI / 2, stripEdge: 'east' },
  { side: 'top', first: 21, n: [0, -1], d: [1, 0], rotY: Math.PI, stripEdge: 'north' },
  { side: 'right', first: 31, n: [1, 0], d: [0, 1], rotY: Math.PI / 2, stripEdge: 'west' },
];

const CORNER_DEFS: Record<number, { sx: number; sz: number; rotY: number }> = {
  0: { sx: 1, sz: 1, rotY: 0 },        // GO (South-East)
  10: { sx: -1, sz: 1, rotY: 0 },      // JUST VISITING (South-West)
  20: { sx: -1, sz: -1, rotY: Math.PI }, // FREE PARKING (North-West)
  30: { sx: 1, sz: -1, rotY: Math.PI / 2 }, // GO TO JAIL (North-East)
};

function rectFrom(cx: number, cz: number, ex: number, ez: number): TileRect {
  return { minX: cx - ex / 2, maxX: cx + ex / 2, minZ: cz - ez / 2, maxZ: cz + ez / 2 };
}

export function getTileTransform(index: number): TileTransform {
  const idx = ((index % 40) + 40) % 40;
  const corner = CORNER_DEFS[idx];
  if (corner) {
    const c = BOARD_HALF - CORNER_SIZE / 2;
    const x = corner.sx * c;
    const z = corner.sz * c;
    return {
      index: idx,
      x,
      z,
      rotY: corner.rotY,
      sizeX: CORNER_SIZE,
      sizeZ: CORNER_SIZE,
      width: CORNER_SIZE,
      depth: CORNER_SIZE,
      isCorner: true,
      side: 'corner',
      stripEdge: 'none',
      rect: rectFrom(x, z, CORNER_SIZE, CORNER_SIZE),
    };
  }
  const def = SIDE_DEFS.find((s) => idx >= s.first && idx < s.first + SIDE_TILE_COUNT)!;
  const k = idx - def.first; // 0..8
  const along = (k - (SIDE_TILE_COUNT - 1) / 2) * SIDE_TILE_WIDTH;
  const out = BOARD_HALF - TILE_DEPTH / 2;
  const x = def.n[0] * out + def.d[0] * along;
  const z = def.n[1] * out + def.d[1] * along;
  const alongX = def.side === 'bottom' || def.side === 'top';
  const sizeX = alongX ? SIDE_TILE_WIDTH : TILE_DEPTH;
  const sizeZ = alongX ? TILE_DEPTH : SIDE_TILE_WIDTH;
  return {
    index: idx,
    x,
    z,
    rotY: def.rotY,
    sizeX,
    sizeZ,
    width: SIDE_TILE_WIDTH,
    depth: TILE_DEPTH,
    isCorner: false,
    side: def.side,
    stripEdge: def.stripEdge,
    rect: rectFrom(x, z, sizeX, sizeZ),
  };
}

export const ALL_TILE_TRANSFORMS: TileTransform[] = Array.from({ length: 40 }, (_, i) =>
  getTileTransform(i)
);

export function pointInRect(r: TileRect, x: number, z: number, eps = 1e-6): boolean {
  return x >= r.minX - eps && x <= r.maxX + eps && z >= r.minZ - eps && z <= r.maxZ + eps;
}

export function getTileOutwardNormal(spaceIndex: number): [number, number] {
  const t = ALL_TILE_TRANSFORMS[((spaceIndex % 40) + 40) % 40];
  if (t.isCorner) {
    const len = Math.hypot(t.x, t.z) || 1;
    return [t.x / len, t.z / len];
  }
  if (t.side === 'bottom') return [0, 1];
  if (t.side === 'top') return [0, -1];
  if (t.side === 'left') return [-1, 0];
  return [1, 0];
}

/**
 * Returns deterministic resting coordinates for 1..6 player tokens on any tile,
 * staying comfortably inside tile bounds and leaving the color strip clear.
 */
export function getTokenSlotPosition(
  spaceIndex: number,
  slotInTile: number,
  totalOnTile: number,
  inDetention = false
): [number, number, number] {
  const t = ALL_TILE_TRANSFORMS[((spaceIndex % 40) + 40) % 40];
  const y = TILE_TOP_Y + 0.015;

  if (t.index === 10 && inDetention) {
    // Inside the Detention Plaza cell corner (inner-north-east quadrant of corner 10)
    const ox = ((slotInTile % 2) - 0.5) * 0.52;
    const oz = (Math.floor(slotInTile / 2) - 0.5) * 0.52;
    return [t.x + 0.42 + ox, y, t.z - 0.42 + oz];
  }

  // Offset tile center slightly away from the color strip so tokens don't collide with houses
  let cx = t.x;
  let cz = t.z;
  if (t.stripEdge === 'north') cz += 0.24;
  else if (t.stripEdge === 'east') cx -= 0.24;
  else if (t.stripEdge === 'west') cx += 0.24;

  if (totalOnTile <= 1) return [cx, y, cz];

  const cols = totalOnTile <= 2 ? 2 : 3;
  const rows = Math.ceil(totalOnTile / cols);
  const col = slotInTile % cols;
  const row = Math.floor(slotInTile / cols);
  const spanX = t.isCorner ? 0.68 : t.side === 'bottom' || t.side === 'top' ? 0.56 : 0.68;
  const spanZ = t.isCorner ? 0.68 : t.side === 'bottom' || t.side === 'top' ? 0.62 : 0.52;

  const dx = (col - (cols - 1) / 2) * spanX;
  const dz = (row - (rows - 1) / 2) * spanZ;
  return [cx + dx, y, cz + dz];
}

/**
 * Returns world transform for miniature houses (levels 1..4) and grand hotel (level 5)
 * perched neatly along the tile's colored district header strip.
 */
export function getTileBuildingTransform(
  spaceIndex: number,
  slotIndex: number,
  level: number
): { position: [number, number, number]; rotY: number } {
  const t = ALL_TILE_TRANSFORMS[((spaceIndex % 40) + 40) % 40];
  const y = TILE_TOP_Y + 0.008;
  const isHotel = level >= 5;
  const count = isHotel ? 1 : Math.min(4, Math.max(1, level));
  const step = 0.44;
  const along = isHotel ? 0 : (slotIndex - (count - 1) / 2) * step;

  const inset = STRIP_DEPTH * 0.54;
  if (t.stripEdge === 'north') {
    const z = t.rect.minZ + inset;
    return { position: [t.x + along, y, z], rotY: 0 };
  }
  if (t.stripEdge === 'east') {
    const x = t.rect.maxX - inset;
    return { position: [x, y, t.z + along], rotY: -Math.PI / 2 };
  }
  if (t.stripEdge === 'west') {
    const x = t.rect.minX + inset;
    return { position: [x, y, t.z + along], rotY: Math.PI / 2 };
  }
  return { position: [t.x, y, t.z], rotY: 0 };
}

/** Tile center anchor array for zero-allocation token travel interpolation. */
export const TILE_TRAVEL_POINTS: ReadonlyArray<readonly [number, number, number]> = Array.from(
  { length: 40 },
  (_, idx) => getTokenSlotPosition(idx, 0, 1, false)
);

export function getMotionDurationMs(motion: TokenMotion): number {
  return motion.steps * motion.stepMs;
}

export function isMotionActive(motion: TokenMotion, now: number): boolean {
  return now >= motion.startTime && now < motion.startTime + getMotionDurationMs(motion);
}

export function getMotionSample(motion: TokenMotion, now: number): MotionSample {
  const elapsed = now - motion.startTime;
  if (elapsed <= 0) {
    return { spaceIndex: motion.from, nextIndex: motion.from, frac: 0, done: false };
  }
  const progress = elapsed / motion.stepMs;
  if (progress >= motion.steps) {
    return { spaceIndex: motion.to, nextIndex: motion.to, frac: 0, done: true };
  }
  const stepIdx = Math.floor(progress);
  const frac = progress - stepIdx;
  const a = (((motion.from + motion.dir * stepIdx) % 40) + 40) % 40;
  const b = (((motion.from + motion.dir * (stepIdx + 1)) % 40) + 40) % 40;
  return { spaceIndex: a, nextIndex: b, frac, done: false };
}

export function angleDelta(from: number, to: number): number {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}
