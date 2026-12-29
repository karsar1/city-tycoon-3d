import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getWorldTexturesV2 } from '../materials/pbrTextures';

interface MistSpec {
  baseX: number;
  y: number;
  baseZ: number;
  scaleX: number;
  scaleY: number;
  opacity: number;
  speed: number;
  phase: number;
}

/**
 * Ultra-subtle far-horizon golden atmospheric mist wisps kept strictly far outside
 * the presentation pedestal (r > 42) so the board surroundings stay crisp and uncluttered.
 */
const HORIZON_MIST: MistSpec[] = [
  { baseX: -38, y: 8.5, baseZ: -44, scaleX: 28, scaleY: 14, opacity: 0.18, speed: 0.06, phase: 0.4 },
  { baseX: 40, y: 9.2, baseZ: -42, scaleX: 30, scaleY: 15, opacity: 0.2, speed: 0.05, phase: 2.1 },
  { baseX: 46, y: 7.8, baseZ: 18, scaleX: 24, scaleY: 12, opacity: 0.14, speed: 0.055, phase: 4.0 },
];

export function AtmosphericCloudsV2() {
  const tex = useMemo(() => getWorldTexturesV2(), []);
  const refs = useRef<Array<THREE.Mesh | null>>([]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    refs.current.forEach((mesh, i) => {
      if (!mesh) return;
      const c = HORIZON_MIST[i];
      mesh.position.x = c.baseX + Math.sin(t * c.speed + c.phase) * 2.2;
      mesh.position.z = c.baseZ + Math.cos(t * c.speed * 0.7 + c.phase) * 1.1;
    });
  });

  return (
    <group name="AtmosphericCloudsV2">
      {HORIZON_MIST.map((c, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            refs.current[idx] = el;
          }}
          position={[c.baseX, c.y, c.baseZ]}
          rotation={[-Math.PI / 2, 0, idx * 0.9]}
          renderOrder={4}
        >
          <planeGeometry args={[c.scaleX, c.scaleY]} />
          <meshBasicMaterial
            map={tex.cloudPuffMap}
            color="#FFF6EA"
            transparent
            opacity={c.opacity}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}
