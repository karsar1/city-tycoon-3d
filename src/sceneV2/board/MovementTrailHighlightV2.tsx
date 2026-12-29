import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PlayerState } from '../../core/types';
import { TokenMotion } from '../types';
import { ALL_TILE_TRANSFORMS, TILE_TOP_Y, getMotionDurationMs, getMotionSample } from '../worldLayout';

interface MovementTrailHighlightV2Props {
  tokenMotion: TokenMotion | null;
  players: PlayerState[];
}

/**
 * Exact-fit rectangular glow outline + soft translucent luminous tile wash used
 * for smoothly tracking every single tile as the player's token moves across the board
 * (including seamless 90-degree corner turns and a crisp arrival pulse on the destination tile).
 *
 * Uses a tiny fixed pool of 4 pre-allocated highlight meshes updated imperatively at 60fps
 * with ZERO React re-renders during token movement.
 */
const POOL_SIZE = 4; // active step tile + up to 3 gracefully fading trail tiles behind it
const BORDER_THICKNESS = 0.11;

interface HighlightSlotRefs {
  group: THREE.Group | null;
  wash: THREE.Mesh | null;
  north: THREE.Mesh | null;
  south: THREE.Mesh | null;
  east: THREE.Mesh | null;
  west: THREE.Mesh | null;
}

function positionRectOutline(
  slot: HighlightSlotRefs,
  tileIndex: number,
  intensity: number,
  yLift: number,
  color: THREE.Color,
  scaleBoost = 1.0
) {
  const grp = slot.group;
  if (!grp) return;

  if (intensity <= 0.01) {
    grp.visible = false;
    return;
  }

  const tile = ALL_TILE_TRANSFORMS[((tileIndex % 40) + 40) % 40];
  const w = (tile.sizeX - 0.06) * scaleBoost;
  const d = (tile.sizeZ - 0.06) * scaleBoost;
  const t = BORDER_THICKNESS;

  grp.visible = true;
  grp.position.set(tile.x, TILE_TOP_Y + yLift, tile.z);

  if (slot.wash) {
    slot.wash.scale.set(w - t * 1.4, d - t * 1.4, 1);
    const mat = slot.wash.material as THREE.MeshBasicMaterial;
    mat.color.copy(color);
    mat.opacity = intensity * 0.24;
  }

  const applyBar = (mesh: THREE.Mesh | null, x: number, z: number, sx: number, sz: number) => {
    if (!mesh) return;
    mesh.position.set(x, 0.004, z);
    mesh.scale.set(sx, 1, sz);
    const mat = mesh.material as THREE.MeshBasicMaterial;
    mat.color.copy(color);
    mat.opacity = Math.min(0.95, intensity * 0.92);
  };

  applyBar(slot.north, 0, -d / 2 + t / 2, w, t);
  applyBar(slot.south, 0, d / 2 - t / 2, w, t);
  applyBar(slot.east, w / 2 - t / 2, 0, t, d - t * 2);
  applyBar(slot.west, -w / 2 + t / 2, 0, t, d - t * 2);
}

