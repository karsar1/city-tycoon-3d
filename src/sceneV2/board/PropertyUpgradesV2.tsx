import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PlayerState, PropertyState } from '../../core/types';
import { getTileBuildingTransform } from '../worldLayout';

interface PropertyUpgradesV2Props {
  properties: Record<number, PropertyState>;
  players: PlayerState[];
}

/**
 * Miniature sculpted luxury architectural house (Levels 1..4) mounted crisply on a tile's
 * district strip with warm cream limestone walls, emerald/terracotta pitched roof, and glowing windows.
 */
function MiniatureHouse({
  position,
  rotY,
  ownerColor,
}: {
  position: [number, number, number];
  rotY: number;
  ownerColor: string;
}) {
  const grpRef = useRef<THREE.Group>(null);
  const bornAt = useRef(performance.now());

  useFrame(() => {
    if (!grpRef.current) return;
    const elapsed = (performance.now() - bornAt.current) / 360;
    const t = Math.min(1, elapsed);
    // Crisp architectural overshoot bounce on construction
    const s = t < 1 ? 1 - Math.pow(1 - t, 3) * Math.cos(t * Math.PI * 1.4) : 1;
    grpRef.current.scale.set(s, s, s);
  });

  return (
    <group ref={grpRef} position={position} rotation={[0, rotY, 0]}>
      {/* Owner-tinted marble plinth base */}
      <mesh position={[0, 0.025, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.34, 0.05, 0.3]} />
        <meshStandardMaterial color={ownerColor} roughness={0.38} metalness={0.25} />
      </mesh>
      {/* Cream plaster architectural body */}
      <mesh position={[0, 0.145, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.29, 0.2, 0.25]} />
        <meshStandardMaterial color="#F4ECD8" roughness={0.62} metalness={0.04} />
      </mesh>
      {/* Warm lit front/back windows */}
      <mesh position={[0, 0.14, 0.128]}>
        <planeGeometry args={[0.17, 0.085]} />
        <meshStandardMaterial color="#FDE68A" emissive="#F59E0B" emissiveIntensity={0.75} roughness={0.2} />
      </mesh>
      <mesh position={[0, 0.14, -0.128]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.17, 0.085]} />
        <meshStandardMaterial color="#FDE68A" emissive="#F59E0B" emissiveIntensity={0.75} roughness={0.2} />
      </mesh>
      {/* Pitched emerald-slate manor roof */}
      <mesh position={[0, 0.31, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[0.23, 0.16, 4]} />
        <meshStandardMaterial color="#1F7A52" roughness={0.48} metalness={0.12} />
      </mesh>
      {/* Tiny terracotta chimney */}
      <mesh position={[0.07, 0.33, -0.04]} castShadow>
        <boxGeometry args={[0.045, 0.09, 0.045]} />
        <meshStandardMaterial color="#8B4D36" roughness={0.78} />
      </mesh>
    </group>
  );
}

/**
 * Miniature Art-Deco luxury hotel tower (Level 5) with golden crown finial,
 * stepped cream-and-burgundy architecture, and warm glowing interior bands.
 */
function MiniatureHotel({
  position,
  rotY,
  ownerColor,
}: {
  position: [number, number, number];
  rotY: number;
  ownerColor: string;
}) {
  const grpRef = useRef<THREE.Group>(null);
  const bornAt = useRef(performance.now());

  useFrame(() => {
    if (!grpRef.current) return;
    const elapsed = (performance.now() - bornAt.current) / 440;
    const t = Math.min(1, elapsed);
    const s = t < 1 ? 1 - Math.pow(1 - t, 3) * Math.cos(t * Math.PI * 1.4) : 1;
    grpRef.current.scale.set(s, s, s);
  });

  return (
    <group ref={grpRef} position={position} rotation={[0, rotY, 0]}>
      {/* Grand owner-colored marble pedestal */}
      <mesh position={[0, 0.035, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.72, 0.07, 0.36]} />
        <meshStandardMaterial color={ownerColor} roughness={0.32} metalness={0.35} />
      </mesh>
      {/* Lower hotel wing */}
      <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.62, 0.34, 0.3]} />
        <meshStandardMaterial color="#A82828" roughness={0.44} metalness={0.14} />
      </mesh>
      {/* Upper stepped cream-stone penthouse tower */}
      <mesh position={[0, 0.52, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.42, 0.26, 0.26]} />
        <meshStandardMaterial color="#F2E7D0" roughness={0.5} metalness={0.08} />
      </mesh>
      {/* Warm golden illuminated window strip */}
      <mesh position={[0, 0.25, 0.153]}>
        <planeGeometry args={[0.48, 0.18]} />
        <meshStandardMaterial color="#FDE68A" emissive="#F59E0B" emissiveIntensity={0.85} roughness={0.2} />
      </mesh>
      <mesh position={[0, 0.25, -0.153]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.48, 0.18]} />
        <meshStandardMaterial color="#FDE68A" emissive="#F59E0B" emissiveIntensity={0.85} roughness={0.2} />
      </mesh>
      {/* Golden Art-Deco crown cap & spire */}
      <mesh position={[0, 0.69, 0]} castShadow>
        <boxGeometry args={[0.28, 0.08, 0.18]} />
        <meshStandardMaterial color="#E5BD5B" roughness={0.24} metalness={0.78} />
      </mesh>
      <mesh position={[0, 0.81, 0]} castShadow>
        <coneGeometry args={[0.06, 0.2, 6]} />
        <meshStandardMaterial color="#F4CF6A" roughness={0.2} metalness={0.85} />
      </mesh>
    </group>
  );
}

export function PropertyUpgradesV2({ properties, players }: PropertyUpgradesV2Props) {
  const playerColors = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of players) map.set(p.id, p.color);
    return map;
  }, [players]);

  const items = useMemo(() => {
    const list: Array<{
      key: string;
      isHotel: boolean;
      position: [number, number, number];
      rotY: number;
      ownerColor: string;
    }> = [];

    for (const prop of Object.values(properties)) {
      if (!prop || prop.level <= 0 || !prop.ownerId) continue;
      const ownerColor = playerColors.get(prop.ownerId) ?? '#C9A256';
      if (prop.level >= 5) {
        const tf = getTileBuildingTransform(prop.spaceIndex, 0, 5);
        list.push({
          key: `hotel-${prop.spaceIndex}`,
          isHotel: true,
          position: tf.position,
          rotY: tf.rotY,
          ownerColor,
        });
      } else {
        for (let s = 0; s < prop.level; s++) {
          const tf = getTileBuildingTransform(prop.spaceIndex, s, prop.level);
          list.push({
            key: `house-${prop.spaceIndex}-${s}`,
            isHotel: false,
            position: tf.position,
            rotY: tf.rotY,
            ownerColor,
          });
        }
      }
    }
    return list;
  }, [properties, playerColors]);

  return (
    <group name="PropertyUpgradesV2">
      {items.map((item) =>
        item.isHotel ? (
          <MiniatureHotel
            key={item.key}
            position={item.position}
            rotY={item.rotY}
            ownerColor={item.ownerColor}
          />
        ) : (
          <MiniatureHouse
            key={item.key}
            position={item.position}
            rotY={item.rotY}
            ownerColor={item.ownerColor}
          />
        )
      )}
    </group>
  );
}
