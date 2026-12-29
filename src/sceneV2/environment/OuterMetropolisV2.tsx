import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getWorldTexturesV2 } from '../materials/pbrTextures';
import { BOARD_HALF, OUTER_GROUND_Y } from '../worldLayout';

function seededRand(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Luxury Architectural Presentation Platform supporting the 40-tile board:
 *  - Honed cream-travertine gallery promenade apron flush beneath the board plinth
 *  - Brushed champagne-brass inlay frames & subtle warm architectural cove reveal
 *  - Sculpted chamfered dark-walnut museum pedestal descending into a calm reflecting pool
 *  - Clean stone planter curbs seating the existing perimeter boulevard trees
 */
function LuxuryPresentationPlatform() {
  const tex = useMemo(() => getWorldTexturesV2(), []);

  // Chamfered architectural platform slabs built with rounded/beveled square corners
  const geoms = useMemo(() => {
    const makeChamferedSlab = (half: number, chamfer: number, height: number, bevel = 0.04) => {
      const s = new THREE.Shape();
      const h = half;
      const c = chamfer;
      s.moveTo(-h + c, -h);
      s.lineTo(h - c, -h);
      s.lineTo(h, -h + c);
      s.lineTo(h, h - c);
      s.lineTo(h - c, h);
      s.lineTo(-h + c, h);
      s.lineTo(-h, h - c);
      s.lineTo(-h, -h + c);
      s.closePath();

      const g = new THREE.ExtrudeGeometry(s, {
        depth: height,
        bevelEnabled: bevel > 0,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 2,
      });
      g.rotateX(-Math.PI / 2);
      return g;
    };

    return {
      // Top honed travertine promenade deck (top sits flush at OUTER_GROUND_Y = -0.32)
      travertineDeck: makeChamferedSlab(14.35, 0.85, 0.24, 0.035),
      // Recessed warm champagne-brass reveal collar beneath deck overhang
      brassReveal: makeChamferedSlab(14.22, 0.82, 0.06, 0.01),
      // Dark architectural walnut upper pedestal body
      walnutUpper: makeChamferedSlab(14.78, 0.96, 0.34, 0.05),
      // Brushed bronze-gold horizontal accent band wrapping the pedestal waist
      goldBelt: makeChamferedSlab(14.88, 0.98, 0.06, 0.015),
      // Flared dark slate-bronze museum base descending cleanly into the reflecting water
      slateBase: makeChamferedSlab(15.48, 1.12, 0.44, 0.06),
      // Subtle submerged architectural limestone shelf framing the reflection pool edge
      waterStep: makeChamferedSlab(16.25, 1.32, 0.14, 0.03),
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(geoms).forEach((g) => g.dispose());
    };
  }, [geoms]);

  // Sculpted pale stone planter curbs matching the exact perimeter tree positions (r = BOARD_HALF + 0.92)
  const planterPositions = useMemo(() => {
    const pts: Array<[number, number]> = [];
    const outerR = BOARD_HALF + 0.92;
    for (let p = -12.0; p <= 12.0; p += 1.48) {
      if (Math.abs(p) < 1.1) continue;
      pts.push([p, outerR]);
      pts.push([p, -outerR]);
      pts.push([outerR, p]);
      pts.push([-outerR, p]);
    }
    return pts;
  }, []);

  const planterRef = useRef<THREE.InstancedMesh>(null);
  const soilRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    if (planterRef.current && soilRef.current) {
      planterPositions.forEach(([x, z], i) => {
        dummy.position.set(x, OUTER_GROUND_Y + 0.045, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        planterRef.current!.setMatrixAt(i, dummy.matrix);

        dummy.position.set(x, OUTER_GROUND_Y + 0.075, z);
        dummy.updateMatrix();
        soilRef.current!.setMatrixAt(i, dummy.matrix);
      });
      planterRef.current.instanceMatrix.needsUpdate = true;
      soilRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [planterPositions]);

  // Subtle architectural corner brass bollards at the 4 chamfered corners of the gallery apron
  const cornerBollards: Array<[number, number]> = [
    [-13.75, -13.75],
    [13.75, -13.75],
    [-13.75, 13.75],
    [13.75, 13.75],
  ];

  const deckBottomY = OUTER_GROUND_Y - 0.275; // top face sits cleanly at OUTER_GROUND_Y

  return (
    <group name="LuxuryPresentationPlatform">
      {/* Honed warm travertine promenade apron directly supporting the board plinth */}
      <mesh geometry={geoms.travertineDeck} position={[0, deckBottomY, 0]} receiveShadow castShadow>
        <meshStandardMaterial
          map={tex.sidewalkMap}
          color="#DDD4C4"
          roughness={0.76}
          metalness={0.04}
        />
      </mesh>

      {/* Crisp flush brushed-brass border strip framing the travertine deck edge */}
      {[
        { pos: [0, OUTER_GROUND_Y + 0.008, 14.12] as [number, number, number], size: [26.8, 0.02, 0.07] as [number, number, number] },
        { pos: [0, OUTER_GROUND_Y + 0.008, -14.12] as [number, number, number], size: [26.8, 0.02, 0.07] as [number, number, number] },
        { pos: [14.12, OUTER_GROUND_Y + 0.008, 0] as [number, number, number], size: [0.07, 0.02, 26.8] as [number, number, number] },
        { pos: [-14.12, OUTER_GROUND_Y + 0.008, 0] as [number, number, number], size: [0.07, 0.02, 26.8] as [number, number, number] },
      ].map((b, idx) => (
        <mesh key={idx} position={b.pos} receiveShadow>
          <boxGeometry args={b.size} />
          <meshStandardMaterial color="#CCA85A" roughness={0.28} metalness={0.76} />
        </mesh>
      ))}

      {/* Subtle warm recessed gallery cove glow tucked underneath the travertine overhang */}
      <mesh geometry={geoms.brassReveal} position={[0, deckBottomY - 0.055, 0]}>
        <meshStandardMaterial
          color="#F7DCA0"
          emissive="#F2C46D"
          emissiveIntensity={0.62}
          roughness={0.35}
          metalness={0.3}
        />
      </mesh>

      {/* Sculpted dark espresso walnut architectural pedestal */}
      <mesh geometry={geoms.walnutUpper} position={[0, deckBottomY - 0.4, 0]} receiveShadow castShadow>
        <meshStandardMaterial color="#342C26" roughness={0.52} metalness={0.14} />
      </mesh>

      {/* Brushed champagne-gold architectural belt inlay around pedestal */}
      <mesh geometry={geoms.goldBelt} position={[0, deckBottomY - 0.44, 0]} receiveShadow>
        <meshStandardMaterial color="#C8A357" roughness={0.26} metalness={0.82} />
      </mesh>

      {/* Flared dark charcoal-bronze base stepping gently into the reflection basin */}
      <mesh geometry={geoms.slateBase} position={[0, deckBottomY - 0.86, 0]} receiveShadow castShadow>
        <meshStandardMaterial color="#272A30" roughness={0.64} metalness={0.18} />
      </mesh>

      {/* Submerged pale-stone architectural reflection pool step (adds crisp shallow water edge!) */}
      <mesh geometry={geoms.waterStep} position={[0, deckBottomY - 0.98, 0]} receiveShadow>
        <meshStandardMaterial color="#8E9AA3" roughness={0.78} metalness={0.05} />
      </mesh>

      {/* Sculpted stone planter boxes framing each perimeter boulevard tree */}
      <instancedMesh ref={planterRef} args={[undefined, undefined, planterPositions.length]} receiveShadow castShadow>
        <boxGeometry args={[0.62, 0.09, 0.62]} />
        <meshStandardMaterial color="#CFC5B4" roughness={0.78} />
      </instancedMesh>
      <instancedMesh ref={soilRef} args={[undefined, undefined, planterPositions.length]} receiveShadow>
        <boxGeometry args={[0.48, 0.04, 0.48]} />
        <meshStandardMaterial color="#4C5E3E" roughness={0.94} />
      </instancedMesh>

      {/* Four understated architectural brass corner light bollards */}
      {cornerBollards.map(([x, z], idx) => (
        <group key={idx} position={[x, OUTER_GROUND_Y, z]}>
          <mesh position={[0, 0.14, 0]} castShadow>
            <cylinderGeometry args={[0.075, 0.095, 0.28, 12]} />
            <meshStandardMaterial color="#3A332D" roughness={0.44} metalness={0.55} />
          </mesh>
          <mesh position={[0, 0.3, 0]}>
            <cylinderGeometry args={[0.068, 0.068, 0.07, 12]} />
            <meshStandardMaterial
              color="#FFF4D4"
              emissive="#FFD17A"
              emissiveIntensity={1.15}
              roughness={0.2}
            />
          </mesh>
          <mesh position={[0, 0.355, 0]} castShadow>
            <cylinderGeometry args={[0.088, 0.088, 0.04, 12]} />
            <meshStandardMaterial color="#CCA85A" roughness={0.28} metalness={0.8} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * Far-Distant Atmospheric Horizon Skyline Silhouette (r = 56..86):
 * Strictly pushed far into the sunlit golden mist so it NEVER clutters or competes
 * with the board in OVERVIEW mode, while adding graceful architectural depth and scale
 * when orbiting low in CITY_VIEW or ISOMETRIC modes!
 */
function DistantHorizonSilhouette() {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  const towers = useMemo(() => {
    const rand = seededRand(51923);
    const list: Array<{ x: number; z: number; w: number; d: number; h: number; rotY: number; tint: string }> = [];
    // Soft muted sunlit-mist architectural silhouette tones (no harsh window grids!)
    const tints = ['#B8B4AE', '#C4BEB5', '#AAAAB0', '#BEB9B1', '#B2B5BC'];

    // Three delicate, low-profile far-horizon skyline clusters (never cropped in City View!)
    const arcs = [
      { aStart: -Math.PI * 0.86, aEnd: -Math.PI * 0.56, count: 26, rMin: 80, rMax: 100, hScale: 0.52 },
      { aStart: -Math.PI * 0.44, aEnd: -Math.PI * 0.06, count: 34, rMin: 78, rMax: 102, hScale: 0.62 },
      { aStart: Math.PI * 0.04, aEnd: Math.PI * 0.24, count: 16, rMin: 82, rMax: 104, hScale: 0.45 },
    ];

    for (const arc of arcs) {
      for (let i = 0; i < arc.count; i++) {
        const u = i / Math.max(1, arc.count - 1);
        const angle = arc.aStart + (arc.aEnd - arc.aStart) * u + (rand() - 0.5) * 0.025;
        const r = arc.rMin + rand() * (arc.rMax - arc.rMin);
        const x = Math.cos(angle) * r;
        const z = Math.sin(angle) * r;
        // Gentle graceful skyline curve completely visible below the golden sky horizon
        const envelope = Math.sin(u * Math.PI);
        const h = (1.6 + envelope * 5.2 + rand() * 2.6) * arc.hScale;
        const w = 1.2 + rand() * 1.4;
        const d = 1.2 + rand() * 1.4;
        list.push({
          x,
          z,
          w,
          d,
          h,
          rotY: rand() * Math.PI * 0.5,
          tint: tints[Math.floor(rand() * tints.length)],
        });
      }
    }
    return list;
  }, []);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    if (!meshRef.current) return;
    towers.forEach((t, i) => {
      dummy.position.set(t.x, -1.25 + t.h / 2, t.z);
      dummy.scale.set(t.w, t.h, t.d);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.updateMatrix();
      meshRef.current!.setMatrixAt(i, dummy.matrix);
      color.set(t.tint);
      meshRef.current!.setColorAt(i, color);
    });
    meshRef.current.instanceMatrix.needsUpdate = true;
    if (meshRef.current.instanceColor) meshRef.current.instanceColor.needsUpdate = true;
  }, [towers]);

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, towers.length]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial roughness={0.88} metalness={0.08} />
    </instancedMesh>
  );
}

/**
 * Premium Gallery & Reflecting-Basin Presentation Environment surrounding the board.
 * Intentional negative space around all four sides makes the 40-tile porcelain board
 * and its inner living metropolis stand out effortlessly as the unmistakable centerpiece.
 */
export function OuterMetropolisV2() {
  const tex = useMemo(() => getWorldTexturesV2(), []);

  const basinNormal = useMemo(() => {
    const clone = tex.waterNormalMap.clone();
    clone.wrapS = clone.wrapT = THREE.RepeatWrapping;
    clone.repeat.set(24, 24);
    clone.needsUpdate = true;
    return clone;
  }, [tex]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    basinNormal.offset.set(t * 0.008, -t * 0.006);
  });

  return (
    <group name="LuxuryPresentationEnvironmentV2">
      {/* Luxury multi-tiered travertine, dark walnut & brushed-brass presentation platform */}
      <LuxuryPresentationPlatform />

      {/* Subtle architectural dark-slate basin bed beneath water for rich depth */}
      <mesh position={[0, -1.42, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[145, 72]} />
        <meshStandardMaterial color="#182C3C" roughness={0.95} />
      </mesh>

      {/* Expansive serene sunlit architectural reflecting water surrounding the pedestal */}
      <mesh position={[0, -1.14, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[145, 72]} />
        <meshStandardMaterial
          color="#2B4B64"
          emissive="#102536"
          emissiveIntensity={0.2}
          normalMap={basinNormal}
          normalScale={new THREE.Vector2(0.14, 0.14)}
          roughness={0.16}
          metalness={0.36}
        />
      </mesh>

      {/* Subtle distant coastal shoreline shelf far out in golden mist */}
      <mesh position={[0, -1.09, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[76, 118, 72]} />
        <meshStandardMaterial color="#ABA59B" roughness={0.94} />
      </mesh>

      {/* Tasteful far-distant misty city skyline silhouette (only visible at low angles) */}
      <DistantHorizonSilhouette />
    </group>
  );
}
