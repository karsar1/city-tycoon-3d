import * as THREE from 'three';

/**
 * SINGLE SOURCE OF TRUTH — CITY TYCOON 3D Revised Top-Down Inner Metropolis Masterplan.
 *
 * Defines:
 *  - Continuous connected road grid (Inner-Ring Blvd, Central Roundabout, N/W/E Grand Avenues,
 *    South Midtown Crosstown Blvd, Twin South Esplanade Slip Avenues, and 3 North District Streets)
 *  - 9 Exact-Polygon Urban Blocks + 1 Centered South Dice Civic Island (strictly bounded by roads)
 *  - Analytical circular-arc clipping around the Central Roundabout (r = 2.95 curb, r = 3.31 lawn)
 *    guaranteeing ZERO grass or terrain meshes can ever bleed onto asphalt or sidewalks
 *  - Curated non-repetitive Building & Landmark Parcels across 5 distinct urban zones:
 *      1. Central Monumental Plaza (Spire + Fountain)
 *      2. Skyscraper District (NE-West & SE-North)
 *      3. Financial District (NE-North-East & NE-South-East)
 *      4. Commercial & Civic Hospital Zone (SE-South: Hospital 'H' + Retail Arcade)
 *      5. Residential Area (NW-East, NW-South, SW-North)
 *      6. Recreation Zone (NW-West Oval Stadium & SW-South Botanical Lagoon Park)
 */

// === MASTER ROAD GRID CONSTANTS ===
export const RING_ROAD_INNER = 8.05; // Urban blocks stay strictly inside [-8.05..+8.05]
export const RING_ROAD_OUTER = 9.05; // Outer perimeter sidewalk runs 9.05..9.56
export const ROUNDABOUT_ISLAND_R = 2.1;
export const ROUNDABOUT_OUTER_R = 2.95; // Road surface occupies r = 2.10..2.95
export const CARDINAL_HALF_W = 0.5; // N/W/E Grand Avenues occupy [-0.50..+0.50]

export const SIDEWALK_RIM = 0.36; // Clean stone sidewalk band separating road curb from lawn/plots
export const LAWN_ROUNDABOUT_R = ROUNDABOUT_OUTER_R + SIDEWALK_RIM; // 3.31

// Secondary District Streets (width = 0.60, 100% connected to Ring Blvd & Cardinal Avenues)
export const NW_STREET_MIN_X = -3.15;
export const NW_STREET_MAX_X = -2.55;
export const NE_STREET_MIN_X = 3.95;
export const NE_STREET_MAX_X = 4.55;
export const NE_CROSS_MIN_Z = -4.25;
export const NE_CROSS_MAX_Z = -3.65;
export const SOUTH_CROSSTOWN_MIN_Z = 3.55;
export const SOUTH_CROSSTOWN_MAX_Z = 4.15;

// South Twin-Boulevard Esplanade Slip Avenues framing the centered Dice Civic Island
export const DICE_ISLAND_HALF_X = 1.65; // Island X = [-1.65..+1.65]
export const SLIP_ROAD_OUTER_X = 2.3;   // West slip [-2.30..-1.65], East slip [+1.65..+2.30]

export type UrbanZone =
  | 'recreation'
  | 'residential'
  | 'skyscraper'
  | 'financial'
  | 'commercial_hospital'
  | 'civic_dice';

export interface CityBlockDef {
  id: string;
  zone: UrbanZone;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** True if this block touches the Central Roundabout and must be clipped by ROUNDABOUT_OUTER_R. */
  clipsRoundabout: boolean;
  /** Whether to render a recessed curbed botanical green lawn inside the sidewalk rim. */
  hasLawn: boolean;
}

