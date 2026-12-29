import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getWorldTexturesV2 } from '../materials/pbrTextures';
import { CITY_SIDEWALK_Y, LAGOON_WATER_Y } from '../worldLayout';

/**
 * Exact parcel footprints for the 3 major inner-city district landmarks,
 * strictly seated inside their designated masterplan blocks:
 *  - NW-West (B1): Grand Oval Sports Stadium (grid-aligned, generous park buffer)
 *  - SW-South (B7): Botanical Recreation Lagoon, Fountain Jet & Waterfront Sail Pavilion
 *  - SE-South (B9): City General Hospital with Medical Cross Canopy & Emergency Helipad ('H')
 */
export const LANDMARK_FOOTPRINTS = {
  stadium: { blockId: 'B1_NW_STADIUM_RES', x: -5.6, z: -5.3, rx: 1.85, rz: 1.36, rotY: 0 },
  lagoon: { blockId: 'B7_SW_RECREATION', x: -5.18, z: 6.1, rx: 1.98, rz: 1.32 },
  hospital: { blockId: 'B9_SE_HOSPITAL_COMMERCIAL', x: 4.38, z: 6.1, w: 2.66, d: 2.26 },
} as const;

function OvalSportsStadium() {
  const tex = useMemo(() => getWorldTexturesV2(), []);

  const { bowlOuter, canopyRing, seatingTier, ribs } = useMemo(() => {
    const rx = 1.72;
    const rz = 1.24;
    const makeOvalRing = (outerScale: number, innerScale: number, depth: number) => {
      const shape = new THREE.Shape();
      const segs = 48;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const x = Math.cos(a) * rx * outerScale;
        const y = Math.sin(a) * rz * outerScale;
        if (i === 0) shape.moveTo(x, y);
        else shape.lineTo(x, y);
      }
      const hole = new THREE.Path();
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const x = Math.cos(a) * rx * innerScale;
        const y = Math.sin(a) * rz * innerScale;
        if (i === 0) hole.moveTo(x, y);
        else hole.lineTo(x, y);
      }
      shape.holes.push(hole);
      const geom = new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelThickness: 0.028,
        bevelSize: 0.028,
        bevelSegments: 2,
      });
      geom.rotateX(-Math.PI / 2);
      return geom;
    };

    const ribList = Array.from({ length: 28 }, (_, i) => {
      const a = (i / 28) * Math.PI * 2;
      return {
        x: Math.cos(a) * (rx * 0.99),
        z: Math.sin(a) * (rz * 0.99),
        rotY: -a,
      };
    });

    return {
      bowlOuter: makeOvalRing(1.0, 0.72, 0.64),
      seatingTier: makeOvalRing(0.82, 0.63, 0.32),
      canopyRing: makeOvalRing(1.04, 0.69, 0.1),
      ribs: ribList,
    };
  }, []);

  const st = LANDMARK_FOOTPRINTS.stadium;

  return (
    <group name="GrandOvalStadium" position={[st.x, CITY_SIDEWALK_Y + 0.044, st.z]} rotation={[0, st.rotY, 0]}>
      {/* Grid-aligned oval paved concourse apron */}
      <mesh position={[0, 0.02, 0]} scale={[1.0, 1, 0.735]} receiveShadow>
        <cylinderGeometry args={[1.82, 1.86, 0.05, 48]} />
        <meshStandardMaterial color="#DBD2C2" roughness={0.82} />
      </mesh>
      <mesh geometry={bowlOuter} position={[0, 0.048, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#D8D2C8" roughness={0.68} metalness={0.08} />
      </mesh>
      <mesh geometry={seatingTier} position={[0, 0.13, 0]} receiveShadow>
        <meshStandardMaterial color="#9CA3AF" roughness={0.78} />
      </mesh>
      <mesh geometry={canopyRing} position={[0, 0.69, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#F4F1EA" roughness={0.44} metalness={0.18} />
      </mesh>
      {ribs.map((r, i) => (
        <mesh key={i} position={[r.x, 0.39, r.z]} rotation={[0, r.rotY, 0]} castShadow>
          <boxGeometry args={[0.09, 0.68, 0.05]} />
          <meshStandardMaterial color="#EDE8DE" roughness={0.5} metalness={0.22} />
        </mesh>
      ))}
      <mesh position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[2.12, 1.48]} />
        <meshStandardMaterial map={tex.stadiumPitchMap} roughness={0.86} />
      </mesh>
      {[
        [-1.15, -0.78],
        [1.15, -0.78],
        [-1.15, 0.78],
        [1.15, 0.78],
      ].map(([x, z], i) => (
        <group key={i} position={[x, 0.8, z]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.022, 0.032, 0.38, 6]} />
            <meshStandardMaterial color="#B8C2CC" roughness={0.35} metalness={0.65} />
          </mesh>
          <mesh position={[0, 0.22, 0]}>
            <boxGeometry args={[0.13, 0.055, 0.075]} />
            <meshStandardMaterial color="#FFFDF5" emissive="#FFE4A3" emissiveIntensity={1.0} roughness={0.2} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function CrescentLagoonAndPavilion() {
  const tex = useMemo(() => getWorldTexturesV2(), []);
  const boatRefs = useRef<Array<THREE.Group | null>>([]);
  const sprayRef = useRef<THREE.Mesh>(null);
  const lag = LANDMARK_FOOTPRINTS.lagoon;

  const lagoonWaterNormal = useMemo(() => {
    const clone = tex.waterNormalMap.clone();
    clone.wrapS = clone.wrapT = THREE.RepeatWrapping;
    clone.repeat.set(3.5, 3.5);
    clone.needsUpdate = true;
    return clone;
  }, [tex]);

  // Organic curved botanical lake sized precisely inside B7_SW_RECREATION curbed park lawn
  const { waterGeom, quayGeom } = useMemo(() => {
    const makeLagoonShape = (scale: number) => {
      const s = new THREE.Shape();
      const pts: Array<[number, number]> = [
        [-1.78, 0.4],
        [-1.18, 1.05],
        [-0.05, 1.16],
        [1.02, 0.84],
        [1.68, 0.12],
        [1.56, -0.72],
        [0.82, -1.12],
        [-0.3, -1.16],
        [-1.28, -0.84],
        [-1.85, -0.24],
      ].map(([x, y]) => [x * scale, y * scale]);

      const curve = new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y)));
      const sampled = curve.getPoints(48);
      s.moveTo(sampled[0].x, sampled[0].y);
      for (let i = 1; i < sampled.length; i++) s.lineTo(sampled[i].x, sampled[i].y);
      s.closePath();
      return s;
    };

    const wShape = makeLagoonShape(1.0);
    const wGeom = new THREE.ShapeGeometry(wShape, 36);
    wGeom.rotateX(-Math.PI / 2);

    const outerQuay = makeLagoonShape(1.09);
    const innerHole = makeLagoonShape(0.985);
    outerQuay.holes.push(innerHole);
    const qGeom = new THREE.ExtrudeGeometry(outerQuay, {
      depth: 0.13,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.018,
      bevelSegments: 2,
    });
    qGeom.rotateX(-Math.PI / 2);

    return { waterGeom: wGeom, quayGeom: qGeom };
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    lagoonWaterNormal.offset.set(t * 0.022, t * 0.016);
    boatRefs.current.forEach((b, i) => {
      if (!b) return;
      b.position.y = LAGOON_WATER_Y + 0.2 + Math.sin(t * 1.6 + i * 2.1) * 0.012;
      b.rotation.z = Math.sin(t * 1.3 + i * 1.7) * 0.045;
    });
    if (sprayRef.current) {
      const s = 0.92 + Math.sin(t * 4.5) * 0.12;
      sprayRef.current.scale.set(1, s, 1);
    }
  });

  const boats: Array<{ pos: [number, number, number]; rot: number; scale: number }> = [
    { pos: [lag.x + 0.35, LAGOON_WATER_Y + 0.2, lag.z - 0.35], rot: 0.55, scale: 0.92 },
    { pos: [lag.x + 0.95, LAGOON_WATER_Y + 0.2, lag.z + 0.35], rot: -0.9, scale: 0.8 },
  ];

  return (
    <group name="CrescentLagoonAndPavilion">
      {/* Recessed dark lagoon basin floor */}
      <mesh geometry={waterGeom} position={[lag.x, CITY_SIDEWALK_Y + 0.048, lag.z]}>
        <meshStandardMaterial color="#143247" roughness={0.9} />
      </mesh>
      {/* Shimmering turquoise animated lagoon water */}
      <mesh geometry={waterGeom} position={[lag.x, CITY_SIDEWALK_Y + 0.082, lag.z]} receiveShadow>
        <meshStandardMaterial
          color="#28648A"
          emissive="#10324A"
          emissiveIntensity={0.24}
          normalMap={lagoonWaterNormal}
          normalScale={new THREE.Vector2(0.55, 0.55)}
          roughness={0.1}
          metalness={0.42}
        />
      </mesh>
      {/* Pale limestone lake embankment rim */}
      <mesh geometry={quayGeom} position={[lag.x, CITY_SIDEWALK_Y + 0.025, lag.z]} castShadow receiveShadow>
        <meshStandardMaterial color="#E6DEC9" roughness={0.72} />
      </mesh>

      {/* Ornamental park lake fountain jet */}
      <group position={[lag.x + 0.35, CITY_SIDEWALK_Y + 0.086, lag.z + 0.05]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.14, 0.24, 24]} />
          <meshBasicMaterial color="#BEE8FF" transparent opacity={0.55} />
        </mesh>
        <mesh ref={sprayRef} position={[0, 0.22, 0]}>
          <coneGeometry args={[0.1, 0.44, 12]} />
          <meshStandardMaterial color="#E0F4FF" transparent opacity={0.72} roughness={0.15} />
        </mesh>
      </group>

      {boats.map((b, idx) => (
        <group
          key={idx}
          ref={(el) => {
            boatRefs.current[idx] = el;
          }}
          position={b.pos}
          rotation={[0, b.rot, 0]}
          scale={b.scale}
        >
          <mesh castShadow>
            <boxGeometry args={[0.11, 0.055, 0.28]} />
            <meshStandardMaterial color="#F8FAFC" roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.13, -0.02]} castShadow>
            <coneGeometry args={[0.085, 0.23, 3]} />
            <meshStandardMaterial color="#FFFDF7" roughness={0.55} />
          </mesh>
        </group>
      ))}

      {/* Sculptural White Waterfront Sail Pavilion on SW shore promontory */}
      <group position={[lag.x - 0.85, CITY_SIDEWALK_Y + 0.09, lag.z + 0.5]} rotation={[0, 0.65, 0]}>
        <mesh position={[0, 0.05, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.56, 0.62, 0.11, 24]} />
          <meshStandardMaterial color="#E4DCCB" roughness={0.68} />
        </mesh>
        {[0, 0.55, 1.1, 1.65, 2.2, 2.75].map((a, i) => (
          <mesh
            key={i}
            position={[Math.cos(a) * 0.19, 0.48, Math.sin(a) * 0.19]}
            rotation={[0, -a, 0.24]}
            castShadow
          >
            <boxGeometry args={[0.04, 0.96, 0.04]} />
            <meshStandardMaterial color="#F1EFEA" roughness={0.36} metalness={0.28} />
          </mesh>
        ))}
        <mesh position={[0, 0.4, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.32, 0.028, 10, 28]} />
          <meshStandardMaterial color="#F8F6F0" roughness={0.34} metalness={0.24} />
        </mesh>
        <mesh position={[0, 0.72, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.2, 0.024, 10, 24]} />
          <meshStandardMaterial color="#F8F6F0" roughness={0.32} metalness={0.28} />
        </mesh>
        <mesh position={[0, 0.5, 0]} castShadow>
          <coneGeometry args={[0.17, 0.98, 12]} />
          <meshStandardMaterial
            color="#E8EEF4"
            emissive="#FFE4B5"
            emissiveIntensity={0.38}
            roughness={0.28}
            metalness={0.35}
          />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Iconic City General Hospital Landmark inside `B9_SE_HOSPITAL_COMMERCIAL`:
 * Crisp architectural white-limestone & glazed medical hall with a recognizable
 * crimson medical cross ('+') facade emblem, entrance portico, and rooftop Emergency Helipad ('H').
 */
function CityGeneralHospital() {
  const tex = useMemo(() => getWorldTexturesV2(), []);
  const h = LANDMARK_FOOTPRINTS.hospital;

  return (
    <group name="CityGeneralHospital" position={[h.x, CITY_SIDEWALK_Y + 0.046, h.z]}>
      {/* Stepped pale stone hospital podium terrace (2.66 x 2.26) */}
      <mesh position={[0, 0.08, 0]} castShadow receiveShadow>
        <boxGeometry args={[h.w, 0.16, h.d]} />
        <meshStandardMaterial color="#E6DEC9" roughness={0.74} />
      </mesh>

      {/* Main sunlit ivory-limestone & glazed hospital building */}
      <mesh position={[0, 0.92, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.38, 1.52, 1.98]} />
        <meshStandardMaterial
          color="#F3EFE6"
          map={tex.neoclassical.map}
          roughnessMap={tex.neoclassical.roughnessMap}
          bumpMap={tex.neoclassical.bumpMap}
          bumpScale={0.025}
          emissive="#FFDC9E"
          emissiveMap={tex.neoclassical.emissiveMap}
          emissiveIntensity={0.2}
          metalness={0.08}
        />
      </mesh>

      {/* Four crisp white architectural corner piers */}
      {[
        [-1.12, -0.92],
        [1.12, -0.92],
        [-1.12, 0.92],
        [1.12, 0.92],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.94, z]} castShadow receiveShadow>
          <boxGeometry args={[0.32, 1.58, 0.32]} />
          <meshStandardMaterial color="#EAE3D4" roughness={0.68} />
        </mesh>
      ))}

      {/* South entrance medical colonnade & canopy */}
      {[-0.56, -0.34, -0.11, 0.11, 0.34, 0.56].map((x, i) => (
        <mesh key={i} position={[x, 0.82, 1.04]} castShadow>
          <cylinderGeometry args={[0.048, 0.055, 1.32, 10]} />
          <meshStandardMaterial color="#F2ECE0" roughness={0.6} />
        </mesh>
      ))}
      <mesh position={[0, 1.56, 1.03]} castShadow>
        <boxGeometry args={[1.4, 0.16, 0.3]} />
        <meshStandardMaterial color="#EDE6D7" roughness={0.64} />
      </mesh>

      {/* Bold Iconic Red Medical Cross ('+') Emblem on both South & North facades */}
      {[1.19, -1.0].map((fz, i) => (
        <group key={i} position={[0, 1.24, fz]}>
          <mesh>
            <boxGeometry args={[0.42, 0.42, 0.03]} />
            <meshStandardMaterial color="#FAF8F3" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0, i === 0 ? 0.02 : -0.02]}>
            <boxGeometry args={[0.28, 0.095, 0.025]} />
            <meshStandardMaterial color="#D62828" emissive="#B91C1C" emissiveIntensity={0.35} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0, i === 0 ? 0.02 : -0.02]}>
            <boxGeometry args={[0.095, 0.28, 0.025]} />
            <meshStandardMaterial color="#D62828" emissive="#B91C1C" emissiveIntensity={0.35} roughness={0.3} />
          </mesh>
        </group>
      ))}

      {/* Projecting classical rooftop cornice */}
      <mesh position={[0, 1.73, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.52, 0.13, 2.12]} />
        <meshStandardMaterial color="#ECE5D6" roughness={0.64} />
      </mesh>

      {/* Architectural dark-slate penthouse crown */}
      <mesh position={[0, 1.96, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.22, 0.34, 1.84]} />
        <meshStandardMaterial color="#424B57" roughness={0.66} metalness={0.18} />
      </mesh>

      {/* Raised crisp Rooftop Emergency Helipad ('H') */}
      <mesh position={[0, 2.15, 0]} receiveShadow castShadow>
        <boxGeometry args={[1.76, 0.06, 1.6]} />
        <meshStandardMaterial color="#363D47" roughness={0.74} />
      </mesh>
      <mesh position={[0, 2.186, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[1.48, 1.48]} />
        <meshStandardMaterial map={tex.helipadMap} roughness={0.7} metalness={0.08} />
      </mesh>
    </group>
  );
}

export function HeroLandmarksV2() {
  return (
    <group name="HeroLandmarksV2">
      <OvalSportsStadium />
      <CrescentLagoonAndPavilion />
      <CityGeneralHospital />
    </group>
  );
}
