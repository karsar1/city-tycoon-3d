import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { getWorldTexturesV2 } from '../materials/pbrTextures';
import { CITY_ROAD_Y, CITY_SIDEWALK_Y, INNER_HALF } from '../worldLayout';
import {
  CARDINAL_HALF_W,
  CITY_BLOCKS,
  DICE_ISLAND_HALF_X,
  LAWN_ROUNDABOUT_R,
  NE_CROSS_MAX_Z,
  NE_CROSS_MIN_Z,
  NE_STREET_MAX_X,
  NE_STREET_MIN_X,
  NW_STREET_MAX_X,
  NW_STREET_MIN_X,
  RING_ROAD_INNER,
  RING_ROAD_OUTER,
  ROUNDABOUT_OUTER_R,
  SIDEWALK_RIM,
  SLIP_ROAD_OUTER_X,
  SOUTH_CROSSTOWN_MAX_Z,
  SOUTH_CROSSTOWN_MIN_Z,
  buildBlockPolygonXZ,
  polygonXZToShape,
} from './cityMasterPlan';

/**
 * Structured Metropolitan Road Network, Raised Curbed Sidewalks & Exact-Polygon Park Lawns.
 *
 * Built 100% from `cityMasterPlan.ts`:
 *  - Every urban block has a beveled raised limestone sidewalk slab cleanly meeting asphalt.
 *  - Every green park lawn is an exact inset extruded polygon with a raised cut-stone border curb
 *    strictly inset by `SIDEWALK_RIM = 0.36` from every road, sidewalk edge, and roundabout arc.
 *  - ZERO rectangular grass planes ever overlap roads, curbs, or the roundabout.
 *  - Every zebra crosswalk sits cleanly on an actual unobstructed road intersection.
 */