export const CITY_BLOCKS: CityBlockDef[] = [
  // B1: NW-West — Recreation (Oval Stadium) + South Residential Strip
  {
    id: 'B1_NW_STADIUM_RES',
    zone: 'recreation',
    minX: -RING_ROAD_INNER,
    maxX: NW_STREET_MIN_X,
    minZ: -RING_ROAD_INNER,
    maxZ: -CARDINAL_HALF_W,
    clipsRoundabout: false,
    hasLawn: true,
  },
  // B2: NW-East — Residential High-Rise Terrace
  {
    id: 'B2_NW_RESIDENTIAL',
    zone: 'residential',
    minX: NW_STREET_MAX_X,
    maxX: -CARDINAL_HALF_W,
    minZ: -RING_ROAD_INNER,
    maxZ: -CARDINAL_HALF_W,
    clipsRoundabout: true,
    hasLawn: true,
  },
  // B3: NE-West — Premier Skyscraper District
  {
    id: 'B3_NE_SKYSCRAPER',
    zone: 'skyscraper',
    minX: CARDINAL_HALF_W,
    maxX: NE_STREET_MIN_X,
    minZ: -RING_ROAD_INNER,
    maxZ: -CARDINAL_HALF_W,
    clipsRoundabout: true,
    hasLawn: true,
  },
  // B4: NE-North-East — Financial Exchange & Bank
  {
    id: 'B4_NE_FINANCIAL_NORTH',
    zone: 'financial',
    minX: NE_STREET_MAX_X,
    maxX: RING_ROAD_INNER,
    minZ: -RING_ROAD_INNER,
    maxZ: NE_CROSS_MIN_Z,
    clipsRoundabout: false,
    hasLawn: true,
  },
  // B5: NE-South-East — Financial & Commercial Plaza
  {
    id: 'B5_NE_FINANCIAL_SOUTH',
    zone: 'financial',
    minX: NE_STREET_MAX_X,
    maxX: RING_ROAD_INNER,
    minZ: NE_CROSS_MAX_Z,
    maxZ: -CARDINAL_HALF_W,
    clipsRoundabout: false,
    hasLawn: true,
  },
  // B6: SW-North — Waterfront Residential Promenade
  {
    id: 'B6_SW_RESIDENTIAL',
    zone: 'residential',
    minX: -RING_ROAD_INNER,
    maxX: -CARDINAL_HALF_W,
    minZ: CARDINAL_HALF_W,
    maxZ: SOUTH_CROSSTOWN_MIN_Z,
    clipsRoundabout: true,
    hasLawn: true,
  },
  // B7: SW-South — Botanical Recreation Park, Lagoon & Fountain Pavilion
  {
    id: 'B7_SW_RECREATION',
    zone: 'recreation',
    minX: -RING_ROAD_INNER,
    maxX: -SLIP_ROAD_OUTER_X,
    minZ: SOUTH_CROSSTOWN_MAX_Z,
    maxZ: RING_ROAD_INNER,
    clipsRoundabout: false,
    hasLawn: true,
  },
  // B8: SE-North — Skyscraper Gateway District
  {
    id: 'B8_SE_SKYSCRAPER',
    zone: 'skyscraper',
    minX: CARDINAL_HALF_W,
    maxX: RING_ROAD_INNER,
    minZ: CARDINAL_HALF_W,
    maxZ: SOUTH_CROSSTOWN_MIN_Z,
    clipsRoundabout: true,
    hasLawn: true,
  },
  // B9: SE-South — City General Hospital ('H') & Commercial Arcade
  {
    id: 'B9_SE_HOSPITAL_COMMERCIAL',
    zone: 'commercial_hospital',
    minX: SLIP_ROAD_OUTER_X,
    maxX: RING_ROAD_INNER,
    minZ: SOUTH_CROSSTOWN_MAX_Z,
    maxZ: RING_ROAD_INNER,
    clipsRoundabout: false,
    hasLawn: true,
  },
  // B10: Centered South Civic Esplanade Island hosting DiceArenaV2
  {
    id: 'B10_SOUTH_DICE_ISLAND',
    zone: 'civic_dice',
    minX: -DICE_ISLAND_HALF_X,
    maxX: DICE_ISLAND_HALF_X,
    minZ: SOUTH_CROSSTOWN_MAX_Z,
    maxZ: RING_ROAD_INNER,
    clipsRoundabout: false,
    hasLawn: false,
  },
];

