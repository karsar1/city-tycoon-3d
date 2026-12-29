import { useMemo } from 'react';
import { getWorldTexturesV2 } from '../materials/pbrTextures';
import { CITY_SIDEWALK_Y } from '../worldLayout';

export type TowerStyle =
  | 'art_deco_stepped'
  | 'modern_glass_twin'
  | 'curved_boutique'
  | 'beaux_arts_hall'
  | 'residential_terrace'
  | 'commercial_arcade';

export interface TowerBlueprint {
  id: string;
  blockId: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  rotY: number;
  style: TowerStyle;
  tint: string;
  hasSpire?: boolean;
}

/**
 * Curated, non-repetitive district architecture strictly assigned to the 9 urban masterplan blocks.
 * Distinct silhouettes, heights, and architectural identities across all 5 city zones —
 * keeping the Central Spire visually dominant with zero monotonous rows of copy-pasted towers!
 */
export const INNER_TOWERS: TowerBlueprint[] = [
  // B1 (NW-West South Strip) — Cozy Mid-Rise Residential Courtyard Buildings framing West Ave
  { id: 'nw_res_west', blockId: 'B1_NW_STADIUM_RES', x: -6.65, z: -2.15, w: 1.5, d: 1.24, h: 1.5, rotY: 0, style: 'residential_terrace', tint: '#EFE5D4' },
  { id: 'nw_res_east', blockId: 'B1_NW_STADIUM_RES', x: -4.55, z: -2.15, w: 1.44, d: 1.24, h: 1.78, rotY: 0, style: 'beaux_arts_hall', tint: '#ECE2D0' },

  // B2 (NW-East) — Residential High-Rise Terrace (2 varied stepped apartment towers)
  { id: 'nw_res_tower_n', blockId: 'B2_NW_RESIDENTIAL', x: -1.52, z: -6.5, w: 1.04, d: 1.12, h: 2.9, rotY: 0, style: 'residential_terrace', tint: '#F0E7D8' },
  { id: 'nw_res_tower_s', blockId: 'B2_NW_RESIDENTIAL', x: -1.52, z: -4.5, w: 1.04, d: 1.12, h: 3.7, rotY: 0, style: 'modern_glass_twin', tint: '#DCE7F1' },

  // B3 (NE-West) — Premier Skyscraper District (2 bold contrasting flagship towers, zero clutter!)
  { id: 'ne_sky_glass', blockId: 'B3_NE_SKYSCRAPER', x: 2.25, z: -6.2, w: 1.72, d: 1.32, h: 3.65, rotY: 0, style: 'modern_glass_twin', tint: '#D8E6F2' },
  { id: 'ne_sky_deco', blockId: 'B3_NE_SKYSCRAPER', x: 2.45, z: -3.95, w: 1.22, d: 1.22, h: 4.85, rotY: 0, style: 'art_deco_stepped', tint: '#F2EBDC', hasSpire: true },

  // B4 (NE-North-East) — Financial District: Grand Classical Exchange & Central Bank
  { id: 'ne_bank_exchange', blockId: 'B4_NE_FINANCIAL_NORTH', x: 6.3, z: -6.15, w: 2.02, d: 1.76, h: 2.2, rotY: 0, style: 'beaux_arts_hall', tint: '#F0E6D5' },

  // B5 (NE-South-East) — Financial & Commercial Plaza: Cylindrical Glass Tower + Street-Level Gallery
  { id: 'ne_fin_curved', blockId: 'B5_NE_FINANCIAL_SOUTH', x: 5.72, z: -2.08, w: 1.14, d: 1.14, h: 3.25, rotY: 0, style: 'curved_boutique', tint: '#DBE7F2' },
  { id: 'ne_comm_gallery', blockId: 'B5_NE_FINANCIAL_SOUTH', x: 7.05, z: -2.08, w: 0.94, d: 1.52, h: 1.4, rotY: 0, style: 'commercial_arcade', tint: '#EFE6D8' },

  // B6 (SW-North) — Waterfront Residential Promenade overlooking the Lagoon Park
  { id: 'sw_res_curved', blockId: 'B6_SW_RESIDENTIAL', x: -6.65, z: 2.02, w: 1.18, d: 1.18, h: 2.85, rotY: 0, style: 'curved_boutique', tint: '#DCE7F1' },
  { id: 'sw_res_terrace', blockId: 'B6_SW_RESIDENTIAL', x: -4.45, z: 2.02, w: 1.62, d: 1.18, h: 2.1, rotY: 0, style: 'residential_terrace', tint: '#EFE6D7' },

  // B8 (SE-North) — Skyscraper Gateway District (tall Art-Deco flagship + sleek glass annex)
  { id: 'se_sky_flagship', blockId: 'B8_SE_SKYSCRAPER', x: 4.95, z: 2.02, w: 1.42, d: 1.28, h: 4.95, rotY: 0, style: 'art_deco_stepped', tint: '#F1EADB', hasSpire: true },
  { id: 'se_sky_glass', blockId: 'B8_SE_SKYSCRAPER', x: 6.78, z: 2.02, w: 1.2, d: 1.2, h: 3.25, rotY: 0, style: 'modern_glass_twin', tint: '#D9E6F1' },

  // B9 (SE-South East Flank) — Boutique Commercial Retail Arcade beside City Hospital
  { id: 'se_retail_arcade', blockId: 'B9_SE_HOSPITAL_COMMERCIAL', x: 6.85, z: 6.1, w: 1.18, d: 2.02, h: 1.42, rotY: 0, style: 'commercial_arcade', tint: '#EFE6D6' },
];

