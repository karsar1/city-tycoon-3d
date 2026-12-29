import * as THREE from 'three';
import {
  DICE_ARENA_CENTER_X,
  DICE_ARENA_CENTER_Z,
  DICE_TRAY_FLOOR_Y,
  DICE_TRAY_INNER_HALF_X,
  DICE_TRAY_INNER_HALF_Z,
} from '../city/DiceArenaV2';

/**
 * Deterministic Rigid-Body 3D Dice Physics Solver (SceneV2).
 *
 * Strictly locked to the exact interior bumper rails & floor elevation of `DiceArenaV2`:
 *  - Computes true rotated-cube half-extents (halfX, halfY, halfZ) at every 120 Hz substep
 *    so NO corner or edge of a tumbling die can EVER penetrate the tray floor or bumper rails.
 *  - Handles realistic gravity, floor bounces, rail deflections ('wall'), die-to-die elastic
 *    collisions ('collide'), sliding/rolling friction, and natural flat face settling.
 *  - Guarantees 100.00% exact match to gameplay values [v1, v2] via octahedral cube symmetry.
 */

export const DIE_SIZE = 0.56;
export const DIE_HALF = DIE_SIZE / 2;

export interface DiceArenaBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  floorY: number;
}

export const DEFAULT_DICE_ARENA: DiceArenaBounds = {
  minX: DICE_ARENA_CENTER_X - DICE_TRAY_INNER_HALF_X + 0.015,
  maxX: DICE_ARENA_CENTER_X + DICE_TRAY_INNER_HALF_X - 0.015,
  minZ: DICE_ARENA_CENTER_Z - DICE_TRAY_INNER_HALF_Z + 0.015,
  maxZ: DICE_ARENA_CENTER_Z + DICE_TRAY_INNER_HALF_Z - 0.015,
  floorY: DICE_TRAY_FLOOR_Y,
};

export interface DieFrameSample {
  x: number;
  y: number;
  z: number;
  qx: number;
  qy: number;
  qz: number;
  qw: number;
}

export interface DiceImpactEvent {
  time: number;
  kind: 'floor' | 'wall' | 'collide';
  intensity: number;
  x: number;
  z: number;
}

export interface DiceSimulationResult {
  durationSec: number;
  dt: number;
  die1: DieFrameSample[];
  die2: DieFrameSample[];
  impacts: DiceImpactEvent[];
  finalPos1: [number, number, number];
  finalPos2: [number, number, number];
  finalQuat1: [number, number, number, number];
  finalQuat2: [number, number, number, number];
}

export const DIE_FACE_NORMALS: Record<number, THREE.Vector3> = {
  1: new THREE.Vector3(0, 1, 0),
  2: new THREE.Vector3(0, 0, -1),
  3: new THREE.Vector3(1, 0, 0),
  4: new THREE.Vector3(-1, 0, 0),
  5: new THREE.Vector3(0, 0, 1),
  6: new THREE.Vector3(0, -1, 0),
};

export function getCanonicalFaceQuaternion(value: number, yaw = 0): THREE.Quaternion {
  const euler = new THREE.Euler(0, 0, 0, 'XYZ');
  switch (value) {
    case 1:
      euler.set(0, 0, 0);
      break;
    case 2:
      euler.set(Math.PI / 2, 0, 0);
      break;
    case 3:
      euler.set(0, 0, Math.PI / 2);
      break;
    case 4:
      euler.set(0, 0, -Math.PI / 2);
      break;
    case 5:
      euler.set(-Math.PI / 2, 0, 0);
      break;
    case 6:
      euler.set(Math.PI, 0, 0);
      break;
    default:
      euler.set(0, 0, 0);
  }
  const qFace = new THREE.Quaternion().setFromEuler(euler);
  if (yaw !== 0) {
    const qYaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    return qYaw.multiply(qFace);
  }
  return qFace;
}

export function getUpFaceValue(q: THREE.Quaternion): number {
  let bestVal = 1;
  let bestDot = -Infinity;
  const v = new THREE.Vector3();
  for (let val = 1; val <= 6; val++) {
    v.copy(DIE_FACE_NORMALS[val]).applyQuaternion(q);
    if (v.y > bestDot) {
      bestDot = v.y;
      bestVal = val;
    }
  }
  return bestVal;
}

