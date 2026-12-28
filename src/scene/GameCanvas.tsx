import { Component, ReactNode, Suspense, useEffect, useMemo, useRef } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { GameState } from '../core/types';
import { GraphicsQuality } from '../storage/settingsStore';
import { Board3D } from './Board3D';
import { CITY_TOP_Y } from './boardLayout';
import { Buildings3D } from './Buildings3D';
import { CentralCity3D } from './CentralCity3D';
import { Dice3D } from './Dice3D';
import { CameraRequest, DynamicCameraRig } from './DynamicCameraRig';
import { FloatingCallout, FloatingFeedback3D } from './FloatingFeedback3D';
import { HorizonMetropolis } from './HorizonMetropolis';
import { PostProcessingPipeline } from './PostProcessingPipeline';
import { TokenMotion } from './tokenMotion';
import { Tokens3D } from './Tokens3D';

/**
 * Офлайн-окружение неба, солнца и городского горизонта через Lightformer.
 * Даёт стеклянным небоскрёбам и металлу естественные уличные отражения без загрузки HDRI из сети.
 */
function OfflineEnvironment() {
  const { scene } = useThree();
  useEffect(() => {
    if ('environmentIntensity' in scene) {
      (scene as THREE.Scene & { environmentIntensity: number }).environmentIntensity = 0.58;
    }
  }, [scene]);

  return (
    <Environment resolution={256} frames={1}>
      <Lightformer form="rect" intensity={1.25} color="#9FBEDB" position={[0, 14, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[32, 32, 1]} />
      <Lightformer form="circle" intensity={2.4} color="#FFE2B8" position={[-16, 12, 14]} scale={10} target={[0, 0, 0]} />
      <Lightformer form="ring" intensity={0.72} color="#D8E0E8" position={[0, 4, 0]} rotation={[Math.PI / 2, 0, 0]} scale={26} />
      <Lightformer form="rect" intensity={0.78} color="#A6C0DA" position={[16, 7, 10]} rotation={[0, -Math.PI / 2, 0]} scale={[24, 12, 1]} />
      <Lightformer form="rect" intensity={0.26} color="#4A5563" position={[0, -8, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[34, 34, 1]} />
    </Environment>
  );
}

function DaylightBackdrop() {
  const shaderMat = useMemo(() => {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color('#8FAAC7') },
        midColor: { value: new THREE.Color('#CAD7E6') },
        horizonColor: { value: new THREE.Color('#EFE6D8') },
        sunDir: { value: new THREE.Vector3(-19, 30, 20).normalize() },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        uniform vec3 sunDir;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = dir.y;
          vec3 col = mix(horizonColor, midColor, smoothstep(-0.04, 0.22, h));
          col = mix(col, topColor, smoothstep(0.22, 0.72, h));
          float sunAmt = max(dot(dir, sunDir), 0.0);
          col += vec3(1.0, 0.76, 0.45) * pow(sunAmt, 10.0) * 0.65;
          col += vec3(1.0, 0.96, 0.85) * pow(sunAmt, 64.0) * 0.9;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
  }, []);

  useEffect(() => () => shaderMat.dispose(), [shaderMat]);

  return (
    <mesh material={shaderMat}>
      <sphereGeometry args={[120, 24, 16]} />
    </mesh>
  );
}

function TabletopSurface() {
  return <HorizonMetropolis />;
}

class SceneErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  state = { hasError: false, message: '' };
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#DCEEFF',
            color: '#1E293B',
            padding: 24,
            textAlign: 'center',
          }}
        >
          <h2 style={{ marginBottom: 8 }}>3D Renderer Fallback</h2>
          <p style={{ maxWidth: 420, opacity: 0.85 }}>
            WebGL could not initialize on this device: {this.state.message}
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

interface GameCanvasProps {
  gameState: GameState | null;
  boardVersion: number;
  displayPositions: Record<string, number>;
  hoppingPlayerId: string | null;
  tokenMotion: TokenMotion | null;
  diceValues: [number, number];
  isRollingDice: boolean;
  rollTriggerId: number;
  selectedSpace: number | null;
  highlightSpace: number | null;
  cameraRequest: CameraRequest;
  callouts: FloatingCallout[];
  quality: GraphicsQuality;
  isMobile: boolean;
  cameraSensitivity: number;
  autoFollowCamera: boolean;
  onSelectSpace: (index: number) => void;
  onGamepadCommand?: (cmd: { confirm?: boolean; cancel?: boolean; pause?: boolean; resetCamera?: boolean }) => void;
}

const DEMO_PROPERTIES = {};

