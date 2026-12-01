export interface SiteBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface SitePointCoordinates {
  x: number;
  y: number;
  z: number;
  easting: string;
  northing: string;
  elevation: string;
  snappedVertexIndex: number | null;
  targetLabel: string;
}

export interface PinnedSitePoint extends SitePointCoordinates {
  id: string;
  label: string;
}

export type DisplayMode = 'wireframe' | 'contour' | 'hybrid';

export type CameraPresetId = 'overview' | 'top' | 'watchtower' | 'gantry';

export const SITE_BOUNDS: SiteBounds = {
  minX: -24,
  maxX: 24,
  minZ: -18,
  maxZ: 18,
};

export const TERRAIN_SEGMENTS_X = 72;
export const TERRAIN_SEGMENTS_Z = 54;

interface TerracePlateau {
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  height: number;
  angle?: number;
  sharpness?: number;
}

const PLATEAUS: TerracePlateau[] = [
  // Back-left stepped ridge supporting the green-wheeled rover
  { cx: -10.5, cz: -7.8, rx: 6.2, rz: 4.5, height: 5.4, angle: 0.14, sharpness: 3.2 },
  { cx: -12.8, cz: -5.2, rx: 4.0, rz: 3.4, height: 3.4, angle: -0.1, sharpness: 2.8 },
  // Back-center saddle & rock shelf
  { cx: -0.5, cz: -9.5, rx: 4.8, rz: 3.2, height: 4.2, angle: 0.05, sharpness: 2.6 },
  // Back-right quarry terrace supporting the timber gantry & yellow dump truck
  { cx: 11.0, cz: -7.5, rx: 6.5, rz: 4.8, height: 5.8, angle: -0.08, sharpness: 3.4 },
  { cx: 14.2, cz: -3.2, rx: 3.8, rz: 2.8, height: 3.8, angle: 0.12, sharpness: 3.0 },
  // Central rocky ridge
  { cx: 0.8, cz: -1.8, rx: 4.5, rz: 2.8, height: 3.1, angle: -0.18, sharpness: 2.9 },
  { cx: -6.2, cz: -1.5, rx: 3.4, rz: 2.4, height: 2.4, angle: 0.22, sharpness: 2.6 },
  // Front-center dual mounds (blueprint sheet & watchtower base)
  { cx: -3.5, cz: 7.4, rx: 5.2, rz: 3.8, height: 2.2, angle: 0.04, sharpness: 3.0 },
  { cx: 5.4, cz: 6.6, rx: 4.6, rz: 3.8, height: 2.5, angle: -0.06, sharpness: 3.2 },
  // Front-left lower terrace (red truck & survey pole)
  { cx: -14.2, cz: 8.2, rx: 4.6, rz: 4.2, height: 1.1, angle: 0.15, sharpness: 2.8 },
  // Front-right pad sitting right across the ±00.00 datum contour
  { cx: 14.8, cz: 8.6, rx: 4.8, rz: 4.2, height: 0.35, angle: -0.08, sharpness: 3.1 },
];

function superEllipseFalloff(
  x: number,
  z: number,
  cx: number,
  cz: number,
  rx: number,
  rz: number,
  angle = 0,
  sharpness = 2.8
): number {
  const dx = x - cx;
  const dz = z - cz;
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const lx = (dx * cosA + dz * sinA) / rx;
  const lz = (-dx * sinA + dz * cosA) / rz;
  const distPow = Math.pow(Math.abs(lx), sharpness) + Math.pow(Math.abs(lz), sharpness);
  return Math.exp(-distPow * 1.15);
}

/**
 * Computes the continuous stepped topographic elevation at world (x, z),
 * where Y = 0.00 corresponds to the ±00.00 benchmark datum layer.
 */
