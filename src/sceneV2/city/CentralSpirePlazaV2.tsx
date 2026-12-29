import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getWorldTexturesV2 } from '../materials/pbrTextures';
import { CITY_ROAD_Y, PLAZA_MOAT_Y, PLAZA_RING_Y } from '../worldLayout';

/**
 * Centerpiece of the entire 3D world ([0, 0]):
 *  - Grand concentric circular roundabout park ring with trimmed grass & limestone paths
 *  - Illuminated cerulean circular reflecting pool / fountain moat with subtle animated ripples
 *  - Iconic multi-tiered Neo-Deco / Modern-Classic Supertall Monumental Spire rising majestically
 *    with stepped limestone-and-glass tiers, silver architectural fins, warm lit lantern crown,
 *    and slender needle pinnacle matching the attached reference!
 */
export function CentralSpirePlazaV2() {
  const tex = useMemo(() => getWorldTexturesV2(), []);
  const waterMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const beaconRef = useRef<THREE.Mesh>(null);

  const spireWaterNormal = useMemo(() => {
    const clone = tex.waterNormalMap.clone();
    clone.wrapS = clone.wrapT = THREE.RepeatWrapping;
    clone.repeat.set(3, 3);
    clone.needsUpdate = true;
    return clone;
  }, [tex]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    spireWaterNormal.offset.set(t * 0.035, -t * 0.028);
    if (beaconRef.current) {
      const mat = beaconRef.current.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 1.2 + Math.sin(t * 2.4) * 0.35;
    }
  });

  // 8 radial colonnade columns around spire podium & 12 fountain jets around moat
  const columns = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return { x: Math.cos(a) * 0.68, z: Math.sin(a) * 0.68, a };
      }),
    []
  );

  const fins = useMemo(
    () =>
      Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2),
    []
  );

  return (
    <group name="CentralSpirePlazaV2">
      {/* Outer roundabout limestone curb & landscaped green park ring (exact r = 2.08 inside r=2.10 road edge) */}
      <mesh position={[0, (CITY_ROAD_Y + PLAZA_RING_Y) / 2, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[2.06, 2.1, PLAZA_RING_Y - CITY_ROAD_Y, 56]} />
        <meshStandardMaterial color="#DDD4C3" roughness={0.76} />
      </mesh>
      <mesh position={[0, PLAZA_RING_Y + 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <ringGeometry args={[1.38, 1.94, 56]} />
        <meshStandardMaterial map={tex.parkGrassMap} roughness={0.9} />
      </mesh>

      {/* Pale marble fountain rim */}
      <mesh position={[0, PLAZA_RING_Y + 0.06, 0]} rotation={[Math.PI / 2, 0, 0]} receiveShadow castShadow>
        <torusGeometry args={[1.34, 0.07, 12, 56]} />
        <meshStandardMaterial color="#EAE3D4" roughness={0.52} metalness={0.08} />
      </mesh>

      {/* Illuminated turquoise-cerulean circular fountain reflecting pool */}
      <mesh position={[0, PLAZA_MOAT_Y + 0.09, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[1.31, 48]} />
        <meshStandardMaterial
          ref={waterMatRef}
          color="#3A8FC2"
          emissive="#1C5B85"
          emissiveIntensity={0.35}
          normalMap={spireWaterNormal}
          normalScale={new THREE.Vector2(0.35, 0.35)}
          roughness={0.14}
          metalness={0.28}
        />
      </mesh>

      {/* Subtle illuminated turquoise fountain ring inside pool */}
      <mesh position={[0, PLAZA_MOAT_Y + 0.11, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.92, 1.02, 48]} />
        <meshBasicMaterial color="#9CE4FF" transparent opacity={0.48} />
      </mesh>

      {/* 4 miniature limestone pedestrian bridges crossing the fountain moat on cardinal axes */}
      {[0, Math.PI / 2, Math.PI, Math.PI * 1.5].map((rot, idx) => (
        <mesh
          key={idx}
          position={[Math.sin(rot) * 1.12, PLAZA_RING_Y + 0.03, Math.cos(rot) * 1.12]}
          rotation={[0, rot, 0]}
          receiveShadow
          castShadow
        >
          <boxGeometry args={[0.3, 0.07, 0.56]} />
          <meshStandardMaterial color="#DDD4C3" roughness={0.72} />
        </mesh>
      ))}

      {/* === THE GRAND MONUMENTAL SPIRE === */}
      <group position={[0, PLAZA_RING_Y, 0]}>
        {/* Stepped octagonal limestone plinth */}
        <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.84, 0.94, 0.36, 8]} />
          <meshStandardMaterial color="#D8CEBC" roughness={0.68} metalness={0.08} />
        </mesh>
        <mesh position={[0, 0.44, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.76, 0.82, 0.2, 8]} />
          <meshStandardMaterial color="#E6DEC9" roughness={0.62} metalness={0.1} />
        </mesh>

        {/* Classical podium colonnade columns */}
        {columns.map((c, idx) => (
          <mesh key={idx} position={[c.x, 0.84, c.z]} castShadow>
            <cylinderGeometry args={[0.042, 0.048, 0.62, 8]} />
            <meshStandardMaterial color="#EDE5D4" roughness={0.55} />
          </mesh>
        ))}

        {/* Tier 1: Wide faceted limestone & illuminated curtain-wall base shaft */}
        <mesh position={[0, 1.55, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.58, 0.68, 1.8, 8]} />
          <meshStandardMaterial
            map={tex.artDeco.map}
            roughnessMap={tex.artDeco.roughnessMap}
            bumpMap={tex.artDeco.bumpMap}
            bumpScale={0.04}
            emissive="#FFDC9E"
            emissiveMap={tex.artDeco.emissiveMap}
            emissiveIntensity={0.28}
            metalness={0.28}
          />
        </mesh>
        {/* Tier 1 stone cornice collar */}
        <mesh position={[0, 2.46, 0]} castShadow>
          <cylinderGeometry args={[0.62, 0.62, 0.1, 8]} />
          <meshStandardMaterial color="#E6DEC9" roughness={0.52} metalness={0.16} />
        </mesh>

        {/* Tier 2: Mid tapered glazed skyscraper shaft */}
        <mesh position={[0, 3.42, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.42, 0.54, 1.85, 8]} />
          <meshStandardMaterial
            map={tex.modernGlass.map}
            roughnessMap={tex.modernGlass.roughnessMap}
            bumpMap={tex.modernGlass.bumpMap}
            bumpScale={0.03}
            emissive="#FFDC9E"
            emissiveMap={tex.modernGlass.emissiveMap}
            emissiveIntensity={0.32}
            metalness={0.42}
          />
        </mesh>
        {/* Tier 2 metallic setback cornice */}
        <mesh position={[0, 4.35, 0]} castShadow>
          <cylinderGeometry args={[0.46, 0.46, 0.09, 8]} />
          <meshStandardMaterial color="#CFD8E3" roughness={0.34} metalness={0.62} />
        </mesh>

        {/* Tier 3: Upper Art-Deco observation tower */}
        <mesh position={[0, 5.05, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.26, 0.38, 1.32, 8]} />
          <meshStandardMaterial
            map={tex.modernGlass.map}
            roughnessMap={tex.modernGlass.roughnessMap}
            emissive="#FFE1A8"
            emissiveMap={tex.modernGlass.emissiveMap}
            emissiveIntensity={0.38}
            metalness={0.48}
          />
        </mesh>

        {/* 8 sleek vertical architectural limestone/steel buttress ribs */}
        {fins.map((a, idx) => (
          <mesh
            key={idx}
            position={[Math.cos(a) * 0.48, 2.75, Math.sin(a) * 0.48]}
            rotation={[0, -a, 0]}
            castShadow
          >
            <boxGeometry args={[0.075, 4.2, 0.075]} />
            <meshStandardMaterial color="#DDD6C7" roughness={0.42} metalness={0.35} />
          </mesh>
        ))}

        {/* Illuminated Crown Observation Lantern */}
        <mesh position={[0, 5.88, 0]} castShadow>
          <cylinderGeometry args={[0.16, 0.24, 0.42, 8]} />
          <meshStandardMaterial
            color="#FFF2CC"
            emissive="#FFD479"
            emissiveIntensity={1.1}
            roughness={0.22}
            metalness={0.3}
          />
        </mesh>

        {/* Tapered Silver-Chrome Art-Deco Spire Cone */}
        <mesh position={[0, 6.52, 0]} castShadow>
          <coneGeometry args={[0.17, 0.92, 8]} />
          <meshStandardMaterial color="#DCE5EE" roughness={0.22} metalness={0.82} />
        </mesh>

        {/* Needle Pinnacle + Soft Golden Beacon */}
        <mesh position={[0, 7.22, 0]} castShadow>
          <cylinderGeometry args={[0.014, 0.032, 0.72, 8]} />
          <meshStandardMaterial color="#F1F5F9" roughness={0.18} metalness={0.9} />
        </mesh>
        <mesh ref={beaconRef} position={[0, 7.6, 0]}>
          <sphereGeometry args={[0.055, 12, 12]} />
          <meshStandardMaterial
            color="#FFF4CC"
            emissive="#FFCF66"
            emissiveIntensity={1.3}
            roughness={0.15}
          />
        </mesh>
      </group>
    </group>
  );
}
