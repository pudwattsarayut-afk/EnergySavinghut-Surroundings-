import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  buildTerrainGridData,
  CameraPresetId,
  DisplayMode,
  extractContourSegments,
  findNearestVertex,
  PinnedSitePoint,
  SITE_BOUNDS,
  SITE_LANDMARKS,
  SitePointCoordinates,
  TERRAIN_SEGMENTS_X,
  TERRAIN_SEGMENTS_Z,
  terrainHeightAt,
  toSiteCoordinates,
} from '../terrain/siteData';
import { createSceneMaterials } from './materials';
import {
  createBlueprintSheetStructure,
  createDumpTruckStructure,
  createGreenRoverStructure,
  createSurveyPoleStructure,
  createTimberGantryStructure,
  createWatchtowerStructure,
  ProceduralStructureResult,
} from './models';

export interface ContourViewportProps {
  displayMode: DisplayMode;
  datumElevation: number;
  showVertices: boolean;
  showDatumPlane: boolean;
  vertexSnap: boolean;
  activePreset: CameraPresetId | null;
  presetTrigger: number;
  pinnedPoints: PinnedSitePoint[];
  onHoverCoords: (coords: SitePointCoordinates | null) => void;
  onPinPoint: (coords: SitePointCoordinates) => void;
  onSceneReady?: (stats: { totalVertices: number; terrainVertices: number }) => void;
  onPresetArrived?: () => void;
}

const CAMERA_PRESETS: Record<CameraPresetId, { pos: [number, number, number]; target: [number, number, number] }> = {
  overview: { pos: [21, 18.5, 25], target: [0, 1.4, 0.5] },
  top: { pos: [0, 40, 0.05], target: [0, 0, 0] },
  watchtower: { pos: [12.5, 9.2, 13.5], target: [5.5, 3.6, 5.6] },
  gantry: { pos: [20, 12.2, 2.2], target: [11.2, 6.2, -7.2] },
};

// Pre-allocated scratch vectors to avoid GC churn inside animation/interaction handlers
const _pointerNdc = new THREE.Vector2();
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _worldV3 = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  const probe = document.createElement('canvas');
  const gl = probe.getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

