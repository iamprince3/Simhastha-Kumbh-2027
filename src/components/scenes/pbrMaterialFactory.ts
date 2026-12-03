import * as THREE from "three";

export interface PbrMaterialBundle {
  sandstone: THREE.MeshStandardMaterial;
  sandstoneStep: THREE.MeshStandardMaterial;
  basalt: THREE.MeshStandardMaterial;
  basaltCarved: THREE.MeshStandardMaterial;
  terracotta: THREE.MeshStandardMaterial;
  antiqueBrass: THREE.MeshStandardMaterial;
  hammeredGold: THREE.MeshStandardMaterial;
  limePlaster: THREE.MeshStandardMaterial;
  carvedWood: THREE.MeshStandardMaterial;
  windowGlow: THREE.MeshStandardMaterial;
  bark: THREE.MeshStandardMaterial;
  banyanLeafCard: THREE.MeshStandardMaterial;
  foliageTimeUniform: { value: number };
  asphaltRoad: THREE.MeshStandardMaterial;
  kerbStone: THREE.MeshStandardMaterial;
  cottonWick: THREE.MeshStandardMaterial;
  saffronFlag: THREE.ShaderMaterial;
  flagTimeUniform: { value: number };
  terrainDetailAlbedo: THREE.CanvasTexture;
  terrainNormalMap: THREE.CanvasTexture;
  terrainRoughnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeSeededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function createCanvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  options: {
    colorSpace?: THREE.ColorSpace;
    repeatX?: number;
    repeatY?: number;
    maxAnisotropy: number;
    clampWrap?: boolean;
  }
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    draw(ctx, width, height);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = options.colorSpace ?? THREE.NoColorSpace;
  tex.wrapS = options.clampWrap
    ? THREE.ClampToEdgeWrapping
    : THREE.RepeatWrapping;
  tex.wrapT = options.clampWrap
    ? THREE.ClampToEdgeWrapping
    : THREE.RepeatWrapping;
  if (options.repeatX || options.repeatY) {
    tex.repeat.set(options.repeatX ?? 1, options.repeatY ?? 1);
  }
  tex.anisotropy = Math.min(8, Math.max(1, options.maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Converts a scalar heightfield canvas (0..255) into a true RGB tangent-space
 * Normal Map using wrapped Sobel gradients (zero seam artifacts on RepeatWrapping).
 */
function buildSobelNormalTexture(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  options: {
    repeatX?: number;
    repeatY?: number;
    maxAnisotropy: number;
    clampWrap?: boolean;
  }
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext("2d");
  const outCanvas = document.createElement("canvas");
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext("2d");

  if (srcCtx && outCtx) {
    const srcData = srcCtx.getImageData(0, 0, w, h).data;
    const outImg = outCtx.createImageData(w, h);
    const dst = outImg.data;

    const sampleH = (x: number, y: number): number => {
      const wx = ((x % w) + w) % w;
      const wy = ((y % h) + h) % h;
      return srcData[(wy * w + wx) * 4] / 255;
    };

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const tl = sampleH(x - 1, y - 1);
        const t = sampleH(x, y - 1);
        const tr = sampleH(x + 1, y - 1);
        const l = sampleH(x - 1, y);
        const r = sampleH(x + 1, y);
        const bl = sampleH(x - 1, y + 1);
        const b = sampleH(x, y + 1);
        const br = sampleH(x + 1, y + 1);

        const dX = tr + 2 * r + br - (tl + 2 * l + bl);
        const dY = bl + 2 * b + br - (tl + 2 * t + tr);

        let nx = -dX * strength;
        let ny = -dY * strength;
        let nz = 1.0;
        const invLen = 1.0 / Math.hypot(nx, ny, nz);
        nx *= invLen;
        ny *= invLen;
        nz *= invLen;

        const idx = (y * w + x) * 4;
        dst[idx] = Math.round((nx * 0.5 + 0.5) * 255);
        dst[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
        dst[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
        dst[idx + 3] = 255;
      }
    }
    outCtx.putImageData(outImg, 0, 0);
  }

  const tex = new THREE.CanvasTexture(outCanvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = options.clampWrap
    ? THREE.ClampToEdgeWrapping
    : THREE.RepeatWrapping;
  tex.wrapT = options.clampWrap
    ? THREE.ClampToEdgeWrapping
    : THREE.RepeatWrapping;
  if (options.repeatX || options.repeatY) {
    tex.repeat.set(options.repeatX ?? 1, options.repeatY ?? 1);
  }
  tex.anisotropy = Math.min(8, Math.max(1, options.maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

const FLAG_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 pos = position;
    float flutter = smoothstep(0.05, 1.0, uv.x);
    float wave1 = sin(uv.x * 7.5 - uTime * 5.2 + pos.y * 2.0) * 0.16;
    float wave2 = cos(uv.x * 13.0 - uTime * 7.8) * 0.06;
    pos.z += (wave1 + wave2) * flutter;
    pos.y += sin(uv.x * 5.0 - uTime * 4.4) * 0.05 * flutter;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const FLAG_FRAGMENT_SHADER = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vec3 deepSaffron = vec3(0.88, 0.34, 0.05);
    vec3 marigold = vec3(0.98, 0.62, 0.14);
    float foldShade = 0.88 + 0.12 * sin(vUv.x * 18.0);
    float borderTrim = smoothstep(0.08, 0.13, vUv.y) * (1.0 - smoothstep(0.87, 0.92, vUv.y));
    vec3 col = mix(deepSaffron, marigold, borderTrim * 0.68 + vUv.x * 0.22) * foldShade;
    gl_FragColor = vec4(col, 1.0);
  }
`;

export function createPbrMaterialBundle(
  maxAnisotropy: number
): PbrMaterialBundle {
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];

  // 1. Weathered Warm Buff Sandstone Ashlar Masonry (512x512 + Sobel Normal + Roughness)
  const sandHeightCanvas = document.createElement("canvas");
  sandHeightCanvas.width = 512;
  sandHeightCanvas.height = 512;
  const sHctx = sandHeightCanvas.getContext("2d");

  const sandAlbedo = createCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      const rand = makeSeededRand(101);
      ctx.fillStyle = "#CFAF82";
      ctx.fillRect(0, 0, w, h);

      if (sHctx) {
        sHctx.fillStyle = "#8C8C8C";
        sHctx.fillRect(0, 0, w, h);
      }

      const rows = 8;
      const rowH = h / rows;
      for (let r = 0; r < rows; r++) {
        const y = r * rowH;
        const offset = (r % 2) * 64;
        const cols = 4;
        const colW = w / cols;
        for (let c = -1; c <= cols; c++) {
          const x = c * colW + offset;
          const tone = 192 + Math.floor(rand() * 32);
          const warm = 156 + Math.floor(rand() * 28);
          const blue = 108 + Math.floor(rand() * 20);
          ctx.fillStyle = `rgb(${tone}, ${warm}, ${blue})`;
          ctx.fillRect(x + 3, y + 3, colW - 6, rowH - 6);

          // Inner subtle chisel bevel & cavity shading
          ctx.strokeStyle = "rgba(92, 70, 48, 0.35)";
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 4, y + 4, colW - 8, rowH - 8);

          if (sHctx) {
            const hVal = 155 + Math.floor(rand() * 45);
            sHctx.fillStyle = `rgb(${hVal},${hVal},${hVal})`;
            sHctx.fillRect(x + 4, y + 4, colW - 8, rowH - 8);
          }
        }
        // Recessed weathered mortar joints
        ctx.fillStyle = "rgba(74, 58, 42, 0.65)";
        ctx.fillRect(0, y - 1, w, 4);
        if (sHctx) {
          sHctx.fillStyle = "#202020";
          sHctx.fillRect(0, y - 1, w, 4);
          for (let c = 0; c < cols; c++) {
            sHctx.fillRect(c * colW + offset - 1, y, 4, rowH);
          }
        }
      }

      // Sedimentary mineral streaks & water patina specks
      for (let i = 0; i < 4200; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const size = 1 + rand() * 3;
        const alpha = 0.04 + rand() * 0.09;
        ctx.fillStyle =
          rand() > 0.52
            ? `rgba(82,64,44,${alpha})`
            : `rgba(255,244,224,${alpha})`;
        ctx.fillRect(x, y, size * 1.4, size * 0.8);

        if (sHctx) {
          const g = Math.floor(110 + rand() * 85);
          sHctx.fillStyle = `rgba(${g},${g},${g},0.28)`;
          sHctx.fillRect(x, y, size, size);
        }
      }
    },
    { colorSpace: THREE.SRGBColorSpace, repeatX: 4, repeatY: 2, maxAnisotropy }
  );

  const sandNormal = buildSobelNormalTexture(sandHeightCanvas, 2.4, {
    repeatX: 4,
    repeatY: 2,
    maxAnisotropy,
  });

  const sandRough = createCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      const rand = makeSeededRand(103);
      ctx.fillStyle = "#C8C8C8";
      ctx.fillRect(0, 0, w, h);
      for (let r = 0; r < 8; r++) {
        ctx.fillStyle = "#EAEAEA"; // Matte mortar seams
        ctx.fillRect(0, (r * h) / 8, w, 3);
      }
      for (let i = 0; i < 1800; i++) {
        const v = Math.floor(155 + rand() * 68);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(rand() * w, rand() * h, 3, 2);
      }
    },
    { repeatX: 4, repeatY: 2, maxAnisotropy }
  );

  // 2. Hemadpanthi Carved Deccan Basalt (512x512 + Sculpted Relief Normal & Gloss Variance)
  const basaltHeightCanvas = document.createElement("canvas");
  basaltHeightCanvas.width = 512;
  basaltHeightCanvas.height = 512;
  const bHctx = basaltHeightCanvas.getContext("2d");

  const basaltAlbedo = createCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      const rand = makeSeededRand(203);
      ctx.fillStyle = "#3E434B";
      ctx.fillRect(0, 0, w, h);
      if (bHctx) {
        bHctx.fillStyle = "#888888";
        bHctx.fillRect(0, 0, w, h);
      }

      const rows = 10;
      const rowH = h / rows;
      for (let r = 0; r < rows; r++) {
        const y = r * rowH;
        const offset = (r % 2) * 56;
        for (let c = -1; c <= 4; c++) {
          const v = 52 + Math.floor(rand() * 26);
          ctx.fillStyle = `rgb(${v}, ${v + 4}, ${v + 10})`;
          ctx.fillRect(c * 128 + offset + 2, y + 2, 123, rowH - 4);

          // Hemadpanthi carved lotus / cornice moulding band
          ctx.fillStyle = "rgba(22, 24, 29, 0.5)";
          ctx.fillRect(c * 128 + offset + 6, y + rowH * 0.56, 114, 3);
          ctx.fillStyle = "rgba(130, 138, 150, 0.16)";
          ctx.fillRect(c * 128 + offset + 6, y + rowH * 0.48, 114, 2);

          if (bHctx) {
            const hv = 135 + Math.floor(rand() * 48);
            bHctx.fillStyle = `rgb(${hv},${hv},${hv})`;
            bHctx.fillRect(c * 128 + offset + 3, y + 3, 120, rowH - 6);
            bHctx.fillStyle = "#484848";
            bHctx.fillRect(c * 128 + offset + 6, y + rowH * 0.56, 114, 4);
            bHctx.fillStyle = "#DEDEDE";
            bHctx.fillRect(c * 128 + offset + 6, y + rowH * 0.45, 114, 4);
          }
        }
        ctx.fillStyle = "#1E2127";
        ctx.fillRect(0, y, w, 3);
        if (bHctx) {
          bHctx.fillStyle = "#181818";
          bHctx.fillRect(0, y, w, 3);
        }
      }

      // Volcanic stone mineral pitting
      for (let i = 0; i < 3600; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const c = Math.floor(38 + rand() * 62);
        ctx.fillStyle = `rgba(${c},${c + 2},${c + 6},0.18)`;
        ctx.fillRect(x, y, 2, 2);
        if (bHctx) {
          const hv = Math.floor(90 + rand() * 90);
          bHctx.fillStyle = `rgba(${hv},${hv},${hv},0.3)`;
          bHctx.fillRect(x, y, 2, 2);
        }
      }
    },
    { colorSpace: THREE.SRGBColorSpace, repeatX: 3, repeatY: 3, maxAnisotropy }
  );

  const basaltNormal = buildSobelNormalTexture(basaltHeightCanvas, 2.8, {
    repeatX: 3,
    repeatY: 3,
    maxAnisotropy,
  });

  const basaltRough = createCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      const rand = makeSeededRand(205);
      ctx.fillStyle = "#ACACAC"; // Semi-honed dark basalt blocks
      ctx.fillRect(0, 0, w, h);
      for (let r = 0; r < 10; r++) {
        ctx.fillStyle = "#DFDFDF";
        ctx.fillRect(0, (r * h) / 10, w, 2);
      }
      for (let i = 0; i < 1800; i++) {
        const v = Math.floor(135 + rand() * 75);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(rand() * w, rand() * h, 2, 2);
      }
    },
    { repeatX: 3, repeatY: 3, maxAnisotropy }
  );

  // 3. Sahyadri Deccan Cliff Strata + Foothill Soil Detail (512x512 repeated over terrain!)
  const terrainHeightCanvas = document.createElement("canvas");
  terrainHeightCanvas.width = 512;
  terrainHeightCanvas.height = 512;
  const tHctx = terrainHeightCanvas.getContext("2d");

  const terrainDetailAlbedo = createCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      const rand = makeSeededRand(505);
      ctx.fillStyle = "#E6E4DF"; // Subtle neutral multiplier over vertex colors
      ctx.fillRect(0, 0, w, h);
      if (tHctx) {
        tHctx.fillStyle = "#828282";
        tHctx.fillRect(0, 0, w, h);
      }

      // Stratified horizontal Deccan trap basalt bands
      for (let b = 0; b < 32; b++) {
        const y = (b / 32) * h;
        const bh = 4 + rand() * 10;
        const shade = Math.floor(195 + rand() * 48);
        ctx.fillStyle = `rgba(${shade},${shade - 2},${shade - 6},0.28)`;
        ctx.fillRect(0, y, w, bh);
        if (tHctx) {
          const hv = Math.floor(90 + rand() * 95);
          tHctx.fillStyle = `rgba(${hv},${hv},${hv},0.55)`;
          tHctx.fillRect(0, y, w, bh);
        }
      }

      // Natural rock talus crevices & crisp micro-pebbles
      for (let i = 0; i < 6500; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const s = 1 + rand() * 3.5;
        const bright = rand() > 0.5;
        ctx.fillStyle = bright
          ? "rgba(255,250,242,0.12)"
          : "rgba(56,52,46,0.16)";
        ctx.fillRect(x, y, s * 1.8, s * 0.7);
        if (tHctx) {
          const hv = bright ? 190 : 58;
          tHctx.fillStyle = `rgba(${hv},${hv},${hv},0.35)`;
          tHctx.fillRect(x, y, s * 1.8, s * 0.8);
        }
      }
    },
    { colorSpace: THREE.SRGBColorSpace, repeatX: 34, repeatY: 28, maxAnisotropy }
  );

  const terrainNormalMap = buildSobelNormalTexture(terrainHeightCanvas, 2.2, {
    repeatX: 34,
    repeatY: 28,
    maxAnisotropy,
  });

  const terrainRoughnessMap = createCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      const rand = makeSeededRand(509);
      ctx.fillStyle = "#DBDBDB";
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 2200; i++) {
        const v = Math.floor(175 + rand() * 75);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(rand() * w, rand() * h, 4, 2);
      }
    },
    { repeatX: 34, repeatY: 28, maxAnisotropy }
  );

  // 4. Paved Trimbak Road Asphalt with Crisp White Markings & Highway Divider
  const asphaltAlbedo = createCanvasTexture(
    256,
    256,
    (ctx, w, h) => {
      const rand = makeSeededRand(305);
      ctx.fillStyle = "#3A3F47";
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 2800; i++) {
        const g = Math.floor(44 + rand() * 38);
        ctx.fillStyle = `rgb(${g},${g + 1},${g + 4})`;
        ctx.fillRect(rand() * w, rand() * h, 2, 2);
      }
      ctx.fillStyle = "rgba(24, 28, 34, 0.34)";
      ctx.fillRect(w * 0.24, 0, w * 0.14, h);
      ctx.fillRect(w * 0.62, 0, w * 0.14, h);

      ctx.fillStyle = "#F5F2EB";
      ctx.fillRect(w * 0.06, 0, w * 0.028, h);
      ctx.fillRect(w * 0.912, 0, w * 0.028, h);

      ctx.fillStyle = "#FBBF24";
      for (let y = 12; y < h; y += 64) {
        ctx.fillRect(w * 0.492, y, w * 0.016, 36);
      }
    },
    { colorSpace: THREE.SRGBColorSpace, repeatX: 1, repeatY: 18, maxAnisotropy }
  );

  // 5. High-Res Organic Alpha-Tested Banyan / Sahyadri Canopy Leaf Card
  const leafAlbedo = createCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      const rand = makeSeededRand(406);
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < 68; i++) {
        const angle = (i / 68) * Math.PI * 2 + rand() * 0.4;
        const dist = 20 + rand() * 145;
        const lx = w * 0.5 + Math.cos(angle) * dist;
        const ly = h * 0.5 + Math.sin(angle) * dist;
        const lw = 28 + rand() * 24;
        const lh = 44 + rand() * 30;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(angle + Math.PI * 0.5 + (rand() - 0.5) * 0.55);
        const green = 82 + Math.floor(rand() * 58);
        const red = 32 + Math.floor(rand() * 34);
        const blue = 22 + Math.floor(rand() * 18);
        ctx.fillStyle = `rgb(${red}, ${green}, ${blue})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, lw * 0.52, lh * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(195, 224, 128, 0.42)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -lh * 0.36);
        ctx.lineTo(0, lh * 0.36);
        ctx.stroke();
        ctx.restore();
      }
      for (let i = 0; i < 24; i++) {
        const lx = w * 0.5 + (rand() - 0.5) * 120;
        const ly = h * 0.5 + (rand() - 0.5) * 120;
        const green = 74 + Math.floor(rand() * 44);
        ctx.fillStyle = `rgb(38, ${green}, 28)`;
        ctx.beginPath();
        ctx.ellipse(lx, ly, 32, 40, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    { colorSpace: THREE.SRGBColorSpace, clampWrap: true, maxAnisotropy }
  );

  textures.push(
    sandAlbedo,
    sandNormal,
    sandRough,
    basaltAlbedo,
    basaltNormal,
    basaltRough,
    terrainDetailAlbedo,
    terrainNormalMap,
    terrainRoughnessMap,
    asphaltAlbedo,
    leafAlbedo
  );

  const sandstone = new THREE.MeshStandardMaterial({
    map: sandAlbedo,
    normalMap: sandNormal,
    normalScale: new THREE.Vector2(1.05, 1.05),
    roughnessMap: sandRough,
    roughness: 0.86,
    metalness: 0.04,
  });

  const sandstoneStep = new THREE.MeshStandardMaterial({
    map: sandAlbedo,
    normalMap: sandNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: sandRough,
    color: "#E8D3B0",
    roughness: 0.78,
    metalness: 0.05,
  });

  const basalt = new THREE.MeshStandardMaterial({
    map: basaltAlbedo,
    normalMap: basaltNormal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: basaltRough,
    roughness: 0.74,
    metalness: 0.12,
  });

  const basaltCarved = new THREE.MeshStandardMaterial({
    map: basaltAlbedo,
    normalMap: basaltNormal,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughnessMap: basaltRough,
    color: "#666C77",
    roughness: 0.64,
    metalness: 0.16,
  });

  const terracotta = new THREE.MeshStandardMaterial({
    color: "#C46D46",
    normalMap: sandNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: sandRough,
    roughness: 0.8,
    metalness: 0.05,
  });

  const antiqueBrass = new THREE.MeshStandardMaterial({
    color: "#CCA042",
    normalMap: sandNormal,
    normalScale: new THREE.Vector2(0.25, 0.25),
    roughness: 0.28,
    metalness: 0.86,
  });

  const hammeredGold = new THREE.MeshStandardMaterial({
    color: "#F8C350",
    emissive: "#D97706",
    emissiveIntensity: 0.18,
    normalMap: basaltNormal,
    normalScale: new THREE.Vector2(0.18, 0.18),
    roughness: 0.24,
    metalness: 0.9,
  });

  const limePlaster = new THREE.MeshStandardMaterial({
    color: "#F3E4CB",
    normalMap: terrainNormalMap,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughness: 0.86,
    metalness: 0.02,
  });

  const carvedWood = new THREE.MeshStandardMaterial({
    color: "#4B301E",
    normalMap: basaltNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.78,
    metalness: 0.04,
  });

  const windowGlow = new THREE.MeshStandardMaterial({
    color: "#1B2432",
    emissive: "#FFAA4C",
    emissiveIntensity: 0.05,
    roughness: 0.35,
    metalness: 0.15,
  });

  const bark = new THREE.MeshStandardMaterial({
    color: "#573F2D",
    normalMap: terrainNormalMap,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughness: 0.94,
    metalness: 0.02,
  });

  const foliageTimeUniform = { value: 0 };
  const banyanLeafCard = new THREE.MeshStandardMaterial({
    map: leafAlbedo,
    alphaTest: 0.45,
    side: THREE.DoubleSide,
    roughness: 0.7,
    metalness: 0.02,
  });
  banyanLeafCard.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = foliageTimeUniform;
    shader.vertexShader =
      "uniform float uWindTime;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float canopyHeight = clamp(position.y + 0.5, 0.0, 1.4);
        float breeze = sin(uWindTime * 1.45 + position.x * 2.1 + position.z * 1.7) * 0.07 * canopyHeight;
        float flutter = cos(uWindTime * 2.8 + position.y * 3.4) * 0.025 * canopyHeight;
        transformed.x += breeze + flutter;
        transformed.z += breeze * 0.65;`
      );
  };

  const asphaltRoad = new THREE.MeshStandardMaterial({
    map: asphaltAlbedo,
    normalMap: terrainNormalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.86,
    metalness: 0.04,
  });

  const kerbStone = new THREE.MeshStandardMaterial({
    map: basaltAlbedo,
    normalMap: basaltNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    color: "#9AA2AE",
    roughness: 0.84,
    metalness: 0.06,
  });

  const cottonWick = new THREE.MeshStandardMaterial({
    color: "#F7F3EA",
    roughness: 0.92,
    metalness: 0.0,
  });

  const flagTimeUniform = { value: 0 };
  const saffronFlag = new THREE.ShaderMaterial({
    uniforms: { uTime: flagTimeUniform },
    vertexShader: FLAG_VERTEX_SHADER,
    fragmentShader: FLAG_FRAGMENT_SHADER,
    side: THREE.DoubleSide,
  });

  materials.push(
    sandstone,
    sandstoneStep,
    basalt,
    basaltCarved,
    terracotta,
    antiqueBrass,
    hammeredGold,
    limePlaster,
    carvedWood,
    windowGlow,
    bark,
    banyanLeafCard,
    asphaltRoad,
    kerbStone,
    cottonWick,
    saffronFlag
  );

  return {
    sandstone,
    sandstoneStep,
    basalt,
    basaltCarved,
    terracotta,
    antiqueBrass,
    hammeredGold,
    limePlaster,
    carvedWood,
    windowGlow,
    bark,
    banyanLeafCard,
    foliageTimeUniform,
    asphaltRoad,
    kerbStone,
    cottonWick,
    saffronFlag,
    flagTimeUniform,
    terrainDetailAlbedo,
    terrainNormalMap,
    terrainRoughnessMap,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
