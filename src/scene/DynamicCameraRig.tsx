import { MutableRefObject, useEffect, useRef } from 'react';
import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { GamepadPoller } from '../platform/gamepadManager';
import { getTileOutwardNormal, getTileTransform } from './boardLayout';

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

interface DynamicCameraRigProps {
  request: CameraRequest;
  isMobile: boolean;
  sensitivity: number;
  autoFollow: boolean;
  isMovingToken?: boolean;
  activeTokenPosRef?: MutableRefObject<THREE.Vector3 | null>;
  onGamepadCommand?: (cmd: { confirm?: boolean; cancel?: boolean; pause?: boolean; resetCamera?: boolean }) => void;
}

/**
 * Critically-damped 1D spring (Game Programming Gems 4 / Unity SmoothDamp).
 * Produces fluid, zero-overshoot, velocity-continuous motion without snapping.
 */
function smoothDampScalar(
  current: number,
  target: number,
  velocityRef: { v: number },
  smoothTime: number,
  dt: number,
  maxSpeed = Infinity
): number {
  const st = Math.max(0.0001, smoothTime);
  const omega = 2 / st;
  const x = omega * dt;
  const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  let change = current - target;
  const originalTo = target;
  const maxChange = maxSpeed * st;
  change = THREE.MathUtils.clamp(change, -maxChange, maxChange);
  const tempTarget = current - change;
  const temp = (velocityRef.v + omega * change) * dt;
  velocityRef.v = (velocityRef.v - omega * temp) * exp;
  let output = tempTarget + (change + temp) * exp;
  if (originalTo - current > 0 === output > originalTo) {
    output = originalTo;
    velocityRef.v = (output - originalTo) / Math.max(dt, 0.0001);
  }
  return output;
}

function smoothDampAngle(
  current: number,
  target: number,
  velocityRef: { v: number },
  smoothTime: number,
  dt: number
): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return smoothDampScalar(current, current + diff, velocityRef, smoothTime, dt);
}

function smoothDampVec3(
  current: THREE.Vector3,
  target: THREE.Vector3,
  vel: THREE.Vector3,
  smoothTime: number,
  dt: number
): void {
  const vx = { v: vel.x };
  const vy = { v: vel.y };
  const vz = { v: vel.z };
  current.x = smoothDampScalar(current.x, target.x, vx, smoothTime, dt);
  current.y = smoothDampScalar(current.y, target.y, vy, smoothTime, dt);
  current.z = smoothDampScalar(current.z, target.z, vz, smoothTime, dt);
  vel.set(vx.v, vy.v, vz.v);
}

/**
 * Prevents the camera from ever clipping through central city towers ([-6.4..+6.4], spire y~5.6)
 * or dipping below the tabletop plane.
 */
function enforceSafeCameraEnvelope(pos: THREE.Vector3, target: THREE.Vector3): void {
  target.x = THREE.MathUtils.clamp(target.x, -10.8, 10.8);
  target.z = THREE.MathUtils.clamp(target.z, -10.8, 10.8);
  target.y = THREE.MathUtils.clamp(target.y, 0.15, 3.6);

  const horizFromOrigin = Math.hypot(pos.x, pos.z);
  let minY = 2.6;
  if (horizFromOrigin < 7.8) {
    // Inside central city footprint: lift smoothly above rooftops & clocktower
    const t = 1 - horizFromOrigin / 7.8;
    minY = 2.6 + t * 4.4;
  }
  if (pos.y < minY) {
    pos.y = minY;
  }
}

