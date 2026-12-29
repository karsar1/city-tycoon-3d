import { MutableRefObject, useEffect, useRef } from 'react';
import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { GamepadPoller } from '../../platform/gamepadManager';
import { CameraRequest } from '../types';
import { getTileOutwardNormal, getTileTransform } from '../worldLayout';

interface CameraRigV2Props {
  request: CameraRequest;
  isMobile: boolean;
  sensitivity: number;
  autoFollow: boolean;
  isMovingToken?: boolean;
  activeTokenPosRef?: MutableRefObject<THREE.Vector3 | null>;
  onGamepadCommand?: (cmd: {
    confirm?: boolean;
    cancel?: boolean;
    pause?: boolean;
    resetCamera?: boolean;
  }) => void;
}

/** Critically-damped 1D spring (zero overshoot, velocity-continuous cinematic camera). */
function smoothDampScalar(
  current: number,
  target: number,
  velRef: { v: number },
  smoothTime: number,
  dt: number
): number {
  const st = Math.max(0.0001, smoothTime);
  const omega = 2 / st;
  const x = omega * dt;
  const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = current - target;
  const temp = (velRef.v + omega * change) * dt;
  velRef.v = (velRef.v - omega * temp) * exp;
  let out = target + (change + temp) * exp;
  if (target - current > 0 === out > target) {
    out = target;
    velRef.v = 0;
  }
  return out;
}

function smoothDampVec3(
  cur: THREE.Vector3,
  tgt: THREE.Vector3,
  vel: THREE.Vector3,
  smoothTime: number,
  dt: number
) {
  const vx = { v: vel.x };
  const vy = { v: vel.y };
  const vz = { v: vel.z };
  cur.x = smoothDampScalar(cur.x, tgt.x, vx, smoothTime, dt);
  cur.y = smoothDampScalar(cur.y, tgt.y, vy, smoothTime, dt);
  cur.z = smoothDampScalar(cur.z, tgt.z, vz, smoothTime, dt);
  vel.set(vx.v, vy.v, vz.v);
}

/**
 * Calibrated Golden-Hour Hero Camera Rig (SceneV2):
 *  - Default OVERVIEW matches the breathtaking symmetric-elevated composition of the reference
 *    (all 40 ivory tiles readable upright + Central Spire + Stadium + Lagoon + Helipad +
 *     West Harbor Suspension Bridge + East TV Tower framed cleanly in one golden panorama!).
 *  - Supports all 5 interactive user modes (ISOMETRIC, TOP_DOWN, OVERVIEW, CITY_VIEW, FOLLOW_TOKEN)
 *    with strict manual-control priority when autoFollow is disabled.
 */
