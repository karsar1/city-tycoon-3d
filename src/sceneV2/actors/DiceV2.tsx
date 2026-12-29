import { useEffect, useMemo, useRef, useState } from 'react';
import { Html, RoundedBox } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { soundEngine } from '../../audio/soundEngine';
import { useI18n } from '../../i18n/i18n';
import { DICE_ARENA_CENTER_X, DICE_ARENA_CENTER_Z, DICE_TRAY_FLOOR_Y } from '../city/DiceArenaV2';
import {
  DEFAULT_DICE_ARENA,
  DIE_HALF,
  DIE_SIZE,
  DiceSimulationResult,
  getCanonicalFaceQuaternion,
  sampleDieTrajectory,
  simulateDiceThrow,
} from './dicePhysics';

interface DiceV2Props {
  values: [number, number];
  isRolling: boolean;
  rollTriggerId: number;
}

const PIP_OFFSET = DIE_SIZE * 0.255;
const PIP_R = DIE_SIZE * 0.088;
const REST_Y = DICE_TRAY_FLOOR_Y + DIE_HALF;

const PIP_LAYOUT: Record<number, Array<[number, number]>> = {
  1: [[0, 0]],
  2: [
    [-PIP_OFFSET, -PIP_OFFSET],
    [PIP_OFFSET, PIP_OFFSET],
  ],
  3: [
    [-PIP_OFFSET, -PIP_OFFSET],
    [0, 0],
    [PIP_OFFSET, PIP_OFFSET],
  ],
  4: [
    [-PIP_OFFSET, -PIP_OFFSET],
    [PIP_OFFSET, -PIP_OFFSET],
    [-PIP_OFFSET, PIP_OFFSET],
    [PIP_OFFSET, PIP_OFFSET],
  ],
  5: [
    [-PIP_OFFSET, -PIP_OFFSET],
    [PIP_OFFSET, -PIP_OFFSET],
    [0, 0],
    [-PIP_OFFSET, PIP_OFFSET],
    [PIP_OFFSET, PIP_OFFSET],
  ],
  6: [
    [-PIP_OFFSET, -PIP_OFFSET],
    [PIP_OFFSET, -PIP_OFFSET],
    [-PIP_OFFSET, 0],
    [PIP_OFFSET, 0],
    [-PIP_OFFSET, PIP_OFFSET],
    [PIP_OFFSET, PIP_OFFSET],
  ],
};

/**
 * Tactile collector-edition beveled ivory die mesh with recessed pip cups and
 * mathematically exact standard opposite-7 face placement:
 *   +Y = 1 (crimson), -Y = 6 (obsidian)
 *   -Z = 2 (obsidian), +Z = 5 (obsidian)
 *   +X = 3 (obsidian), -X = 4 (crimson)
 */
function LuxuryDieMesh() {
  const faces = useMemo(
    () => [
      { pos: [0, DIE_HALF + 0.001, 0] as [number, number, number], rot: [0, 0, 0] as [number, number, number], pips: PIP_LAYOUT[1], isRed: true },
      { pos: [0, -(DIE_HALF + 0.001), 0] as [number, number, number], rot: [Math.PI, 0, 0] as [number, number, number], pips: PIP_LAYOUT[6], isRed: false },
      { pos: [0, 0, -(DIE_HALF + 0.001)] as [number, number, number], rot: [-Math.PI / 2, 0, 0] as [number, number, number], pips: PIP_LAYOUT[2], isRed: false },
      { pos: [0, 0, DIE_HALF + 0.001] as [number, number, number], rot: [Math.PI / 2, 0, 0] as [number, number, number], pips: PIP_LAYOUT[5], isRed: false },
      { pos: [DIE_HALF + 0.001, 0, 0] as [number, number, number], rot: [0, 0, -Math.PI / 2] as [number, number, number], pips: PIP_LAYOUT[3], isRed: false },
      { pos: [-(DIE_HALF + 0.001), 0, 0] as [number, number, number], rot: [0, 0, Math.PI / 2] as [number, number, number], pips: PIP_LAYOUT[4], isRed: true },
    ],
    []
  );

  return (
    <group>
      {/* Precision beveled satin ivory body */}
      <RoundedBox args={[DIE_SIZE, DIE_SIZE, DIE_SIZE]} radius={0.088} smoothness={4} castShadow receiveShadow>
        <meshStandardMaterial color="#FBF6E9" roughness={0.3} metalness={0.06} />
      </RoundedBox>

      {/* Recessed pip cups + crisp colored inlays on all 6 faces */}
      {faces.map((f, fi) => (
        <group key={fi} position={f.pos} rotation={f.rot}>
          {f.pips.map(([px, pz], pi) => (
            <group key={pi} position={[px, 0, pz]}>
              {/* Subtle recessed ivory-bronze rim */}
              <mesh position={[0, -0.001, 0]}>
                <cylinderGeometry args={[PIP_R * 1.18, PIP_R * 1.18, 0.006, 16]} />
                <meshStandardMaterial color="#D8CEBC" roughness={0.5} />
              </mesh>
              {/* Crisp glossy colored pip inlay */}
              <mesh position={[0, 0.003, 0]}>
                <cylinderGeometry args={[PIP_R, PIP_R * 0.94, 0.01, 16]} />
                <meshStandardMaterial
                  color={f.isRed ? '#C42424' : '#1B2330'}
                  roughness={0.22}
                  metalness={0.2}
                />
              </mesh>
            </group>
          ))}
        </group>
      ))}
    </group>
  );
}

