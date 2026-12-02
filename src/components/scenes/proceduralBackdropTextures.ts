import * as THREE from "three";

export type BackdropLayerId =
  | "brahmagiri-far"
  | "trimbakeshwar-mid"
  | "nashik-ghats-near"
  | "panchavati-tapovan-flank";

export const ALL_BACKDROP_LAYER_IDS: BackdropLayerId[] = [
  "brahmagiri-far",
  "trimbakeshwar-mid",
  "nashik-ghats-near",
  "panchavati-tapovan-flank",
];

function createCanvasTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function drawAshlarStoneTexture(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  startYFrac: number
) {
  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  const yStart = Math.floor(h * startYFrac);
  ctx.strokeStyle = "rgba(18, 22, 32, 0.32)";
  ctx.lineWidth = 1.25;
  for (let y = yStart; y < h; y += 18) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();

    const offset = ((y / 18) % 2) * 26;
    for (let x = offset; x < w; x += 52) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 18);
      ctx.stroke();
    }
  }

  for (let x = 0; x < w; x += 7) {
    for (let y = yStart; y < h; y += 7) {
      const seed = ((x * 53 + y * 97) % 101) / 101;
      if (seed > 0.72) {
        ctx.fillStyle = "rgba(220, 228, 240, 0.08)";
        ctx.fillRect(x, y, 2, 2);
      } else if (seed < 0.24) {
        ctx.fillStyle = "rgba(15, 19, 28, 0.14)";
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }
  ctx.restore();
}

export function createProceduralLayerTexture(
  id: BackdropLayerId
): THREE.CanvasTexture {
  const w = 1536;
  const h = 576;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return createCanvasTexture(canvas);
  }

  ctx.clearRect(0, 0, w, h);

  if (id === "brahmagiri-far") {
    const cliffGrad = ctx.createLinearGradient(0, h * 0.34, 0, h);
    cliffGrad.addColorStop(0, "#9BB3C7");
    cliffGrad.addColorStop(0.55, "#7E93A8");
    cliffGrad.addColorStop(1, "#697B8D");
    ctx.fillStyle = cliffGrad;

    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h * 0.72);
    const ridgeCtrl: [number, number, number, number][] = [
      [80, h * 0.65, 165, h * 0.67],
      [255, h * 0.68, 345, h * 0.56],
      [420, h * 0.52, 505, h * 0.61],
      [595, h * 0.50, 680, h * 0.43],
      [755, h * 0.40, 840, h * 0.51],
      [940, h * 0.56, 1055, h * 0.48],
      [1175, h * 0.52, 1295, h * 0.60],
      [1425, h * 0.57, w, h * 0.67],
    ];
    ridgeCtrl.forEach(([cx, cy, ex, ey]) => ctx.quadraticCurveTo(cx, cy, ex, ey));
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Soft atmospheric sunlit ridge highlight
    const rimGrad = ctx.createLinearGradient(0, h * 0.38, 0, h * 0.68);
    rimGrad.addColorStop(0, "rgba(255, 240, 210, 0.28)");
    rimGrad.addColorStop(1, "rgba(255, 240, 210, 0)");
    ctx.save();
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = rimGrad;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  } else if (id === "trimbakeshwar-mid") {
    // Detailed Maharashtra Hemadpanthi black-basalt Jyotirlinga complex slightly right of center
    const stoneGrad = ctx.createLinearGradient(0, h * 0.16, 0, h);
    stoneGrad.addColorStop(0, "#5C616E");
    stoneGrad.addColorStop(0.5, "#3B404E");
    stoneGrad.addColorStop(1, "#222735");
    ctx.fillStyle = stoneGrad;

    const cx = w * 0.54;

    // Wide carved stone plinth & courtyard rampart
    ctx.fillRect(cx - 340, h * 0.77, 680, h * 0.23);

    // Side shrine perimeter domes
    [-250, 240].forEach((ox) => {
      ctx.fillRect(cx + ox - 55, h * 0.68, 110, h * 0.12);
      ctx.beginPath();
      ctx.moveTo(cx + ox - 58, h * 0.68);
      ctx.quadraticCurveTo(cx + ox, h * 0.54, cx + ox + 58, h * 0.68);
      ctx.closePath();
      ctx.fill();
    });

    // Stepped Hemadpanthi Sabha Mandapa roof
    for (let t = 0; t < 4; t++) {
      const mw = 240 - t * 34;
      const my = h * (0.7 - t * 0.038);
      ctx.fillRect(cx - 140 - mw * 0.5, my, mw, h * 0.042);
    }

    // Secondary eastern shrine roof
    for (let t = 0; t < 3; t++) {
      const mw = 170 - t * 30;
      const my = h * (0.72 - t * 0.036);
      ctx.fillRect(cx + 150 - mw * 0.5, my, mw, h * 0.04);
    }

    // Central grand curved Bhumija/Hemadpanthi Shikhara + tiered urushringas
    for (let tier = 0; tier < 7; tier++) {
      const tw = 166 - tier * 17;
      const th = h * 0.075;
      const ty = h * (0.73 - tier * 0.068);
      ctx.fillRect(cx - tw * 0.5, ty, tw, th + 3);
      // Urushringa mini-turrets flanking each horizontal bhumi layer
      ctx.fillRect(cx - tw * 0.58, ty + 8, 16, th - 6);
      ctx.fillRect(cx + tw * 0.58 - 16, ty + 8, 16, th - 6);
    }

    // Carved fluted Amalaka stone crown & Golden Kalasha finial
    ctx.beginPath();
    ctx.ellipse(cx, h * 0.24, 30, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#D4A34E";
    ctx.beginPath();
    ctx.ellipse(cx, h * 0.215, 11, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - 8, h * 0.212);
    ctx.lineTo(cx, h * 0.145);
    ctx.lineTo(cx + 8, h * 0.212);
    ctx.closePath();
    ctx.fill();

    drawAshlarStoneTexture(ctx, w, h, 0.18);
  } else if (id === "nashik-ghats-near") {
    // Straight-on elevation of Ramkund stepped sandstone & basalt ghats + arched colonnades
    const ghatGrad = ctx.createLinearGradient(0, h * 0.44, 0, h);
    ghatGrad.addColorStop(0, "#605A58");
    ghatGrad.addColorStop(0.55, "#42424C");
    ghatGrad.addColorStop(1, "#272A36");
    ctx.fillStyle = ghatGrad;

    // Continuous stepped stone bathing terraces across bottom edge
    for (let s = 0; s < 6; s++) {
      const sy = h * (0.74 + s * 0.044);
      ctx.fillRect(0, sy, w, h * 0.048);
    }

    // Heritage colonnade arcade wall spanning left to right
    ctx.fillRect(30, h * 0.61, w - 60, h * 0.14);

    // Sculpted riverbank temple pavilions & shikharas
    const pavX = [165, 390, 625, 910, 1140, 1365];
    pavX.forEach((px, idx) => {
      const pw = idx === 2 || idx === 3 ? 164 : 122;
      const topY = idx === 2 || idx === 3 ? h * 0.54 : h * 0.58;
      ctx.fillStyle = "#525058";
      ctx.fillRect(px - pw / 2, topY, pw, h * 0.75 - topY);

      // Stepped pinnacle tower
      ctx.beginPath();
      ctx.moveTo(px - pw * 0.36, topY);
      ctx.quadraticCurveTo(px, topY - h * 0.16, px + pw * 0.36, topY);
      ctx.closePath();
      ctx.fill();

      // Finial kalash
      ctx.fillStyle = "#CFA04E";
      ctx.beginPath();
      ctx.moveTo(px - 5, topY - h * 0.155);
      ctx.lineTo(px, topY - h * 0.21);
      ctx.lineTo(px + 5, topY - h * 0.155);
      ctx.closePath();
      ctx.fill();

      // Deep shaded colonnade arches
      ctx.fillStyle = "#1E222E";
      const archCount = idx === 2 || idx === 3 ? 3 : 2;
      for (let a = 0; a < archCount; a++) {
        const ax = px + (a - (archCount - 1) / 2) * 38;
        ctx.beginPath();
        ctx.roundRect(ax - 12, topY + 26, 24, 52, [12, 12, 0, 0]);
        ctx.fill();
      }
    });

    // Iconic twin Deepstambha lamp towers flanking central Ramkund bay
    [715, 825].forEach((dx) => {
      ctx.fillStyle = "#57555D";
      ctx.beginPath();
      ctx.moveTo(dx - 11, h * 0.76);
      ctx.lineTo(dx - 5, h * 0.42);
      ctx.lineTo(dx + 5, h * 0.42);
      ctx.lineTo(dx + 11, h * 0.76);
      ctx.closePath();
      ctx.fill();
      for (let ring = 0; ring < 5; ring++) {
        const ry = h * (0.46 + ring * 0.055);
        ctx.fillRect(dx - 9 - ring * 1.1, ry, (9 + ring * 1.1) * 2, 4);
      }
    });

    drawAshlarStoneTexture(ctx, w, h, 0.42);
  } else {
    const treeGrad = ctx.createLinearGradient(0, h * 0.18, 0, h);
    treeGrad.addColorStop(0, "#38473F");
    treeGrad.addColorStop(1, "#222A2E");
    ctx.fillStyle = treeGrad;
    ctx.fillRect(0, h * 0.68, 320, h * 0.32);
    ctx.fillRect(w - 320, h * 0.68, 320, h * 0.32);
  }

  return createCanvasTexture(canvas);
}
