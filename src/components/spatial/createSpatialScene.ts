import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CameraPreset,
  SpatialCloudId,
  SpatialFabricState,
  SPATIAL_POOL_CAPACITY,
} from '../../engine/spatialFabricEngine';
import {
  SelectedSpatialEntity,
  SPATIAL_LANDMARKS,
  SpatialLandmarkId,
} from '../../engine/spatialWorkspaceEngine';
import { createSeasonalHolidayController } from './seasonalHolidayEffects';

export interface ProjectedSpatialAnchor {
  id: string;
  label: string;
  sublabel?: string;
  tone: 'vault' | 'fence' | 'cloud' | 'alert' | 'approval' | 'staging';
  entity: SelectedSpatialEntity;
  x: number;
  y: number;
  visible: boolean;
}

export interface HoveredSpatialEntity {
  entity: SelectedSpatialEntity;
  x: number;
  y: number;
}

export interface SpatialSceneController {
  syncState: (next: SpatialFabricState) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  setSelectedEntity: (entity: SelectedSpatialEntity | null) => void;
  setSeasonalWinterEnabled: (enabled: boolean) => void;
  setSeasonalHatPreview: (enabled: boolean) => void;
  dispose: () => void;
}

interface CellPoolVisual {
  group: THREE.Group;
  monolithBody: THREE.Group;
  coreMesh: THREE.Mesh;
  glassShell: THREE.Mesh;
  statusRim: THREE.Mesh;
  bucketRing: THREE.Mesh;
  plinth: THREE.Mesh;
  selectionRing: THREE.Mesh;
  currentHeight: number;
  targetHeight: number;
  currentBucketScale: number;
  targetBucketScale: number;
}

interface CloudBeaconVisual {
  id: SpatialCloudId;
  group: THREE.Group;
  haloMesh: THREE.Mesh;
  towerStripMat: THREE.MeshStandardMaterial;
  accentHex: number;
  worldX: number;
  worldY: number;
  worldZ: number;
}

// Centered Three-Zone framing (West Canadian Vault, Center Write Fence/Switchboard, East Cloud Burst)
const CAMERA_PRESETS: Record<
  CameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  overview: { pos: [0.0, 5.75, 14.9], target: [0.0, 1.15, 0.15] },
  'private-side': { pos: [-3.2, 3.4, 9.2], target: [-2.6, 1.0, 0.15] },
  boundary: { pos: [0.4, 3.2, 8.6], target: [0.4, 1.15, 0.8] },
};

// Re-map the 4 cloud endpoints into a balanced East Zone (X > +3.8)
const EAST_CLOUD_COORDS: Record<SpatialCloudId, [number, number, number]> = {
  aws: [5.15, 3.05, -1.65],
  azure: [5.15, 3.05, 0.1],
  gcp: [5.15, 3.05, 1.85],
  cloudflare: [3.95, 3.85, -0.8],
};

const STATUS_COLOR: Record<string, number> = {
  'warm-standby': 0x334155,
  running: 0x38bdf8,
  staged: 0xf59e0b,
  blocked: 0xef4444,
  sealed: 0x10b981,
};

