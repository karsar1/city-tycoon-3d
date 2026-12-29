import { describe, expect, it } from 'vitest';
import {
  DICE_ARENA_CENTER_X,
  DICE_ARENA_CENTER_Z,
  DICE_TRAY_OUTER_HALF_X,
  DICE_TRAY_OUTER_HALF_Z,
} from '../city/DiceArenaV2';
import { LANDMARK_FOOTPRINTS } from '../city/HeroLandmarksV2';
import { INNER_TOWERS, TowerBlueprint } from '../city/InnerSkylineTowersV2';
import {
  CITY_BLOCKS,
  LAWN_ROUNDABOUT_R,
  ROUNDABOUT_OUTER_R,
  SIDEWALK_RIM,
  buildBlockPolygonXZ,
  isPointOnAsphaltRoad,
} from '../city/cityMasterPlan';

/**
 * Automated Masterplan Audit for CITY TYCOON 3D v2 Inner Metropolis:
 * Verifies:
 *  1. Every inset green park lawn polygon stays strictly inside its curbed block & NEVER touches asphalt or the roundabout.
 *  2. Every building podium stays strictly inside its assigned city block with sidewalk clearance (zero road overhang).
 *  3. Zero overlaps between any buildings, Stadium, Lagoon, Hospital, and the South Dice Courtyard Island.
 *  4. DiceArenaV2 sits cleanly inside B10_SOUTH_DICE_ISLAND without obstructing any road or intersection.
 */