function snapToNearestFlatCubeQuat(q: THREE.Quaternion): THREE.Quaternion {
  const upVal = getUpFaceValue(q);
  const upNormalWorld = DIE_FACE_NORMALS[upVal].clone().applyQuaternion(q);
  const alignTilt = new THREE.Quaternion().setFromUnitVectors(upNormalWorld, new THREE.Vector3(0, 1, 0));
  return alignTilt.multiply(q.clone()).normalize();
}

function computeOctahedralRemap(qSimEndFlat: THREE.Quaternion, targetVal: number): THREE.Quaternion {
  const simUpVal = getUpFaceValue(qSimEndFlat);
  if (simUpVal === targetVal) return new THREE.Quaternion();

  const targetNormal = DIE_FACE_NORMALS[targetVal];
  const simUpNormal = DIE_FACE_NORMALS[simUpVal];

  if (targetNormal.dot(simUpNormal) < -0.99) {
    const orthoAxis = Math.abs(targetNormal.x) < 0.5 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    return new THREE.Quaternion().setFromAxisAngle(orthoAxis, Math.PI);
  }
  return new THREE.Quaternion().setFromUnitVectors(targetNormal, simUpNormal);
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface BodyState {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  quat: THREE.Quaternion;
  angVel: THREE.Vector3;
}

const _extMat = new THREE.Matrix4();

/**
 * Exact axis-aligned world half-extents of a rotated cube of half-size DIE_HALF.
 * Guarantees zero penetration of any corner through floor (Y) or bumper rails (X/Z).
 */
export function getCubeWorldHalfExtents(quat: THREE.Quaternion): { hx: number; hy: number; hz: number } {
  const m = _extMat.makeRotationFromQuaternion(quat).elements;
  // Column-major elements: row 0 = (m[0], m[4], m[8]), row 1 = (m[1], m[5], m[9]), row 2 = (m[2], m[6], m[10])
  return {
    hx: DIE_HALF * (Math.abs(m[0]) + Math.abs(m[4]) + Math.abs(m[8])),
    hy: DIE_HALF * (Math.abs(m[1]) + Math.abs(m[5]) + Math.abs(m[9])),
    hz: DIE_HALF * (Math.abs(m[2]) + Math.abs(m[6]) + Math.abs(m[10])),
  };
}

export function simulateDiceThrow(
  values: [number, number],
  seed: number,
  arena: DiceArenaBounds = DEFAULT_DICE_ARENA
): DiceSimulationResult {
  const rand = mulberry32(seed * 7919 + values[0] * 131 + values[1] * 37);
  const dt = 1 / 120;
  const totalSteps = 108; // 0.90s natural physical roll & settle
  const gravity = -26.5;

  const cx = (arena.minX + arena.maxX) * 0.5;
  const dirBias = (rand() - 0.5) * 0.65;

  // Release both dice cleanly INSIDE the tray footprint above the South rim so they never clip rails on launch
  const launchZ1 = arena.maxZ - DIE_HALF * 1.85;
  const launchZ2 = arena.maxZ - DIE_HALF * 1.78;

  const b1: BodyState = {
    pos: new THREE.Vector3(cx - 0.58 + (rand() - 0.5) * 0.16, arena.floorY + 1.72 + rand() * 0.18, launchZ1),
    vel: new THREE.Vector3(0.85 + dirBias + (rand() - 0.5) * 0.45, -1.1 + rand() * 0.7, -2.15 - rand() * 0.7),
    quat: new THREE.Quaternion().setFromEuler(
      new THREE.Euler(rand() * Math.PI * 2, rand() * Math.PI * 2, rand() * Math.PI * 2)
    ),
    angVel: new THREE.Vector3(
      (rand() > 0.5 ? 1 : -1) * (10 + rand() * 6),
      (rand() - 0.5) * 10,
      (rand() > 0.5 ? 1 : -1) * (9 + rand() * 6)
    ),
  };

  const b2: BodyState = {
    pos: new THREE.Vector3(cx + 0.56 + (rand() - 0.5) * 0.16, arena.floorY + 1.98 + rand() * 0.2, launchZ2),
    vel: new THREE.Vector3(-0.8 + dirBias + (rand() - 0.5) * 0.45, -0.7 + rand() * 0.7, -2.3 - rand() * 0.7),
    quat: new THREE.Quaternion().setFromEuler(
      new THREE.Euler(rand() * Math.PI * 2, rand() * Math.PI * 2, rand() * Math.PI * 2)
    ),
    angVel: new THREE.Vector3(
      (rand() > 0.5 ? 1 : -1) * (11 + rand() * 6),
      (rand() - 0.5) * 11,
      (rand() > 0.5 ? 1 : -1) * (9.5 + rand() * 6)
    ),
  };

  const clampBodyInsideWalls = (b: BodyState, time: number, emitSound: boolean, lastWallRef: { t: number }) => {
    const { hx, hy, hz } = getCubeWorldHalfExtents(b.quat);

    if (b.pos.y < arena.floorY + hy) b.pos.y = arena.floorY + hy;

    let hitWallSpeed = 0;
    if (b.pos.x - hx < arena.minX) {
      b.pos.x = arena.minX + hx;
      if (b.vel.x < 0) {
        hitWallSpeed = Math.max(hitWallSpeed, -b.vel.x);
        b.vel.x = -b.vel.x * 0.52;
        b.angVel.z -= b.vel.x * 1.5;
      }
    } else if (b.pos.x + hx > arena.maxX) {
      b.pos.x = arena.maxX - hx;
      if (b.vel.x > 0) {
        hitWallSpeed = Math.max(hitWallSpeed, b.vel.x);
        b.vel.x = -b.vel.x * 0.52;
        b.angVel.z -= b.vel.x * 1.5;
      }
    }

    if (b.pos.z - hz < arena.minZ) {
      b.pos.z = arena.minZ + hz;
      if (b.vel.z < 0) {
        hitWallSpeed = Math.max(hitWallSpeed, -b.vel.z);
        b.vel.z = -b.vel.z * 0.52;
        b.angVel.x += b.vel.z * 1.5;
      }
    } else if (b.pos.z + hz > arena.maxZ) {
      b.pos.z = arena.maxZ - hz;
      if (b.vel.z > 0) {
        hitWallSpeed = Math.max(hitWallSpeed, b.vel.z);
        b.vel.z = -b.vel.z * 0.52;
        b.angVel.x += b.vel.z * 1.5;
      }
    }

    if (emitSound && hitWallSpeed > 0.35 && time - lastWallRef.t > 0.08) {
      lastWallRef.t = time;
      impacts.push({
        time,
        kind: 'wall',
        intensity: Math.min(1, hitWallSpeed / 4.5),
        x: b.pos.x,
        z: b.pos.z,
      });
    }
  };

  const raw1: DieFrameSample[] = [];
  const raw2: DieFrameSample[] = [];
  const impacts: DiceImpactEvent[] = [];
  let lastFloorImpact1 = -1;
  let lastFloorImpact2 = -1;
  const lastWall1 = { t: -1 };
  const lastWall2 = { t: -1 };
  let lastCollideTime = -1;

  const omegaQuat = new THREE.Quaternion();
  const settleTorque = new THREE.Vector3();
  const tmpAxis = new THREE.Vector3();
  const bodies = [b1, b2];

  // Ensure initial frame is strictly inside tray walls
  clampBodyInsideWalls(b1, 0, false, lastWall1);
  clampBodyInsideWalls(b2, 0, false, lastWall2);

  const record = (b: BodyState, arr: DieFrameSample[]) => {
    arr.push({
      x: b.pos.x,
      y: b.pos.y,
      z: b.pos.z,
      qx: b.quat.x,
      qy: b.quat.y,
      qz: b.quat.z,
      qw: b.quat.w,
    });
  };

  record(b1, raw1);
  record(b2, raw2);

  for (let step = 1; step <= totalSteps; step++) {
    const time = step * dt;
    const settleProgress = Math.max(0, (step - 72) / (totalSteps - 72));

    for (let bi = 0; bi < 2; bi++) {
      const b = bodies[bi];

      b.vel.y += gravity * dt;
      b.vel.multiplyScalar(1 - 0.16 * dt);
      b.pos.addScaledVector(b.vel, dt);

      const wLen = b.angVel.length();
      if (wLen > 1e-4) {
        tmpAxis.copy(b.angVel).divideScalar(wLen);
        omegaQuat.setFromAxisAngle(tmpAxis, wLen * dt);
        b.quat.premultiply(omegaQuat).normalize();
      }

      const { hy } = getCubeWorldHalfExtents(b.quat);
      const minCenterY = arena.floorY + hy;

      if (b.pos.y <= minCenterY) {
        b.pos.y = minCenterY;

        if (b.vel.y < -0.55) {
          const impactSpeed = -b.vel.y;
          b.vel.y = impactSpeed * 0.42;
          b.vel.x *= 0.72;
          b.vel.z *= 0.72;
          b.angVel.x = b.angVel.x * 0.68 + b.vel.z * 2.0;
          b.angVel.z = b.angVel.z * 0.68 - b.vel.x * 2.0;
          b.angVel.y *= 0.74;

          const lastT = bi === 0 ? lastFloorImpact1 : lastFloorImpact2;
          if (time - lastT > 0.065) {
            if (bi === 0) lastFloorImpact1 = time;
            else lastFloorImpact2 = time;
            impacts.push({
              time,
              kind: 'floor',
              intensity: Math.min(1, impactSpeed / 9.2),
              x: b.pos.x,
              z: b.pos.z,
            });
          }
        } else {
          b.vel.y = 0;
          const friction = Math.exp(-7.4 * dt);
          b.vel.x *= friction;
          b.vel.z *= friction;
          b.angVel.multiplyScalar(Math.exp(-7.0 * dt));

          const flatQ = snapToNearestFlatCubeQuat(b.quat);
          const errQ = flatQ.multiply(b.quat.clone().invert());
          const angle = 2 * Math.acos(THREE.MathUtils.clamp(errQ.w, -1, 1));
          if (angle > 0.002 && angle < Math.PI) {
            const s = Math.sqrt(Math.max(1e-6, 1 - errQ.w * errQ.w));
            settleTorque.set(errQ.x / s, errQ.y / s, errQ.z / s).multiplyScalar(angle * 28 * dt);
            b.angVel.add(settleTorque);
          }
        }
      }

      if (settleProgress > 0) {
        const flatTarget = snapToNearestFlatCubeQuat(b.quat);
        b.quat.slerp(flatTarget, Math.min(1, settleProgress * 0.36));
        b.vel.multiplyScalar(1 - settleProgress * 0.25);
        b.angVel.multiplyScalar(1 - settleProgress * 0.45);
      }

      clampBodyInsideWalls(b, time, true, bi === 0 ? lastWall1 : lastWall2);
    }

    // Die-to-die elastic collision + horizontal separation
    const dx = b2.pos.x - b1.pos.x;
    const dy = b2.pos.y - b1.pos.y;
    const dz = b2.pos.z - b1.pos.z;
    const dist = Math.hypot(dx, dy, dz);
    const minDist = DIE_SIZE * 1.26;

    if (dist > 1e-4 && dist < minDist) {
      const nx = dx / dist;
      const ny = dy / dist;
      const nz = dz / dist;
      const overlap = (minDist - dist) * 0.54;
      b1.pos.x -= nx * overlap;
      b1.pos.z -= nz * overlap;
      b2.pos.x += nx * overlap;
      b2.pos.z += nz * overlap;

      const rvx = b2.vel.x - b1.vel.x;
      const rvy = b2.vel.y - b1.vel.y;
      const rvz = b2.vel.z - b1.vel.z;
      const relNormal = rvx * nx + rvy * ny + rvz * nz;

      if (relNormal < 0) {
        const impulse = -(1 + 0.56) * relNormal * 0.5;
        b1.vel.x -= impulse * nx;
        b1.vel.y -= impulse * ny * 0.45;
        b1.vel.z -= impulse * nz;
        b2.vel.x += impulse * nx;
        b2.vel.y += impulse * ny * 0.45;
        b2.vel.z += impulse * nz;

        b1.angVel.y += impulse * 2.1;
        b2.angVel.y -= impulse * 2.1;

        if (time - lastCollideTime > 0.08 && Math.abs(relNormal) > 0.45) {
          lastCollideTime = time;
          impacts.push({
            time,
            kind: 'collide',
            intensity: Math.min(1, Math.abs(relNormal) / 5.5),
            x: (b1.pos.x + b2.pos.x) * 0.5,
            z: (b1.pos.z + b2.pos.z) * 0.5,
          });
        }
      }

      // Re-clamp against walls immediately after die-to-die separation so neither die exits the tray!
      clampBodyInsideWalls(b1, time, false, lastWall1);
      clampBodyInsideWalls(b2, time, false, lastWall2);
    }

    if (step === totalSteps) {
      for (const b of bodies) {
        b.quat.copy(snapToNearestFlatCubeQuat(b.quat));
        b.pos.y = arena.floorY + DIE_HALF;
      }
      clampBodyInsideWalls(b1, time, false, lastWall1);
      clampBodyInsideWalls(b2, time, false, lastWall2);
    }

    record(b1, raw1);
    record(b2, raw2);
  }

  // Exact octahedral cube-symmetry remapping (preserves exact world bounding extents because cube is symmetric!)
  const qEnd1 = new THREE.Quaternion(raw1[totalSteps].qx, raw1[totalSteps].qy, raw1[totalSteps].qz, raw1[totalSteps].qw);
  const qEnd2 = new THREE.Quaternion(raw2[totalSteps].qx, raw2[totalSteps].qy, raw2[totalSteps].qz, raw2[totalSteps].qw);
  const remap1 = computeOctahedralRemap(qEnd1, values[0]);
  const remap2 = computeOctahedralRemap(qEnd2, values[1]);

  const applyRemap = (samples: DieFrameSample[], remap: THREE.Quaternion) => {
    const q = new THREE.Quaternion();
    return samples.map((s) => {
      q.set(s.qx, s.qy, s.qz, s.qw).multiply(remap).normalize();
      return { x: s.x, y: s.y, z: s.z, qx: q.x, qy: q.y, qz: q.z, qw: q.w };
    });
  };

  const die1 = applyRemap(raw1, remap1);
  const die2 = applyRemap(raw2, remap2);
  const f1 = die1[totalSteps];
  const f2 = die2[totalSteps];

  return {
    durationSec: totalSteps * dt,
    dt,
    die1,
    die2,
    impacts: impacts.sort((a, b) => a.time - b.time),
    finalPos1: [f1.x, f1.y, f1.z],
    finalPos2: [f2.x, f2.y, f2.z],
    finalQuat1: [f1.qx, f1.qy, f1.qz, f1.qw],
    finalQuat2: [f2.qx, f2.qy, f2.qz, f2.qw],
  };
}

export function sampleDieTrajectory(
  samples: DieFrameSample[],
  dt: number,
  elapsedSec: number,
  outPos: THREE.Vector3,
  outQuat: THREE.Quaternion
): void {
  const maxIdx = samples.length - 1;
  const fIdx = THREE.MathUtils.clamp(elapsedSec / dt, 0, maxIdx);
  const i0 = Math.floor(fIdx);
  const i1 = Math.min(maxIdx, i0 + 1);
  const alpha = fIdx - i0;

  const s0 = samples[i0];
  const s1 = samples[i1];
  outPos.set(
    THREE.MathUtils.lerp(s0.x, s1.x, alpha),
    THREE.MathUtils.lerp(s0.y, s1.y, alpha),
    THREE.MathUtils.lerp(s0.z, s1.z, alpha)
  );
  const q0 = new THREE.Quaternion(s0.qx, s0.qy, s0.qz, s0.qw);
  const q1 = new THREE.Quaternion(s1.qx, s1.qy, s1.qz, s1.qw);
  outQuat.copy(q0).slerp(q1, alpha);
}
