import { MutableRefObject, Suspense, useEffect, useMemo, useRef } from 'react';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { PlayerState, TOKEN_DEFINITIONS, TokenId } from '../../core/types';
import { TokenMotion } from '../types';
import {
  TILE_TRAVEL_POINTS,
  angleDelta,
  getMotionSample,
  getTokenSlotPosition,
  isMotionActive,
} from '../worldLayout';

const MODEL_BASE = `${import.meta.env.BASE_URL}models/`;

interface TokensV2Props {
  players: PlayerState[];
  displayPositions: Record<string, number>;
  currentPlayerId: string;
  hoppingPlayerId: string | null;
  tokenMotion: TokenMotion | null;
  activeTokenPosRef?: MutableRefObject<THREE.Vector3 | null>;
  onSelectSpace: (index: number) => void;
}

/**
 * Re-shades any collector token GLB into a cohesive SceneV2 luxury brushed-enamel & satin-brass
 * board-game piece so every token shines naturally under golden-hour IBL.
 */
function styleLuxuryTokenMesh(source: THREE.Object3D, playerColor: string): THREE.Object3D {
  const clone = source.clone(true);
  const tint = new THREE.Color(playerColor);
  const warmBrass = new THREE.Color('#E3BE66');

  clone.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    child.castShadow = true;
    child.receiveShadow = true;

    const mats = Array.isArray(child.material) ? child.material : [child.material];
    const nextMats = mats.map((m) => {
      const mat = (m as THREE.MeshStandardMaterial).clone();
      const name = (mat.name || child.name || '').toLowerCase();
      if (name.includes('accent') || name.includes('body') || name.includes('paint') || name.includes('primary')) {
        mat.color.copy(tint);
        mat.roughness = 0.28;
        mat.metalness = 0.42;
      } else if (name.includes('gold') || name.includes('brass') || name.includes('trim')) {
        mat.color.copy(warmBrass);
        mat.roughness = 0.24;
        mat.metalness = 0.82;
      } else {
        mat.color.lerp(tint, 0.26);
        mat.roughness = Math.min(0.45, Math.max(0.2, mat.roughness ?? 0.35));
        mat.metalness = Math.max(0.32, mat.metalness ?? 0.38);
      }
      mat.envMapIntensity = 1.15;
      return mat;
    });
    child.material = Array.isArray(child.material) ? nextMats : nextMats[0];
  });

  // Normalize scale and ground at local y = 0 cleanly above collector plinth
  const box = new THREE.Box3().setFromObject(clone);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const fit = 0.86 / maxDim;
  clone.scale.setScalar(fit);
  clone.position.set(-center.x * fit, -box.min.y * fit + 0.08, -center.z * fit);

  return clone;
}

function TokenFigurineModel({ tokenId, color }: { tokenId: TokenId; color: string }) {
  const def = TOKEN_DEFINITIONS.find((t) => t.id === tokenId) ?? TOKEN_DEFINITIONS[0];
  const { scene } = useGLTF(`${MODEL_BASE}${def.modelFile}`);
  const styled = useMemo(() => styleLuxuryTokenMesh(scene, color), [scene, color]);
  return <primitive object={styled} />;
}

function TokenFallbackPawn({ color }: { color: string }) {
  return (
    <group position={[0, 0.08, 0]}>
      <mesh position={[0, 0.24, 0]} castShadow>
        <cylinderGeometry args={[0.12, 0.22, 0.48, 16]} />
        <meshStandardMaterial color={color} roughness={0.28} metalness={0.45} />
      </mesh>
      <mesh position={[0, 0.56, 0]} castShadow>
        <sphereGeometry args={[0.16, 16, 16]} />
        <meshStandardMaterial color="#E6C265" roughness={0.22} metalness={0.82} />
      </mesh>
    </group>
  );
}

interface PlayerTokenActorProps {
  player: PlayerState;
  spaceIndex: number;
  slotInTile: number;
  totalOnTile: number;
  isCurrent: boolean;
  isHopping: boolean;
  tokenMotion: TokenMotion | null;
  activeTokenPosRef?: MutableRefObject<THREE.Vector3 | null>;
  onSelectSpace: (index: number) => void;
}

