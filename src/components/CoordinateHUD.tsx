import { useState } from 'react';
import { Crosshair, Download, Image as ImageIcon, MapPin, Trash2, X } from 'lucide-react';
import {
  serializePinnedPointsToCsv,
  serializePinnedPointsToJson,
  triggerSurveyFileDownload,
} from '../terrain/exportSurvey';
import {
  formatSignedElevation,
  PinnedSitePoint,
  SitePointCoordinates,
} from '../terrain/siteData';

export interface CoordinateHUDProps {
  hoverCoords: SitePointCoordinates | null;
  datumElevation: number;
  vertexSnap: boolean;
  totalVertices: number;
  pinnedPoints: PinnedSitePoint[];
  showPinsPanel: boolean;
  onTogglePinsPanel: () => void;
  onRemovePin: (id: string) => void;
  onClearPins: () => void;
  showReferencePhoto: boolean;
  onToggleReferencePhoto: () => void;
}

export function CoordinateHUD({
  hoverCoords,
  datumElevation,
  vertexSnap,
  totalVertices,
  pinnedPoints,
  showPinsPanel,
  onTogglePinsPanel,
  onRemovePin,
  onClearPins,
  showReferencePhoto,
  onToggleReferencePhoto,
}: CoordinateHUDProps) {
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const deltaToDatum = hoverCoords ? hoverCoords.y - datumElevation : 0;

  const handleExportCsv = () => {
    if (pinnedPoints.length === 0) return;
    const csv = serializePinnedPointsToCsv(pinnedPoints, datumElevation);
    triggerSurveyFileDownload(csv, 'site-survey-coordinates.csv', 'text/csv;charset=utf-8;');
    setExportNotice(`Exported ${pinnedPoints.length} point${pinnedPoints.length === 1 ? '' : 's'} as CSV`);
  };

  const handleExportJson = () => {
    if (pinnedPoints.length === 0) return;
    const json = serializePinnedPointsToJson(pinnedPoints, datumElevation);
    triggerSurveyFileDownload(json, 'site-survey-coordinates.json', 'application/json;charset=utf-8;');
    setExportNotice(`Exported ${pinnedPoints.length} point${pinnedPoints.length === 1 ? '' : 's'} as JSON`);
  };

  return (
    <>
      {/* Top-Left Minimal Architectural Readout */}
      <div className="fixed top-4 left-4 z-20 flex flex-col gap-2 max-w-[min(430px,calc(100vw-32px))] pointer-events-none">
        <div
          className="pointer-events-auto rounded-lg border border-emerald-500/25 bg-[#0b1115]/92 px-4 py-3 shadow-lg"
          data-testid="coordinate-hud"
        >
          <div className="flex items-center justify-between gap-4">
            <h1 className="font-display text-lg font-semibold tracking-wide text-slate-100 whitespace-nowrap">
              Contour ±00.00 Site Survey
            </h1>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onTogglePinsPanel}
                aria-expanded={showPinsPanel}
                aria-label={`Survey Pins (${pinnedPoints.length})`}
                className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  showPinsPanel
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-[#121c22] text-slate-300 border border-slate-700/70 hover:text-white'
                }`}
              >
                <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                <span>Pins ({pinnedPoints.length})</span>
              </button>
              <button
                type="button"
                onClick={onToggleReferencePhoto}
                aria-expanded={showReferencePhoto}
                aria-label="Toggle site reference photo"
                className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  showReferencePhoto
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-[#121c22] text-slate-300 border border-slate-700/70 hover:text-white'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5 text-emerald-400" />
                <span>Reference</span>
              </button>
            </div>
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
            <span>Datum {formatSignedElevation(datumElevation)} m</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular text-emerald-400">
              {totalVertices.toLocaleString()} green vertices
            </span>
            <span aria-hidden="true">·</span>
            <span>{vertexSnap ? 'Vertex snap on' : 'Surface free pick'}</span>
          </div>

          {/* Live Point Site Coordinates */}
          <div
            className="mt-2.5 pt-2.5 border-t border-slate-800/90"
            data-testid="live-coordinates-readout"
          >
            <div className="grid grid-cols-3 gap-3">
              <div>
                <div className="text-[11px] text-slate-400">Easting (X)</div>
                <div
                  className="font-mono-tabular text-sm font-semibold text-slate-100"
                  data-testid="coord-easting"
                >
                  {hoverCoords ? `${hoverCoords.easting} m` : '--.-- m'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Northing (Z)</div>
                <div
                  className="font-mono-tabular text-sm font-semibold text-slate-100"
                  data-testid="coord-northing"
                >
                  {hoverCoords ? `${hoverCoords.northing} m` : '--.-- m'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Elevation (EL)</div>
                <div
                  className="font-mono-tabular text-sm font-semibold text-[#22ff66]"
                  data-testid="coord-elevation"
                >
                  {hoverCoords ? `${hoverCoords.elevation} m` : '±--.-- m'}
                </div>
              </div>
            </div>

            <div className="mt-2 flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 text-slate-300 truncate">
                <Crosshair className="w-3.5 h-3.5 text-[#22ff66] shrink-0" />
                {hoverCoords ? (
                  <span className="truncate">
                    {hoverCoords.targetLabel}
                    {hoverCoords.snappedVertexIndex !== null
                      ? ` · Vertex #${hoverCoords.snappedVertexIndex}`
                      : ''}
                  </span>
                ) : (
                  <span className="text-slate-400">Move pointer over model · Click to pin point</span>
                )}
              </div>
              {hoverCoords && (
                <span className="font-mono-tabular text-[11px] text-amber-300 whitespace-nowrap shrink-0">
                  ΔDatum {formatSignedElevation(deltaToDatum)} m
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Pinned Survey Coordinates List */}
        {showPinsPanel && (
          <div
            className="pointer-events-auto rounded-lg border border-slate-700/80 bg-[#0b1115]/95 p-3 shadow-lg"
            data-testid="pinned-points-panel"
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
              <span className="text-xs font-semibold text-slate-200">
                Pinned Site Coordinates
              </span>
              {pinnedPoints.length > 0 && (
                <button
                  type="button"
                  onClick={onClearPins}
                  className="text-xs text-slate-400 hover:text-rose-300 transition-colors cursor-pointer"
                >
                  Clear all
                </button>
              )}
            </div>
            {pinnedPoints.length === 0 ? (
              <p className="py-3 text-xs text-slate-400">
                Click any vertex or surface point in the 3D scene to record its site coordinates.
              </p>
            ) : (
              <ul className="mt-2 max-h-48 overflow-y-auto divide-y divide-slate-800/80">
                {pinnedPoints.map((pin) => (
                  <li
                    key={pin.id}
                    className="py-1.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-slate-200 truncate">
                        {pin.label} · {pin.targetLabel}
                      </div>
                      <div className="font-mono-tabular text-[11px] text-emerald-400">
                        E {pin.easting} · N {pin.northing} · EL {pin.elevation} m
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemovePin(pin.id)}
                      aria-label={`Remove ${pin.label}`}
                      className="p-1 text-slate-400 hover:text-rose-300 transition-colors shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-2.5 pt-2.5 border-t border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={pinnedPoints.length === 0}
                  aria-label="Export pinned points as CSV"
                  className="inline-flex items-center gap-1.5 rounded border border-emerald-500/35 bg-[#121c22] px-2.5 py-1 text-xs font-medium text-emerald-300 hover:bg-emerald-500/15 hover:text-[#22ff66] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportJson}
                  disabled={pinnedPoints.length === 0}
                  aria-label="Export pinned points as JSON"
                  className="inline-flex items-center gap-1.5 rounded border border-slate-700/80 bg-[#121c22] px-2.5 py-1 text-xs font-medium text-slate-200 hover:border-emerald-500/40 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export JSON</span>
                </button>
              </div>
              {exportNotice && pinnedPoints.length > 0 && (
                <span
                  className="text-[11px] text-emerald-400 truncate"
                  data-testid="export-status"
                >
                  {exportNotice}
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Optional Reference Diorama Photo Drawer (Top-Right) */}
      {showReferencePhoto && (
        <div
          className="fixed top-4 right-4 z-20 w-72 rounded-lg border border-slate-700/80 bg-[#0b1115]/95 p-3 shadow-lg"
          data-testid="reference-photo-card"
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-semibold text-slate-200">
              Physical Site Reference
            </span>
            <button
              type="button"
              onClick={onToggleReferencePhoto}
              aria-label="Close reference photo"
              className="p-1 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <img
            src="/assets/aistudio/contour_________________LW_Camera__5__66b647a0.jpg"
            alt="Physical topographic diorama model reference"
            referrerPolicy="no-referrer"
            className="w-full h-44 object-cover rounded border border-slate-800"
          />
          <p className="mt-2 text-[11px] text-slate-400">
            Scale model mapped to ±00.00 wireframe contour layer with point-green vertex nodes.
          </p>
        </div>
      )}
    </>
  );
}
