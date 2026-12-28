import * as THREE from 'three';

/** Small deterministic PRNG so textures are identical on every device. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function makeCanvas(size: number, w = size, h = size) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext('2d')! };
}

function finish(c: HTMLCanvasElement, repeat: [number, number], srgb = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 16;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

const cache = new Map<string, THREE.CanvasTexture>();
function cached(key: string, build: () => THREE.CanvasTexture): THREE.CanvasTexture {
  let t = cache.get(key);
  if (!t) {
    t = build();
    cache.set(key, t);
  }
  return t;
}

/** Rich satin-lacquered figured walnut woodgrain for the board frame. */
export function woodTexture(repeat: [number, number] = [4, 1]): THREE.CanvasTexture {
  return cached(`wood_${repeat[0]}_${repeat[1]}`, () => {
    const { c, ctx } = makeCanvas(512);
    const r = rng(11);
    const baseGrad = ctx.createLinearGradient(0, 0, 0, 512);
    baseGrad.addColorStop(0, '#6F4528');
    baseGrad.addColorStop(0.5, '#7D5030');
    baseGrad.addColorStop(1, '#683F23');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 140; i++) {
      const y = r() * 512;
      const amp = 1.8 + r() * 5.5;
      const freq = 0.014 + r() * 0.014;
      const light = r() > 0.48;
      ctx.strokeStyle = light
        ? `rgba(224,166,108,${0.07 + r() * 0.11})`
        : `rgba(38,20,9,${0.10 + r() * 0.15})`;
      ctx.lineWidth = 0.7 + r() * 2.2;
      ctx.beginPath();
      for (let x = 0; x <= 512; x += 12) {
        const yy = y + Math.sin(x * freq + i) * amp + Math.cos(x * freq * 2.3) * 1.2;
        if (x === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = `rgba(32,16,8,${0.06 + r() * 0.08})`;
      ctx.fillRect(r() * 512, r() * 512, 4 + r() * 10, 0.9);
    }
    return finish(c, repeat);
  });
}

/** 1024×1024 refined muted sage urban park lawn with crisp micro-blade texture. */
export function grassTexture(repeat: [number, number] = [5, 5]): THREE.CanvasTexture {
  return cached(`grass_${repeat[0]}_${repeat[1]}`, () => {
    const size = 1024;
    const { c, ctx } = makeCanvas(size);
    const r = rng(23);
    ctx.fillStyle = '#6E8566';
    ctx.fillRect(0, 0, size, size);

    // Subtle mowing stripes
    for (let band = 0; band < 8; band++) {
      ctx.fillStyle = band % 2 === 0 ? 'rgba(138, 162, 126, 0.08)' : 'rgba(58, 76, 54, 0.07)';
      ctx.fillRect(band * (size / 8), 0, size / 8, size);
    }

    for (let i = 0; i < 64; i++) {
      const gx = r() * size;
      const gy = r() * size;
      const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, 80 + r() * 140);
      g.addColorStop(0, r() > 0.45 ? 'rgba(138,164,124,0.14)' : 'rgba(62,80,58,0.14)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
    }
    for (let i = 0; i < 12000; i++) {
      const x = r() * size;
      const y = r() * size;
      ctx.strokeStyle = r() > 0.5 ? 'rgba(148,172,136,0.38)' : 'rgba(62,82,58,0.36)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (r() - 0.5) * 4.5, y - 3.5 - r() * 5.0);
      ctx.stroke();
    }
    return finish(c, repeat);
  });
}

/** 1024×1024 fine-aggregate slate asphalt for the city boulevards. */
export function asphaltTexture(repeat: [number, number] = [6, 1]): THREE.CanvasTexture {
  return cached(`asphalt_${repeat[0]}_${repeat[1]}`, () => {
    const size = 1024;
    const { c, ctx } = makeCanvas(size);
    const r = rng(31);
    ctx.fillStyle = '#3A4250';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 18000; i++) {
      const v = 46 + Math.floor(r() * 58);
      ctx.fillStyle = `rgba(${v},${v + 5},${v + 12},${0.2 + r() * 0.24})`;
      ctx.fillRect(r() * size, r() * size, 1 + r() * 2.2, 1 + r() * 2.2);
    }
    // Very faint aggregate micro-streaks
    for (let i = 0; i < 80; i++) {
      ctx.fillStyle = `rgba(30, 36, 46, ${0.06 + r() * 0.05})`;
      ctx.fillRect(0, r() * size, size, 2 + r() * 3);
    }
    return finish(c, repeat);
  });
}

