import * as THREE from 'three';

export interface ProceduralTexturePack {
  asphalt: THREE.CanvasTexture;
  asphaltNormal: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  sand: THREE.CanvasTexture;
  skyscraperFacade: THREE.CanvasTexture;
  skyscraperEmissive: THREE.CanvasTexture;
  skyscraperEmissiveAlt: THREE.CanvasTexture;
  brickFacade: THREE.CanvasTexture;
  brickEmissive: THREE.CanvasTexture;
  brickEmissiveAlt: THREE.CanvasTexture;
  facadeNormal: THREE.CanvasTexture;
  industrialFacade: THREE.CanvasTexture;
  woodFloor: THREE.CanvasTexture;
  tileFloor: THREE.CanvasTexture;
  poolTile: THREE.CanvasTexture;
  fabricNormal: THREE.CanvasTexture;
  waterNormal: THREE.CanvasTexture;
  dashboardTex: THREE.CanvasTexture;
  lightPoolTex: THREE.CanvasTexture;
  billboardTech: THREE.CanvasTexture;
  billboardAuto: THREE.CanvasTexture;
  billboardResort: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  skinNormal: THREE.CanvasTexture;
  jasonTankTex: THREE.CanvasTexture;
  denimCargoTex: THREE.CanvasTexture;
  cargoShortTex: THREE.CanvasTexture;
  carbonFiberTex: THREE.CanvasTexture;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function heightToNormalCanvas(heightFn: (x: number, y: number, w: number, h: number) => number, w: number, h: number, strength = 2.0): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(w, h);
  const img = ctx.createImageData(w, h);
  const d = img.data;
  const heights = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      heights[y * w + x] = heightFn(x, y, w, h);
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const xm = (x - 1 + w) % w;
      const xp = (x + 1) % w;
      const ym = (y - 1 + h) % h;
      const yp = (y + 1) % h;
      const dx = (heights[y * w + xp] - heights[y * w + xm]) * strength;
      const dy = (heights[yp * w + x] - heights[ym * w + x]) * strength;
      const len = Math.sqrt(dx * dx + dy * dy + 1);
      const nx = (-dx / len) * 0.5 + 0.5;
      const ny = (-dy / len) * 0.5 + 0.5;
      const nz = (1 / len) * 0.5 + 0.5;
      const idx = (y * w + x) * 4;
      d[idx] = Math.round(nx * 255);
      d[idx + 1] = Math.round(ny * 255);
      d[idx + 2] = Math.round(nz * 255);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function makeBillboardCanvas(title: string, subtitle: string, bg1: string, bg2: string, accent: string): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(512, 256);
  const g = ctx.createLinearGradient(0, 0, 512, 256);
  g.addColorStop(0, bg1);
  g.addColorStop(1, bg2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle diagonal gloss streaks
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(220, 0);
  ctx.lineTo(90, 256);
  ctx.lineTo(0, 256);
  ctx.closePath();
  ctx.fill();

  // Neon frame border
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 492, 236);