export function MovementTrailHighlightV2({ tokenMotion, players }: MovementTrailHighlightV2Props) {
  const slotsRef = useRef<HighlightSlotRefs[]>(
    Array.from({ length: POOL_SIZE }, () => ({
      group: null,
      wash: null,
      north: null,
      south: null,
      east: null,
      west: null,
    }))
  );
  const pulseSlotRef = useRef<HighlightSlotRefs>({
    group: null,
    wash: null,
    north: null,
    south: null,
    east: null,
    west: null,
  });

  // Persist the most recent motion briefly after completion so the final tile glow & arrival pulse
  // smoothly finish fading out without snapping off abruptly when tokenMotion resets to null.
  const activeMotionRef = useRef<{ motion: TokenMotion; color: THREE.Color } | null>(null);
  const goldColor = useMemo(() => new THREE.Color('#F8C846'), []);
  const blendedColor = useMemo(() => new THREE.Color(), []);

  useFrame(() => {
    const now = performance.now();

    if (tokenMotion) {
      const mover = players.find((p) => p.id === tokenMotion.playerId);
      const col = new THREE.Color(mover?.color ?? '#F59E0B');
      // Blend player's signature color with warm luxury gold so it harmonizes on ivory porcelain tiles
      col.lerp(goldColor, 0.36);
      activeMotionRef.current = { motion: tokenMotion, color: col };
    }

    const record = activeMotionRef.current;
    if (!record) {
      for (const s of slotsRef.current) {
        if (s.group) s.group.visible = false;
      }
      if (pulseSlotRef.current.group) pulseSlotRef.current.group.visible = false;
      return;
    }

    const { motion, color } = record;
    const totalMs = getMotionDurationMs(motion);
    const elapsed = now - motion.startTime;
    const postEndMs = elapsed - totalMs;

    // Clear once post-landing linger & pulse finish (~620ms)
    if (postEndMs > 620) {
      activeMotionRef.current = null;
      for (const s of slotsRef.current) {
        if (s.group) s.group.visible = false;
      }
      if (pulseSlotRef.current.group) pulseSlotRef.current.group.visible = false;
      return;
    }

    const progressSteps = Math.max(0, elapsed / motion.stepMs);
    const currentStepIdx = Math.min(motion.steps, Math.floor(progressSteps));
    const sample = getMotionSample(motion, now);

    // Lead tile ahead ramps up gently as the token arcs past the midpoint of its hop
    const leadStepIdx = Math.min(motion.steps, currentStepIdx + 1);
    const leadIntensity =
      !sample.done && leadStepIdx !== currentStepIdx && elapsed >= 0
        ? THREE.MathUtils.smoothstep(sample.frac, 0.42, 0.96)
        : 0;

    // Slot 0: approaching/landing tile (when hopping) or lingering destination tile (post-landing)
    if (sample.done) {
      const fadeOut = 1 - THREE.MathUtils.smoothstep(postEndMs, 140, 620);
      blendedColor.copy(color).lerp(goldColor, 0.28);
      positionRectOutline(slotsRef.current[0], motion.to, fadeOut, 0.018, blendedColor, 1.0);
    } else if (leadIntensity > 0.02) {
      const leadSpace = (((motion.from + motion.dir * leadStepIdx) % 40) + 40) % 40;
      const isCorner = leadSpace % 10 === 0;
      blendedColor.copy(color).lerp(goldColor, isCorner ? 0.45 : 0.15);
      positionRectOutline(slotsRef.current[0], leadSpace, leadIntensity, 0.018, blendedColor, 1.0);
    } else if (slotsRef.current[0].group) {
      slotsRef.current[0].group.visible = false;
    }

    // Slots 1..3: current tile + smooth lingering fading trail behind the token
    const trailLifetimeMs = Math.max(320, motion.stepMs * 2.1);
    for (let k = 0; k < POOL_SIZE - 1; k++) {
      const slot = slotsRef.current[k + 1];
      const stepIdx = currentStepIdx - k;
      if (stepIdx < 0 || elapsed < 0) {
        if (slot.group) slot.group.visible = false;
        continue;
      }
      const spaceIdx = (((motion.from + motion.dir * stepIdx) % 40) + 40) % 40;
      // Avoid duplicating slot 0 once sample.done is rendering motion.to
      if (sample.done && stepIdx === motion.steps) {
        if (slot.group) slot.group.visible = false;
        continue;
      }
      const ageMs = elapsed - stepIdx * motion.stepMs;
      // Brief bright hold (first 35% of step), then smooth cubic decay
      const holdMs = motion.stepMs * 0.45;
      const fade =
        ageMs <= holdMs
          ? 1.0
          : Math.max(0, 1 - (ageMs - holdMs) / trailLifetimeMs);
      const smoothFade = fade * fade;
      const isCorner = spaceIdx % 10 === 0;
      blendedColor.copy(color).lerp(goldColor, isCorner ? 0.4 : 0.1);
      positionRectOutline(slot, spaceIdx, smoothFade * (k === 0 ? 1.0 : 0.72), 0.015 - k * 0.002, blendedColor, 1.0);
    }

    // Crisp rectangular arrival pulse ring expanding once right when the token lands on `motion.to`
    if (postEndMs >= -25 && postEndMs <= 460) {
      const u = THREE.MathUtils.clamp((postEndMs + 25) / 485, 0, 1);
      const eased = 1 - Math.pow(1 - u, 3);
      const pulseAlpha = (1 - u) * 0.82;
      positionRectOutline(
        pulseSlotRef.current,
        motion.to,
        pulseAlpha,
        0.022,
        goldColor,
        1.0 + eased * 0.12
      );
      if (pulseSlotRef.current.wash) pulseSlotRef.current.wash.visible = false;
    } else if (pulseSlotRef.current.group) {
      pulseSlotRef.current.group.visible = false;
    }
  });

  const renderRectSlot = (slotRef: HighlightSlotRefs, key: string) => (
    <group
      key={key}
      ref={(el) => {
        slotRef.group = el;
      }}
      visible={false}
    >
      <mesh
        ref={(el) => {
          slotRef.wash = el;
        }}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial color="#F8C846" transparent opacity={0} depthWrite={false} />
      </mesh>
      {(['north', 'south', 'east', 'west'] as const).map((side) => (
        <mesh
          key={side}
          ref={(el) => {
            slotRef[side] = el;
          }}
        >
          <boxGeometry args={[1, 0.022, 1]} />
          <meshBasicMaterial color="#F8C846" transparent opacity={0} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );

  return (
    <group name="MovementTrailHighlightV2">
      {slotsRef.current.map((slot, idx) => renderRectSlot(slot, `trail-${idx}`))}
      {renderRectSlot(pulseSlotRef.current, 'arrival-pulse')}
    </group>
  );
}
