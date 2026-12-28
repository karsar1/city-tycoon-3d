import { MutableRefObject, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PlayerState, TOKEN_DEFINITIONS, TokenId } from '../core/types';
import { getTileTransform, getTokenSlotPosition } from './boardLayout';
import {
  TILE_TRAVEL_POINTS,
  TokenMotion,
  angleDelta,
  getMotionSample,
  isMotionActive,
} from './tokenMotion';

const MODEL_BASE = `${import.meta.env.BASE_URL}models/`;

const TOKEN_BY_ID: Record<TokenId, (typeof TOKEN_DEFINITIONS)[number]> = Object.fromEntries(
  TOKEN_DEFINITIONS.map((t) => [t.id, t])
) as Record<TokenId, (typeof TOKEN_DEFINITIONS)[number]>;

/** Visual hop height (world units) for the smooth arc while travelling between tiles. */
const HOP_HEIGHT = 0.36;
/** Keeps the token resting on top of the lifted active tile while travelling. */
const TILE_LIFT_CLEARANCE = 0.062;

interface TokenActorProps {
  player: PlayerState;
  displayPosition: number;
  slotInTile: number;
  totalInTile: number;
  isActive: boolean;
  isHopping: boolean;
  motion: TokenMotion | null;
  activeTokenPosRef?: MutableRefObject<THREE.Vector3 | null>;
  onSelectToken?: (spaceIndex: number) => void;
}

export function applyTokenColorToScene(root: THREE.Object3D, colorHex: string): THREE.Object3D {
  const c = root.clone(true);
  c.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (mesh.material instanceof THREE.MeshStandardMaterial) {
        if (mesh.material.name.includes('TokenPrimary')) {
          const mat = mesh.material.clone();
          mat.color.set(colorHex);
          mesh.material = mat;
        }
      }
    }
  });
  return c;
}

function TokenActor({
  player,
  displayPosition,
  slotInTile,
  totalInTile,
  isActive,
  isHopping,
  motion,
  activeTokenPosRef,
  onSelectToken,
}: TokenActorProps) {
  const def = TOKEN_BY_ID[player.token] ?? TOKEN_DEFINITIONS[0];
  const { scene } = useGLTF(`${MODEL_BASE}${def.modelFile}`);

  const cloned = useMemo(() => applyTokenColorToScene(scene, player.color), [scene, player.color]);

  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const initializedRef = useRef(false);
  const hopPhaseRef = useRef(0);

  const targetArr = getTokenSlotPosition(displayPosition, slotInTile, totalInTile, player.inDetention);
  const tile = getTileTransform(displayPosition);
  const targetVec = useMemo(
    () => new THREE.Vector3(targetArr[0], targetArr[1], targetArr[2]),
    [targetArr[0], targetArr[1], targetArr[2]]
  );

  useFrame(({ clock }, rawDelta) => {
    if (!groupRef.current) return;
    const dt = Math.min(rawDelta, 0.05);
    const group = groupRef.current;

    if (!initializedRef.current) {
      group.position.copy(targetVec);
      initializedRef.current = true;
    }

    const pos = group.position;

    // ---------- Smooth continuous path travel (dice rolls & card moves) ----------
    const now = performance.now();
    if (motion && motion.playerId === player.id && isMotionActive(motion, now)) {
      const sample = getMotionSample(motion, now);
      const a = TILE_TRAVEL_POINTS[sample.spaceIndex];
      const b = TILE_TRAVEL_POINTS[sample.nextIndex];
      const t = sample.frac;
      // Ease-in-out along the tile edge, sine arc upward: one fluid hop per space.
      const ease = t * t * (3 - 2 * t);
      pos.x = a[0] + (b[0] - a[0]) * ease;
      pos.z = a[2] + (b[2] - a[2]) * ease;
      pos.y = a[1] + TILE_LIFT_CLEARANCE + Math.sin(Math.PI * t) * HOP_HEIGHT;

      const dxm = b[0] - a[0];
      const dzm = b[2] - a[2];
      if (dxm * dxm + dzm * dzm > 0.0001) {
        const targetRotY = Math.atan2(dxm, dzm);
        group.rotation.y += angleDelta(group.rotation.y, targetRotY) * (1 - Math.exp(-16 * dt));
      }
      group.rotation.z *= Math.max(0, 1 - 10 * dt);
      group.rotation.x = Math.sin(Math.PI * t) * 0.08;

      if (isActive && activeTokenPosRef) {
        if (!activeTokenPosRef.current) activeTokenPosRef.current = new THREE.Vector3();
        activeTokenPosRef.current.copy(pos);
      }
      if (ringRef.current) {
        const pulse = 1 + Math.sin(clock.getElapsedTime() * 4.2) * 0.08;
        ringRef.current.scale.set(pulse, pulse, 1);
      }
      return;
    }

    // ---------- Idle / settling glide to the final slot ----------
    const dx = targetVec.x - pos.x;
    const dz = targetVec.z - pos.z;
    const dist = Math.hypot(dx, dz);

    const smooth = 1 - Math.exp(-11.5 * dt);
    pos.x = THREE.MathUtils.lerp(pos.x, targetVec.x, smooth);
    pos.z = THREE.MathUtils.lerp(pos.z, targetVec.z, smooth);

    if (isHopping || dist > 0.1) {
      // Small landing bounce; the main arc is handled by the motion path above.
      hopPhaseRef.current += dt * 13;
      const bounce = Math.abs(Math.sin(hopPhaseRef.current)) * Math.min(0.26, 0.1 + dist * 0.18);
      pos.y = THREE.MathUtils.lerp(pos.y, targetVec.y + TILE_LIFT_CLEARANCE + bounce, 1 - Math.exp(-14 * dt));
    } else {
      hopPhaseRef.current = 0;
      const bob = isActive ? Math.sin(clock.getElapsedTime() * 3.4) * 0.035 : 0;
      pos.y = THREE.MathUtils.lerp(pos.y, targetVec.y + bob, smooth);
    }

    if (dist > 0.04) {
      const targetRotY = Math.atan2(dx, dz);
      group.rotation.y += angleDelta(group.rotation.y, targetRotY) * (1 - Math.exp(-11 * dt));
    } else {
      group.rotation.y += angleDelta(group.rotation.y, tile.rotY) * (1 - Math.exp(-9 * dt));
    }
    group.rotation.x *= Math.max(0, 1 - 10 * dt);
    group.rotation.z *= Math.max(0, 1 - 10 * dt);

    if (isActive && activeTokenPosRef) {
      if (!activeTokenPosRef.current) {
        activeTokenPosRef.current = new THREE.Vector3();
      }
      activeTokenPosRef.current.copy(pos);
    }

    if (ringRef.current) {
      const pulse = 1 + Math.sin(clock.getElapsedTime() * 4.2) * 0.08;
      ringRef.current.scale.set(pulse, pulse, 1);
    }
  });

  return (
    <group
      ref={groupRef}
      onClick={(e) => {
        e.stopPropagation();
        onSelectToken?.(displayPosition);
      }}
    >
      <primitive object={cloned} scale={0.95} />
      {isActive && (
        <mesh ref={ringRef} position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.38, 0.49, 32]} />
          <meshBasicMaterial color={player.color} transparent opacity={0.82} />
        </mesh>
      )}
    </group>
  );
}