function ArchitecturalTower({ bp }: { bp: TowerBlueprint }) {
  const tex = useMemo(() => getWorldTexturesV2(), []);
  const y0 = CITY_SIDEWALK_Y + 0.046;

  // Street-level commercial shopping arcade with awning canopy & pitched skylight gallery
  if (bp.style === 'commercial_arcade') {
    const bodyH = bp.h * 0.78;
    return (
      <group position={[bp.x, y0, bp.z]} rotation={[0, bp.rotY, 0]}>
        <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
          <boxGeometry args={[bp.w + 0.12, 0.12, bp.d + 0.12]} />
          <meshStandardMaterial color="#DFD6C5" roughness={0.76} />
        </mesh>
        {/* Warm glazed ground-floor retail storefront band */}
        <mesh position={[0, 0.12 + bodyH * 0.24, 0]} castShadow receiveShadow>
          <boxGeometry args={[bp.w + 0.02, bodyH * 0.46, bp.d + 0.02]} />
          <meshStandardMaterial color="#4D667D" roughness={0.18} metalness={0.45} />
        </mesh>
        {/* Warm stone cornice awning */}
        <mesh position={[0, 0.12 + bodyH * 0.48, 0]} castShadow>
          <boxGeometry args={[bp.w + 0.14, 0.07, bp.d + 0.14]} />
          <meshStandardMaterial color="#C88B4B" roughness={0.58} />
        </mesh>
        {/* Upper sunlit commercial limestone floor */}
        <mesh position={[0, 0.12 + bodyH * 0.76, 0]} castShadow receiveShadow>
          <boxGeometry args={[bp.w, bodyH * 0.52, bp.d]} />
          <meshStandardMaterial
            color={bp.tint}
            map={tex.neoclassical.map}
            roughnessMap={tex.neoclassical.roughnessMap}
            emissive="#FFDC9E"
            emissiveMap={tex.neoclassical.emissiveMap}
            emissiveIntensity={0.2}
          />
        </mesh>
        {/* Parapet & glazed vaulted roof skylight */}
        <mesh position={[0, 0.12 + bodyH + 0.05, 0]} castShadow>
          <boxGeometry args={[bp.w + 0.08, 0.09, bp.d + 0.08]} />
          <meshStandardMaterial color="#EFE7D8" roughness={0.62} />
        </mesh>
        <mesh position={[0, 0.12 + bodyH + 0.17, 0]} castShadow>
          <boxGeometry args={[bp.w * 0.68, 0.16, bp.d * 0.76]} />
          <meshStandardMaterial color="#9BBBD6" roughness={0.16} metalness={0.48} />
        </mesh>
      </group>
    );
  }

  // Warm terraced residential apartments with projecting balconies & terracotta/slate penthouse
  if (bp.style === 'residential_terrace') {
    const h1 = bp.h * 0.64;
    const h2 = bp.h * 0.36;
    return (
      <group position={[bp.x, y0, bp.z]} rotation={[0, bp.rotY, 0]}>
        <mesh position={[0, 0.07, 0]} castShadow receiveShadow>
          <boxGeometry args={[bp.w + 0.12, 0.14, bp.d + 0.12]} />
          <meshStandardMaterial color="#DED5C4" roughness={0.76} />
        </mesh>
        <mesh position={[0, 0.14 + h1 / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[bp.w, h1, bp.d]} />
          <meshStandardMaterial
            color={bp.tint}
            map={tex.neoclassical.map}
            roughnessMap={tex.neoclassical.roughnessMap}
            bumpMap={tex.neoclassical.bumpMap}
            bumpScale={0.03}
            emissive="#FFDC9E"
            emissiveMap={tex.neoclassical.emissiveMap}
            emissiveIntensity={0.22}
          />
        </mesh>
        {/* Projecting residential balcony terrace slab */}
        <mesh position={[0, 0.14 + h1 + 0.04, 0]} castShadow>
          <boxGeometry args={[bp.w + 0.12, 0.08, bp.d + 0.12]} />
          <meshStandardMaterial color="#F4EEE1" roughness={0.6} />
        </mesh>
        {/* Setback upper penthouse tier */}
        <mesh position={[0, 0.14 + h1 + 0.08 + h2 / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[bp.w * 0.8, h2, bp.d * 0.8]} />
          <meshStandardMaterial
            color={bp.tint}
            map={tex.artDeco.map}
            roughnessMap={tex.artDeco.roughnessMap}
            emissive="#FFE1A8"
            emissiveMap={tex.artDeco.emissiveMap}
            emissiveIntensity={0.24}
          />
        </mesh>
        {/* Warm terracotta-slate hip roof accent */}
        <mesh position={[0, 0.14 + h1 + h2 + 0.16, 0]} castShadow>
          <boxGeometry args={[bp.w * 0.72, 0.16, bp.d * 0.72]} />
          <meshStandardMaterial color="#9E624A" roughness={0.68} metalness={0.08} />
        </mesh>
      </group>
    );
  }

  if (bp.style === 'beaux_arts_hall') {
    const bodyH = bp.h * 0.76;
    const roofH = bp.h * 0.24;
    return (
      <group position={[bp.x, y0, bp.z]} rotation={[0, bp.rotY, 0]}>
        <mesh position={[0, 0.07, 0]} castShadow receiveShadow>
          <boxGeometry args={[bp.w + 0.14, 0.14, bp.d + 0.14]} />
          <meshStandardMaterial color="#DFD6C5" roughness={0.76} />
        </mesh>
        <mesh position={[0, 0.14 + bodyH / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[bp.w, bodyH, bp.d]} />
          <meshStandardMaterial
            color={bp.tint}
            map={tex.neoclassical.map}
            roughnessMap={tex.neoclassical.roughnessMap}
            bumpMap={tex.neoclassical.bumpMap}
            bumpScale={0.03}
            emissive="#FFD89B"
            emissiveMap={tex.neoclassical.emissiveMap}
            emissiveIntensity={0.22}
          />
        </mesh>
        <mesh position={[0, 0.14 + bodyH + 0.05, 0]} castShadow>
          <boxGeometry args={[bp.w + 0.1, 0.1, bp.d + 0.1]} />
          <meshStandardMaterial color="#F2EBD9" roughness={0.62} />
        </mesh>
        <mesh position={[0, 0.14 + bodyH + 0.1 + roofH / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[bp.w * 0.84, roofH, bp.d * 0.84]} />
          <meshStandardMaterial color="#586474" roughness={0.62} metalness={0.18} />
        </mesh>
        <mesh position={[0, 0.14 + bodyH + 0.1 + roofH + 0.04, 0]}>
          <boxGeometry args={[bp.w * 0.44, 0.1, bp.d * 0.44]} />
          <meshStandardMaterial color="#A3C2DC" roughness={0.16} metalness={0.48} />
        </mesh>
      </group>
    );
  }

  if (bp.style === 'curved_boutique') {
    const r = Math.min(bp.w, bp.d) * 0.5;
    return (
      <group position={[bp.x, y0, bp.z]} rotation={[0, bp.rotY, 0]}>
        <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[r * 1.1, r * 1.14, 0.28, 24]} />
          <meshStandardMaterial color="#E0D8C8" roughness={0.72} />
        </mesh>
        <mesh position={[0, 0.28 + bp.h * 0.44, 0]} scale={[1.05, 1, 0.9]} castShadow receiveShadow>
          <cylinderGeometry args={[r * 0.94, r, bp.h * 0.88, 24]} />
          <meshStandardMaterial
            color={bp.tint}
            map={tex.modernGlass.map}
            roughnessMap={tex.modernGlass.roughnessMap}
            bumpMap={tex.modernGlass.bumpMap}
            bumpScale={0.025}
            emissive="#FFDC9E"
            emissiveMap={tex.modernGlass.emissiveMap}
            emissiveIntensity={0.26}
            metalness={0.38}
          />
        </mesh>
        <mesh position={[0, 0.28 + bp.h * 0.91, 0]} scale={[1.04, 1, 0.88]} castShadow>
          <cylinderGeometry args={[r * 0.96, r * 0.96, 0.14, 24]} />
          <meshStandardMaterial color="#EFE8D8" roughness={0.46} metalness={0.2} />
        </mesh>
        <mesh position={[0, 0.28 + bp.h * 0.97, 0]} castShadow>
          <cylinderGeometry args={[r * 0.52, r * 0.58, 0.22, 16]} />
          <meshStandardMaterial color="#707F90" roughness={0.48} metalness={0.32} />
        </mesh>
      </group>
    );
  }

  if (bp.style === 'modern_glass_twin') {
    const t1H = bp.h * 0.68;
    const t2H = bp.h * 0.32;
    return (
      <group position={[bp.x, y0, bp.z]} rotation={[0, bp.rotY, 0]}>
        <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
          <boxGeometry args={[bp.w + 0.14, 0.32, bp.d + 0.14]} />
          <meshStandardMaterial color="#DFD6C5" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.32 + t1H / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[bp.w, t1H, bp.d]} />
          <meshStandardMaterial
            color={bp.tint}
            map={tex.modernGlass.map}
            roughnessMap={tex.modernGlass.roughnessMap}
            bumpMap={tex.modernGlass.bumpMap}
            bumpScale={0.025}
            emissive="#FFDC9E"
            emissiveMap={tex.modernGlass.emissiveMap}
            emissiveIntensity={0.28}
            metalness={0.4}
          />
        </mesh>
        <mesh position={[bp.w * 0.08, 0.32 + t1H + t2H / 2, -bp.d * 0.06]} castShadow receiveShadow>
          <boxGeometry args={[bp.w * 0.72, t2H, bp.d * 0.74]} />
          <meshStandardMaterial
            color={bp.tint}
            map={tex.modernGlass.map}
            roughnessMap={tex.modernGlass.roughnessMap}
            emissive="#FFE1A8"
            emissiveMap={tex.modernGlass.emissiveMap}
            emissiveIntensity={0.32}
            metalness={0.44}
          />
        </mesh>
        {[
          [-bp.w / 2, -bp.d / 2],
          [bp.w / 2, -bp.d / 2],
          [-bp.w / 2, bp.d / 2],
          [bp.w / 2, bp.d / 2],
        ].map(([cx, cz], i) => (
          <mesh key={i} position={[cx, 0.32 + t1H / 2, cz]} castShadow>
            <boxGeometry args={[0.075, t1H + 0.06, 0.075]} />
            <meshStandardMaterial color="#E6ECF2" roughness={0.34} metalness={0.45} />
          </mesh>
        ))}
        <mesh position={[bp.w * 0.08, 0.32 + t1H + t2H + 0.05, -bp.d * 0.06]} castShadow>
          <boxGeometry args={[bp.w * 0.76, 0.1, bp.d * 0.78]} />
          <meshStandardMaterial color="#E6ECF2" roughness={0.38} metalness={0.4} />
        </mesh>
      </group>
    );
  }

  // 'art_deco_stepped'
  const h1 = bp.h * 0.56;
  const h2 = bp.h * 0.28;
  const h3 = bp.h * 0.16;
  return (
    <group position={[bp.x, y0, bp.z]} rotation={[0, bp.rotY, 0]}>
      <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
        <boxGeometry args={[bp.w + 0.16, 0.36, bp.d + 0.16]} />
        <meshStandardMaterial color="#E5DCCB" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.36 + h1 / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[bp.w, h1, bp.d]} />
        <meshStandardMaterial
          color={bp.tint}
          map={tex.artDeco.map}
          roughnessMap={tex.artDeco.roughnessMap}
          bumpMap={tex.artDeco.bumpMap}
          bumpScale={0.03}
          emissive="#FFDC9E"
          emissiveMap={tex.artDeco.emissiveMap}
          emissiveIntensity={0.24}
          metalness={0.2}
        />
      </mesh>
      <mesh position={[0, 0.36 + h1 + 0.04, 0]} castShadow>
        <boxGeometry args={[bp.w + 0.07, 0.08, bp.d + 0.07]} />
        <meshStandardMaterial color="#F3ECDE" roughness={0.54} />
      </mesh>
      <mesh position={[0, 0.36 + h1 + h2 / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[bp.w * 0.78, h2, bp.d * 0.78]} />
        <meshStandardMaterial
          color={bp.tint}
          map={tex.artDeco.map}
          roughnessMap={tex.artDeco.roughnessMap}
          emissive="#FFE1A8"
          emissiveMap={tex.artDeco.emissiveMap}
          emissiveIntensity={0.28}
          metalness={0.24}
        />
      </mesh>
      <mesh position={[0, 0.36 + h1 + h2 + h3 / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[bp.w * 0.54, h3, bp.d * 0.54]} />
        <meshStandardMaterial
          color="#F0E9DA"
          map={tex.modernGlass.map}
          roughnessMap={tex.modernGlass.roughnessMap}
          emissive="#FFE5B2"
          emissiveMap={tex.modernGlass.emissiveMap}
          emissiveIntensity={0.34}
          metalness={0.34}
        />
      </mesh>
      <mesh position={[0, 0.36 + bp.h + 0.19, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[Math.min(bp.w, bp.d) * 0.34, 0.42, 4]} />
        <meshStandardMaterial color="#DAE2EB" roughness={0.28} metalness={0.62} />
      </mesh>
      {bp.hasSpire && (
        <mesh position={[0, 0.36 + bp.h + 0.56, 0]} castShadow>
          <cylinderGeometry args={[0.015, 0.032, 0.56, 6]} />
          <meshStandardMaterial color="#F1F5F9" roughness={0.2} metalness={0.85} />
        </mesh>
      )}
    </group>
  );
}

export function InnerSkylineTowersV2() {
  return (
    <group name="InnerSkylineTowersV2">
      {INNER_TOWERS.map((bp) => (
        <ArchitecturalTower key={bp.id} bp={bp} />
      ))}
    </group>
  );
}
