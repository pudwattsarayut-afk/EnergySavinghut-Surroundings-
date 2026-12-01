import * as THREE from 'three';
import { SceneMaterialBundle } from './materials';

export interface ProceduralStructureResult {
  group: THREE.Group;
  solidMeshes: THREE.Mesh[];
  wireGroup: THREE.Group;
  vertexCloud: THREE.Points;
  dispose: () => void;
}

const _v3 = new THREE.Vector3();

/**
 * Extracts unique geometric vertices across all solid meshes in a composite Group
 * and builds both a crisp WireframeGeometry overlay and a Point-Green vertex cloud.
 */
function buildWireAndVertexLayers(
  group: THREE.Group,
  solidMeshes: THREE.Mesh[],
  wireMaterial: THREE.LineBasicMaterial,
  pointMaterial: THREE.PointsMaterial
): { wireGroup: THREE.Group; vertexCloud: THREE.Points; geometriesToDispose: THREE.BufferGeometry[] } {
  const wireGroup = new THREE.Group();
  const geometriesToDispose: THREE.BufferGeometry[] = [];
  const uniqueVertexCoords: number[] = [];
  const seen = new Set<string>();

  group.updateMatrixWorld(true);

  for (const mesh of solidMeshes) {
    if (mesh.userData.skipWireframe) continue;

    // Wireframe edges matched to mesh transform
    const wireGeo = new THREE.WireframeGeometry(mesh.geometry);
    geometriesToDispose.push(wireGeo);
    const wireSegments = new THREE.LineSegments(wireGeo, wireMaterial);
    wireSegments.position.copy(mesh.position);
    wireSegments.rotation.copy(mesh.rotation);
    wireSegments.scale.copy(mesh.scale);
    wireSegments.renderOrder = 2;
    wireGroup.add(wireSegments);

    // Collect every vertex in group-local coordinates
    const pos = mesh.geometry.attributes.position;
    mesh.updateMatrix();
    for (let i = 0; i < pos.count; i++) {
      _v3.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrix);
      const key = `${_v3.x.toFixed(3)},${_v3.y.toFixed(3)},${_v3.z.toFixed(3)}`;
      if (!seen.has(key)) {
        seen.add(key);
        uniqueVertexCoords.push(_v3.x, _v3.y, _v3.z);
      }
    }
  }

  const ptsGeo = new THREE.BufferGeometry();
  ptsGeo.setAttribute('position', new THREE.Float32BufferAttribute(uniqueVertexCoords, 3));
  geometriesToDispose.push(ptsGeo);

  const vertexCloud = new THREE.Points(ptsGeo, pointMaterial);
  vertexCloud.renderOrder = 4;

  return { wireGroup, vertexCloud, geometriesToDispose };
}

function addContactShadow(
  group: THREE.Group,
  radius: number,
  shadowMaterial: THREE.MeshBasicMaterial,
  disposables: THREE.BufferGeometry[]
) {
  const geo = new THREE.CircleGeometry(radius, 24);
  disposables.push(geo);
  const shadow = new THREE.Mesh(geo, shadowMaterial);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  shadow.userData.skipWireframe = true;
  group.add(shadow);
}

/**
 * 1. White Watchtower / Lighthouse Beacon (front-center-right landmark in reference photo)
 *    Composite 8-part procedural LatheGeometry + octagonal column + cupola + blue finial.
 */