export function CameraRigV2({
  request,
  isMobile,
  sensitivity,
  autoFollow,
  isMovingToken = false,
  activeTokenPosRef,
  onGamepadCommand,
}: CameraRigV2Props) {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const gamepadRef = useRef<GamepadPoller | null>(null);

  const desiredPos = useRef(new THREE.Vector3(0, isMobile ? 37.5 : 31.2, isMobile ? 31.5 : 26.8));
  const desiredTarget = useRef(new THREE.Vector3(0, 0.0, 0.15));
  const posVel = useRef(new THREE.Vector3());
  const targetVel = useRef(new THREE.Vector3());

  const userDraggingRef = useRef(false);
  const manualOverrideRef = useRef(false);
  const transitionActiveRef = useRef(false);
  const lastNonceRef = useRef(-1);
  const smoothTimeRef = useRef(0.45);

  useEffect(() => {
    gamepadRef.current = new GamepadPoller();
  }, []);

  // Recompute target pose whenever an explicit camera mode request arrives
  useEffect(() => {
    if (request.nonce === lastNonceRef.current) return;
    lastNonceRef.current = request.nonce;

    const isAutoEvent =
      request.mode === 'DICE_FOCUS' ||
      request.mode === 'TILE_LANDING' ||
      request.mode === 'PROPERTY_FOCUS' ||
      request.mode === 'BUILD_FOCUS';

    if (isAutoEvent && !autoFollow) return;

    manualOverrideRef.current = false;
    transitionActiveRef.current = true;
    const mob = isMobile ? 1.24 : 1.0;

    switch (request.mode) {
      case 'MENU_ORBIT':
      case 'VICTORY_ORBIT':
        smoothTimeRef.current = 0.7;
        desiredTarget.current.set(0, 0.8, 0);
        desiredPos.current.set(0, 25.5 * mob, 24.5 * mob);
        break;

      case 'OVERVIEW':
        // Hero reference composition: elevated South-looking-North panorama framing ALL 40 upright tiles,
        // West Harbor Crimson Suspension Bridge, East Observation TV Tower, and Central Metropolis!
        smoothTimeRef.current = 0.48;
        desiredTarget.current.set(0, 0.0, 0.15);
        desiredPos.current.set(0, 31.2 * mob, 26.8 * mob);
        break;

      case 'ISOMETRIC':
        // Collector 3/4 golden-hour angle highlighting skyscraper hierarchy & West bridge
        smoothTimeRef.current = 0.5;
        desiredTarget.current.set(0, 0.4, 0);
        desiredPos.current.set(-19.5 * mob, 23.5 * mob, 22.2 * mob);
        break;

      case 'TOP_DOWN':
        smoothTimeRef.current = 0.45;
        desiredTarget.current.set(0, 0, 0);
        desiredPos.current.set(0, 39.5 * mob, 1.8);
        break;

      case 'CITY_VIEW':
        // Dramatic low-angle architectural fly-in showcasing Central Spire, Stadium, Lagoon & Helipad
        smoothTimeRef.current = 0.55;
        desiredTarget.current.set(0.3, 1.8, -0.4);
        desiredPos.current.set(-9.8, 9.6, 13.8);
        break;

      case 'DICE_FOCUS':
        smoothTimeRef.current = 0.34;
        desiredTarget.current.set(0, 0.5, 6.2);
        desiredPos.current.set(0, 12.2 * mob, 15.8 * mob);
        break;

      case 'FOLLOW_TOKEN':
      case 'TILE_LANDING':
      case 'PROPERTY_FOCUS':
      case 'BUILD_FOCUS': {
        const idx = request.spaceIndex ?? 0;
        const tile = getTileTransform(idx);
        const [nx, nz] = getTileOutwardNormal(idx);
        const dist = request.mode === 'BUILD_FOCUS' ? 9.5 : 11.2;
        const height = request.mode === 'BUILD_FOCUS' ? 8.6 : 10.6;
        smoothTimeRef.current = 0.42;
        desiredTarget.current.set(tile.x * 0.85, 0.45, tile.z * 0.85);
        desiredPos.current.set(
          tile.x + nx * dist * mob,
          height * mob,
          tile.z + nz * dist * mob
        );
        break;
      }
    }
  }, [request, isMobile, autoFollow]);

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const controls = controlsRef.current;

    // Poll optional Gamepad input cleanly
    if (gamepadRef.current) {
      const gp = gamepadRef.current.poll(dt);
      if (gp && controls) {
        if (Math.abs(gp.orbitX) > 0.001 || Math.abs(gp.orbitY) > 0.001 || Math.abs(gp.zoomDelta) > 0.001) {
          manualOverrideRef.current = true;
          transitionActiveRef.current = false;
          const offset = camera.position.clone().sub(controls.target);
          const spherical = new THREE.Spherical().setFromVector3(offset);
          spherical.theta -= gp.orbitX * sensitivity;
          spherical.phi = THREE.MathUtils.clamp(spherical.phi + gp.orbitY * sensitivity, 0.16, 1.32);
          spherical.radius = THREE.MathUtils.clamp(spherical.radius + gp.zoomDelta, 9, 58);
          camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(spherical));
        }
        if (onGamepadCommand && (gp.confirm || gp.cancel || gp.pause || gp.resetCamera)) {
          onGamepadCommand({
            confirm: gp.confirm,
            cancel: gp.cancel,
            pause: gp.pause,
            resetCamera: gp.resetCamera,
          });
        }
      }
    }

    // Majestic slow orbital glide in Main Menu & Victory screens
    if ((request.mode === 'MENU_ORBIT' || request.mode === 'VICTORY_ORBIT') && !userDraggingRef.current) {
      const a = clock.getElapsedTime() * 0.11;
      const r = isMobile ? 31 : 26;
      desiredTarget.current.set(0, 0.8, 0);
      desiredPos.current.set(Math.sin(a) * r, isMobile ? 25.5 : 21.5, Math.cos(a) * r);
      transitionActiveRef.current = true;
    }

    // Live token follow ONLY when autoFollow is ON and a token is actively hopping
    if (
      autoFollow &&
      isMovingToken &&
      activeTokenPosRef?.current &&
      !userDraggingRef.current &&
      !manualOverrideRef.current
    ) {
      const p = activeTokenPosRef.current;
      const len = Math.hypot(p.x, p.z) || 1;
      const nx = p.x / len;
      const nz = p.z / len;
      desiredTarget.current.set(p.x * 0.82, 0.4, p.z * 0.82);
      desiredPos.current.set(p.x + nx * 10.5, 11.4, p.z + nz * 10.5);
      smoothTimeRef.current = 0.28;
      transitionActiveRef.current = true;
    }

    if (transitionActiveRef.current && !userDraggingRef.current && !manualOverrideRef.current && controls) {
      smoothDampVec3(camera.position, desiredPos.current, posVel.current, smoothTimeRef.current, dt);
      smoothDampVec3(controls.target, desiredTarget.current, targetVel.current, smoothTimeRef.current, dt);

      // Keep camera safely above buildings & tabletop
      if (camera.position.y < 3.6) camera.position.y = 3.6;

      if (
        request.mode !== 'MENU_ORBIT' &&
        request.mode !== 'VICTORY_ORBIT' &&
        !isMovingToken &&
        camera.position.distanceTo(desiredPos.current) < 0.06 &&
        controls.target.distanceTo(desiredTarget.current) < 0.04
      ) {
        transitionActiveRef.current = false;
      }
    }

    controls?.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.075}
      rotateSpeed={0.62 * sensitivity}
      zoomSpeed={0.85 * sensitivity}
      panSpeed={0.75 * sensitivity}
      minDistance={9.5}
      maxDistance={58}
      minPolarAngle={0.14}
      maxPolarAngle={1.3}
      onStart={() => {
        userDraggingRef.current = true;
        manualOverrideRef.current = true;
        transitionActiveRef.current = false;
      }}
      onEnd={() => {
        userDraggingRef.current = false;
      }}
    />
  );
}