export function InnerRoadNetworkV2() {
  const tex = useMemo(() => getWorldTexturesV2(), []);
  const span = (INNER_HALF - 0.14) * 2; // 19.12

  // Extrude exact sidewalk plinths, raised lawn border curbs, and botanical turf slabs for all 10 blocks
  const blockMeshes = useMemo(() => {
    const sidewalkDepth = CITY_SIDEWALK_Y - CITY_ROAD_Y; // 0.09

    return CITY_BLOCKS.map((blk) => {
      // 1. Exact block sidewalk curb geometry
      const sidewalkPts = buildBlockPolygonXZ(
        blk.minX,
        blk.maxX,
        blk.minZ,
        blk.maxZ,
        blk.clipsRoundabout ? ROUNDABOUT_OUTER_R : 0,
        0.18
      );
      const sidewalkGeom = new THREE.ExtrudeGeometry(polygonXZToShape(sidewalkPts), {
        depth: sidewalkDepth,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.018,
        bevelSegments: 2,
      });
      sidewalkGeom.rotateX(-Math.PI / 2);

      // 2. Exact inset raised cut-stone park border & botanical green turf (strictly inside sidewalk!)
      let lawnCurbGeom: THREE.ExtrudeGeometry | null = null;
      let lawnTurfGeom: THREE.ExtrudeGeometry | null = null;

      if (blk.hasLawn) {
        const curbInset = SIDEWALK_RIM - 0.05;
        const lawnInset = SIDEWALK_RIM + 0.02;

        const curbPts = buildBlockPolygonXZ(
          blk.minX + curbInset,
          blk.maxX - curbInset,
          blk.minZ + curbInset,
          blk.maxZ - curbInset,
          blk.clipsRoundabout ? LAWN_ROUNDABOUT_R - 0.05 : 0,
          0.14
        );
        lawnCurbGeom = new THREE.ExtrudeGeometry(polygonXZToShape(curbPts), {
          depth: 0.026,
          bevelEnabled: true,
          bevelThickness: 0.006,
          bevelSize: 0.008,
          bevelSegments: 1,
        });
        lawnCurbGeom.rotateX(-Math.PI / 2);

        const turfPts = buildBlockPolygonXZ(
          blk.minX + lawnInset,
          blk.maxX - lawnInset,
          blk.minZ + lawnInset,
          blk.maxZ - lawnInset,
          blk.clipsRoundabout ? LAWN_ROUNDABOUT_R + 0.02 : 0,
          0.12
        );
        lawnTurfGeom = new THREE.ExtrudeGeometry(polygonXZToShape(turfPts), {
          depth: 0.032,
          bevelEnabled: false,
        });
        lawnTurfGeom.rotateX(-Math.PI / 2);
      }

      return { id: blk.id, zone: blk.zone, sidewalkGeom, lawnCurbGeom, lawnTurfGeom };
    });
  }, []);

  useEffect(() => {
    return () => {
      blockMeshes.forEach((b) => {
        b.sidewalkGeom.dispose();
        b.lawnCurbGeom?.dispose();
        b.lawnTurfGeom?.dispose();
      });
    };
  }, [blockMeshes]);

  // Crisp painted dashed lane centerlines strictly on continuous asphalt segments (skipping all intersections!)
  const roadMarkings = useMemo(() => {
    const dashes: Array<{ pos: [number, number, number]; size: [number, number] }> = [];
    const ringMid = (RING_ROAD_INNER + RING_ROAD_OUTER) * 0.5; // 8.55
    const y = CITY_ROAD_Y + 0.01;

    // North & South Ring Road dashes
    for (let x = -7.6; x <= 7.6; x += 0.92) {
      // Skip N junctions (-2.85, 0, +4.25)
      if (Math.abs(x) > 0.85 && Math.abs(x + 2.85) > 0.65 && Math.abs(x - 4.25) > 0.65) {
        dashes.push({ pos: [x, y, -ringMid], size: [0.42, 0.055] });
      }
      // Skip S junctions (-1.975, +1.975)
      if (Math.abs(x + 1.975) > 0.65 && Math.abs(x - 1.975) > 0.65) {
        dashes.push({ pos: [x, y, ringMid], size: [0.42, 0.055] });
      }
    }
    // West & East Ring Road dashes
    for (let z = -7.6; z <= 7.6; z += 0.92) {
      if (Math.abs(z) > 0.85 && Math.abs(z - 3.85) > 0.65) {
        dashes.push({ pos: [-ringMid, y, z], size: [0.055, 0.42] });
      }
      if (Math.abs(z) > 0.85 && Math.abs(z + 3.95) > 0.65 && Math.abs(z - 3.85) > 0.65) {
        dashes.push({ pos: [ringMid, y, z], size: [0.055, 0.42] });
      }
    }
    // North Grand Avenue
    for (let z = -7.3; z <= -3.55; z += 0.82) {
      dashes.push({ pos: [0, y, z], size: [0.055, 0.38] });
    }
    // West & East Grand Avenues
    for (let x = 3.55; x <= 7.3; x += 0.82) {
      if (Math.abs(x - 4.25) > 0.55) dashes.push({ pos: [x, y, 0], size: [0.38, 0.055] });
      if (Math.abs(-x + 2.85) > 0.55) dashes.push({ pos: [-x, y, 0], size: [0.38, 0.055] });
    }
    // South Midtown Crosstown Boulevard (z = 3.85)
    const southCrossZ = (SOUTH_CROSSTOWN_MIN_Z + SOUTH_CROSSTOWN_MAX_Z) * 0.5;
    for (let x = -7.4; x <= 7.4; x += 0.86) {
      if (Math.abs(x) > 0.72 && Math.abs(Math.abs(x) - 1.975) > 0.58) {
        dashes.push({ pos: [x, y, southCrossZ], size: [0.38, 0.05] });
      }
    }
    // Twin South Esplanade Slip Avenues (x = ±1.975)
    const slipX = (DICE_ISLAND_HALF_X + SLIP_ROAD_OUTER_X) * 0.5;
    for (let z = 4.65; z <= 7.45; z += 0.82) {
      dashes.push({ pos: [-slipX, y, z], size: [0.05, 0.36] });
      dashes.push({ pos: [slipX, y, z], size: [0.05, 0.36] });
    }
    // NW & NE Secondary District Streets
    const nwX = (NW_STREET_MIN_X + NW_STREET_MAX_X) * 0.5;
    const neX = (NE_STREET_MIN_X + NE_STREET_MAX_X) * 0.5;
    const neZ = (NE_CROSS_MIN_Z + NE_CROSS_MAX_Z) * 0.5;
    for (let z = -7.3; z <= -1.2; z += 0.86) {
      dashes.push({ pos: [nwX, y, z], size: [0.05, 0.36] });
      if (Math.abs(z - neZ) > 0.55) dashes.push({ pos: [neX, y, z], size: [0.05, 0.36] });
    }
    for (let x = 5.1; x <= 7.4; x += 0.82) {
      dashes.push({ pos: [x, y, neZ], size: [0.36, 0.05] });
    }

    return dashes;
  }, []);

  // Unobstructed pedestrian zebra crosswalks placed strictly at real road intersections
  const crosswalks = useMemo(() => {
    const stripes: Array<{ pos: [number, number, number]; size: [number, number] }> = [];
    const y = CITY_ROAD_Y + 0.012;
    const addHorizZebra = (cx: number, cz: number, count = 5) => {
      const half = (count - 1) / 2;
      for (let i = 0; i < count; i++) {
        stripes.push({ pos: [cx + (i - half) * 0.17, y, cz], size: [0.09, 0.42] });
      }
    };
    const addVertZebra = (cx: number, cz: number, count = 5) => {
      const half = (count - 1) / 2;
      for (let i = 0; i < count; i++) {
        stripes.push({ pos: [cx, y, cz + (i - half) * 0.17], size: [0.42, 0.09] });
      }
    };

    // Cardinal Ring Blvd junctions
    addHorizZebra(0, -7.82, 5);
    addVertZebra(-7.82, 0, 5);
    addVertZebra(7.82, 0, 5);
    // Central Roundabout 4 cardinal entrances
    addHorizZebra(0, -3.14, 5);
    addHorizZebra(0, 3.16, 5);
    addVertZebra(-3.14, 0, 5);
    addVertZebra(3.14, 0, 5);
    // South Esplanade Slip Boulevard crossings at Ring Blvd & Crosstown
    const slipX = (DICE_ISLAND_HALF_X + SLIP_ROAD_OUTER_X) * 0.5;
    addHorizZebra(-slipX, 7.82, 3);
    addHorizZebra(slipX, 7.82, 3);
    addHorizZebra(-slipX, 4.35, 3);
    addHorizZebra(slipX, 4.35, 3);
    // South Midtown Crosstown crossings at West & East Ring Blvd
    const scZ = (SOUTH_CROSSTOWN_MIN_Z + SOUTH_CROSSTOWN_MAX_Z) * 0.5;
    addVertZebra(-7.82, scZ, 3);
    addVertZebra(7.82, scZ, 3);

    return stripes;
  }, []);

  // Crisp architectural stone building forecourts strictly inset inside each block's lawn
  const buildingPlazas = useMemo(
    () => [
      // B3 Skyscraper District stone corporate terraces
      { pos: [2.25, CITY_SIDEWALK_Y + 0.046, -6.2] as [number, number, number], size: [2.4, 2.0] as [number, number] },
      { pos: [2.45, CITY_SIDEWALK_Y + 0.046, -3.95] as [number, number, number], size: [1.85, 1.85] as [number, number] },
      // B4 Financial Bank classical forecourt
      { pos: [6.3, CITY_SIDEWALK_Y + 0.046, -6.15] as [number, number, number], size: [2.5, 2.3] as [number, number] },
      // B5 Financial/Commercial paved plaza
      { pos: [6.3, CITY_SIDEWALK_Y + 0.046, -2.08] as [number, number, number], size: [2.6, 2.2] as [number, number] },
      // B8 SE Skyscraper Gateway stone plaza
      { pos: [5.9, CITY_SIDEWALK_Y + 0.046, 2.02] as [number, number, number], size: [3.4, 2.1] as [number, number] },
      // B9 SE City Hospital & Commercial Arcade terrace
      { pos: [5.18, CITY_SIDEWALK_Y + 0.046, 6.1] as [number, number, number], size: [4.85, 2.95] as [number, number] },
    ],
    []
  );

  // Guard against unused import lint for CARDINAL_HALF_W
  void CARDINAL_HALF_W;

  return (
    <group name="InnerRoadNetworkV2">
      {/* Continuous dark fine-grain metropolitan asphalt road bed */}
      <mesh position={[0, CITY_ROAD_Y, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[span, span]} />
        <meshStandardMaterial
          map={tex.asphaltMap}
          roughnessMap={tex.asphaltRoughness}
          roughness={0.86}
          metalness={0.04}
        />
      </mesh>

      {/* Outer perimeter sidewalk promenade hugging the inner board retaining curb (9.05..9.56) */}
      {[
        { pos: [0, CITY_SIDEWALK_Y - 0.04, -(INNER_HALF - 0.36)] as [number, number, number], size: [span, 0.09, 0.48] as [number, number, number] },
        { pos: [0, CITY_SIDEWALK_Y - 0.04, INNER_HALF - 0.36] as [number, number, number], size: [span, 0.09, 0.48] as [number, number, number] },
        { pos: [-(INNER_HALF - 0.36), CITY_SIDEWALK_Y - 0.04, 0] as [number, number, number], size: [0.48, 0.09, span - 0.96] as [number, number, number] },
        { pos: [INNER_HALF - 0.36, CITY_SIDEWALK_Y - 0.04, 0] as [number, number, number], size: [0.48, 0.09, span - 0.96] as [number, number, number] },
      ].map((s, idx) => (
        <mesh key={idx} position={s.pos} receiveShadow>
          <boxGeometry args={s.size} />
          <meshStandardMaterial map={tex.sidewalkMap} color="#DDD4C5" roughness={0.82} />
        </mesh>
      ))}

      {/* All 10 exact-polygon urban blocks: beveled limestone sidewalk + raised park curb + exact inset lawn */}
      {blockMeshes.map((b) => (
        <group key={b.id} name={b.id}>
          <mesh geometry={b.sidewalkGeom} position={[0, CITY_ROAD_Y, 0]} receiveShadow>
            <meshStandardMaterial
              map={tex.sidewalkMap}
              color={b.zone === 'civic_dice' ? '#E2D9C9' : '#D6CDBB'}
              roughness={0.82}
              metalness={0.02}
            />
          </mesh>
          {b.lawnCurbGeom && (
            <mesh geometry={b.lawnCurbGeom} position={[0, CITY_SIDEWALK_Y + 0.01, 0]} receiveShadow castShadow>
              <meshStandardMaterial color="#E6DEC9" roughness={0.74} />
            </mesh>
          )}
          {b.lawnTurfGeom && (
            <mesh geometry={b.lawnTurfGeom} position={[0, CITY_SIDEWALK_Y + 0.012, 0]} receiveShadow>
              <meshStandardMaterial map={tex.parkGrassMap} roughness={0.9} metalness={0.0} />
            </mesh>
          )}
        </group>
      ))}

      {/* Architectural stone forecourt pads strictly inside building parcels */}
      {buildingPlazas.map((pad, i) => (
        <mesh key={i} position={pad.pos} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={pad.size} />
          <meshStandardMaterial map={tex.sidewalkMap} color="#DDD4C4" roughness={0.8} />
        </mesh>
      ))}

      {/* Crisp roundabout painted white lane ring (centered cleanly inside r = 2.10..2.95) */}
      <mesh position={[0, CITY_ROAD_Y + 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.5, 2.55, 64]} />
        <meshBasicMaterial color="#EAE6DC" transparent opacity={0.78} />
      </mesh>

      {/* Road dashed centerlines */}
      {roadMarkings.map((d, idx) => (
        <mesh key={idx} position={d.pos} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={d.size} />
          <meshBasicMaterial color="#E6E1D5" transparent opacity={0.76} />
        </mesh>
      ))}

      {/* Unobstructed zebra pedestrian crosswalks */}
      {crosswalks.map((c, idx) => (
        <mesh key={idx} position={c.pos} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={c.size} />
          <meshBasicMaterial color="#F2EEE4" transparent opacity={0.84} />
        </mesh>
      ))}
    </group>
  );
}
