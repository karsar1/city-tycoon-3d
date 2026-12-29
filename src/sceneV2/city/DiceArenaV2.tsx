import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { CITY_SIDEWALK_Y } from '../worldLayout';
import { DICE_ISLAND_HALF_X, RING_ROAD_INNER, SOUTH_CROSSTOWN_MAX_Z } from './cityMasterPlan';

/**
 * Single source of truth for the dedicated Luxury Dice-Rolling Courtyard integrated cleanly
 * onto the centered South Civic Esplanade Island (`B10_SOUTH_DICE_ISLAND`: x ∈ [-1.65..+1.65],
 * z ∈ [4.15..8.05]), framed on all 4 sides by connected roads without blocking any intersection.
 */
export const DICE_ARENA_CENTER_X = 0;
export const DICE_ARENA_CENTER_Z = (SOUTH_CROSSTOWN_MAX_Z + RING_ROAD_INNER) * 0.5; // 6.10
export const DICE_TRAY_INNER_HALF_X = 1.15;
export const DICE_TRAY_INNER_HALF_Z = 1.14;
export const DICE_TRAY_WALL_THICKNESS = 0.18;
export const DICE_TRAY_OUTER_HALF_X = Math.min(
  DICE_ISLAND_HALF_X - 0.18,
  DICE_TRAY_INNER_HALF_X + DICE_TRAY_WALL_THICKNESS + 0.12
); // 1.45
export const DICE_TRAY_OUTER_HALF_Z = DICE_TRAY_INNER_HALF_Z + DICE_TRAY_WALL_THICKNESS + 0.12; // 1.44
export const DICE_TRAY_FLOOR_Y = 0.24;
export const DICE_TRAY_RAIL_HEIGHT = 0.22;

function createDiceFeltTexture(): THREE.CanvasTexture {
  const W = 512;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(W / 2, H / 2, 24, W / 2, H / 2, W * 0.65);
  grad.addColorStop(0, '#2B4C49');
  grad.addColorStop(0.65, '#1F3B3A');
  grad.addColorStop(1, '#162C2C');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < 4200; i++) {
    const x = (i * 73) % W;
    const y = (i * 137 + Math.floor(i / 7)) % H;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,248,230,0.035)' : 'rgba(8,16,18,0.05)';
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = 'rgba(222, 184, 102, 0.78)';
  ctx.lineWidth = 6;
  ctx.strokeRect(24, 24, W - 48, H - 48);

  ctx.strokeStyle = 'rgba(222, 184, 102, 0.34)';
  ctx.lineWidth = 2;
  ctx.strokeRect(38, 38, W - 76, H - 76);

  ctx.strokeStyle = 'rgba(222, 184, 102, 0.28)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(W / 2, H / 2, 92, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(W / 2, H / 2, 68, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(226, 190, 112, 0.42)';
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate((i * Math.PI) / 2);
    ctx.beginPath();
    ctx.moveTo(0, -106);
    ctx.lineTo(8, -88);
    ctx.lineTo(0, -78);
    ctx.lineTo(-8, -88);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 16;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Integrated Luxury Civic Dice Courtyard Platform centered inside `B10_SOUTH_DICE_ISLAND`.
 * Surrounded cleanly by a travertine pedestrian walkway, decorative trimmed hedges, and
 * connected South Esplanade roads — zero road blockage, zero clipping.
 */