export function createWatchtowerStructure(
  materials: SceneMaterialBundle,
  label: string
): ProceduralStructureResult {
  const group = new THREE.Group();
  group.name = label;
  const disposables: (THREE.BufferGeometry | THREE.Material)[] = [];
  const solidMeshes: THREE.Mesh[] = [];

  addContactShadow(group, 1.45, materials.contactShadowMaterial, disposables as THREE.BufferGeometry[]);

  const chalkMat = new THREE.MeshStandardMaterial({
    color: 0xe6e4dc,
    roughness: 0.78,
    metalness: 0.05,
    flatShading: true,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x9aa4a0,
    roughness: 0.42,
    metalness: 0.35,
  });
  const blueCapMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    roughness: 0.32,
    metalness: 0.15,
  });
  disposables.push(chalkMat, trimMat, blueCapMat);

  // Part 1: Stepped octagonal plinth base
  const plinthGeo = new THREE.CylinderGeometry(0.95, 1.08, 0.28, 8);
  const plinth = new THREE.Mesh(plinthGeo, trimMat);
  plinth.position.y = 0.14;
  plinth.castShadow = true;
  plinth.receiveShadow = true;

  // Part 2: Tapered fluted tower shaft (LatheGeometry)
  const shaftProfile = [
    new THREE.Vector2(0.76, 0.28),
    new THREE.Vector2(0.72, 1.2),
    new THREE.Vector2(0.64, 2.3),
    new THREE.Vector2(0.58, 3.35),
    new THREE.Vector2(0.84, 3.6),
    new THREE.Vector2(0.84, 3.85),
    new THREE.Vector2(0.56, 3.9),
  ];
  const shaftGeo = new THREE.LatheGeometry(shaftProfile, 10);
  const shaft = new THREE.Mesh(shaftGeo, chalkMat);
  shaft.castShadow = true;
  shaft.receiveShadow = true;

  // Part 3: Mid-shaft structural collar ring
  const collarGeo = new THREE.CylinderGeometry(0.74, 0.74, 0.14, 10);
  const collar = new THREE.Mesh(collarGeo, trimMat);
  collar.position.y = 1.9;

  // Part 4: Upper gallery deck
  const galleryGeo = new THREE.CylinderGeometry(0.94, 0.88, 0.18, 10);
  const gallery = new THREE.Mesh(galleryGeo, chalkMat);
  gallery.position.y = 3.74;

  // Part 5: Lantern room / cupola housing
  const cupolaGeo = new THREE.CylinderGeometry(0.52, 0.56, 0.55, 8);
  const cupola = new THREE.Mesh(cupolaGeo, chalkMat);
  cupola.position.y = 4.1;

  // Part 6: Chamfered observation crown
  const crownGeo = new THREE.CylinderGeometry(0.28, 0.62, 0.34, 8);
  const crown = new THREE.Mesh(crownGeo, trimMat);
  crown.position.y = 4.54;

  // Part 7 & 8: Blue architectural finial & mast matching photo
  const blueBlockGeo = new THREE.BoxGeometry(0.42, 0.34, 0.42);
  const blueBlock = new THREE.Mesh(blueBlockGeo, blueCapMat);
  blueBlock.position.y = 4.86;

  const mastGeo = new THREE.CylinderGeometry(0.035, 0.05, 0.45, 6);
  const mast = new THREE.Mesh(mastGeo, trimMat);
  mast.position.y = 5.22;

  disposables.push(plinthGeo, shaftGeo, collarGeo, galleryGeo, cupolaGeo, crownGeo, blueBlockGeo, mastGeo);
  solidMeshes.push(plinth, shaft, collar, gallery, cupola, crown, blueBlock, mast);
  solidMeshes.forEach((m) => {
    m.userData.label = label;
    group.add(m);
  });

  const { wireGroup, vertexCloud, geometriesToDispose } = buildWireAndVertexLayers(
    group,
    solidMeshes,
    materials.structureWireMaterial,
    materials.greenVertexMaterial
  );
  disposables.push(...geometriesToDispose);
  group.add(wireGroup, vertexCloud);

  return {
    group,
    solidMeshes,
    wireGroup,
    vertexCloud,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

/**
 * 2. Wooden Timber Gantry / Scaffold Frame (back-right terrace in reference photo)
 *    Composite 9-part structural frame with corner posts, crossbeams, diagonal braces, and hoist block.
 */
export function createTimberGantryStructure(
  materials: SceneMaterialBundle,
  label: string
): ProceduralStructureResult {
  const group = new THREE.Group();
  group.name = label;
  const disposables: (THREE.BufferGeometry | THREE.Material)[] = [];
  const solidMeshes: THREE.Mesh[] = [];

  addContactShadow(group, 2.5, materials.contactShadowMaterial, disposables as THREE.BufferGeometry[]);

  const timberMat = new THREE.MeshStandardMaterial({
    color: 0xa47c48,
    roughness: 0.85,
    metalness: 0.04,
  });
  const bracketMat = new THREE.MeshStandardMaterial({
    color: 0x3b444b,
    roughness: 0.36,
    metalness: 0.72,
  });
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0xd1cfc9,
    roughness: 0.65,
    metalness: 0.12,
  });
  disposables.push(timberMat, bracketMat, deckMat);

  const postGeo = new THREE.BoxGeometry(0.18, 2.8, 0.18);
  const beamXGeo = new THREE.BoxGeometry(3.4, 0.18, 0.2);
  const beamZGeo = new THREE.BoxGeometry(0.18, 0.18, 2.5);
  const braceGeo = new THREE.BoxGeometry(0.12, 1.4, 0.12);
  const deckGeo = new THREE.BoxGeometry(2.6, 0.14, 1.8);
  const hoistGeo = new THREE.BoxGeometry(0.45, 0.36, 0.45);
  disposables.push(postGeo, beamXGeo, beamZGeo, braceGeo, deckGeo, hoistGeo);

  // 4 corner posts
  const postOffsets: [number, number][] = [
    [-1.4, -1.0],
    [1.4, -1.0],
    [-1.4, 1.0],
    [1.4, 1.0],
  ];
  for (const [px, pz] of postOffsets) {
    const post = new THREE.Mesh(postGeo, timberMat);
    post.position.set(px, 1.4, pz);
    post.castShadow = true;
    solidMeshes.push(post);
  }

  // Top crossbeams & side rails
  const topBeamFront = new THREE.Mesh(beamXGeo, timberMat);
  topBeamFront.position.set(0, 2.75, 1.0);
  const topBeamBack = new THREE.Mesh(beamXGeo, timberMat);
  topBeamBack.position.set(0, 2.75, -1.0);
  const railLeft = new THREE.Mesh(beamZGeo, timberMat);
  railLeft.position.set(-1.4, 2.65, 0);
  const railRight = new THREE.Mesh(beamZGeo, timberMat);
  railRight.position.set(1.4, 2.65, 0);

  // Diagonal bracing & suspended white platform deck matching photo
  const braceA = new THREE.Mesh(braceGeo, timberMat);
  braceA.position.set(-1.05, 2.15, 1.0);
  braceA.rotation.z = -Math.PI / 4;
  const braceB = new THREE.Mesh(braceGeo, timberMat);
  braceB.position.set(1.05, 2.15, 1.0);
  braceB.rotation.z = Math.PI / 4;

  const platform = new THREE.Mesh(deckGeo, deckMat);
  platform.position.set(0, 0.85, 0);
  platform.castShadow = true;

  const hoist = new THREE.Mesh(hoistGeo, bracketMat);
  hoist.position.set(0.25, 2.45, 0);

  solidMeshes.push(topBeamFront, topBeamBack, railLeft, railRight, braceA, braceB, platform, hoist);
  solidMeshes.forEach((m) => {
    m.userData.label = label;
    group.add(m);
  });

  const { wireGroup, vertexCloud, geometriesToDispose } = buildWireAndVertexLayers(
    group,
    solidMeshes,
    materials.structureWireMaterial,
    materials.greenVertexMaterial
  );
  disposables.push(...geometriesToDispose);
  group.add(wireGroup, vertexCloud);

  return {
    group,
    solidMeshes,
    wireGroup,
    vertexCloud,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

/**
 * 3. Oversized Green-Wheeled 4x4 Survey Rover (back-left ridge in reference photo)
 *    Composite 10-part vehicle with extruded chassis, cab, sensor dome, and 4 large green wheels.
 */
export function createGreenRoverStructure(
  materials: SceneMaterialBundle,
  label: string
): ProceduralStructureResult {
  const group = new THREE.Group();
  group.name = label;
  const disposables: (THREE.BufferGeometry | THREE.Material)[] = [];
  const solidMeshes: THREE.Mesh[] = [];

  addContactShadow(group, 1.85, materials.contactShadowMaterial, disposables as THREE.BufferGeometry[]);

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x1e262c,
    roughness: 0.65,
    metalness: 0.35,
  });
  const wheelMat = new THREE.MeshStandardMaterial({
    color: 0x16a34a,
    roughness: 0.42,
    metalness: 0.15,
  });
  const hubMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.25,
    metalness: 0.8,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.15,
    metalness: 0.1,
  });
  disposables.push(hullMat, wheelMat, hubMat, visorMat);

  // Chassis
  const chassisGeo = new THREE.BoxGeometry(2.1, 0.42, 1.25);
  const chassis = new THREE.Mesh(chassisGeo, hullMat);
  chassis.position.set(0, 0.68, 0);
  chassis.castShadow = true;

  // Cab & hood
  const cabGeo = new THREE.BoxGeometry(1.05, 0.46, 1.05);
  const cab = new THREE.Mesh(cabGeo, hullMat);
  cab.position.set(-0.2, 1.08, 0);

  const visorGeo = new THREE.BoxGeometry(0.18, 0.3, 0.92);
  const visor = new THREE.Mesh(visorGeo, visorMat);
  visor.position.set(0.32, 1.08, 0);

  const domeGeo = new THREE.CylinderGeometry(0.22, 0.28, 0.22, 8);
  const dome = new THREE.Mesh(domeGeo, hubMat);
  dome.position.set(-0.2, 1.42, 0);

  const wheelGeo = new THREE.CylinderGeometry(0.58, 0.58, 0.42, 14);
  wheelGeo.rotateX(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.46, 8);
  hubGeo.rotateX(Math.PI / 2);

  disposables.push(chassisGeo, cabGeo, visorGeo, domeGeo, wheelGeo, hubGeo);
  solidMeshes.push(chassis, cab, visor, dome);

  const wheelCoords: [number, number][] = [
    [-0.78, -0.78],
    [0.78, -0.78],
    [-0.78, 0.78],
    [0.78, 0.78],
  ];
  for (const [wx, wz] of wheelCoords) {
    const tire = new THREE.Mesh(wheelGeo, wheelMat);
    tire.position.set(wx, 0.58, wz);
    tire.castShadow = true;
    const hub = new THREE.Mesh(hubGeo, hubMat);
    hub.position.set(wx, 0.58, wz);
    solidMeshes.push(tire, hub);
  }

  solidMeshes.forEach((m) => {
    m.userData.label = label;
    group.add(m);
  });

  const { wireGroup, vertexCloud, geometriesToDispose } = buildWireAndVertexLayers(
    group,
    solidMeshes,
    materials.structureWireMaterial,
    materials.greenVertexMaterial
  );
  disposables.push(...geometriesToDispose);
  group.add(wireGroup, vertexCloud);

  return {
    group,
    solidMeshes,
    wireGroup,
    vertexCloud,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

/**
 * 4. Compact Quarry Dump Truck / Service Rig (7-part composite model)
 */
export function createDumpTruckStructure(
  materials: SceneMaterialBundle,
  label: string,
  bodyHex: number,
  tireHex = 0x1f2937
): ProceduralStructureResult {
  const group = new THREE.Group();
  group.name = label;
  const disposables: (THREE.BufferGeometry | THREE.Material)[] = [];
  const solidMeshes: THREE.Mesh[] = [];

  addContactShadow(group, 1.15, materials.contactShadowMaterial, disposables as THREE.BufferGeometry[]);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyHex,
    roughness: 0.45,
    metalness: 0.22,
  });
  const chassisMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.72,
    metalness: 0.4,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: tireHex,
    roughness: 0.85,
    metalness: 0.05,
  });
  disposables.push(bodyMat, chassisMat, tireMat);

  const frameGeo = new THREE.BoxGeometry(1.45, 0.22, 0.76);
  const frame = new THREE.Mesh(frameGeo, chassisMat);
  frame.position.set(0, 0.34, 0);

  const cabGeo = new THREE.BoxGeometry(0.5, 0.45, 0.72);
  const cab = new THREE.Mesh(cabGeo, chassisMat);
  cab.position.set(0.45, 0.65, 0);

  const bedGeo = new THREE.BoxGeometry(0.85, 0.44, 0.82);
  const bed = new THREE.Mesh(bedGeo, bodyMat);
  bed.position.set(-0.26, 0.68, 0);
  bed.rotation.z = 0.1;

  const wheelGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.2, 10);
  wheelGeo.rotateX(Math.PI / 2);

  disposables.push(frameGeo, cabGeo, bedGeo, wheelGeo);
  solidMeshes.push(frame, cab, bed);

  const wheelPos: [number, number][] = [
    [-0.44, -0.44],
    [0.44, -0.44],
    [-0.44, 0.44],
    [0.44, 0.44],
  ];
  for (const [wx, wz] of wheelPos) {
    const wheel = new THREE.Mesh(wheelGeo, tireMat);
    wheel.position.set(wx, 0.26, wz);
    solidMeshes.push(wheel);
  }

  solidMeshes.forEach((m) => {
    m.userData.label = label;
    group.add(m);
  });

  const { wireGroup, vertexCloud, geometriesToDispose } = buildWireAndVertexLayers(
    group,
    solidMeshes,
    materials.structureWireMaterial,
    materials.greenVertexMaterial
  );
  disposables.push(...geometriesToDispose);
  group.add(wireGroup, vertexCloud);

  return {
    group,
    solidMeshes,
    wireGroup,
    vertexCloud,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

/**
 * 5. Foreground Architectural Blueprint Sheet resting across central mounds
 */
export function createBlueprintSheetStructure(
  materials: SceneMaterialBundle,
  label: string
): ProceduralStructureResult {
  const group = new THREE.Group();
  group.name = label;
  const disposables: (THREE.BufferGeometry | THREE.Material)[] = [];
  const solidMeshes: THREE.Mesh[] = [];

  const sheetMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: materials.blueprintTexture,
    roughness: 0.88,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const pegMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.32,
    metalness: 0.78,
  });
  disposables.push(sheetMat, pegMat);

  const sheetGeo = new THREE.BoxGeometry(8.2, 0.06, 5.2, 8, 1, 6);
  const sheet = new THREE.Mesh(sheetGeo, sheetMat);
  sheet.position.set(0, 0.28, 0);
  sheet.rotation.x = 0.09;
  sheet.receiveShadow = true;

  const pegGeo = new THREE.CylinderGeometry(0.06, 0.04, 0.42, 6);
  disposables.push(sheetGeo, pegGeo);
  solidMeshes.push(sheet);

  const pegCoords: [number, number][] = [
    [-3.8, -2.2],
    [3.8, -2.2],
    [-3.8, 2.2],
    [3.8, 2.2],
  ];
  for (const [px, pz] of pegCoords) {
    const peg = new THREE.Mesh(pegGeo, pegMat);
    peg.position.set(px, 0.21, pz);
    solidMeshes.push(peg);
  }

  solidMeshes.forEach((m) => {
    m.userData.label = label;
    group.add(m);
  });

  const { wireGroup, vertexCloud, geometriesToDispose } = buildWireAndVertexLayers(
    group,
    solidMeshes,
    materials.structureWireMaterial,
    materials.greenVertexMaterial
  );
  disposables.push(...geometriesToDispose);
  group.add(wireGroup, vertexCloud);

  return {
    group,
    solidMeshes,
    wireGroup,
    vertexCloud,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}

