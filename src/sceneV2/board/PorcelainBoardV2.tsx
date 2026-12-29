import { useEffect, useMemo, useRef, useState } from 'react';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BOARD_SPACES } from '../../core/boardData';
import { PlayerState, PropertyState } from '../../core/types';
import { getLanguage, useI18n } from '../../i18n/i18n';
import { preloadBoardLogosV2 } from '../logoCacheV2';
import { getWorldTexturesV2 } from '../materials/pbrTextures';
import {
  ALL_TILE_TRANSFORMS,
  BOARD_GROUT_Y,
  BOARD_HALF,
  BOARD_PLINTH_Y,
  BOARD_SIZE,
  CURB_TOP_Y,
  INNER_HALF,
  INNER_SPAN,
  OUTER_GROUND_Y,
  TILE_TOP_Y,
  TileTransform,
} from '../worldLayout';
import { createPorcelainTileTexture } from './tileArtV2';

interface PorcelainBoardV2Props {
  properties: Record<number, PropertyState>;
  players: PlayerState[];
  selectedSpace: number | null;
  highlightSpace: number | null;
  boardVersion: number;
  onSelectSpace: (index: number) => void;
}

/**
 * Architectural stepped bronze-and-limestone frame supporting the 40 porcelain tiles.
 * Recessed interior cutout frames the living metropolis cleanly at street level.
 */
function BoardArchitecturalFrame() {
  const frameGeometries = useMemo(() => {
    const outerHalf = BOARD_HALF + 0.56;
    const innerHalf = INNER_HALF - 0.14;

    const makeRing = (oHalf: number, iHalf: number, depth: number, bevel = 0.04) => {
      const shape = new THREE.Shape();
      shape.moveTo(-oHalf, -oHalf);
      shape.lineTo(oHalf, -oHalf);
      shape.lineTo(oHalf, oHalf);
      shape.lineTo(-oHalf, oHalf);
      shape.closePath();

      const hole = new THREE.Path();
      hole.moveTo(-iHalf, -iHalf);
      hole.lineTo(iHalf, -iHalf);
      hole.lineTo(iHalf, iHalf);
      hole.lineTo(-iHalf, iHalf);
      hole.closePath();
      shape.holes.push(hole);

      const geom = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: bevel > 0,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 2,
      });
      geom.rotateX(-Math.PI / 2);
      return geom;
    };

    const plinthH = BOARD_PLINTH_Y - OUTER_GROUND_Y;
    const plinth = makeRing(outerHalf, innerHalf, plinthH, 0.06);
    const grout = makeRing(BOARD_HALF + 0.1, INNER_HALF - 0.04, BOARD_GROUT_Y - BOARD_PLINTH_Y + 0.06, 0.02);
    const outerCurb = makeRing(BOARD_HALF + 0.36, BOARD_HALF + 0.03, CURB_TOP_Y - BOARD_PLINTH_Y, 0.03);
    const innerCurb = makeRing(INNER_HALF - 0.02, INNER_HALF - 0.24, CURB_TOP_Y - BOARD_PLINTH_Y, 0.025);

    return { plinth, grout, outerCurb, innerCurb };
  }, []);

  useEffect(() => {
    return () => {
      frameGeometries.plinth.dispose();
      frameGeometries.grout.dispose();
      frameGeometries.outerCurb.dispose();
      frameGeometries.innerCurb.dispose();
    };
  }, [frameGeometries]);

  return (
    <group name="BoardArchitecturalFrame">
      {/* Main stepped stone plinth connecting cleanly to outer metropolis streets */}
      <mesh geometry={frameGeometries.plinth} position={[0, OUTER_GROUND_Y, 0]} receiveShadow castShadow>
        <meshStandardMaterial color="#8F8574" roughness={0.82} metalness={0.05} />
      </mesh>
      {/* Dark bronze recessed tile grout bed */}
      <mesh geometry={frameGeometries.grout} position={[0, BOARD_PLINTH_Y, 0]} receiveShadow>
        <meshStandardMaterial color="#383028" roughness={0.58} metalness={0.32} />
      </mesh>
      {/* Raised chamfered outer warm limestone & bronze trim curb */}
      <mesh geometry={frameGeometries.outerCurb} position={[0, BOARD_PLINTH_Y, 0]} receiveShadow castShadow>
        <meshStandardMaterial color="#C8BCAA" roughness={0.68} metalness={0.08} />
      </mesh>
      {/* Raised inner curb framing the sunken city ring boulevard */}
      <mesh geometry={frameGeometries.innerCurb} position={[0, BOARD_PLINTH_Y, 0]} receiveShadow castShadow>
        <meshStandardMaterial color="#B5A996" roughness={0.72} metalness={0.08} />
      </mesh>
      {/* Subtle golden brass inlay line along outer rim */}
      <mesh position={[0, CURB_TOP_Y + 0.015, BOARD_HALF + 0.19]} receiveShadow>
        <boxGeometry args={[BOARD_SIZE + 0.4, 0.02, 0.04]} />
        <meshStandardMaterial color="#C9A256" roughness={0.32} metalness={0.72} />
      </mesh>
      <mesh position={[0, CURB_TOP_Y + 0.015, -(BOARD_HALF + 0.19)]} receiveShadow>
        <boxGeometry args={[BOARD_SIZE + 0.4, 0.02, 0.04]} />
        <meshStandardMaterial color="#C9A256" roughness={0.32} metalness={0.72} />
      </mesh>
      <mesh position={[BOARD_HALF + 0.19, CURB_TOP_Y + 0.015, 0]} receiveShadow>
        <boxGeometry args={[0.04, 0.02, BOARD_SIZE + 0.4]} />
        <meshStandardMaterial color="#C9A256" roughness={0.32} metalness={0.72} />
      </mesh>
      <mesh position={[-(BOARD_HALF + 0.19), CURB_TOP_Y + 0.015, 0]} receiveShadow>
        <boxGeometry args={[0.04, 0.02, BOARD_SIZE + 0.4]} />
        <meshStandardMaterial color="#C9A256" roughness={0.32} metalness={0.72} />
      </mesh>
      {/* Inner city sunken retaining wall liner */}
      <mesh position={[0, -0.02, INNER_HALF - 0.12]} receiveShadow>
        <boxGeometry args={[INNER_SPAN, 0.34, 0.14]} />
        <meshStandardMaterial color="#58524A" roughness={0.86} />
      </mesh>
      <mesh position={[0, -0.02, -(INNER_HALF - 0.12)]} receiveShadow>
        <boxGeometry args={[INNER_SPAN, 0.34, 0.14]} />
        <meshStandardMaterial color="#58524A" roughness={0.86} />
      </mesh>
      <mesh position={[INNER_HALF - 0.12, -0.02, 0]} receiveShadow>
        <boxGeometry args={[0.14, 0.34, INNER_SPAN]} />
        <meshStandardMaterial color="#58524A" roughness={0.86} />
      </mesh>
      <mesh position={[-(INNER_HALF - 0.12), -0.02, 0]} receiveShadow>
        <boxGeometry args={[0.14, 0.34, INNER_SPAN]} />
        <meshStandardMaterial color="#58524A" roughness={0.86} />
      </mesh>
    </group>
  );
}

