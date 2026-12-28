import { useEffect, useMemo, useRef } from 'react';
import { RoundedBox, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { CITY_TOP_Y } from './boardLayout';
import { enhanceObjectMaterials } from './enhanceMaterial';
import {
  grassTexture,
  travertinePlazaTexture,
  travertineRoughnessMap,
} from './proceduralTextures';

const MODEL_BASE = `${import.meta.env.BASE_URL}models/`;

interface EnsembleItem {
  file: string;
  x: number;
  z: number;
  rotY: number;
  scale: number;
  yOffset?: number;
}

interface PlanterBed {
  x: number;
  z: number;
  w: number;
  d: number;
}

interface ShrubItem {
  x: number;
  z: number;
  yOff: number;
  sx: number;
  sy: number;
  sz: number;
  color: string;
}

function PrefabGLB({ file, x, z, rotY, scale, yOffset = 0 }: EnsembleItem) {
  const { scene } = useGLTF(`${MODEL_BASE}${file}`);
  const cloned = useMemo(() => {
    const c = scene.clone(true);
    enhanceObjectMaterials(c);
    return c;
  }, [scene]);

  return (
    <primitive
      object={cloned}
      position={[x, CITY_TOP_Y + 0.08 + yOffset, z]}
      rotation={[0, rotY, 0]}
      scale={scale}
    />
  );
}

/**
 * Детерминированные архитектурные кварталы с PBR-плитами травертина (1024×1024 + roughnessMap):
 * - 6 мощёных каменных подиумов (верхняя отметка: CITY_TOP_Y + 0.24).
 * - Окаймлённые бордюром клумбы/газоны с фактурным газоном, кустарниками и многоярусными деревьями.
 * - Полноценный городской парк в восточной части NW-квартала с павильоном и фонтаном.
 * - Непрерывные уличные ансамбли вдоль проспекта z = -2.2 и набережной канала.
 */
export function CityDistrictPrefabs() {
  const plazaMap = useMemo(() => travertinePlazaTexture([5, 4]), []);
  const plazaRough = useMemo(() => travertineRoughnessMap([5, 4]), []);
  const lawnMap = useMemo(() => grassTexture([3, 3]), []);

  const podiums = useMemo<Array<{ x: number; z: number; w: number; d: number; h: number }>>(
    () => [
      // NE Деловой квартал
      { x: 4.6, z: -5.55, w: 6.6, d: 4.9, h: 0.14 },
      // NW Жилой квартал и городской парк
      { x: -4.6, z: -5.55, w: 6.6, d: 4.9, h: 0.14 },
      // E Набережная терраса
      { x: 4.6, z: 0.45, w: 6.6, d: 3.6, h: 0.14 },
      // W Набережная терраса
      { x: -4.6, z: 0.45, w: 6.6, d: 3.6, h: 0.14 },
      // SW Южный подиум набережной
      { x: -4.6, z: 6.65, w: 6.6, d: 2.7, h: 0.14 },
      // SE Южный подиум набережной
      { x: 4.6, z: 6.65, w: 6.6, d: 2.7, h: 0.14 },
    ],
    []
  );

  // Окаймлённые бордюром газоны и клумбы (никаких пустых зелёных платформ под зданиями!)
  const planterBeds = useMemo<PlanterBed[]>(
    () => [
      // Главный городской парк в NW-квартале
      { x: -2.85, z: -5.50, w: 2.65, d: 1.48 },
      // Западный озеленённый сквер у границы NW-квартала
      { x: -7.42, z: -5.48, w: 0.68, d: 1.65 },
      // Клумбы NE-деловой площади
      { x: 2.02, z: -5.48, w: 0.92, d: 1.05 },
      { x: 7.18, z: -5.48, w: 0.92, d: 1.05 },
      // Озеленённые полосы северной набережной канала (W и E)
      { x: -5.45, z: 1.92, w: 3.6, d: 0.44 },
      { x: -2.65, z: 1.92, w: 1.15, d: 0.44 },
      { x: 2.65, z: 1.92, w: 1.15, d: 0.44 },
      { x: 5.45, z: 1.92, w: 3.6, d: 0.44 },
      // Озеленённые полосы южной набережной канала (SW и SE)
      { x: -7.05, z: 5.70, w: 1.25, d: 0.50 },
      { x: -2.15, z: 5.70, w: 1.25, d: 0.50 },
      { x: 2.05, z: 5.70, w: 1.15, d: 0.50 },
      { x: 6.85, z: 5.70, w: 1.45, d: 0.50 },
    ],
    []
  );

  // Архитектурные ансамбли и уличные фасады без единой коллизии с дорогами и 28 участками
  const fillerBuildings = useMemo<EnsembleItem[]>(
    () => [
      // Главный знаковый небоскрёб Downtown (акцент перекрёстка (0, -2.2))
      { file: 'arch_supertall.glb', x: 2.15, z: -4.18, rotY: 0, scale: 0.88, yOffset: 0.14 },

      // NW Городской парк: павильон, фонтан и симметричные скамейки (на уровне газона парка yOffset = 0.175)
      { file: 'arch_park_pavilion.glb', x: -3.45, z: -5.50, rotY: 0, scale: 0.58, yOffset: 0.175 },
      { file: 'fountain.glb', x: -2.15, z: -5.50, rotY: 0, scale: 0.50, yOffset: 0.175 },
      { file: 'bench.glb', x: -2.15, z: -6.06, rotY: 0, scale: 0.68, yOffset: 0.175 },
      { file: 'bench.glb', x: -2.15, z: -4.94, rotY: Math.PI, scale: 0.68, yOffset: 0.175 },

      // W Сплошной уличный фасад вдоль делового проспекта z = -2.2
      { file: 'arch_midrise_block.glb', x: -6.25, z: -0.58, rotY: Math.PI, scale: 0.68, yOffset: 0.14 },
      { file: 'arch_courtyard_mall.glb', x: -4.10, z: -0.58, rotY: 0, scale: 0.62, yOffset: 0.14 },
      { file: 'arch_waterfront_plaza.glb', x: -2.20, z: -0.58, rotY: 0, scale: 0.68, yOffset: 0.14 },

      // E Сплошной уличный фасад вдоль делового проспекта z = -2.2
      { file: 'arch_waterfront_plaza.glb', x: 2.20, z: -0.58, rotY: 0, scale: 0.68, yOffset: 0.14 },
      { file: 'arch_courtyard_mall.glb', x: 4.15, z: -0.58, rotY: 0, scale: 0.62, yOffset: 0.14 },
      { file: 'arch_midrise_block.glb', x: 6.30, z: -0.58, rotY: 0, scale: 0.68, yOffset: 0.14 },

      // SW и SE Низкие террасные павильоны набережной, обращённые к каналу
      { file: 'arch_waterfront_plaza.glb', x: -4.50, z: 5.72, rotY: Math.PI, scale: 0.62, yOffset: 0.14 },
      { file: 'arch_waterfront_plaza.glb', x: 3.65, z: 5.72, rotY: Math.PI, scale: 0.62, yOffset: 0.14 },

      // Набережные киоски и скамейки у пешеходных мостов (в каменных разрывах между клумбами)
      { file: 'street_kiosk.glb', x: -1.80, z: 1.92, rotY: 0, scale: 0.62, yOffset: 0.14 },
      { file: 'street_kiosk.glb', x: 1.80, z: 1.92, rotY: Math.PI, scale: 0.62, yOffset: 0.14 },
      { file: 'bench.glb', x: -3.44, z: 1.92, rotY: 0, scale: 0.68, yOffset: 0.14 },
      { file: 'bench.glb', x: 3.44, z: 1.92, rotY: 0, scale: 0.68, yOffset: 0.14 },

      // Автобусные остановки строго на тротуаре центральной авеню (вне проезжей части x = ±0.75)
      { file: 'bus_stop.glb', x: 1.02, z: -5.5, rotY: Math.PI / 2, scale: 0.56 },
      { file: 'bus_stop.glb', x: -1.02, z: -5.5, rotY: -Math.PI / 2, scale: 0.56 },
    ],
    []
  );

  // Строго упорядоченные многоярусные деревья на клумбах, в парке и вдоль набережных
  const treePositions = useMemo<Array<[number, number, number]>>(
    () => [
      // Северная набережная канала (внутри клумб z = 1.92)
      [-6.85, 1.92, 0.26], [-5.45, 1.92, 0.26], [-4.05, 1.92, 0.26], [-2.65, 1.92, 0.26],
      [2.65, 1.92, 0.26], [4.05, 1.92, 0.26], [5.45, 1.92, 0.26], [6.85, 1.92, 0.26],
      // Южная набережная канала (внутри клумб z = 5.70)
      [-7.40, 5.70, 0.26], [-6.65, 5.70, 0.26], [-2.45, 5.70, 0.26], [-1.85, 5.70, 0.26],
      [1.75, 5.70, 0.26], [2.35, 5.70, 0.26], [6.50, 5.70, 0.26], [7.20, 5.70, 0.26],
      // Западный карманный сквер NW
      [-7.42, -5.92, 0.26], [-7.42, -5.04, 0.26],
      // Деловой сквер NE
      [2.02, -5.48, 0.26], [7.18, -5.48, 0.26],
      // Аккуратные деревья по углам городского парка NW
      [-3.95, -5.98, 0.26], [-3.95, -5.02, 0.26], [-1.68, -5.98, 0.26], [-1.68, -5.02, 0.26],
      // Бульварные акценты вдоль центральной авеню (с приствольными решётками)
      [-1.06, -0.45, 0.08], [1.06, -0.45, 0.08],
      [-1.06, -3.85, 0.08], [1.06, -3.85, 0.08],
    ],
    []
  );

  // Стриженые живые изгороди (boxwood) и сдержанные цветочные акценты строго внутри клумб
  const shrubs = useMemo<ShrubItem[]>(
    () => [
      // Изгороди вдоль северной набережной канала между деревьями
      { x: -6.15, z: 1.92, yOff: 0.285, sx: 0.72, sy: 0.11, sz: 0.18, color: '#4E6B4A' },
      { x: -4.75, z: 1.92, yOff: 0.285, sx: 0.72, sy: 0.11, sz: 0.18, color: '#557250' },
      { x: 4.75, z: 1.92, yOff: 0.285, sx: 0.72, sy: 0.11, sz: 0.18, color: '#557250' },
      { x: 6.15, z: 1.92, yOff: 0.285, sx: 0.72, sy: 0.11, sz: 0.18, color: '#4E6B4A' },
      // Цветочные акценты (тёпло-кремовые и мягко-терракотовые) у краёв клумб набережной
      { x: -2.98, z: 1.92, yOff: 0.28, sx: 0.22, sy: 0.075, sz: 0.16, color: '#C8B8A2' },
      { x: -2.32, z: 1.92, yOff: 0.28, sx: 0.22, sy: 0.075, sz: 0.16, color: '#BA7F6A' },
      { x: 2.32, z: 1.92, yOff: 0.28, sx: 0.22, sy: 0.075, sz: 0.16, color: '#BA7F6A' },
      { x: 2.98, z: 1.92, yOff: 0.28, sx: 0.22, sy: 0.075, sz: 0.16, color: '#C8B8A2' },
      // Клумбы южной набережной
      { x: -7.02, z: 5.70, yOff: 0.285, sx: 0.34, sy: 0.10, sz: 0.20, color: '#4F6C4B' },
      { x: -2.15, z: 5.70, yOff: 0.285, sx: 0.28, sy: 0.08, sz: 0.18, color: '#C8B8A2' },
      { x: 2.05, z: 5.70, yOff: 0.285, sx: 0.28, sy: 0.08, sz: 0.18, color: '#BA7F6A' },
      { x: 6.85, z: 5.70, yOff: 0.285, sx: 0.34, sy: 0.10, sz: 0.20, color: '#4F6C4B' },
      // Городской парк NW: стриженые бордюры и нежные цветочные группы
      { x: -2.85, z: -6.10, yOff: 0.285, sx: 0.65, sy: 0.10, sz: 0.14, color: '#4E6B4A' },
      { x: -2.85, z: -4.90, yOff: 0.285, sx: 0.65, sy: 0.10, sz: 0.14, color: '#4E6B4A' },
      { x: -1.70, z: -5.50, yOff: 0.28, sx: 0.16, sy: 0.075, sz: 0.34, color: '#C8B8A2' },
      // Карманный сквер NW и деловые клумбы NE
      { x: -7.42, z: -5.48, yOff: 0.285, sx: 0.28, sy: 0.09, sz: 0.32, color: '#BA7F6A' },
      { x: 2.02, z: -5.82, yOff: 0.28, sx: 0.56, sy: 0.09, sz: 0.16, color: '#4E6B4A' },
      { x: 2.02, z: -5.14, yOff: 0.28, sx: 0.42, sy: 0.075, sz: 0.14, color: '#C8B8A2' },
      { x: 7.18, z: -5.82, yOff: 0.28, sx: 0.56, sy: 0.09, sz: 0.16, color: '#4E6B4A' },
      { x: 7.18, z: -5.14, yOff: 0.28, sx: 0.42, sy: 0.075, sz: 0.14, color: '#BA7F6A' },
    ],
    []
  );

  return (
    <group name="HandcraftedDistrictEnsembles">
      {/* 6 архитектурных мощёных травертиновых подиумов с картой плит и шероховатости 1024×1024 */}
      {podiums.map((p, i) => (
        <group key={i} position={[p.x, CITY_TOP_Y + 0.08 + p.h / 2, p.z]}>
          <RoundedBox args={[p.w, p.h, p.d]} radius={0.03} castShadow receiveShadow>
            <meshStandardMaterial color="#C8C4BA" roughness={0.88} metalness={0.02} envMapIntensity={0.38} />
          </RoundedBox>
          <RoundedBox args={[p.w - 0.14, 0.032, p.d - 0.14]} radius={0.015} position={[0, p.h / 2 + 0.004, 0]} receiveShadow>
            <meshStandardMaterial
              map={plazaMap}
              roughnessMap={plazaRough}
              color="#E6E2DA"
              roughness={0.92}
              metalness={0.01}
              envMapIntensity={0.36}
            />
          </RoundedBox>
        </group>
      ))}

      {/* Окаймлённые каменным бордюром клумбы и парк с фактурным газоном 1024×1024 */}
      {planterBeds.map((b, i) => (
        <group key={`planter_${i}`} position={[b.x, CITY_TOP_Y + 0.24, b.z]}>
          <RoundedBox args={[b.w + 0.1, 0.036, b.d + 0.1]} radius={0.012} receiveShadow>
            <meshStandardMaterial color="#B9B5AC" roughness={0.86} metalness={0.02} />
          </RoundedBox>
          <mesh position={[0, 0.008, 0]} receiveShadow>
            <boxGeometry args={[b.w, 0.03, b.d]} />
            <meshStandardMaterial map={lawnMap} color="#A6B89E" roughness={0.94} metalness={0.0} envMapIntensity={0.26} />
          </mesh>
        </group>
      ))}

      {/* Перекрёстные каменные дорожки в городском парке NW (над газоном без z-fighting) */}
      <mesh position={[-2.15, CITY_TOP_Y + 0.270, -5.50]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[1.38, 0.34]} />
        <meshStandardMaterial color="#D6D2C9" roughness={0.86} />
      </mesh>
      <mesh position={[-2.15, CITY_TOP_Y + 0.270, -5.50]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[0.34, 1.48]} />
        <meshStandardMaterial color="#D6D2C9" roughness={0.86} />
      </mesh>

      {/* Архитектурные ансамбли и уличные фасады */}
      {fillerBuildings.map((item, i) => (
        <PrefabGLB key={`fb_${i}`} {...item} />
      ))}

      {/* Стриженые кустарники и цветочные акценты в клумбах */}
      <InstancedPlanterShrubs shrubs={shrubs} />

      {/* Многоярусные городские деревья с приствольными решётками */}
      <InstancedStreetTrees positions={treePositions} />
    </group>
  );
}

function InstancedPlanterShrubs({ shrubs }: { shrubs: ShrubItem[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    if (!ref.current) return;
    shrubs.forEach((s, i) => {
      dummy.position.set(s.x, CITY_TOP_Y + s.yOff, s.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(s.sx, s.sy, s.sz);
      dummy.updateMatrix();
      ref.current!.setMatrixAt(i, dummy.matrix);
      color.set(s.color);
      ref.current!.setColorAt(i, color);
    });
    ref.current.instanceMatrix.needsUpdate = true;
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
  }, [shrubs, dummy, color]);

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, shrubs.length]} castShadow receiveShadow name="PlanterShrubs">
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color="#FFFFFF" roughness={0.92} metalness={0.0} envMapIntensity={0.25} />
    </instancedMesh>
  );
}

