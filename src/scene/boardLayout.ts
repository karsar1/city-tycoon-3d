/**
 * SINGLE SOURCE OF TRUTH for all board geometry.
 *
 * World axes: +X east (right on screen), +Z south (toward the default camera), +Y up.
 * The board is a square ring centred on the origin:
 *   - outer half-extent  BOARD_HALF  = 11
 *   - 4 corner tiles     2.6 x 2.6
 *   - 4 sides of 9 tiles each (W x 2.6) filling the span between the corners exactly
 *   - inner (city) square half-extent INNER_HALF = 8.4
 *
 * Tile local axes: local X runs along the side, local +Z points OUTWARD (toward the player
 * reading the tile), local -Z points to the board centre (district colour strip lives there).
 * A tile rotated by rotY maps local (lx, lz) -> world (lx*cos + lz*sin, -lx*sin + lz*cos).
 * Every consumer (tiles, tokens, buildings, camera) derives positions from this file only.
 */

export const BOARD_HALF = 12.4;
export const BOARD_SIZE = BOARD_HALF * 2;
export const CORNER_SIZE = 2.8;
export const INNER_HALF = BOARD_HALF - CORNER_SIZE; // 9.6
export const INNER_SPAN = INNER_HALF * 2; // 19.2
export const SIDE_TILE_COUNT = 9;
export const SIDE_TILE_WIDTH = INNER_SPAN / SIDE_TILE_COUNT; // ~2.1333
export const TILE_DEPTH = CORNER_SIZE;

export const BASE_TOP_Y = 0.2;
export const TILE_THICKNESS = 0.08;
export const BOARD_TOP_Y = BASE_TOP_Y + TILE_THICKNESS; // 0.28
export const CITY_TOP_Y = 0.24;
export const CURB_TOP_Y = 0.3;
export const LIP_TOP_Y = 0.46;
export const LIP_WIDTH = 0.7;

export type TileSide = 'bottom' | 'left' | 'top' | 'right' | 'corner';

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
  rotY: number;
  width: number; // extent along local X
  depth: number; // extent along local Z
  isCorner: boolean;
  side: TileSide;
  rect: TileRect; // axis-aligned world footprint
}

interface SideDef {
  side: Exclude<TileSide, 'corner'>;
  first: number;
  n: [number, number]; // outward normal (x, z)
  d: [number, number]; // direction of increasing index
  rotY: number;
}

const SIDE_DEFS: SideDef[] = [
  { side: 'bottom', first: 1, n: [0, 1], d: [-1, 0], rotY: 0 },
  { side: 'left', first: 11, n: [-1, 0], d: [0, -1], rotY: -Math.PI / 2 },
  { side: 'top', first: 21, n: [0, -1], d: [1, 0], rotY: Math.PI },
  { side: 'right', first: 31, n: [1, 0], d: [0, 1], rotY: Math.PI / 2 },
];

const CORNER_DEFS: Record<number, { sx: number; sz: number; rotY: number }> = {
  0: { sx: 1, sz: 1, rotY: 0 },
  10: { sx: -1, sz: 1, rotY: 0 },
  20: { sx: -1, sz: -1, rotY: Math.PI },
  30: { sx: 1, sz: -1, rotY: Math.PI / 2 },
};

function rectFrom(cx: number, cz: number, ex: number, ez: number): TileRect {
  return { minX: cx - ex / 2, maxX: cx + ex / 2, minZ: cz - ez / 2, maxZ: cz + ez / 2 };
}

export function getTileTransform(index: number): TileTransform {
  const corner = CORNER_DEFS[index];
  if (corner) {
    const c = BOARD_HALF - CORNER_SIZE / 2;
    const x = corner.sx * c;
    const z = corner.sz * c;
    return {
      index, x, z, rotY: corner.rotY, width: CORNER_SIZE, depth: CORNER_SIZE,
      isCorner: true, side: 'corner', rect: rectFrom(x, z, CORNER_SIZE, CORNER_SIZE),
    };
  }
  const def = SIDE_DEFS.find((s) => index >= s.first && index < s.first + SIDE_TILE_COUNT)!;
  const k = index - def.first; // 0..8
  const along = (k - (SIDE_TILE_COUNT - 1) / 2) * SIDE_TILE_WIDTH;
  const out = BOARD_HALF - TILE_DEPTH / 2;
  const x = def.n[0] * out + def.d[0] * along;
  const z = def.n[1] * out + def.d[1] * along;
  const alongX = def.side === 'bottom' || def.side === 'top';
  return {
    index, x, z, rotY: def.rotY, width: SIDE_TILE_WIDTH, depth: TILE_DEPTH,
    isCorner: false, side: def.side,
    rect: alongX ? rectFrom(x, z, SIDE_TILE_WIDTH, TILE_DEPTH) : rectFrom(x, z, TILE_DEPTH, SIDE_TILE_WIDTH),
  };
}