const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _mouse = new THREE.Vector2();
const _proj = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createArchitecturalFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#090d12';
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.065)';
    ctx.lineWidth = 1;
    const step = 64;
    for (let i = 0; i <= size; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(44, 110, 122, 0.18)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(30, 30);
  tex.anisotropy = Math.min(maxAnisotropy, 8);
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 8, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(2, 6, 23, 0.76)');
    grad.addColorStop(0.6, 'rgba(2, 6, 23, 0.28)');
    grad.addColorStop(1, 'rgba(2, 6, 23, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function positionCylinderBetween(mesh: THREE.Mesh, start: THREE.Vector3, end: THREE.Vector3) {
  _mid.addVectors(start, end).multiplyScalar(0.5);
  const dist = start.distanceTo(end);
  mesh.position.copy(_mid);
  mesh.scale.set(1, Math.max(dist, 0.001), 1);
  _dir.subVectors(end, start).normalize();
  _quat.setFromUnitVectors(_up, _dir);
  mesh.quaternion.copy(_quat);
}

export function createSpatialScene(
  container: HTMLDivElement,
  initialState: SpatialFabricState,
  callbacks: {
    onSelectSlot: (slotIndex: number) => void;
    onToggleCloud: (cloudId: SpatialCloudId) => void;
    onSelectEntity?: (entity: SelectedSpatialEntity) => void;
    onHoverEntity?: (hover: HoveredSpatialEntity | null) => void;
    onAnchorsProjected?: (anchors: ProjectedSpatialAnchor[]) => void;
    onContextStatus?: (status: 'ready' | 'lost') => void;
  }
): SpatialSceneController {
  const isSoftwareGl = detectSoftwareWebGL();

  const width = Math.max(container.clientWidth, 320);
  const height = Math.max(container.clientHeight, 320);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x090d12);
  scene.fog = new THREE.FogExp2(0x090d12, 0.036);

  const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 160);
  camera.position.set(...CAMERA_PRESETS.overview.pos);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height, false);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  container.appendChild(renderer.domElement);

  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  // Studio environment reflections
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();

  // Calibrated enterprise architectural lighting (warm key + cool hemisphere + subtle teal rim)
  const hemiLight = new THREE.HemisphereLight(0xa5c8dc, 0x0b1118, 0.92);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff5e8, 1.9);
  keyLight.position.set(6.5, 12.0, 8.5);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 34;
  keyLight.shadow.camera.left = -10;
  keyLight.shadow.camera.right = 10;
  keyLight.shadow.camera.top = 10;
  keyLight.shadow.camera.bottom = -10;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x6fb7c4, 0.9);
  rimLight.position.set(-8.0, 6.0, -7.5);
  scene.add(rimLight);

  // Permanent December seasonal snow/ice accumulation + Christmas Day (Dec 25) 3D Santa hat
  const seasonalHoliday = createSeasonalHolidayController(scene, { isSoftwareGl });

  // OrbitControls centered cleanly on the Three-Zone stage
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(...CAMERA_PRESETS.overview.target);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.07;
  controls.minDistance = 5.5;
  controls.maxDistance = 20.0;
  controls.maxPolarAngle = Math.PI * 0.48;
  controls.minPolarAngle = 0.22;
  controls.update();

  // Disposable resource registries
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const interactables: THREE.Object3D[] = [];
  const landmarkHighlightMats = new Map<SpatialLandmarkId, THREE.MeshStandardMaterial>();

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Seamless architectural floor
  const floorTex = createArchitecturalFloorTexture(maxAniso);
  textures.push(floorTex);
  const floorGeo = trackGeo(new THREE.PlaneGeometry(180, 180));
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: floorTex,
      color: 0xffffff,
      roughness: 0.88,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    })
  );
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.receiveShadow = !isSoftwareGl;
  scene.add(floorMesh);

  // Shared materials
  const titaniumMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8b9eb0,
      roughness: 0.3,
      metalness: 0.85,
    })
  );
  const matteSlateMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x141b24,
      roughness: 0.78,
      metalness: 0.18,
    })
  );
  const darkRackMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x101722,
      roughness: 0.72,
      metalness: 0.25,
    })
  );
  const proxyMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));
  const contactTex = createContactShadowTexture();
  textures.push(contactTex);
  const contactMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    })
  );

  // =========================================================================
  // ZONE 1 (WEST · X ≈ -5.15): Canadian Sovereign Bare-Metal Vault (TorIX / QIX / VanIX)
  // =========================================================================
  const westZoneGroup = new THREE.Group();
  westZoneGroup.position.set(-5.15, 0, -0.15);
  scene.add(westZoneGroup);

  const westDeck = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.8, 0.08, 4.9)),
    matteSlateMat
  );
  westDeck.position.set(0, 0.04, 0);
  westDeck.receiveShadow = !isSoftwareGl;
  westZoneGroup.add(westDeck);

  const vaultAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2c6e7a,
      emissive: 0x2c6e7a,
      emissiveIntensity: 0.55,
      roughness: 0.28,
      metalness: 0.65,
    })
  );
  landmarkHighlightMats.set('ca-vault-racks', vaultAccentMat);

  const rackBodyGeo = trackGeo(new THREE.BoxGeometry(1.18, 2.25, 1.05));
  const rackCapGeo = trackGeo(new THREE.BoxGeometry(1.26, 0.09, 1.12));
  const rackStripGeo = trackGeo(new THREE.BoxGeometry(0.05, 1.95, 0.05));
  const rackBladeGeo = trackGeo(new THREE.BoxGeometry(0.92, 0.16, 0.04));

  const rackZOffsets = [-1.55, 0.0, 1.55]; // TorIX, QIX, VanIX
  for (const rz of rackZOffsets) {
    const rackGroup = new THREE.Group();
    rackGroup.position.set(0, 0.08, rz);

    const body = new THREE.Mesh(rackBodyGeo, darkRackMat);
    body.position.y = 1.125;
    body.castShadow = !isSoftwareGl;
    body.receiveShadow = !isSoftwareGl;
    rackGroup.add(body);

    const cap = new THREE.Mesh(rackCapGeo, titaniumMat);
    cap.position.y = 2.29;
    rackGroup.add(cap);

    // Brushed teal vertical accent edges (front-right facing camera/center)
    const stripA = new THREE.Mesh(rackStripGeo, vaultAccentMat);
    stripA.position.set(0.58, 1.12, 0.48);
    rackGroup.add(stripA);

    const stripB = new THREE.Mesh(rackStripGeo, vaultAccentMat);
    stripB.position.set(0.58, 1.12, -0.48);
    rackGroup.add(stripB);

    // 4-Layer containment stack blades (MicroVM, eBPF, WASI, SEV-SNP)
    for (let b = 0; b < 4; b++) {
      const blade = new THREE.Mesh(rackBladeGeo, titaniumMat);
      blade.position.set(0, 0.5 + b * 0.42, 0.53);
      rackGroup.add(blade);
    }

    westZoneGroup.add(rackGroup);
  }

  // Clickable proxy covering Canadian Private Vault
  const westProxy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 2.7, 4.7)), proxyMat);
  westProxy.position.set(0, 1.35, 0);
  westProxy.userData = { kind: 'landmark', landmarkId: 'ca-vault-racks' };
  westZoneGroup.add(westProxy);
  interactables.push(westProxy);

  // =========================================================================
  // ZONE 2 (CENTER · X = -2.6 .. +2.8): Sovereign Switchboard, Cells & Write Fence
  // =========================================================================
  const centerDeck = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(6.8, 0.08, 6.2)),
    matteSlateMat
  );
  centerDeck.position.set(-0.35, 0.04, 0.35);
  centerDeck.receiveShadow = !isSoftwareGl;
  scene.add(centerDeck);

  // 4 Precision Inlaid Circuit-Board Bus Rails (SEC, vChip, VirtualDB, vGPU)
  const busGeo = trackGeo(new THREE.BoxGeometry(6.2, 0.022, 0.06));
  const busSpecs: { key: 'sec' | 'vchip' | 'vdb' | 'vgpu'; z: number }[] = [
    { key: 'sec', z: -0.26 },
    { key: 'vchip', z: -0.09 },
    { key: 'vdb', z: 0.09 },
    { key: 'vgpu', z: 0.26 },
  ];
  const circuitBuses: {
    key: 'sec' | 'vchip' | 'vdb' | 'vgpu';
    busMat: THREE.MeshStandardMaterial;
  }[] = [];

  for (const spec of busSpecs) {
    const busMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x10b981,
        emissiveIntensity: 0.5,
        roughness: 0.28,
        metalness: 0.65,
      })
    );
    const busMesh = new THREE.Mesh(busGeo, busMat);
    busMesh.position.set(-0.35, 0.092, spec.z);
    scene.add(busMesh);
    circuitBuses.push({ key: spec.key, busMat });
  }

  // Central Sculpted vChip Silicon Substrate
  const vchipGroup = new THREE.Group();
  vchipGroup.position.set(-0.45, 0.095, 0.0);
  scene.add(vchipGroup);

  const vchipFrame = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.6, 0.06, 0.92)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.28,
        metalness: 0.85,
      })
    )
  );
  vchipGroup.add(vchipFrame);

  const vchipDie = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.35, 0.032, 0.72)),
    darkRackMat
  );
  vchipDie.position.y = 0.032;
  vchipGroup.add(vchipDie);

  const vchipSpineMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.55,
      roughness: 0.25,
      metalness: 0.8,
    })
  );
  landmarkHighlightMats.set('vchip-substrate', vchipSpineMat);
  const vchipSpine = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.07, 0.028, 0.64)),
    vchipSpineMat
  );
  vchipSpine.position.y = 0.052;
  vchipGroup.add(vchipSpine);

  const tileGeo = trackGeo(new THREE.BoxGeometry(0.2, 0.024, 0.22));
  const cpuTileMats: THREE.MeshStandardMaterial[] = [];
  const gpuTileMats: THREE.MeshStandardMaterial[] = [];

  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 4; col++) {
      const cMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x10b981,
          emissive: 0x10b981,
          emissiveIntensity: 0.65,
          roughness: 0.24,
          metalness: 0.6,
        })
      );
      cpuTileMats.push(cMat);
      const cTile = new THREE.Mesh(tileGeo, cMat);
      cTile.position.set(-1.0 + col * 0.26, 0.054, -0.16 + row * 0.32);
      vchipGroup.add(cTile);

      const gMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.65,
          roughness: 0.24,
          metalness: 0.6,
        })
      );
      gpuTileMats.push(gMat);
      const gTile = new THREE.Mesh(tileGeo, gMat);
      gTile.position.set(0.22 + col * 0.26, 0.054, -0.16 + row * 0.32);
      vchipGroup.add(gTile);
    }
  }

  const vchipProxy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.7, 0.45, 1.05)), proxyMat);
  vchipProxy.position.y = 0.22;
  vchipProxy.userData = { kind: 'landmark', landmarkId: 'vchip-substrate' };
  vchipGroup.add(vchipProxy);
  interactables.push(vchipProxy);

  // Vertical Frosted-Glass Write Fence (CR1 · Law Zero Barrier at X = +2.75)
  const writeFenceGroup = new THREE.Group();
  writeFenceGroup.position.set(2.75, 0.08, -0.1);
  scene.add(writeFenceGroup);

  const fenceFrameMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x64748b,
      emissive: 0x2c6e7a,
      emissiveIntensity: 0.4,
      roughness: 0.28,
      metalness: 0.85,
    })
  );
  landmarkHighlightMats.set('write-fence', fenceFrameMat);

  const fencePostGeo = trackGeo(new THREE.BoxGeometry(0.1, 3.15, 0.14));
  const postNorth = new THREE.Mesh(fencePostGeo, titaniumMat);
  postNorth.position.set(0, 1.575, -2.35);
  writeFenceGroup.add(postNorth);

  const postSouth = new THREE.Mesh(fencePostGeo, titaniumMat);
  postSouth.position.set(0, 1.575, 2.35);
  writeFenceGroup.add(postSouth);

  const fenceBeamGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.08, 4.82));
  const topBeam = new THREE.Mesh(fenceBeamGeo, fenceFrameMat);
  topBeam.position.set(0, 3.12, 0);
  writeFenceGroup.add(topBeam);

  const botBeam = new THREE.Mesh(fenceBeamGeo, fenceFrameMat);
  botBeam.position.set(0, 0.04, 0);
  writeFenceGroup.add(botBeam);

  // Frosted translucent optical Write Fence pane
  const fencePaneMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xbce3ec,
      roughness: 0.26,
      metalness: 0.04,
      transmission: isSoftwareGl ? 0 : 0.72,
      transparent: true,
      opacity: isSoftwareGl ? 0.22 : 0.9,
      ior: 1.46,
      thickness: 0.25,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const fencePane = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 3.0, 4.6)), fencePaneMat);
  fencePane.position.set(0, 1.56, 0);
  fencePane.renderOrder = 3;
  writeFenceGroup.add(fencePane);

  // Policy & Tokenization Bridge Aperture Ring mounted on Write Fence
  const tokenApertureMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.75,
      roughness: 0.25,
      metalness: 0.7,
    })
  );
  const tokenAperture = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.46, 0.038, 12, 32)),
    tokenApertureMat
  );
  tokenAperture.rotation.y = Math.PI / 2;
  tokenAperture.position.set(0, 1.85, 0);
  writeFenceGroup.add(tokenAperture);

  // Elevated Policy & Tokenization Bridge (Cedar + Vault Mode A Manifold) atop Write Fence
  const bridgeBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.46, 0.34, 1.65)),
    darkRackMat
  );
  bridgeBody.position.set(0, 3.28, 0);
  writeFenceGroup.add(bridgeBody);

  const bridgeAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd99b26,
      emissive: 0xd99b26,
      emissiveIntensity: 0.72,
      roughness: 0.28,
      metalness: 0.6,
    })
  );
  landmarkHighlightMats.set('tokenization-bridge', bridgeAccentMat);
  const bridgeStrip = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.5, 0.06, 1.52)),
    bridgeAccentMat
  );
  bridgeStrip.position.set(0, 3.28, 0);
  writeFenceGroup.add(bridgeStrip);

  const bridgeProxy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.7, 0.56, 1.85)), proxyMat);
  bridgeProxy.position.set(0, 3.28, 0);
  bridgeProxy.userData = { kind: 'landmark', landmarkId: 'tokenization-bridge' };
  writeFenceGroup.add(bridgeProxy);
  interactables.push(bridgeProxy);

  const fenceProxy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 2.95, 4.8)), proxyMat);
  fenceProxy.position.set(0, 1.48, 0);
  fenceProxy.userData = { kind: 'landmark', landmarkId: 'write-fence' };
  writeFenceGroup.add(fenceProxy);
  interactables.push(fenceProxy);

  // Zone 1 Anchored Teal-Titanium Cylinder: Private Data & Keys (VIRTUALBD CSI + CloudNativePG + HSM)
  const dataVaultGroup = new THREE.Group();
  dataVaultGroup.position.set(-4.55, 0.08, 2.35);
  scene.add(dataVaultGroup);

  const dataVaultBase = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.56, 0.62, 0.18, 24)),
    darkRackMat
  );
  dataVaultBase.position.y = 0.09;
  dataVaultGroup.add(dataVaultBase);

  const dataVaultCylMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x2c6e7a,
      emissive: 0x164e63,
      emissiveIntensity: 0.52,
      roughness: 0.34,
      metalness: 0.72,
    })
  );
  landmarkHighlightMats.set('private-data-keys', dataVaultCylMat);
  const dataVaultCyl = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.58, 24)),
    dataVaultCylMat
  );
  dataVaultCyl.position.y = 0.46;
  dataVaultGroup.add(dataVaultCyl);

  const dataVaultCollar = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.44, 0.032, 10, 28)),
    titaniumMat
  );
  dataVaultCollar.rotation.x = Math.PI / 2;
  dataVaultCollar.position.y = 0.75;
  dataVaultGroup.add(dataVaultCollar);

  const dataVaultProxy = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.74, 0.74, 1.05, 14)),
    proxyMat
  );
  dataVaultProxy.position.y = 0.52;
  dataVaultProxy.userData = { kind: 'landmark', landmarkId: 'private-data-keys' };
  dataVaultGroup.add(dataVaultProxy);
  interactables.push(dataVaultProxy);

  // Three Foreground Governance Plinths (Z = +2.55):
  // 1) Left (-2.45): Matte Crimson O(1) Key-Shred Wipe Plinth
  const keyShredGroup = new THREE.Group();
  keyShredGroup.position.set(-2.45, 0.08, 2.55);
  scene.add(keyShredGroup);

  const keyShredBase = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.58, 0.66, 0.22, 24)),
    darkRackMat
  );
  keyShredBase.position.y = 0.11;
  keyShredGroup.add(keyShredBase);

  const keyShredCoreMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0xdc2626,
      emissiveIntensity: 0.58,
      roughness: 0.42,
      metalness: 0.35,
    })
  );
  landmarkHighlightMats.set('key-shred-plinth', keyShredCoreMat);
  const keyShredCore = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.36, 0.42, 0.44, 24)),
    keyShredCoreMat
  );
  keyShredCore.position.y = 0.42;
  keyShredGroup.add(keyShredCore);

  const keyShredRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.46, 0.032, 10, 28)),
    titaniumMat
  );
  keyShredRing.rotation.x = Math.PI / 2;
  keyShredRing.position.y = 0.64;
  keyShredGroup.add(keyShredRing);

  const keyShredProxy = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.75, 0.75, 1.1, 14)), proxyMat);
  keyShredProxy.position.y = 0.55;
  keyShredProxy.userData = { kind: 'landmark', landmarkId: 'key-shred-plinth' };
  keyShredGroup.add(keyShredProxy);
  interactables.push(keyShredProxy);

  // 2) Center (0.0): Bucket B Ephemeral Staging & Redis Lock Telemetry Ring (12.80 ms outlier beacon)
  const bucketBGroup = new THREE.Group();
  bucketBGroup.position.set(-0.35, 0.08, 2.55);
  scene.add(bucketBGroup);

  const bucketBBase = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.68, 0.74, 0.16, 28)),
    darkRackMat
  );
  bucketBBase.position.y = 0.08;
  bucketBGroup.add(bucketBBase);

  const bucketBInnerRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.56, 0.035, 12, 32)),
    titaniumMat
  );
  bucketBInnerRing.rotation.x = Math.PI / 2;
  bucketBInnerRing.position.y = 0.56;
  bucketBGroup.add(bucketBInnerRing);

  const bucketBOutlierMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.85,
      roughness: 0.25,
      metalness: 0.65,
    })
  );
  landmarkHighlightMats.set('bucket-b-staging', bucketBOutlierMat);
  const bucketBOutlierRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.42, 0.038, 12, 32)),
    bucketBOutlierMat
  );
  bucketBOutlierRing.rotation.x = Math.PI / 2;
  bucketBOutlierRing.position.y = 0.92;
  bucketBGroup.add(bucketBOutlierRing);

  const bucketBCore = new THREE.Mesh(
    trackGeo(new THREE.OctahedronGeometry(0.24, 0)),
    bucketBOutlierMat
  );
  bucketBCore.position.y = 0.74;
  bucketBGroup.add(bucketBCore);

  const bucketBProxy = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.82, 0.82, 1.3, 14)), proxyMat);
  bucketBProxy.position.y = 0.65;
  bucketBProxy.userData = { kind: 'landmark', landmarkId: 'bucket-b-staging' };
  bucketBGroup.add(bucketBProxy);
  interactables.push(bucketBProxy);

  // 3) Right (+1.75): Hardware Key Approval Dock & Immutable Audit Ledger
  const hwKeyGroup = new THREE.Group();
  hwKeyGroup.position.set(1.75, 0.08, 2.55);
  scene.add(hwKeyGroup);

  const hwKeyBase = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.05, 0.16, 0.82)),
    darkRackMat
  );
  hwKeyBase.position.y = 0.08;
  hwKeyGroup.add(hwKeyBase);

  const hwKeyBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.28, 0.68, 0.12)),
    titaniumMat
  );
  hwKeyBody.position.set(0, 0.5, 0);
  hwKeyGroup.add(hwKeyBody);

  const hwKeyLedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 0.72,
      roughness: 0.22,
      metalness: 0.6,
    })
  );
  landmarkHighlightMats.set('hardware-key-dock', hwKeyLedMat);
  const hwKeyLed = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.12, 0.025, 10, 24)),
    hwKeyLedMat
  );
  hwKeyLed.position.set(0, 0.56, 0.07);
  hwKeyGroup.add(hwKeyLed);

  // Interlocking Immutable Audit Ledger Prisms beside Hardware Key Dock
  const prismGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.24, 0.16));
  for (let p = 0; p < 3; p++) {
    const prism = new THREE.Mesh(prismGeo, hwKeyLedMat);
    prism.position.set(0.32 + p * 0.14, 0.28 + p * 0.06, -0.1 + p * 0.09);
    prism.rotation.y = Math.PI / 4;
    hwKeyGroup.add(prism);
  }

  const hwKeyProxy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.35, 1.05, 0.95)), proxyMat);
  hwKeyProxy.position.set(0.12, 0.52, 0);
  hwKeyProxy.userData = { kind: 'landmark', landmarkId: 'hardware-key-dock' };
  hwKeyGroup.add(hwKeyProxy);
  interactables.push(hwKeyProxy);

  // =========================================================================
  // 8-Slot Pre-Warmed Sovereign Cell Pool (compactly centered inside Zone 2)
  // =========================================================================
  const contactGeo = trackGeo(new THREE.CircleGeometry(0.65, 20));
  const plinthGeo = trackGeo(new THREE.BoxGeometry(0.95, 0.11, 0.95));
  const plinthMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.34,
      metalness: 0.82,
    })
  );
  const coreGeo = trackGeo(new THREE.BoxGeometry(0.62, 0.96, 0.62));
  const coreMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.78,
      metalness: 0.14,
    })
  );
  const glassGeo = trackGeo(new THREE.BoxGeometry(0.84, 1.08, 0.84));
  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      roughness: 0.14,
      metalness: 0.05,
      clearcoat: 1.0,
      transmission: isSoftwareGl ? 0 : 0.76,
      transparent: true,
      opacity: isSoftwareGl ? 0.26 : 1.0,
      ior: 1.48,
      thickness: 0.5,
      depthWrite: false,
    })
  );
  const capGeo = trackGeo(new THREE.BoxGeometry(0.86, 0.07, 0.86));
  const bucketRingGeo = trackGeo(new THREE.TorusGeometry(0.56, 0.028, 10, 28));
  const selectionRingGeo = trackGeo(new THREE.RingGeometry(0.64, 0.7, 28));
  const cellProxyGeo = trackGeo(new THREE.BoxGeometry(1.04, 1.45, 1.04));

  const cellPool: CellPoolVisual[] = [];
  const cellWorldCoords: [number, number][] = [];

  for (let i = 0; i < SPATIAL_POOL_CAPACITY; i++) {
    const slot = initialState.cells[i];
    const col = i % 4;
    const row = Math.floor(i / 4);
    // Compactly center the 2x4 cell grid on the Zone 2 deck around X = -0.35
    const cx = -2.35 + col * 1.32;
    const cz = row === 0 ? -1.42 : 1.18;
    cellWorldCoords.push([cx, cz]);

    const group = new THREE.Group();
    group.position.set(cx, 0.08, cz);

    const shadowDisc = new THREE.Mesh(contactGeo, contactMat);
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.015;
    group.add(shadowDisc);

    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = 0.055;
    plinth.castShadow = !isSoftwareGl;
    plinth.receiveShadow = !isSoftwareGl;
    group.add(plinth);

    const selMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: i === initialState.selectedSlotIndex ? 0.92 : 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const selectionRing = new THREE.Mesh(selectionRingGeo, selMat);
    selectionRing.rotation.x = -Math.PI / 2;
    selectionRing.position.y = 0.02;
    group.add(selectionRing);

    const monolithBody = new THREE.Group();
    monolithBody.position.y = 0.11;
    group.add(monolithBody);

    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreMesh.position.y = 0.48;
    coreMesh.castShadow = !isSoftwareGl;
    monolithBody.add(coreMesh);

    const glassShell = new THREE.Mesh(glassGeo, glassMat);
    glassShell.position.y = 0.55;
    glassShell.renderOrder = 3;
    monolithBody.add(glassShell);

    const rimMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: STATUS_COLOR[slot.status] ?? 0x38bdf8,
        emissive: STATUS_COLOR[slot.status] ?? 0x38bdf8,
        emissiveIntensity: slot.status === 'warm-standby' ? 0.08 : 0.55,
        roughness: 0.25,
        metalness: 0.82,
      })
    );
    const statusRim = new THREE.Mesh(capGeo, rimMat);
    statusRim.position.y = 1.12;
    monolithBody.add(statusRim);

    const bucketMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 0.65,
        roughness: 0.25,
        metalness: 0.75,
      })
    );
    const bucketRing = new THREE.Mesh(bucketRingGeo, bucketMat);
    bucketRing.rotation.x = Math.PI / 2;
    bucketRing.position.y = 1.28;
    monolithBody.add(bucketRing);

    const proxy = new THREE.Mesh(cellProxyGeo, proxyMat);
    proxy.position.y = 0.72;
    proxy.userData = { kind: 'cell', slotIndex: i };
    group.add(proxy);
    interactables.push(proxy);

    const active = slot.status !== 'warm-standby';
    const initialH = active ? 1.0 : 0.07;
    monolithBody.scale.set(1, initialH, 1);
    const initialBucket = slot.status === 'staged' ? 1.0 : 0.001;
    bucketRing.scale.setScalar(initialBucket);
    bucketRing.visible = slot.status === 'staged';

    scene.add(group);
    cellPool.push({
      group,
      monolithBody,
      coreMesh,
      glassShell,
      statusRim,
      bucketRing,
      plinth,
      selectionRing,
      currentHeight: initialH,
      targetHeight: initialH,
      currentBucketScale: initialBucket,
      targetBucketScale: initialBucket,
    });
  }

  // =========================================================================
  // ZONE 3 (EAST · X ≈ +5.15): Cloud GPU Burst Pools (AWS Montreal / Azure Toronto / Google Montreal / Cloudflare)
  // =========================================================================
  const eastDeck = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.8, 0.08, 4.9)),
    matteSlateMat
  );
  eastDeck.position.set(5.15, 0.04, 0.05);
  eastDeck.receiveShadow = !isSoftwareGl;
  scene.add(eastDeck);

  const cloudOuterGeo = trackGeo(new THREE.TorusGeometry(0.58, 0.07, 12, 28));
  const cloudCoreGeo = trackGeo(new THREE.CylinderGeometry(0.46, 0.36, 0.2, 22));
  const cloudHaloGeo = trackGeo(new THREE.TorusGeometry(0.38, 0.026, 10, 28));
  const cloudTowerGeo = trackGeo(new THREE.BoxGeometry(0.86, 2.2, 0.86));
  const cloudTowerStripGeo = trackGeo(new THREE.BoxGeometry(0.05, 1.95, 0.05));
  const cloudProxyGeo = trackGeo(new THREE.BoxGeometry(1.25, 3.3, 1.25));
  const cloudCoreMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.72,
      metalness: 0.2,
    })
  );

  const cloudBeacons: CloudBeaconVisual[] = initialState.clouds.map((cl) => {
    const [wx, wy, wz] = EAST_CLOUD_COORDS[cl.id];
    const group = new THREE.Group();
    group.position.set(wx, 0.08, wz);

    // Architectural GPU tower column beneath the 3 primary clouds (AWS, Azure, GCP)
    const towerStripMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: cl.linked ? cl.accentHex : 0x334155,
        emissive: cl.linked ? cl.accentHex : 0x0f172a,
        emissiveIntensity: cl.linked ? 0.65 : 0.04,
        roughness: 0.24,
        metalness: 0.65,
      })
    );

    if (cl.id !== 'cloudflare') {
      const tower = new THREE.Mesh(cloudTowerGeo, darkRackMat);
      tower.position.y = 1.1;
      tower.castShadow = !isSoftwareGl;
      tower.receiveShadow = !isSoftwareGl;
      group.add(tower);

      const strip = new THREE.Mesh(cloudTowerStripGeo, towerStripMat);
      strip.position.set(-0.43, 1.1, 0.38);
      group.add(strip);
    }

    // Elevated beacon crown
    const crown = new THREE.Group();
    crown.position.y = wy - 0.08;
    group.add(crown);

    const outer = new THREE.Mesh(cloudOuterGeo, titaniumMat);
    outer.rotation.x = Math.PI / 2;
    crown.add(outer);

    const core = new THREE.Mesh(cloudCoreGeo, cloudCoreMat);
    crown.add(core);

    const haloMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: cl.linked ? cl.accentHex : 0x475569,
        emissive: cl.linked ? cl.accentHex : 0x0f172a,
        emissiveIntensity: cl.linked ? 0.85 : 0.05,
        roughness: 0.2,
        metalness: 0.6,
      })
    );
    const haloMesh = new THREE.Mesh(cloudHaloGeo, haloMat);
    haloMesh.rotation.x = Math.PI / 2;
    haloMesh.position.y = -0.1;
    crown.add(haloMesh);

    const proxy = new THREE.Mesh(cloudProxyGeo, proxyMat);
    proxy.position.y = cl.id === 'cloudflare' ? wy - 0.1 : 1.65;
    proxy.userData = { kind: 'cloud', cloudId: cl.id };
    group.add(proxy);
    interactables.push(proxy);

    scene.add(group);
    return {
      id: cl.id,
      group,
      haloMesh,
      towerStripMat,
      accentHex: cl.accentHex,
      worldX: wx,
      worldY: wy,
      worldZ: wz,
    };
  });

  // Blinded Payloads Optical Conduit (Zone 2 Write Fence Aperture <-> Active Cloud Burst Tower & Cell)
  const beamGeo = trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 1, 10));
  const beamEastMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.84,
    })
  );
  const beamWestMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
    })
  );
  const beamReturnMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x94a3b8,
      transparent: true,
      opacity: 0.42,
    })
  );
  const eastBeam = new THREE.Mesh(beamGeo, beamEastMat);
  const westBeam = new THREE.Mesh(beamGeo, beamWestMat);
  const returnProposalBeam = new THREE.Mesh(beamGeo, beamReturnMat);
  scene.add(eastBeam, westBeam, returnProposalBeam);

  // State & render loop
  let currentState = initialState;
  let selectedEntity: SelectedSpatialEntity | null = null;
  let cameraTargetPos: THREE.Vector3 | null = null;
  let cameraTargetLook: THREE.Vector3 | null = null;
  let disposed = false;
  let frameId = 0;
  let renderBusy = false;
  let renderDirty = false;
  let lastFrameTime = performance.now();
  let lastAnchorEmitTime = 0;

  const updateBeamVisual = (st: SpatialFabricState) => {
    const isSeparated = st.cloudCoupling === 'separated';
    if (isSeparated || !st.activeBeam) {
      eastBeam.visible = false;
      westBeam.visible = false;
      returnProposalBeam.visible = false;
      return;
    }

    const beacon = cloudBeacons.find((b) => b.id === st.activeBeam?.cloudId);
    const slotCoords = cellWorldCoords[st.activeBeam.slotIndex];
    const cell = st.cells[st.activeBeam.slotIndex];
    if (!beacon || !slotCoords || !cell) {
      eastBeam.visible = false;
      westBeam.visible = false;
      returnProposalBeam.visible = false;
      return;
    }

    const toneColor =
      st.activeBeam.tone === 'blocked'
        ? 0xef4444
        : st.activeBeam.tone === 'sealed'
          ? 0x10b981
          : 0xf59e0b;
    beamEastMat.color.setHex(toneColor);
    beamWestMat.color.setHex(st.activeBeam.tone === 'blocked' ? 0xef4444 : 0x38bdf8);

    // Eastbound Blinded Payloads Only from Policy & Tokenization Bridge / Write Fence
    _vecA.set(2.75, 1.93, -0.1);
    _vecB.set(beacon.worldX, beacon.worldY - 0.15, beacon.worldZ);
    positionCylinderBetween(eastBeam, _vecA, _vecB);
    eastBeam.visible = true;

    if (st.activeBeam.tone === 'blocked') {
      westBeam.visible = false;
      returnProposalBeam.visible = false;
    } else {
      _vecA.set(2.75, 1.93, -0.1);
      _vecB.set(slotCoords[0], 1.32, slotCoords[1]);
      positionCylinderBetween(westBeam, _vecA, _vecB);
      westBeam.visible = cell.status !== 'warm-standby';

      // Westbound Unverified Proposals return trunk into Bucket B Ephemeral Staging
      _vecA.set(beacon.worldX, 1.15, beacon.worldZ);
      _vecB.set(-0.35, 0.92, 2.55);
      positionCylinderBetween(returnProposalBeam, _vecA, _vecB);
      returnProposalBeam.visible = true;
    }
  };

  const emitProjectedAnchors = (force = false) => {
    if (!callbacks.onAnchorsProjected) return;
    const now = performance.now();
    if (!force && now - lastAnchorEmitTime < 110) return;
    lastAnchorEmitTime = now;

    const w = renderer.domElement.clientWidth || width;
    const h = renderer.domElement.clientHeight || height;

    const anchorSpecs: {
      id: string;
      label: string;
      sublabel?: string;
      tone: ProjectedSpatialAnchor['tone'];
      entity: SelectedSpatialEntity;
      world: [number, number, number];
    }[] = [
      {
        id: 'zone-1-vault',
        label: 'ZONE 1 · CA PRIVATE VAULT',
        sublabel: 'TorIX · QIX · VanIX',
        tone: 'vault',
        entity: { kind: 'landmark', landmarkId: 'ca-vault-racks' },
        world: [-5.15, 2.75, -0.15],
      },
      {
        id: 'zone-2-fence',
        label: 'ZONE 2 · WRITE FENCE + CEDAR BRIDGE',
        sublabel: 'Blinded Payloads Only ([RAMQ_1])',
        tone: 'fence',
        entity: { kind: 'landmark', landmarkId: 'tokenization-bridge' },
        world: [1.35, 3.68, -0.1],
      },
      {
        id: 'zone-3-cloud',
        label: 'ZONE 3 · CLOUD GPU BURST',
        sublabel: 'AWS MTL · Azure TOR · GCP',
        tone: 'cloud',
        entity: { kind: 'cloud', cloudId: 'aws' },
        world: [5.15, 3.65, 0.1],
      },
      {
        id: 'plinth-private-data',
        label: 'Private Data & Keys',
        tone: 'vault',
        entity: { kind: 'landmark', landmarkId: 'private-data-keys' },
        world: [-4.55, 1.08, 2.35],
      },
      {
        id: 'plinth-shred',
        label: 'O(1) Key-Shred Wipe',
        tone: 'alert',
        entity: { kind: 'landmark', landmarkId: 'key-shred-plinth' },
        world: [-2.35, 1.02, 2.55],
      },
      {
        id: 'plinth-bucket-b',
        label: 'Bucket B · 12.80ms Lock',
        tone: 'staging',
        entity: { kind: 'landmark', landmarkId: 'bucket-b-staging' },
        world: [-0.35, 1.35, 2.55],
      },
      {
        id: 'plinth-hw-key',
        label: 'Hardware Key + Ledger',
        tone: 'approval',
        entity: { kind: 'landmark', landmarkId: 'hardware-key-dock' },
        world: [1.85, 1.05, 2.55],
      },
    ];

    const projected: ProjectedSpatialAnchor[] = anchorSpecs.map((sp) => {
      _proj.set(sp.world[0], sp.world[1], sp.world[2]);
      _proj.project(camera);
      const sx = (_proj.x * 0.5 + 0.5) * w;
      const sy = (-_proj.y * 0.5 + 0.5) * h;
      const inFront = _proj.z < 1.0 && sx > 24 && sx < w - 24 && sy > 64 && sy < h - 56;
      const clampedX = Math.max(98, Math.min(w - 98, sx));
      return {
        id: sp.id,
        label: sp.label,
        sublabel: sp.sublabel,
        tone: sp.tone,
        entity: sp.entity,
        x: Math.round(clampedX),
        y: Math.round(sy),
        visible: inFront,
      };
    });

    callbacks.onAnchorsProjected(projected);
  };

  updateBeamVisual(currentState);

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  function afterDraw(cb: () => void) {
    if (disposed) return;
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

  function stepTransitions(dt: number): boolean {
    let stillAnimating = false;

    for (let i = 0; i < cellPool.length; i++) {
      const vis = cellPool[i];
      if (Math.abs(vis.currentHeight - vis.targetHeight) > 0.004) {
        vis.currentHeight = isSoftwareGl
          ? vis.targetHeight
          : THREE.MathUtils.damp(vis.currentHeight, vis.targetHeight, 9, dt);
        vis.monolithBody.scale.set(1, vis.currentHeight, 1);
        stillAnimating = true;
      } else if (vis.currentHeight !== vis.targetHeight) {
        vis.currentHeight = vis.targetHeight;
        vis.monolithBody.scale.set(1, vis.currentHeight, 1);
      }

      if (Math.abs(vis.currentBucketScale - vis.targetBucketScale) > 0.005) {
        vis.currentBucketScale = isSoftwareGl
          ? vis.targetBucketScale
          : THREE.MathUtils.damp(vis.currentBucketScale, vis.targetBucketScale, 10, dt);
        vis.bucketRing.scale.setScalar(Math.max(vis.currentBucketScale, 0.001));
        vis.bucketRing.visible = vis.currentBucketScale > 0.03;
        stillAnimating = true;
      }
    }

    if (cameraTargetPos && cameraTargetLook) {
      if (isSoftwareGl) {
        camera.position.copy(cameraTargetPos);
        controls.target.copy(cameraTargetLook);
        cameraTargetPos = null;
        cameraTargetLook = null;
      } else {
        const camDamp =
          currentState.vlinkMode === 'hyper' ? 12 : currentState.vlinkMode === 'stealth' ? 5.5 : 8;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, cameraTargetPos.x, camDamp, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, cameraTargetPos.y, camDamp, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, cameraTargetPos.z, camDamp, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, cameraTargetLook.x, camDamp, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, cameraTargetLook.y, camDamp, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, cameraTargetLook.z, camDamp, dt);
        if (
          camera.position.distanceTo(cameraTargetPos) < 0.02 &&
          controls.target.distanceTo(cameraTargetLook) < 0.02
        ) {
          camera.position.copy(cameraTargetPos);
          controls.target.copy(cameraTargetLook);
          cameraTargetPos = null;
          cameraTargetLook = null;
        } else {
          stillAnimating = true;
        }
      }
    }

    if (seasonalHoliday.update(dt)) {
      stillAnimating = true;
    }

    return stillAnimating;
  }

  function requestRender(forceAnchors = false) {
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
      const dt = Math.min((now - lastFrameTime) / 1000, 0.1);
      lastFrameTime = now;

      const needsMore = stepTransitions(dt);
      controls.update();
      renderer.render(scene, camera);
      emitProjectedAnchors(forceAnchors || !needsMore);

      const done = () => {
        renderBusy = false;
        if (renderDirty || needsMore) {
          requestRender();
        }
      };
      if (isSoftwareGl) afterDraw(done);
      else done();
    });
  }

  const onControlStart = () => {
    cameraTargetPos = null;
    cameraTargetLook = null;
  };
  const onControlChange = () => {
    requestRender();
  };
  controls.addEventListener('start', onControlStart);
  controls.addEventListener('change', onControlChange);

  // Hover & click raycasting against interactables only
  const raycaster = new THREE.Raycaster();
  let pointerDownX = 0;
  let pointerDownY = 0;
  let lastHoverCheck = 0;

  const parseHitEntity = (meta: Record<string, unknown>): SelectedSpatialEntity | null => {
    if (meta.kind === 'cell' && typeof meta.slotIndex === 'number') {
      return { kind: 'cell', slotIndex: meta.slotIndex };
    }
    if (meta.kind === 'cloud' && typeof meta.cloudId === 'string') {
      return { kind: 'cloud', cloudId: meta.cloudId as SpatialCloudId };
    }
    if (meta.kind === 'landmark' && typeof meta.landmarkId === 'string') {
      return { kind: 'landmark', landmarkId: meta.landmarkId as SpatialLandmarkId };
    }
    return null;
  };

  const onPointerMove = (e: PointerEvent) => {
    const now = performance.now();
    if (now - lastHoverCheck < 75) return;
    lastHoverCheck = now;

    const rect = renderer.domElement.getBoundingClientRect();
    _mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(_mouse, camera);
    const hits = raycaster.intersectObjects(interactables, false);
    if (hits.length > 0) {
      const entity = parseHitEntity(hits[0].object.userData);
      renderer.domElement.style.cursor = entity ? 'pointer' : 'grab';
      if (entity) {
        callbacks.onHoverEntity?.({
          entity,
          x: Math.round(e.clientX - rect.left),
          y: Math.round(e.clientY - rect.top),
        });
        return;
      }
    }
    renderer.domElement.style.cursor = 'grab';
    callbacks.onHoverEntity?.(null);
  };

  const onPointerLeave = () => {
    renderer.domElement.style.cursor = 'grab';
    callbacks.onHoverEntity?.(null);
  };

  const onPointerDown = (e: PointerEvent) => {
    pointerDownX = e.clientX;
    pointerDownY = e.clientY;
  };

  const onPointerUp = (e: PointerEvent) => {
    const moved = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
    if (moved > 6) return;
    const rect = renderer.domElement.getBoundingClientRect();
    _mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(_mouse, camera);
    const hits = raycaster.intersectObjects(interactables, false);
    if (hits.length > 0) {
      const entity = parseHitEntity(hits[0].object.userData);
      if (!entity) return;
      if (entity.kind === 'cell') {
        callbacks.onSelectSlot(entity.slotIndex);
      }
      callbacks.onSelectEntity?.(entity);
    }
  };

  renderer.domElement.style.cursor = 'grab';
  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('pointerleave', onPointerLeave);
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointerup', onPointerUp);

  const onContextLost = (e: Event) => {
    e.preventDefault();
    callbacks.onContextStatus?.('lost');
  };
  const onContextRestored = () => {
    callbacks.onContextStatus?.('ready');
    requestRender(true);
  };
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);
  renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

  let lastObservedW = width;
  let lastObservedH = height;
  let resizeRafId = 0;

  const resizeObserver = new ResizeObserver((entries) => {
    if (disposed) return;
    const entry = entries[entries.length - 1];
    const nextW = Math.round(entry?.contentRect.width ?? container.clientWidth);
    const nextH = Math.round(entry?.contentRect.height ?? container.clientHeight);
    if (nextW <= 0 || nextH <= 0) return;
    if (nextW === lastObservedW && nextH === lastObservedH) return;
    if (resizeRafId) cancelAnimationFrame(resizeRafId);
    resizeRafId = requestAnimationFrame(() => {
      resizeRafId = 0;
      if (disposed) return;
      const w = Math.max(Math.round(container.clientWidth), 1);
      const h = Math.max(Math.round(container.clientHeight), 1);
      if (w === lastObservedW && h === lastObservedH) return;
      lastObservedW = w;
      lastObservedH = h;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      controls.update();
      renderer.render(scene, camera);
      emitProjectedAnchors(true);
    });
  });
  resizeObserver.observe(container);

  const applyLandmarkEmphasis = () => {
    for (const [id, mat] of landmarkHighlightMats.entries()) {
      const isFocused = selectedEntity?.kind === 'landmark' && selectedEntity.landmarkId === id;
      mat.emissiveIntensity = isFocused ? 1.25 : id === 'bucket-b-staging' ? 0.85 : 0.58;
    }
  };

  requestRender(true);

  return {
    syncState(next: SpatialFabricState) {
      currentState = next;
      const mode = next.vlinkMode;
      const isStealth = mode === 'stealth';
      const isHyper = mode === 'hyper';

      const bgHex = isStealth ? 0x06090e : isHyper ? 0x0b121c : 0x090d12;
      (scene.background as THREE.Color).setHex(bgHex);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.setHex(bgHex);
        scene.fog.density = isStealth ? 0.044 : isHyper ? 0.032 : 0.036;
      }
      renderer.toneMappingExposure = isStealth ? 0.9 : isHyper ? 1.18 : 1.08;
      hemiLight.intensity = isStealth ? 0.68 : isHyper ? 1.08 : 0.92;
      keyLight.intensity = isStealth ? 1.48 : isHyper ? 2.15 : 1.9;
      rimLight.intensity = isStealth ? 0.58 : isHyper ? 1.2 : 0.9;

      const activeEmissive = isStealth ? 0.4 : isHyper ? 0.95 : 0.65;
      const standbyEmissive = isStealth ? 0.04 : isHyper ? 0.22 : 0.12;
      const standbyHeight = isStealth ? 0.05 : isHyper ? 0.1 : 0.07;

      const sw = next.switchboard;
      const powerBoost =
        sw.vgpuRail === 'surge-cloud' ? 1.28 : sw.vgpuRail === 'balanced-hybrid' ? 1.0 : 0.78;
      const stealthScale = isStealth ? 0.6 : isHyper ? 1.2 : 1.0;

      for (const bus of circuitBuses) {
        let isCloud = false;
        let isSurge = false;
        if (bus.key === 'sec') isCloud = sw.secMode === 'hybrid-burst';
        if (bus.key === 'vchip') isCloud = sw.vchipRoute === 'cloud-burst';
        if (bus.key === 'vdb') isCloud = sw.virtualDbRoute === 'cloud-cache';
        if (bus.key === 'vgpu') {
          isCloud = sw.vgpuRail !== 'eco-private';
          isSurge = sw.vgpuRail === 'surge-cloud';
        }
        const railHex = isSurge ? 0xf59e0b : isCloud ? 0x38bdf8 : 0x10b981;
        bus.busMat.color.setHex(railHex);
        bus.busMat.emissive.setHex(railHex);
        bus.busMat.emissiveIntensity = (isSurge ? 1.05 : isCloud ? 0.78 : 0.5) * stealthScale;
      }

      const cpuShare = Math.min(1, Math.max(0, sw.cpuAllocationPct / 100));
      const gpuShare = 1 - cpuShare;
      const activeCpuTiles = Math.round(cpuShare * cpuTileMats.length);
      const activeGpuTiles = Math.round(gpuShare * gpuTileMats.length);
      const gpuTileHex = sw.vgpuRail === 'surge-cloud' ? 0xf59e0b : 0x38bdf8;

      for (let i = 0; i < cpuTileMats.length; i++) {
        const lit = i < activeCpuTiles;
        cpuTileMats[i].color.setHex(lit ? 0x10b981 : 0x1e293b);
        cpuTileMats[i].emissive.setHex(lit ? 0x10b981 : 0x0f172a);
        cpuTileMats[i].emissiveIntensity = lit ? 0.8 * stealthScale : 0.05;
      }
      for (let i = 0; i < gpuTileMats.length; i++) {
        const lit = i < activeGpuTiles;
        gpuTileMats[i].color.setHex(lit ? gpuTileHex : 0x1e293b);
        gpuTileMats[i].emissive.setHex(lit ? gpuTileHex : 0x0f172a);
        gpuTileMats[i].emissiveIntensity = lit ? 0.88 * powerBoost * stealthScale : 0.05;
      }

      for (let i = 0; i < cellPool.length; i++) {
        const slot = next.cells[i];
        const vis = cellPool[i];
        const active = slot.status !== 'warm-standby';
        vis.targetHeight = active ? 1.0 : standbyHeight;
        vis.targetBucketScale = slot.status === 'staged' ? 1.0 : 0.001;

        const colorHex = STATUS_COLOR[slot.status] ?? 0x38bdf8;
        const rimMat = vis.statusRim.material as THREE.MeshStandardMaterial;
        rimMat.color.setHex(active ? colorHex : isHyper ? 0x38bdf8 : 0x475569);
        rimMat.emissive.setHex(active ? colorHex : isHyper ? 0x38bdf8 : 0x334155);
        rimMat.emissiveIntensity = active ? activeEmissive * powerBoost : standbyEmissive;

        const selMat = vis.selectionRing.material as THREE.MeshBasicMaterial;
        selMat.color.setHex(colorHex);
        selMat.opacity =
          i === next.selectedSlotIndex
            ? isStealth
              ? 0.72
              : 0.94
            : active
              ? 0.22
              : 0.1;
      }

      const isSeparated = next.cloudCoupling === 'separated';
      fenceFrameMat.emissive.setHex(isSeparated ? 0x10b981 : 0x2c6e7a);
      tokenApertureMat.emissive.setHex(isSeparated ? 0x10b981 : 0xf59e0b);
      tokenApertureMat.emissiveIntensity = isSeparated ? 0.35 : 0.88;

      for (const beacon of cloudBeacons) {
        const data = next.clouds.find((c) => c.id === beacon.id);
        if (!data) continue;
        const activeLink = !isSeparated && data.linked;
        const haloMat = beacon.haloMesh.material as THREE.MeshStandardMaterial;
        haloMat.color.setHex(activeLink ? beacon.accentHex : 0x334155);
        haloMat.emissive.setHex(activeLink ? beacon.accentHex : 0x0f172a);
        haloMat.emissiveIntensity = activeLink ? (isStealth ? 0.45 : isHyper ? 1.25 : 0.85) : 0.04;

        beacon.towerStripMat.color.setHex(activeLink ? beacon.accentHex : 0x334155);
        beacon.towerStripMat.emissive.setHex(activeLink ? beacon.accentHex : 0x0f172a);
        beacon.towerStripMat.emissiveIntensity = activeLink ? 0.72 : 0.04;
      }

      applyLandmarkEmphasis();
      updateBeamVisual(next);
      requestRender(true);
    },

    setCameraPreset(preset: CameraPreset) {
      const cfg = CAMERA_PRESETS[preset];
      cameraTargetPos = new THREE.Vector3(...cfg.pos);
      cameraTargetLook = new THREE.Vector3(...cfg.target);
      requestRender(true);
    },

    setSelectedEntity(entity: SelectedSpatialEntity | null) {
      selectedEntity = entity;
      applyLandmarkEmphasis();
      requestRender(true);
    },

    setSeasonalWinterEnabled(enabled: boolean) {
      seasonalHoliday.setWinterEnabled(enabled);
      requestRender(true);
    },

    setSeasonalHatPreview(enabled: boolean) {
      seasonalHoliday.setChristmasHatPreview(enabled);
      requestRender(true);
    },

    dispose() {
      disposed = true;
      cancelAnimationFrame(frameId);
      if (resizeRafId) cancelAnimationFrame(resizeRafId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      seasonalHoliday.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}

export { SPATIAL_LANDMARKS };
