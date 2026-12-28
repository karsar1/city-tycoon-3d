import { useEffect, useMemo, useRef } from 'react';
import { RoundedBox, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GraphicsQuality } from '../storage/settingsStore';
import { CITY_TOP_Y, INNER_HALF } from './boardLayout';
import { CityDistrictPrefabs } from './CityDistrictPrefabs';
import { enhanceObjectMaterials } from './enhanceMaterial';
import {
  asphaltTexture,
  createWaterMaterial,
  paverTexture,
} from './proceduralTextures';

const MODEL_BASE = `${import.meta.env.BASE_URL}models/`;

interface CentralCity3DProps {
  quality: GraphicsQuality;
}

function GLBProp({
  file,
  position,
  rotationY = 0,
  scale = 1,
  tintColor,
}: {
  file: string;
  position: [number, number, number];
  rotationY?: number;
  scale?: number | [number, number, number];
  tintColor?: string;
}) {
  const { scene } = useGLTF(`${MODEL_BASE}${file}`);
  const cloned = useMemo(() => {
    const c = scene.clone(true);
    enhanceObjectMaterials(c);
    if (tintColor) {
      c.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mesh = child as THREE.Mesh;
          if (mesh.material instanceof THREE.MeshStandardMaterial) {
            const mName = mesh.material.name || '';
            if (mName.includes('CarBody') || mName.includes('BusBody')) {
              const mat = mesh.material.clone();
              mat.color.set(tintColor);
              mat.metalness = 0.65;
              mat.roughness = 0.24;
              mesh.material = mat;
            }
          }
        }
      });
    }
    return c;
  }, [scene, tintColor]);

  return (
    <primitive
      object={cloned}
      position={position}
      rotation={[0, rotationY, 0]}
      scale={scale}
    />
  );
}

/**
 * Благоустроенный городской канал (z = 3.85, ширина 2.25) с каменными набережными,
 * двумя боковыми мостами и центральной каменной мост-площадью под Dice3D.
 * Катера ходят раздельно по западному и восточному рукавам, не пересекая мост.
 */