export const ALL_TILE_TRANSFORMS: TileTransform[] = Array.from({ length: 40 }, (_, i) => getTileTransform(i));

export function localToWorld(tile: TileTransform, lx: number, lz: number): [number, number] {
  const c = Math.cos(tile.rotY);
  const s = Math.sin(tile.rotY);
  return [tile.x + lx * c + lz * s, tile.z - lx * s + lz * c];
}

export function pointInRect(r: TileRect, x: number, z: number, eps = 1e-6): boolean {
  return x >= r.minX - eps && x <= r.maxX + eps && z >= r.minZ - eps && z <= r.maxZ + eps;
}

export function getTokenSlotPosition(
  spaceIndex: number,
  slotInTile: number,
  totalInTile: number,
  inDetention: boolean
): [number, number, number] {
  const tile = ALL_TILE_TRANSFORMS[spaceIndex];
  const y = BOARD_TOP_Y + 0.01;

  // Detention corner: "visiting" L-shape on the outer edge vs. the inner yard for detained players.
  if (spaceIndex === 10) {
    if (inDetention) {
      const off = [
        [-0.35, -0.35], [0.35, -0.35], [-0.35, 0.25], [0.35, 0.25], [0.0, -0.05], [0.0, -0.58],
      ][slotInTile % 6];
      return [tile.x + 0.3 + off[0], y, tile.z - 0.3 + off[1]];
    }
    const visitOff = [
      [-0.85, 0.85], [-0.15, 0.85], [0.55, 0.85], [-0.85, 0.15], [-0.85, -0.55], [0.85, 0.55],
    ][slotInTile % 6];
    return [tile.x + visitOff[0], y, tile.z + visitOff[1]];
  }

  if (totalInTile <= 1) {
    const lz = tile.isCorner ? 0.0 : 0.26;
    const [wx, wz] = localToWorld(tile, 0, lz);
    return [wx, y, wz];
  }

  const cols = totalInTile <= 4 ? 2 : 3;
  const rows = Math.ceil(totalInTile / cols);
  const col = slotInTile % cols;
  const row = Math.floor(slotInTile / cols);
  const spreadX = tile.isCorner ? 0.68 : 0.56;
  const spreadZ = tile.isCorner ? 0.68 : 0.58;
  const lx = (col - (cols - 1) / 2) * spreadX;
  const lz = (tile.isCorner ? 0 : 0.28) + (row - (rows - 1) / 2) * spreadZ;
  const [wx, wz] = localToWorld(tile, lx, lz);
  return [wx, y, wz];
}

export function getBuildingTransform(
  spaceIndex: number,
  buildingSlot: number,
  totalHouses: number
): { position: [number, number, number]; rotY: number } {
  const tile = ALL_TILE_TRANSFORMS[spaceIndex];
  const lz = -TILE_DEPTH / 2 + 0.34; // centred cleanly on the district colour strip (inner edge)
  if (totalHouses === 5 || totalHouses <= 1) {
    const [wx, wz] = localToWorld(tile, 0, lz);
    return { position: [wx, BOARD_TOP_Y + 0.02, wz], rotY: tile.rotY };
  }
  const spacing = 0.44;
  const lx = (buildingSlot - (totalHouses - 1) / 2) * spacing;
  const [wx, wz] = localToWorld(tile, lx, lz);
  return { position: [wx, BOARD_TOP_Y + 0.02, wz], rotY: tile.rotY };
}

export function getTileOutwardNormal(spaceIndex: number): [number, number] {
  const t = ALL_TILE_TRANSFORMS[spaceIndex];
  const len = Math.hypot(t.x, t.z) || 1;
  if (t.side === 'bottom') return [0, 1];
  if (t.side === 'top') return [0, -1];
  if (t.side === 'left') return [-1, 0];
  if (t.side === 'right') return [1, 0];
  return [t.x / len, t.z / len];
}