function PlayerTokenActor({
  player,
  spaceIndex,
  slotInTile,
  totalOnTile,
  isCurrent,
  isHopping,
  tokenMotion,
  activeTokenPosRef,
  onSelectSpace,
}: PlayerTokenActorProps) {
  const grpRef = useRef<THREE.Group>(null);
  const auraRef = useRef<THREE.Mesh>(null);
  const yawRef = useRef(0);
  const curPosRef = useRef(new THREE.Vector3(...getTokenSlotPosition(spaceIndex, slotInTile, totalOnTile, player.inDetention)));

  const restPos = useMemo(
    () => getTokenSlotPosition(spaceIndex, slotInTile, totalOnTile, player.inDetention),
    [spaceIndex, slotInTile, totalOnTile, player.inDetention]
  );

  // Precompute zero-alloc scratch vector for scale damping
  const unitScale = useMemo(() => new THREE.Vector3(1, 1, 1), []);

  useFrame(({ clock }, rawDt) => {
    const grp = grpRef.current;
    if (!grp) return;
    const dt = Math.min(rawDt, 0.05);
    const now = performance.now();
    const t = clock.getElapsedTime();

    const myMotion = tokenMotion && tokenMotion.playerId === player.id ? tokenMotion : null;

    if (myMotion && isMotionActive(myMotion, now)) {
      const sample = getMotionSample(myMotion, now);
      const a = TILE_TRAVEL_POINTS[sample.spaceIndex];
      const isFinalHop = sample.nextIndex === myMotion.to &&
        (sample.spaceIndex !== myMotion.to || myMotion.steps === 1);
      // Land directly on the player's resting slot when arriving on the final tile (zero post-hop drift)
      const b = isFinalHop && spaceIndex === myMotion.to ? restPos : TILE_TRAVEL_POINTS[sample.nextIndex];
      const u = sample.frac;

      // Smooth ease-in-out horizontal stride so each tile step feels deliberate & easy to follow
      const horizEase = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;

      // Crisp parabolic hop height (slightly higher grace arc when turning a corner)
      const passingCorner = sample.spaceIndex % 10 === 0 || sample.nextIndex % 10 === 0;
      const arcPeak = passingCorner ? 0.74 : 0.58;
      const hopY = Math.sin(u * Math.PI) * arcPeak;

      // Subtle tactile anticipation crouch (0..12%) & cushioned landing squash (86..100%)
      let sx = 1;
      let sy = 1;
      if (u < 0.12) {
        const c = Math.sin((u / 0.12) * Math.PI);
        sx = 1 + c * 0.06;
        sy = 1 - c * 0.08;
      } else if (u > 0.86) {
        const c = Math.sin(((u - 0.86) / 0.14) * Math.PI);
        sx = 1 + c * 0.075;
        sy = 1 - c * 0.095;
      } else {
        const stretch = Math.sin(((u - 0.12) / 0.74) * Math.PI);
        sx = 1 - stretch * 0.055;
        sy = 1 + stretch * 0.1;
      }

      const nx = THREE.MathUtils.lerp(a[0], b[0], horizEase);
      const nz = THREE.MathUtils.lerp(a[2], b[2], horizEase);
      const ny = THREE.MathUtils.lerp(a[1], b[1], horizEase) + hopY;

      curPosRef.current.set(nx, ny, nz);
      grp.position.copy(curPosRef.current);
      grp.scale.set(sx, sy, sx);

      // Smooth heading rotation along board perimeter + gentle corner banking lean
      const dx = b[0] - a[0];
      const dz = b[2] - a[2];
      let turnBank = 0;
      if (Math.hypot(dx, dz) > 0.01) {
        const targetYaw = Math.atan2(dx, dz);
        const dYaw = angleDelta(yawRef.current, targetYaw);
        yawRef.current += dYaw * Math.min(1, dt * 14);
        turnBank = THREE.MathUtils.clamp(-dYaw * 0.24, -0.18, 0.18);
      }
      grp.rotation.y = yawRef.current;
      grp.rotation.z = THREE.MathUtils.lerp(grp.rotation.z, turnBank, Math.min(1, dt * 12));
      grp.rotation.x = Math.sin(u * Math.PI) * 0.08;
    } else {
      const lerpFactor = 1 - Math.exp(-12 * dt);
      curPosRef.current.x = THREE.MathUtils.lerp(curPosRef.current.x, restPos[0], lerpFactor);
      curPosRef.current.z = THREE.MathUtils.lerp(curPosRef.current.z, restPos[2], lerpFactor);
      const idleBob = isCurrent && !isHopping ? Math.sin(t * 3.1) * 0.03 + 0.03 : 0;
      curPosRef.current.y = THREE.MathUtils.lerp(curPosRef.current.y, restPos[1] + idleBob, lerpFactor);
      grp.position.copy(curPosRef.current);
      grp.scale.lerp(unitScale, lerpFactor);
      grp.rotation.y = yawRef.current;
      grp.rotation.x = THREE.MathUtils.lerp(grp.rotation.x, 0, lerpFactor);
      grp.rotation.z = THREE.MathUtils.lerp(grp.rotation.z, 0, lerpFactor);
    }

    if (isCurrent && activeTokenPosRef) {
      if (!activeTokenPosRef.current) activeTokenPosRef.current = new THREE.Vector3();
      activeTokenPosRef.current.copy(grp.position);
    }

    if (auraRef.current) {
      const pulse = 1 + Math.sin(t * 3.4) * 0.1;
      auraRef.current.scale.set(pulse, pulse, 1);
      (auraRef.current.material as THREE.MeshBasicMaterial).opacity = 0.55 + Math.sin(t * 3.4) * 0.22;
    }
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelectSpace(spaceIndex);
  };

  return (
    <group ref={grpRef} position={restPos} onClick={handleClick}>
      {/* Luxury dual-tier brass & player-enamel collector pedestal */}
      <mesh position={[0, 0.03, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.31, 0.35, 0.06, 24]} />
        <meshStandardMaterial color={player.color} roughness={0.3} metalness={0.35} />
      </mesh>
      <mesh position={[0, 0.068, 0]} castShadow>
        <cylinderGeometry args={[0.27, 0.29, 0.024, 24]} />
        <meshStandardMaterial color="#E5BD5B" roughness={0.22} metalness={0.84} />
      </mesh>

      {/* Active player soft golden turn beacon halo */}
      {isCurrent && (
        <mesh ref={auraRef} position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.38, 0.5, 32]} />
          <meshBasicMaterial color="#FBD36B" transparent opacity={0.7} depthWrite={false} />
        </mesh>
      )}

      {/* Re-shaded collector 3D figurine */}
      <Suspense fallback={<TokenFallbackPawn color={player.color} />}>
        <TokenFigurineModel tokenId={player.token} color={player.color} />
      </Suspense>
    </group>
  );
}