interface Tokens3DProps {
  players: PlayerState[];
  displayPositions: Record<string, number>;
  currentPlayerId: string;
  hoppingPlayerId: string | null;
  tokenMotion?: TokenMotion | null;
  activeTokenPosRef?: MutableRefObject<THREE.Vector3 | null>;
  onSelectSpace?: (spaceIndex: number) => void;
}

export function Tokens3D({
  players,
  displayPositions,
  currentPlayerId,
  hoppingPlayerId,
  tokenMotion = null,
  activeTokenPosRef,
  onSelectSpace,
}: Tokens3DProps) {
  const activePlayers = players.filter((p) => !p.bankrupt);

  // Group players by displayed tile (separating Detention vs Visiting on space 10)
  const slotMap = useMemo(() => {
    const groups: Record<string, string[]> = {};
    for (const p of activePlayers) {
      const pos = displayPositions[p.id] ?? p.position;
      const key = pos === 10 ? `${pos}_${p.inDetention ? 'in' : 'visit'}` : `${pos}`;
      if (!groups[key]) groups[key] = [];
      groups[key].push(p.id);
    }
    const out: Record<string, { slot: number; total: number; pos: number }> = {};
    for (const [key, ids] of Object.entries(groups)) {
      const pos = Number(key.split('_')[0]);
      ids.forEach((id, idx) => {
        out[id] = { slot: idx, total: ids.length, pos };
      });
    }
    return out;
  }, [activePlayers, displayPositions]);

  return (
    <group name="PlayerTokens">
      {activePlayers.map((player) => {
        const info = slotMap[player.id] ?? { slot: 0, total: 1, pos: player.position };
        return (
          <TokenActor
            key={player.id}
            player={player}
            displayPosition={info.pos}
            slotInTile={info.slot}
            totalInTile={info.total}
            isActive={player.id === currentPlayerId}
            isHopping={player.id === hoppingPlayerId}
            motion={tokenMotion}
            activeTokenPosRef={activeTokenPosRef}
            onSelectToken={onSelectSpace}
          />
        );
      })}
    </group>
  );
}