function InstancedStreetTrees({ positions }: { positions: Array<[number, number, number]> }) {
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const grateRef = useRef<THREE.InstancedMesh>(null);
  const canopyMainRef = useRef<THREE.InstancedMesh>(null);
  const canopySub1Ref = useRef<THREE.InstancedMesh>(null);
  const canopySub2Ref = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    if (!trunkRef.current || !grateRef.current || !canopyMainRef.current || !canopySub1Ref.current || !canopySub2Ref.current) return;
    const tones = ['#526E4D', '#5F7B58', '#496344', '#6D8662'];
    const subTones = ['#5D7A57', '#6A8662', '#526D4C', '#78916D'];

    positions.forEach(([x, z, yOff], i) => {
      const hScale = 0.86 + (i % 3) * 0.1;
      const base = CITY_TOP_Y + yOff;
      const rot = (i * 1.17) % (Math.PI * 2);

      // Чугунная приствольная решётка
      dummy.position.set(x, base + 0.008, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      grateRef.current!.setMatrixAt(i, dummy.matrix);

      // Ствол
      dummy.position.set(x, base + 0.14 * hScale, z);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(1, hScale, 1);
      dummy.updateMatrix();
      trunkRef.current!.setMatrixAt(i, dummy.matrix);

      // Главная крона
      dummy.position.set(x, base + 0.34 * hScale, z);
      dummy.scale.set(hScale, hScale * 1.06, hScale);
      dummy.updateMatrix();
      canopyMainRef.current!.setMatrixAt(i, dummy.matrix);
      color.set(tones[i % tones.length]);
      canopyMainRef.current!.setColorAt(i, color);

      // Вторичная доля кроны 1 (смещённая вверх-вбок для живого силуэта)
      const ox1 = Math.cos(rot) * 0.08 * hScale;
      const oz1 = Math.sin(rot) * 0.08 * hScale;
      dummy.position.set(x + ox1, base + 0.41 * hScale, z + oz1);
      dummy.scale.set(hScale * 0.68, hScale * 0.66, hScale * 0.68);
      dummy.updateMatrix();
      canopySub1Ref.current!.setMatrixAt(i, dummy.matrix);
      color.set(subTones[i % subTones.length]);
      canopySub1Ref.current!.setColorAt(i, color);

      // Вторичная доля кроны 2 (противоположное плечо)
      const ox2 = Math.cos(rot + 2.3) * 0.085 * hScale;
      const oz2 = Math.sin(rot + 2.3) * 0.085 * hScale;
      dummy.position.set(x + ox2, base + 0.32 * hScale, z + oz2);
      dummy.scale.set(hScale * 0.58, hScale * 0.56, hScale * 0.58);
      dummy.updateMatrix();
      canopySub2Ref.current!.setMatrixAt(i, dummy.matrix);
      color.set(tones[(i + 2) % tones.length]);
      canopySub2Ref.current!.setColorAt(i, color);
    });

    grateRef.current.instanceMatrix.needsUpdate = true;
    trunkRef.current.instanceMatrix.needsUpdate = true;
    canopyMainRef.current.instanceMatrix.needsUpdate = true;
    canopySub1Ref.current.instanceMatrix.needsUpdate = true;
    canopySub2Ref.current.instanceMatrix.needsUpdate = true;
    if (canopyMainRef.current.instanceColor) canopyMainRef.current.instanceColor.needsUpdate = true;
    if (canopySub1Ref.current.instanceColor) canopySub1Ref.current.instanceColor.needsUpdate = true;
    if (canopySub2Ref.current.instanceColor) canopySub2Ref.current.instanceColor.needsUpdate = true;
  }, [positions, dummy, color]);

  return (
    <group name="StreetTrees">
      <instancedMesh ref={grateRef} args={[undefined, undefined, positions.length]} receiveShadow>
        <cylinderGeometry args={[0.115, 0.12, 0.016, 12]} />
        <meshStandardMaterial color="#343D48" roughness={0.62} metalness={0.55} />
      </instancedMesh>
      <instancedMesh ref={trunkRef} args={[undefined, undefined, positions.length]} castShadow>
        <cylinderGeometry args={[0.022, 0.04, 0.28, 8]} />
        <meshStandardMaterial color="#5A483A" roughness={0.9} metalness={0.0} />
      </instancedMesh>
      <instancedMesh ref={canopyMainRef} args={[undefined, undefined, positions.length]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.155, 1]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.92} metalness={0.0} envMapIntensity={0.28} />
      </instancedMesh>
      <instancedMesh ref={canopySub1Ref} args={[undefined, undefined, positions.length]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.145, 1]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.92} metalness={0.0} envMapIntensity={0.28} />
      </instancedMesh>
      <instancedMesh ref={canopySub2Ref} args={[undefined, undefined, positions.length]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.135, 1]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.92} metalness={0.0} envMapIntensity={0.28} />
      </instancedMesh>
    </group>
  );
}
