import * as THREE from 'three';

export interface SeasonalHolidayStatus {
  isDecember: boolean;
  isChristmasDay: boolean;
  dayOfDecember: number;
  /** Baseline seasonal snow depth factor (0..0.75) based on day of December */
  seasonalBaseDepth: number;
  /** Realistic maximum snow depth factor (capped at 1.0 so it never buries the UI) */
  maxDepth: number;
}

export interface SeasonalHolidayController {
  readonly status: SeasonalHolidayStatus;
  /** Returns true while seasonal animation needs continuous frames */
  update: (dt: number) => boolean;
  /** Current normalized snow accumulation (0..1) */
  getAccumulation: () => number;
  /** Toggle December winter atmosphere visibility */
  setWinterEnabled: (enabled: boolean) => void;
  /** Toggle Christmas Day 3D Santa Hat preview */
  setChristmasHatPreview: (enabled: boolean) => void;
  dispose: () => void;
}

/**
 * Pure date evaluator for the permanent December seasonal mode.
 * - Active automatically every December (month === 11, Dec 1–31).
 * - Christmas Day special (Dec 25): keeps snowing + adds the 3D Santa hat.
 */
export function getSeasonalHolidayStatus(now: Date = new Date()): SeasonalHolidayStatus {
  const isDecember = now.getMonth() === 11;
  const dayOfDecember = isDecember ? now.getDate() : 0;
  const isChristmasDay = isDecember && dayOfDecember === 25;

  // Starts light on Dec 1 (~0.10) and deepens realistically through Dec 25–31 (capped at 0.65 base)
  const seasonalBaseDepth = isDecember
    ? Math.min(0.65, 0.08 + ((dayOfDecember - 1) / 30) * 0.57)
    : 0;

  return {
    isDecember,
    isChristmasDay,
    dayOfDecember,
    seasonalBaseDepth,
    maxDepth: isDecember ? 1.0 : 0,
  };
}

/**
 * Computes realistic, capped snow accumulation given elapsed session seconds.
 * Starts slow and asymptotically approaches maxDepth (never grows forever).
 */
export function computeSnowAccumulation(
  status: SeasonalHolidayStatus,
  elapsedSeconds: number
): number {
  if (!status.isDecember) return 0;
  const safeElapsed = Math.max(0, elapsedSeconds);
  // Smooth ease-out curve: builds noticeably over ~90 seconds and caps cleanly at status.maxDepth
  const sessionBuild = (status.maxDepth - status.seasonalBaseDepth) * (1 - Math.exp(-safeElapsed / 75));
  return Math.min(status.maxDepth, status.seasonalBaseDepth + sessionBuild);
}

function createSnowflakeTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.45, 'rgba(224, 242, 254, 0.85)');
    grad.addColorStop(1, 'rgba(186, 230, 253, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createChristmasHatGroup(
  geometries: THREE.BufferGeometry[],
  materials: THREE.Material[]
): THREE.Group {
  const hatGroup = new THREE.Group();
  hatGroup.name = 'skies-christmas-santa-hat';

  // Plush white fur brim
  const brimGeo = new THREE.TorusGeometry(0.42, 0.115, 16, 36);
  brimGeo.rotateX(Math.PI / 2);
  const furMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.92,
    metalness: 0.02,
    emissive: 0xe2e8f0,
    emissiveIntensity: 0.12,
  });
  const brimMesh = new THREE.Mesh(brimGeo, furMat);
  hatGroup.add(brimMesh);

  // Lower crimson velvet cone
  const coneGeo = new THREE.ConeGeometry(0.39, 0.78, 28, 1);
  const redMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.72,
    metalness: 0.05,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.18,
  });
  const coneMesh = new THREE.Mesh(coneGeo, redMat);
  coneMesh.position.set(0.03, 0.36, 0);
  coneMesh.rotation.z = -0.14;
  hatGroup.add(coneMesh);

  // Drooping upper tip for authentic Santa hat silhouette
  const tipGeo = new THREE.ConeGeometry(0.15, 0.36, 20, 1);
  const tipMesh = new THREE.Mesh(tipGeo, redMat);
  tipMesh.position.set(0.24, 0.68, 0.02);
  tipMesh.rotation.z = -1.18;
  hatGroup.add(tipMesh);

  // Fluffy white pom-pom at the tip
  const pomGeo = new THREE.SphereGeometry(0.125, 18, 18);
  const pomMesh = new THREE.Mesh(pomGeo, furMat);
  pomMesh.position.set(0.42, 0.62, 0.03);
  hatGroup.add(pomMesh);

  geometries.push(brimGeo, coneGeo, tipGeo, pomGeo);
  materials.push(furMat, redMat);

  // Mount atop the central Sovereign Hub / Write Fence crown
  hatGroup.position.set(0.0, 2.95, 0.0);
  hatGroup.rotation.y = 0.25;
  return hatGroup;
}

/**
 * Attaches December snow, ice/frost accents, capped snow accumulation,
 * and the Christmas Day (Dec 25) 3D Santa hat to the Three.js scene.
 */
