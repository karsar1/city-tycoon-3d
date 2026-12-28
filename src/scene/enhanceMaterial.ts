import * as THREE from 'three';
import { getSkyscraperWindowEmissiveMap } from './windowTextures';

/**
 * Повышает резкость и реализм PBR-материалов каждого GLB-здания:
 * - выставляет anisotropy = 16 на всех текстурах;
 * - стёкла/фасады получают чёткую сетку окон 1024×1024 и сдержанные дневные отражения;
 * - светлый камень, известняк и бетон остаются чистой матовой кладкой БЕЗ паразитного свечения.
 */
export function enhanceObjectMaterials(root: THREE.Object3D): void {
  const windowMap = getSkyscraperWindowEmissiveMap();

  const sharpenTex = (tex: THREE.Texture | null | undefined) => {
    if (!tex) return;
    tex.anisotropy = 16;
    tex.needsUpdate = true;
  };

  root.traverse((child) => {
    if (!(child as THREE.Mesh).isMesh) return;
    const mesh = child as THREE.Mesh;
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const applyToMat = (mat: THREE.Material): THREE.Material => {
      if (!(mat instanceof THREE.MeshStandardMaterial)) return mat;
      sharpenTex(mat.map);
      sharpenTex(mat.roughnessMap);
      sharpenTex(mat.normalMap);
      sharpenTex(mat.emissiveMap);

      const name = (mat.name || '').toLowerCase();
      const c = mat.color;
      const isBlueGlass = c.b > c.r * 1.25 && c.b > 0.35 && c.g > 0.25;

      // Светящиеся элементы шпиля, маяка и акцентов
      if (name.includes('spireblueglow')) {
        const next = mat.clone();
        next.color = new THREE.Color('#34B8FF');
        next.emissive = new THREE.Color('#28AEFF');
        next.emissiveIntensity = 2.0;
        return next;
      }
      if (name.includes('spirewarmglow')) {
        const next = mat.clone();
        next.color = new THREE.Color('#FFBE55');
        next.emissive = new THREE.Color('#FFAA33');
        next.emissiveIntensity = 1.9;
        return next;
      }
      if (name.includes('glow') || name.includes('beacon') || mat.emissiveIntensity >= 1.2) {
        return mat;
      }

      if (
        name.includes('glass') ||
        name.includes('window') ||
        name.includes('facade') ||
        name.includes('cyan') ||
        name.includes('aqua') ||
        name.includes('screen') ||
        isBlueGlass
      ) {
        const next = mat.clone();
        next.metalness = 0.68;
        next.roughness = 0.14;
        next.envMapIntensity = 1.25;
        next.emissive = new THREE.Color('#FFE0B0');
        next.emissiveMap = windowMap;
        next.emissiveIntensity = 0.24;
        return next;
      }

      if (
        name.includes('steel') ||
        name.includes('metal') ||
        name.includes('chrome') ||
        name.includes('gold') ||
        name.includes('brass') ||
        name.includes('copper') ||
        name.includes('bronze')
      ) {
        const next = mat.clone();
        next.metalness = 0.74;
        next.roughness = 0.34;
        next.envMapIntensity = 1.05;
        return next;
      }

      if (
        name.includes('stone') ||
        name.includes('concrete') ||
        name.includes('brick') ||
        name.includes('plaza') ||
        name.includes('rock') ||
        name.includes('roof') ||
        name.includes('wood') ||
        name.includes('turf') ||
        name.includes('grass') ||
        name.includes('foliage')
      ) {
        const next = mat.clone();
        next.metalness = Math.min(next.metalness, 0.03);
        next.roughness = Math.max(next.roughness, 0.84);
        next.envMapIntensity = 0.42;
        return next;
      }

      // Светлые фасады/штукатурка — чистая матовая архитектура без ложного свечения окон
      if (c.r > 0.55 && c.g > 0.55 && c.b > 0.55) {
        const next = mat.clone();
        next.roughness = Math.max(next.roughness, 0.84);
        next.metalness = Math.min(next.metalness, 0.03);
        next.envMapIntensity = 0.42;
        next.emissive = new THREE.Color('#000000');
        next.emissiveMap = null;
        next.emissiveIntensity = 0;
        return next;
      }

      return mat;
    };

    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map(applyToMat);
    } else if (mesh.material) {
      mesh.material = applyToMat(mesh.material);
    }
  });
}
