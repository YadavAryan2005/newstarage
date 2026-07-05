type CanvasTextureCtor = new (canvas: HTMLCanvasElement) => {
  wrapS: number;
  wrapT: number;
  repeat: { set: (x: number, y: number) => void };
  needsUpdate: boolean;
};

type RepeatWrapping = number;

/** Off-white RCC wall with subtle floor bands (Indian terrace building). */
export function createWallTexture(
  THREE: { CanvasTexture: CanvasTextureCtor; RepeatWrapping: RepeatWrapping }
): InstanceType<CanvasTextureCtor> {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  ctx.fillStyle = '#e8ecf0';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 32) {
    ctx.fillStyle = y % 64 === 0 ? '#dde3ea' : '#e3e9ef';
    ctx.fillRect(0, y, size, 28);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, y + 28);
    ctx.lineTo(size, y + 28);
    ctx.stroke();
  }

  for (let i = 0; i < 800; i++) {
    const g = 200 + Math.floor(Math.random() * 40);
    ctx.fillStyle = `rgba(${g},${g + 2},${g + 5},0.08)`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.35, 0.35);
  return tex;
}

/** Light gray RCC terrace deck — uniform finish for 3D roof surface. */
export function createTerraceDeckTexture(
  THREE: { CanvasTexture: CanvasTextureCtor; RepeatWrapping: RepeatWrapping }
): InstanceType<CanvasTextureCtor> {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  ctx.fillStyle = '#f4f6f8';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 16) {
    ctx.fillStyle = y % 32 === 0 ? '#eef1f4' : '#f2f4f7';
    ctx.fillRect(0, y, size, 14);
  }

  for (let i = 0; i < 120; i++) {
    const v = 228 + Math.floor(Math.random() * 12);
    ctx.fillStyle = `rgba(${v},${v + 1},${v + 2},0.35)`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.15, 0.15);
  return tex;
}

/** Dark coping on parapet top. */
export function createCopingTexture(
  THREE: { CanvasTexture: CanvasTextureCtor; RepeatWrapping: RepeatWrapping }
): InstanceType<CanvasTextureCtor> {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let i = 0; i < 40; i++) {
    ctx.fillRect(Math.random() * 64, Math.random() * 64, 3, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