export function TokensV2({
  players,
  displayPositions,
  currentPlayerId,
  hoppingPlayerId,
  tokenMotion,
  activeTokenPosRef,
  onSelectSpace,
}: TokensV2Props) {
  // Preload active match tokens once
  useEffect(() => {
    for (const p of players) {
      const def = TOKEN_DEFINITIONS.find((t) => t.id === p.token);
      if (def) useGLTF.preload(`${MODEL_BASE}${def.modelFile}`);
    }
  }, [players]);

  const activePlayers = players.filter((p) => !p.bankrupt);

  // Group players sharing the same tile so they arrange neatly without colliding
  const slotMap = useMemo(() => {
    const groups = new Map<string, string[]>();
    for (const p of activePlayers) {
      const pos = displayPositions[p.id] ?? p.position;
      const key = `${pos}:${p.inDetention ? 1 : 0}`;
      const list = groups.get(key) ?? [];
      list.push(p.id);
      groups.set(key, list);
    }
    const out = new Map<string, { spaceIndex: number; slot: number; total: number }>();
    for (const p of activePlayers) {
      const pos = displayPositions[p.id] ?? p.position;
      const key = `${pos}:${p.inDetention ? 1 : 0}`;
      const list = groups.get(key) ?? [p.id];
      out.set(p.id, { spaceIndex: pos, slot: list.indexOf(p.id), total: list.length });
    }
    return out;
  }, [activePlayers, displayPositions]);

  return (
    <group name="TokensV2">
      {activePlayers.map((p) => {
        const info = slotMap.get(p.id) ?? { spaceIndex: p.position, slot: 0, total: 1 };
        return (
          <PlayerTokenActor
            key={p.id}
            player={p}
            spaceIndex={info.spaceIndex}
            slotInTile={info.slot}
            totalOnTile={info.total}
            isCurrent={p.id === currentPlayerId}
            isHopping={p.id === hoppingPlayerId}
            tokenMotion={tokenMotion}
            activeTokenPosRef={activeTokenPosRef}
            onSelectSpace={onSelectSpace}
          />
        );
      })}
    </group>
  );
}
