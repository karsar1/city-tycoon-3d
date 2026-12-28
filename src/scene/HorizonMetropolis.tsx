import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { travertinePlazaTexture } from './proceduralTextures';
import {
  getExteriorFacadeAlbedoMap,
  getExteriorFacadeRoughnessMap,
  getSkyscraperWindowEmissiveMap,
} from './windowTextures';

interface BoxItem {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  color: string;
  rx?: number;
  ry?: number;
}

interface CylItem {
  x: number;
  y: number;
  z: number;
  r: number;
  h: number;
  color: string;
}

function hash01(a: number, b: number, c = 0): number {
  let h = (Math.imul(a + 17, 374761393) + Math.imul(b + 31, 668265263) + Math.imul(c + 7, 1274126177)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

interface TreeItem {
  x: number;
  z: number;
  scale: number;
  kind: number;
  color: string;
  color2: string;
  rot: number;
}

interface LampItem {
  x: number;
  z: number;
}

interface MarkingItem {
  x: number;
  z: number;
  w: number;
  d: number;
}

const BANDS: Array<[number, number]> = [
  [-51.5, 6.4],
  [-43.3, 6.4],
  [-35.1, 6.4],
  [-26.9, 6.4],
  [-18.5, 6.4],
  [-10.5, 5.2],
  [-3.7, 5.2],
  [3.7, 5.2],
  [10.5, 5.2],
  [18.5, 6.4],
  [26.9, 6.4],
  [35.1, 6.4],
  [43.3, 6.4],
  [51.5, 6.4],
];

const PARK_KEYS = new Set<string>([
  '-18.5,-10.5',
  '18.5,10.5',
  '-10.5,18.5',
  '10.5,18.5',
  '-26.9,3.7',
  '26.9,-18.5',
  '-18.5,-26.9',
  '18.5,-26.9',
]);

const ROAD_CENTERS: Array<{ pos: number; width: number }> = [
  { pos: 0, width: 2.2 },
  { pos: -14.2, width: 2.2 },
  { pos: 14.2, width: 2.2 },
  { pos: -22.7, width: 2.0 },
  { pos: 22.7, width: 2.0 },
  { pos: -31.0, width: 1.8 },
  { pos: 31.0, width: 1.8 },
  { pos: -39.2, width: 1.8 },
  { pos: 39.2, width: 1.8 },
  { pos: -47.4, width: 1.8 },
  { pos: 47.4, width: 1.8 },
];

const BASE_Y = -0.20;

const PALETTE_COMMERCIAL = ['#EDE4D6', '#D9C9B4', '#E6D2B8', '#CFC7BC', '#D6B79C', '#C4CCD8'];
const PALETTE_RESIDENTIAL = ['#F0E0CC', '#E8C9AE', '#E4D5C2', '#D8B9A0', '#CBBCA8'];
const PALETTE_TRIM = ['#6E6A66', '#7E7C78', '#8A7663', '#666E78'];
const PALETTE_PODIUM = ['#D5CFC4', '#C9C3B8', '#CDC9C2', '#D8CFC0'];
const PALETTE_FOLIAGE = ['#6E8F5E', '#7A9C6A', '#628357', '#86A673'];
const PALETTE_FOLIAGE_SUB = ['#7C9D6C', '#88AA78', '#6F9064', '#93B280'];

// РџР°Р»РёС‚СЂС‹ РїРѕ СЂР°Р№РѕРЅР°Рј: РґР°СѓРЅС‚Р°СѓРЅ (СЃС‚РµРєР»Рѕ Рё СЃС‚Р°Р»СЊ), СЂРµР·РёРґРµРЅС†РёСЏ (С‚С‘РїР»С‹Р№ РєР°РјРµРЅСЊ), РїР°СЂРєРѕРІР°СЏ Р·РѕРЅР° (СЃРІРµС‚Р»С‹Р№ РєР°РјРµРЅСЊ), РѕРєСЂР°РёРЅС‹
const PALETTE_GLASS = ['#C9D6E2', '#B7C8D8', '#D3D9DC', '#A9BCCD', '#CDD3D8', '#BFD0DE'];
const PALETTE_RES_ACCENT = ['#E6C2A0', '#D9B090', '#EFD8BC', '#D1B8A2', '#E9D2B0'];
const PALETTE_WATERFRONT = ['#F4EFE6', '#E9E1D4', '#F0E6D6', '#DFD9D0', '#EADFCF'];
const PALETTE_OUTSKIRTS = ['#E2D6C4', '#D6C6B2', '#DCCBB4', '#CDBFAE', '#E5D5C0'];
// РљСЂС‹С€Рё (СЂСѓР±РµСЂРѕРёРґ/РіСЂР°РІРёР№) Рё РјРµС‚Р°Р»Р» РєСЂС‹С€РЅС‹С… РјРµС…Р°РЅРёР·РјРѕРІ
const PALETTE_ROOF = ['#D9D4CA', '#CFC9BE', '#E0DBD2', '#D2CCC0'];
const PALETTE_ROOF_DARK = ['#9BA3AD', '#8E96A0', '#A6ADB6'];
const PALETTE_METAL = ['#AEB6BF', '#9FA8B2', '#BCC3CA'];
const PALETTE_CROWN = ['#D8CEC0', '#8E98A4', '#C9D2DA', '#B8A48C', '#E3DACB'];

type District = 'downtown' | 'commercial' | 'residential' | 'parkedge' | 'waterfront' | 'outskirts' | 'landmark';

// РћСЂРёРµРЅС‚РёСЂС‹ СЃРєР°Р№Р»Р°Р№РЅР°: С„РёРєСЃРёСЂРѕРІР°РЅРЅС‹Рµ РєРѕРѕСЂРґРёРЅР°С‚С‹ РєРІР°СЂС‚Р°Р»РѕРІ (РєР»СЋС‡ `${cx},${cz}`), РґРµС‚РµСЂРјРёРЅРёСЂРѕРІР°РЅРЅРѕ
const LANDMARKS: Record<string, { h: number; glass: boolean; tint: number }> = {
  '18.5,-18.5': { h: 9.8, glass: true, tint: 0 },
  '26.9,-26.9': { h: 13.4, glass: true, tint: 1 },
  '18.5,-35.1': { h: 11.4, glass: false, tint: 0 },
  '35.1,-35.1': { h: 9.2, glass: false, tint: 2 },
  '35.1,-18.5': { h: 8.6, glass: true, tint: 3 },
  '26.9,-43.3': { h: 12.2, glass: true, tint: 2 },
  '43.3,-26.9': { h: 10.4, glass: false, tint: 1 },
  '-18.5,-35.1': { h: 9.6, glass: true, tint: 4 },
  '-18.5,-18.5': { h: 7.8, glass: false, tint: 3 },
  '35.1,3.7': { h: 7.6, glass: true, tint: 5 },
  '-26.9,-43.3': { h: 8.8, glass: false, tint: 2 },
  '43.3,-43.3': { h: 11.8, glass: true, tint: 1 },
};

const PARK_CELLS: Array<[number, number]> = Array.from(PARK_KEYS).map((k) => {
  const [a, b] = k.split(',').map(Number);
  return [a, b];
});

// РњРёСЂРѕРІС‹Рµ UV С„Р°СЃР°РґР°: РѕРєРЅРѕ в‰€ 0.24Г—0.20 СЋРЅРёС‚Р°, С‚Р°Р№Р» С‚РµРєСЃС‚СѓСЂС‹ (10Г—20 СЏС‡РµРµРє) = 2.4Г—4.0 СЋРЅРёС‚Р°
const FACADE_U = (1 / 2.4).toFixed(4);
const FACADE_V = (1 / 4.0).toFixed(4);
const FACADE_UV_PATCH = `
  {
    vec3 fWorld = ( modelMatrix * instanceMatrix * vec4( position, 1.0 ) ).xyz;
    vec3 fNormal = mat3( instanceMatrix ) * normal;
    vec2 fUv = abs( fNormal.x ) > 0.5
      ? vec2( fWorld.z * ${FACADE_U}, fWorld.y * ${FACADE_V} )
      : abs( fNormal.z ) > 0.5
        ? vec2( fWorld.x * ${FACADE_U}, fWorld.y * ${FACADE_V} )
        : vec2( fWorld.x * ${FACADE_U}, fWorld.z * ${FACADE_U} );
    vMapUv = fUv;
    vRoughnessMapUv = fUv;
    vEmissiveMapUv = fUv;
  }
`;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function applyWorldFacadeUv(shader: any) {
  shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>\n${FACADE_UV_PATCH}`);
}

/**
 * Р”РµС‚РµСЂРјРёРЅРёСЂРѕРІР°РЅРЅС‹Р№ РІРЅРµС€РЅРёР№ РјРµРіР°РїРѕР»РёСЃ СЃ 1024Г—1024 PBR-С„Р°СЃР°РґР°РјРё (albedo + roughnessMap),
 * РїР»РёС‚РѕС‡РЅС‹РјРё С‚СЂРѕС‚СѓР°СЂР°РјРё, Р·РµР±СЂР°РјРё РЅР° РїРµСЂРµРєСЂС‘СЃС‚РєР°С…, РєСЂС‹С€РЅС‹РјРё РЅР°РґСЃС‚СЂРѕР№РєР°РјРё (HVAC/penthouse),
 * РґРІСѓС…СЉСЏСЂСѓСЃРЅС‹РјРё РґРµСЂРµРІСЊСЏРјРё Рё СЃС‚СЂРёР¶РµРЅС‹РјРё РїР°СЂРєРѕРІС‹РјРё РёР·РіРѕСЂРѕРґСЏРјРё.
 */
const PORTRAIT_BILLBOARD = {
  x: 18.5,
  z: 9.45,
  width: 1.9,
  height: 2.33,
};

function PortraitBillboard() {
  const texture = useMemo(() => {
    const t = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}billboard_portrait.jpg`);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);

  const { x, z, width, height } = PORTRAIT_BILLBOARD;
  const groundY = BASE_Y + 0.05;
  const postH = 0.5;
  const frameTh = 0.1;
  const centerY = groundY + postH + height / 2;
  const frameW = width + frameTh * 2;
  const frameH = height + frameTh * 2;

  return (
    <group name="PortraitBillboard" position={[x, 0, z]}>
      <mesh position={[-frameW * 0.36, groundY + postH / 2, -0.09]} castShadow>
        <boxGeometry args={[0.09, postH + 0.2, 0.09]} />
        <meshStandardMaterial color="#3A4250" roughness={0.45} metalness={0.6} />
      </mesh>
      <mesh position={[frameW * 0.36, groundY + postH / 2, -0.09]} castShadow>
        <boxGeometry args={[0.09, postH + 0.2, 0.09]} />
        <meshStandardMaterial color="#3A4250" roughness={0.45} metalness={0.6} />
      </mesh>
      <mesh position={[0, groundY + postH + 0.06, -0.02]} castShadow>
        <boxGeometry args={[frameW + 0.24, 0.08, 0.22]} />
        <meshStandardMaterial color="#2A313D" roughness={0.5} metalness={0.5} />
      </mesh>
      <mesh position={[0, centerY, -0.06]} castShadow>
        <boxGeometry args={[frameW, frameH, 0.1]} />
        <meshStandardMaterial color="#20262F" roughness={0.42} metalness={0.55} />
      </mesh>
      <mesh position={[0, centerY, 0.0]}>
        <planeGeometry args={[width, height]} />
        <meshStandardMaterial
          map={texture}
          emissiveMap={texture}
          emissive="#FFFFFF"
          emissiveIntensity={0.3}
          roughness={0.55}
          metalness={0.0}
          toneMapped
        />
      </mesh>
      <mesh position={[0, groundY + postH + frameH + 0.1, -0.06]} castShadow>
        <boxGeometry args={[frameW + 0.16, 0.1, 0.16]} />
        <meshStandardMaterial color="#C9A24A" roughness={0.35} metalness={0.65} emissive="#C9A24A" emissiveIntensity={0.12} />
      </mesh>
    </group>
  );
}