export function ContourViewport({
  displayMode,
  datumElevation,
  showVertices,
  showDatumPlane,
  vertexSnap,
  activePreset,
  presetTrigger,
  pinnedPoints,
  onHoverCoords,
  onPinPoint,
  onSceneReady,
  onPresetArrived,
}: ContourViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // Store latest props & callbacks in refs so React UI updates never tear down WebGL
  const propsRef = useRef({
    displayMode,
    datumElevation,
    showVertices,
    showDatumPlane,
    vertexSnap,
    onHoverCoords,
    onPinPoint,
    onSceneReady,
    onPresetArrived,
  });
  propsRef.current = {
    displayMode,
    datumElevation,
    showVertices,
    showDatumPlane,
    vertexSnap,
    onHoverCoords,
    onPinPoint,
    onSceneReady,
    onPresetArrived,
  };

  // Scene imperative controller ref for reacting to prop changes without recreating renderer
  const sceneCtrlRef = useRef<{
    updateVisualState: () => void;
    updateDatumElevation: (elev: number) => void;
    syncPins: (pins: PinnedSitePoint[]) => void;
    triggerCameraPreset: (preset: CameraPresetId) => void;
  } | null>(null);

  useEffect(() => {
    const mount = containerRef.current;
    if (!mount) return;
    const mountEl: HTMLDivElement = mount;

    const isSoftwareGl = detectSoftwareWebGL();
    mountEl.dataset.renderReady = 'false';
    const width = mount.clientWidth || window.innerWidth;
    const height = mount.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: isSoftwareGl,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgHex = 0x090e11;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, 0.0105);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.25, 220);
    camera.position.set(...CAMERA_PRESETS.overview.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.overview.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 6;
    controls.maxDistance = 68;
    controls.maxPolarAngle = Math.PI / 2 - 0.03;
    controls.update();

    // 3-Point Studio Lighting with warm/cool temperature contrast
    const hemiLight = new THREE.HemisphereLight(0x88ccff, 0x162228, 0.72);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.85);
    keyLight.position.set(18, 28, 16);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 80;
    const d = 26;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.65);
    rimLight.position.set(-22, 14, -18);
    scene.add(rimLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const materials = createSceneMaterials(maxAniso);

    // 1. Build Terrain Geometry + Wireframe + Green Vertex Cloud
    const gridData = buildTerrainGridData(SITE_BOUNDS, TERRAIN_SEGMENTS_X, TERRAIN_SEGMENTS_Z);
    const terrainGeo = new THREE.BufferGeometry();
    terrainGeo.setAttribute('position', new THREE.BufferAttribute(gridData.positions, 3));
    terrainGeo.setIndex(new THREE.BufferAttribute(gridData.indices, 1));
    terrainGeo.computeVertexNormals();

    const terrainMesh = new THREE.Mesh(terrainGeo, materials.terrainSolidWireBacking);
    terrainMesh.receiveShadow = true;
    terrainMesh.castShadow = true;
    terrainMesh.userData.label = 'Topographic Terrain';
    scene.add(terrainMesh);

    const terrainWireGeo = new THREE.WireframeGeometry(terrainGeo);
    const terrainWireSegments = new THREE.LineSegments(terrainWireGeo, materials.terrainWireMaterial);
    terrainWireSegments.position.y = 0.012;
    terrainWireSegments.renderOrder = 2;
    scene.add(terrainWireSegments);

    const terrainVertexCloud = new THREE.Points(terrainGeo, materials.greenVertexMaterial);
    terrainVertexCloud.position.y = 0.024;
    terrainVertexCloud.renderOrder = 4;
    scene.add(terrainVertexCloud);

    // Static elevation contour interval rings (-2, +2, +4, +6)
    const intervalLevels = [-2, 2, 4, 6];
    const intervalSegments: number[] = [];
    for (const lvl of intervalLevels) {
      const seg = extractContourSegments(gridData.cols, gridData.rows, gridData.positions, lvl, 0.03);
      for (let i = 0; i < seg.length; i++) intervalSegments.push(seg[i]);
    }
    const intervalContourGeo = new THREE.BufferGeometry();
    intervalContourGeo.setAttribute('position', new THREE.Float32BufferAttribute(intervalSegments, 3));
    const intervalContourLines = new THREE.LineSegments(
      intervalContourGeo,
      materials.contourIntervalLineMaterial
    );
    intervalContourLines.renderOrder = 3;
    scene.add(intervalContourLines);

    // 2. Build ±00.00 Contour Datum Layer Group
    const datumGroup = new THREE.Group();
    scene.add(datumGroup);

    const planeW = SITE_BOUNDS.maxX - SITE_BOUNDS.minX;
    const planeD = SITE_BOUNDS.maxZ - SITE_BOUNDS.minZ;
    const datumPlaneGeo = new THREE.PlaneGeometry(planeW, planeD);
    datumPlaneGeo.rotateX(-Math.PI / 2);
    const datumPlaneMesh = new THREE.Mesh(datumPlaneGeo, materials.datumPlaneMaterial);
    datumPlaneMesh.renderOrder = 1;
    datumGroup.add(datumPlaneMesh);

    // Major CAD coordinate grid lines + Green Vertices on ±00.00 datum intersections
    const datumGridVerts: number[] = [];
    const datumGridPoints: number[] = [];
    for (let x = SITE_BOUNDS.minX; x <= SITE_BOUNDS.maxX; x += 4) {
      datumGridVerts.push(x, 0.015, SITE_BOUNDS.minZ, x, 0.015, SITE_BOUNDS.maxZ);
    }
    for (let z = SITE_BOUNDS.minZ; z <= SITE_BOUNDS.maxZ; z += 4) {
      datumGridVerts.push(SITE_BOUNDS.minX, 0.015, z, SITE_BOUNDS.maxX, 0.015, z);
    }
    for (let x = SITE_BOUNDS.minX; x <= SITE_BOUNDS.maxX; x += 4) {
      for (let z = SITE_BOUNDS.minZ; z <= SITE_BOUNDS.maxZ; z += 4) {
        datumGridPoints.push(x, 0.02, z);
      }
    }
    const datumGridGeo = new THREE.BufferGeometry();
    datumGridGeo.setAttribute('position', new THREE.Float32BufferAttribute(datumGridVerts, 3));
    const datumGridLines = new THREE.LineSegments(datumGridGeo, materials.datumGridLineMaterial);
    datumGridLines.renderOrder = 2;
    datumGroup.add(datumGridLines);

    const datumPtsGeo = new THREE.BufferGeometry();
    datumPtsGeo.setAttribute('position', new THREE.Float32BufferAttribute(datumGridPoints, 3));
    const datumVertexCloud = new THREE.Points(datumPtsGeo, materials.datumVertexMaterial);
    datumVertexCloud.renderOrder = 4;
    datumGroup.add(datumVertexCloud);

    // Dynamic contour intersection polyline at current datum elevation (starts at ±00.00)
    const datumContourGeo = new THREE.BufferGeometry();
    const initialZeroContour = extractContourSegments(
      gridData.cols,
      gridData.rows,
      gridData.positions,
      0,
      0.04
    );
    datumContourGeo.setAttribute('position', new THREE.BufferAttribute(initialZeroContour, 3));
    const datumContourLines = new THREE.LineSegments(datumContourGeo, materials.datumContourLineMaterial);
    datumContourLines.renderOrder = 5;
    scene.add(datumContourLines);

    // 3. Build Composite Procedural Site Structures grounded flush on terrainHeightAt(x, z)
    const structures: ProceduralStructureResult[] = [];
    const raycastTargets: THREE.Object3D[] = [terrainMesh];

    const addLandmark = (specId: string, result: ProceduralStructureResult) => {
      const spec = SITE_LANDMARKS.find((s) => s.id === specId);
      if (!spec) return;
      const y = terrainHeightAt(spec.x, spec.z);
      result.group.position.set(spec.x, y, spec.z);
      result.group.rotation.y = spec.rotationY;
      scene.add(result.group);
      structures.push(result);
      raycastTargets.push(...result.solidMeshes);
    };

    addLandmark('watchtower', createWatchtowerStructure(materials, 'Watchtower Beacon'));
    addLandmark('gantry', createTimberGantryStructure(materials, 'Timber Gantry Frame'));
    addLandmark('rover', createGreenRoverStructure(materials, '4x4 Survey Rover'));
    addLandmark('dump-truck-east', createDumpTruckStructure(materials, 'Yellow Quarry Loader', 0xeab308));
    addLandmark('truck-center', createDumpTruckStructure(materials, 'Central Field Rig', 0x2563eb));
    addLandmark('truck-west', createDumpTruckStructure(materials, 'West Terrace Carrier', 0xb91c1c, 0x16a34a));
    addLandmark('blueprint', createBlueprintSheetStructure(materials, 'Site Survey Plan Sheet'));
    addLandmark('survey-pole', createSurveyPoleStructure(materials, 'Range Survey Pole'));

    // Combine all world-space vertices (terrain + structures + datum) for real-time Vertex Snapping
    scene.updateMatrixWorld(true);
    const combinedWorldVerts: number[] = [];
    for (let i = 0; i < gridData.positions.length; i++) {
      combinedWorldVerts.push(gridData.positions[i]);
    }
    let structureVertexCount = 0;
    for (const s of structures) {
      const posAttr = s.vertexCloud.geometry.attributes.position;
      structureVertexCount += posAttr.count;
      for (let i = 0; i < posAttr.count; i++) {
        _worldV3.fromBufferAttribute(posAttr, i).applyMatrix4(s.group.matrixWorld);
        combinedWorldVerts.push(_worldV3.x, _worldV3.y, _worldV3.z);
      }
    }
    const allSnappableVertices = new Float32Array(combinedWorldVerts);

    const terrainVertexCount = gridData.cols * gridData.rows;
    propsRef.current.onSceneReady?.({
      terrainVertices: terrainVertexCount,
      totalVertices: terrainVertexCount + structureVertexCount,
    });

    // 4. Real-Time Hover Reticle + Plumb-Line to ±00.00 Datum Plane
    const hoverGroup = new THREE.Group();
    hoverGroup.visible = false;
    scene.add(hoverGroup);

    const hoverRingGeo = new THREE.RingGeometry(0.24, 0.36, 20);
    hoverRingGeo.rotateX(-Math.PI / 2);
    const hoverRingMat = new THREE.MeshBasicMaterial({
      color: 0x22ff66,
      side: THREE.DoubleSide,
      depthTest: false,
    });
    const hoverRing = new THREE.Mesh(hoverRingGeo, hoverRingMat);
    hoverRing.renderOrder = 10;

    const hoverDotGeo = new THREE.SphereGeometry(0.11, 10, 10);
    const hoverDotMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, depthTest: false });
    const hoverDot = new THREE.Mesh(hoverDotGeo, hoverDotMat);
    hoverDot.renderOrder = 11;

    const plumbGeo = new THREE.BufferGeometry();
    plumbGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3));
    const plumbMat = new THREE.LineBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.9,
      depthTest: false,
    });
    const plumbLine = new THREE.Line(plumbGeo, plumbMat);
    plumbLine.renderOrder = 10;

    const datumFootGeo = new THREE.RingGeometry(0.14, 0.22, 16);
    datumFootGeo.rotateX(-Math.PI / 2);
    const datumFootMesh = new THREE.Mesh(datumFootGeo, hoverDotMat);
    datumFootMesh.renderOrder = 10;

    hoverGroup.add(hoverRing, hoverDot, plumbLine, datumFootMesh);

    // 5. Pinned Survey Stake Markers Group
    const pinsGroup = new THREE.Group();
    scene.add(pinsGroup);
    const pinPoleGeo = new THREE.CylinderGeometry(0.035, 0.035, 1.35, 8);
    const pinHeadGeo = new THREE.OctahedronGeometry(0.16, 0);
    const pinBaseGeo = new THREE.RingGeometry(0.2, 0.28, 16);
    pinBaseGeo.rotateX(-Math.PI / 2);
    const pinMat = new THREE.MeshBasicMaterial({ color: 0x22ff66 });
    const pinAccentMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

    // Coalesced Rendering + Animation Transition State
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastTransitionTime = performance.now();
    let activePresetTarget: { pos: THREE.Vector3; target: THREE.Vector3 } | null = null;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTransitionTime) / 1000));
        lastTransitionTime = now;

        let needsMoreFrames = false;

        if (activePresetTarget) {
          const alpha = isSoftwareGl ? 1 : 1 - Math.exp(-7 * dt);
          camera.position.lerp(activePresetTarget.pos, alpha);
          controls.target.lerp(activePresetTarget.target, alpha);
          if (
            camera.position.distanceToSquared(activePresetTarget.pos) < 0.015 &&
            controls.target.distanceToSquared(activePresetTarget.target) < 0.015
          ) {
            camera.position.copy(activePresetTarget.pos);
            controls.target.copy(activePresetTarget.target);
            activePresetTarget = null;
            propsRef.current.onPresetArrived?.();
          } else {
            needsMoreFrames = true;
          }
        }

        const didDamp = controls.update();
        if (didDamp && !isSoftwareGl) {
          needsMoreFrames = true;
        }

        renderer.render(scene, camera);
        mountEl.dataset.renderReady = 'true';

        const done = () => {
          renderBusy = false;
          if (renderDirty || needsMoreFrames) {
            requestRender();
          }
        };

        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    // Cancel scripted camera presets when user starts manual OrbitControls
    const handleControlsStart = () => {
      activePresetTarget = null;
    };
    const handleControlsChange = () => {
      requestRender();
    };
    controls.addEventListener('start', handleControlsStart);
    controls.addEventListener('change', handleControlsChange);

    // Imperative state synchronization helpers
    const updateVisualState = () => {
      const { displayMode: mode, showVertices: verts, showDatumPlane: plane } = propsRef.current;

      if (mode === 'wireframe') {
        terrainMesh.visible = true;
        terrainMesh.material = materials.terrainSolidWireBacking;
        terrainWireSegments.visible = true;
        intervalContourLines.visible = true;
        structures.forEach((s) => {
          s.solidMeshes.forEach((m) => (m.visible = true));
          s.wireGroup.visible = true;
          s.vertexCloud.visible = verts;
        });
      } else if (mode === 'contour') {
        terrainMesh.visible = false;
        terrainWireSegments.visible = true;
        intervalContourLines.visible = true;
        structures.forEach((s) => {
          s.solidMeshes.forEach((m) => (m.visible = false));
          s.wireGroup.visible = true;
          s.vertexCloud.visible = verts;
        });
      } else {
        // Hybrid: sculpted physical diorama surface + green wireframe + point green vertices
        terrainMesh.visible = true;
        terrainMesh.material = materials.terrainHybridSurface;
        terrainWireSegments.visible = true;
        intervalContourLines.visible = true;
        structures.forEach((s) => {
          s.solidMeshes.forEach((m) => (m.visible = true));
          s.wireGroup.visible = true;
          s.vertexCloud.visible = verts;
        });
      }

      terrainVertexCloud.visible = verts;
      datumGroup.visible = plane;
      datumVertexCloud.visible = plane && verts;
      datumContourLines.visible = true;
      requestRender();
    };

    const updateDatumElevation = (elev: number) => {
      datumGroup.position.y = elev;
      const segs = extractContourSegments(
        gridData.cols,
        gridData.rows,
        gridData.positions,
        elev,
        0.04
      );
      datumContourGeo.setAttribute('position', new THREE.BufferAttribute(segs, 3));
      datumContourGeo.computeBoundingSphere();
      requestRender();
    };

    const syncPins = (pins: PinnedSitePoint[]) => {
      while (pinsGroup.children.length > 0) {
        pinsGroup.remove(pinsGroup.children[0]);
      }
      for (const pin of pins) {
        const marker = new THREE.Group();
        marker.position.set(pin.x, pin.y, pin.z);

        const base = new THREE.Mesh(pinBaseGeo, pinMat);
        base.position.y = 0.03;

        const pole = new THREE.Mesh(pinPoleGeo, pinMat);
        pole.position.y = 0.68;

        const head = new THREE.Mesh(pinHeadGeo, pinAccentMat);
        head.position.y = 1.44;

        marker.add(base, pole, head);
        pinsGroup.add(marker);
      }
      requestRender();
    };

    const triggerCameraPreset = (preset: CameraPresetId) => {
      const p = CAMERA_PRESETS[preset];
      _targetPos.set(...p.pos);
      _targetLook.set(...p.target);
      activePresetTarget = {
        pos: _targetPos.clone(),
        target: _targetLook.clone(),
      };
      lastTransitionTime = performance.now();
      requestRender();
    };

    sceneCtrlRef.current = {
      updateVisualState,
      updateDatumElevation,
      syncPins,
      triggerCameraPreset,
    };

    // Raycasting for real-time site coordinates & click-to-pin
    const raycaster = new THREE.Raycaster();
    let lastRaycastMs = 0;
    let pointerDownXY = { x: 0, y: 0 };
    let lastHoverCoords: SitePointCoordinates | null = null;

    const computeHitCoords = (clientX: number, clientY: number): SitePointCoordinates | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(_pointerNdc, camera);
      const hits = raycaster.intersectObjects(raycastTargets, false);
      if (hits.length === 0) return null;

      const hit = hits[0];
      const hitLabel = (hit.object.userData.label as string) || 'Terrain Surface';

      if (propsRef.current.vertexSnap) {
        const snapped = findNearestVertex(hit.point, allSnappableVertices, 0.85);
        if (snapped) {
          return toSiteCoordinates(snapped, snapped.index, hitLabel);
        }
      }
      return toSiteCoordinates(hit.point, null, hitLabel);
    };

    const updateHoverVisual = (coords: SitePointCoordinates | null) => {
      if (!coords) {
        if (hoverGroup.visible) {
          hoverGroup.visible = false;
          requestRender();
        }
        return;
      }

      hoverGroup.visible = true;
      hoverRing.position.set(coords.x, coords.y + 0.04, coords.z);
      hoverDot.position.set(coords.x, coords.y + 0.06, coords.z);

      const datumY = propsRef.current.datumElevation;
      datumFootMesh.position.set(coords.x, datumY + 0.02, coords.z);

      const plumbPos = plumbGeo.attributes.position as THREE.BufferAttribute;
      plumbPos.setXYZ(0, coords.x, coords.y, coords.z);
      plumbPos.setXYZ(1, coords.x, datumY, coords.z);
      plumbPos.needsUpdate = true;
      plumbGeo.computeBoundingSphere();
      requestRender();
    };

    const handlePointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastRaycastMs < 40) return;
      lastRaycastMs = now;

      const coords = computeHitCoords(e.clientX, e.clientY);
      lastHoverCoords = coords;
      updateHoverVisual(coords);
      propsRef.current.onHoverCoords(coords);
    };

    const handlePointerLeave = () => {
      lastHoverCoords = null;
      updateHoverVisual(null);
      propsRef.current.onHoverCoords(null);
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownXY = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const dx = e.clientX - pointerDownXY.x;
      const dy = e.clientY - pointerDownXY.y;
      if (dx * dx + dy * dy > 25) return; // Dragged orbit, ignore pin

      const coords = computeHitCoords(e.clientX, e.clientY) ?? lastHoverCoords;
      if (coords) {
        updateHoverVisual(coords);
        propsRef.current.onHoverCoords(coords);
        propsRef.current.onPinPoint(coords);
      }
    };

    const handleResize = () => {
      mountEl.dataset.renderReady = 'false';
      const w = mountEl.clientWidth || window.innerWidth;
      const h = mountEl.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };

    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerleave', handlePointerLeave);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    window.addEventListener('resize', handleResize);

    // Apply initial visual state and pre-warm shaders on GPU
    updateVisualState();
    updateDatumElevation(propsRef.current.datumElevation);
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);

      controls.removeEventListener('start', handleControlsStart);
      controls.removeEventListener('change', handleControlsChange);
      controls.dispose();

      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerleave', handlePointerLeave);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      window.removeEventListener('resize', handleResize);

      structures.forEach((s) => s.dispose());
      terrainGeo.dispose();
      terrainWireGeo.dispose();
      intervalContourGeo.dispose();
      datumPlaneGeo.dispose();
      datumGridGeo.dispose();
      datumPtsGeo.dispose();
      datumContourGeo.dispose();
      hoverRingGeo.dispose();
      hoverRingMat.dispose();
      hoverDotGeo.dispose();
      hoverDotMat.dispose();
      plumbGeo.dispose();
      plumbMat.dispose();
      datumFootGeo.dispose();
      pinPoleGeo.dispose();
      pinHeadGeo.dispose();
      pinBaseGeo.dispose();
      pinMat.dispose();
      pinAccentMat.dispose();
      envTarget.dispose();
      materials.dispose();

      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
      sceneCtrlRef.current = null;
    };
  }, []);

  useEffect(() => {
    sceneCtrlRef.current?.updateVisualState();
  }, [displayMode, showVertices, showDatumPlane]);

  useEffect(() => {
    sceneCtrlRef.current?.updateDatumElevation(datumElevation);
  }, [datumElevation]);

  useEffect(() => {
    sceneCtrlRef.current?.syncPins(pinnedPoints);
  }, [pinnedPoints]);

  useEffect(() => {
    if (activePreset && presetTrigger > 0) {
      sceneCtrlRef.current?.triggerCameraPreset(activePreset);
    }
  }, [activePreset, presetTrigger]);

  return (
    <div
      ref={containerRef}
      data-testid="contour-canvas-mount"
      className="fixed inset-0 w-screen h-screen cursor-crosshair"
    />
  );
}
