import { Component, ReactNode, Suspense, useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { DiceV2 } from './actors/DiceV2';
import { TokensV2 } from './actors/TokensV2';
import { MovementTrailHighlightV2 } from './board/MovementTrailHighlightV2';
import { PorcelainBoardV2 } from './board/PorcelainBoardV2';
import { PropertyUpgradesV2 } from './board/PropertyUpgradesV2';
import { CameraRigV2 } from './camera/CameraRigV2';
import { CentralSpirePlazaV2 } from './city/CentralSpirePlazaV2';
import { DiceArenaV2 } from './city/DiceArenaV2';
import { HeroLandmarksV2 } from './city/HeroLandmarksV2';
import { InnerRoadNetworkV2 } from './city/InnerRoadNetworkV2';
import { InnerSkylineTowersV2 } from './city/InnerSkylineTowersV2';
import { InnerUrbanLifeV2 } from './city/InnerUrbanLifeV2';
import { WorldEffectsV2 } from './effects/WorldEffectsV2';
import { AtmosphericCloudsV2 } from './environment/AtmosphericCloudsV2';
import { GoldenHourLightingV2 } from './environment/GoldenHourLightingV2';
import { OuterMetropolisV2 } from './environment/OuterMetropolisV2';
import { PostFXV2 } from './environment/PostFXV2';
import { GameCanvasV2Props } from './types';

class SceneV2ErrorBoundary extends Component<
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
            background: '#EFE6D5',
            color: '#231F1D',
            padding: 24,
            textAlign: 'center',
          }}
        >
          <h2 style={{ marginBottom: 8 }}>3D Renderer Fallback</h2>
          <p style={{ maxWidth: 440, opacity: 0.85 }}>
            WebGL could not initialize on this device: {this.state.message}
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

const EMPTY_PROPERTIES = {};

/**
 * Brand-new Golden-Hour Miniature Metropolis 3D World (CITY TYCOON 3D v2).
 * Completely independent visual implementation preserving 100% of existing gameplay,
 * rules, economy, turns, multiplayer, saves, and UI systems.
 */
export function GameCanvasV2({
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
}: GameCanvasV2Props) {
  const shadowsEnabled = quality !== 'low';
  const usePostFX = quality !== 'low';
  const dpr: [number, number] =
    quality === 'low' ? [1, 1] : quality === 'medium' ? [1, 1.35] : [1, 2];

  const currentPlayer = gameState ? gameState.players[gameState.currentPlayerIndex] : null;
  const activeTokenPosRef = useRef<THREE.Vector3 | null>(null);

  return (
    <SceneV2ErrorBoundary>
      <div className="canvas-shell">
        <Canvas
          shadows={shadowsEnabled ? 'soft' : false}
          dpr={dpr}
          camera={{ position: [0, isMobile ? 37.5 : 31.2, isMobile ? 31.5 : 26.8], fov: 40, near: 0.5, far: 300 }}
          gl={{
            antialias: !usePostFX && quality !== 'low',
            toneMapping: usePostFX ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.04,
            outputColorSpace: THREE.SRGBColorSpace,
            powerPreference: 'high-performance',
          }}
        >
          <GoldenHourLightingV2 quality={quality} />
          <OuterMetropolisV2 />
          {quality !== 'low' && <AtmosphericCloudsV2 />}

          <Suspense fallback={null}>
            <PorcelainBoardV2
              properties={gameState?.properties ?? EMPTY_PROPERTIES}
              players={gameState?.players ?? []}
              selectedSpace={selectedSpace}
              highlightSpace={tokenMotion ? null : highlightSpace}
              boardVersion={boardVersion}
              onSelectSpace={onSelectSpace}
            />
            <MovementTrailHighlightV2
              tokenMotion={tokenMotion}
              players={gameState?.players ?? []}
            />

            {/* Inner Living Metropolis */}
            <InnerRoadNetworkV2 />
            <CentralSpirePlazaV2 />
            <DiceArenaV2 />
            <HeroLandmarksV2 />
            <InnerSkylineTowersV2 />
            <InnerUrbanLifeV2 />

            {/* Miniature Property Houses & Hotels */}
            <PropertyUpgradesV2
              properties={gameState?.properties ?? EMPTY_PROPERTIES}
              players={gameState?.players ?? []}
            />

            {/* Player Tokens & Collector Dice */}
            {gameState && (
              <TokensV2
                players={gameState.players}
                displayPositions={displayPositions}
                currentPlayerId={currentPlayer?.id ?? ''}
                hoppingPlayerId={hoppingPlayerId}
                tokenMotion={tokenMotion}
                activeTokenPosRef={activeTokenPosRef}
                onSelectSpace={onSelectSpace}
              />
            )}
            <DiceV2
              values={diceValues}
              isRolling={isRollingDice}
              rollTriggerId={rollTriggerId}
            />
          </Suspense>

          <WorldEffectsV2 callouts={callouts} />
          <PostFXV2 quality={quality} />

          <CameraRigV2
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
    </SceneV2ErrorBoundary>
  );
}
