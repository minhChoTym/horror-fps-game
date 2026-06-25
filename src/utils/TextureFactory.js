import * as THREE from 'three';

// Generates simple procedural textures on a <canvas> at runtime. This keeps the
// repository free of binary asset files (so `npm install`/`npm run dev` never
// fail on a missing texture) while still giving surfaces grain and variation
// that sell the grimy, run-down mansion look. Textures are cheap and cached.
const cache = new Map();

function makeCanvas(size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  return canvas;
}

// Value-noise wash used as a base for the grungy materials.
function noiseFill(ctx, size, base, variance) {
  const img = ctx.createImageData(size, size);
  const [br, bg, bb] = base;
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * variance;
    img.data[i] = THREE.MathUtils.clamp(br + n, 0, 255);
    img.data[i + 1] = THREE.MathUtils.clamp(bg + n, 0, 255);
    img.data[i + 2] = THREE.MathUtils.clamp(bb + n, 0, 255);
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

function finalize(canvas, repeat) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function woodFloorTexture(repeat = 8) {
  const key = `wood-${repeat}`;
  if (cache.has(key)) return cache.get(key);
  const size = 256;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');
  noiseFill(ctx, size, [54, 38, 26], 26);
  // Plank seams.
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 2;
  const plank = size / 6;
  for (let i = 0; i <= 6; i++) {
    ctx.beginPath();
    ctx.moveTo(0, i * plank);
    ctx.lineTo(size, i * plank);
    ctx.stroke();
  }
  const tex = finalize(canvas, repeat);
  cache.set(key, tex);
  return tex;
}

export function plasterTexture(repeat = 3) {
  const key = `plaster-${repeat}`;
  if (cache.has(key)) return cache.get(key);
  const size = 256;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');
  noiseFill(ctx, size, [46, 44, 48], 18);
  // Random water stains for decay.
  for (let i = 0; i < 18; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 8 + Math.random() * 30;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(20,18,14,0.35)');
    grad.addColorStop(1, 'rgba(20,18,14,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = finalize(canvas, repeat);
  cache.set(key, tex);
  return tex;
}

export function ceilingTexture(repeat = 4) {
  const key = `ceiling-${repeat}`;
  if (cache.has(key)) return cache.get(key);
  const size = 128;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');
  noiseFill(ctx, size, [30, 30, 34], 12);
  const tex = finalize(canvas, repeat);
  cache.set(key, tex);
  return tex;
}
