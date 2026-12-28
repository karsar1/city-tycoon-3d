import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BOARD_SPACES } from '../core/boardData';
import { PlayerState, PropertyState } from '../core/types';
import { ALL_TILE_TRANSFORMS, BOARD_HALF, BOARD_TOP_Y, TILE_DEPTH, TileTransform } from './boardLayout';
import { preloadBoardLogos } from './logoImageCache';
import { createTileTexture } from './tileTextures';
import { useI18n } from '../i18n/i18n';

interface Board3DProps {
  properties: Record<number, PropertyState>;
  players: PlayerState[];
  displayPositions: Record<string, number>;
  activePlayerId: string;
  selectedSpace: number | null;
  highlightSpace: number | null;
  boardVersion: number;
  onSelectSpace: (index: number) => void;
}

/**
 * Аккуратная современная архитектурная основа под 40 игровых карточек-участков.
 * Соединяет карточки улиц с городской дорожной сетью без громоздкой «настольной» рамы.
 */
function UrbanBaseFrame() {
  const outer = BOARD_HALF + 0.35;
  const sideLen = outer * 2;
  const baseMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#1A2130',
        roughness: 0.72,
        metalness: 0.18,
      }),
    []
  );
  const curbMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#3A4559',
        roughness: 0.65,
        metalness: 0.16,
      }),
    []
  );
  useEffect(() => () => {
    baseMat.dispose();
    curbMat.dispose();
  }, [baseMat, curbMat]);

  const edge = BOARD_HALF + 0.22;
  return (
    <group name="UrbanBaseFrame">
      <mesh position={[0, -0.09, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={baseMat}>
        <planeGeometry args={[sideLen, sideLen]} />
      </mesh>
      <mesh position={[0, -0.02, edge]} material={curbMat}>
        <boxGeometry args={[sideLen, 0.1, 0.24]} />
      </mesh>
      <mesh position={[0, -0.02, -edge]} material={curbMat}>
        <boxGeometry args={[sideLen, 0.1, 0.24]} />
      </mesh>
      <mesh position={[edge, -0.02, 0]} material={curbMat}>
        <boxGeometry args={[0.24, 0.1, sideLen]} />
      </mesh>
      <mesh position={[-edge, -0.02, 0]} material={curbMat}>
        <boxGeometry args={[0.24, 0.1, sideLen]} />
      </mesh>
    </group>
  );
}

interface PropertyCardTileProps {
  tile: TileTransform;
  texture: THREE.CanvasTexture;
  ownerColor: string | null;
  districtColor: string;
  mortgaged: boolean;
  isActivePlayerHere: boolean;
  activePlayerColor: string;
  isSelected: boolean;
  isHighlighted: boolean;
  isHovered: boolean;
  onSelect: (index: number) => void;
  onHover: (index: number | null) => void;
}

/**
 * Полноценная интерактивная 3D-карточка участка с названием, ценой, логотипом компании,
 * цветовой группой, индикатором владельца и плавной подсветкой при выборе/наведении.
 */
function PropertyCardTile({
  tile,
  texture,
  ownerColor,
  districtColor,
  mortgaged,
  isActivePlayerHere,
  activePlayerColor,
  isSelected,
  isHighlighted,
  isHovered,
  onSelect,
  onHover,
}: PropertyCardTileProps) {
  const glowRef = useRef<THREE.MeshStandardMaterial>(null);

  const topMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: texture,
        color: mortgaged ? '#64748B' : '#E2E8F0',
        roughness: 0.48,
        metalness: 0.08,
        envMapIntensity: 0.6,
      }),
    [texture, mortgaged]
  );
  useEffect(() => () => topMat.dispose(), [topMat]);

  const activeLit = isActivePlayerHere || isSelected || isHighlighted || isHovered;
  const indicatorColor = isActivePlayerHere ? activePlayerColor : ownerColor ?? districtColor;

  useFrame(({ clock }) => {
    if (!glowRef.current) return;
    if (isSelected || isActivePlayerHere) {
      glowRef.current.emissiveIntensity = 1.2 + Math.sin(clock.getElapsedTime() * 5.0) * 0.4;
    } else if (isHighlighted || isHovered) {
      glowRef.current.emissiveIntensity = 0.85;
    } else if (ownerColor) {
      glowRef.current.emissiveIntensity = 0.65;
    } else {
      glowRef.current.emissiveIntensity = 0.2;
    }
  });

  const w = tile.width - 0.08;
  const d = tile.depth - 0.08;

  return (
    <group
      position={[tile.x, 0, tile.z]}
      rotation={[0, tile.rotY, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(tile.index);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHover(tile.index);
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        onHover(null);
      }}
    >
      {/* Архитектурная плита под карточкой */}
      <mesh position={[0, -0.02, 0]} receiveShadow>
        <boxGeometry args={[tile.width - 0.02, 0.08, tile.depth - 0.02]} />
        <meshStandardMaterial color="#1E2636" roughness={0.62} metalness={0.18} />
      </mesh>

      {/* Полная читаемая текстура карточки: имя, логотип, цена, группа, особые клетки */}
      <mesh position={[0, BOARD_TOP_Y - 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={topMat}>
        <planeGeometry args={[w, d]} />
      </mesh>

      {/* Подсвечиваемая полоса цветовой группы / владения со стороны города */}
      <mesh position={[0, BOARD_TOP_Y + 0.015, -TILE_DEPTH / 2 + 0.08]}>
        <boxGeometry args={[tile.width - 0.06, 0.036, activeLit ? 0.14 : 0.095]} />
        <meshStandardMaterial
          ref={glowRef}
          color={indicatorColor}
          emissive={indicatorColor}
          emissiveIntensity={ownerColor ? 0.65 : 0.2}
          roughness={0.28}
        />
      </mesh>

      {/* Индикатор владельца со стороны дороги */}
      {(ownerColor || activeLit) && (
        <mesh position={[0, BOARD_TOP_Y + 0.014, TILE_DEPTH / 2 - 0.065]}>
          <boxGeometry args={[tile.width - 0.1, 0.028, 0.08]} />
          <meshStandardMaterial
            color={indicatorColor}
            emissive={indicatorColor}
            emissiveIntensity={activeLit ? 1.05 : 0.6}
          />
        </mesh>
      )}
    </group>
  );
}

export function Board3D({
  properties,
  players,
  displayPositions,
  activePlayerId,
  selectedSpace,
  highlightSpace,
  boardVersion,
  onSelectSpace,
}: Board3DProps) {
  const [hovered, setHovered] = useState<number | null>(null);
  const [logoTick, setLogoTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    preloadBoardLogos(BOARD_SPACES).then((loadedNew) => {
      if (!cancelled && loadedNew) setLogoTick((n) => n + 1);
    });
    return () => {
      cancelled = true;
    };
  }, [boardVersion]);

  const playerColorMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const p of players) map[p.id] = p.color;
    return map;
  }, [players]);

  const activePlayer = useMemo(
    () => players.find((p) => p.id === activePlayerId && !p.bankrupt) ?? null,
    [players, activePlayerId]
  );

  const activePlayerSpace = activePlayer
    ? (displayPositions[activePlayer.id] ?? activePlayer.position)
    : null;
  const activePlayerColor = activePlayer?.color ?? '#38BDF8';

  const { lang } = useI18n();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const textures = useMemo(() => BOARD_SPACES.map((space) => createTileTexture(space)), [boardVersion, logoTick, lang]);
  useEffect(() => () => textures.forEach((t) => t.dispose()), [textures]);

  return (
    <group name="RestoredPropertyCards">
      <UrbanBaseFrame />

      {ALL_TILE_TRANSFORMS.map((tile) => {
        const space = BOARD_SPACES[tile.index];
        const prop = properties[tile.index];
        const districtColor =
          space?.color ??
          (space?.type === 'transit'
            ? '#F97316'
            : space?.type === 'utility'
            ? '#EAB308'
            : space?.type === 'start'
            ? '#22C55E'
            : space?.type === 'detention' || space?.type === 'go_to_detention'
            ? '#EF4444'
            : '#38BDF8');

        return (
          <PropertyCardTile
            key={tile.index}
            tile={tile}
            texture={textures[tile.index]}
            ownerColor={prop?.ownerId ? playerColorMap[prop.ownerId] ?? null : null}
            districtColor={districtColor}
            mortgaged={Boolean(prop?.mortgaged)}
            isActivePlayerHere={activePlayerSpace === tile.index}
            activePlayerColor={activePlayerColor}
            isSelected={selectedSpace === tile.index}
            isHighlighted={highlightSpace === tile.index}
            isHovered={hovered === tile.index}
            onSelect={onSelectSpace}
            onHover={(idx) => setHovered((prev) => (idx === null ? (prev === tile.index ? null : prev) : idx))}
          />
        );
      })}
    </group>
  );
}