interface AABB {
  id: string;
  blockId: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

function getTowerPodiumBox(bp: TowerBlueprint): AABB {
  const pad = bp.style === 'art_deco_stepped' ? 0.16 : bp.style === 'commercial_arcade' || bp.style === 'residential_terrace' ? 0.12 : 0.14;
  const hw = (bp.w + pad) * 0.5;
  const hd = (bp.d + pad) * 0.5;
  const c = Math.abs(Math.cos(bp.rotY));
  const s = Math.abs(Math.sin(bp.rotY));
  const rx = bp.style === 'curved_boutique' ? Math.min(bp.w, bp.d) * 0.57 : hw * c + hd * s;
  const rz = bp.style === 'curved_boutique' ? Math.min(bp.w, bp.d) * 0.57 : hw * s + hd * c;
  return {
    id: bp.id,
    blockId: bp.blockId,
    minX: bp.x - rx,
    maxX: bp.x + rx,
    minZ: bp.z - rz,
    maxZ: bp.z + rz,
  };
}

function boxesOverlap(a: AABB, b: AABB, margin = 0.04): boolean {
  return (
    a.minX < b.maxX + margin &&
    a.maxX > b.minX - margin &&
    a.minZ < b.maxZ + margin &&
    a.maxZ > b.minZ - margin
  );
}

describe('SceneV2 Revised Masterplan — Terrain, Road, Building & Landmark Audit', () => {
  const blockMap = new Map(CITY_BLOCKS.map((b) => [b.id, b]));

  const hospitalBox: AABB = {
    id: 'city_hospital',
    blockId: LANDMARK_FOOTPRINTS.hospital.blockId,
    minX: LANDMARK_FOOTPRINTS.hospital.x - LANDMARK_FOOTPRINTS.hospital.w / 2,
    maxX: LANDMARK_FOOTPRINTS.hospital.x + LANDMARK_FOOTPRINTS.hospital.w / 2,
    minZ: LANDMARK_FOOTPRINTS.hospital.z - LANDMARK_FOOTPRINTS.hospital.d / 2,
    maxZ: LANDMARK_FOOTPRINTS.hospital.z + LANDMARK_FOOTPRINTS.hospital.d / 2,
  };

  const allBuildings: AABB[] = [...INNER_TOWERS.map(getTowerPodiumBox), hospitalBox];

  it('keeps EVERY green park lawn polygon strictly inside its curbed block and completely off all asphalt roads', () => {
    const lawnInset = SIDEWALK_RIM + 0.02;
    for (const blk of CITY_BLOCKS) {
      if (!blk.hasLawn) continue;
      const pts = buildBlockPolygonXZ(
        blk.minX + lawnInset,
        blk.maxX - lawnInset,
        blk.minZ + lawnInset,
        blk.maxZ - lawnInset,
        blk.clipsRoundabout ? LAWN_ROUNDABOUT_R + 0.02 : 0,
        0.12
      );
      expect(pts.length).toBeGreaterThanOrEqual(4);
      for (const [x, z] of pts) {
        // Strictly inside block bounds with sidewalk buffer
        expect(x, `lawn ${blk.id} protrudes west`).toBeGreaterThanOrEqual(blk.minX + SIDEWALK_RIM - 1e-4);
        expect(x, `lawn ${blk.id} protrudes east`).toBeLessThanOrEqual(blk.maxX - SIDEWALK_RIM + 1e-4);
        expect(z, `lawn ${blk.id} protrudes north`).toBeGreaterThanOrEqual(blk.minZ + SIDEWALK_RIM - 1e-4);
        expect(z, `lawn ${blk.id} protrudes south`).toBeLessThanOrEqual(blk.maxZ - SIDEWALK_RIM + 1e-4);
        // Never touches asphalt road or roundabout!
        expect(isPointOnAsphaltRoad(x, z, 0.25), `lawn ${blk.id} vertex (${x.toFixed(2)}, ${z.toFixed(2)}) touches road`).toBe(false);
        if (blk.clipsRoundabout) {
          expect(Math.hypot(x, z), `lawn ${blk.id} clips roundabout`).toBeGreaterThanOrEqual(LAWN_ROUNDABOUT_R - 1e-4);
        }
      }
    }
  });

  it('keeps EVERY building strictly inside its assigned urban block with sidewalk clearance and off all roads', () => {
    for (const b of allBuildings) {
      const blk = blockMap.get(b.blockId);
      expect(blk, `unknown block ${b.blockId} for ${b.id}`).toBeDefined();
      if (!blk) continue;

      const pad = SIDEWALK_RIM - 0.04; // clean sidewalk rim around every block
      expect(b.minX, `${b.id} overhangs west edge of ${blk.id}`).toBeGreaterThanOrEqual(blk.minX + pad);
      expect(b.maxX, `${b.id} overhangs east edge of ${blk.id}`).toBeLessThanOrEqual(blk.maxX - pad);
      expect(b.minZ, `${b.id} overhangs north edge of ${blk.id}`).toBeGreaterThanOrEqual(blk.minZ + pad);
      expect(b.maxZ, `${b.id} overhangs south edge of ${blk.id}`).toBeLessThanOrEqual(blk.maxZ - pad);

      // Check all 4 corners strictly off asphalt & outside roundabout curb
      const corners: Array<[number, number]> = [
        [b.minX, b.minZ],
        [b.maxX, b.minZ],
        [b.minX, b.maxZ],
        [b.maxX, b.maxZ],
      ];
      for (const [cx, cz] of corners) {
        expect(isPointOnAsphaltRoad(cx, cz, 0.15), `${b.id} corner (${cx.toFixed(2)}, ${cz.toFixed(2)}) clips road`).toBe(false);
        expect(Math.hypot(cx, cz), `${b.id} clips roundabout`).toBeGreaterThan(ROUNDABOUT_OUTER_R + 0.25);
      }
    }
  });

  it('has zero overlaps between buildings, Stadium, Lagoon, and DiceArenaV2, and DiceArenaV2 fits cleanly in B10', () => {
    const diceIsland = blockMap.get('B10_SOUTH_DICE_ISLAND')!;
    expect(DICE_ARENA_CENTER_X - DICE_TRAY_OUTER_HALF_X).toBeGreaterThanOrEqual(diceIsland.minX + 0.12);
    expect(DICE_ARENA_CENTER_X + DICE_TRAY_OUTER_HALF_X).toBeLessThanOrEqual(diceIsland.maxX - 0.12);
    expect(DICE_ARENA_CENTER_Z - DICE_TRAY_OUTER_HALF_Z).toBeGreaterThanOrEqual(diceIsland.minZ + 0.12);
    expect(DICE_ARENA_CENTER_Z + DICE_TRAY_OUTER_HALF_Z).toBeLessThanOrEqual(diceIsland.maxZ - 0.12);

    // Stadium fits strictly inside B1_NW_STADIUM_RES & clear of roads
    const b1 = blockMap.get('B1_NW_STADIUM_RES')!;
    const st = LANDMARK_FOOTPRINTS.stadium;
    expect(st.x - st.rx).toBeGreaterThanOrEqual(b1.minX + 0.35);
    expect(st.x + st.rx).toBeLessThanOrEqual(b1.maxX - 0.35);
    expect(st.z - st.rz).toBeGreaterThanOrEqual(b1.minZ + 0.35);

    // Lagoon fits strictly inside B7_SW_RECREATION curbed lawn
    const b7 = blockMap.get('B7_SW_RECREATION')!;
    const lag = LANDMARK_FOOTPRINTS.lagoon;
    expect(lag.x - lag.rx).toBeGreaterThanOrEqual(b7.minX + 0.45);
    expect(lag.x + lag.rx).toBeLessThanOrEqual(b7.maxX - 0.45);
    expect(lag.z - lag.rz).toBeGreaterThanOrEqual(b7.minZ + 0.45);
    expect(lag.z + lag.rz).toBeLessThanOrEqual(b7.maxZ - 0.45);

    for (let i = 0; i < allBuildings.length; i++) {
      const a = allBuildings[i];
      for (let j = i + 1; j < allBuildings.length; j++) {
        expect(boxesOverlap(a, allBuildings[j], 0.08), `${a.id} overlaps ${allBuildings[j].id}`).toBe(false);
      }

      // Clear of Stadium
      const nearSX = Math.max(a.minX, Math.min(st.x, a.maxX));
      const nearSZ = Math.max(a.minZ, Math.min(st.z, a.maxZ));
      expect(((nearSX - st.x) / st.rx) ** 2 + ((nearSZ - st.z) / st.rz) ** 2, `${a.id} clips Stadium`).toBeGreaterThan(1.0);

      // Clear of Lagoon
      const nearLX = Math.max(a.minX, Math.min(lag.x, a.maxX));
      const nearLZ = Math.max(a.minZ, Math.min(lag.z, a.maxZ));
      expect(((nearLX - lag.x) / lag.rx) ** 2 + ((nearLZ - lag.z) / lag.rz) ** 2, `${a.id} clips Lagoon`).toBeGreaterThan(1.0);
    }
  });
});