function ScenicCanal() {
  const waterMat = useMemo(() => createWaterMaterial('#3F7E9B', '#1C4B66'), []);
  useEffect(() => () => waterMat.dispose(), [waterMat]);

  useFrame(({ clock }) => {
    waterMat.uniforms.uTime.value = clock.getElapsedTime();
  });

  return (
    <group name="ScenicCanal">
      {/* Тёмное дно канала под водой (z ∈ [2.68, 5.02]) */}
      <mesh position={[0, CITY_TOP_Y + 0.005, 3.85]} receiveShadow>
        <boxGeometry args={[18.95, 0.02, 2.38]} />
        <meshStandardMaterial color="#122B3B" roughness={0.95} metalness={0.0} />
      </mesh>
      {/* Русло канала — открытая водная гладь (y = CITY_TOP_Y + 0.062, выше дна, ниже набережных и мостов) */}
      <mesh position={[0, CITY_TOP_Y + 0.062, 3.85]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[18.9, 2.34]} />
        <primitive object={waterMat} attach="material" />
      </mesh>
      {/* Гранитные набережные стены (z = 2.64 и 5.06) */}
      <mesh position={[0, CITY_TOP_Y + 0.095, 2.64]} receiveShadow castShadow>
        <boxGeometry args={[18.95, 0.11, 0.22]} />
        <meshStandardMaterial color="#C8C4BA" roughness={0.86} metalness={0.02} />
      </mesh>
      <mesh position={[0, CITY_TOP_Y + 0.095, 5.06]} receiveShadow castShadow>
        <boxGeometry args={[18.95, 0.11, 0.22]} />
        <meshStandardMaterial color="#C8C4BA" roughness={0.86} metalness={0.02} />
      </mesh>

      {/* Полосы мокрого камня у воды */}
      <mesh position={[0, CITY_TOP_Y + 0.052, 2.775]}>
        <boxGeometry args={[18.95, 0.03, 0.05]} />
        <meshStandardMaterial color="#5E6A70" roughness={0.35} metalness={0.1} />
      </mesh>
      <mesh position={[0, CITY_TOP_Y + 0.052, 4.925]}>
        <boxGeometry args={[18.95, 0.03, 0.05]} />
        <meshStandardMaterial color="#5E6A70" roughness={0.35} metalness={0.1} />
      </mesh>
      {/* Низкие гранитные парапеты на боковых дорожных мостах (x = ±8.17) */}
      <mesh position={[-8.17, CITY_TOP_Y + 0.105, 3.85]} castShadow>
        <boxGeometry args={[0.1, 0.07, 2.45]} />
        <meshStandardMaterial color="#B5B2AA" roughness={0.88} />
      </mesh>
      <mesh position={[8.17, CITY_TOP_Y + 0.105, 3.85]} castShadow>
        <boxGeometry args={[0.1, 0.07, 2.45]} />
        <meshStandardMaterial color="#B5B2AA" roughness={0.88} />
      </mesh>

      {/* Центральная каменная мост-площадь под Dice3D (x ∈ [-1.25, +1.25], z ∈ [2.6, 5.1]) */}
      <RoundedBox
        args={[2.5, 0.13, 2.55]}
        radius={0.03}
        position={[0, CITY_TOP_Y + 0.02, 3.85]}
        receiveShadow
        castShadow
      >
        <meshStandardMaterial color="#CFCBC2" roughness={0.86} metalness={0.02} />
      </RoundedBox>
      {/* Гранитные парапеты центральной мост-площади */}
      <mesh position={[-1.22, CITY_TOP_Y + 0.11, 3.85]} castShadow>
        <boxGeometry args={[0.1, 0.08, 2.55]} />
        <meshStandardMaterial color="#B5B2AA" roughness={0.88} />
      </mesh>
      <mesh position={[1.22, CITY_TOP_Y + 0.11, 3.85]} castShadow>
        <boxGeometry args={[0.1, 0.08, 2.55]} />
        <meshStandardMaterial color="#B5B2AA" roughness={0.88} />
      </mesh>

      {/* Два боковых моста через канал (x = -4.6 и +4.6) */}
      <GLBProp file="harbor_bridge.glb" position={[-4.6, CITY_TOP_Y - 0.12, 3.85]} rotationY={Math.PI / 2} scale={0.54} />
      <GLBProp file="harbor_bridge.glb" position={[4.6, CITY_TOP_Y - 0.12, 3.85]} rotationY={Math.PI / 2} scale={0.54} />

      {/* Раздельные катера на западном и восточном рукавах канала */}
      <CanalBoat minX={-7.4} maxX={-1.7} z={3.85} phase={0} speed={0.28} />
      <CanalBoat minX={1.7} maxX={7.4} z={3.85} phase={Math.PI} speed={0.24} />
    </group>
  );
}

function CanalBoat({
  minX,
  maxX,
  z,
  phase,
  speed,
}: {
  minX: number;
  maxX: number;
  z: number;
  phase: number;
  speed: number;
}) {
  const ref = useRef<THREE.Group>(null);
  const mid = (minX + maxX) * 0.5;
  const amp = (maxX - minX) * 0.5;

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.getElapsedTime() * speed + phase;
    const x = mid + Math.sin(t) * amp;
    const dir = Math.cos(t) >= 0 ? Math.PI / 2 : -Math.PI / 2;
    ref.current.position.set(x, CITY_TOP_Y + 0.095, z);
    ref.current.rotation.set(0, dir, 0);
  });

  return (
    <group ref={ref}>
      <RoundedBox args={[0.22, 0.08, 0.52]} radius={0.035} castShadow>
        <meshStandardMaterial color="#E8ECEF" roughness={0.35} metalness={0.08} />
      </RoundedBox>
      <RoundedBox args={[0.15, 0.07, 0.22]} radius={0.02} position={[0, 0.065, -0.04]}>
        <meshStandardMaterial color="#2C5D8A" roughness={0.38} />
      </RoundedBox>
    </group>
  );
}

function TrafficCar({
  file,
  path,
  speed,
  phase,
  scale,
  tint,
}: {
  file: string;
  path: Array<[number, number]>;
  speed: number;
  phase: number;
  scale: number;
  tint?: string;
}) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const n = path.length;
    const u = (((clock.getElapsedTime() * speed + phase) % 1) + 1) % 1;
    const idxF = u * n;
    const i0 = Math.floor(idxF) % n;
    const i1 = (i0 + 1) % n;
    const f = idxF - Math.floor(idxF);
    const x = THREE.MathUtils.lerp(path[i0][0], path[i1][0], f);
    const z = THREE.MathUtils.lerp(path[i0][1], path[i1][1], f);
    const rotY = Math.atan2(path[i1][0] - path[i0][0], path[i1][1] - path[i0][1]);
    ref.current.position.set(x, CITY_TOP_Y + 0.082, z);
    ref.current.rotation.set(0, rotY, 0);
  });
  return (
    <group ref={ref}>
      <GLBProp file={file} position={[0, 0, 0]} scale={scale} tintColor={tint} />
    </group>
  );
}

