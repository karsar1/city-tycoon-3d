import { Suspense, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { TOKEN_DEFINITIONS, TokenId } from '../core/types';
import { applyTokenColorToScene } from './Tokens3D';

const MODEL_BASE = `${import.meta.env.BASE_URL}models/`;

function RotatingTurntableToken({ tokenId, color }: { tokenId: TokenId; color: string }) {
  const def = TOKEN_DEFINITIONS.find((t) => t.id === tokenId) ?? TOKEN_DEFINITIONS[0];
  const { scene } = useGLTF(`${MODEL_BASE}${def.modelFile}`);
  const cloned = useMemo(() => applyTokenColorToScene(scene, color), [scene, color]);
  const spinRef = useRef<THREE.Group>(null);

  // Center & normalize token smoothly on the studio turntable
  const { yOffset, fitScale } = useMemo(() => {
    const box = new THREE.Box3().setFromObject(cloned);
    const size = new THREE.Vector3();
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 0.5);
    const s = Math.min(1.38, 1.05 / maxDim);
    return { yOffset: -0.36, fitScale: s };
  }, [cloned]);

  useFrame((_, rawDelta) => {
    if (spinRef.current) {
      spinRef.current.rotation.y += Math.min(rawDelta, 0.05) * 0.95;
    }
  });

  return (
    <group ref={spinRef} position={[0, yOffset, 0]}>
      {/* Sculpted Collector Showcase Turntable Plinth */}
      <mesh position={[0, -0.028, 0]} receiveShadow>
        <cylinderGeometry args={[0.52, 0.56, 0.055, 40]} />
        <meshStandardMaterial color="#3A2718" roughness={0.38} metalness={0.15} />
      </mesh>
      <mesh position={[0, 0.002, 0]} receiveShadow>
        <cylinderGeometry args={[0.48, 0.49, 0.012, 40]} />
        <meshStandardMaterial color="#E5BD5B" roughness={0.24} metalness={0.82} />
      </mesh>
      {/* Actual 3D Blender Token Model */}
      <primitive object={cloned} scale={fitScale} />
    </group>
  );
}

function TurntableFallback() {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * 2.2;
  });
  return (
    <mesh ref={ref} position={[0, 0, 0]}>
      <torusGeometry args={[0.28, 0.035, 12, 32]} />
      <meshStandardMaterial color="#E5BD5B" roughness={0.3} metalness={0.75} />
    </mesh>
  );
}

interface TokenPreview3DProps {
  tokenId: TokenId;
  color: string;
  height?: number;
}

/**
 * Interactive 360-degree rotating 3D studio showcase for player token selection & customization.
 */
export function TokenPreview3D({ tokenId, color, height = 200 }: TokenPreview3DProps) {
  // Warm the GLTF cache for the whole token collection once the studio opens so switching is instant
  useEffect(() => {
    const preloadAll = () => {
      for (const t of TOKEN_DEFINITIONS) useGLTF.preload(`${MODEL_BASE}${t.modelFile}`);
    };
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number };
    if (typeof w.requestIdleCallback === 'function') {
      const id = w.requestIdleCallback(preloadAll);
      return () => {
        const cw = window as Window & { cancelIdleCallback?: (id: number) => void };
        cw.cancelIdleCallback?.(id);
      };
    }
    const tid = window.setTimeout(preloadAll, 120);
    return () => window.clearTimeout(tid);
  }, []);

  return (
    <div
      className="token-preview-stage"
      style={{ height }}
      aria-label="Interactive 3D token preview — drag to rotate 360 degrees"
    >
      <Canvas
        style={{ width: '100%', height: '100%', display: 'block' }}
        dpr={[1, 2]}
        camera={{ position: [0, 0.62, 1.92], fov: 35, near: 0.1, far: 20 }}
        gl={{
          antialias: true,
          alpha: true,
          preserveDrawingBuffer: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
      >
        <hemisphereLight args={['#FFFDF8', '#9C8B72', 0.85]} />
        <directionalLight position={[3.2, 4.8, 3.6]} intensity={1.9} color="#FFF3D6" />
        <directionalLight position={[-3.2, 2.4, -2.2]} intensity={0.75} color="#B8DEFF" />
        <directionalLight position={[0, 2.2, -3.5]} intensity={0.65} color="#FFE4B5" />

        <Suspense fallback={<TurntableFallback />}>
          <RotatingTurntableToken tokenId={tokenId} color={color} />
        </Suspense>

        <OrbitControls
          enablePan={false}
          enableZoom={false}
          minPolarAngle={0.45}
          maxPolarAngle={1.42}
        />
      </Canvas>
      <span className="token-preview-hint">360° Interactive 3D · Drag to Spin</span>
    </div>
  );
}