export function DiceArenaV2() {
  const feltMap = useMemo(() => createDiceFeltTexture(), []);
  useEffect(() => () => feltMap.dispose(), [feltMap]);

  const innerW = DICE_TRAY_INNER_HALF_X * 2;
  const innerD = DICE_TRAY_INNER_HALF_Z * 2;
  const wallT = DICE_TRAY_WALL_THICKNESS;
  const outerW = DICE_TRAY_OUTER_HALF_X * 2;
  const outerD = DICE_TRAY_OUTER_HALF_Z * 2;
  const baseStartY = CITY_SIDEWALK_Y + 0.01;
  const baseH = DICE_TRAY_FLOOR_Y - baseStartY;
  const railCenterY = DICE_TRAY_FLOOR_Y + DICE_TRAY_RAIL_HEIGHT / 2;

  const railHalfX = DICE_TRAY_INNER_HALF_X + wallT / 2;
  const railHalfZ = DICE_TRAY_INNER_HALF_Z + wallT / 2;

  return (
    <group name="DiceArenaV2" position={[DICE_ARENA_CENTER_X, 0, DICE_ARENA_CENTER_Z]}>
      {/* Stepped honed travertine pedestal sitting cleanly on the South Civic Island */}
      <mesh position={[0, baseStartY + baseH / 2, 0]} receiveShadow castShadow>
        <boxGeometry args={[outerW, baseH, outerD]} />
        <meshStandardMaterial color="#E6DEC9" roughness={0.74} metalness={0.04} />
      </mesh>

      {/* Recessed brushed-brass accent collar */}
      <mesh position={[0, DICE_TRAY_FLOOR_Y - 0.015, 0]} receiveShadow>
        <boxGeometry args={[innerW + wallT * 2 + 0.06, 0.03, innerD + wallT * 2 + 0.06]} />
        <meshStandardMaterial color="#CFA95A" roughness={0.28} metalness={0.78} />
      </mesh>

      {/* Dedicated recessed slate-emerald felt rolling surface (exact Y = DICE_TRAY_FLOOR_Y) */}
      <mesh position={[0, DICE_TRAY_FLOOR_Y + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[innerW, innerD]} />
        <meshStandardMaterial map={feltMap} roughness={0.86} metalness={0.05} />
      </mesh>

      {/* Four physical dark-walnut bumper rails containing all dice bounces */}
      <mesh position={[0, railCenterY, -railHalfZ]} castShadow receiveShadow>
        <boxGeometry args={[innerW + wallT * 2, DICE_TRAY_RAIL_HEIGHT, wallT]} />
        <meshStandardMaterial color="#372D25" roughness={0.44} metalness={0.16} />
      </mesh>
      <mesh position={[0, railCenterY, railHalfZ]} castShadow receiveShadow>
        <boxGeometry args={[innerW + wallT * 2, DICE_TRAY_RAIL_HEIGHT, wallT]} />
        <meshStandardMaterial color="#372D25" roughness={0.44} metalness={0.16} />
      </mesh>
      <mesh position={[-railHalfX, railCenterY, 0]} castShadow receiveShadow>
        <boxGeometry args={[wallT, DICE_TRAY_RAIL_HEIGHT, innerD]} />
        <meshStandardMaterial color="#372D25" roughness={0.44} metalness={0.16} />
      </mesh>
      <mesh position={[railHalfX, railCenterY, 0]} castShadow receiveShadow>
        <boxGeometry args={[wallT, DICE_TRAY_RAIL_HEIGHT, innerD]} />
        <meshStandardMaterial color="#372D25" roughness={0.44} metalness={0.16} />
      </mesh>

      {/* Crisp brushed-gold top molding strips */}
      <mesh position={[0, DICE_TRAY_FLOOR_Y + DICE_TRAY_RAIL_HEIGHT + 0.011, -railHalfZ]} castShadow>
        <boxGeometry args={[innerW + wallT * 2 + 0.02, 0.022, wallT * 0.56]} />
        <meshStandardMaterial color="#D6B260" roughness={0.25} metalness={0.82} />
      </mesh>
      <mesh position={[0, DICE_TRAY_FLOOR_Y + DICE_TRAY_RAIL_HEIGHT + 0.011, railHalfZ]} castShadow>
        <boxGeometry args={[innerW + wallT * 2 + 0.02, 0.022, wallT * 0.56]} />
        <meshStandardMaterial color="#D6B260" roughness={0.25} metalness={0.82} />
      </mesh>
      <mesh position={[-railHalfX, DICE_TRAY_FLOOR_Y + DICE_TRAY_RAIL_HEIGHT + 0.011, 0]} castShadow>
        <boxGeometry args={[wallT * 0.56, 0.022, innerD]} />
        <meshStandardMaterial color="#D6B260" roughness={0.25} metalness={0.82} />
      </mesh>
      <mesh position={[railHalfX, DICE_TRAY_FLOOR_Y + DICE_TRAY_RAIL_HEIGHT + 0.011, 0]} castShadow>
        <boxGeometry args={[wallT * 0.56, 0.022, innerD]} />
        <meshStandardMaterial color="#D6B260" roughness={0.25} metalness={0.82} />
      </mesh>

      {/* Four warm golden architectural corner finials */}
      {[
        [-railHalfX, -railHalfZ],
        [railHalfX, -railHalfZ],
        [-railHalfX, railHalfZ],
        [railHalfX, railHalfZ],
      ].map(([cx, cz], i) => (
        <group key={i} position={[cx, DICE_TRAY_FLOOR_Y + DICE_TRAY_RAIL_HEIGHT, cz]}>
          <mesh position={[0, 0.032, 0]}>
            <cylinderGeometry args={[0.055, 0.065, 0.064, 12]} />
            <meshStandardMaterial
              color="#FFF2CC"
              emissive="#FFD178"
              emissiveIntensity={0.85}
              roughness={0.25}
            />
          </mesh>
          <mesh position={[0, 0.074, 0]}>
            <cylinderGeometry args={[0.068, 0.068, 0.02, 12]} />
            <meshStandardMaterial color="#D6B260" roughness={0.24} metalness={0.85} />
          </mesh>
        </group>
      ))}

      {/* Crisp manicured boxwood planter strips north & south of the tray inside the island */}
      {[-1.66, 1.66].map((zOff, i) => (
        <group key={i} position={[0, CITY_SIDEWALK_Y + 0.04, zOff]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[2.1, 0.07, 0.22]} />
            <meshStandardMaterial color="#CFC6B4" roughness={0.78} />
          </mesh>
          <mesh position={[0, 0.08, 0]} castShadow>
            <boxGeometry args={[1.94, 0.12, 0.15]} />
            <meshStandardMaterial color="#366B36" roughness={0.88} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
