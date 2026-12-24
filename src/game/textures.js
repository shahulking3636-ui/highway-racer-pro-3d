import * as THREE from 'three';

/**
 * High-resolution procedural CanvasTextures for crystal-clear highway asphalt,
 * sharp painted lane markings, roughness micro-variation, sky clouds, signs,
 * building facades, ground shadows, and soft radial light blooms.
 */
export function createRoadTexture({ twoWay = false, isNight = false, maxAnisotropy = 8 } = {}) {
  const w = 1024;
  const h = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Rich high-contrast asphalt base
  ctx.fillStyle = isNight ? '#1b2029' : '#2c323b';
  ctx.fillRect(0, 0, w, h);

  // Subtle longitudinal asphalt rolling seams
  for (let i = 0; i < 160; i++) {
    const x = Math.random() * w;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.015)' : 'rgba(0,0,0,0.04)';
    ctx.fillRect(x, 0, 2 + Math.random() * 5, h);
  }

  // Crisp aggregate mineral grain
  for (let i = 0; i < 42000; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const v = isNight ? (28 + Math.floor(Math.random() * 34)) : (36 + Math.floor(Math.random() * 54));
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 6},0.32)`;
    ctx.fillRect(x, y, Math.random() > 0.72 ? 2 : 1, Math.random() > 0.72 ? 2 : 1);
  }

  // Paved shoulders
  const shoulderPx = Math.round(w * (2.6 / 20.4));
  ctx.fillStyle = isNight ? '#242a35' : '#3a424d';
  ctx.fillRect(0, 0, shoulderPx, h);
  ctx.fillRect(w - shoulderPx, 0, shoulderPx, h);

  // Realistic tire wear tracks down each lane
  const roadLeft = shoulderPx;
  const roadW = w - shoulderPx * 2;
  const laneW = roadW / 4;

  for (let l = 0; l < 4; l++) {
    const center = roadLeft + laneW * (l + 0.5);
    const trackGrad = ctx.createLinearGradient(center - laneW * 0.36, 0, center + laneW * 0.36, 0);
    trackGrad.addColorStop(0, 'rgba(0,0,0,0)');
    trackGrad.addColorStop(0.24, 'rgba(8,10,14,0.34)');
    trackGrad.addColorStop(0.5, 'rgba(255,255,255,0.025)');
    trackGrad.addColorStop(0.76, 'rgba(8,10,14,0.34)');
    trackGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = trackGrad;
    ctx.fillRect(center - laneW * 0.38, 0, laneW * 0.76, h);
  }

  // Subtle asphalt crack/patch line for realism
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(roadLeft, h * 0.25, roadW, 2);
  ctx.fillRect(roadLeft, h * 0.75, roadW, 2);

  // Crisp red/white rumble strips along outer edges
  const rumbleW = 14;
  for (let y = 0; y < h; y += 64) {
    ctx.fillStyle = (y / 64) % 2 === 0 ? 'rgba(220,38,38,0.82)' : 'rgba(248,250,252,0.82)';
    ctx.fillRect(shoulderPx - rumbleW - 4, y, rumbleW, 64);
    ctx.fillRect(w - shoulderPx + 4, y, rumbleW, 64);
  }

  // Sharp solid outer white edge lines
  ctx.fillStyle = isNight ? 'rgba(242,246,255,0.95)' : '#f8fafc';
  ctx.fillRect(roadLeft + 2, 0, 11, h);
  ctx.fillRect(w - shoulderPx - 13, 0, 11, h);

  // Inner lane dividers
  for (let l = 1; l < 4; l++) {
    const x = roadLeft + laneW * l;
    if (l === 2 && twoWay) {
      // Crisp double solid amber centerline
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(x - 11, 0, 8, h);
      ctx.fillRect(x + 3, 0, 8, h);
    } else {
      ctx.fillStyle = isNight ? 'rgba(235,243,255,0.90)' : 'rgba(248,250,252,0.92)';
      const dashLen = 190;
      const gapLen = 322;
      for (let y = 0; y < h; y += dashLen + gapLen) {
        ctx.fillRect(x - 4, y, 8, dashLen);
      }
    }
  }

  // Reflective road studs (cat's eyes)
  for (let y = 96; y < h; y += 512) {
    ctx.fillStyle = twoWay ? '#fde047' : '#f1f5f9';
    ctx.fillRect(roadLeft + laneW * 2 - 5, y, 10, 14);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(roadLeft + laneW - 4, y, 8, 10);
    ctx.fillRect(roadLeft + laneW * 3 - 4, y, 8, 10);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 1);
  tex.anisotropy = Math.min(16, maxAnisotropy);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRoadRoughnessTexture(maxAnisotropy = 8) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#b4b4b4';
  ctx.fillRect(0, 0, 512, 512);

  // Smooth glossy tire tracks give gorgeous subtle light sheen!
  for (let l = 0; l < 4; l++) {
    const cx = 64 + l * 96 + 48;
    const g = ctx.createLinearGradient(cx - 32, 0, cx + 32, 0);
    g.addColorStop(0, 'rgba(195,195,195,0)');
    g.addColorStop(0.28, 'rgba(72,72,72,0.75)');
    g.addColorStop(0.5, 'rgba(170,170,170,0.2)');
    g.addColorStop(0.72, 'rgba(72,72,72,0.75)');
    g.addColorStop(1, 'rgba(195,195,195,0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - 34, 0, 68, 512);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  tex.anisotropy = Math.min(16, maxAnisotropy);
  return tex;
}

export function createGroundTexture(baseColor, accentColor, maxAnisotropy = 8) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 12000; i++) {
    ctx.fillStyle = accentColor;
    ctx.globalAlpha = 0.08 + Math.random() * 0.16;
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillRect(x, y, 2 + Math.random() * 4, 2 + Math.random() * 4);
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 4);
  tex.anisotropy = Math.min(16, maxAnisotropy);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSignTexture(title, subtitle = '', color = '#0f6a48') {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 384;
  const ctx = c.getContext('2d');

  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 1024, 384);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 18;
  ctx.strokeRect(18, 18, 988, 348);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 110px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 512, subtitle ? 150 : 192);

  if (subtitle) {
    ctx.font = '600 62px "Chakra Petch", sans-serif';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(subtitle, 512, 268);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function createBuildingTexture(isNight = false) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d');

  ctx.fillStyle = isNight ? '#0e1726' : '#324155';
  ctx.fillRect(0, 0, 512, 1024);

  const cols = 6;
  const rows = 18;
  const padX = 22;
  const padY = 22;
  const cellW = (512 - padX * 2) / cols;
  const cellH = (1024 - padY * 2) / rows;

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const lit = isNight ? Math.random() > 0.36 : Math.random() > 0.16;
      if (isNight) {
        ctx.fillStyle = lit
          ? (Math.random() > 0.32 ? '#fde68a' : '#bae6fd')
          : '#16243a';
      } else {
        ctx.fillStyle = lit ? '#8db1d1' : '#415269';
      }
      ctx.fillRect(
        padX + col * cellW + 7,
        padY + r * cellH + 8,
        cellW - 14,
        cellH - 16
      );
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function createContactShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 22, 128, 128, 120);
  g.addColorStop(0, 'rgba(0,0,0,0.82)');
  g.addColorStop(0.58, 'rgba(0,0,0,0.42)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

export function createLightPoolTexture(color = '255,244,210') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 222, 12, 128, 128, 182);
  g.addColorStop(0, `rgba(${color},0.52)`);
  g.addColorStop(0.45, `rgba(${color},0.16)`);
  g.addColorStop(1, `rgba(${color},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

export function createSkyDomeTexture(topHex, midHex, horizonHex, envId = 'day') {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, topHex);
  g.addColorStop(0.44, midHex);
  g.addColorStop(0.76, horizonHex);
  g.addColorStop(1.0, horizonHex);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle crisp stars at night or soft atmospheric clouds by day / sunset
  if (envId === 'night') {
    for (let i = 0; i < 240; i++) {
      const sx = Math.random() * 1024;
      const sy = Math.random() * 255;
      const r = Math.random() > 0.85 ? 1.5 : 0.8;
      ctx.fillStyle = `rgba(255,255,255,${0.35 + Math.random() * 0.6})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const cloudColor = envId === 'sunset' ? '255,198,158' : '255,255,255';
    for (let i = 0; i < 22; i++) {
      const cx = Math.random() * 1024;
      const cy = 155 + Math.random() * 130;
      const rx = 38 + Math.random() * 75;
      const ry = 8 + Math.random() * 16;
      const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
      cg.addColorStop(0, `rgba(${cloudColor},${envId === 'sunset' ? 0.24 : 0.34})`);
      cg.addColorStop(1, `rgba(${cloudColor},0)`);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fillStyle = cg;
      ctx.fill();
      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGlowTexture(innerRgb = '253,230,138') {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, `rgba(${innerRgb},0.85)`);
  g.addColorStop(0.32, `rgba(${innerRgb},0.34)`);
  g.addColorStop(0.72, `rgba(${innerRgb},0.06)`);
  g.addColorStop(1, `rgba(${innerRgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