export function GameCanvas({
  gameState,
  boardVersion,
  displayPositions,
  hoppingPlayerId,
  tokenMotion,
  diceValues,
  isRollingDice,
  rollTriggerId,
  selectedSpace,
  highlightSpace,
  cameraRequest,
  callouts,
  quality,
  isMobile,
  cameraSensitivity,
  autoFollowCamera,
  onSelectSpace,
  onGamepadCommand,
}: GameCanvasProps) {
  const shadowsEnabled = quality !== 'low';
  const usePostFX = quality !== 'low';
  const shadowSize = quality === 'ultra' ? 4096 : quality === 'high' ? 2048 : 1024;
  const dpr: [number, number] =
    quality === 'low' ? [1, 1] : quality === 'medium' ? [1, 1.35] : [1, 2];

  const currentPlayer = gameState ? gameState.players[gameState.currentPlayerIndex] : null;
  const activeTokenPosRef = useRef<THREE.Vector3 | null>(null);

  return (
    <SceneErrorBoundary>
      <div className="canvas-shell">
        <Canvas
          shadows={shadowsEnabled ? 'soft' : false}
          dpr={dpr}
          camera={{ position: [0, 30.2, 28.8], fov: 39, near: 0.5, far: 260 }}
          gl={{
            antialias: !usePostFX && quality !== 'low',
            toneMapping: usePostFX ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.06,
            outputColorSpace: THREE.SRGBColorSpace,
            powerPreference: 'high-performance',
          }}
        >
          <color attach="background" args={['#C9D7E6']} />
          <fog attach="fog" args={['#E6DCCB', 66, 170]} />
          <DaylightBackdrop />
          <OfflineEnvironment />

          {/* Чёткий естественный дневной свет без мыла, пересветов и пластикового блеска */}
          <hemisphereLight args={['#E4EEFA', '#8E887A', 0.78]} />
          <ambientLight intensity={0.12} />
          <directionalLight
            position={[-19, 30, 20]}
            intensity={2.0}
            color="#FFEFD6"
            castShadow={shadowsEnabled}
            shadow-mapSize={[shadowSize, shadowSize]}
            shadow-radius={2.2}
            shadow-camera-left={-15.2}
            shadow-camera-right={15.2}
            shadow-camera-top={15.2}
            shadow-camera-bottom={-15.2}
            shadow-camera-near={4}
            shadow-camera-far={68}
            shadow-bias={-0.00018}
            shadow-normalBias={0.014}
          />
          <directionalLight position={[20, 16, -18]} intensity={0.42} color="#A9C4E4" />
          <directionalLight position={[22, 10, 6]} intensity={0.22} color="#EDE2D4" />
          {(quality === 'high' || quality === 'ultra') && (
            <pointLight position={[0, 2.5, 0.8]} intensity={0.38} distance={13} decay={1.7} color="#FFE3A8" />
          )}

          <TabletopSurface />

          <Suspense fallback={null}>
            <Board3D
              properties={gameState?.properties ?? DEMO_PROPERTIES}
              players={gameState?.players ?? []}
              displayPositions={displayPositions}
              activePlayerId={currentPlayer?.id ?? ''}
              selectedSpace={selectedSpace}
              highlightSpace={highlightSpace}
              boardVersion={boardVersion}
              onSelectSpace={onSelectSpace}
            />
            <CentralCity3D quality={quality} />
            <Buildings3D
              properties={gameState?.properties ?? DEMO_PROPERTIES}
              players={gameState?.players ?? []}
              selectedSpace={selectedSpace}
              highlightSpace={highlightSpace}
              activePlayerSpace={currentPlayer?.position ?? null}
              onSelectSpace={onSelectSpace}
            />
            {gameState && (
              <Tokens3D
                players={gameState.players}
                displayPositions={displayPositions}
                currentPlayerId={currentPlayer?.id ?? ''}
                hoppingPlayerId={hoppingPlayerId}
                tokenMotion={tokenMotion}
                activeTokenPosRef={activeTokenPosRef}
                onSelectSpace={onSelectSpace}
              />
            )}
            <Dice3D
              values={diceValues}
              isRolling={isRollingDice}
              rollTriggerId={rollTriggerId}
            />
          </Suspense>

          {(quality === 'high' || quality === 'ultra') && (
            <ContactShadows
              position={[0, CITY_TOP_Y + 0.242, 0]}
              opacity={0.34}
              scale={18.4}
              blur={1.3}
              far={4.2}
              resolution={quality === 'ultra' ? 1024 : 768}
              frames={1}
            />
          )}

          <FloatingFeedback3D callouts={callouts} />

          <PostProcessingPipeline quality={quality} />

          <DynamicCameraRig
            request={cameraRequest}
            isMobile={isMobile}
            sensitivity={cameraSensitivity}
            autoFollow={autoFollowCamera}
            isMovingToken={hoppingPlayerId !== null}
            activeTokenPosRef={activeTokenPosRef}
            onGamepadCommand={onGamepadCommand}
          />
        </Canvas>
      </div>
    </SceneErrorBoundary>
  );
}
