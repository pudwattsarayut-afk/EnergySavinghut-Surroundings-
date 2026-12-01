import { ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import {
  CameraPresetId,
  DisplayMode,
  formatSignedElevation,
} from '../terrain/siteData';

export interface ControlDockProps {
  collapsed: boolean;
  onToggleCollapsed: () => void;
  displayMode: DisplayMode;
  onChangeDisplayMode: (mode: DisplayMode) => void;
  datumElevation: number;
  onChangeDatumElevation: (elev: number) => void;
  showVertices: boolean;
  onToggleVertices: () => void;
  showDatumPlane: boolean;
  onToggleDatumPlane: () => void;
  vertexSnap: boolean;
  onToggleVertexSnap: () => void;
  activePreset: CameraPresetId | null;
  onSelectPreset: (preset: CameraPresetId) => void;
}

const DISPLAY_MODES: { id: DisplayMode; label: string }[] = [
  { id: 'wireframe', label: 'Wireframe' },
  { id: 'contour', label: 'Contour Slice' },
  { id: 'hybrid', label: 'Hybrid' },
];

const CAMERA_VIEWS: { id: CameraPresetId; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'top', label: 'Top Plan' },
  { id: 'watchtower', label: 'Watchtower' },
  { id: 'gantry', label: 'Gantry' },
];

export function ControlDock({
  collapsed,
  onToggleCollapsed,
  displayMode,
  onChangeDisplayMode,
  datumElevation,
  onChangeDatumElevation,
  showVertices,
  onToggleVertices,
  showDatumPlane,
  onToggleDatumPlane,
  vertexSnap,
  onToggleVertexSnap,
  activePreset,
  onSelectPreset,
}: ControlDockProps) {
  return (
    <div
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center w-auto max-w-[96vw] pointer-events-none"
      data-testid="control-dock"
    >
      {/* Collapse / Expand Toggle Attached to Top Edge */}
      <button
        type="button"
        onClick={onToggleCollapsed}
        aria-expanded={!collapsed}
        aria-label={collapsed ? 'Show Controls' : 'Hide Controls'}
        className="pointer-events-auto inline-flex items-center gap-1.5 rounded-t-md border border-b-0 border-emerald-500/25 bg-[#0b1115]/94 px-3 py-1 text-xs font-medium text-slate-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
      >
        {collapsed ? (
          <>
            <ChevronUp className="w-3.5 h-3.5 text-emerald-400" />
            <span>Show Controls</span>
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5 text-emerald-400" />
            <span>Hide Controls</span>
          </>
        )}
      </button>

      {!collapsed && (
        <div className="pointer-events-auto w-full rounded-lg border border-emerald-500/25 bg-[#0b1115]/94 px-3.5 py-2 shadow-xl">
          <div className="flex flex-wrap lg:flex-nowrap items-center justify-center gap-x-3.5 gap-y-2">
            {/* 1. Display Mode Segmented Control */}
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-[11px] font-medium text-slate-400 whitespace-nowrap">
                Layer
              </span>
              <div className="flex items-center gap-1 rounded-md bg-[#11191f] p-0.5 border border-slate-800">
                {DISPLAY_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onChangeDisplayMode(m.id)}
                    className={`px-2 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      displayMode === m.id
                        ? 'bg-emerald-500/20 text-[#22ff66] border border-emerald-500/40'
                        : 'text-slate-300 hover:text-white border border-transparent'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 2. ±00.00 Contour Datum Scrubber */}
            <div className="flex items-center gap-2 w-[230px] shrink-0">
              <label
                htmlFor="datum-elevation-slider"
                className="text-[11px] font-medium text-slate-400 whitespace-nowrap"
              >
                Datum
              </label>
              <input
                id="datum-elevation-slider"
                type="range"
                min={-4}
                max={8}
                step={0.25}
                value={datumElevation}
                onChange={(e) => onChangeDatumElevation(Number(e.target.value))}
                className="cad-slider w-full"
              />
              <span
                className="font-mono-tabular text-xs font-semibold text-amber-300 w-16 text-right shrink-0"
                data-testid="datum-elevation-value"
              >
                {formatSignedElevation(datumElevation)}m
              </span>
              <button
                type="button"
                onClick={() => onChangeDatumElevation(0)}
                title="Reset contour datum to ±00.00m"
                aria-label="Reset datum to ±00.00"
                className="inline-flex items-center gap-1 rounded border border-slate-700/80 bg-[#121c22] px-2 py-1 text-[11px] font-mono-tabular text-slate-200 hover:border-emerald-500/50 hover:text-[#22ff66] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>±00.00</span>
              </button>
            </div>

            {/* 3. Geometric Vertex & Plane Toggles */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleVertices}
                aria-pressed={showVertices}
                className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  showVertices
                    ? 'bg-emerald-500/20 text-[#22ff66] border-emerald-500/40'
                    : 'bg-[#121c22] text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
              >
                Green Vertices
              </button>
              <button
                type="button"
                onClick={onToggleDatumPlane}
                aria-pressed={showDatumPlane}
                className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  showDatumPlane
                    ? 'bg-emerald-500/20 text-[#22ff66] border-emerald-500/40'
                    : 'bg-[#121c22] text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
              >
                ±00.00 Plane
              </button>
              <button
                type="button"
                onClick={onToggleVertexSnap}
                aria-pressed={vertexSnap}
                className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  vertexSnap
                    ? 'bg-emerald-500/20 text-[#22ff66] border-emerald-500/40'
                    : 'bg-[#121c22] text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
              >
                Snap
              </button>
            </div>

            {/* 4. Camera View Presets */}
            <div className="flex items-center gap-1">
              {CAMERA_VIEWS.map((cam) => (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => onSelectPreset(cam.id)}
                  className={`px-2 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activePreset === cam.id
                      ? 'bg-slate-200 text-slate-900 border-slate-200'
                      : 'bg-[#121c22] text-slate-300 border-slate-800 hover:text-white'
                  }`}
                >
                  {cam.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
