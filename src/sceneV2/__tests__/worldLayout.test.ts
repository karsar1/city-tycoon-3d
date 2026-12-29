import { describe, expect, it } from 'vitest';
import {
  ALL_TILE_TRANSFORMS,
  BOARD_HALF,
  CORNER_SIZE,
  INNER_HALF,
  TileRect,
  getTileBuildingTransform,
  getTokenSlotPosition,
  pointInRect,
} from '../worldLayout';

const EPS = 1e-9;
const area = (r: TileRect) => (r.maxX - r.minX) * (r.maxZ - r.minZ);
const overlapLen = (a0: number, a1: number, b0: number, b1: number) => Math.min(a1, b1) - Math.max(a0, b0);

describe('SceneV2 worldLayout geometry invariants', () => {
  const tiles = ALL_TILE_TRANSFORMS;

  it('produces 40 tiles tightly packed inside the outer board boundary', () => {
    expect(tiles).toHaveLength(40);
    for (const t of tiles) {
      expect(t.rect.minX).toBeGreaterThanOrEqual(-BOARD_HALF - EPS);
      expect(t.rect.maxX).toBeLessThanOrEqual(BOARD_HALF + EPS);
      expect(t.rect.minZ).toBeGreaterThanOrEqual(-BOARD_HALF - EPS);
      expect(t.rect.maxZ).toBeLessThanOrEqual(BOARD_HALF + EPS);
    }
  });

  it('has zero overlaps and zero gaps across the entire 40-tile ring', () => {
    for (let i = 0; i < 40; i++) {
      for (let j = i + 1; j < 40; j++) {
        const a = tiles[i].rect;
        const b = tiles[j].rect;
        const ox = overlapLen(a.minX, a.maxX, b.minX, b.maxX);
        const oz = overlapLen(a.minZ, a.maxZ, b.minZ, b.maxZ);
        expect(ox > 1e-7 && oz > 1e-7, `tiles ${i} and ${j} overlap`).toBe(false);
      }
    }
    const total = tiles.reduce((sum, t) => sum + area(t.rect), 0);
    const expected = (BOARD_HALF * 2) ** 2 - (INNER_HALF * 2) ** 2;
    expect(total).toBeCloseTo(expected, 9);
  });

  it('connects consecutive tiles seamlessly including all 4 corners and 39 -> 0 wrap', () => {
    for (let i = 0; i < 40; i++) {
      const a = tiles[i].rect;
      const b = tiles[(i + 1) % 40].rect;
      const gapX = Math.max(a.minX - b.maxX, b.minX - a.maxX);
      const gapZ = Math.max(a.minZ - b.maxZ, b.minZ - a.maxZ);
      const ox = overlapLen(a.minX, a.maxX, b.minX, b.maxX);
      const oz = overlapLen(a.minZ, a.maxZ, b.minZ, b.maxZ);
      const touching = (Math.abs(gapX) < 1e-7 && oz > 1e-7) || (Math.abs(gapZ) < 1e-7 && ox > 1e-7);
      expect(touching, `tile ${i} does not share an edge with ${(i + 1) % 40}`).toBe(true);
    }
  });

  it('places the 4 corners accurately matching the reference (GO SE, Jail SW, Parking NW, GoToJail NE)', () => {
    for (const idx of [0, 10, 20, 30]) {
      const t = tiles[idx];
      expect(t.isCorner).toBe(true);
      expect(t.sizeX).toBeCloseTo(CORNER_SIZE, 9);
      expect(t.sizeZ).toBeCloseTo(CORNER_SIZE, 9);
    }
    expect(tiles[0].x > 0 && tiles[0].z > 0).toBe(true);
    expect(tiles[10].x < 0 && tiles[10].z > 0).toBe(true);
    expect(tiles[20].x < 0 && tiles[20].z < 0).toBe(true);
    expect(tiles[30].x > 0 && tiles[30].z < 0).toBe(true);
  });

  it('keeps all 1..6 player tokens strictly inside every tile (including detention yard)', () => {
    for (let idx = 0; idx < 40; idx++) {
      for (let total = 1; total <= 6; total++) {
        for (let slot = 0; slot < total; slot++) {
          for (const jailed of idx === 10 ? [false, true] : [false]) {
            const [x, , z] = getTokenSlotPosition(idx, slot, total, jailed);
            expect(pointInRect(tiles[idx].rect, x, z), `token ${slot}/${total} on ${idx}`).toBe(true);
          }
        }
      }
    }
  });

  it('keeps houses (1..4) and hotels (5) strictly inside their side tile strips', () => {
    for (const t of tiles) {
      if (t.isCorner) continue;
      for (let lvl = 1; lvl <= 4; lvl++) {
        for (let slot = 0; slot < lvl; slot++) {
          const { position } = getTileBuildingTransform(t.index, slot, lvl);
          expect(pointInRect(t.rect, position[0], position[2])).toBe(true);
        }
      }
      const { position } = getTileBuildingTransform(t.index, 0, 5);
      expect(pointInRect(t.rect, position[0], position[2])).toBe(true);
    }
  });
});
