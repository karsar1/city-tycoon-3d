import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_DICE_ARENA,
  DIE_FACE_NORMALS,
  DIE_HALF,
  DIE_SIZE,
  getCanonicalFaceQuaternion,
  getCubeWorldHalfExtents,
  getUpFaceValue,
  simulateDiceThrow,
} from '../actors/dicePhysics';

describe('SceneV2 Dice Rigid-Body Physics & Arena Containment', () => {
  it('canonical face quaternions align every value 1..6 accurately with +Y', () => {
    for (let v = 1; v <= 6; v++) {
      const q = getCanonicalFaceQuaternion(v, 0.35);
      const worldNormal = DIE_FACE_NORMALS[v].clone().applyQuaternion(q);
      expect(worldNormal.y).toBeCloseTo(1, 5);
      expect(getUpFaceValue(q)).toBe(v);
    }
  });

  it('keeps EVERY rotated die vertex strictly inside DiceArenaV2 walls and above floor across ALL 36 outcomes', () => {
    let seed = 1;
    const q = new THREE.Quaternion();
    const eps = 1e-4;

    for (let d1 = 1; d1 <= 6; d1++) {
      for (let d2 = 1; d2 <= 6; d2++) {
        const sim = simulateDiceThrow([d1, d2], seed++, DEFAULT_DICE_ARENA);

        // Verify EVERY simulated frame of both dice stays completely inside bumper rails & above floor
        for (const track of [sim.die1, sim.die2]) {
          for (const frame of track) {
            q.set(frame.qx, frame.qy, frame.qz, frame.qw);
            const { hx, hy, hz } = getCubeWorldHalfExtents(q);
            expect(frame.y - hy).toBeGreaterThanOrEqual(DEFAULT_DICE_ARENA.floorY - eps);
            expect(frame.x - hx).toBeGreaterThanOrEqual(DEFAULT_DICE_ARENA.minX - eps);
            expect(frame.x + hx).toBeLessThanOrEqual(DEFAULT_DICE_ARENA.maxX + eps);
            expect(frame.z - hz).toBeGreaterThanOrEqual(DEFAULT_DICE_ARENA.minZ - eps);
            expect(frame.z + hz).toBeLessThanOrEqual(DEFAULT_DICE_ARENA.maxZ + eps);
          }
        }

        const q1 = new THREE.Quaternion(...sim.finalQuat1);
        const q2 = new THREE.Quaternion(...sim.finalQuat2);

        // Exact final top faces match gameplay values 100% of the time
        expect(getUpFaceValue(q1)).toBe(d1);
        expect(getUpFaceValue(q2)).toBe(d2);
        expect(DIE_FACE_NORMALS[d1].clone().applyQuaternion(q1).y).toBeGreaterThan(0.999);
        expect(DIE_FACE_NORMALS[d2].clone().applyQuaternion(q2).y).toBeGreaterThan(0.999);
        expect(sim.finalPos1[1]).toBeCloseTo(DEFAULT_DICE_ARENA.floorY + DIE_HALF, 4);
        expect(sim.finalPos2[1]).toBeCloseTo(DEFAULT_DICE_ARENA.floorY + DIE_HALF, 4);

        const sep = Math.hypot(
          sim.finalPos1[0] - sim.finalPos2[0],
          sim.finalPos1[2] - sim.finalPos2[2]
        );
        expect(sep).toBeGreaterThan(DIE_SIZE * 0.98);
      }
    }
  });

  it('produces realistic floor bounce impact events for synchronized audio', () => {
    const sim = simulateDiceThrow([5, 2], 42, DEFAULT_DICE_ARENA);
    expect(sim.impacts.length).toBeGreaterThanOrEqual(2);
    expect(sim.impacts[0].time).toBeGreaterThan(0.05);
    expect(sim.impacts[0].time).toBeLessThan(0.7);
  });
});