/** 1024×1024 architectural travertine & warm limestone ashlar pavers. */
export function paverTexture(repeat: [number, number] = [6, 6]): THREE.CanvasTexture {
  return cached(`paver_${repeat[0]}_${repeat[1]}`, () => {
    const size = 1024;
    const { c, ctx } = makeCanvas(size);
    const r = rng(41);
    ctx.fillStyle = '#AEA89E';
    ctx.fillRect(0, 0, size, size);
    const n = 8;
    const s = size / n;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const off = y % 2 ? s / 2 : 0;
        const v = 216 + Math.floor(r() * 22);
        const px = ((x * s + off) % size) + 2;
        const py = y * s + 2;
        const pw = s - 4;
        const ph = s - 4;
        ctx.fillStyle = `rgb(${v},${v - 5},${v - 13})`;
        ctx.fillRect(px, py, pw, ph);
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(px, py, pw, 2);
        ctx.fillStyle = 'rgba(90,85,78,0.12)';
        ctx.fillRect(px, py + ph - 2, pw, 2);
        if (off && x === n - 1) {
          ctx.fillStyle = `rgb(${v},${v - 5},${v - 13})`;
          ctx.fillRect(2, py, off - 4, ph);
        }
      }
    }
    // Subtle mineral grain
    for (let i = 0; i < 6500; i++) {
      const v = 175 + Math.floor(r() * 55);
      ctx.fillStyle = `rgba(${v},${v - 4},${v - 10},0.16)`;
      ctx.fillRect(r() * size, r() * size, 2, 2);
    }
    return finish(c, repeat);
  });
}

/** 1024×1024 crisp running-bond limestone/travertine plaza paving slabs. */
export function travertinePlazaTexture(repeat: [number, number] = [5, 4]): THREE.CanvasTexture {
  return cached(`travertine_${repeat[0]}_${repeat[1]}`, () => {
    const size = 1024;
    const { c, ctx } = makeCanvas(size);
    const r = rng(73);
    // Crisp dark-warm mortar grooves
    ctx.fillStyle = '#9E998F';
    ctx.fillRect(0, 0, size, size);

    const rows = 12;
    const cols = 6;
    const cellW = size / cols;
    const cellH = size / rows;

    for (let row = 0; row < rows; row++) {
      const off = (row % 2) * (cellW * 0.5);
      for (let col = -1; col <= cols; col++) {
        const px = col * cellW + off + 2;
        const py = row * cellH + 2;
        const pw = cellW - 4;
        const ph = cellH - 4;
        const tone = 214 + Math.floor((r() - 0.5) * 20);
        ctx.fillStyle = `rgb(${tone},${tone - 4},${tone - 11})`;
        ctx.fillRect(px, py, pw, ph);
        // Subtle top-edge highlight & bottom shadow bevel
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(px, py, pw, 2);
        ctx.fillStyle = 'rgba(84,78,70,0.14)';
        ctx.fillRect(px, py + ph - 2, pw, 2);
      }
    }

    // Fine natural travertine pores
    for (let i = 0; i < 8000; i++) {
      const v = 165 + Math.floor(r() * 68);
      ctx.fillStyle = `rgba(${v},${v - 5},${v - 11},0.14)`;
      ctx.fillRect(r() * size, r() * size, 1 + r() * 3.5, 1 + r() * 1.4);
    }
    return finish(c, repeat);
  });
}

/** 1024×1024 linear roughness map matching travertinePlazaTexture (matte mortar vs honed stone). */
export function travertineRoughnessMap(repeat: [number, number] = [5, 4]): THREE.CanvasTexture {
  return cached(`travertine_rough_${repeat[0]}_${repeat[1]}`, () => {
    const size = 1024;
    const { c, ctx } = makeCanvas(size);
    const r = rng(73);
    // Matte mortar grooves (#EAEAEA ≈ 0.92)
    ctx.fillStyle = '#EAEAEA';
    ctx.fillRect(0, 0, size, size);

    const rows = 12;
    const cols = 6;
    const cellW = size / cols;
    const cellH = size / rows;

    for (let row = 0; row < rows; row++) {
      const off = (row % 2) * (cellW * 0.5);
      for (let col = -1; col <= cols; col++) {
        const px = col * cellW + off + 2;
        const py = row * cellH + 2;
        const pw = cellW - 4;
        const ph = cellH - 4;
        const rv = 196 + Math.floor(r() * 20); // #C4C4C4 – #D8D8D8 satin-matte limestone
        ctx.fillStyle = `rgb(${rv},${rv},${rv})`;
        ctx.fillRect(px, py, pw, ph);
      }
    }
    return finish(c, repeat, false);
  });
}