export function terrainHeightAt(x: number, z: number): number {
  let base = -0.75;

  // Gentle organic undulation across the diorama table
  const macroWave =
    0.28 * Math.sin(x * 0.19 + 0.4) * Math.cos(z * 0.23 - 0.3) +
    0.16 * Math.cos(x * 0.41 - z * 0.37);

  // Sum terrace plateau contributions via smooth max-blend
  let plateauLift = 0;
  for (let i = 0; i < PLATEAUS.length; i++) {
    const p = PLATEAUS[i];
    const w = superEllipseFalloff(x, z, p.cx, p.cz, p.rx, p.rz, p.angle, p.sharpness);
    const contrib = p.height * w;
    if (contrib > plateauLift) {
      plateauLift = contrib + plateauLift * 0.12;
    } else {
      plateauLift += contrib * 0.12;
    }
  }

  // Central valley trench running east-west between rear ridges and front mounds
  const valleyDist = Math.abs(z - 1.6 + 0.8 * Math.sin(x * 0.18));
  const valleyCarve = -1.35 * Math.exp(-(valleyDist * valleyDist) / 4.2) * Math.exp(-(x * x) / 190);

  // Subtle terraced contour stepping (sculpted foam/clay strata from physical model)
  const rawH = base + macroWave + plateauLift + valleyCarve;
  const stepSize = 1.25;
  const stepPhase = rawH / stepSize;
  const stepped = (Math.floor(stepPhase) + smoothStep(0.18, 0.82, stepPhase - Math.floor(stepPhase))) * stepSize;
  const sculpted = rawH * 0.62 + stepped * 0.38;

  // Natural perimeter drop-off beyond active site footprint so horizon fog blends smoothly
  const nx = Math.max(0, (Math.abs(x) - 18.5) / 6.5);
  const nz = Math.max(0, (Math.abs(z) - 13.5) / 5.5);
  const edgeDecay = nx * nx + nz * nz;
  return sculpted - Math.min(4.2, edgeDecay * 2.4);
}

function smoothStep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Formats an elevation value in meters with explicit ± sign convention,
 * snapping values within ±0.005m to "±00.00".
 */
export function formatSignedElevation(elevationMeters: number): string {
  if (Math.abs(elevationMeters) < 0.005) {
    return '±00.00';
  }
  const sign = elevationMeters > 0 ? '+' : '-';
  const abs = Math.abs(elevationMeters);
  const whole = Math.floor(abs);
  const frac = Math.round((abs - whole) * 100);
  const adjWhole = frac === 100 ? whole + 1 : whole;
  const adjFrac = frac === 100 ? 0 : frac;
  return `${sign}${String(adjWhole).padStart(2, '0')}.${String(adjFrac).padStart(2, '0')}`;
}

export function formatSignedAxis(value: number): string {
  if (Math.abs(value) < 0.005) {
    return '00.00';
  }
  const sign = value >= 0 ? '+' : '-';
  return `${sign}${Math.abs(value).toFixed(2).padStart(5, '0')}`;
}

export function toSiteCoordinates(
  point: { x: number; y: number; z: number },
  snappedVertexIndex: number | null = null,
  targetLabel = 'Terrain Surface'
): SitePointCoordinates {
  return {
    x: Number(point.x.toFixed(2)),
    y: Number(point.y.toFixed(2)),
    z: Number(point.z.toFixed(2)),
    easting: formatSignedAxis(point.x),
    northing: formatSignedAxis(-point.z),
    elevation: formatSignedElevation(point.y),
    snappedVertexIndex,
    targetLabel,
  };
}

/**
 * Generates vertex positions and triangle indices for the topographic terrain grid.
 */
export function buildTerrainGridData(
  bounds: SiteBounds = SITE_BOUNDS,
  segX: number = TERRAIN_SEGMENTS_X,
  segZ: number = TERRAIN_SEGMENTS_Z,
  heightFn: (x: number, z: number) => number = terrainHeightAt
): {
  positions: Float32Array;
  indices: Uint32Array;
  cols: number;
  rows: number;
} {
  const cols = segX + 1;
  const rows = segZ + 1;
  const positions = new Float32Array(cols * rows * 3);
  const indices = new Uint32Array(segX * segZ * 6);

  const width = bounds.maxX - bounds.minX;
  const depth = bounds.maxZ - bounds.minZ;

  for (let r = 0; r < rows; r++) {
    const tz = r / segZ;
    const z = bounds.minZ + tz * depth;
    for (let c = 0; c < cols; c++) {
      const tx = c / segX;
      const x = bounds.minX + tx * width;
      const y = heightFn(x, z);
      const idx = (r * cols + c) * 3;
      positions[idx] = x;
      positions[idx + 1] = y;
      positions[idx + 2] = z;
    }
  }

  let ptr = 0;
  for (let r = 0; r < segZ; r++) {
    for (let c = 0; c < segX; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices[ptr++] = a;
      indices[ptr++] = d;
      indices[ptr++] = b;
      indices[ptr++] = b;
      indices[ptr++] = d;
      indices[ptr++] = e;
    }
  }

  return { positions, indices, cols, rows };
}

/**
 * Extracts exact 3D contour line segments [x1, y, z1, x2, y, z2, ...] at `targetElevation`
 * using marching squares across the grid cells so contour rings never Z-fight or drift.
 */
