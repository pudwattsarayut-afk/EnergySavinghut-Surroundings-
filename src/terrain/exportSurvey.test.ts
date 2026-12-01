import test from 'node:test';
import assert from 'node:assert/strict';
import {
  serializePinnedPointsToCsv,
  serializePinnedPointsToJson,
  SurveyExportPayload,
} from './exportSurvey';
import { PinnedSitePoint } from './siteData';

const SAMPLE_PINS: PinnedSitePoint[] = [
  {
    id: 'pin-1',
    label: 'PT-01',
    targetLabel: 'Watchtower Beacon',
    x: 6.13,
    y: 4.05,
    z: 6.0,
    easting: '+06.13',
    northing: '-06.00',
    elevation: '+04.05',
    snappedVertexIndex: 4120,
  },
  {
    id: 'pin-2',
    label: 'PT-02',
    targetLabel: 'Ridge, Sector "A"',
    x: -2.5,
    y: 0.0,
    z: 1.25,
    easting: '-02.50',
    northing: '-01.25',
    elevation: '±00.00',
    snappedVertexIndex: null,
  },
];

test('serializePinnedPointsToCsv generates valid CSV header, values, and RFC-4180 escaping', () => {
  const csv = serializePinnedPointsToCsv(SAMPLE_PINS, 1.5);
  const lines = csv.split('\n');
  assert.equal(lines.length, 3);
  assert.equal(
    lines[0],
    'Label,Target,VertexIndex,Easting_X_m,Northing_Z_m,Elevation_Y_m,Datum_m,Delta_Datum_m'
  );
  assert.equal(
    lines[1],
    'PT-01,Watchtower Beacon,4120,+06.13,-06.00,+04.05,+01.50,+02.55'
  );
  assert.equal(
    lines[2],
    'PT-02,"Ridge, Sector ""A""",,-02.50,-01.25,±00.00,+01.50,-01.50'
  );
});

test('serializePinnedPointsToJson outputs structured JSON with datum metadata and coordinates', () => {
  const jsonText = serializePinnedPointsToJson(SAMPLE_PINS, 0, '2026-11-30T21:55:00.000Z');
  const parsed = JSON.parse(jsonText) as SurveyExportPayload;

  assert.equal(parsed.exportedAt, '2026-11-30T21:55:00.000Z');
  assert.equal(parsed.datumElevationMeters, 0);
  assert.equal(parsed.datumLabel, '±00.00');
  assert.equal(parsed.pointCount, 2);
  assert.equal(parsed.points.length, 2);

  assert.equal(parsed.points[0].label, 'PT-01');
  assert.equal(parsed.points[0].snappedVertexIndex, 4120);
  assert.equal(parsed.points[0].coordinates.elevation, '+04.05');
  assert.equal(parsed.points[0].coordinates.deltaDatum, '+04.05');

  assert.equal(parsed.points[1].snappedVertexIndex, null);
  assert.equal(parsed.points[1].coordinates.elevation, '±00.00');
  assert.equal(parsed.points[1].coordinates.deltaDatum, '±00.00');
});

test('serializePinnedPointsToCsv and JSON handle empty pin arrays gracefully', () => {
  const csv = serializePinnedPointsToCsv([], 0);
  assert.equal(csv.split('\n').length, 1);

  const json = JSON.parse(
    serializePinnedPointsToJson([], 0, '2026-11-30T21:55:00.000Z')
  ) as SurveyExportPayload;
  assert.equal(json.pointCount, 0);
  assert.deepEqual(json.points, []);
});
