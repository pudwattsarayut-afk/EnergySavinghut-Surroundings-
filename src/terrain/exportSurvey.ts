import { formatSignedElevation, PinnedSitePoint } from './siteData';

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function serializePinnedPointsToCsv(
  pins: PinnedSitePoint[],
  datumElevation: number
): string {
  const header = [
    'Label',
    'Target',
    'VertexIndex',
    'Easting_X_m',
    'Northing_Z_m',
    'Elevation_Y_m',
    'Datum_m',
    'Delta_Datum_m',
  ].join(',');

  const datumFormatted = formatSignedElevation(datumElevation);
  const rows = pins.map((pin) => {
    const delta = formatSignedElevation(pin.y - datumElevation);
    const vertex = pin.snappedVertexIndex !== null ? String(pin.snappedVertexIndex) : '';
    return [
      escapeCsvCell(pin.label),
      escapeCsvCell(pin.targetLabel),
      vertex,
      pin.easting,
      pin.northing,
      pin.elevation,
      datumFormatted,
      delta,
    ].join(',');
  });

  return [header, ...rows].join('\n');
}

export interface SurveyExportPayload {
  exportedAt: string;
  datumElevationMeters: number;
  datumLabel: string;
  pointCount: number;
  points: {
    label: string;
    target: string;
    snappedVertexIndex: number | null;
    coordinates: {
      x: number;
      y: number;
      z: number;
      easting: string;
      northing: string;
      elevation: string;
      deltaDatum: string;
    };
  }[];
}

export function serializePinnedPointsToJson(
  pins: PinnedSitePoint[],
  datumElevation: number,
  exportedAt: string = new Date().toISOString()
): string {
  const payload: SurveyExportPayload = {
    exportedAt,
    datumElevationMeters: Number(datumElevation.toFixed(2)),
    datumLabel: formatSignedElevation(datumElevation),
    pointCount: pins.length,
    points: pins.map((pin) => ({
      label: pin.label,
      target: pin.targetLabel,
      snappedVertexIndex: pin.snappedVertexIndex,
      coordinates: {
        x: pin.x,
        y: pin.y,
        z: pin.z,
        easting: pin.easting,
        northing: pin.northing,
        elevation: pin.elevation,
        deltaDatum: formatSignedElevation(pin.y - datumElevation),
      },
    })),
  };

  return JSON.stringify(payload, null, 2);
}

export function triggerSurveyFileDownload(
  content: string,
  filename: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