export function extractContourSegments(
  cols: number,
  rows: number,
  positions: Float32Array,
  targetElevation: number,
  yBias = 0.025
): Float32Array {
  const segments: number[] = [];

  const interp = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number
  ): [number, number, number] => {
    const denom = by - ay;
    const t = Math.abs(denom) < 1e-6 ? 0.5 : Math.max(0, Math.min(1, (targetElevation - ay) / denom));
    return [ax + (bx - ax) * t, targetElevation + yBias, az + (bz - az) * t];
  };

  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const i0 = (r * cols + c) * 3;
      const i1 = (r * cols + (c + 1)) * 3;
      const i2 = ((r + 1) * cols + (c + 1)) * 3;
      const i3 = ((r + 1) * cols + c) * 3;

      const x0 = positions[i0], y0 = positions[i0 + 1], z0 = positions[i0 + 2];
      const x1 = positions[i1], y1 = positions[i1 + 1], z1 = positions[i1 + 2];
      const x2 = positions[i2], y2 = positions[i2 + 1], z2 = positions[i2 + 2];
      const x3 = positions[i3], y3 = positions[i3 + 1], z3 = positions[i3 + 2];

      const b0 = y0 >= targetElevation ? 1 : 0;
      const b1 = y1 >= targetElevation ? 2 : 0;
      const b2 = y2 >= targetElevation ? 4 : 0;
      const b3 = y3 >= targetElevation ? 8 : 0;
      const mask = b0 | b1 | b2 | b3;

      if (mask === 0 || mask === 15) continue;

      const edges: [number, number, number][] = [];
      if ((b0 !== 0) !== (b1 !== 0)) edges.push(interp(x0, y0, z0, x1, y1, z1));
      if ((b1 !== 0) !== (b2 !== 0)) edges.push(interp(x1, y1, z1, x2, y2, z2));
      if ((b2 !== 0) !== (b3 !== 0)) edges.push(interp(x2, y2, z2, x3, y3, z3));
      if ((b3 !== 0) !== (b0 !== 0)) edges.push(interp(x3, y3, z3, x0, y0, z0));

      if (edges.length >= 2) {
        segments.push(
          edges[0][0], edges[0][1], edges[0][2],
          edges[1][0], edges[1][1], edges[1][2]
        );
      }
      if (edges.length === 4) {
        segments.push(
          edges[2][0], edges[2][1], edges[2][2],
          edges[3][0], edges[3][1], edges[3][2]
        );
      }
    }
  }

  return new Float32Array(segments);
}

/**
 * Finds the nearest vertex in a flat xyz Float32Array within `maxSnapRadius`.
 */
export function findNearestVertex(
  point: { x: number; y: number; z: number },
  vertices: Float32Array,
  maxSnapRadius = 0.85
): { index: number; x: number; y: number; z: number; distance: number } | null {
  let bestIndex = -1;
  let bestDistSq = maxSnapRadius * maxSnapRadius;

  for (let i = 0, vIdx = 0; i < vertices.length; i += 3, vIdx++) {
    const dx = vertices[i] - point.x;
    const dy = vertices[i + 1] - point.y;
    const dz = vertices[i + 2] - point.z;
    const distSq = dx * dx + dy * dy + dz * dz;
    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      bestIndex = vIdx;
    }
  }

  if (bestIndex === -1) return null;
  const base = bestIndex * 3;
  return {
    index: bestIndex,
    x: vertices[base],
    y: vertices[base + 1],
    z: vertices[base + 2],
    distance: Math.sqrt(bestDistSq),
  };
}

export interface SiteLandmarkSpec {
  id: string;
  name: string;
  x: number;
  z: number;
  rotationY: number;
}

export const SITE_LANDMARKS: SiteLandmarkSpec[] = [
  { id: 'watchtower', name: 'Watchtower Beacon', x: 5.5, z: 5.6, rotationY: -0.25 },
  { id: 'gantry', name: 'Timber Gantry Frame', x: 11.2, z: -7.2, rotationY: 0.12 },
  { id: 'rover', name: '4x4 Survey Rover', x: -10.5, z: -7.6, rotationY: 0.35 },
  { id: 'dump-truck-east', name: 'Yellow Quarry Loader', x: 14.5, z: -3.2, rotationY: -0.4 },
  { id: 'truck-center', name: 'Central Field Rig', x: 0.4, z: -2.2, rotationY: 0.6 },
  { id: 'truck-west', name: 'West Terrace Carrier', x: -14.0, z: 8.4, rotationY: 0.85 },
  { id: 'blueprint', name: 'Site Survey Plan Sheet', x: -2.2, z: 7.4, rotationY: 0.05 },
  { id: 'survey-pole', name: 'Range Survey Pole', x: -11.4, z: 7.2, rotationY: 0.18 },
];