export function DynamicCameraRig({
  request,
  isMobile,
  sensitivity,
  autoFollow,
  isMovingToken = false,
  activeTokenPosRef,
  onGamepadCommand,
}: DynamicCameraRigProps) {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);

  const desiredTarget = useRef(new THREE.Vector3(0, 0.35, 0));
  const desiredSpherical = useRef({ radius: 31, phi: 0.82, theta: 0 });
  const currentSpherical = useRef({ radius: 31, phi: 0.82, theta: 0 });

  const targetVel = useRef(new THREE.Vector3());
  const radiusVel = useRef({ v: 0 });
  const phiVel = useRef({ v: 0 });
  const thetaVel = useRef({ v: 0 });
  const smoothTimeRef = useRef(0.36);

  const isTransitioning = useRef(false);
  const userDragging = useRef(false);
  const orbitAngle = useRef(0.55);
  const gamepadRef = useRef(new GamepadPoller());
  const scratchOffset = useRef(new THREE.Vector3());
  const scratchSpherical = useRef(new THREE.Spherical());
  const scratchGoalPos = useRef(new THREE.Vector3());
  const scratchGoalTarget = useRef(new THREE.Vector3());

  // Sync currentSpherical from actual camera position before starting any new automated transition
  const syncSphericalFromCamera = () => {
    const controls = controlsRef.current;
    const tgt = controls ? controls.target : desiredTarget.current;
    scratchOffset.current.copy(camera.position).sub(tgt);
    if (scratchOffset.current.lengthSq() < 0.01) {
      scratchOffset.current.set(0, 18, 18);
    }
    scratchSpherical.current.setFromVector3(scratchOffset.current);
    currentSpherical.current = {
      radius: scratchSpherical.current.radius,
      phi: scratchSpherical.current.phi,
      theta: scratchSpherical.current.theta,
    };
  };

  useEffect(() => {
    const ms = isMobile ? 1.32 : 1.0;

    if (request.mode === 'MENU_ORBIT' || request.mode === 'VICTORY_ORBIT') {
      isTransitioning.current = false;
      return;
    }

    if (request.mode === 'OVERVIEW') {
      syncSphericalFromCamera();
      desiredTarget.current.set(0, 0.25, 0.4);
      desiredSpherical.current = {
        radius: isMobile ? 58.0 : 41.8,
        phi: isMobile ? 0.72 : 0.76,
        theta: 0,
      };
      smoothTimeRef.current = 0.46;
      isTransitioning.current = true;
      return;
    }

    if (request.mode === 'ISOMETRIC') {
      syncSphericalFromCamera();
      desiredTarget.current.set(0, 0.75, 0);
      desiredSpherical.current = {
        radius: isMobile ? 53.0 : 38.0,
        phi: 0.94,
        theta: 0.72,
      };
      smoothTimeRef.current = 0.48;
      isTransitioning.current = true;
      return;
    }

    if (request.mode === 'TOP_DOWN') {
      syncSphericalFromCamera();
      desiredTarget.current.set(0, 0.28, 0.2);
      desiredSpherical.current = {
        radius: isMobile ? 57.0 : 42.5,
        phi: 0.24,
        theta: 0,
      };
      smoothTimeRef.current = 0.44;
      isTransitioning.current = true;
      return;
    }

    if (request.mode === 'CITY_VIEW') {
      syncSphericalFromCamera();
      desiredTarget.current.set(0, 1.55, -0.4);
      desiredSpherical.current = {
        radius: isMobile ? 22.5 : 17.5,
        phi: 1.15,
        theta: -0.58,
      };
      smoothTimeRef.current = 0.5;
      isTransitioning.current = true;
      return;
    }

    if (
      !autoFollow &&
      request.mode !== 'FOLLOW_TOKEN' &&
      request.mode !== 'PROPERTY_FOCUS' &&
      request.mode !== 'BUILD_FOCUS'
    ) {
      return;
    }

    if (request.mode === 'DICE_FOCUS') {
      syncSphericalFromCamera();
      desiredTarget.current.set(0, 0.42, 3.65);
      desiredSpherical.current = {
        radius: 8.6 * (isMobile ? 1.2 : 1.0),
        phi: 0.78,
        theta: 0.18,
      };
      smoothTimeRef.current = 0.34;
      isTransitioning.current = true;
      return;
    }

    if (
      (request.mode === 'FOLLOW_TOKEN' ||
        request.mode === 'TILE_LANDING' ||
        request.mode === 'PROPERTY_FOCUS' ||
        request.mode === 'BUILD_FOCUS') &&
      request.spaceIndex !== undefined
    ) {
      syncSphericalFromCamera();
      const tile = getTileTransform(request.spaceIndex);
      const [nx, nz] = getTileOutwardNormal(request.spaceIndex);

      // Slight radial blend at corners & side edges so camera angle frames both tile artwork and city depth
      const radLen = Math.hypot(tile.x, tile.z) || 1;
      const bx = nx * 0.72 + (tile.x / radLen) * 0.28;
      const bz = nz * 0.72 + (tile.z / radLen) * 0.28;
      const theta = Math.atan2(bx, bz);

      const isCloseArrival =
        request.mode === 'TILE_LANDING' ||
        request.mode === 'PROPERTY_FOCUS' ||
        request.mode === 'BUILD_FOCUS';

      const radius =
        (request.mode === 'BUILD_FOCUS'
          ? 9.4
          : isCloseArrival
          ? 10.4
          : 12.6) * (isMobile ? 1.22 : 1.0);
      const phi = request.mode === 'BUILD_FOCUS' ? 0.86 : isCloseArrival ? 0.84 : 0.79;

      desiredTarget.current.set(tile.x * 0.94, 0.45, tile.z * 0.94);
      desiredSpherical.current = { radius, phi, theta };
      smoothTimeRef.current = request.mode === 'FOLLOW_TOKEN' ? 0.30 : 0.38;
      isTransitioning.current = true;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request, isMobile, autoFollow]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const controls = controlsRef.current;

    // 1. Gentle living showcase orbit on Menu & Victory screens
    if (request.mode === 'MENU_ORBIT' || request.mode === 'VICTORY_ORBIT') {
      orbitAngle.current += dt * (request.mode === 'VICTORY_ORBIT' ? 0.24 : 0.12);
      const r = (request.mode === 'VICTORY_ORBIT' ? 28.5 : 33.5) * (isMobile ? 1.32 : 1.0);
      const y = (request.mode === 'VICTORY_ORBIT' ? 18.0 : 21.0) * (isMobile ? 1.24 : 1.0);
      const goalPos = scratchGoalPos.current.set(
        Math.sin(orbitAngle.current) * r,
        y,
        Math.cos(orbitAngle.current) * r
      );
      const goalTarget = scratchGoalTarget.current.set(0, 0.75, 0);
      const s = 1 - Math.exp(-3.4 * dt);
      camera.position.lerp(goalPos, s);
      if (controls) {
        controls.target.lerp(goalTarget, s);
        controls.update();
      }
      return;
    }

    // 2. Continuous real-time 3D token tracking throughout player movement
    if (
      autoFollow &&
      isMovingToken &&
      !userDragging.current &&
      activeTokenPosRef?.current
    ) {
      if (!isTransitioning.current) {
        syncSphericalFromCamera();
        isTransitioning.current = true;
      }
      const tp = activeTokenPosRef.current;
      const len = Math.hypot(tp.x, tp.z) || 1;
      const theta = Math.atan2(tp.x / len, tp.z / len);
      const ms = isMobile ? 1.22 : 1.0;

      desiredTarget.current.set(tp.x * 0.92, 0.52, tp.z * 0.92);
      desiredSpherical.current = {
        radius: 12.8 * ms,
        phi: 0.78,
        theta,
      };
      smoothTimeRef.current = 0.26;
    }

    // 3. Gamepad camera & button polling
    const gp = gamepadRef.current.poll(dt);
    if (gp) {
      if (gp.confirm || gp.cancel || gp.pause || gp.resetCamera) {
        onGamepadCommand?.(gp);
      }
      if (
        controls &&
        (Math.abs(gp.orbitX) > 0.01 || Math.abs(gp.orbitY) > 0.01 || Math.abs(gp.zoomDelta) > 0.01)
      ) {
        isTransitioning.current = false;
        const offset = camera.position.clone().sub(controls.target);
        const spherical = new THREE.Spherical().setFromVector3(offset);
        spherical.theta -= gp.orbitX * sensitivity;
        spherical.phi = THREE.MathUtils.clamp(spherical.phi - gp.orbitY * sensitivity, 0.22, 1.24);
        spherical.radius = THREE.MathUtils.clamp(spherical.radius + gp.zoomDelta * sensitivity, 8, 52);
        offset.setFromSpherical(spherical);
        camera.position.copy(controls.target).add(offset);
        enforceSafeCameraEnvelope(camera.position, controls.target);
        controls.update();
      }
    }

    // 4. Critically-damped spherical camera + target interpolation (fluid arcs around corners, zero snap/jitter)
    if (isTransitioning.current && !userDragging.current && controls) {
      const st = smoothTimeRef.current;

      smoothDampVec3(controls.target, desiredTarget.current, targetVel.current, st * 0.88, dt);

      currentSpherical.current.radius = smoothDampScalar(
        currentSpherical.current.radius,
        desiredSpherical.current.radius,
        radiusVel.current,
        st,
        dt
      );
      currentSpherical.current.phi = smoothDampScalar(
        currentSpherical.current.phi,
        desiredSpherical.current.phi,
        phiVel.current,
        st,
        dt
      );
      currentSpherical.current.theta = smoothDampAngle(
        currentSpherical.current.theta,
        desiredSpherical.current.theta,
        thetaVel.current,
        st * 1.05,
        dt
      );

      scratchSpherical.current.set(
        currentSpherical.current.radius,
        THREE.MathUtils.clamp(currentSpherical.current.phi, 0.22, 1.24),
        currentSpherical.current.theta
      );
      scratchOffset.current.setFromSpherical(scratchSpherical.current);
      camera.position.copy(controls.target).add(scratchOffset.current);

      enforceSafeCameraEnvelope(camera.position, controls.target);
      controls.update();

      const angleDiff = Math.abs(
        ((desiredSpherical.current.theta - currentSpherical.current.theta + Math.PI) % (Math.PI * 2)) - Math.PI
      );
      if (
        !isMovingToken &&
        controls.target.distanceTo(desiredTarget.current) < 0.025 &&
        Math.abs(currentSpherical.current.radius - desiredSpherical.current.radius) < 0.04 &&
        Math.abs(currentSpherical.current.phi - desiredSpherical.current.phi) < 0.008 &&
        angleDiff < 0.008
      ) {
        isTransitioning.current = false;
      }
    } else if (controls && userDragging.current) {
      enforceSafeCameraEnvelope(camera.position, controls.target);
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      enablePan
      panSpeed={0.85 * sensitivity}
      screenSpacePanning={false}
      minDistance={isMobile ? 8.2 : 6.8}
      maxDistance={isMobile ? 76 : 64}
      minPolarAngle={0.22}
      maxPolarAngle={1.26}
      rotateSpeed={0.75 * sensitivity}
      zoomSpeed={0.85 * sensitivity}
      enabled={request.mode !== 'MENU_ORBIT'}
      onStart={() => {
        userDragging.current = true;
        isTransitioning.current = false;
        targetVel.current.set(0, 0, 0);
        radiusVel.current.v = 0;
        phiVel.current.v = 0;
        thetaVel.current.v = 0;
      }}
      onEnd={() => {
        userDragging.current = false;
      }}
    />
  );
}
