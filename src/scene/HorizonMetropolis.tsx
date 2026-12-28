import { useMemo, useRef } from 'react';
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
}

interface TreeItem {
  x: number;
  z: number;
  scale: number;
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

const PALETTE_COMMERCIAL = ['#B8C2CC', '#98A8B8', '#5E748C', '#C4BEB3', '#7E8E9E'];
const PALETTE_RESIDENTIAL = ['#C9C2B5', '#BEB3A2', '#A9B1B8', '#CFCAC0', '#968B7E'];
const PALETTE_TRIM = ['#3A4452', '#4D5560', '#5E564C', '#323C4A'];
const PALETTE_PODIUM = ['#BDB9B0', '#B0ACA3', '#A8AEB5', '#C2BDB2'];
const PALETTE_FOLIAGE = ['#587152', '#647D5C', '#4D6648', '#6B8261'];
const PALETTE_FOLIAGE_SUB = ['#627B5B', '#6E8766', '#567050', '#758D6B'];

/**
 * Детерминированный внешний мегаполис с 1024×1024 PBR-фасадами (albedo + roughnessMap),
 * плиточными тротуарами, зебрами на перекрёстках, крышными надстройками (HVAC/penthouse),
 * двухъярусными деревьями и стрижеными парковыми изгородями.
 */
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
  const markingRef = useRef<THREE.InstancedMesh>(null);
  const crosswalkRef = useRef<THREE.InstancedMesh>(null);
  const treeTrunkRef = useRef<THREE.InstancedMesh>(null);
  const treeCanopyRef = useRef<THREE.InstancedMesh>(null);
  const treeCanopy2Ref = useRef<THREE.InstancedMesh>(null);
  const lampPoleRef = useRef<THREE.InstancedMesh>(null);
  const lampBulbRef = useRef<THREE.InstancedMesh>(null);
  const trafficRef = useRef<THREE.InstancedMesh>(null);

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
    const trees: TreeItem[] = [];
    const lamps: LampItem[] = [];
    const markings: MarkingItem[] = [];
    const crosswalks: MarkingItem[] = [];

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
      podiumH = 0
    ) => {
      const startY = BASE_Y + podiumH;
      shafts.push({ x, y: startY + h / 2, z, w, h, d, color: facadeCol });

      if (hasSetback && h > 1.8) {
        const uh = h * 0.30;
        const uw = w * 0.72;
        const ud = d * 0.72;
        const roofTopY = startY + h + uh + 0.10;
        uppers.push({ x, y: startY + h + uh / 2, z, w: uw, h: uh, d: ud, color: facadeCol });
        roofs.push({ x, y: startY + h + uh + 0.05, z, w: uw * 1.04, h: 0.10, d: ud * 1.04, color: trimCol });

        // Смещённая крышная надстройка / венткамера для живого архитектурного силуэта
        const mh = 0.22 + Math.min(0.28, h * 0.06);
        mechs.push({
          x: x - uw * 0.16,
          y: roofTopY + mh / 2,
          z: z - ud * 0.14,
          w: uw * 0.42,
          h: mh,
          d: ud * 0.38,
          color: '#7C848E',
        });

        if (hasSpire && h > 3.2) {
          const sh = 0.75 + h * 0.14;
          spires.push({ x, y: roofTopY + sh / 2, z, w: 0.08, h: sh, d: 0.08, color: '#394656' });
        }
      } else {
        const roofTopY = startY + h + 0.10;
        roofs.push({ x, y: startY + h + 0.05, z, w: w * 1.03, h: 0.10, d: d * 1.03, color: trimCol });
        if (h > 1.15) {
          mechs.push({
            x: x + w * 0.14,
            y: roofTopY + 0.09,
            z: z - d * 0.12,
            w: w * 0.30,
            h: 0.18,
            d: d * 0.28,
            color: '#6E7782',
          });
        }
      }
    };

    const addPark = (cx: number, cz: number, sw: number, sd: number, idx: number) => {
      parkLawns.push({ x: cx, y: BASE_Y + 0.025, z: cz, w: sw - 0.52, h: 0.05, d: sd - 0.52, color: '#627A5B' });
      // Перекрёстные каменные дорожки
      parkPaths.push({ x: cx, y: BASE_Y + 0.055, z: cz, w: sw - 0.48, h: 0.016, d: 0.58, color: '#C8C4BA' });
      parkPaths.push({ x: cx, y: BASE_Y + 0.055, z: cz, w: 0.58, h: 0.016, d: sd - 0.48, color: '#C8C4BA' });
      parkPaths.push({ x: cx, y: BASE_Y + 0.058, z: cz, w: 1.55, h: 0.018, d: 1.55, color: '#D3CFC6' });

      // Стриженые живые изгороди по периметру парка (с разрывами под входы)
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
          scale: 0.92 + ((idx + k) % 3) * 0.14,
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

        const nearMajor = Math.abs(cx) < 28 && Math.abs(cz) < 28;
        if (nearMajor && (colIdx + rowIdx) % 2 === 0) {
          lamps.push({ x: cx - sw * 0.44, z: cz - sd * 0.44 });
          lamps.push({ x: cx + sw * 0.44, z: cz + sd * 0.44 });
        }

        const key = `${cx},${cz}`;
        if (PARK_KEYS.has(key)) {
          addPark(cx, cz, sw, sd, colIdx * 17 + rowIdx * 7);
          return;
        }

        const dist = Math.hypot(cx, cz);
        const isForegroundSouth = cz >= 15 && Math.abs(cx) <= 22;
        const isWestResidential = cx <= -15;
        const isDowntownRing = (cz <= -15 || cx >= 15) && dist < 34;

        const det = (colIdx * 7 + rowIdx * 13) % 12;
        const det2 = (colIdx * 11 + rowIdx * 5) % 8;
        const palette = isWestResidential ? PALETTE_RESIDENTIAL : PALETTE_COMMERCIAL;
        const fCol1 = palette[det % palette.length];
        const fCol2 = palette[(det + 2) % palette.length];
        const fCol3 = palette[(det + 3) % palette.length];
        const tCol = PALETTE_TRIM[det2 % PALETTE_TRIM.length];
        const pCol = PALETTE_PODIUM[det2 % PALETTE_PODIUM.length];

        if (dist < 38) {
          const sx = sw * 0.43;
          const sz = sd * 0.43;
          trees.push({ x: cx - sx, z: cz, scale: 0.78, color: PALETTE_FOLIAGE[det % 4], color2: PALETTE_FOLIAGE_SUB[det % 4], rot: det * 0.9 });
          trees.push({ x: cx + sx, z: cz, scale: 0.78, color: PALETTE_FOLIAGE[(det + 1) % 4], color2: PALETTE_FOLIAGE_SUB[(det + 1) % 4], rot: det * 1.4 });
          if (sw > 5.4 && sd > 5.4) {
            trees.push({ x: cx, z: cz - sz, scale: 0.76, color: PALETTE_FOLIAGE[(det + 2) % 4], color2: PALETTE_FOLIAGE_SUB[(det + 2) % 4], rot: det2 * 0.7 });
            trees.push({ x: cx, z: cz + sz, scale: 0.76, color: PALETTE_FOLIAGE[(det + 3) % 4], color2: PALETTE_FOLIAGE_SUB[(det + 3) % 4], rot: det2 * 1.3 });
          }
        }

        if (isForegroundSouth) {
          const lowH1 = 0.68 + (det % 3) * 0.16;
          const lowH2 = 0.58 + (det2 % 3) * 0.14;
          const bw = sw - 0.9;
          podiums.push({ x: cx, y: BASE_Y + 0.08, z: cz, w: sw - 0.68, h: 0.16, d: sd - 0.68, color: pCol });
          addBuilding(cx - bw * 0.25, cz - 0.25, bw * 0.44, sd * 0.34, lowH1, fCol1, tCol, false, false, 0.16);
          addBuilding(cx + bw * 0.25, cz + 0.25, bw * 0.44, sd * 0.34, lowH2, fCol2, tCol, false, false, 0.16);
          return;
        }

        let baseH = 2.0;
        if (isDowntownRing) baseH = 3.2 + (det % 5) * 0.78;
        else if (isWestResidential) baseH = 1.65 + (det % 5) * 0.48;
        else if (dist < 38) baseH = 2.1 + (det % 5) * 0.58;
        else baseH = 1.35 + (det % 4) * 0.48;

        const template = (colIdx + rowIdx * 3) % 4;
        const innerW = sw - 0.85;
        const innerD = sd - 0.85;

        if (template === 0) {
          const podH = 0.34;
          podiums.push({ x: cx, y: BASE_Y + podH / 2, z: cz, w: innerW + 0.12, h: podH, d: innerD + 0.12, color: pCol });
          const tw = innerW * 0.38;
          const td = innerD * 0.42;
          addBuilding(cx - innerW * 0.24, cz - innerD * 0.16, tw, td, baseH, fCol1, tCol, true, isDowntownRing, podH);
          addBuilding(cx + innerW * 0.24, cz + innerD * 0.16, tw, td, baseH * 0.78, fCol2, tCol, true, false, podH);
        } else if (template === 1) {
          parkLawns.push({ x: cx + innerW * 0.12, y: BASE_Y + 0.025, z: cz + innerD * 0.12, w: innerW * 0.52, h: 0.05, d: innerD * 0.52, color: '#627A5B' });
          trees.push({ x: cx + innerW * 0.12, z: cz + innerD * 0.12, scale: 0.82, color: PALETTE_FOLIAGE[det % 4], color2: PALETTE_FOLIAGE_SUB[det % 4], rot: det });
          addBuilding(cx, cz - innerD * 0.34, innerW, innerD * 0.28, baseH * 0.72, fCol1, tCol, false, false, 0);
          addBuilding(cx - innerW * 0.34, cz + innerD * 0.14, innerW * 0.28, innerD * 0.66, baseH * 0.58, fCol2, tCol, false, false, 0);
          addBuilding(cx + innerW * 0.35, cz + innerD * 0.36, innerW * 0.26, innerD * 0.26, baseH * 0.48, fCol3, tCol, false, false, 0);
        } else if (template === 2) {
          const podH = 0.26;
          podiums.push({ x: cx, y: BASE_Y + podH / 2, z: cz, w: innerW + 0.1, h: podH, d: innerD + 0.1, color: pCol });
          addBuilding(cx - innerW * 0.14, cz - innerD * 0.12, innerW * 0.54, innerD * 0.54, baseH * 1.12, fCol1, tCol, true, true, podH);
          addBuilding(cx + innerW * 0.31, cz + innerD * 0.28, innerW * 0.34, innerD * 0.36, Math.max(0.85, baseH * 0.34), fCol2, tCol, false, false, podH);
        } else {
          const bw = innerW * 0.29;
          addBuilding(cx - innerW * 0.34, cz, bw, innerD * 0.86, baseH * 0.64, fCol1, tCol, false, false, 0);
          addBuilding(cx, cz - innerD * 0.06, bw, innerD * 0.78, baseH * 0.94, fCol2, tCol, true, false, 0);
          addBuilding(cx + innerW * 0.34, cz + innerD * 0.04, bw, innerD * 0.80, baseH * 0.52, fCol3, tCol, false, false, 0);
        }
      });
    });

    // Пунктирная разметка на центральных и кольцевых проспектах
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

    // Внешние пешеходные переходы («зебры») на главных перекрёстках вокруг доски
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
      sidewalks, parkLawns, parkPaths, parkHedges, podiums, shafts, uppers, roofs, mechs, spires, trees, lamps, markings, crosswalks,
    };
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);
  const initRef = useRef(false);

  const applyBoxes = (ref: React.RefObject<THREE.InstancedMesh>, items: BoxItem[], useColor = true) => {
    if (!ref.current || items.length === 0) return;
    items.forEach((b, i) => {
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(0, 0, 0);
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
      markingRef.current &&
      crosswalkRef.current &&
      treeTrunkRef.current &&
      treeCanopyRef.current &&
      treeCanopy2Ref.current &&
      lampPoleRef.current &&
      lampBulbRef.current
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

      layout.markings.forEach((m, i) => {
        dummy.position.set(m.x, -0.268, m.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(m.w, 0.01, m.d);
        dummy.updateMatrix();
        markingRef.current!.setMatrixAt(i, dummy.matrix);
      });
      markingRef.current.instanceMatrix.needsUpdate = true;

      layout.crosswalks.forEach((m, i) => {
        dummy.position.set(m.x, -0.267, m.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(m.w, 0.01, m.d);
        dummy.updateMatrix();
        crosswalkRef.current!.setMatrixAt(i, dummy.matrix);
      });
      crosswalkRef.current.instanceMatrix.needsUpdate = true;

      layout.trees.forEach((t, i) => {
        dummy.position.set(t.x, BASE_Y + 0.14 * t.scale, t.z);
        dummy.rotation.set(0, t.rot, 0);
        dummy.scale.set(t.scale, t.scale, t.scale);
        dummy.updateMatrix();
        treeTrunkRef.current!.setMatrixAt(i, dummy.matrix);

        dummy.position.set(t.x, BASE_Y + 0.35 * t.scale, t.z);
        dummy.scale.set(t.scale, t.scale * 1.1, t.scale);
        dummy.updateMatrix();
        treeCanopyRef.current!.setMatrixAt(i, dummy.matrix);
        color.set(t.color);
        treeCanopyRef.current!.setColorAt(i, color);

        // Вторая смещённая доля кроны для естественного силуэта
        dummy.position.set(
          t.x + Math.cos(t.rot) * 0.11 * t.scale,
          BASE_Y + 0.43 * t.scale,
          t.z + Math.sin(t.rot) * 0.11 * t.scale
        );
        dummy.scale.set(t.scale * 0.68, t.scale * 0.68, t.scale * 0.68);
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
        for (let c = 0; c < 5; c++) {
          const dir = c % 2 === 0 ? 1 : -1;
          const speed = 4.6 + ((rIdx + c) % 3) * 1.4;
          const raw = ((t * speed * dir + c * (span / 5)) % span + span) % span;
          const along = r.min + raw;
          const lane = dir * 0.48;
          if (r.axis === 'x') {
            dummy.position.set(r.fixed + lane, -0.22, along);
            dummy.rotation.set(0, 0, 0);
          } else {
            dummy.position.set(along, -0.22, r.fixed + lane);
            dummy.rotation.set(0, Math.PI / 2, 0);
          }
          dummy.scale.set(0.24, 0.08, 0.56);
          dummy.updateMatrix();
          trafficRef.current!.setMatrixAt(idx, dummy.matrix);
          color.set(dir > 0 ? '#D8DEE8' : '#7C3E3E');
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
        <meshStandardMaterial color="#37404E" roughness={0.9} metalness={0.03} />
      </mesh>

      {ROAD_CENTERS.map((r) => (
        <group key={`road_${r.pos}`}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[r.pos, -0.275, 0]} receiveShadow>
            <planeGeometry args={[r.width, 180]} />
            <meshStandardMaterial color="#2E3744" roughness={0.88} metalness={0.03} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.275, r.pos]} receiveShadow>
            <planeGeometry args={[180, r.width]} />
            <meshStandardMaterial color="#2E3744" roughness={0.88} metalness={0.03} />
          </mesh>
        </group>
      ))}

      <instancedMesh ref={markingRef} args={[undefined, undefined, Math.max(1, layout.markings.length)]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color="#CBD4DF" transparent opacity={0.62} />
      </instancedMesh>

      <instancedMesh ref={crosswalkRef} args={[undefined, undefined, Math.max(1, layout.crosswalks.length)]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color="#DFE6EE" transparent opacity={0.76} />
      </instancedMesh>

      {/* Плиточные тротуарные плиты кварталов (1024×1024 travertinePlazaTexture) */}
      <instancedMesh ref={sidewalkRef} args={[undefined, undefined, Math.max(1, layout.sidewalks.length)]} receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial map={sidewalkMap} color="#C6C3BA" roughness={0.88} metalness={0.02} />
      </instancedMesh>

      <instancedMesh ref={parkLawnRef} args={[undefined, undefined, Math.max(1, layout.parkLawns.length)]} receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#627A5B" roughness={0.92} metalness={0.0} envMapIntensity={0.28} />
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
        <meshStandardMaterial color="#FFFFFF" roughness={0.86} metalness={0.02} />
      </instancedMesh>

      {/* Основные объёмы зданий с 1024×1024 albedo + roughnessMap (блестящее стекло vs матовые пояса) */}
      <instancedMesh ref={shaftRef} args={[undefined, undefined, Math.max(1, layout.shafts.length)]} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color="#FFFFFF"
          map={facadeMap}
          roughnessMap={facadeRough}
          roughness={0.92}
          metalness={0.28}
          envMapIntensity={0.85}
          emissive="#EDE2CE"
          emissiveMap={windowEmissive}
          emissiveIntensity={0.14}
        />
      </instancedMesh>

      <instancedMesh ref={upperRef} args={[undefined, undefined, Math.max(1, layout.uppers.length)]} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color="#FFFFFF"
          map={facadeMap}
          roughnessMap={facadeRough}
          roughness={0.9}
          metalness={0.32}
          envMapIntensity={0.9}
          emissive="#DCE6F2"
          emissiveMap={windowEmissive}
          emissiveIntensity={0.14}
        />
      </instancedMesh>

      <instancedMesh ref={roofRef} args={[undefined, undefined, Math.max(1, layout.roofs.length)]} castShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.86} metalness={0.14} envMapIntensity={0.38} />
      </instancedMesh>

      <instancedMesh ref={mechRef} args={[undefined, undefined, Math.max(1, layout.mechs.length)]} castShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.84} metalness={0.22} />
      </instancedMesh>

      <instancedMesh ref={spireRef} args={[undefined, undefined, Math.max(1, layout.spires.length)]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#394656" roughness={0.34} metalness={0.75} />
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
        <meshStandardMaterial color="#354252" roughness={0.38} metalness={0.7} />
      </instancedMesh>
      <instancedMesh ref={lampBulbRef} args={[undefined, undefined, Math.max(1, layout.lamps.length)]}>
        <sphereGeometry args={[0.05, 6, 6]} />
        <meshBasicMaterial color="#F2DEC0" />
      </instancedMesh>

      <instancedMesh ref={trafficRef} args={[undefined, undefined, 40]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#FFFFFF" roughness={0.42} metalness={0.45} />
      </instancedMesh>
    </group>
  );
}
