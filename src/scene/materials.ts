import * as THREE from 'three';

export interface SceneMaterialBundle {
  vertexPointTexture: THREE.CanvasTexture;
  contactShadowTexture: THREE.CanvasTexture;
  blueprintTexture: THREE.CanvasTexture;
  terrainBumpTexture: THREE.CanvasTexture;
  datumGridTexture: THREE.CanvasTexture;

  terrainWireMaterial: THREE.LineBasicMaterial;
  terrainSolidWireBacking: THREE.MeshStandardMaterial;
  terrainHybridSurface: THREE.MeshStandardMaterial;
  contourIntervalLineMaterial: THREE.LineBasicMaterial;
  datumContourLineMaterial: THREE.LineBasicMaterial;
  datumPlaneMaterial: THREE.MeshBasicMaterial;
  datumGridLineMaterial: THREE.LineBasicMaterial;
  greenVertexMaterial: THREE.PointsMaterial;
  datumVertexMaterial: THREE.PointsMaterial;
  structureWireMaterial: THREE.LineBasicMaterial;
  contactShadowMaterial: THREE.MeshBasicMaterial;

  dispose: () => void;
}

export function createVertexPointTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;
  ctx.clearRect(0, 0, size, size);

  // Soft outer aura
  const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 28);
  grad.addColorStop(0, 'rgba(34, 255, 102, 1)');
  grad.addColorStop(0.35, 'rgba(34, 255, 102, 0.85)');
  grad.addColorStop(0.65, 'rgba(22, 197, 94, 0.25)');
  grad.addColorStop(1, 'rgba(22, 197, 94, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 28, 0, Math.PI * 2);
  ctx.fill();

  // Sharp CAD vertex core
  ctx.fillStyle = '#b8ffcf';
  ctx.beginPath();
  ctx.arc(cx, cy, 10, 0, Math.PI * 2);
  ctx.fill();

  // Crisp green ring
  ctx.strokeStyle = '#22ff66';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 16, 0, Math.PI * 2);
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function createBlueprintTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Aged technical drafting paper base
  ctx.fillStyle = '#d8dcd6';
  ctx.fillRect(0, 0, w, h);

  // Subtle paper grid
  ctx.strokeStyle = 'rgba(40, 64, 54, 0.14)';
  ctx.lineWidth = 1;
  for (let x = 24; x < w - 24; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 20);
    ctx.lineTo(x, h - 20);
    ctx.stroke();
  }
  for (let y = 20; y < h - 20; y += 24) {
    ctx.beginPath();
    ctx.moveTo(24, y);
    ctx.lineTo(w - 24, y);
    ctx.stroke();
  }

  // Outer drafting border
  ctx.strokeStyle = '#25332d';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, w - 36, h - 36);

  // Topographic contour ink lines matching physical site plan
  ctx.strokeStyle = '#2d4a3b';
  ctx.lineWidth = 1.6;
  const centers = [
    { x: 145, y: 120, rx: 85, ry: 52 },
    { x: 350, y: 135, rx: 95, ry: 60 },
    { x: 255, y: 245, rx: 130, ry: 55 },
  ];
  centers.forEach((c) => {
    for (let ring = 1; ring <= 4; ring++) {
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, (c.rx * ring) / 4, (c.ry * ring) / 4, 0.15, 0, Math.PI * 2);
      ctx.stroke();
    }
  });

  // Survey datum label
  ctx.fillStyle = '#18241e';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('DATUM ±00.00  SITE PLAN', 32, h - 32);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createTerrainBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // Deterministic sculpted clay/stone noise grain
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 2800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1 + rand() * 3.5;
    const v = Math.floor(95 + rand() * 75);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, r, r);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(8, 6);
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createDatumGridTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(34, 255, 102, 0.22)';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(34, 255, 102, 0.08)';
  ctx.lineWidth = 1;
  for (let i = 64; i < size; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(24, 18);
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createSceneMaterials(maxAnisotropy: number): SceneMaterialBundle {
  const vertexPointTexture = createVertexPointTexture();
  const contactShadowTexture = createContactShadowTexture();
  const blueprintTexture = createBlueprintTexture(maxAnisotropy);
  const terrainBumpTexture = createTerrainBumpTexture(maxAnisotropy);
  const datumGridTexture = createDatumGridTexture(maxAnisotropy);

  const terrainWireMaterial = new THREE.LineBasicMaterial({
    color: 0x16a34a,
    transparent: true,
    opacity: 0.58,
  });

  const terrainSolidWireBacking = new THREE.MeshStandardMaterial({
    color: 0x0d161b,
    roughness: 0.88,
    metalness: 0.08,
    flatShading: true,
    transparent: true,
    opacity: 0.88,
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 2,
  });

  const terrainHybridSurface = new THREE.MeshStandardMaterial({
    color: 0x7b6953,
    roughness: 0.84,
    metalness: 0.06,
    bumpMap: terrainBumpTexture,
    bumpScale: 0.14,
    flatShading: true,
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 2,
  });

  const contourIntervalLineMaterial = new THREE.LineBasicMaterial({
    color: 0x10b981,
    transparent: true,
    opacity: 0.72,
  });

  const datumContourLineMaterial = new THREE.LineBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.96,
  });

  const datumPlaneMaterial = new THREE.MeshBasicMaterial({
    color: 0x22ff66,
    map: datumGridTexture,
    transparent: true,
    opacity: 0.18,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const datumGridLineMaterial = new THREE.LineBasicMaterial({
    color: 0x22c55e,
    transparent: true,
    opacity: 0.48,
  });

  const greenVertexMaterial = new THREE.PointsMaterial({
    color: 0x22ff66,
    size: 0.32,
    sizeAttenuation: true,
    map: vertexPointTexture,
    transparent: true,
    alphaTest: 0.08,
    depthWrite: false,
  });

  const datumVertexMaterial = new THREE.PointsMaterial({
    color: 0x6bff9a,
    size: 0.34,
    sizeAttenuation: true,
    map: vertexPointTexture,
    transparent: true,
    alphaTest: 0.08,
    depthWrite: false,
  });

  const structureWireMaterial = new THREE.LineBasicMaterial({
    color: 0x22c55e,
    transparent: true,
    opacity: 0.82,
  });

  const contactShadowMaterial = new THREE.MeshBasicMaterial({
    map: contactShadowTexture,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });

  return {
    vertexPointTexture,
    contactShadowTexture,
    blueprintTexture,
    terrainBumpTexture,
    datumGridTexture,
    terrainWireMaterial,
    terrainSolidWireBacking,
    terrainHybridSurface,
    contourIntervalLineMaterial,
    datumContourLineMaterial,
    datumPlaneMaterial,
    datumGridLineMaterial,
    greenVertexMaterial,
    datumVertexMaterial,
    structureWireMaterial,
    contactShadowMaterial,
    dispose() {
      vertexPointTexture.dispose();
      contactShadowTexture.dispose();
      blueprintTexture.dispose();
      terrainBumpTexture.dispose();
      datumGridTexture.dispose();
      terrainWireMaterial.dispose();
      terrainSolidWireBacking.dispose();
      terrainHybridSurface.dispose();
      contourIntervalLineMaterial.dispose();
      datumContourLineMaterial.dispose();
      datumPlaneMaterial.dispose();
      datumGridLineMaterial.dispose();
      greenVertexMaterial.dispose();
      datumVertexMaterial.dispose();
      structureWireMaterial.dispose();
      contactShadowMaterial.dispose();
    },
  };
}