/**
 * Physics-driven 3D Dice Actor (SceneV2):
 *  - Runs a true 120 Hz rigid-body throw, bounce, roll & die-to-die collision simulation
 *  - Guaranteed 100% match to actual gameplay dice values via exact cube-symmetry remapping
 *  - Fires subtle realistic bounce/clack sounds at the exact physics impact timestamps
 *  - Displays a clean, brief golden result badge when the dice settle
 */
export function DiceV2({ values, isRolling, rollTriggerId }: DiceV2Props) {
  const { lang } = useI18n();
  const die1Ref = useRef<THREE.Group>(null);
  const die2Ref = useRef<THREE.Group>(null);
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);

  const simRef = useRef<DiceSimulationResult | null>(null);
  const rollStartMsRef = useRef(0);
  const prevTriggerRef = useRef(rollTriggerId);
  const playedImpactIdxRef = useRef(0);
  const settledChimePlayedRef = useRef(true);

  const [settledBadge, setSettledBadge] = useState<{
    key: number;
    values: [number, number];
    pos: [number, number, number];
  } | null>(null);

  const tmpPos = useMemo(() => new THREE.Vector3(), []);
  const tmpQuat = useMemo(() => new THREE.Quaternion(), []);

  // Default resting poses cleanly inside the dedicated DiceArenaV2 felt tray
  const defaultPos1 = useMemo(() => new THREE.Vector3(DICE_ARENA_CENTER_X - 0.44, REST_Y, DICE_ARENA_CENTER_Z - 0.06), []);
  const defaultPos2 = useMemo(() => new THREE.Vector3(DICE_ARENA_CENTER_X + 0.46, REST_Y, DICE_ARENA_CENTER_Z + 0.14), []);
  const defaultQuat1 = useMemo(() => getCanonicalFaceQuaternion(values[0], -0.22), [values]);
  const defaultQuat2 = useMemo(() => getCanonicalFaceQuaternion(values[1], 0.28), [values]);

  // Trigger fresh rigid-body simulation strictly inside DEFAULT_DICE_ARENA
  useEffect(() => {
    if (rollTriggerId === prevTriggerRef.current) return;
    prevTriggerRef.current = rollTriggerId;

    const sim = simulateDiceThrow(values, rollTriggerId + 17, DEFAULT_DICE_ARENA);
    simRef.current = sim;
    rollStartMsRef.current = performance.now();
    playedImpactIdxRef.current = 0;
    settledChimePlayedRef.current = false;
    setSettledBadge(null);
  }, [rollTriggerId, values]);

  // Auto-hide settled result pill smoothly after 1.6s so board stays spotless
  useEffect(() => {
    if (!settledBadge) return;
    const tid = window.setTimeout(() => setSettledBadge(null), 1650);
    return () => window.clearTimeout(tid);
  }, [settledBadge]);

  useFrame(() => {
    const d1 = die1Ref.current;
    const d2 = die2Ref.current;
    if (!d1 || !d2) return;

    const sim = simRef.current;
    if (!sim) {
      d1.position.copy(defaultPos1);
      d1.quaternion.copy(defaultQuat1);
      d2.position.copy(defaultPos2);
      d2.quaternion.copy(defaultQuat2);
      return;
    }

    // Play at natural 1x physics speed during roll; gently finish faster if 2x AI speed ended roll early
    const rawElapsed = (performance.now() - rollStartMsRef.current) / 1000;
    const elapsedSec = !isRolling && rawElapsed < sim.durationSec ? rawElapsed * 1.45 : rawElapsed;
    const clampedSec = Math.min(sim.durationSec, Math.max(0, elapsedSec));

    sampleDieTrajectory(sim.die1, sim.dt, clampedSec, tmpPos, tmpQuat);
    d1.position.copy(tmpPos);
    d1.quaternion.copy(tmpQuat);

    sampleDieTrajectory(sim.die2, sim.dt, clampedSec, tmpPos, tmpQuat);
    d2.position.copy(tmpPos);
    d2.quaternion.copy(tmpQuat);

    // Fire exact physics-synchronized impact sounds as simulation crosses each bounce/collision
    while (
      playedImpactIdxRef.current < sim.impacts.length &&
      sim.impacts[playedImpactIdxRef.current].time <= elapsedSec
    ) {
      const ev = sim.impacts[playedImpactIdxRef.current++];
      if (ev.kind === 'collide') {
        soundEngine.playDiceClack(ev.intensity);
      } else if (ev.kind === 'wall') {
        soundEngine.playDiceWallBounce(ev.intensity);
      } else {
        soundEngine.playDiceBounce(ev.intensity);
      }
    }

    // Subtle expanding golden settle rings right when both dice land cleanly
    const settleAge = elapsedSec - (sim.durationSec - 0.12);
    const updateRing = (ring: THREE.Mesh | null, fPos: [number, number, number]) => {
      if (!ring) return;
      if (settleAge > 0 && settleAge < 0.55) {
        const u = settleAge / 0.55;
        ring.visible = true;
        ring.position.set(fPos[0], DICE_TRAY_FLOOR_Y + 0.016, fPos[2]);
        const s = 0.65 + u * 1.45;
        ring.scale.set(s, s, 1);
        (ring.material as THREE.MeshBasicMaterial).opacity = (1 - u) * 0.52;
      } else {
        ring.visible = false;
      }
    };
    updateRing(ring1Ref.current, sim.finalPos1);
    updateRing(ring2Ref.current, sim.finalPos2);

    // Trigger settle chime + crisp floating number summary right when dice finish rolling
    if (!settledChimePlayedRef.current && elapsedSec >= sim.durationSec - 0.02) {
      settledChimePlayedRef.current = true;
      const isDouble = values[0] === values[1];
      soundEngine.playDiceSettle(isDouble);
      setSettledBadge({
        key: rollTriggerId,
        values: [values[0], values[1]],
        pos: [
          (sim.finalPos1[0] + sim.finalPos2[0]) * 0.5,
          DICE_TRAY_FLOOR_Y + 1.12,
          (sim.finalPos1[2] + sim.finalPos2[2]) * 0.5,
        ],
      });
    }

    void isRolling;
  });

  const isDouble = settledBadge && settledBadge.values[0] === settledBadge.values[1];

  return (
    <group name="DiceV2">
      <group ref={die1Ref} position={defaultPos1}>
        <LuxuryDieMesh />
      </group>
      <group ref={die2Ref} position={defaultPos2}>
        <LuxuryDieMesh />
      </group>

      {/* Subtle golden settle shimmer rings beneath each die */}
      <mesh ref={ring1Ref} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.34, 0.44, 28]} />
        <meshBasicMaterial color="#F6CE6B" transparent opacity={0} depthWrite={false} />
      </mesh>
      <mesh ref={ring2Ref} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.34, 0.44, 28]} />
        <meshBasicMaterial color="#F6CE6B" transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* Brief crisp floating dice result pill synced 1:1 with the landed faces */}
      {settledBadge && (
        <group position={settledBadge.pos}>
          <Html center distanceFactor={20} style={{ pointerEvents: 'none' }}>
            <div
              style={{
                background: isDouble
                  ? 'linear-gradient(180deg, #FFF7DB 0%, #F7DF9C 100%)'
                  : 'linear-gradient(180deg, #FDF9F0 0%, #EFE5D1 100%)',
                color: isDouble ? '#8A4B08' : '#231F1D',
                border: isDouble ? '2px solid #D99B26' : '2px solid #B59968',
                borderRadius: '999px',
                padding: '4px 12px',
                fontWeight: 900,
                fontSize: '14px',
                letterSpacing: '0.02em',
                whiteSpace: 'nowrap',
                boxShadow: '0 6px 18px rgba(18, 22, 30, 0.28)',
              }}
            >
              {settledBadge.values[0]} + {settledBadge.values[1]} ={' '}
              {settledBadge.values[0] + settledBadge.values[1]}
              {isDouble ? (lang === 'ru' ? ' · ДУБЛЬ!' : ' · DOUBLE!') : ''}
            </div>
          </Html>
        </group>
      )}
    </group>
  );
}
