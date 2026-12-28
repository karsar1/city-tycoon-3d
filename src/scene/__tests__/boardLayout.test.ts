import { describe, expect, it } from 'vitest';
import {
  ALL_TILE_TRANSFORMS,
  BOARD_HALF,
  CORNER_SIZE,
  INNER_HALF,
  TILE_DEPTH,
  getBuildingTransform,
  getTokenSlotPosition,
  localToWorld,
  pointInRect,
  TileRect,
} from '../boardLayout';

const EPS = 1e-9;
const area = (r: TileRect) => (r.maxX - r.minX) * (r.maxZ - r.minZ);
const overlapLen = (a0: number, a1: number, b0: number, b1: number) => Math.min(a1, b1) - Math.max(a0, b0);

describe('Board geometry (single coordinate system)', () => {
  const tiles = ALL_TILE_TRANSFORMS;

  it('has exactly 40 tiles, all inside the board outline', () => {
    expect(tiles).toHaveLength(40);
    for (const t of tiles) {
      expect(t.rect.minX).toBeGreaterThanOrEqual(-BOARD_HALF - EPS);
      expect(t.rect.maxX).toBeLessThanOrEqual(BOARD_HALF + EPS);
      expect(t.rect.minZ).toBeGreaterThanOrEqual(-BOARD_HALF - EPS);
      expect(t.rect.maxZ).toBeLessThanOrEqual(BOARD_HALF + EPS);
    }
  });

  it('tiles never overlap and exactly fill the ring (no gaps)', () => {
    for (let i = 0; i < 40; i++) {
      for (let j = i + 1; j < 40; j++) {
        const a = tiles[i].rect;
        const b = tiles[j].rect;
        const ox = overlapLen(a.minX, a.maxX, b.minX, b.maxX);
        const oz = overlapLen(a.minZ, a.maxZ, b.minZ, b.maxZ);
        expect(ox > 1e-7 && oz > 1e-7, `tiles ${i} and ${j} overlap`).toBe(false);
      }
    }
    const total = tiles.reduce((s, t) => s + area(t.rect), 0);
    const expected = (BOARD_HALF * 2) ** 2 - (INNER_HALF * 2) ** 2;
    expect(total).toBeCloseTo(expected, 9);
  });

  it('consecutive tiles share an edge (including the four corner transitions and the wrap 39 -> 0)', () => {
    for (let i = 0; i < 40; i++) {
      const a = tiles[i].rect;
      const b = tiles[(i + 1) % 40].rect;
      const gapX = Math.max(a.minX - b.maxX, b.minX - a.maxX);
      const gapZ = Math.max(a.minZ - b.maxZ, b.minZ - a.maxZ);
      const ox = overlapLen(a.minX, a.maxX, b.minX, b.maxX);
      const oz = overlapLen(a.minZ, a.maxZ, b.minZ, b.maxZ);
      const touching = (Math.abs(gapX) < 1e-7 && oz > 1e-7) || (Math.abs(gapZ) < 1e-7 && ox > 1e-7);
      expect(touching, `tile ${i} does not touch tile ${(i + 1) % 40}`).toBe(true);
    }
  });

  it('corners are square, correctly sized and sit on the four outer corners', () => {
    for (const idx of [0, 10, 20, 30]) {
      const t = tiles[idx];
      expect(t.isCorner).toBe(true);
      expect(t.rect.maxX - t.rect.minX).toBeCloseTo(CORNER_SIZE, 9);
      expect(t.rect.maxZ - t.rect.minZ).toBeCloseTo(CORNER_SIZE, 9);
      expect(Math.abs(t.x)).toBeCloseTo(BOARD_HALF - CORNER_SIZE / 2, 9);
      expect(Math.abs(t.z)).toBeCloseTo(BOARD_HALF - CORNER_SIZE / 2, 9);
    }
    expect(tiles[0].x > 0 && tiles[0].z > 0).toBe(true); // Start: south-east
    expect(tiles[10].x < 0 && tiles[10].z > 0).toBe(true); // Detention: south-west
    expect(tiles[20].x < 0 && tiles[20].z < 0).toBe(true); // Parking: north-west
    expect(tiles[30].x > 0 && tiles[30].z < 0).toBe(true); // Go to detention: north-east
  });

  it('the local -Z edge (district strip) of every side tile touches the inner city square', () => {
    for (const t of tiles.filter((x) => !x.isCorner)) {
      const [ix, iz] = localToWorld(t, 0, -TILE_DEPTH / 2);
      const [ox, oz] = localToWorld(t, 0, TILE_DEPTH / 2);
      expect(Math.max(Math.abs(ix), Math.abs(iz))).toBeCloseTo(INNER_HALF, 9);
      expect(Math.max(Math.abs(ox), Math.abs(oz))).toBeCloseTo(BOARD_HALF, 9);
    }
  });

  it('tokens fit inside their tile for 1-6 players (incl. detention yard)', () => {
    for (let idx = 0; idx < 40; idx++) {
      for (let n = 1; n <= 6; n++) {
        for (let s = 0; s < n; s++) {
          for (const jailed of idx === 10 ? [false, true] : [false]) {
            const [x, , z] = getTokenSlotPosition(idx, s, n, jailed);
            expect(pointInRect(tiles[idx].rect, x, z), `token ${s}/${n} on tile ${idx}`).toBe(true);
          }
        }
      }
    }
  });

  it('houses and hotels sit on the district strip inside their tile', () => {
    for (let idx = 0; idx < 40; idx++) {
      if (tiles[idx].isCorner) continue;
      for (let lvl = 1; lvl <= 4; lvl++) {
        for (let s = 0; s < lvl; s++) {
          const p = getBuildingTransform(idx, s, lvl).position;
          expect(pointInRect(tiles[idx].rect, p[0], p[2])).toBe(true);
        }
      }
      const h = getBuildingTransform(idx, 0, 5).position;
      expect(pointInRect(tiles[idx].rect, h[0], h[2])).toBe(true);
    }
  });
});
