import { useCallback, useEffect, useState } from 'react';
import { ControlDock } from './components/ControlDock';
import { CoordinateHUD } from './components/CoordinateHUD';
import { ContourViewport } from './scene/ContourViewport';
import {
  CameraPresetId,
  DisplayMode,
  PinnedSitePoint,
  SitePointCoordinates,
} from './terrain/siteData';

export default function App() {
  const [displayMode, setDisplayMode] = useState<DisplayMode>('wireframe');
  const [datumElevation, setDatumElevation] = useState<number>(0);
  const [showVertices, setShowVertices] = useState<boolean>(true);
  const [showDatumPlane, setShowDatumPlane] = useState<boolean>(true);
  const [vertexSnap, setVertexSnap] = useState<boolean>(true);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);

  const [activePreset, setActivePreset] = useState<CameraPresetId | null>('overview');
  const [presetTrigger, setPresetTrigger] = useState<number>(0);

  const [hoverCoords, setHoverCoords] = useState<SitePointCoordinates | null>(null);
  const [pinnedPoints, setPinnedPoints] = useState<PinnedSitePoint[]>([]);
  const [showPinsPanel, setShowPinsPanel] = useState<boolean>(false);
  const [showReferencePhoto, setShowReferencePhoto] = useState<boolean>(false);
  const [totalVertices, setTotalVertices] = useState<number>(0);

  const handleSceneReady = useCallback(
    (stats: { totalVertices: number; terrainVertices: number }) => {
      setTotalVertices(stats.totalVertices);
    },
    []
  );

  const handlePinPoint = useCallback((coords: SitePointCoordinates) => {
    setPinnedPoints((prev) => {
      const nextNum = prev.length + 1;
      const newPin: PinnedSitePoint = {
        ...coords,
        id: `pin-${Date.now()}-${nextNum}`,
        label: `PT-${String(nextNum).padStart(2, '0')}`,
      };
      return [...prev, newPin];
    });
  }, []);

  const handleRemovePin = useCallback((id: string) => {
    setPinnedPoints((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const handleClearPins = useCallback(() => {
    setPinnedPoints([]);
  }, []);

  const handleSelectPreset = useCallback((preset: CameraPresetId) => {
    setActivePreset(preset);
    setPresetTrigger((n) => n + 1);
  }, []);

  const handlePresetArrived = useCallback(() => {
    // Keep visual indicator synced
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((c) => !c);
      } else if (e.key === 'r' || e.key === 'R') {
        setDatumElevation(0);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <main
      className="relative w-screen h-screen overflow-hidden bg-[#090e11]"
      data-display-mode={displayMode}
      data-datum-elevation={datumElevation.toFixed(2)}
      data-vertex-count={totalVertices}
      data-pin-count={pinnedPoints.length}
      data-show-vertices={String(showVertices)}
    >
      <ContourViewport
        displayMode={displayMode}
        datumElevation={datumElevation}
        showVertices={showVertices}
        showDatumPlane={showDatumPlane}
        vertexSnap={vertexSnap}
        activePreset={activePreset}
        presetTrigger={presetTrigger}
        pinnedPoints={pinnedPoints}
        onHoverCoords={setHoverCoords}
        onPinPoint={handlePinPoint}
        onSceneReady={handleSceneReady}
        onPresetArrived={handlePresetArrived}
      />

      <CoordinateHUD
        hoverCoords={hoverCoords}
        datumElevation={datumElevation}
        vertexSnap={vertexSnap}
        totalVertices={totalVertices}
        pinnedPoints={pinnedPoints}
        showPinsPanel={showPinsPanel}
        onTogglePinsPanel={() => setShowPinsPanel((v) => !v)}
        onRemovePin={handleRemovePin}
        onClearPins={handleClearPins}
        showReferencePhoto={showReferencePhoto}
        onToggleReferencePhoto={() => setShowReferencePhoto((v) => !v)}
      />

      <ControlDock
        collapsed={dockCollapsed}
        onToggleCollapsed={() => setDockCollapsed((c) => !c)}
        displayMode={displayMode}
        onChangeDisplayMode={setDisplayMode}
        datumElevation={datumElevation}
        onChangeDatumElevation={setDatumElevation}
        showVertices={showVertices}
        onToggleVertices={() => setShowVertices((v) => !v)}
        showDatumPlane={showDatumPlane}
        onToggleDatumPlane={() => setShowDatumPlane((v) => !v)}
        vertexSnap={vertexSnap}
        onToggleVertexSnap={() => setVertexSnap((v) => !v)}
        activePreset={activePreset}
        onSelectPreset={handleSelectPreset}
      />
    </main>
  );
}