  ctx.fillStyle = accent;
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MERIDIAN METROPOLITAN', 256, 62);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 46px sans-serif';
  ctx.fillText(title, 256, 134);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '22px sans-serif';
  ctx.fillText(subtitle, 256, 188);
  return c;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTexturePack {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));

  // 1. Weathered Realistic Asphalt + Tar Seams + Normal Map
  const [asphC, asphCtx] = makeCanvas(512, 512);
  const asphGrad = asphCtx.createLinearGradient(0, 0, 512, 0);
  asphGrad.addColorStop(0, '#1e222a');
  asphGrad.addColorStop(0.5, '#292e38');
  asphGrad.addColorStop(1, '#1e222a');
  asphCtx.fillStyle = asphGrad;
  asphCtx.fillRect(0, 0, 512, 512);
  // Subtle tire wear tracks & oil sheen
  asphCtx.fillStyle = 'rgba(10, 13, 18, 0.28)';
  asphCtx.fillRect(102, 0, 48, 512);
  asphCtx.fillRect(362, 0, 48, 512);
  // Weathered aggregate & mineral grit
  for (let i = 0; i < 12000; i++) {
    const v = 26 + Math.floor(Math.random() * 28);
    asphCtx.fillStyle = `rgba(${v},${v + 2},${v + 5},0.38)`;
    asphCtx.fillRect(Math.random() * 512, Math.random() * 512, 1.4, 1.4);
  }
  // Subtle repaired tar cracks
  asphCtx.strokeStyle = 'rgba(12, 14, 18, 0.55)';
  asphCtx.lineWidth = 1.6;
  for (let c = 0; c < 6; c++) {
    let cx = 60 + ((c * 97) % 380);
    let cy = (c * 83) % 512;
    asphCtx.beginPath();
    asphCtx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (Math.sin(c * 7 + s * 3) * 18);
      cy += 16 + (s % 2) * 8;
      asphCtx.lineTo(cx, cy);
    }
    asphCtx.stroke();
  }
  // Edge curb gutters & crisp white edge stripes + double amber median
  asphCtx.fillStyle = 'rgba(15, 23, 42, 0.45)';
  asphCtx.fillRect(0, 0, 12, 512);
  asphCtx.fillRect(500, 0, 12, 512);
  asphCtx.fillStyle = '#e2e8f0';
  asphCtx.fillRect(14, 0, 7, 512);
  asphCtx.fillRect(491, 0, 7, 512);
  asphCtx.fillStyle = '#f59e0b';
  for (let y = 0; y < 512; y += 64) {
    asphCtx.fillRect(249, y + 6, 5, 40);
    asphCtx.fillRect(258, y + 6, 5, 40);
  }
  const asphalt = finalizeTexture(asphC, 1, 1, aniso, true);

  const asphNormC = heightToNormalCanvas(
    (x, y) => Math.sin(x * 0.45) * Math.cos(y * 0.45) * 0.28 + (Math.sin(x * 1.9 + y * 1.5) * 0.18),
    128,
    128,
    1.8
  );
  const asphaltNormal = finalizeTexture(asphNormC, 4, 4, aniso, false);

  // 2. Smooth Sidewalk Concrete Slabs with Curb Lip & Expansion Joints
  const [swC, swCtx] = makeCanvas(512, 512);
  swCtx.fillStyle = '#737c88';
  swCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 128) {
    for (let x = 0; x < 512; x += 128) {
      const shade = 112 + ((x / 128 + y / 128) % 2) * 9;
      const g = swCtx.createLinearGradient(x, y, x + 128, y + 128);
      g.addColorStop(0, `rgb(${shade},${shade + 4},${shade + 9})`);
      g.addColorStop(1, `rgb(${shade - 7},${shade - 3},${shade + 2})`);
      swCtx.fillStyle = g;
      swCtx.fillRect(x + 2, y + 2, 124, 124);
    }
  }
  const sidewalk = finalizeTexture(swC, 4, 4, aniso, true);

  // 3. Natural Meadow & Turf Grass with Organic Soil Flecks
  const [grC, grCtx] = makeCanvas(512, 512);
  const grG = grCtx.createRadialGradient(256, 256, 20, 256, 256, 360);
  grG.addColorStop(0, '#3a612d');
  grG.addColorStop(1, '#2a4a23');
  grCtx.fillStyle = grG;
  grCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 7000; i++) {
    const g = 60 + Math.floor(Math.random() * 52);
    grCtx.fillStyle =
      i % 9 === 0
        ? 'rgba(72, 58, 38, 0.22)'
        : `rgba(${Math.floor(g * 0.56)},${g},${Math.floor(g * 0.44)},0.32)`;
    grCtx.beginPath();
    grCtx.arc(Math.random() * 512, Math.random() * 512, 1.2 + Math.random() * 2.2, 0, Math.PI * 2);
    grCtx.fill();
  }
  const grass = finalizeTexture(grC, 24, 24, aniso, true);

  // 4. Smooth Beach Sand
  const [sdC, sdCtx] = makeCanvas(512, 512);
  const sdG = sdCtx.createLinearGradient(0, 0, 512, 512);
  sdG.addColorStop(0, '#dec998');
  sdG.addColorStop(1, '#d2ba87');
  sdCtx.fillStyle = sdG;
  sdCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 8) {
    sdCtx.fillStyle = y % 16 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(130,100,60,0.05)';
    sdCtx.fillRect(0, y, 512, 4);
  }
  const sand = finalizeTexture(sdC, 8, 8, aniso, true);

  // 5. Realistic Skyscraper Curtain Wall + Two Independent Night Window Maps
  const buildSkyscraperMaps = (seedOffset: number) => {
    const [skC, skCtx] = makeCanvas(512, 512);
    const [skEC, skECtx] = makeCanvas(512, 512);
    skCtx.fillStyle = '#182234';
    skCtx.fillRect(0, 0, 512, 512);
    skECtx.fillStyle = '#000000';
    skECtx.fillRect(0, 0, 512, 512);

    const warmPalette = ['#fde68a', '#fed7aa', '#fef3c7', '#f8fafc', '#bae6fd', '#fcd34d'];
    for (let row = 0; row < 16; row++) {
      // Floor spandrel band
      skCtx.fillStyle = '#0f172a';
      skCtx.fillRect(0, row * 32, 512, 5);
      for (let col = 0; col < 12; col++) {
        const wx = col * 42 + 5;
        const wy = row * 32 + 6;
        const hash = Math.abs(Math.sin((row * 17 + col * 31 + seedOffset) * 12.9898) * 43758.5453) % 1;
        const lit = hash > 0.36; // Some rooms dark, some lit

        const glassGrad = skCtx.createLinearGradient(wx, wy, wx + 32, wy + 22);
        glassGrad.addColorStop(0, lit ? '#475569' : '#1e293b');
        glassGrad.addColorStop(0.5, lit ? '#334155' : '#0f172a');
        glassGrad.addColorStop(1, '#1e293b');
        skCtx.fillStyle = glassGrad;
        skCtx.fillRect(wx, wy, 32, 22);

        // Window reflection sheen
        skCtx.fillStyle = 'rgba(186, 230, 253, 0.16)';
        skCtx.beginPath();
        skCtx.moveTo(wx + 2, wy + 2);
        skCtx.lineTo(wx + 16, wy + 2);
        skCtx.lineTo(wx + 8, wy + 20);
        skCtx.lineTo(wx + 2, wy + 20);
        skCtx.closePath();
        skCtx.fill();

        if (lit) {
          const colorIdx = Math.floor(((hash * 100) % warmPalette.length));
          const colHex = warmPalette[colorIdx];
          const winGrad = skECtx.createLinearGradient(wx, wy, wx, wy + 22);
          winGrad.addColorStop(0, colHex);
          winGrad.addColorStop(1, '#b45309');
          skECtx.fillStyle = winGrad;
          skECtx.fillRect(wx + 2, wy + 2, 28, 18);

          // Partial blinds / silhouette on ~35% of lit office rooms
          if (hash > 0.72) {
            skECtx.fillStyle = 'rgba(15, 23, 42, 0.55)';
            skECtx.fillRect(wx + 2, wy + 2, 28, 7);
          } else if (hash > 0.58) {
            skECtx.fillStyle = 'rgba(15, 23, 42, 0.45)';
            skECtx.fillRect(wx + 18, wy + 2, 12, 18);
          }
        }
      }
    }
    return { base: skC, emissive: skEC };
  };

  const sk1 = buildSkyscraperMaps(1);
  const sk2 = buildSkyscraperMaps(7);
  const skyscraperFacade = finalizeTexture(sk1.base, 1, 2, aniso, true);
  const skyscraperEmissive = finalizeTexture(sk1.emissive, 1, 2, aniso, true);
  const skyscraperEmissiveAlt = finalizeTexture(sk2.emissive, 1, 2, aniso, true);

  // 6. Brick / Residential Apartment Facades with Independent Warm/Orange/Off Rooms & Curtains
  const buildBrickMaps = (seedOffset: number) => {
    const [brC, brCtx] = makeCanvas(512, 512);
    const [brEC, brECtx] = makeCanvas(512, 512);
    brCtx.fillStyle = '#8b5a42';
    brCtx.fillRect(0, 0, 512, 512);
    brECtx.fillStyle = '#000000';
    brECtx.fillRect(0, 0, 512, 512);

    // Smooth mortar & subtle masonry blocks
    for (let y = 0; y < 512; y += 16) {
      brCtx.fillStyle = 'rgba(20, 12, 10, 0.14)';
      brCtx.fillRect(0, y, 512, 2);
      const offset = (y / 16) % 2 === 0 ? 0 : 18;
      for (let x = offset; x < 512; x += 36) {
        brCtx.fillStyle = 'rgba(255, 235, 215, 0.05)';
        brCtx.fillRect(x + 2, y + 3, 32, 11);
      }
    }

    const resPalette = ['#fde68a', '#fdba74', '#fef08a', '#fed7aa', '#e0f2fe'];
    for (let row = 0; row < 6; row++) {
      for (let col = 0; col < 6; col++) {
        const wx = col * 84 + 17;
        const wy = row * 84 + 15;
        const hash = Math.abs(Math.sin((row * 29 + col * 13 + seedOffset) * 41.23) * 19384.2) % 1;
        const lit = hash > 0.32;

        // Sill & frame
        brCtx.fillStyle = '#cbd5e1';
        brCtx.fillRect(wx - 4, wy + 52, 56, 6);
        brCtx.fillStyle = '#1e293b';
        brCtx.fillRect(wx - 2, wy - 2, 52, 54);
        brCtx.fillStyle = lit ? '#475569' : '#0f172a';
        brCtx.fillRect(wx + 1, wy + 1, 46, 48);
        // Glass reflection sheen
        brCtx.fillStyle = 'rgba(226, 232, 240, 0.15)';
        brCtx.fillRect(wx + 3, wy + 3, 18, 44);
        // Mullion cross
        brCtx.fillStyle = '#1e293b';
        brCtx.fillRect(wx + 23, wy + 1, 2, 48);
        brCtx.fillRect(wx + 1, wy + 24, 46, 2);

        if (lit) {
          const glowCol = resPalette[Math.floor((hash * 70) % resPalette.length)];
          const g = brECtx.createRadialGradient(wx + 24, wy + 24, 4, wx + 24, wy + 24, 34);
          g.addColorStop(0, '#ffffff');
          g.addColorStop(0.35, glowCol);
          g.addColorStop(1, '#c2410c');
          brECtx.fillStyle = g;
          brECtx.fillRect(wx + 2, wy + 2, 44, 46);

          // Window mullions & curtains remain visible in night glow
          brECtx.fillStyle = '#000000';
          brECtx.fillRect(wx + 23, wy + 2, 2, 46);
          brECtx.fillRect(wx + 2, wy + 24, 44, 2);
          if (hash > 0.65) {
            brECtx.fillStyle = 'rgba(0,0,0,0.65)';
            brECtx.fillRect(wx + 2, wy + 2, 12, 46);
          }
        }
      }
    }
    return { base: brC, emissive: brEC };
  };

  const br1 = buildBrickMaps(3);
  const br2 = buildBrickMaps(11);
  const brickFacade = finalizeTexture(br1.base, 1, 1, aniso, true);
  const brickEmissive = finalizeTexture(br1.emissive, 1, 1, aniso, true);
  const brickEmissiveAlt = finalizeTexture(br2.emissive, 1, 1, aniso, true);

  const facNormC = heightToNormalCanvas(
    (x, y) => {
      const gx = x % 42 < 6 ? -0.4 : 0.2;
      const gy = y % 32 < 5 ? -0.4 : 0.2;
      return gx + gy;
    },
    256,
    256,
    1.5
  );
  const facadeNormal = finalizeTexture(facNormC, 1, 2, aniso, false);

  // 7. Industrial Facade
  const [inC, inCtx] = makeCanvas(256, 256);
  inCtx.fillStyle = '#475569';
  inCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    const cg = inCtx.createLinearGradient(x, 0, x + 16, 0);
    cg.addColorStop(0, '#334155');
    cg.addColorStop(0.5, '#64748b');
    cg.addColorStop(1, '#334155');
    inCtx.fillStyle = cg;
    inCtx.fillRect(x, 0, 16, 256);
  }
  const industrialFacade = finalizeTexture(inC, 2, 1, aniso, true);

  // 8. Smooth Wood Floor & Marble Tile
  const [wdC, wdCtx] = makeCanvas(512, 512);
  wdCtx.fillStyle = '#7c5338';
  wdCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 32) {
    const g = wdCtx.createLinearGradient(0, y, 512, y + 32);
    g.addColorStop(0, y % 64 === 0 ? '#6e472f' : '#865b3e');
    g.addColorStop(1, '#754c32');
    wdCtx.fillStyle = g;
    wdCtx.fillRect(0, y, 512, 30);
    wdCtx.fillStyle = '#4a2e1d';
    wdCtx.fillRect(0, y + 30, 512, 2);
  }
  const woodFloor = finalizeTexture(wdC, 3, 3, aniso, true);

  const [tlC, tlCtx] = makeCanvas(512, 512);
  tlCtx.fillStyle = '#e2e8f0';
  tlCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 64) {
    for (let x = 0; x < 512; x += 64) {
      tlCtx.fillStyle = (x / 64 + y / 64) % 2 === 0 ? '#f8fafc' : '#cbd5e1';
      tlCtx.fillRect(x + 2, y + 2, 60, 60);
    }
  }
  const tileFloor = finalizeTexture(tlC, 4, 4, aniso, true);

  // 9. Swimming Pool Ceramic Mosaic Tile
  const [ptC, ptCtx] = makeCanvas(256, 256);
  ptCtx.fillStyle = '#0ea5e9';
  ptCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    for (let x = 0; x < 256; x += 32) {
      const tones = ['#38bdf8', '#0284c7', '#0ea5e9', '#7dd3fc'];
      ptCtx.fillStyle = tones[(x / 32 + y / 32) % tones.length];
      ptCtx.fillRect(x + 2, y + 2, 28, 28);
    }
  }
  const poolTile = finalizeTexture(ptC, 5, 5, aniso, true);

  // 10. Clothing Fabric Weave Normal Map
  const fabNormC = heightToNormalCanvas(
    (x, y) => Math.sin((x + y) * 0.9) * 0.35 + Math.cos((x - y) * 0.9) * 0.25,
    128,
    128,
    1.8
  );
  const fabricNormal = finalizeTexture(fabNormC, 6, 6, aniso, false);

  // 11. Water Surface Normal Map
  const watNormC = heightToNormalCanvas(
    (x, y) =>
      Math.sin(x * 0.14 + Math.cos(y * 0.12)) * 0.5 +
      Math.cos(y * 0.18 - x * 0.08) * 0.4,
    256,
    256,
    2.2
  );
  const waterNormal = finalizeTexture(watNormC, 3, 3, aniso, false);

  // 12. Vehicle Interior Illuminated Dashboard Texture
  const [dbC, dbCtx] = makeCanvas(512, 128);
  dbCtx.fillStyle = '#090d16';
  dbCtx.fillRect(0, 0, 512, 128);
  // Left Tachometer
  dbCtx.strokeStyle = '#38bdf8';
  dbCtx.lineWidth = 4;
  dbCtx.beginPath();
  dbCtx.arc(105, 68, 42, Math.PI * 0.75, Math.PI * 2.25);
  dbCtx.stroke();
  dbCtx.fillStyle = '#f8fafc';
  dbCtx.font = 'bold 16px sans-serif';
  dbCtx.textAlign = 'center';
  dbCtx.fillText('RPM', 105, 86);
  // Center Navigation Screen
  dbCtx.fillStyle = '#0f172a';
  dbCtx.fillRect(195, 22, 122, 84);
  dbCtx.strokeStyle = '#22d3ee';
  dbCtx.lineWidth = 2;
  dbCtx.strokeRect(195, 22, 122, 84);
  dbCtx.fillStyle = '#22d3ee';
  dbCtx.font = 'bold 14px sans-serif';
  dbCtx.fillText('MERIDIAN NAV', 256, 52);
  dbCtx.fillStyle = '#10b981';
  dbCtx.font = '12px sans-serif';
  dbCtx.fillText('DRIVE READY', 256, 78);
  // Right Speedometer
  dbCtx.strokeStyle = '#f59e0b';
  dbCtx.lineWidth = 4;
  dbCtx.beginPath();
  dbCtx.arc(407, 68, 42, Math.PI * 0.75, Math.PI * 2.25);
  dbCtx.stroke();
  dbCtx.fillStyle = '#fbbf24';
  dbCtx.font = 'bold 16px sans-serif';
  dbCtx.fillText('KM/H', 407, 86);
  const dashboardTex = finalizeTexture(dbC, 1, 1, aniso, true);

  // 13. Soft Radial Light Pool Texture for Streetlights & Pools
  const [lpC, lpCtx] = makeCanvas(128, 128);
  const lpGrad = lpCtx.createRadialGradient(64, 64, 2, 64, 64, 62);
  lpGrad.addColorStop(0, 'rgba(255,255,255,0.85)');
  lpGrad.addColorStop(0.45, 'rgba(255,255,255,0.32)');
  lpGrad.addColorStop(1, 'rgba(255,255,255,0)');
  lpCtx.fillStyle = lpGrad;
  lpCtx.fillRect(0, 0, 128, 128);
  const lightPoolTex = new THREE.CanvasTexture(lpC);
  lightPoolTex.colorSpace = THREE.SRGBColorSpace;
  lightPoolTex.needsUpdate = true;

  // 14. Nightlife Illuminated Billboards
  const billboardTech = finalizeTexture(
    makeBillboardCanvas('CIRCUIT & LENS', 'NEXT-GEN OPTICS · VANGUARD MILE', '#0f172a', '#083344', '#22d3ee'),
    1,
    1,
    aniso,
    true
  );
  const billboardAuto = finalizeTexture(
    makeBillboardCanvas('VORTEX GT 2026', 'PRESTIGE MOTORS · MERIDIAN CORE', '#18181b', '#450a0a', '#f59e0b'),
    1,
    1,
    aniso,
    true
  );
  const billboardResort = finalizeTexture(
    makeBillboardCanvas('CORAL BAY NIGHTS', 'GRAND HOTEL & BEACH CLUB', '#1e1b4b', '#4c0519', '#f472b6'),
    1,
    1,
    aniso,
    true
  );

  // 15. Contact Shadow
  const [csC, csCtx] = makeCanvas(128, 128);
  const grad = csCtx.createRadialGradient(64, 64, 4, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.58)');
  grad.addColorStop(0.6, 'rgba(0,0,0,0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  csCtx.fillStyle = grad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(csC);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;

  // 16. Skin Micro-Pore Normal Map
  const skinNormal = finalizeTexture(
    heightToNormalCanvas(
      (x, y) => Math.sin(x * 0.8) * Math.cos(y * 0.8) * 0.28 + Math.sin((x + y) * 1.45) * 0.14,
      128,
      128,
      0.85
    ),
    4,
    4,
    aniso,
    false
  );

  // 17. Jason Ribbed Cotton Tank Top + Palm Silhouette Emblem
  const [jtC, jtCtx] = makeCanvas(512, 512);
  jtCtx.fillStyle = '#e5e0d5';
  jtCtx.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 4) {
    jtCtx.fillStyle = x % 8 === 0 ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.04)';
    jtCtx.fillRect(x, 0, 2, 512);
  }
  for (let i = 0; i < 600; i++) {
    jtCtx.fillStyle = i % 2 === 0 ? 'rgba(100,90,76,0.04)' : 'rgba(255,255,255,0.035)';
    jtCtx.fillRect((i * 79) % 512, (i * 113) % 512, 3, 2);
  }
  // Subtle palm tree chest emblem matching Jason showcase
  const drawPalm = (cx: number, cy: number, scale: number) => {
    jtCtx.save();
    jtCtx.translate(cx, cy);
    jtCtx.scale(scale, scale);
    jtCtx.strokeStyle = '#1f2937';
    jtCtx.lineWidth = 4;
    jtCtx.beginPath();
    jtCtx.moveTo(0, 28);
    jtCtx.quadraticCurveTo(3, 6, 0, -14);
    jtCtx.stroke();
    jtCtx.fillStyle = '#1f2937';
    const frondAngles = [-2.5, -1.8, -0.9, -0.2, 0.4, 1.1];
    for (const a of frondAngles) {
      jtCtx.beginPath();
      jtCtx.ellipse(Math.cos(a) * 14, -14 + Math.sin(a) * 9, 15, 3.6, a, 0, Math.PI * 2);
      jtCtx.fill();
    }
    jtCtx.restore();
  };
  drawPalm(156, 200, 1.15);
  drawPalm(384, 210, 0.95);
  const jasonTankTex = finalizeTexture(jtC, 1, 1, aniso, true);

  // 18. Lucia Indigo Cargo Denim Texture with Diagonal Twill & Amber Stitching
  const [dnC, dnCtx] = makeCanvas(512, 512);
  const dnGrad = dnCtx.createLinearGradient(0, 0, 512, 512);
  dnGrad.addColorStop(0, '#364d6d');
  dnGrad.addColorStop(0.5, '#466185');
  dnGrad.addColorStop(1, '#2f4562');
  dnCtx.fillStyle = dnGrad;
  dnCtx.fillRect(0, 0, 512, 512);
  dnCtx.strokeStyle = 'rgba(255,255,255,0.05)';
  dnCtx.lineWidth = 1;
  for (let i = -512; i < 1024; i += 5) {
    dnCtx.beginPath();
    dnCtx.moveTo(i, 0);
    dnCtx.lineTo(i + 512, 512);
    dnCtx.stroke();
  }
  dnCtx.strokeStyle = '#d97706';
  dnCtx.lineWidth = 2;
  dnCtx.setLineDash([7, 4]);
  dnCtx.strokeRect(18, 12, 476, 488);
  dnCtx.strokeRect(128, 180, 120, 130);
  dnCtx.setLineDash([]);
  const denimCargoTex = finalizeTexture(dnC, 2, 2, aniso, true);

  // 19. Jason Olive-Khaki Cargo Shorts Texture
  const [csShortC, csShortCtx] = makeCanvas(512, 512);
  csShortCtx.fillStyle = '#52503c';
  csShortCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1800; i++) {
    csShortCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)';
    csShortCtx.fillRect((i * 53) % 512, (i * 97) % 512, 3, 2);
  }
  csShortCtx.strokeStyle = 'rgba(22,22,16,0.35)';
  csShortCtx.lineWidth = 3;
  csShortCtx.strokeRect(48, 120, 160, 180);
  csShortCtx.strokeRect(304, 120, 160, 180);
  const cargoShortTex = finalizeTexture(csShortC, 2, 2, aniso, true);

  // 20. Carbon Fiber 2x2 Twill Weave Texture
  const [cfC, cfCtx] = makeCanvas(128, 128);
  cfCtx.fillStyle = '#101319';
  cfCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 8) {
    for (let x = 0; x < 128; x += 8) {
      const shift = ((x / 8 + y / 8) % 2 === 0);
      cfCtx.fillStyle = shift ? '#1f2633' : '#141922';
      cfCtx.fillRect(x, y, 7, 7);
      cfCtx.fillStyle = 'rgba(255,255,255,0.06)';
      cfCtx.fillRect(x, y, 7, 2);
    }
  }
  const carbonFiberTex = finalizeTexture(cfC, 6, 6, aniso, true);

  return {
    asphalt,
    asphaltNormal,
    sidewalk,
    grass,
    sand,
    skyscraperFacade,
    skyscraperEmissive,
    skyscraperEmissiveAlt,
    brickFacade,
    brickEmissive,
    brickEmissiveAlt,
    facadeNormal,
    industrialFacade,
    woodFloor,
    tileFloor,
    poolTile,
    fabricNormal,
    waterNormal,
    dashboardTex,
    lightPoolTex,
    billboardTech,
    billboardAuto,
    billboardResort,
    contactShadow,
    skinNormal,
    jasonTankTex,
    denimCargoTex,
    cargoShortTex,
    carbonFiberTex,
  };
}