/**
 * Generates an exact 2D polygon in world (X, Z) coordinates for any block or inset lawn.
 * When `roundRadius > 0`, analytically replaces the interior corner facing (0, 0) with a
 * smooth circular arc at exact radius `roundRadius`, mathematically preventing ANY terrain
 * or grass mesh from ever protruding onto the roundabout road!
 */
export function buildBlockPolygonXZ(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  roundRadius = 0,
  cornerChamfer = 0.16
): Array<[number, number]> {
  const c = Math.min(cornerChamfer, (maxX - minX) * 0.2, (maxZ - minZ) * 0.2);

  if (roundRadius <= 0) {
    return [
      [minX + c, minZ],
      [maxX - c, minZ],
      [maxX, minZ + c],
      [maxX, maxZ - c],
      [maxX - c, maxZ],
      [minX + c, maxZ],
      [minX, maxZ - c],
      [minX, minZ + c],
    ];
  }

  // Determine which quadrant the block lies in (all roundabout-clipping blocks sit strictly in one quadrant)
  const sx: 1 | -1 = maxX <= 0 ? -1 : 1;
  const sz: 1 | -1 = maxZ <= 0 ? -1 : 1;

  // Map block bounds into positive first quadrant [aMin..aMax] x [bMin..bMax]
  const aMin = sx > 0 ? minX : -maxX;
  const aMax = sx > 0 ? maxX : -minX;
  const bMin = sz > 0 ? minZ : -maxZ;
  const bMax = sz > 0 ? maxZ : -minZ;

  // Check if the inner corner (aMin, bMin) is actually inside roundRadius
  if (Math.hypot(aMin, bMin) >= roundRadius - 1e-4) {
    return buildBlockPolygonXZ(minX, maxX, minZ, maxZ, 0, cornerChamfer);
  }

  // Find exact start/end points where circle r = roundRadius intersects the rectangle edges
  // Point P1 lies either on a = aMin (if b_at_aMin <= bMax) or on b = bMax
  const bAtAMin = Math.sqrt(Math.max(0, roundRadius * roundRadius - aMin * aMin));
  const aAtBMin = Math.sqrt(Math.max(0, roundRadius * roundRadius - bMin * bMin));

  const ptsQ1: Array<[number, number]> = [];
  let startAngle: number;
  let endAngle: number;

  if (aAtBMin <= aMax) {
    // Circle exits along the bottom edge b = bMin at (aAtBMin, bMin)
    startAngle = Math.atan2(bMin, aAtBMin);
  } else {
    // Circle exits along the right edge a = aMax
    const bAtAMax = Math.sqrt(Math.max(0, roundRadius * roundRadius - aMax * aMax));
    startAngle = Math.atan2(bAtAMax, aMax);
  }

  if (bAtAMin <= bMax) {
    // Circle enters along the left edge a = aMin at (aMin, bAtAMin)
    endAngle = Math.atan2(bAtAMin, aMin);
  } else {
    // Circle enters along the top edge b = bMax
    const aAtBMax = Math.sqrt(Math.max(0, roundRadius * roundRadius - bMax * bMax));
    endAngle = Math.atan2(bMax, aAtBMax);
  }

  // Arc from startAngle -> endAngle (counter-clockwise in Q1 around the roundabout)
  const arcSteps = 16;
  for (let i = 0; i <= arcSteps; i++) {
    const ang = startAngle + (endAngle - startAngle) * (i / arcSteps);
    ptsQ1.push([Math.cos(ang) * roundRadius, Math.sin(ang) * roundRadius]);
  }

  // Complete the remaining outer rectangle perimeter in CCW order in Q1
  if (bAtAMin <= bMax) {
    ptsQ1.push([aMin, bMax - c]);
    ptsQ1.push([aMin + c, bMax]);
  }
  ptsQ1.push([aMax - c, bMax]);
  ptsQ1.push([aMax, bMax - c]);
  if (aAtBMin <= aMax) {
    ptsQ1.push([aMax, bMin + c]);
    ptsQ1.push([aMax - c, bMin]);
  }

  // Transform back to world XZ
  const worldPts = ptsQ1.map(([a, b]): [number, number] => [a * sx, b * sz]);
  return worldPts;
}