/** Дорожная разметка (осевые, центральные и Т-образные переходы, стоп-линии) */
function RoadMarkings() {
  const stripeMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#E4E9F0', transparent: true, opacity: 0.78 }),
    []
  );
  useEffect(() => () => stripeMat.dispose(), [stripeMat]);

  const y = CITY_TOP_Y + 0.084;
  const xDashes = [-7.0, -5.5, -4.0, -2.5, 2.5, 4.0, 5.5, 7.0];
  const zDashes = [-6.8, -5.3, -3.9, -0.5, 1.0, 6.2];
  const zebra = [-0.52, -0.26, 0.0, 0.26, 0.52];

  return (
    <group name="RoadMarkings">
      {/* Пунктирная осевая на главной улице z = -2.2 */}
      {xDashes.map((x, i) => (
        <mesh key={`xd_${i}`} position={[x, y, -2.2]} rotation={[-Math.PI / 2, 0, 0]} material={stripeMat}>
          <planeGeometry args={[0.72, 0.06]} />
        </mesh>
      ))}
      {/* Пунктирная осевая на центральной авеню x = 0 */}
      {zDashes.map((z, i) => (
        <mesh key={`zd_${i}`} position={[0, y, z]} rotation={[-Math.PI / 2, 0, 0]} material={stripeMat}>
          <planeGeometry args={[0.06, 0.72]} />
        </mesh>
      ))}
      {/* Зебры и стоп-линии на центральном перекрёстке (0, -2.2) */}
      {zebra.map((o, i) => (
        <group key={`cz_${i}`}>
          <mesh position={[o, y, -1.32]} rotation={[-Math.PI / 2, 0, 0]} material={stripeMat}>
            <planeGeometry args={[0.14, 0.42]} />
          </mesh>
          <mesh position={[o, y, -3.08]} rotation={[-Math.PI / 2, 0, 0]} material={stripeMat}>
            <planeGeometry args={[0.14, 0.42]} />
          </mesh>
          <mesh position={[-0.92, y, -2.2 + o]} rotation={[-Math.PI / 2, 0, 0]} material={stripeMat}>
            <planeGeometry args={[0.42, 0.14]} />
          </mesh>
          <mesh position={[0.92, y, -2.2 + o]} rotation={[-Math.PI / 2, 0, 0]} material={stripeMat}>
            <planeGeometry args={[0.42, 0.14]} />
          </mesh>
        </group>
      ))}
      {/* Стоп-линии перед центральным перекрёстком */}
      <mesh position={[0, y, -0.96]} rotation={[-Math.PI / 2, 0, 0]} material={stripeMat}>
        <planeGeometry args={[1.32, 0.07]} />
      </mesh>
      <mesh position={[0, y, -3.44]} rotation={[-Math.PI / 2, 0, 0]} material={stripeMat}>
        <planeGeometry args={[1.32, 0.07]} />
      </mesh>
      <mesh position={[-1.28, y, -2.2]} rotation={[-Math.PI / 2, 0, 0]} material={stripeMat}>
        <planeGeometry args={[0.07, 1.24]} />
      </mesh>
      <mesh position={[1.28, y, -2.2]} rotation={[-Math.PI / 2, 0, 0]} material={stripeMat}>
        <planeGeometry args={[0.07, 1.24]} />
      </mesh>

      {/* Т-образные пешеходные переходы на примыканиях к внешнему кольцу */}
      {zebra.map((o, i) => (
        <group key={`tz_${i}`}>
          {/* Северный (0, -7.85) */}
          <mesh position={[o, y, -7.85]} rotation={[-Math.PI / 2, 0, 0]} material={stripeMat}>
            <planeGeometry args={[0.13, 0.36]} />
          </mesh>
          {/* Южный (0, 7.85) */}
          <mesh position={[o, y, 7.85]} rotation={[-Math.PI / 2, 0, 0]} material={stripeMat}>
            <planeGeometry args={[0.13, 0.36]} />
          </mesh>
          {/* Западный (-7.85, -2.2) */}
          <mesh position={[-7.85, y, -2.2 + o]} rotation={[-Math.PI / 2, 0, 0]} material={stripeMat}>
            <planeGeometry args={[0.36, 0.13]} />
          </mesh>
          {/* Восточный (7.85, -2.2) */}
          <mesh position={[7.85, y, -2.2 + o]} rotation={[-Math.PI / 2, 0, 0]} material={stripeMat}>
            <planeGeometry args={[0.36, 0.13]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** 4 архитектурных светофора с консольными стрелами на углах центрального перекрёстка */
function InstancedTrafficSignals() {
  const baseY = CITY_TOP_Y + 0.08;
  const corners: Array<{ x: number; z: number; rotY: number; green: boolean }> = [
    { x: -0.90, z: -3.10, rotY: 0, green: true },
    { x: 0.90, z: -3.10, rotY: -Math.PI / 2, green: false },
    { x: 0.90, z: -1.30, rotY: Math.PI, green: true },
    { x: -0.90, z: -1.30, rotY: Math.PI / 2, green: false },
  ];

  return (
    <group name="IntersectionTrafficSignals">
      {corners.map((c, i) => (
        <group key={`sig_${i}`} position={[c.x, baseY, c.z]} rotation={[0, c.rotY, 0]}>
          <mesh position={[0, 0.38, 0]} castShadow>
            <cylinderGeometry args={[0.024, 0.032, 0.76, 8]} />
            <meshStandardMaterial color="#2D3644" metalness={0.76} roughness={0.34} />
          </mesh>
          <mesh position={[0.22, 0.72, 0]} castShadow>
            <boxGeometry args={[0.46, 0.032, 0.032]} />
            <meshStandardMaterial color="#2D3644" metalness={0.76} roughness={0.34} />
          </mesh>
          {/* Корпус светофора */}
          <mesh position={[0.38, 0.66, 0]} castShadow>
            <boxGeometry args={[0.08, 0.16, 0.06]} />
            <meshStandardMaterial color="#1E2530" metalness={0.5} roughness={0.4} />
          </mesh>
          {/* Чёткие линзы красного и зелёного сигналов */}
          <mesh position={[0.38, 0.70, 0.033]}>
            <sphereGeometry args={[0.018, 6, 6]} />
            <meshBasicMaterial color={c.green ? '#4A1D1D' : '#EF4444'} />
          </mesh>
          <mesh position={[0.38, 0.62, 0.033]}>
            <sphereGeometry args={[0.018, 6, 6]} />
            <meshBasicMaterial color={c.green ? '#22C55E' : '#183D28'} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Архитектурные гранитно-стальные тумбы (bollards) вдоль обеих набережных канала */
function InstancedCanalBollards() {
  const postRef = useRef<THREE.InstancedMesh>(null);
  const capRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const positions = useMemo<Array<[number, number]>>(() => {
    const out: Array<[number, number]> = [];
    for (let x = -7.6; x <= 7.6; x += 0.95) {
      if (Math.abs(x) <= 1.38) continue; // пропуск центральной мост-площади
      if (Math.abs(Math.abs(x) - 4.6) <= 0.65) continue; // пропуск боковых мостов
      if (Math.abs(x) >= 8.05) continue; // пропуск внешних дорог
      out.push([x, 2.64]);
      out.push([x, 5.06]);
    }
    return out;
  }, []);

  useEffect(() => {
    if (!postRef.current || !capRef.current) return;
    const baseY = CITY_TOP_Y + 0.15;
    positions.forEach(([x, z], i) => {
      dummy.position.set(x, baseY + 0.075, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postRef.current!.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, baseY + 0.16, z);
      dummy.updateMatrix();
      capRef.current!.setMatrixAt(i, dummy.matrix);
    });
    postRef.current.instanceMatrix.needsUpdate = true;
    capRef.current.instanceMatrix.needsUpdate = true;
  }, [positions, dummy]);

  return (
    <group name="CanalBollards">
      <instancedMesh ref={postRef} args={[undefined, undefined, positions.length]} castShadow>
        <cylinderGeometry args={[0.028, 0.034, 0.15, 8]} />
        <meshStandardMaterial color="#384352" metalness={0.68} roughness={0.38} />
      </instancedMesh>
      <instancedMesh ref={capRef} args={[undefined, undefined, positions.length]}>
        <cylinderGeometry args={[0.026, 0.026, 0.026, 8]} />
        <meshBasicMaterial color="#F1DDB9" />
      </instancedMesh>
    </group>
  );
}

/** 32 инстансированных уличных фонаря вдоль всех проспектов и набережных */
function InstancedStreetLamps({ positions, baseY }: { positions: Array<[number, number]>; baseY: number }) {
  const poleRef = useRef<THREE.InstancedMesh>(null);
  const bulbRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    if (!poleRef.current || !bulbRef.current) return;
    positions.forEach(([x, z], i) => {
      dummy.position.set(x, baseY + 0.34, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poleRef.current!.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, baseY + 0.70, z);
      dummy.updateMatrix();
      bulbRef.current!.setMatrixAt(i, dummy.matrix);
    });
    poleRef.current.instanceMatrix.needsUpdate = true;
    bulbRef.current.instanceMatrix.needsUpdate = true;
  }, [positions, baseY, dummy]);

  return (
    <group name="StreetLamps">
      <instancedMesh ref={poleRef} args={[undefined, undefined, positions.length]} castShadow>
        <cylinderGeometry args={[0.022, 0.03, 0.68, 6]} />
        <meshStandardMaterial color="#334155" metalness={0.72} roughness={0.36} />
      </instancedMesh>
      <instancedMesh ref={bulbRef} args={[undefined, undefined, positions.length]}>
        <sphereGeometry args={[0.055, 8, 8]} />
        <meshBasicMaterial color="#FFE3B3" />
      </instancedMesh>
    </group>
  );
}

/**
 * Сплошная 4-квартальная городская структура (19.2 × 19.2):
 * - Архитектурная бетонно-каменная база вместо пустых зелёных прямоугольников.
 * - Чёткая сетка асфальтовых проспектов (x=0, z=-2.2, x=±8.75, z=±8.75).
 * - Канал z=3.85 с центральной мост-площадью под Dice3D и 2 боковыми мостами.
 * - Детерминированные террасные ансамбли CityDistrictPrefabs + 32 фонаря + 6 машин.
 */
export function CentralCity3D({ quality }: CentralCity3DProps) {
  const paverMap = useMemo(() => paverTexture(), []);
  const asphaltMap = useMemo(() => asphaltTexture(), []);

  const showTraffic = quality !== 'low';

  // 32 уличных фонаря вдоль всех проспектов и обеих набережных канала
  const lampPositions = useMemo<Array<[number, number]>>(
    () => [
      // Западный и восточный внутренние бульвары
      [-8.05, -7.2], [-8.05, -4.6], [-8.05, -0.6], [-8.05, 1.8],
      [8.05, -7.2], [8.05, -4.6], [8.05, -0.6], [8.05, 1.8],
      // Главная горизонтальная улица z = -2.2
      [-6.2, -1.42], [-3.2, -1.42], [3.2, -1.42], [6.2, -1.42],
      [-6.2, -2.98], [-3.2, -2.98], [3.2, -2.98], [6.2, -2.98],
      // Набережная северного берега канала
      [-6.8, 2.48], [-4.2, 2.48], [-1.8, 2.48], [1.8, 2.48], [4.2, 2.48], [6.8, 2.48],
      // Набережная южного берега канала
      [-6.8, 5.22], [-4.2, 5.22], [-1.8, 5.22], [1.8, 5.22], [4.2, 5.22], [6.8, 5.22],
      // Центральная авеню x = 0
      [-0.86, -6.2], [0.86, -6.2], [-0.86, -0.2], [0.86, -0.2],
    ],
    []
  );

  // Точные осевые траектории трафика по существующим дорогам (без заездов на здания)
  const outerRingLoop: Array<[number, number]> = [
    [-8.75, -8.75],
    [8.75, -8.75],
    [8.75, -2.2],
    [-8.75, -2.2],
  ];
  const southCrossLoop: Array<[number, number]> = [
    [-8.75, -2.2],
    [8.75, -2.2],
    [8.75, 8.75],
    [-8.75, 8.75],
  ];

  const innerSize = INNER_HALF * 2 - 0.06;
  const halfInner = innerSize / 2;
  const canalNorthZ = 2.68;
  const canalSouthZ = 5.02;
  const northDepth = canalNorthZ + halfInner;
  const northCenterZ = -halfInner + northDepth / 2;
  const southDepth = halfInner - canalSouthZ;
  const southCenterZ = canalSouthZ + southDepth / 2;

  return (
    <group name="StructuredUrbanMetropolis">
      {/* Архитектурное бетонно-каменное основание, разделённое руслом канала (z ∈ [2.68, 5.02]) */}
      <mesh position={[0, CITY_TOP_Y + 0.02, northCenterZ]} receiveShadow>
        <boxGeometry args={[innerSize, 0.1, northDepth]} />
        <meshStandardMaterial map={paverMap} color="#C8C4BA" roughness={0.88} metalness={0.02} />
      </mesh>
      <mesh position={[0, CITY_TOP_Y + 0.02, southCenterZ]} receiveShadow>
        <boxGeometry args={[innerSize, 0.1, southDepth]} />
        <meshStandardMaterial map={paverMap} color="#C8C4BA" roughness={0.88} metalness={0.02} />
      </mesh>

      {/* ===== ЧЁТКАЯ СЕТКА АСФАЛЬТОВЫХ ПРОСПЕКТОВ ===== */}
      {/* Внешнее внутреннее кольцо x=±8.75, z=±8.75 (ширина 1.15) */}
      <mesh position={[0, CITY_TOP_Y + 0.076, -8.75]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[innerSize, 1.15]} />
        <meshStandardMaterial map={asphaltMap} color="#343C48" roughness={0.9} metalness={0.04} />
      </mesh>
      <mesh position={[0, CITY_TOP_Y + 0.076, 8.75]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[innerSize, 1.15]} />
        <meshStandardMaterial map={asphaltMap} color="#343C48" roughness={0.9} metalness={0.04} />
      </mesh>
      <mesh position={[-8.75, CITY_TOP_Y + 0.076, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[1.15, innerSize]} />
        <meshStandardMaterial map={asphaltMap} color="#343C48" roughness={0.9} metalness={0.04} />
      </mesh>
      <mesh position={[8.75, CITY_TOP_Y + 0.076, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[1.15, innerSize]} />
        <meshStandardMaterial map={asphaltMap} color="#343C48" roughness={0.9} metalness={0.04} />
      </mesh>

      {/* Центральная авеню Север ↔ Юг (x = 0.0, ширина 1.5) */}
      <mesh position={[0, CITY_TOP_Y + 0.077, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[1.5, innerSize]} />
        <meshStandardMaterial map={asphaltMap} color="#343C48" roughness={0.9} metalness={0.04} />
      </mesh>
      {/* Горизонтальный деловой проспект Запад ↔ Восток (z = -2.2, ширина 1.4) */}
      <mesh position={[0, CITY_TOP_Y + 0.077, -2.2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[innerSize, 1.4]} />
        <meshStandardMaterial map={asphaltMap} color="#343C48" roughness={0.9} metalness={0.04} />
      </mesh>

      {/* Дорожная разметка и пешеходные переходы */}
      <RoadMarkings />

      {/* 4 светофора на центральном перекрёстке */}
      <InstancedTrafficSignals />

      {/* Компактный канал с центральной мост-площадью под Dice3D */}
      <ScenicCanal />

      {/* Набережные тумбы вдоль стен канала */}
      <InstancedCanalBollards />

      {/* Детерминированные террасные ансамбли, подиумы, сквер и деревья */}
      <CityDistrictPrefabs />

      {/* 32 инстансированных уличных фонаря */}
      <InstancedStreetLamps positions={lampPositions} baseY={CITY_TOP_Y + 0.08} />

      {/* 6 движущихся автомобилей строго по осям дорог */}
      {showTraffic && (
        <group name="CityTraffic">
          <TrafficCar file="vehicle_car.glb" path={outerRingLoop} speed={0.062} phase={0.0} scale={0.72} tint="#B44A42" />
          <TrafficCar file="vehicle_taxi.glb" path={outerRingLoop} speed={0.062} phase={0.33} scale={0.72} />
          <TrafficCar file="vehicle_bus.glb" path={outerRingLoop} speed={0.048} phase={0.68} scale={0.66} />
          <TrafficCar file="vehicle_van.glb" path={southCrossLoop} speed={0.052} phase={0.15} scale={0.7} />
          <TrafficCar file="vehicle_car.glb" path={southCrossLoop} speed={0.058} phase={0.52} scale={0.72} tint="#355F8C" />
          <TrafficCar file="vehicle_taxi.glb" path={southCrossLoop} speed={0.054} phase={0.82} scale={0.72} />
        </group>
      )}
    </group>
  );
}
