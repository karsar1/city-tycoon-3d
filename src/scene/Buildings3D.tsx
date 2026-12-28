import { useMemo, useRef } from 'react';
import { RoundedBox, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BOARD_SPACES } from '../core/boardData';
import { PlayerState, PropertyState } from '../core/types';
import { CITY_TOP_Y } from './boardLayout';
import { CITY_LOT_MAP, CityLotMapping } from './cityWorldMap';
import { enhanceObjectMaterials } from './enhanceMaterial';

const MODEL_BASE = `${import.meta.env.BASE_URL}models/`;

interface DistrictZoneDef {
  id: string;
  color: string;
  center: [number, number];
  size: [number, number];
  elev: number;
}

const DISTRICT_ZONES: DistrictZoneDef[] = [
  { id: 'harbor', color: '#A16236', center: [-4.5, 6.95], size: [3.2, 1.85], elev: CITY_TOP_Y + 0.236 },
  { id: 'market', color: '#38BDF8', center: [-5.48, 0.85], size: [3.75, 1.8], elev: CITY_TOP_Y + 0.236 },
  { id: 'arts', color: '#EC4899', center: [-5.65, -4.05], size: [3.65, 1.8], elev: CITY_TOP_Y + 0.236 },
  { id: 'parkside', color: '#F59E0B', center: [-4.5, -6.95], size: [6.0, 1.85], elev: CITY_TOP_Y + 0.236 },
  { id: 'midtown', color: '#EF4444', center: [4.55, -6.95], size: [6.0, 1.85], elev: CITY_TOP_Y + 0.236 },
  { id: 'uptown', color: '#EAB308', center: [5.5, -4.05], size: [4.9, 1.8], elev: CITY_TOP_Y + 0.236 },
  { id: 'civic', color: '#22C55E', center: [4.4, 0.85], size: [6.1, 1.8], elev: CITY_TOP_Y + 0.236 },
  { id: 'skyline', color: '#2563EB', center: [3.65, 6.95], size: [4.1, 1.85], elev: CITY_TOP_Y + 0.236 },
];

const LEVEL_SCALE_MULT = [0.92, 1.0, 1.08, 1.16, 1.26, 1.36] as const;

function modelForLevel(mapping: CityLotMapping, level: number): string {
  if (level <= 1) return mapping.l1;
  if (level === 2) return mapping.l2;
  if (level === 3) return mapping.l3;
  if (level === 4) return mapping.l4;
  return mapping.l5;
}

function DistrictOutlineZone({ zone, isLit }: { zone: DistrictZoneDef; isLit: boolean }) {
  const borderMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const [w, d] = zone.size;
  const [cx, cz] = zone.center;
  const thick = isLit ? 0.1 : 0.055;
  const height = isLit ? 0.045 : 0.025;

  useFrame(({ clock }) => {
    if (!borderMatRef.current) return;
    borderMatRef.current.emissiveIntensity = isLit
      ? 0.55 + Math.sin(clock.getElapsedTime() * 3.8) * 0.2
      : 0.08;
  });

  return (
    <group position={[cx, zone.elev, cz]}>
      {/* Едва заметная архитектурная подложка вместо яркого цветного прямоугольника */}
      <RoundedBox args={[w, 0.022, d]} radius={0.01} position={[0, -0.008, 0]} receiveShadow>
        <meshStandardMaterial
          color={isLit ? zone.color : '#8C96A4'}
          transparent
          opacity={isLit ? 0.16 : 0.06}
          roughness={0.82}
        />
      </RoundedBox>
      <mesh position={[0, height / 2, -d / 2]}>
        <boxGeometry args={[w + thick, height, thick]} />
        <meshStandardMaterial
          ref={borderMatRef}
          color={zone.color}
          emissive={zone.color}
          emissiveIntensity={isLit ? 0.55 : 0.08}
          transparent
          opacity={isLit ? 0.92 : 0.55}
          roughness={0.45}
        />
      </mesh>
      <mesh position={[0, height / 2, d / 2]}>
        <boxGeometry args={[w + thick, height, thick]} />
        <meshStandardMaterial color={zone.color} emissive={zone.color} emissiveIntensity={isLit ? 0.5 : 0.08} transparent opacity={isLit ? 0.92 : 0.55} roughness={0.45} />
      </mesh>
      <mesh position={[-w / 2, height / 2, 0]}>
        <boxGeometry args={[thick, height, d + thick]} />
        <meshStandardMaterial color={zone.color} emissive={zone.color} emissiveIntensity={isLit ? 0.5 : 0.08} transparent opacity={isLit ? 0.92 : 0.55} roughness={0.45} />
      </mesh>
      <mesh position={[w / 2, height / 2, 0]}>
        <boxGeometry args={[thick, height, d + thick]} />
        <meshStandardMaterial color={zone.color} emissive={zone.color} emissiveIntensity={isLit ? 0.5 : 0.08} transparent opacity={isLit ? 0.92 : 0.55} roughness={0.45} />
      </mesh>
    </group>
  );
}