export function HorizonMetropolis() {
  const sidewalkRef = useRef<THREE.InstancedMesh>(null);
  const parkLawnRef = useRef<THREE.InstancedMesh>(null);
  const parkPathRef = useRef<THREE.InstancedMesh>(null);
  const parkHedgeRef = useRef<THREE.InstancedMesh>(null);
  const podiumRef = useRef<THREE.InstancedMesh>(null);
  const shaftRef = useRef<THREE.InstancedMesh>(null);
  const upperRef = useRef<THREE.InstancedMesh>(null);
  const roofRef = useRef<THREE.InstancedMesh>(null);
  const mechRef = useRef<THREE.InstancedMesh>(null);
  const spireRef = useRef<THREE.InstancedMesh>(null);
  const antennaRef = useRef<THREE.InstancedMesh>(null);
  const solarRef = useRef<THREE.InstancedMesh>(null);
  const tankRef = useRef<THREE.InstancedMesh>(null);
  const crownRef = useRef<THREE.InstancedMesh>(null);
  const parapetRef = useRef<THREE.InstancedMesh>(null);
  const markingRef = useRef<THREE.InstancedMesh>(null);
  const crosswalkRef = useRef<THREE.InstancedMesh>(null);
  const treeTrunkRef = useRef<THREE.InstancedMesh>(null);
  const treeCanopyRef = useRef<THREE.InstancedMesh>(null);
  const treeCanopy2Ref = useRef<THREE.InstancedMesh>(null);
  const lampPoleRef = useRef<THREE.InstancedMesh>(null);
  const lampBulbRef = useRef<THREE.InstancedMesh>(null);
  const trafficRef = useRef<THREE.InstancedMesh>(null);
  const curbRef = useRef<THREE.InstancedMesh>(null);
  const benchRef = useRef<THREE.InstancedMesh>(null);
  const binRef = useRef<THREE.InstancedMesh>(null);
  const bollardRef = useRef<THREE.InstancedMesh>(null);
  const lampGlobeRef = useRef<THREE.InstancedMesh>(null);

  const facadeMap = useMemo(() => getExteriorFacadeAlbedoMap(), []);
  const facadeRough = useMemo(() => getExteriorFacadeRoughnessMap(), []);
  const windowEmissive = useMemo(() => getSkyscraperWindowEmissiveMap(), []);
  const sidewalkMap = useMemo(() => travertinePlazaTexture([2, 2]), []);

  const layout = useMemo(() => {
    const sidewalks: BoxItem[] = [];
    const parkLawns: BoxItem[] = [];
    const parkPaths: BoxItem[] = [];
    const parkHedges: BoxItem[] = [];
    const podiums: BoxItem[] = [];
    const shafts: BoxItem[] = [];
    const uppers: BoxItem[] = [];
    const roofs: BoxItem[] = [];
    const mechs: BoxItem[] = [];
    const spires: BoxItem[] = [];
    const antennas: BoxItem[] = [];
    const solar: BoxItem[] = [];
    const parapets: BoxItem[] = [];
    const crowns: BoxItem[] = [];
    const tanks: CylItem[] = [];
    const trees: TreeItem[] = [];
    const lamps: LampItem[] = [];
    const markings: MarkingItem[] = [];
    const crosswalks: MarkingItem[] = [];
    const curbs: BoxItem[] = [];
    const benches: BoxItem[] = [];
    const bins: CylItem[] = [];
    const bollards: CylItem[] = [];
    const lampGlobes: CylItem[] = [];

    const addRooftop = (roofTopY: number, cx: number, cz: number, rw: number, rd: number, tall: boolean, salt: number) => {
      // РџР°СЂР°РїРµС‚РЅР°СЏ СЂР°РјРєР° РїРѕ РїРµСЂРёРјРµС‚СЂСѓ РєСЂС‹С€Рё
      const pt = 0.07;
      const ph = 0.11;
      const py = roofTopY + ph / 2;
      const pcol = PALETTE_ROOF[(salt >> 1) % PALETTE_ROOF.length];
      parapets.push({ x: cx, y: py, z: cz - rd / 2 + pt / 2, w: rw, h: ph, d: pt, color: pcol });
      parapets.push({ x: cx, y: py, z: cz + rd / 2 - pt / 2, w: rw, h: ph, d: pt, color: pcol });
      parapets.push({ x: cx - rw / 2 + pt / 2, y: py, z: cz, w: pt, h: ph, d: rd, color: pcol });
      parapets.push({ x: cx + rw / 2 - pt / 2, y: py, z: cz, w: pt, h: ph, d: rd, color: pcol });

      const kind = salt % 6;
      const mcol = PALETTE_METAL[salt % PALETTE_METAL.length];
      // РљСЂСѓРїРЅС‹Р№ HVAC-Р±Р»РѕРє (С‡СѓС‚СЊ СѓС‚РѕРїР»РµРЅ РІРЅСѓС‚СЂСЊ, С‡С‚РѕР±С‹ РЅРµ СЃРїРѕСЂРёС‚СЊ СЃ РїР°СЂР°РїРµС‚РѕРј)
      const mw = Math.min(rw * 0.34, 0.9);
      const md = Math.min(rd * 0.32, 0.9);
      const mh = 0.16 + (salt % 3) * 0.06;
      mechs.push({ x: cx - rw * 0.18, y: roofTopY + mh / 2, z: cz - rd * 0.16, w: mw, h: mh, d: md, color: mcol });

      if (kind === 0 || tall) {
        // РљСЂСѓРіР»С‹Р№ РІРѕРґСЏРЅРѕР№ Р±Р°Рє РЅР° РЅРѕР¶РєР°С…
        const tr = Math.min(rw, rd) * 0.13;
        const th = 0.34 + (salt % 2) * 0.08;
        tanks.push({ x: cx + rw * 0.2, y: roofTopY + 0.1 + th / 2, z: cz + rd * 0.18, r: tr, h: th, color: '#9C8C7A' });
        tanks.push({ x: cx + rw * 0.2, y: roofTopY + 0.05, z: cz + rd * 0.18, r: tr * 0.7, h: 0.1, color: '#6E675E' });
      } else if (kind === 1 || kind === 2) {
        // РЎРѕР»РЅРµС‡РЅС‹Рµ РїР°РЅРµР»Рё: РЅР°РєР»РѕРЅРЅС‹Рµ С‚С‘РјРЅРѕ-СЃРёРЅРёРµ РїР°РЅРµР»Рё СЃ СЂР°РјРѕР№
        const cols2 = rw > 1.6 ? 2 : 1;
        for (let c = 0; c < cols2; c++) {
          const px = cx + rw * (cols2 === 1 ? 0.12 : 0.06 + c * 0.26);
          solar.push({
            x: px,
            y: roofTopY + 0.12,
            z: cz + rd * 0.12,
            w: Math.min(rw * 0.22, 0.62),
            h: 0.035,
            d: Math.min(rd * 0.42, 1.1),
            color: '#2F4260',
            rx: -0.32,
          });
        }
      } else if (kind === 3) {
        // Р”РІРµ РЅРµР±РѕР»СЊС€РёРµ РІС‹С‚СЏР¶РєРё СЂСЏРґРѕРј
        for (let c = 0; c < 2; c++) {
          mechs.push({
            x: cx + rw * 0.14 + c * Math.min(rw * 0.16, 0.4),
            y: roofTopY + 0.09,
            z: cz + rd * 0.2,
            w: Math.min(rw * 0.12, 0.32),
            h: 0.18,
            d: Math.min(rd * 0.12, 0.32),
            color: c === 0 ? '#B9C0C7' : '#A3ABB4',
          });
        }
      }

      if (tall || kind === 4) {
        // РњР°С‡С‚Р° Р°РЅС‚РµРЅРЅС‹ СЃ РѕСЃРЅРѕРІР°РЅРёРµРј
        const ah = tall ? 0.9 + (salt % 4) * 0.25 : 0.5 + (salt % 3) * 0.14;
        const ax = cx + rw * 0.26;
        const az = cz - rd * 0.24;
        antennas.push({ x: ax, y: roofTopY + ah / 2, z: az, w: 0.045, h: ah, d: 0.045, color: '#5C6672' });
        tanks.push({ x: ax, y: roofTopY + 0.05, z: az, r: 0.07, h: 0.1, color: '#7A8390' });
      }
    };

    const addBuilding = (
      x: number,
      z: number,
      w: number,
      d: number,
      h: number,
      facadeCol: string,
      trimCol: string,
      hasSetback: boolean,
      hasSpire: boolean,
      podiumH = 0,
      salt = 0,
      crownCol = PALETTE_CROWN[0]
    ) => {
      const startY = BASE_Y + podiumH;
      const roofCol = PALETTE_ROOF[salt % PALETTE_ROOF.length];
      shafts.push({ x, y: startY + h / 2, z, w, h, d, color: facadeCol });

      if (hasSetback && h > 1.8) {
        const uh = h * (hasSpire || h > 5 ? 0.34 : 0.26);
        const uw = w * (hasSpire ? 0.62 : 0.74);
        const ud = d * (hasSpire ? 0.62 : 0.74);
        const topY = startY + h;
        const roofTopY = topY + uh + 0.10;
        uppers.push({ x, y: topY + uh / 2, z, w: uw, h: uh, d: ud, color: facadeCol });
        roofs.push({ x, y: roofTopY - 0.05, z, w: uw * 1.035, h: 0.10, d: ud * 1.035, color: roofCol });

        // РљРѕСЂРѕРЅСѓСЋС‰РёР№ РїРѕСЏСЃ РЅР° СЃС‚С‹РєРµ СЏСЂСѓСЃРѕРІ (С‚РѕР»СЊРєРѕ Сѓ РІС‹СЃРѕРєРёС… Р·РґР°РЅРёР№)
        if (h > 4.2) {
          crowns.push({ x, y: topY + 0.07, z, w: w * 1.03, h: 0.14, d: d * 1.03, color: crownCol });
        }

        // РЈСЃС‚СѓРїС‡Р°С‚Р°СЏ РєРѕСЂРѕРЅР° Сѓ СЃР°РјС‹С… РІС‹СЃРѕРєРёС… Р±Р°С€РµРЅ: РІС‚РѕСЂРѕР№ СЏСЂСѓСЃ + СЃРІРµС‚РѕРІРѕР№ С„РѕРЅР°СЂСЊ
        if (hasSpire && h > 5.2) {
          const ch = Math.min(1.1, uh * 0.3);
          const cw2 = uw * 0.58;
          const cd2 = ud * 0.58;
          uppers.push({ x, y: roofTopY + ch / 2, z, w: cw2, h: ch, d: cd2, color: facadeCol });
          roofs.push({ x, y: roofTopY + ch + 0.05, z, w: cw2 * 1.04, h: 0.10, d: cd2 * 1.04, color: roofCol });
          crowns.push({ x, y: roofTopY + ch + 0.16, z, w: cw2 * 0.5, h: 0.16, d: cd2 * 0.5, color: '#E8E2D6' });
        }

        addRooftop(roofTopY, x, z, uw, ud, h > 5.2, salt);

        if (hasSpire && h > 3.2) {
          const spireBase = h > 5.2 ? roofTopY + 0.44 : roofTopY;
          const sh = 0.85 + h * 0.15;
          spires.push({ x, y: spireBase + sh / 2, z, w: 0.09, h: sh, d: 0.09, color: '#4F5B6B' });
          // РњР°С‡С‚Р° Р°РЅС‚РµРЅРЅС‹ РЅР° РІРµСЂС€РёРЅРµ С€РїРёР»СЏ (С‚РѕРЅРєР°СЏ, С‚С‘РјРЅР°СЏ)
          antennas.push({ x, y: spireBase + sh + 0.35, z, w: 0.03, h: 0.7, d: 0.03, color: '#4A5460' });
        }
      } else {
        const roofTopY = startY + h + 0.10;
        roofs.push({ x, y: startY + h + 0.05, z, w: w * 1.03, h: 0.10, d: d * 1.03, color: roofCol });
        if (h > 1.0) addRooftop(roofTopY, x, z, w, d, false, salt);
      }
    };

    const addPark = (cx: number, cz: number, sw: number, sd: number, idx: number) => {
      parkLawns.push({ x: cx, y: BASE_Y + 0.025, z: cz, w: sw - 0.52, h: 0.05, d: sd - 0.52, color: '#627A5B' });
      // РџРµСЂРµРєСЂС‘СЃС‚РЅС‹Рµ РєР°РјРµРЅРЅС‹Рµ РґРѕСЂРѕР¶РєРё
      parkPaths.push({ x: cx, y: BASE_Y + 0.055, z: cz, w: sw - 0.48, h: 0.016, d: 0.58, color: '#C8C4BA' });
      parkPaths.push({ x: cx, y: BASE_Y + 0.055, z: cz, w: 0.58, h: 0.016, d: sd - 0.48, color: '#C8C4BA' });
      parkPaths.push({ x: cx, y: BASE_Y + 0.058, z: cz, w: 1.55, h: 0.018, d: 1.55, color: '#D3CFC6' });

      // РЎС‚СЂРёР¶РµРЅС‹Рµ Р¶РёРІС‹Рµ РёР·РіРѕСЂРѕРґРё РїРѕ РїРµСЂРёРјРµС‚СЂСѓ РїР°СЂРєР° (СЃ СЂР°Р·СЂС‹РІР°РјРё РїРѕРґ РІС…РѕРґС‹)
      const hx = (sw - 0.72) * 0.5;
      const hz = (sd - 0.72) * 0.5;
      const segW = Math.max(0.8, sw * 0.24);
      parkHedges.push({ x: cx - hx + segW * 0.5, y: BASE_Y + 0.12, z: cz - hz, w: segW, h: 0.16, d: 0.22, color: '#4B6847' });
      parkHedges.push({ x: cx + hx - segW * 0.5, y: BASE_Y + 0.12, z: cz - hz, w: segW, h: 0.16, d: 0.22, color: '#4B6847' });
      parkHedges.push({ x: cx - hx + segW * 0.5, y: BASE_Y + 0.12, z: cz + hz, w: segW, h: 0.16, d: 0.22, color: '#53704E' });
      parkHedges.push({ x: cx + hx - segW * 0.5, y: BASE_Y + 0.12, z: cz + hz, w: segW, h: 0.16, d: 0.22, color: '#53704E' });

      const ox = sw * 0.31;
      const oz = sd * 0.31;
      const spots: Array<[number, number]> = [
        [-ox, -oz], [ox, -oz], [-ox, oz], [ox, oz],
        [-ox * 0.52, -oz], [ox * 0.52, -oz],
        [-ox * 0.52, oz], [ox * 0.52, oz],
      ];
      spots.forEach(([dx, dz], k) => {
        trees.push({
          x: cx + dx,
          z: cz + dz,
          scale: (0.84 + ((idx + k) % 3) * 0.13) * (k < 4 ? 1.08 : 0.9),
          kind: (idx + k) % 4,
          color: PALETTE_FOLIAGE[(idx + k) % PALETTE_FOLIAGE.length],
          color2: PALETTE_FOLIAGE_SUB[(idx + k + 1) % PALETTE_FOLIAGE_SUB.length],
          rot: (idx + k) * 1.13,
        });
      });
    };

    BANDS.forEach(([cx, cw], colIdx) => {
      BANDS.forEach(([cz, cd], rowIdx) => {
        if (Math.abs(cx) < 14 && Math.abs(cz) < 14) return;

        const sw = cw - 0.16;
        const sd = cd - 0.16;
        sidewalks.push({ x: cx, y: -0.245, z: cz, w: sw, h: 0.09, d: sd, color: '#C6C3BA' });

        // Granite curb frame around the sidewalk slab
        const curbH = 0.105;
        const curbY = -0.237;
        const cT = 0.075;
        curbs.push({ x: cx, y: curbY, z: cz - sd / 2 + cT / 2, w: sw + 0.02, h: curbH, d: cT, color: '#A9A69E' });
        curbs.push({ x: cx, y: curbY, z: cz + sd / 2 - cT / 2, w: sw + 0.02, h: curbH, d: cT, color: '#A9A69E' });
        curbs.push({ x: cx - sw / 2 + cT / 2, y: curbY, z: cz, w: cT, h: curbH, d: sd - cT * 2, color: '#9F9C94' });
        curbs.push({ x: cx + sw / 2 - cT / 2, y: curbY, z: cz, w: cT, h: curbH, d: sd - cT * 2, color: '#9F9C94' });

        // Street furniture along the sidewalk edge (outer ring, 3 units from the center)
        if (Math.max(Math.abs(cx), Math.abs(cz)) > 30) {
          const bz = cz + sd / 2 - 0.2;
          benches.push({ x: cx - 0.9, y: -0.2, z: bz, w: 0.62, h: 0.11, d: 0.17, color: '#9A6B45' });
          benches.push({ x: cx - 0.9, y: -0.12, z: bz - 0.085, w: 0.62, h: 0.15, d: 0.035, color: '#8A5E3C' });
          benches.push({ x: cx - 0.9, y: -0.2, z: bz - 0.07, w: 0.56, h: 0.13, d: 0.02, color: '#3E444C' });
          bins.push({ x: cx + 0.75, y: -0.2, z: bz, r: 0.06, h: 0.17, color: '#4C5866' });
          [cx - sw / 2 + 0.14, cx - sw / 2 + 0.38, cx + sw / 2 - 0.38, cx + sw / 2 - 0.14].forEach((bx) => {
            bollards.push({ x: bx, y: -0.2, z: cz - sd / 2 + 0.14, r: 0.028, h: 0.12, color: '#38404A' });
          });
        }

        const nearMajor = Math.abs(cx) < 28 && Math.abs(cz) < 28;
        if (nearMajor && (colIdx + rowIdx) % 2 === 0) {
          lamps.push({ x: cx - sw * 0.44, z: cz - sd * 0.44 });
          lamps.push({ x: cx + sw * 0.44, z: cz + sd * 0.44 });
          lampGlobes.push({ x: cx - sw * 0.44, y: BASE_Y + 0.6375, z: cz - sd * 0.44, r: 0.075, h: 0.105, color: '#FFF0D2' });
          lampGlobes.push({ x: cx + sw * 0.44, y: BASE_Y + 0.6375, z: cz + sd * 0.44, r: 0.075, h: 0.105, color: '#FFF0D2' });
        }

        const key = `${cx},${cz}`;
        if (PARK_KEYS.has(key)) {
          addPark(cx, cz, sw, sd, colIdx * 17 + rowIdx * 7);
          return;
        }

        const dist = Math.hypot(cx, cz);
        const isForegroundSouth = cz >= 15 && Math.abs(cx) <= 22;
        const landmark = isForegroundSouth ? undefined : LANDMARKS[key];
        const nearPark = PARK_CELLS.some(([px, pz]) => Math.hypot(cx - px, cz - pz) < 11.5);

        let district: District;
        if (landmark) district = 'landmark';
        else if (nearPark) district = 'parkedge';
        else if (cx <= -15 && cz > -15) district = 'residential';
        else if (cz > 14 && cz < 26 && Math.abs(cx) < 12) district = 'waterfront';
        else if ((cz <= -15 || cx >= 15) && dist < 40) district = 'downtown';
        else if (dist >= 38) district = 'outskirts';
        else district = 'commercial';

        const det = (colIdx * 7 + rowIdx * 13) % 12;
        const det2 = (colIdx * 11 + rowIdx * 5) % 8;
        const rnd = hash01(colIdx, rowIdx, 1);
        const rnd2 = hash01(colIdx, rowIdx, 2);
        const rnd3 = hash01(colIdx, rowIdx, 3);

        const palette =
          district === 'residential' || district === 'parkedge'
            ? (det % 2 === 0 ? PALETTE_RESIDENTIAL : PALETTE_RES_ACCENT)
            : district === 'downtown' || district === 'landmark'
              ? PALETTE_GLASS
              : district === 'waterfront'
                ? PALETTE_WATERFRONT
                : district === 'outskirts'
                  ? PALETTE_OUTSKIRTS
                  : PALETTE_COMMERCIAL;
        const fCol1 = palette[det % palette.length];
        const fCol2 = palette[(det + 2) % palette.length];
        const fCol3 = palette[(det + 3) % palette.length];
        const tCol = district === 'downtown' || district === 'landmark' ? PALETTE_ROOF_DARK[det2 % PALETTE_ROOF_DARK.length] : PALETTE_TRIM[det2 % PALETTE_TRIM.length];
        const pCol = PALETTE_PODIUM[det2 % PALETTE_PODIUM.length];
        const crownCol = PALETTE_CROWN[(det + rowIdx) % PALETTE_CROWN.length];
        const saltBase = colIdx * 31 + rowIdx * 17;

        if (dist < 38) {
          const sx = sw * 0.43;
          const sz = sd * 0.43;
          trees.push({ x: cx - sx, z: cz, scale: 0.78, kind: det % 4, color: PALETTE_FOLIAGE[det % 4], color2: PALETTE_FOLIAGE_SUB[det % 4], rot: det * 0.9 });
          trees.push({ x: cx + sx, z: cz, scale: 0.78, kind: (det + 1) % 4, color: PALETTE_FOLIAGE[(det + 1) % 4], color2: PALETTE_FOLIAGE_SUB[(det + 1) % 4], rot: det * 1.4 });
          if (sw > 5.4 && sd > 5.4) {
            trees.push({ x: cx, z: cz - sz, scale: 0.76, kind: (det + 2) % 4, color: PALETTE_FOLIAGE[(det + 2) % 4], color2: PALETTE_FOLIAGE_SUB[(det + 2) % 4], rot: det2 * 0.7 });
            trees.push({ x: cx, z: cz + sz, scale: 0.76, kind: (det + 3) % 4, color: PALETTE_FOLIAGE[(det + 3) % 4], color2: PALETTE_FOLIAGE_SUB[(det + 3) % 4], rot: det2 * 1.3 });
          }
        }

        if (isForegroundSouth) {
          const lowH1 = 0.68 + (det % 3) * 0.16;
          const lowH2 = 0.58 + (det2 % 3) * 0.14;
          const bw = sw - 0.9;
          podiums.push({ x: cx, y: BASE_Y + 0.08, z: cz, w: sw - 0.68, h: 0.16, d: sd - 0.68, color: pCol });
          addBuilding(cx - bw * 0.25, cz - 0.25, bw * 0.44, sd * 0.34, lowH1, fCol1, tCol, false, false, 0.16, saltBase + 1);
          addBuilding(cx + bw * 0.25, cz + 0.25, bw * 0.44, sd * 0.34, lowH2, fCol2, tCol, false, false, 0.16, saltBase + 2);
          return;
        }

        const lm = landmark;
        let baseH: number;
        if (lm) baseH = lm.h;
        else if (district === 'downtown') baseH = 4.4 + (det % 5) * 0.95 + rnd * 0.9;
        else if (district === 'residential') baseH = 1.5 + (det % 4) * 0.42 + rnd * 0.4;
        else if (district === 'parkedge') baseH = 1.8 + (det % 4) * 0.5 + rnd * 0.35;
        else if (district === 'waterfront') baseH = 1.6 + (det % 4) * 0.45;
        else if (dist < 40) baseH = 2.3 + (det % 5) * 0.62;
        else baseH = 1.0 + (det % 4) * 0.42 + rnd * 0.3;

        const template = lm ? 2 : (colIdx + rowIdx * 3) % 4;
        const innerW = sw - 0.85;
        const innerD = sd - 0.85;

        if (template === 0) {
          const podH = 0.34;
          podiums.push({ x: cx, y: BASE_Y + podH / 2, z: cz, w: innerW + 0.12, h: podH, d: innerD + 0.12, color: pCol });
          const tw = innerW * 0.38;
          const td = innerD * 0.42;
          const tallB = district === 'downtown' || district === 'commercial';
          addBuilding(cx - innerW * 0.24, cz - innerD * 0.16, tw, td, baseH, fCol1, tCol, true, tallB && rnd2 > 0.35, podH, saltBase + 1, crownCol);
          addBuilding(cx + innerW * 0.24, cz + innerD * 0.16, tw, td, baseH * 0.74, fCol2, tCol, true, false, podH, saltBase + 2, crownCol);
        } else if (template === 1) {
          parkLawns.push({ x: cx + innerW * 0.12, y: BASE_Y + 0.025, z: cz + innerD * 0.12, w: innerW * 0.52, h: 0.05, d: innerD * 0.52, color: '#627A5B' });
          trees.push({ x: cx + innerW * 0.12, z: cz + innerD * 0.12, scale: 0.86, kind: det % 4, color: PALETTE_FOLIAGE[det % 4], color2: PALETTE_FOLIAGE_SUB[det % 4], rot: det });
          addBuilding(cx, cz - innerD * 0.34, innerW, innerD * 0.28, baseH * 0.72, fCol1, tCol, false, false, 0, saltBase + 1, crownCol);
          addBuilding(cx - innerW * 0.34, cz + innerD * 0.14, innerW * 0.28, innerD * 0.66, baseH * 0.58, fCol2, tCol, false, false, 0, saltBase + 2, crownCol);
          addBuilding(cx + innerW * 0.35, cz + innerD * 0.36, innerW * 0.26, innerD * 0.26, baseH * 0.48, fCol3, tCol, false, false, 0, saltBase + 3, crownCol);
        } else if (template === 2) {
          const podH = 0.26;
          podiums.push({ x: cx, y: BASE_Y + podH / 2, z: cz, w: innerW + 0.1, h: podH, d: innerD + 0.1, color: pCol });
          const towerW = lm ? innerW * 0.56 : innerW * 0.54;
          const towerD = lm ? innerD * 0.56 : innerD * 0.54;
          addBuilding(cx - innerW * (lm ? 0.06 : 0.14), cz - innerD * (lm ? 0.06 : 0.12), towerW, towerD, baseH * (lm ? 1.0 : 1.12), fCol1, tCol, true, true, podH, saltBase + (lm ? lm.tint : 4), crownCol);
          addBuilding(cx + innerW * 0.31, cz + innerD * 0.28, innerW * 0.34, innerD * 0.36, Math.max(0.85, baseH * 0.34), fCol2, tCol, false, false, podH, saltBase + 2, crownCol);
        } else {
          const bw = innerW * 0.29;
          addBuilding(cx - innerW * 0.34, cz, bw, innerD * 0.86, baseH * 0.64, fCol1, tCol, false, false, 0, saltBase + 1, crownCol);
          addBuilding(cx, cz - innerD * 0.06, bw, innerD * 0.78, baseH * 0.94, fCol2, tCol, true, rnd3 > 0.55, 0, saltBase + 2, crownCol);
          addBuilding(cx + innerW * 0.34, cz + innerD * 0.04, bw, innerD * 0.80, baseH * 0.52, fCol3, tCol, false, false, 0, saltBase + 3, crownCol);
        }
      });
    });

    // РџСѓРЅРєС‚РёСЂРЅР°СЏ СЂР°Р·РјРµС‚РєР° РЅР° С†РµРЅС‚СЂР°Р»СЊРЅС‹С… Рё РєРѕР»СЊС†РµРІС‹С… РїСЂРѕСЃРїРµРєС‚Р°С…
    const dashCoords = [-44, -35, -26.5, -18, 18, 26.5, 35, 44];
    dashCoords.forEach((d) => {
      markings.push({ x: 0, z: d, w: 0.10, d: 1.4 });
      markings.push({ x: d, z: 0, w: 1.4, d: 0.10 });
    });
    [-14.2, 14.2].forEach((r) => {
      [-43, -35, -27, -18.5, -10.5, -3.7, 3.7, 10.5, 18.5, 27, 35, 43].forEach((p) => {
        markings.push({ x: r, z: p, w: 0.09, d: 1.25 });
        markings.push({ x: p, z: r, w: 1.25, d: 0.09 });
      });
    });

    // Р’РЅРµС€РЅРёРµ РїРµС€РµС…РѕРґРЅС‹Рµ РїРµСЂРµС…РѕРґС‹ (В«Р·РµР±СЂС‹В») РЅР° РіР»Р°РІРЅС‹С… РїРµСЂРµРєСЂС‘СЃС‚РєР°С… РІРѕРєСЂСѓРі РґРѕСЃРєРё
    const interNodes: Array<[number, number]> = [
      [-14.2, -14.2], [0, -14.2], [14.2, -14.2],
      [-14.2, 0], [14.2, 0],
      [-14.2, 14.2], [0, 14.2], [14.2, 14.2],
      [-22.7, -14.2], [22.7, -14.2], [-22.7, 14.2], [22.7, 14.2],
    ];
    const zStripes = [-0.72, -0.36, 0, 0.36, 0.72];
    interNodes.forEach(([ix, iz]) => {
      zStripes.forEach((off) => {
        crosswalks.push({ x: ix + off, z: iz - 1.42, w: 0.18, d: 0.52 });
        crosswalks.push({ x: ix + off, z: iz + 1.42, w: 0.18, d: 0.52 });
        crosswalks.push({ x: ix - 1.42, z: iz + off, w: 0.52, d: 0.18 });
        crosswalks.push({ x: ix + 1.42, z: iz + off, w: 0.52, d: 0.18 });
      });
    });

    return {
      sidewalks, parkLawns, parkPaths, parkHedges, podiums, shafts, uppers, roofs, mechs, spires, antennas, solar, parapets, crowns, tanks, trees, lamps, markings, crosswalks,
      curbs, benches, bins, bollards, lampGlobes,
    };
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);
  const initRef = useRef(false);

  const applyBoxes = (ref: React.RefObject<THREE.InstancedMesh>, items: BoxItem[], useColor = true) => {
    if (!ref.current || items.length === 0) return;
    items.forEach((b, i) => {
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(b.rx ?? 0, b.ry ?? 0, 0);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.updateMatrix();
      ref.current!.setMatrixAt(i, dummy.matrix);
      if (useColor) {
        color.set(b.color);
        ref.current!.setColorAt(i, color);
      }
    });
    ref.current.instanceMatrix.needsUpdate = true;
    if (useColor && ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
  };

  useFrame(({ clock }) => {
    if (
      !initRef.current &&
      sidewalkRef.current &&
      parkLawnRef.current &&
      parkPathRef.current &&
      parkHedgeRef.current &&
      podiumRef.current &&
      shaftRef.current &&
      upperRef.current &&
      roofRef.current &&
      mechRef.current &&
      spireRef.current &&
      antennaRef.current &&
      solarRef.current &&
      tankRef.current &&
      crownRef.current &&
      parapetRef.current &&
      markingRef.current &&
      crosswalkRef.current &&
      treeTrunkRef.current &&
      treeCanopyRef.current &&
      treeCanopy2Ref.current &&
      lampPoleRef.current &&
      lampBulbRef.current &&
      curbRef.current &&
      benchRef.current &&
      binRef.current &&
      bollardRef.current &&
      lampGlobeRef.current
    ) {
      initRef.current = true;
      applyBoxes(sidewalkRef, layout.sidewalks, false);
      applyBoxes(parkLawnRef, layout.parkLawns, false);
      applyBoxes(parkPathRef, layout.parkPaths, true);
      applyBoxes(parkHedgeRef, layout.parkHedges, true);
      applyBoxes(podiumRef, layout.podiums, true);
      applyBoxes(shaftRef, layout.shafts, true);
      applyBoxes(upperRef, layout.uppers, true);
      applyBoxes(roofRef, layout.roofs, true);
      applyBoxes(mechRef, layout.mechs, true);
      applyBoxes(spireRef, layout.spires, false);
      applyBoxes(antennaRef, layout.antennas, false);
      applyBoxes(solarRef, layout.solar, true);
      applyBoxes(crownRef, layout.crowns, true);
      applyBoxes(parapetRef, layout.parapets, true);
      applyBoxes(curbRef, layout.curbs, true);
      applyBoxes(benchRef, layout.benches, true);
      const applyCyls = (ref: React.RefObject<THREE.InstancedMesh>, items: CylItem[]) => {
        if (!ref.current) return;
        items.forEach((c, i) => {
          dummy.position.set(c.x, c.y + c.h / 2, c.z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(c.r, c.h, c.r);
          dummy.updateMatrix();
          ref.current!.setMatrixAt(i, dummy.matrix);
          color.set(c.color);
          ref.current!.setColorAt(i, color);
        });
        ref.current.instanceMatrix.needsUpdate = true;
        if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
      };
      applyCyls(binRef, layout.bins);
      applyCyls(bollardRef, layout.bollards);
      applyCyls(lampGlobeRef, layout.lampGlobes);
      layout.tanks.forEach((t, i) => {
        dummy.position.set(t.x, t.y, t.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(t.r, t.h, t.r);
        dummy.updateMatrix();
        tankRef.current!.setMatrixAt(i, dummy.matrix);
        color.set(t.color);
        tankRef.current!.setColorAt(i, color);
      });
      tankRef.current.instanceMatrix.needsUpdate = true;
      if (tankRef.current.instanceColor) tankRef.current.instanceColor.needsUpdate = true;

      // Lit, slightly raised decals: thin slabs so they catch key light and hold a crisp edge
      layout.markings.forEach((m, i) => {
        dummy.position.set(m.x, -0.263, m.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(m.w, 0.008, m.d);
        dummy.updateMatrix();
        markingRef.current!.setMatrixAt(i, dummy.matrix);
      });
      markingRef.current.instanceMatrix.needsUpdate = true;

      layout.crosswalks.forEach((m, i) => {
        dummy.position.set(m.x, -0.262, m.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(m.w, 0.009, m.d);
        dummy.updateMatrix();
        crosswalkRef.current!.setMatrixAt(i, dummy.matrix);
      });
      crosswalkRef.current.instanceMatrix.needsUpdate = true;

      layout.trees.forEach((t, i) => {
        // Species silhouettes: 0 round, 1 columnar, 2 wide low, 3 tall oval
        const sx = [1, 0.62, 1.22, 0.8][t.kind];
        const sy = [1.1, 1.55, 0.82, 1.35][t.kind];
        dummy.position.set(t.x, BASE_Y + 0.14 * t.scale, t.z);
        dummy.rotation.set(0, t.rot, 0);
        dummy.scale.set(t.scale, t.scale * (t.kind === 1 ? 1.25 : 1), t.scale);
        dummy.updateMatrix();
        treeTrunkRef.current!.setMatrixAt(i, dummy.matrix);

        dummy.position.set(t.x, BASE_Y + 0.35 * t.scale * (t.kind === 1 ? 1.25 : 1), t.z);
        dummy.scale.set(t.scale * sx, t.scale * sy, t.scale * sx);
        dummy.updateMatrix();
        treeCanopyRef.current!.setMatrixAt(i, dummy.matrix);
        color.set(t.color);
        treeCanopyRef.current!.setColorAt(i, color);

        dummy.position.set(
          t.x + Math.cos(t.rot) * 0.11 * t.scale * sx,
          BASE_Y + (0.43 + (sy - 1.1) * 0.12) * t.scale * (t.kind === 1 ? 1.25 : 1),
          t.z + Math.sin(t.rot) * 0.11 * t.scale * sx
        );
        dummy.scale.set(t.scale * 0.68 * sx, t.scale * 0.68 * sy, t.scale * 0.68 * sx);
        dummy.updateMatrix();
        treeCanopy2Ref.current!.setMatrixAt(i, dummy.matrix);
        color.set(t.color2);
        treeCanopy2Ref.current!.setColorAt(i, color);
      });
      treeTrunkRef.current.instanceMatrix.needsUpdate = true;
      treeCanopyRef.current.instanceMatrix.needsUpdate = true;
      treeCanopy2Ref.current.instanceMatrix.needsUpdate = true;
      if (treeCanopyRef.current.instanceColor) treeCanopyRef.current.instanceColor.needsUpdate = true;
      if (treeCanopy2Ref.current.instanceColor) treeCanopy2Ref.current.instanceColor.needsUpdate = true;

      // Warm spire finial + glass globe on every lamp
      layout.lamps.forEach((l, i) => {
        dummy.position.set(l.x, BASE_Y + 0.32, l.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        lampPoleRef.current!.setMatrixAt(i, dummy.matrix);

        dummy.position.set(l.x, BASE_Y + 0.66, l.z);
        dummy.updateMatrix();
        lampBulbRef.current!.setMatrixAt(i, dummy.matrix);
      });
      lampPoleRef.current.instanceMatrix.needsUpdate = true;
      lampBulbRef.current.instanceMatrix.needsUpdate = true;
    }

    if (trafficRef.current) {
      const t = clock.getElapsedTime();
      let idx = 0;
      const roads: Array<{ axis: 'x' | 'z'; fixed: number; min: number; max: number }> = [
        { axis: 'x', fixed: 0, min: 15.5, max: 52 },
        { axis: 'x', fixed: 0, min: -52, max: -15.5 },
        { axis: 'z', fixed: 0, min: 15.5, max: 52 },
        { axis: 'z', fixed: 0, min: -52, max: -15.5 },
        { axis: 'x', fixed: -14.2, min: -46, max: 46 },
        { axis: 'x', fixed: 14.2, min: -46, max: 46 },
        { axis: 'z', fixed: -14.2, min: -46, max: 46 },
        { axis: 'z', fixed: 14.2, min: -46, max: 46 },
      ];
      roads.forEach((r, rIdx) => {
        const span = r.max - r.min;
        for (let c = 0; c < 2; c++) {
          const dir = c % 2 === 0 ? 1 : -1;
          const speed = 2.0 + ((rIdx + c) % 3) * 0.45;
          const raw = ((t * speed * dir + c * (span / 2)) % span + span) % span;
          const along = r.min + raw;
          const lane = dir * 0.48;
          if (r.axis === 'x') {
            dummy.position.set(r.fixed + lane, -0.22, along);
            dummy.rotation.set(0, 0, 0);
          } else {
            dummy.position.set(along, -0.22, r.fixed + lane);
            dummy.rotation.set(0, Math.PI / 2, 0);
          }
          dummy.scale.set(0.24, 0.08, 0.54);
          dummy.updateMatrix();
          trafficRef.current!.setMatrixAt(idx, dummy.matrix);
          color.set(dir > 0 ? '#64748B' : '#52606D');
          trafficRef.current!.setColorAt(idx, color);
          idx++;
        }
      });
      trafficRef.current.instanceMatrix.needsUpdate = true;
      if (trafficRef.current.instanceColor) trafficRef.current.instanceColor.needsUpdate = true;
    }
  });

  return (
    <group name="ContinuousMetropolisTerrain">
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.29, 0]} receiveShadow>
        <planeGeometry args={[220, 220]} />
        <meshStandardMaterial color="#7E8896" roughness={0.9} metalness={0.04} />
      </mesh>

      {ROAD_CENTERS.map((r) => (
        <group key={`road_${r.pos}`}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[r.pos, -0.275, 0]} receiveShadow>
            <planeGeometry args={[r.width, 180]} />
            <meshStandardMaterial color="#5F6A7A" roughness={0.9} metalness={0.04} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.275, r.pos]} receiveShadow>
            <planeGeometry args={[180, r.width]} />
            <meshStandardMaterial color="#5F6A7A" roughness={0.9} metalness={0.04} />
          </mesh>
        </group>
      ))}

      <instancedMesh ref={markingRef} args={[undefined, undefined, Math.max(1, layout.markings.length)]} receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#EEF1F4" roughness={0.72} metalness={0.0} emissive="#EEF1F4" emissiveIntensity={0.08} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
      </instancedMesh>

      <instancedMesh ref={crosswalkRef} args={[undefined, undefined, Math.max(1, layout.crosswalks.length)]} receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#E9EDF1" roughness={0.74} metalness={0.0} emissive="#E9EDF1" emissiveIntensity={0.08} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
      </instancedMesh>

      <instancedMesh ref={curbRef} args={[undefined, undefined, Math.max(1, layout.curbs.length)]} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.78} metalness={0.04} envMapIntensity={0.5} />
      </instancedMesh>

      <instancedMesh ref={benchRef} args={[undefined, undefined, Math.max(1, layout.benches.length)]} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.62} metalness={0.06} />
      </instancedMesh>

      <instancedMesh ref={binRef} args={[undefined, undefined, Math.max(1, layout.bins.length)]} castShadow>
        <cylinderGeometry args={[1, 1, 1, 10]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.45} metalness={0.55} envMapIntensity={0.7} />
      </instancedMesh>

      <instancedMesh ref={bollardRef} args={[undefined, undefined, Math.max(1, layout.bollards.length)]} castShadow>
        <cylinderGeometry args={[1, 1, 1, 8]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.4} metalness={0.6} envMapIntensity={0.7} />
      </instancedMesh>

      {/* РџР»РёС‚РѕС‡РЅС‹Рµ С‚СЂРѕС‚СѓР°СЂРЅС‹Рµ РїР»РёС‚С‹ РєРІР°СЂС‚Р°Р»РѕРІ (1024Г—1024 travertinePlazaTexture) */}
      <instancedMesh ref={sidewalkRef} args={[undefined, undefined, Math.max(1, layout.sidewalks.length)]} receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial map={sidewalkMap} color="#E6DDD0" roughness={0.88} metalness={0.02} />
      </instancedMesh>

      <instancedMesh ref={parkLawnRef} args={[undefined, undefined, Math.max(1, layout.parkLawns.length)]} receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#82A06F" roughness={0.92} metalness={0.0} envMapIntensity={0.28} />
      </instancedMesh>

      <instancedMesh ref={parkPathRef} args={[undefined, undefined, Math.max(1, layout.parkPaths.length)]} receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.86} metalness={0.02} />
      </instancedMesh>

      <instancedMesh ref={parkHedgeRef} args={[undefined, undefined, Math.max(1, layout.parkHedges.length)]} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.92} metalness={0.0} envMapIntensity={0.25} />
      </instancedMesh>

      <instancedMesh ref={podiumRef} args={[undefined, undefined, Math.max(1, layout.podiums.length)]} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.88} metalness={0.04} />
      </instancedMesh>

      {/* РћСЃРЅРѕРІРЅС‹Рµ РѕР±СЉС‘РјС‹ Р·РґР°РЅРёР№ СЃ 1024Г—1024 albedo + roughnessMap (Р±Р»РµСЃС‚СЏС‰РµРµ СЃС‚РµРєР»Рѕ vs РјР°С‚РѕРІС‹Рµ РїРѕСЏСЃР°) */}
      <instancedMesh ref={shaftRef} args={[undefined, undefined, Math.max(1, layout.shafts.length)]} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color="#FFFFFF"
          map={facadeMap}
          roughnessMap={facadeRough}
          roughness={0.94}
          metalness={0.06}
          envMapIntensity={0.8}
          emissive="#FFE9C8"
          emissiveMap={windowEmissive}
          emissiveIntensity={0.2}
          onBeforeCompile={applyWorldFacadeUv}
          customProgramCacheKey={() => 'facadeWorldUv'}
        />
      </instancedMesh>

      <instancedMesh ref={upperRef} args={[undefined, undefined, Math.max(1, layout.uppers.length)]} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color="#FFFFFF"
          map={facadeMap}
          roughnessMap={facadeRough}
          roughness={0.92}
          metalness={0.06}
          envMapIntensity={0.85}
          emissive="#FFF0D8"
          emissiveMap={windowEmissive}
          emissiveIntensity={0.2}
          onBeforeCompile={applyWorldFacadeUv}
          customProgramCacheKey={() => 'facadeWorldUv'}
        />
      </instancedMesh>

      <instancedMesh ref={roofRef} args={[undefined, undefined, Math.max(1, layout.roofs.length)]} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.9} metalness={0.03} envMapIntensity={0.42} />
      </instancedMesh>

      <instancedMesh ref={mechRef} args={[undefined, undefined, Math.max(1, layout.mechs.length)]} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.7} metalness={0.25} />
      </instancedMesh>

      <instancedMesh ref={parapetRef} args={[undefined, undefined, Math.max(1, layout.parapets.length)]} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.88} metalness={0.02} />
      </instancedMesh>

      <instancedMesh ref={crownRef} args={[undefined, undefined, Math.max(1, layout.crowns.length)]} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.62} metalness={0.18} />
      </instancedMesh>

      <instancedMesh ref={solarRef} args={[undefined, undefined, Math.max(1, layout.solar.length)]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.25} metalness={0.45} envMapIntensity={1.0} />
      </instancedMesh>

      <instancedMesh ref={spireRef} args={[undefined, undefined, Math.max(1, layout.spires.length)]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#4F5B6B" roughness={0.3} metalness={0.7} />
      </instancedMesh>

      <instancedMesh ref={antennaRef} args={[undefined, undefined, Math.max(1, layout.antennas.length)]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#4E5864" roughness={0.4} metalness={0.6} />
      </instancedMesh>

      <instancedMesh ref={tankRef} args={[undefined, undefined, Math.max(1, layout.tanks.length)]} castShadow>
        <cylinderGeometry args={[1, 1, 1, 10]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.75} metalness={0.1} />
      </instancedMesh>

      <instancedMesh ref={treeTrunkRef} args={[undefined, undefined, Math.max(1, layout.trees.length)]} castShadow>
        <cylinderGeometry args={[0.036, 0.052, 0.28, 6]} />
        <meshStandardMaterial color="#5A4A3C" roughness={0.9} metalness={0.0} />
      </instancedMesh>
      <instancedMesh ref={treeCanopyRef} args={[undefined, undefined, Math.max(1, layout.trees.length)]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.22, 1]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.92} metalness={0.0} envMapIntensity={0.28} />
      </instancedMesh>
      <instancedMesh ref={treeCanopy2Ref} args={[undefined, undefined, Math.max(1, layout.trees.length)]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.20, 1]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.92} metalness={0.0} envMapIntensity={0.28} />
      </instancedMesh>

      <instancedMesh ref={lampPoleRef} args={[undefined, undefined, Math.max(1, layout.lamps.length)]} castShadow>
        <cylinderGeometry args={[0.025, 0.032, 0.64, 6]} />
        <meshStandardMaterial color="#4A5566" roughness={0.4} metalness={0.55} />
      </instancedMesh>
      <instancedMesh ref={lampBulbRef} args={[undefined, undefined, Math.max(1, layout.lamps.length)]}>
        <sphereGeometry args={[0.05, 6, 6]} />
        <meshBasicMaterial color="#F2DEC0" />
      </instancedMesh>
      <instancedMesh ref={lampGlobeRef} args={[undefined, undefined, Math.max(1, layout.lampGlobes.length)]}>
        <sphereGeometry args={[1, 12, 10]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.25} metalness={0.0} emissive="#FFD89A" emissiveIntensity={1.6} />
      </instancedMesh>

      <instancedMesh ref={trafficRef} args={[undefined, undefined, 16]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.42} metalness={0.45} />
      </instancedMesh>

      <PortraitBillboard />
    </group>
  );
}