/**
 * 6. Diagonal Survey Range Pole (left foreground in reference photo)
 */
export function createSurveyPoleStructure(
  materials: SceneMaterialBundle,
  label: string
): ProceduralStructureResult {
  const group = new THREE.Group();
  group.name = label;
  const disposables: (THREE.BufferGeometry | THREE.Material)[] = [];
  const solidMeshes: THREE.Mesh[] = [];

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xc8a97e,
    roughness: 0.78,
    metalness: 0.04,
  });
  const prismMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    roughness: 0.22,
    metalness: 0.6,
  });
  disposables.push(woodMat, prismMat);

  const poleGeo = new THREE.CylinderGeometry(0.065, 0.08, 6.2, 8);
  const pole = new THREE.Mesh(poleGeo, woodMat);
  pole.position.set(-0.6, 2.9, 0);
  pole.rotation.z = 0.22;

  const baseFootGeo = new THREE.ConeGeometry(0.18, 0.34, 8);
  const baseFoot = new THREE.Mesh(baseFootGeo, prismMat);
  baseFoot.position.set(0.08, 0.17, 0);

  const targetPrismGeo = new THREE.OctahedronGeometry(0.22, 0);
  const targetPrism = new THREE.Mesh(targetPrismGeo, prismMat);
  targetPrism.position.set(-1.26, 5.85, 0);

  disposables.push(poleGeo, baseFootGeo, targetPrismGeo);
  solidMeshes.push(pole, baseFoot, targetPrism);
  solidMeshes.forEach((m) => {
    m.userData.label = label;
    group.add(m);
  });

  const { wireGroup, vertexCloud, geometriesToDispose } = buildWireAndVertexLayers(
    group,
    solidMeshes,
    materials.structureWireMaterial,
    materials.greenVertexMaterial
  );
  disposables.push(...geometriesToDispose);
  group.add(wireGroup, vertexCloud);

  return {
    group,
    solidMeshes,
    wireGroup,
    vertexCloud,
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}
