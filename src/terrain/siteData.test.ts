import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTerrainGridData,
  extractContourSegments,
  findNearestVertex,
  formatSignedElevation,
  SITE_BOUNDS,
  terrainHeightAt,
  toSiteCoordinates,
} from './siteData';

test('formatSignedElevation formats zero, positive, and negative elevations accurately', () => {
  assert.equal(formatSignedElevation(0), '±00.00');
  assert.equal(formatSignedElevation(0.004), '±00.00');
  assert.equal(formatSignedElevation(-0.004), '±00.00');
  assert.equal(formatSignedElevation(4.25), '+04.25');
  assert.equal(formatSignedElevation(-1.5), '-01.50');
  assert.equal(formatSignedElevation(12.999), '+13.00');
});

test('terrainHeightAt matches expected landmark elevations and perimeter decay', () => {
  const roverHeight = terrainHeightAt(-10.5, -7.8);
  const gantryHeight = terrainHeightAt(11.0, -7.5);
  const frontRightPad = terrainHeightAt(14.8, 8.6);
  const farCorner = terrainHeightAt(24, 18);

  assert.ok(roverHeight > 3.5, `Expected rover plateau > 3.5m, got ${roverHeight}`);
  assert.ok(gantryHeight > 4.0, `Expected gantry plateau > 4.0m, got ${gantryHeight}`);
  assert.ok(
    frontRightPad > -1.0 && frontRightPad < 1.2,
    `Expected front-right pad near ±00.00m, got ${frontRightPad}`
  );
  assert.ok(farCorner < -1.5, `Expected outer perimeter < -1.5m, got ${farCorner}`);
});

test('extractContourSegments produces exact ±00.00 isolines on terrain and analytical slopes', () => {
  // Simple 2x2 ramp from y=-1 to y=+1 across x=[-1, 1]
  const positions = new Float32Array([
    -1, -1, -1,
    1, 1, -1,
    -1, -1, 1,
    1, 1, 1,
  ]);
  const segs = extractContourSegments(2, 2, positions, 0, 0);
  assert.equal(segs.length, 6);
  assert.ok(Math.abs(segs[0]) < 1e-6 && Math.abs(segs[3]) < 1e-6);
  assert.equal(segs[1], 0);
  assert.equal(segs[4], 0);

  // Full terrain ±00.00 contour extraction
  const grid = buildTerrainGridData(SITE_BOUNDS, 36, 28);
  const terrainZeroContour = extractContourSegments(grid.cols, grid.rows, grid.positions, 0, 0.02);
  assert.ok(terrainZeroContour.length > 100, 'Expected substantial ±00.00 contour segments');
  for (let i = 1; i < terrainZeroContour.length; i += 3) {
    assert.ok(Math.abs(terrainZeroContour[i] - 0.02) < 1e-5);
  }
});

test('findNearestVertex snaps within radius and rejects out-of-range queries', () => {
  const vertices = new Float32Array([
    0, 0, 0,
    5, 2, -3,
    -4, 1.5, 6,
  ]);
  const hit = findNearestVertex({ x: 5.1, y: 2.05, z: -2.95 }, vertices, 0.5);
  assert.ok(hit !== null);
  assert.equal(hit.index, 1);
  assert.equal(hit.x, 5);
  assert.equal(hit.y, 2);
  assert.equal(hit.z, -3);

  const miss = findNearestVertex({ x: 10, y: 10, z: 10 }, vertices, 0.5);
  assert.equal(miss, null);
});

test('toSiteCoordinates formats real-time coordinate readout cleanly', () => {
  const coords = toSiteCoordinates({ x: 5.5, y: 0.001, z: -5.6 }, 42, 'Watchtower Beacon');
  assert.equal(coords.easting, '+05.50');
  assert.equal(coords.northing, '+05.60');
  assert.equal(coords.elevation, '±00.00');
  assert.equal(coords.snappedVertexIndex, 42);
  assert.equal(coords.targetLabel, 'Watchtower Beacon');
});
