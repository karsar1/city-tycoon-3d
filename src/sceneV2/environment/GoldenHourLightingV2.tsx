import { useEffect, useMemo } from 'react';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { GraphicsQuality } from '../../storage/settingsStore';
import { CITY_SIDEWALK_Y } from '../worldLayout';

interface GoldenHourLightingV2Props {
  quality: GraphicsQuality;
}

/**
 * Custom GLSL Golden-Hour Sky Dome matching the warm sunrise/sunset glow in the reference:
 * rich golden-apricot horizon radiating softly from the upper-right (+X, -Z) into a crisp
 * sunlit slate-blue zenith.
 */
function GoldenHourSkyDome() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          zenithColor: { value: new THREE.Color('#6F8FB5') },
          midColor: { value: new THREE.Color('#D4B699') },
          horizonColor: { value: new THREE.Color('#F7C98E') },
          sunDir: { value: new THREE.Vector3(24, 15, -20).normalize() },
        },
        vertexShader: `
          varying vec3 vWorld;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorld = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform vec3 zenithColor;
          uniform vec3 midColor;
          uniform vec3 horizonColor;
          uniform vec3 sunDir;
          varying vec3 vWorld;
          void main() {
            vec3 dir = normalize(vWorld);
            float h = clamp(dir.y, -0.1, 1.0);
            vec3 col = mix(horizonColor, midColor, smoothstep(-0.04, 0.24, h));
            col = mix(col, zenithColor, smoothstep(0.24, 0.72, h));
            float sunDot = max(dot(dir, sunDir), 0.0);
            col += vec3(1.0, 0.74, 0.42) * pow(sunDot, 7.0) * 0.65;
            col += vec3(1.0, 0.94, 0.80) * pow(sunDot, 48.0) * 0.95;
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      }),
    []
  );

  useEffect(() => () => mat.dispose(), [mat]);

  return (
    <mesh material={mat}>
      <sphereGeometry args={[150, 28, 18]} />
    </mesh>
  );
}

/**
 * 100% offline procedural Golden-Hour IBL Environment using Lightformers so glass facades,
 * water surfaces, brushed brass trims, and ivory porcelain catch authentic warm sun & cool sky reflections.
 */
function GoldenHourIBL() {
  const { scene } = useThree();
  useEffect(() => {
    if ('environmentIntensity' in scene) {
      (scene as THREE.Scene & { environmentIntensity: number }).environmentIntensity = 0.62;
    }
  }, [scene]);

  return (
    <Environment resolution={256} frames={1}>
      {/* Overhead cool sunlit sky canopy */}
      <Lightformer
        form="rect"
        intensity={1.15}
        color="#97B8DB"
        position={[0, 16, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={[36, 36, 1]}
      />
      {/* Warm golden-hour sunset sun disc (upper-right / north-east) */}
      <Lightformer
        form="circle"
        intensity={3.2}
        color="#FFD598"
        position={[20, 10, -16]}
        scale={12}
        target={[0, 0, 0]}
      />
      {/* Warm apricot horizon ring */}
      <Lightformer
        form="ring"
        intensity={0.95}
        color="#F0C796"
        position={[0, 3.5, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={32}
      />
      {/* Cool opposite sky bounce (south-west fill) */}
      <Lightformer
        form="rect"
        intensity={0.75}
        color="#8EB2D8"
        position={[-18, 9, 16]}
        rotation={[0, Math.PI / 4, 0]}
        scale={[26, 14, 1]}
      />
      {/* Urban ground shadow bounce */}
      <Lightformer
        form="rect"
        intensity={0.28}
        color="#4B525E"
        position={[0, -10, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[40, 40, 1]}
      />
    </Environment>
  );
}

export function GoldenHourLightingV2({ quality }: GoldenHourLightingV2Props) {
  const shadowsEnabled = quality !== 'low';
  const shadowSize = quality === 'ultra' ? 4096 : quality === 'high' ? 2048 : 1024;

  return (
    <group name="GoldenHourLightingV2">
      <color attach="background" args={['#D7C5AF']} />
      <fog attach="fog" args={['#DCC9B2', 46, 128]} />
      <GoldenHourSkyDome />
      <GoldenHourIBL />

      {/* Warm sky / cool urban shadow hemisphere balance */}
      <hemisphereLight args={['#FDE7C6', '#5A677B', 0.85]} />
      <ambientLight intensity={0.14} color="#FFF3E0" />

      {/* Primary Golden-Hour Directional Sun casting soft sculptural shadows across board & pedestal */}
      <directionalLight
        position={[24, 24, -17]}
        intensity={2.4}
        color="#FFDBA4"
        castShadow={shadowsEnabled}
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-radius={2.6}
        shadow-camera-left={-20}
        shadow-camera-right={20}
        shadow-camera-top={20}
        shadow-camera-bottom={-20}
        shadow-camera-near={5}
        shadow-camera-far={78}
        shadow-bias={-0.00018}
        shadow-normalBias={0.018}
      />

      {/* Cool azure sky fill opposite the sun so shadowed facades stay detailed and dimensional */}
      <directionalLight position={[-22, 16, 18]} intensity={0.62} color="#9AC0E8" />

      {/* Subtle warm golden rim light grazing south facades & board porcelain */}
      <directionalLight position={[6, 11, 24]} intensity={0.32} color="#F7D9B4" />

      {/* Subtle warm architectural glow emanating from the Central Spire plaza */}
      {(quality === 'high' || quality === 'ultra') && (
        <pointLight position={[0, 3.2, 0]} intensity={0.65} distance={14} decay={1.6} color="#FFD790" />
      )}

      {/* Grounded architectural contact shadows across the inner metropolis */}
      {(quality === 'high' || quality === 'ultra') && (
        <ContactShadows
          position={[0, CITY_SIDEWALK_Y + 0.02, 0]}
          opacity={0.32}
          scale={20}
          blur={1.4}
          far={4.8}
          resolution={quality === 'ultra' ? 1024 : 512}
          frames={1}
        />
      )}
    </group>
  );
}