export function createSeasonalHolidayController(
  scene: THREE.Scene,
  options: { now?: Date; isSoftwareGl?: boolean } = {}
): SeasonalHolidayController {
  const status = getSeasonalHolidayStatus(options.now);

  if (!status.isDecember) {
    return {
      status,
      update: () => false,
      getAccumulation: () => 0,
      setWinterEnabled: () => {},
      setChristmasHatPreview: () => {},
      dispose: () => {},
    };
  }

  const root = new THREE.Group();
  root.name = 'skies-seasonal-december-group';
  scene.add(root);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  // 1. Falling Snow Particle System
  const flakeCount = options.isSoftwareGl ? 240 : 650;
  const positions = new Float32Array(flakeCount * 3);
  const speeds = new Float32Array(flakeCount);
  const drifts = new Float32Array(flakeCount);

  const spreadX = 24;
  const spreadZ = 18;
  const maxHeight = 11;

  for (let i = 0; i < flakeCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * spreadX;
    positions[i * 3 + 1] = Math.random() * maxHeight;
    positions[i * 3 + 2] = (Math.random() - 0.5) * spreadZ;
    speeds[i] = 0.45 + Math.random() * 0.75;
    drifts[i] = Math.random() * Math.PI * 2;
  }

  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const snowTex = createSnowflakeTexture();
  const snowMat = new THREE.PointsMaterial({
    size: 0.16,
    map: snowTex,
    transparent: true,
    opacity: 0.86,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    color: 0xe0f2fe,
  });
  const snowPoints = new THREE.Points(snowGeo, snowMat);
  root.add(snowPoints);
  geometries.push(snowGeo);
  materials.push(snowMat);
  textures.push(snowTex);

  // 2. Realistic Capped Snow Accumulation Layer on the Floor
  const snowBankGeo = new THREE.CircleGeometry(13.5, 48);
  snowBankGeo.rotateX(-Math.PI / 2);
  const bankPos = snowBankGeo.attributes.position;
  for (let i = 0; i < bankPos.count; i++) {
    const x = bankPos.getX(i);
    const z = bankPos.getZ(i);
    const dist = Math.hypot(x, z);
    // Gentle organic drift mounds, tapering cleanly near the edges
    const edgeFade = Math.max(0, 1 - dist / 13.5);
    const mound = (Math.sin(x * 0.55) * Math.cos(z * 0.55) * 0.5 + 0.5) * 0.08 * edgeFade;
    bankPos.setY(i, mound);
  }
  snowBankGeo.computeVertexNormals();

  const snowBankMat = new THREE.MeshStandardMaterial({
    color: 0xe2eef8,
    roughness: 0.88,
    metalness: 0.04,
    transparent: true,
    opacity: 0.08,
    emissive: 0xbae6fd,
    emissiveIntensity: 0.06,
    depthWrite: false,
  });
  const snowBankMesh = new THREE.Mesh(snowBankGeo, snowBankMat);
  snowBankMesh.position.y = 0.008;
  snowBankMesh.scale.y = 0.15;
  root.add(snowBankMesh);
  geometries.push(snowBankGeo);
  materials.push(snowBankMat);

  // 3. Subtle Ice / Frost Rim Accents Forming Around the Sovereign Stage
  const frostRingGeo = new THREE.RingGeometry(6.8, 7.15, 64);
  frostRingGeo.rotateX(-Math.PI / 2);
  const frostRingMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    roughness: 0.22,
    metalness: 0.35,
    transparent: true,
    opacity: 0.14,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.32,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const frostRingMesh = new THREE.Mesh(frostRingGeo, frostRingMat);
  frostRingMesh.position.y = 0.014;
  root.add(frostRingMesh);
  geometries.push(frostRingGeo);
  materials.push(frostRingMat);

  // 4. Christmas Day (December 25) Special: 3D Santa Hat on the Central Sovereign Hub
  // Built in December so users can also preview it via the Dec 25 pill toggle
  const santaHat = createChristmasHatGroup(geometries, materials);
  santaHat.visible = status.isChristmasDay;
  root.add(santaHat);

  let winterEnabled = true;
  let elapsedSeconds = 0;
  let currentAccumulation = computeSnowAccumulation(status, 0);

  return {
    status,
    update(dt: number) {
      if (!winterEnabled) return false;
      elapsedSeconds += dt;
      currentAccumulation = computeSnowAccumulation(status, elapsedSeconds);

      // Animate falling snowflakes with gentle wind sway
      const posAttr = snowGeo.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < flakeCount; i++) {
        const idx = i * 3;
        arr[idx + 1] -= speeds[i] * dt;
        arr[idx] += Math.sin(elapsedSeconds * 0.7 + drifts[i]) * 0.18 * dt;
        arr[idx + 2] += Math.cos(elapsedSeconds * 0.5 + drifts[i]) * 0.12 * dt;

        if (arr[idx + 1] < 0.02) {
          arr[idx + 1] = maxHeight;
          arr[idx] = (Math.random() - 0.5) * spreadX;
          arr[idx + 2] = (Math.random() - 0.5) * spreadZ;
        }
      }
      posAttr.needsUpdate = true;

      // Gradually deepen snow blanket and frost shimmer up to realistic cap
      snowBankMesh.scale.y = 0.12 + currentAccumulation * 1.15;
      snowBankMat.opacity = 0.06 + currentAccumulation * 0.32;
      frostRingMat.opacity = 0.1 + currentAccumulation * 0.28;
      frostRingMat.emissiveIntensity = 0.22 + currentAccumulation * 0.35;

      // Subtle festive bob on Christmas Day Santa hat
      if (santaHat.visible) {
        santaHat.position.y = 2.95 + Math.sin(elapsedSeconds * 1.4) * 0.035;
        santaHat.rotation.z = Math.sin(elapsedSeconds * 0.9) * 0.04;
      }

      return true;
    },
    getAccumulation() {
      return currentAccumulation;
    },
    setWinterEnabled(enabled: boolean) {
      winterEnabled = enabled;
      root.visible = enabled;
    },
    setChristmasHatPreview(enabled: boolean) {
      santaHat.visible = enabled;
    },
    dispose() {
      scene.remove(root);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
