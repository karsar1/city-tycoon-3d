import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BOARD_HALF, CITY_ROAD_Y, CITY_SIDEWALK_Y, INNER_HALF, OUTER_GROUND_Y, PLAZA_RING_Y } from '../worldLayout';

/**
 * Living urban micro-details rendered via zero-overhead InstancedMesh batches:
 *  - Lush organic multi-puff dark-emerald/olive trees along ALL outer board promenades,
 *    inner ring sidewalks, central roundabout park, lagoon shore, and stadium park.
 *  - Warm golden-glowing antique streetlamps flanking avenues & plazas.
 *  - Calm, sparse, muted miniature vehicles cruising the inner perimeter boulevard
 *    (tasteful understated motion — never distracting or bright!).
 */
export function InnerUrbanLifeV2() {
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const canopyLowerRef = useRef<THREE.InstancedMesh>(null);
  const canopyUpperRef = useRef<THREE.InstancedMesh>(null);
  const lampPostRef = useRef<THREE.InstancedMesh>(null);
  const lampBulbRef = useRef<THREE.InstancedMesh>(null);
  const carBodyRef = useRef<THREE.InstancedMesh>(null);
  const carCabinRef = useRef<THREE.InstancedMesh>(null);

  // Curated deterministic tree coordinates matching the lush tree-lined boulevards in the reference!
  const trees = useMemo(() => {
    const pts: Array<{ x: number; y: number; z: number; s: number; tint: string }> = [];
    const palette = ['#2D5A2D', '#396B33', '#264F29', '#45783A', '#315F31'];
    let idx = 0;
    const add = (x: number, y: number, z: number, s = 1.0) => {
      pts.push({ x, y, z, s, tint: palette[idx++ % palette.length] });
    };

    // 1. Outer tree-lined boulevard framing the ENTIRE 40-tile board (prominent in reference!)
    const outerR = BOARD_HALF + 0.92;
    for (let p = -12.0; p <= 12.0; p += 1.48) {
      if (Math.abs(p) < 1.1) continue; // keep cardinal crossroad entrances open
      add(p, OUTER_GROUND_Y + 0.04, outerR, 1.05 + (idx % 3) * 0.12);
      add(p, OUTER_GROUND_Y + 0.04, -outerR, 1.0 + (idx % 3) * 0.1);
      add(outerR, OUTER_GROUND_Y + 0.04, p, 1.0 + (idx % 3) * 0.12);
      add(-outerR, OUTER_GROUND_Y + 0.04, p, 1.0 + (idx % 3) * 0.12);
    }

    // 2. Inner perimeter boulevard sidewalk trees (framing the city inside the board!)
    const innerR = INNER_HALF - 0.36;
    for (let p = -8.2; p <= 8.2; p += 1.55) {
      if (Math.abs(p) < 0.95) continue;
      add(p, CITY_SIDEWALK_Y, innerR, 0.72 + (idx % 3) * 0.07);
      add(p, CITY_SIDEWALK_Y, -innerR, 0.72 + (idx % 3) * 0.07);
      add(innerR, CITY_SIDEWALK_Y, p, 0.72 + (idx % 3) * 0.07);
      add(-innerR, CITY_SIDEWALK_Y, p, 0.72 + (idx % 3) * 0.07);
    }

    // 3. Central circular roundabout park trees (10 trees circling the fountain moat inside r=1.72)
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.18;
      if (Math.abs(Math.sin(a)) < 0.16 || Math.abs(Math.cos(a)) < 0.16) continue;
      add(Math.cos(a) * 1.7, PLAZA_RING_Y, Math.sin(a) * 1.7, 0.74);
    }

    // 4. B1 (NW Stadium Park) & B2 (NW Residential Terrace) groves — strictly inside curbed lawns!
    [
      [-7.45, -7.4], [-6.2, -7.4], [-4.95, -7.4], [-3.75, -7.4],
      [-7.45, -3.55], [-5.6, -3.4], [-3.75, -3.55],
      [-1.52, -7.45], [-1.52, -5.52], [-1.92, -3.25],
    ].forEach(([x, z]) => add(x, CITY_SIDEWALK_Y + 0.044, z, 0.82));

    // 5. B6 (SW Residential) & B7 (SW Botanical Lagoon Park) groves — strictly inside curbed lawns!
    [
      [-7.45, 1.15], [-5.55, 1.15], [-3.35, 2.85], [-2.55, 2.85],
      [-7.45, 4.8], [-7.45, 6.1], [-7.45, 7.35],
      [-6.1, 7.48], [-4.8, 7.48], [-3.5, 7.42],
      [-2.92, 6.8], [-2.92, 5.5], [-2.98, 4.8],
      [-5.95, 4.75], [-4.45, 4.75],
    ].forEach(([x, z]) => add(x, CITY_SIDEWALK_Y + 0.044, z, 0.84));

    // 6. B3/B4/B5 (NE Skyscraper & Financial) + B8/B9 (SE Gateway & Hospital Gardens)
    [
      [1.15, -7.4], [3.3, -7.4], [1.25, -4.7], [3.35, -2.5], [3.35, -1.25],
      [5.1, -7.4], [7.45, -7.4], [5.1, -4.85], [7.45, -4.85],
      [5.1, -3.05], [7.45, -1.1],
      [2.65, 2.85], [3.65, 2.85], [3.65, 1.18], [5.95, 1.18], [7.45, 1.18],
      [2.85, 4.75], [2.85, 7.42], [4.38, 7.48], [5.95, 7.48], [5.95, 4.75],
    ].forEach(([x, z]) => add(x, CITY_SIDEWALK_Y + 0.044, z, 0.82));

    return pts;
  }, []);

  // Warm golden streetlamps lining the inner ring boulevard & roundabout
  const lamps = useMemo(() => {
    const list: Array<[number, number, number]> = [];
    const r = 7.92;
    for (let p = -6.8; p <= 6.8; p += 2.7) {
      if (Math.abs(p) < 0.85) continue;
      if (Math.abs(p + 2.85) < 0.55 || Math.abs(p - 4.25) < 0.55) continue;
      if (Math.abs(Math.abs(p) - 1.975) < 0.55) continue;
      list.push([p, CITY_SIDEWALK_Y, r]);
      list.push([p, CITY_SIDEWALK_Y, -r]);
      list.push([r, CITY_SIDEWALK_Y, p]);
      list.push([-r, CITY_SIDEWALK_Y, p]);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      list.push([Math.cos(a) * 2.0, PLAZA_RING_Y, Math.sin(a) * 2.0]);
    }
    return list;
  }, []);

  // 8 calm miniature vehicles smoothly circling the inner perimeter boulevard
  const vehicles = useMemo(
    () =>
      Array.from({ length: 8 }, (_, i) => ({
        phase: i / 8,
        speed: 0.011 + (i % 3) * 0.002,
        laneOffset: i % 2 === 0 ? 8.42 : 8.86,
        dir: i % 2 === 0 ? 1 : -1,
        color: ['#55606E', '#6D7682', '#8A8175', '#444E5C'][i % 4],
      })),
    []
  );

  // Populate static instanced trees and lamps once
  useEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    if (trunkRef.current && canopyLowerRef.current && canopyUpperRef.current) {
      trees.forEach((t, i) => {
        // Trunk
        dummy.position.set(t.x, t.y + 0.14 * t.s, t.z);
        dummy.scale.set(t.s, t.s, t.s);
        dummy.rotation.set(0, i * 1.3, 0);
        dummy.updateMatrix();
        trunkRef.current!.setMatrixAt(i, dummy.matrix);

        // Lower organic broad canopy puff (wider asymmetric crown)
        dummy.position.set(t.x - 0.04 * t.s, t.y + 0.34 * t.s, t.z + 0.03 * t.s);
        dummy.scale.set(1.22 * t.s, 0.88 * t.s, 1.15 * t.s);
        dummy.updateMatrix();
        canopyLowerRef.current!.setMatrixAt(i, dummy.matrix);
        color.set(t.tint);
        canopyLowerRef.current!.setColorAt(i, color);

        // Upper sunlit canopy crown offset for lush organic foliage silhouette
        dummy.position.set(t.x + 0.08 * t.s, t.y + 0.5 * t.s, t.z - 0.05 * t.s);
        dummy.scale.set(0.88 * t.s, 0.78 * t.s, 0.84 * t.s);
        dummy.updateMatrix();
        canopyUpperRef.current!.setMatrixAt(i, dummy.matrix);
        color.set(t.tint).offsetHSL(0.025, 0.06, 0.08);
        canopyUpperRef.current!.setColorAt(i, color);
      });
      trunkRef.current.instanceMatrix.needsUpdate = true;
      canopyLowerRef.current.instanceMatrix.needsUpdate = true;
      canopyUpperRef.current.instanceMatrix.needsUpdate = true;
      if (canopyLowerRef.current.instanceColor) canopyLowerRef.current.instanceColor.needsUpdate = true;
      if (canopyUpperRef.current.instanceColor) canopyUpperRef.current.instanceColor.needsUpdate = true;
    }

    if (lampPostRef.current && lampBulbRef.current) {
      lamps.forEach(([x, y, z], i) => {
        dummy.position.set(x, y + 0.24, z);
        dummy.scale.set(1, 1, 1);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        lampPostRef.current!.setMatrixAt(i, dummy.matrix);

        dummy.position.set(x, y + 0.49, z);
        dummy.updateMatrix();
        lampBulbRef.current!.setMatrixAt(i, dummy.matrix);
      });
      lampPostRef.current.instanceMatrix.needsUpdate = true;
      lampBulbRef.current.instanceMatrix.needsUpdate = true;
    }

    if (carBodyRef.current) {
      vehicles.forEach((v, i) => {
        color.set(v.color);
        carBodyRef.current!.setColorAt(i, color);
      });
      if (carBodyRef.current.instanceColor) carBodyRef.current.instanceColor.needsUpdate = true;
    }
  }, [trees, lamps, vehicles]);

  const carDummy = useMemo(() => new THREE.Object3D(), []);

  useFrame(({ clock }) => {
    if (!carBodyRef.current || !carCabinRef.current) return;
    const t = clock.getElapsedTime();

    vehicles.forEach((v, i) => {
      const u = (((v.phase + t * v.speed * v.dir) % 1) + 1) % 1;
      const seg = u * 4;
      const side = Math.floor(seg);
      const f = seg - side;
      const L = v.laneOffset;
      let x = 0;
      let z = 0;
      let rotY = 0;

      if (side === 0) {
        x = -L + f * 2 * L;
        z = L;
        rotY = v.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      } else if (side === 1) {
        x = L;
        z = L - f * 2 * L;
        rotY = v.dir > 0 ? Math.PI : 0;
      } else if (side === 2) {
        x = L - f * 2 * L;
        z = -L;
        rotY = v.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
      } else {
        x = -L;
        z = -L + f * 2 * L;
        rotY = v.dir > 0 ? 0 : Math.PI;
      }

      carDummy.position.set(x, CITY_ROAD_Y + 0.06, z);
      carDummy.rotation.set(0, rotY, 0);
      carDummy.scale.set(1, 1, 1);
      carDummy.updateMatrix();
      carBodyRef.current!.setMatrixAt(i, carDummy.matrix);

      carDummy.position.set(x, CITY_ROAD_Y + 0.125, z);
      carDummy.updateMatrix();
      carCabinRef.current!.setMatrixAt(i, carDummy.matrix);
    });
    carBodyRef.current.instanceMatrix.needsUpdate = true;
    carCabinRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group name="InnerUrbanLifeV2">
      {/* Instanced tree trunks */}
      <instancedMesh ref={trunkRef} args={[undefined, undefined, trees.length]} castShadow>
        <cylinderGeometry args={[0.04, 0.06, 0.28, 6]} />
        <meshStandardMaterial color="#59412C" roughness={0.9} />
      </instancedMesh>
      {/* Instanced lush lower botanical canopies */}
      <instancedMesh ref={canopyLowerRef} args={[undefined, undefined, trees.length]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.24, 1]} />
        <meshStandardMaterial roughness={0.86} metalness={0.0} />
      </instancedMesh>
      {/* Instanced upper sunlit canopy crowns */}
      <instancedMesh ref={canopyUpperRef} args={[undefined, undefined, trees.length]} castShadow>
        <dodecahedronGeometry args={[0.2, 1]} />
        <meshStandardMaterial roughness={0.82} metalness={0.0} />
      </instancedMesh>

      {/* Instanced antique dark-bronze streetlamp posts */}
      <instancedMesh ref={lampPostRef} args={[undefined, undefined, lamps.length]}>
        <cylinderGeometry args={[0.018, 0.026, 0.48, 6]} />
        <meshStandardMaterial color="#2D343E" roughness={0.45} metalness={0.55} />
      </instancedMesh>
      {/* Warm golden streetlamp lanterns */}
      <instancedMesh ref={lampBulbRef} args={[undefined, undefined, lamps.length]}>
        <sphereGeometry args={[0.042, 8, 8]} />
        <meshStandardMaterial
          color="#FFF7DC"
          emissive="#FFCB6B"
          emissiveIntensity={1.25}
          roughness={0.2}
        />
      </instancedMesh>

      {/* Calm, understated miniature boulevard traffic */}
      <instancedMesh ref={carBodyRef} args={[undefined, undefined, vehicles.length]} castShadow>
        <boxGeometry args={[0.17, 0.085, 0.34]} />
        <meshStandardMaterial roughness={0.42} metalness={0.28} />
      </instancedMesh>
      <instancedMesh ref={carCabinRef} args={[undefined, undefined, vehicles.length]}>
        <boxGeometry args={[0.14, 0.065, 0.18]} />
        <meshStandardMaterial color="#2C3847" roughness={0.2} metalness={0.4} />
      </instancedMesh>
    </group>
  );
}
