import { useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CITY_TOP_Y } from './boardLayout';

const MODEL_BASE = `${import.meta.env.BASE_URL}models/`;

/**
 * Matches Blender export in build_assets.py:
 * Three.js faces: +Y=1, -Y=6, +X=3, -X=4, +Z=2, -Z=5
 * Return Euler [rx, ry, rz] that rotates the requested value onto +Y (pointing straight up).
 */
function eulerForDieValue(value: number): [number, number, number] {
  switch (value) {
    case 1: return [0, 0, 0];
    case 2: return [-Math.PI / 2, 0, 0];
    case 3: return [0, 0, Math.PI / 2];
    case 4: return [0, 0, -Math.PI / 2];
    case 5: return [Math.PI / 2, 0, 0];
    case 6: return [Math.PI, 0, 0];
    default: return [0, 0, 0];
  }
}

interface Dice3DProps {
  values: [number, number];
  isRolling: boolean;
  rollTriggerId: number;
}

function SingleDie({
  value,
  restPos,
  isRolling,
  rollTriggerId,
  spinBias,
}: {
  value: number;
  restPos: [number, number, number];
  isRolling: boolean;
  rollTriggerId: number;
  spinBias: number;
}) {
  const { scene } = useGLTF(`${MODEL_BASE}dice.glb`);
  const cloned = useMemo(() => {
    const c = scene.clone(true);
    c.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    return c;
  }, [scene]);

  const ref = useRef<THREE.Group>(null);
  const animRef = useRef({ elapsed: 0, lastTrigger: -1 });
  const restEuler = useMemo(() => new THREE.Euler(...eulerForDieValue(value)), [value]);
  const restQuat = useMemo(() => new THREE.Quaternion().setFromEuler(restEuler), [restEuler]);

  useFrame((_, rawDelta) => {
    if (!ref.current) return;
    const dt = Math.min(rawDelta, 0.05);

    if (rollTriggerId !== animRef.current.lastTrigger) {
      animRef.current.lastTrigger = rollTriggerId;
      animRef.current.elapsed = 0;
    }

    if (isRolling) {
      animRef.current.elapsed += dt;
      const t = Math.min(1, animRef.current.elapsed / 0.82);
      // Controlled parabolic bounce settling squarely inside the inlaid dice tray
      const bounceH = Math.abs(Math.sin(t * Math.PI * 2.5)) * (1 - t) * 1.45;
      const driftX = (1 - t) * -0.58 * spinBias;
      const driftZ = (1 - t) * 0.42;
      ref.current.position.set(restPos[0] + driftX, restPos[1] + bounceH, restPos[2] + driftZ);

      ref.current.rotation.x += dt * (11.5 + spinBias * 2);
      ref.current.rotation.y += dt * (8.5 - spinBias * 1.5);
      ref.current.rotation.z += dt * (9.2 * spinBias);
    } else {
      const s = 1 - Math.exp(-12 * dt);
      ref.current.position.lerp(new THREE.Vector3(...restPos), s);
      ref.current.quaternion.slerp(restQuat, s);
    }
  });

  return (
    <group ref={ref} position={restPos} scale={0.44}>
      <primitive object={cloned} />
    </group>
  );
}

export function Dice3D({ values, isRolling, rollTriggerId }: Dice3DProps) {
  const trayZ = 3.85;
  const feltTopY = CITY_TOP_Y + 0.088;
  const dieCenterY = feltTopY + 0.22; // exact half-height of scaled 0.44 die

  return (
    <group name="DicePlaza">
      {/* Compact inlaid velvet dice tray resting on the open south promenade */}
      <mesh position={[0, CITY_TOP_Y + 0.074, trayZ]} receiveShadow>
        <boxGeometry args={[1.48, 0.028, 0.9]} />
        <meshStandardMaterial color="#1F7A56" roughness={0.92} />
      </mesh>
      <mesh position={[0, CITY_TOP_Y + 0.064, trayZ]} receiveShadow>
        <boxGeometry args={[1.6, 0.024, 1.02]} />
        <meshStandardMaterial color="#DFB44F" roughness={0.34} metalness={0.62} />
      </mesh>

      <SingleDie
        value={values[0]}
        restPos={[-0.35, dieCenterY, trayZ + 0.01]}
        isRolling={isRolling}
        rollTriggerId={rollTriggerId}
        spinBias={1}
      />
      <SingleDie
        value={values[1]}
        restPos={[0.35, dieCenterY, trayZ - 0.01]}
        isRolling={isRolling}
        rollTriggerId={rollTriggerId}
        spinBias={-1}
      />
    </group>
  );
}