function UrbanPropertyBuilding({
  spaceIndex,
  file,
  position,
  rotY,
  scale,
  ownerColor,
  districtColor,
  isStreetLit,
  level,
  onSelectSpace,
}: {
  spaceIndex: number;
  file: string;
  position: [number, number, number];
  rotY: number;
  scale: number;
  ownerColor: string | null;
  districtColor: string;
  isStreetLit: boolean;
  level: number;
  onSelectSpace?: (index: number) => void;
}) {
  const { scene } = useGLTF(`${MODEL_BASE}${file}`);
  const cloned = useMemo(() => {
    const c = scene.clone(true);
    enhanceObjectMaterials(c);
    return c;
  }, [scene]);

  const ref = useRef<THREE.Group>(null);
  const sweepRef = useRef<THREE.Mesh>(null);
  const progressRef = useRef(level > 0 ? 0.2 : 1);
  const sweepProgressRef = useRef(ownerColor ? 0 : 1);

  const glowColor = ownerColor ?? districtColor;

  useFrame((_, rawDelta) => {
    if (ref.current) {
      if (progressRef.current < 1) {
        progressRef.current = Math.min(1, progressRef.current + rawDelta * 3.6);
        const p = progressRef.current;
        const overshoot = p < 1 ? 1 + Math.sin(p * Math.PI) * 0.18 * p : 1;
        const s = scale * Math.max(0.1, p) * overshoot;
        ref.current.scale.set(s, s, s);
      } else {
        ref.current.scale.set(scale, scale, scale);
      }
    }
    if (sweepRef.current) {
      if (sweepProgressRef.current < 1) {
        sweepProgressRef.current = Math.min(1, sweepProgressRef.current + rawDelta * 1.4);
        const t = sweepProgressRef.current;
        sweepRef.current.position.y = 0.08 + t * (1.2 + level * 0.48);
        sweepRef.current.visible = true;
        (sweepRef.current.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
      } else {
        sweepRef.current.visible = false;
      }
    }
  });

  return (
    <group
      position={position}
      rotation={[0, rotY, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelectSpace?.(spaceIndex);
      }}
    >
      {/* Архитектурный фундамент участка (сливается с мощением; подсвечивается при покупке/выборе) */}
      <mesh position={[0, -0.015, 0]} receiveShadow>
        <boxGeometry args={[1.18, 0.055, 1.18]} />
        <meshStandardMaterial
          color={ownerColor ? ownerColor : '#9E9B93'}
          emissive={ownerColor ? ownerColor : isStreetLit ? districtColor : '#000000'}
          emissiveIntensity={isStreetLit ? 0.95 : ownerColor ? 0.58 : 0}
          roughness={ownerColor ? 0.42 : 0.85}
          metalness={ownerColor ? 0.25 : 0.04}
        />
      </mesh>
      {(isStreetLit || ownerColor) && (
        <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.58, 0.78, 24]} />
          <meshStandardMaterial
            color={isStreetLit ? '#FFFFFF' : glowColor}
            emissive={isStreetLit ? '#FFFFFF' : glowColor}
            emissiveIntensity={isStreetLit ? 1.2 : 0.7}
          />
        </mesh>
      )}
      <mesh ref={sweepRef} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.42, 0.8, 24]} />
        <meshBasicMaterial color={glowColor} transparent opacity={0.8} depthWrite={false} />
      </mesh>
      <group ref={ref} scale={[scale, scale, scale]}>
        <primitive object={cloned} position={[0, 0, 0]} />
      </group>
    </group>
  );
}

interface Buildings3DProps {
  properties: Record<number, PropertyState>;
  players?: PlayerState[];
  selectedSpace?: number | null;
  highlightSpace?: number | null;
  activePlayerSpace?: number | null;
  onSelectSpace?: (index: number) => void;
}

export function Buildings3D({
  properties,
  players = [],
  selectedSpace = null,
  highlightSpace = null,
  activePlayerSpace = null,
  onSelectSpace,
}: Buildings3DProps) {
  const playerColorMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const p of players) map[p.id] = p.color;
    return map;
  }, [players]);

  const focusIndex = selectedSpace ?? highlightSpace ?? activePlayerSpace ?? null;
  const activeZoneId = focusIndex !== null ? CITY_LOT_MAP[focusIndex]?.zoneId ?? null : null;

  const lots = useMemo(() => {
    return Object.values(CITY_LOT_MAP).map((mapping) => {
      const spaceIndex = mapping.spaceIndex;
      const prop = properties[spaceIndex];
      const space = BOARD_SPACES[spaceIndex];
      const districtColor = space?.color ?? (mapping.kind === 'transit' ? '#F97316' : '#EAB308');
      const level = Math.min(5, prop?.level ?? 0);
      const file = modelForLevel(mapping, level);
      const scale = mapping.baseScale * LEVEL_SCALE_MULT[level];
      const ownerColor = prop?.ownerId ? playerColorMap[prop.ownerId] ?? null : null;
      const isStreetLit = focusIndex === spaceIndex;
      const y = mapping.onPodium ? CITY_TOP_Y + 0.24 : CITY_TOP_Y + 0.1;

      return {
        key: `citylot_${spaceIndex}_lv${level}_${ownerColor ?? 'free'}`,
        spaceIndex,
        file,
        pos: [mapping.worldPos[0], y, mapping.worldPos[1]] as [number, number, number],
        rotY: mapping.rotY,
        scale,
        ownerColor,
        districtColor,
        isStreetLit,
        level,
      };
    });
  }, [properties, playerColorMap, focusIndex]);

  return (
    <group name="UrbanCityProperties">
      {DISTRICT_ZONES.map((zone) => (
        <DistrictOutlineZone key={zone.id} zone={zone} isLit={activeZoneId === zone.id} />
      ))}

      {lots.map((lot) => (
        <UrbanPropertyBuilding
          key={lot.key}
          spaceIndex={lot.spaceIndex}
          file={lot.file}
          position={lot.pos}
          rotY={lot.rotY}
          scale={lot.scale}
          ownerColor={lot.ownerColor}
          districtColor={lot.districtColor}
          isStreetLit={lot.isStreetLit}
          level={lot.level}
          onSelectSpace={onSelectSpace}
        />
      ))}
    </group>
  );
}
