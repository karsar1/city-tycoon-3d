import { GameState } from '../core/types';
import { GraphicsQuality } from '../storage/settingsStore';

export type CameraMode =
  | 'MENU_ORBIT'
  | 'OVERVIEW'
  | 'ISOMETRIC'
  | 'TOP_DOWN'
  | 'CITY_VIEW'
  | 'DICE_FOCUS'
  | 'FOLLOW_TOKEN'
  | 'TILE_LANDING'
  | 'PROPERTY_FOCUS'
  | 'BUILD_FOCUS'
  | 'VICTORY_ORBIT';

export interface CameraRequest {
  mode: CameraMode;
  spaceIndex?: number;
  nonce: number;
}

export interface FloatingCallout {
  id: number;
  position: [number, number, number];
  text: string;
  color: string;
  createdAt: number;
}

export interface TokenMotion {
  nonce: number;
  playerId: string;
  from: number;
  to: number;
  dir: 1 | -1;
  steps: number;
  stepMs: number;
  startTime: number;
}

export interface MotionSample {
  spaceIndex: number;
  nextIndex: number;
  frac: number;
  done: boolean;
}

export interface GameCanvasV2Props {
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
  onGamepadCommand?: (cmd: {
    confirm?: boolean;
    cancel?: boolean;
    pause?: boolean;
    resetCamera?: boolean;
  }) => void;
}