/**
 * Converts a world XZ polygon into a THREE.Shape suitable for `ExtrudeGeometry`
 * rotated by `rotateX(-Math.PI / 2)` (which maps shape `(x, y)` -> world `(x, 0, -y)`).
 */
export function polygonXZToShape(ptsXZ: Array<[number, number]>): THREE.Shape {
  // Shape coordinates: sx = x, sy = -z. Ensure CCW winding in shape space for clean outward normals.
  const pts2D = ptsXZ.map(([x, z]) => new THREE.Vector2(x, -z));
  let area = 0;
  for (let i = 0; i < pts2D.length; i++) {
    const a = pts2D[i];
    const b = pts2D[(i + 1) % pts2D.length];
    area += a.x * b.y - b.x * a.y;
  }
  if (area < 0) pts2D.reverse();

  const shape = new THREE.Shape();
  shape.moveTo(pts2D[0].x, pts2D[0].y);
  for (let i = 1; i < pts2D.length; i++) shape.lineTo(pts2D[i].x, pts2D[i].y);
  shape.closePath();
  return shape;
}

/**
 * Checks whether world point `(x, z)` lies strictly inside any asphalt road corridor or roundabout.
 * Used directly by our automated unit tests to guarantee zero terrain/grass/building/tree overlap!
 */
export function isPointOnAsphaltRoad(x: number, z: number, margin = 0): boolean {
  const ax = Math.abs(x);
  const az = Math.abs(z);

  // Outer Inner-Ring Boulevard
  if (ax >= RING_ROAD_INNER - margin || az >= RING_ROAD_INNER - margin) return true;

  // Central Roundabout road ring
  const r = Math.hypot(x, z);
  if (r <= ROUNDABOUT_OUTER_R + margin && r >= ROUNDABOUT_ISLAND_R - margin) return true;

  // North, West, East Cardinal Grand Avenues
  if (z < 0 && ax <= CARDINAL_HALF_W + margin) return true;
  if (az <= CARDINAL_HALF_W + margin) return true;
  // South Roundabout exit into South Midtown Crosstown Blvd
  if (z > 0 && z <= SOUTH_CROSSTOWN_MAX_Z + margin && ax <= CARDINAL_HALF_W + margin) return true;

  // South Midtown Crosstown Boulevard (z = 3.55..4.15 across entire inner city)
  if (z >= SOUTH_CROSSTOWN_MIN_Z - margin && z <= SOUTH_CROSSTOWN_MAX_Z + margin) return true;

  // Twin South Esplanade Slip Avenues framing the centered Dice Civic Island
  if (z >= SOUTH_CROSSTOWN_MIN_Z - margin && ax >= DICE_ISLAND_HALF_X - margin && ax <= SLIP_ROAD_OUTER_X + margin) {
    return true;
  }

  // NW Secondary Street (z < 0, x = -3.15..-2.55)
  if (z < 0 && x >= NW_STREET_MIN_X - margin && x <= NW_STREET_MAX_X + margin) return true;

  // NE Secondary Financial Avenue (z < 0, x = 3.95..4.55)
  if (z < 0 && x >= NE_STREET_MIN_X - margin && x <= NE_STREET_MAX_X + margin) return true;

  // NE East-West Street (x > 4.55, z = -4.25..-3.65)
  if (x >= NE_STREET_MIN_X - margin && z >= NE_CROSS_MIN_Z - margin && z <= NE_CROSS_MAX_Z + margin) return true;

  return false;
}