interface PorcelainTileMeshProps {
  tile: TileTransform;
  ownerColor: string | null;
  mortgaged: boolean;
  isSelected: boolean;
  isHighlighted: boolean;
  logoReadyTick: number;
  boardVersion: number;
  lang: 'ru' | 'en';
  porcelainBump: THREE.CanvasTexture;
  onSelect: (index: number) => void;
}

function PorcelainTileMesh({
  tile,
  ownerColor,
  mortgaged,
  isSelected,
  isHighlighted,
  logoReadyTick,
  boardVersion,
  lang,
  porcelainBump,
  onSelect,
}: PorcelainTileMeshProps) {
  const space = BOARD_SPACES[tile.index];
  const [hovered, setHovered] = useState(false);
  const haloRef = useRef<THREE.Group>(null);

  const texture = useMemo(() => {
    void logoReadyTick;
    void boardVersion;
    return createPorcelainTileTexture(space, tile, lang, mortgaged);
  }, [space, tile, lang, mortgaged, logoReadyTick, boardVersion]);

  useEffect(() => () => texture.dispose(), [texture]);

  useFrame(({ clock }) => {
    if (!haloRef.current) return;
    const pulse = 0.62 + 0.32 * Math.sin(clock.getElapsedTime() * 4.2);
    const targetOp = isSelected ? 0.88 : isHighlighted ? pulse : 0.45;
    haloRef.current.children.forEach((child, idx) => {
      if (child instanceof THREE.Mesh) {
        const mat = child.material as THREE.MeshBasicMaterial;
        mat.opacity = idx === 0 ? targetOp * 0.16 : targetOp;
      }
    });
  });

  const gap = 0.045;
  const slabW = tile.sizeX - gap;
  const slabD = tile.sizeZ - gap;
  const slabH = TILE_TOP_Y - BOARD_GROUT_Y;

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelect(tile.index);
  };

  // Owner metallic accent bar tucked cleanly on the outer edge so logos stay 100% readable
  const ownerBarProps = useMemo(() => {
    if (!ownerColor || tile.isCorner) return null;
    const barThick = 0.12;
    const barH = 0.045;
    if (tile.side === 'bottom') {
      return { pos: [0, slabH / 2 + barH * 0.45, slabD / 2 - barThick * 0.65] as [number, number, number], size: [slabW - 0.12, barH, barThick] as [number, number, number] };
    }
    if (tile.side === 'top') {
      return { pos: [0, slabH / 2 + barH * 0.45, slabD / 2 - barThick * 0.65] as [number, number, number], size: [slabW - 0.12, barH, barThick] as [number, number, number] };
    }
    if (tile.side === 'left') {
      return { pos: [-slabW / 2 + barThick * 0.65, slabH / 2 + barH * 0.45, 0] as [number, number, number], size: [barThick, barH, slabD - 0.12] as [number, number, number] };
    }
    return { pos: [slabW / 2 - barThick * 0.65, slabH / 2 + barH * 0.45, 0] as [number, number, number], size: [barThick, barH, slabD - 0.12] as [number, number, number] };
  }, [ownerColor, tile.isCorner, tile.side, slabW, slabD, slabH]);

  const showHalo = isSelected || isHighlighted || hovered;

  return (
    <group
      position={[tile.x, BOARD_GROUT_Y + slabH / 2, tile.z]}
      onClick={handleClick}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Solid beveled ivory porcelain slab body */}
      <mesh receiveShadow castShadow>
        <boxGeometry args={[slabW, slabH, slabD]} />
        <meshStandardMaterial color="#DFD6C3" roughness={0.55} metalness={0.04} />
      </mesh>

      {/* Razor-sharp porcelain top face */}
      <mesh position={[0, slabH / 2 + 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[slabW - 0.015, slabD - 0.015]} />
        <meshStandardMaterial
          map={texture}
          bumpMap={porcelainBump}
          bumpScale={0.003}
          roughness={0.44}
          metalness={0.04}
        />
      </mesh>

      {/* Sleek owner enamel & brass accent bar */}
      {ownerBarProps && ownerColor && (
        <mesh position={ownerBarProps.pos} castShadow>
          <boxGeometry args={ownerBarProps.size} />
          <meshStandardMaterial
            color={ownerColor}
            emissive={ownerColor}
            emissiveIntensity={0.45}
            roughness={0.28}
            metalness={0.35}
          />
        </mesh>
      )}

      {/* Exact-fit rectangular selection / active / hover glow frame */}
      {showHalo && (
        <group ref={haloRef} position={[0, slabH / 2 + 0.012, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[slabW - 0.1, slabD - 0.1]} />
            <meshBasicMaterial
              color={isSelected ? '#F59E0B' : isHighlighted ? '#F8C846' : '#FDE68A'}
              transparent
              opacity={0.14}
              depthWrite={false}
            />
          </mesh>
          {[
            { pos: [0, 0.004, -slabD / 2 + 0.045] as [number, number, number], size: [slabW - 0.02, 0.02, 0.085] as [number, number, number] },
            { pos: [0, 0.004, slabD / 2 - 0.045] as [number, number, number], size: [slabW - 0.02, 0.02, 0.085] as [number, number, number] },
            { pos: [slabW / 2 - 0.045, 0.004, 0] as [number, number, number], size: [0.085, 0.02, slabD - 0.18] as [number, number, number] },
            { pos: [-slabW / 2 + 0.045, 0.004, 0] as [number, number, number], size: [0.085, 0.02, slabD - 0.18] as [number, number, number] },
          ].map((bar, bi) => (
            <mesh key={bi} position={bar.pos}>
              <boxGeometry args={bar.size} />
              <meshBasicMaterial
                color={isSelected ? '#F59E0B' : isHighlighted ? '#F8C846' : '#FDE68A'}
                transparent
                opacity={0.78}
                depthWrite={false}
              />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
}

export function PorcelainBoardV2({
  properties,
  players,
  selectedSpace,
  highlightSpace,
  boardVersion,
  onSelectSpace,
}: PorcelainBoardV2Props) {
  const { lang } = useI18n();
  const textures = useMemo(() => getWorldTexturesV2(), []);
  const [logoReadyTick, setLogoReadyTick] = useState(0);

  const playerColors = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of players) map.set(p.id, p.color);
    return map;
  }, [players]);

  useEffect(() => {
    let alive = true;
    void preloadBoardLogosV2(BOARD_SPACES).then((changed) => {
      if (alive && changed) setLogoReadyTick((n) => n + 1);
    });
    return () => {
      alive = false;
    };
  }, [boardVersion]);

  const activeLang = lang ?? getLanguage();

  return (
    <group name="PorcelainBoardV2">
      <BoardArchitecturalFrame />
      {ALL_TILE_TRANSFORMS.map((tile) => {
        const prop = properties[tile.index];
        const ownerColor = prop?.ownerId ? playerColors.get(prop.ownerId) ?? null : null;
        return (
          <PorcelainTileMesh
            key={tile.index}
            tile={tile}
            ownerColor={ownerColor}
            mortgaged={Boolean(prop?.mortgaged)}
            isSelected={selectedSpace === tile.index}
            isHighlighted={highlightSpace === tile.index}
            logoReadyTick={logoReadyTick}
            boardVersion={boardVersion}
            lang={activeLang}
            porcelainBump={textures.porcelainBump}
            onSelect={onSelectSpace}
          />
        );
      })}
    </group>
  );
}
