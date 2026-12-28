import { getTokenSlotPosition } from './boardLayout';

/**
 * Imperative token path animation descriptor.
 * Created by the controller when a token has to travel across spaces; rendered every frame by
 * Tokens3D with interpolated hops (no React re-render needed to move the token smoothly).
 */
export interface TokenMotion {
  nonce: number;
  playerId: string;
  from: number;
  to: number;
  /** +1 moving forward through space indices, -1 when a card moves the token backwards. */
  dir: 1 | -1;
  steps: number;
  stepMs: number;
  /** `performance.now()` timestamp when the first hop begins. */
  startTime: number;
}

export interface MotionSample {
  spaceIndex: number;
  nextIndex: number;
  /** 0..1 progress inside the current hop. */
  frac: number;
  done: boolean;
}

/** Tile-centre anchor used while a token is travelling between spaces (precomputed, zero allocations per frame). */
export const TILE_TRAVEL_POINTS: ReadonlyArray<readonly [number, number, number]> = Array.from(
  { length: 40 },
  (_, idx) => getTokenSlotPosition(idx, 0, 1, false) as [number, number, number]
);

export function getMotionDurationMs(motion: TokenMotion): number {
  return motion.steps * motion.stepMs;
}

export function isMotionActive(motion: TokenMotion, now: number): boolean {
  return now >= motion.startTime && now < motion.startTime + getMotionDurationMs(motion);
}

/** Samples the hop path at time `now`. */
export function getMotionSample(motion: TokenMotion, now: number): MotionSample {
  const elapsed = now - motion.startTime;
  if (elapsed <= 0) {
    return { spaceIndex: motion.from, nextIndex: motion.from, frac: 0, done: false };
  }
  const progress = elapsed / motion.stepMs;
  if (progress >= motion.steps) {
    return { spaceIndex: motion.to, nextIndex: motion.to, frac: 0, done: true };
  }
  const stepIdx = Math.floor(progress);
  const frac = progress - stepIdx;
  const a = (((motion.from + motion.dir * stepIdx) % 40) + 40) % 40;
  const b = (((motion.from + motion.dir * (stepIdx + 1)) % 40) + 40) % 40;
  return { spaceIndex: a, nextIndex: b, frac, done: false };
}

/** Signed shortest angular difference in [-PI, PI]. */
export function angleDelta(from: number, to: number): number {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}