/** Warm sunlit oak table surface beneath the physical game board. */
export function tableTexture(): THREE.CanvasTexture {
  return cached('table_oak', () => {
    const { c, ctx } = makeCanvas(512);
    const r = rng(5);
    ctx.fillStyle = '#DFD4C0';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 120; i++) {
      const y = r() * 512;
      const amp = 1.5 + r() * 3.5;
      ctx.strokeStyle =
        r() > 0.5
          ? `rgba(255, 250, 240, ${0.14 + r() * 0.12})`
          : `rgba(148, 122, 88, ${0.08 + r() * 0.10})`;
      ctx.lineWidth = 0.8 + r() * 2.2;
      ctx.beginPath();
      for (let x = 0; x <= 512; x += 16) {
        const yy = y + Math.sin(x * 0.015 + i) * amp;
        if (x === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    return finish(c, [14, 14]);
  });
}

/** Анимированная городская вода с каустикой, глубиной и сдержанными бликами. */
export function createWaterMaterial(base = '#1D6B9F', deep = '#0A284E'): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: false,
    uniforms: {
      uTime: { value: 0 },
      uBase: { value: new THREE.Color(base) },
      uDeep: { value: new THREE.Color(deep) },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uBase;
      uniform vec3 uDeep;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      float wave(vec2 p, float t) {
        float w1 = sin(p.x * 1.45 + t * 1.1) * cos(p.y * 1.1 - t * 0.85);
        float w2 = sin((p.x * 0.75 - p.y * 1.65) * 2.2 + t * 1.6);
        float w3 = cos((p.x * 2.0 + p.y * 1.25) * 2.8 - t * 1.3);
        return (w1 * 0.45 + w2 * 0.35 + w3 * 0.2);
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float w = wave(p, uTime);
        float w2 = wave(p * 1.65 + vec2(3.8, -2.9), uTime * 1.2);

        float edge = abs(vUv.y - 0.5) * 2.0;
        float shoreD = (1.0 - edge) * 1.17;
        vec3 col = mix(uDeep, uBase, smoothstep(0.0, 0.95, edge));
        col = mix(col, uDeep * 0.8, smoothstep(0.55, 0.0, edge) * 0.35);
        col += vec3(0.10, 0.22, 0.24) * smoothstep(0.35, 0.0, shoreD) * 0.5;

        float sunsetBand = smoothstep(0.75, 0.0, vUv.x) * (0.45 + 0.55 * max(0.0, w));
        col += vec3(0.88, 0.72, 0.54) * sunsetBand * 0.16;

        float caustic = pow(max(0.0, (w * 0.5 + w2 * 0.5) * 0.5 + 0.5), 3.8);
        col += vec3(0.24, 0.46, 0.62) * caustic * 0.18;

        float sparkle = smoothstep(0.84, 0.98, w * 0.55 + w2 * 0.45);
        col += vec3(0.92, 0.95, 0.98) * sparkle * 0.24;

        float foamN = sin(p.x * 7.0 + uTime * 0.9) * 0.5 + sin(p.x * 13.0 - uTime * 1.3) * 0.5;
        float foamW = 0.05 + 0.025 * foamN;
        float foam = smoothstep(foamW + 0.03, foamW * 0.4, shoreD);
        foam *= 0.7 + 0.3 * sin(p.x * 21.0 + uTime * 1.7);
        col = mix(col, vec3(0.92, 0.96, 0.97), clamp(foam, 0.0, 1.0) * 0.75);

        float fres = pow(smoothstep(0.0, 1.0, edge), 2.0) * 0.5 + 0.12;
        col += vec3(0.55, 0.70, 0.85) * fres * (0.10 + 0.10 * w);

        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}
