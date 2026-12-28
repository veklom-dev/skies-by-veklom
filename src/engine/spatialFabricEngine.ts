export type SpatialCellStatus = 'warm-standby' | 'running' | 'staged' | 'blocked' | 'sealed';
export type SpatialRuntime = 'Firecracker KVM' | 'WASI 0.2 WIT' | 'Kata + Tetragon' | 'SEV-SNP Enclave';
export type SpatialCloudId = 'aws' | 'azure' | 'gcp' | 'cloudflare';
export type CameraPreset = 'overview' | 'private-side' | 'boundary';
export type VLinkSwitchMode = 'stealth' | 'turbo' | 'hyper';
export type CloudCouplingMode = 'intertwined' | 'separated';

export interface VLinkSwitchProfile {
  id: VLinkSwitchMode;
  label: string;
  shortLabel: string;
  renderSummary: string;
  transportCue: string;
  targetSpinUpMs: string;
}

export const VLINK_SWITCH_PROFILES: Record<VLinkSwitchMode, VLinkSwitchProfile> = {
  stealth: {
    id: 'stealth',
    label: 'Stealth',
    shortLabel: 'STEALTH',
    renderSummary: 'Low-glare matte slate · zero eye fatigue · silent 0-TCP perimeter',
    transportCue: 'QUIC UDP/443 (Ch. 100000) · 0 TCP',
    targetSpinUpMs: '9.2 ms',
  },
  turbo: {
    id: 'turbo',
    label: 'Turbo Pistons',
    shortLabel: 'TURBO',
    renderSummary: 'Pre-warmed snapshot pistons primed · instant <1 frame GPU claim',
    transportCue: '0-RTT VLink · Pistons Warm',
    targetSpinUpMs: '7.4 ms',
  },
  hyper: {
    id: 'hyper',
    label: 'Hyper Flow',
    shortLabel: 'HYPER',
    renderSummary: 'Full luminous VLink optical conduits · rapid spatial camera snap',
    transportCue: 'Max Optical Flow · Worker Offloaded',
    targetSpinUpMs: '5.8 ms',
  },
};

export interface SpatialLifecycleStep {
  id: string;
  label: string;
  done: boolean;
}

export type SecSwitchRoute = 'local' | 'hybrid-burst';
export type VChipSwitchRoute = 'private' | 'cloud-burst';
export type VirtualDbSwitchRoute = 'private' | 'cloud-cache';
export type VGpuPowerRail = 'eco-private' | 'balanced-hybrid' | 'surge-cloud';
export type ComputeTargetMode = 'cpu' | 'both' | 'gpu';
export type SwitchboardPresetId = 'all-private' | 'hybrid-smart' | 'cloud-surge';

export interface ComputeSwitchboardState {
  computeTarget: ComputeTargetMode;
  cpuAllocationPct: number;
  secMode: SecSwitchRoute;
  vchipRoute: VChipSwitchRoute;
  virtualDbRoute: VirtualDbSwitchRoute;
  vgpuRail: VGpuPowerRail;
}

export interface SwitchboardTelemetry {
  computeTarget: ComputeTargetMode;
  cpuAllocationPct: number;
  gpuAllocationPct: number;
  cpuOpsPerSecK: number;
  vchipDispatchLatencyUs: number;
  privateComputePct: number;
  cloudBurstPct: number;
  allocatedTflops: number;
  throughputTokPerSec: number;
  estimatedHourlyUsd: number;
  allCloudBaselineHourlyUsd: number;
  savingsVsAllCloudPct: number;
  activePowerWatts: number;
  privateDataExposedBytes: 0;
  activePreset: SwitchboardPresetId | 'custom';
}

export const SWITCHBOARD_PRESETS: Record<
  SwitchboardPresetId,
  { id: SwitchboardPresetId; label: string; summary: string; config: ComputeSwitchboardState }
> = {
  'all-private': {
    id: 'all-private',
    label: 'All-Private (Cheapest)',
    summary: '100% local private compute · zero cloud inference spend · CPU-led',
    config: {
      computeTarget: 'cpu',
      cpuAllocationPct: 80,
      secMode: 'local',
      vchipRoute: 'private',
      virtualDbRoute: 'private',
      vgpuRail: 'eco-private',
    },
  },
  'hybrid-smart': {
    id: 'hybrid-smart',
    label: 'Hybrid Smart',
    summary: 'Balanced CPU + GPU dual pipeline · SEC & VirtualDB private',
    config: {
      computeTarget: 'both',
      cpuAllocationPct: 50,
      secMode: 'local',
      vchipRoute: 'cloud-burst',
      virtualDbRoute: 'private',
      vgpuRail: 'balanced-hybrid',
    },
  },
  'cloud-surge': {
    id: 'cloud-surge',
    label: 'Cloud Surge (Max Power)',
    summary: 'GPU-heavy cloud burst across all 4 vChip rails · 0 B private exposure',
    config: {
      computeTarget: 'gpu',
      cpuAllocationPct: 15,
      secMode: 'hybrid-burst',
      vchipRoute: 'cloud-burst',
      virtualDbRoute: 'cloud-cache',
      vgpuRail: 'surge-cloud',
    },
  },
};

export interface SpatialCellSlot {
  slotIndex: number;
  id: string;
  name: string;
  runtime: SpatialRuntime;
  status: SpatialCellStatus;
  linkedCloudId: SpatialCloudId;
  x: number;
  z: number;
  bootMs: number;
  hostOriginDiffBytes: number;
  unauthorizedCostUsd: number;
  merkleRoot: string;
  lastEvent: string;
}

export interface SpatialCloudBeacon {
  id: SpatialCloudId;
  label: string;
  protocol: string;
  linked: boolean;
  x: number;
  y: number;
  z: number;
  accentHex: number;
}

export interface SpatialFabricState {
  cells: SpatialCellSlot[];
  clouds: SpatialCloudBeacon[];
  selectedSlotIndex: number;
  activeBeam: {
    cloudId: SpatialCloudId;
    slotIndex: number;
    tone: 'proposal' | 'blocked' | 'sealed';
  } | null;
  workerJobsCompleted: number;
  lastWorkerComputeMs: number;
  merkleChainHead: string;
  lastSummary: string;
  vlinkMode: VLinkSwitchMode;
  cloudCoupling: CloudCouplingMode;
  switchboard: ComputeSwitchboardState;
}

export type SpatialWorkerCommand =
  | { type: 'SPIN_UP_CELL'; name: string; runtime?: SpatialRuntime; cloudId?: SpatialCloudId }
  | { type: 'SIMULATE_ATTACK'; slotIndex: number }
  | { type: 'STAGE_PATCH'; slotIndex: number }
  | { type: 'SEAL_COLD_KEY'; slotIndex: number }
  | { type: 'TOGGLE_CLOUD'; cloudId: SpatialCloudId }
  | { type: 'RECLAIM_CELL'; slotIndex: number }
  | { type: 'SET_VLINK_MODE'; mode: VLinkSwitchMode }
  | { type: 'SET_CLOUD_COUPLING'; mode: CloudCouplingMode }
  | { type: 'UPDATE_SWITCHBOARD'; patch: Partial<ComputeSwitchboardState> }
  | { type: 'APPLY_SWITCHBOARD_PRESET'; preset: SwitchboardPresetId };

export interface SpatialCommandResult {
  ok: boolean;
  error?: string;
  state: SpatialFabricState;
  workerComputeMs: number;
  payloadBytes: number;
}

export const SPATIAL_POOL_CAPACITY = 8;

const SLOT_COORDS: { x: number; z: number }[] = [
  { x: -3.6, z: -1.35 },
  { x: -1.2, z: -1.35 },
  { x: 1.2, z: -1.35 },
  { x: 3.6, z: -1.35 },
  { x: -3.6, z: 1.45 },
  { x: -1.2, z: 1.45 },
  { x: 1.2, z: 1.45 },
  { x: 3.6, z: 1.45 },
];

export function deterministicDigestHex(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b1;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const partA = (h1 >>> 0).toString(16).padStart(8, '0');
  const partB = (h2 >>> 0).toString(16).padStart(8, '0');
  const partC = ((h1 ^ (h2 >>> 3)) >>> 0).toString(16).padStart(8, '0');
  const partD = ((h2 ^ (h1 << 5)) >>> 0).toString(16).padStart(8, '0');
  return `${partA}${partB}${partC}${partD}`;
}

export function createInitialSpatialFabricState(): SpatialFabricState {
  const clouds: SpatialCloudBeacon[] = [
    {
      id: 'aws',
      label: 'AWS Bedrock',
      protocol: 'Cedar + Nitro VLink',
      linked: true,
      x: -3.9,
      y: 3.75,
      z: -1.1,
      accentHex: 0x38bdf8,
    },
    {
      id: 'azure',
      label: 'Azure Foundry',
      protocol: 'Entra OBO + Kata',
      linked: true,
      x: -1.3,
      y: 4.0,
      z: -1.9,
      accentHex: 0x60a5fa,
    },
    {
      id: 'gcp',
      label: 'Google Sovereign',
      protocol: 'OMS + External KMS',
      linked: true,
      x: 1.3,
      y: 4.0,
      z: -1.9,
      accentHex: 0x34d399,
    },
    {
      id: 'cloudflare',
      label: 'Cloudflare Edge',
      protocol: 'WASI WIT · 0 TCP',
      linked: false,
      x: 3.9,
      y: 3.75,
      z: -1.1,
      accentHex: 0xf59e0b,
    },
  ];

  const seedActive: {
    name: string;
    runtime: SpatialRuntime;
    cloudId: SpatialCloudId;
    bootMs: number;
    status: SpatialCellStatus;
    event: string;
  }[] = [
    {
      name: 'payments-core',
      runtime: 'Firecracker KVM',
      cloudId: 'aws',
      bootMs: 7.4,
      status: 'running',
      event: 'Mounted 0444 :ro · VLink QUIC UDP/443 (Ch. 100000) active',
    },
    {
      name: 'mcp-ledger',
      runtime: 'WASI 0.2 WIT',
      cloudId: 'gcp',
      bootMs: 0.8,
      status: 'sealed',
      event: 'Cold Key sealed · ML-DSA-65 Merkle receipt committed',
    },
    {
      name: 'pg16-mirror',
      runtime: 'Kata + Tetragon',
      cloudId: 'azure',
      bootMs: 9.2,
      status: 'staged',
      event: 'Cloud proposal staged in Bucket B RAM · awaiting Cold Key',
    },
  ];

  const cells: SpatialCellSlot[] = SLOT_COORDS.map((coord, idx) => {
    const seed = seedActive[idx];
    if (seed) {
      return {
        slotIndex: idx,
        id: `cell-slot-${idx}`,
        name: seed.name,
        runtime: seed.runtime,
        status: seed.status,
        linkedCloudId: seed.cloudId,
        x: coord.x,
        z: coord.z,
        bootMs: seed.bootMs,
        hostOriginDiffBytes: 0,
        unauthorizedCostUsd: 0,
        merkleRoot: deterministicDigestHex(`genesis:${seed.name}:${idx}`),
        lastEvent: seed.event,
      };
    }
    return {
      slotIndex: idx,
      id: `cell-slot-${idx}`,
      name: `warm-slot-0${idx + 1}`,
      runtime: 'Firecracker KVM',
      status: 'warm-standby',
      linkedCloudId: 'aws',
      x: coord.x,
      z: coord.z,
      bootMs: 0,
      hostOriginDiffBytes: 0,
      unauthorizedCostUsd: 0,
      merkleRoot: deterministicDigestHex(`warm:${idx}`),
      lastEvent: 'Pre-warmed snapshot + GPU mesh ready (<10 ms spin-up)',
    };
  });

  return {
    cells,
    clouds,
    selectedSlotIndex: 0,
    activeBeam: {
      cloudId: 'aws',
      slotIndex: 0,
      tone: 'proposal',
    },
    workerJobsCompleted: 3,
    lastWorkerComputeMs: 0.14,
    merkleChainHead: deterministicDigestHex('skies-spatial-genesis-v1'),
    lastSummary: '3 sovereign cells live · 5 pre-warmed Firecracker pistons spinning on 0-TCP VLink.',
    vlinkMode: 'turbo',
    cloudCoupling: 'intertwined',
    switchboard: { ...SWITCHBOARD_PRESETS['hybrid-smart'].config },
  };
}

export function computeSwitchboardTelemetry(state: SpatialFabricState): SwitchboardTelemetry {
  const sw = state.switchboard;
  const activeCount = Math.max(1, state.cells.filter((c) => c.status !== 'warm-standby').length);

  const cpuAllocationPct = Math.min(100, Math.max(0, Math.round(sw.cpuAllocationPct)));
  const gpuAllocationPct = 100 - cpuAllocationPct;
  const cpuFactor = 0.35 + (cpuAllocationPct / 100) * 1.15;
  const gpuFactor = 0.35 + (gpuAllocationPct / 100) * 1.25;

  // Private compute share weights across the 4 vChip circuit rails (total = 100%)
  const secPriv = sw.secMode === 'local' ? 20 : 6;
  const vchipPriv = sw.vchipRoute === 'private' ? 25 : 5;
  const vdbPriv = sw.virtualDbRoute === 'private' ? 20 : 6;
  const vgpuPriv =
    sw.vgpuRail === 'eco-private' ? 35 : sw.vgpuRail === 'balanced-hybrid' ? 18 : 3;

  const privateComputePct = Math.min(100, Math.max(0, secPriv + vchipPriv + vdbPriv + vgpuPriv));
  const cloudBurstPct = 100 - privateComputePct;

  // Deterministic GPU compute capacity (TFLOPS) & CPU orchestration/SEC throughput (kOps/s)
  const baseTflops =
    (sw.secMode === 'local' ? 8 : 26) +
    (sw.vchipRoute === 'private' ? 12 : 68) +
    (sw.virtualDbRoute === 'private' ? 6 : 24) +
    (sw.vgpuRail === 'eco-private' ? 14 : sw.vgpuRail === 'balanced-hybrid' ? 84 : 196);
  const vmScale = 1 + (activeCount - 1) * 0.12;
  const allocatedTflops = Math.round(baseTflops * vmScale * gpuFactor);

  const baseCpuOpsK =
    (sw.secMode === 'local' ? 48 : 82) +
    (sw.vchipRoute === 'private' ? 54 : 96) +
    (sw.virtualDbRoute === 'private' ? 42 : 70) +
    activeCount * 12;
  const cpuOpsPerSecK = Math.round(baseCpuOpsK * cpuFactor);

  // Die-level zero-copy vChip dispatch latency (µs) — stays sub-50µs vs multi-ms TCP proxies
  const vchipDispatchLatencyUs = Math.round(
    12 + (cloudBurstPct / 100) * 24 + (sw.computeTarget === 'both' ? 0 : 2)
  );

  const baseTok =
    (sw.secMode === 'local' ? 18 : 54) +
    (sw.vchipRoute === 'private' ? 24 : 140) +
    (sw.virtualDbRoute === 'private' ? 14 : 46) +
    (sw.vgpuRail === 'eco-private' ? 22 : sw.vgpuRail === 'balanced-hybrid' ? 165 : 390);
  const throughputTokPerSec = Math.round(
    baseTok * (1 + (activeCount - 1) * 0.08) * (0.55 + (gpuAllocationPct / 100) * 0.85)
  );

  // Realistic hourly cost (local private electricity/amortized vs cloud burst GPU/enclave)
  const hourly =
    0.08 +
    (sw.secMode === 'local' ? 0.02 : 0.34) +
    (sw.vchipRoute === 'private' ? 0.03 : 0.92) +
    (sw.virtualDbRoute === 'private' ? 0.02 : 0.42) +
    (sw.vgpuRail === 'eco-private' ? 0.05 : sw.vgpuRail === 'balanced-hybrid' ? 1.15 : 2.95) *
      (0.5 + (gpuAllocationPct / 100) * 0.7) +
    (activeCount - 1) * (cloudBurstPct > 0 ? 0.09 : 0.01);
  const estimatedHourlyUsd = Number(hourly.toFixed(2));
  const allCloudBaselineHourlyUsd = Number((4.8 + (activeCount - 1) * 0.14).toFixed(2));
  const savingsVsAllCloudPct = Math.max(
    0,
    Math.min(99, Math.round(((allCloudBaselineHourlyUsd - estimatedHourlyUsd) / allCloudBaselineHourlyUsd) * 100))
  );

  const activePowerWatts =
    (sw.vgpuRail === 'eco-private' ? 35 : sw.vgpuRail === 'balanced-hybrid' ? 120 : 450) +
    (sw.vchipRoute === 'cloud-burst' ? 45 : 15) +
    activeCount * 8;

  let activePreset: SwitchboardPresetId | 'custom' = 'custom';
  for (const presetId of ['all-private', 'hybrid-smart', 'cloud-surge'] as SwitchboardPresetId[]) {
    const cfg = SWITCHBOARD_PRESETS[presetId].config;
    if (
      cfg.computeTarget === sw.computeTarget &&
      cfg.cpuAllocationPct === sw.cpuAllocationPct &&
      cfg.secMode === sw.secMode &&
      cfg.vchipRoute === sw.vchipRoute &&
      cfg.virtualDbRoute === sw.virtualDbRoute &&
      cfg.vgpuRail === sw.vgpuRail
    ) {
      activePreset = presetId;
      break;
    }
  }

  return {
    computeTarget: sw.computeTarget,
    cpuAllocationPct,
    gpuAllocationPct,
    cpuOpsPerSecK,
    vchipDispatchLatencyUs,
    privateComputePct,
    cloudBurstPct,
    allocatedTflops,
    throughputTokPerSec,
    estimatedHourlyUsd,
    allCloudBaselineHourlyUsd,
    savingsVsAllCloudPct,
    activePowerWatts,
    privateDataExposedBytes: 0,
    activePreset,
  };
}

export function computeLifecycleSteps(state: SpatialFabricState): SpatialLifecycleStep[] {
  const hasWarmPool = state.cells.length === SPATIAL_POOL_CAPACITY;
  const hasActiveCell = state.cells.some((c) => c.status !== 'warm-standby');
  const hasCloudBridge = state.clouds.some((cl) => cl.linked);
  const hasVerifiedBoundary = state.cells.some((c) => c.status === 'blocked' || c.status === 'sealed');
  const hasColdKeySeal = state.cells.some((c) => c.status === 'sealed');

  return [
    { id: 'pool', label: '1. Pistons Warm', done: hasWarmPool },
    { id: 'cell', label: '2. Cell Active', done: hasActiveCell },
    { id: 'cloud', label: '3. VLink Cloud', done: hasCloudBridge },
    { id: 'verify', label: '4. Gate Verified', done: hasVerifiedBoundary },
    { id: 'seal', label: '5. Cold Key Sealed', done: hasColdKeySeal },
  ];
}

export function processSpatialCommand(
  prev: SpatialFabricState,
  cmd: SpatialWorkerCommand
): SpatialCommandResult {
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;

  if (cmd.type === 'SPIN_UP_CELL') {
    const cleanName = cmd.name.trim().replace(/\s+/g, '-').toLowerCase();
    if (!cleanName) {
      return {
        ok: false,
        error: 'Enter a container or repo name to claim a pre-warmed slot.',
        state: prev,
        workerComputeMs: 0.04,
        payloadBytes: 24,
      };
    }

    const warmSlot = prev.cells.find((c) => c.status === 'warm-standby');
    if (!warmSlot) {
      return {
        ok: false,
        error: `All ${SPATIAL_POOL_CAPACITY} pre-warmed slots are active. Reclaim a cell to reuse its GPU + microVM slot.`,
        state: prev,
        workerComputeMs: 0.05,
        payloadBytes: 28,
      };
    }

    const runtime = cmd.runtime ?? 'Firecracker KVM';
    const linkedCloud =
      cmd.cloudId ?? prev.clouds.find((c) => c.linked)?.id ?? 'aws';
    const bootMs =
      runtime === 'WASI 0.2 WIT' ? 0.7 : runtime === 'Firecracker KVM' ? 6.8 : 9.6;
    const nextHead = deterministicDigestHex(`${prev.merkleChainHead}:spin:${cleanName}:${warmSlot.slotIndex}`);

    const cells = prev.cells.map((c) =>
      c.slotIndex === warmSlot.slotIndex
        ? {
            ...c,
            name: cleanName,
            runtime,
            status: 'running' as SpatialCellStatus,
            linkedCloudId: linkedCloud,
            bootMs,
            hostOriginDiffBytes: 0,
            unauthorizedCostUsd: 0,
            merkleRoot: nextHead,
            lastEvent: `Claimed pre-warmed slot #${warmSlot.slotIndex + 1} in ${bootMs} ms · 0444 :ro`,
          }
        : c
    );

    const t1 = typeof performance !== 'undefined' ? performance.now() : 0.12;
    const computeMs = Number(Math.max(0.08, t1 - t0).toFixed(2));

    return {
      ok: true,
      workerComputeMs: computeMs,
      payloadBytes: 43,
      state: {
        ...prev,
        cells,
        selectedSlotIndex: warmSlot.slotIndex,
        activeBeam: {
          cloudId: linkedCloud,
          slotIndex: warmSlot.slotIndex,
          tone: 'proposal',
        },
        workerJobsCompleted: prev.workerJobsCompleted + 1,
        lastWorkerComputeMs: computeMs,
        merkleChainHead: nextHead,
        lastSummary: `Spun up ${cleanName} from pre-warmed pool in ${bootMs} ms (0 B host diff · VLink QUIC UDP/443 Ch. 100000).`,
      },
    };
  }

  if (cmd.type === 'SIMULATE_ATTACK') {
    const target = prev.cells[cmd.slotIndex];
    if (!target || target.status === 'warm-standby') {
      return {
        ok: false,
        error: 'Select an active sovereign cell to run the adversarial egress test.',
        state: prev,
        workerComputeMs: 0.04,
        payloadBytes: 24,
      };
    }

    const nextHead = deterministicDigestHex(`${prev.merkleChainHead}:block:${target.name}`);
    const cells = prev.cells.map((c) =>
      c.slotIndex === target.slotIndex
        ? {
            ...c,
            status: 'blocked' as SpatialCellStatus,
            hostOriginDiffBytes: 0,
            unauthorizedCostUsd: 0,
            merkleRoot: nextHead,
            lastEvent:
              'eBPF Tetragon SIGKILL + Bucket B key shredded (15.1 µs) · 0 B host diff · $0.00',
          }
        : c
    );

    const t1 = typeof performance !== 'undefined' ? performance.now() : 0.11;
    const computeMs = Number(Math.max(0.07, t1 - t0).toFixed(2));

    return {
      ok: true,
      workerComputeMs: computeMs,
      payloadBytes: 38,
      state: {
        ...prev,
        cells,
        selectedSlotIndex: target.slotIndex,
        activeBeam: {
          cloudId: target.linkedCloudId,
          slotIndex: target.slotIndex,
          tone: 'blocked',
        },
        workerJobsCompleted: prev.workerJobsCompleted + 1,
        lastWorkerComputeMs: computeMs,
        merkleChainHead: nextHead,
        lastSummary: `Blocked exfiltration on ${target.name} at the VLink Gate. Bucket B evaporated; ΔC = $0.00.`,
      },
    };
  }

  if (cmd.type === 'STAGE_PATCH') {
    const target = prev.cells[cmd.slotIndex];
    if (!target || target.status === 'warm-standby') {
      return {
        ok: false,
        error: 'Select an active cell to stage a cloud proposal.',
        state: prev,
        workerComputeMs: 0.04,
        payloadBytes: 24,
      };
    }

    const nextHead = deterministicDigestHex(`${prev.merkleChainHead}:stage:${target.name}`);
    const cells = prev.cells.map((c) =>
      c.slotIndex === target.slotIndex
        ? {
            ...c,
            status: 'staged' as SpatialCellStatus,
            merkleRoot: nextHead,
            lastEvent:
              'Cloud patch staged in Bucket B CoW RAM · Cedar PASS · awaiting YOUR Cold Key',
          }
        : c
    );

    const t1 = typeof performance !== 'undefined' ? performance.now() : 0.1;
    const computeMs = Number(Math.max(0.06, t1 - t0).toFixed(2));

    return {
      ok: true,
      workerComputeMs: computeMs,
      payloadBytes: 41,
      state: {
        ...prev,
        cells,
        selectedSlotIndex: target.slotIndex,
        activeBeam: {
          cloudId: target.linkedCloudId,
          slotIndex: target.slotIndex,
          tone: 'proposal',
        },
        workerJobsCompleted: prev.workerJobsCompleted + 1,
        lastWorkerComputeMs: computeMs,
        merkleChainHead: nextHead,
        lastSummary: `Staged cloud proposal inside ${target.name} Bucket B RAM. Host origin remains 0 B untouched.`,
      },
    };
  }

  if (cmd.type === 'SEAL_COLD_KEY') {
    const target = prev.cells[cmd.slotIndex];
    if (!target || target.status === 'warm-standby') {
      return {
        ok: false,
        error: 'Select an active cell before sealing with your physical FIDO2 Cold Key.',
        state: prev,
        workerComputeMs: 0.04,
        payloadBytes: 24,
      };
    }

    const nextHead = deterministicDigestHex(`${prev.merkleChainHead}:seal:${target.name}:${prev.workerJobsCompleted}`);
    const cells = prev.cells.map((c) =>
      c.slotIndex === target.slotIndex
        ? {
            ...c,
            status: 'sealed' as SpatialCellStatus,
            merkleRoot: nextHead,
            lastEvent: `FIDO2 Cold Key AAL3 verified · ML-DSA-65 receipt ${nextHead.slice(0, 12)}…`,
          }
        : c
    );

    const t1 = typeof performance !== 'undefined' ? performance.now() : 0.15;
    const computeMs = Number(Math.max(0.09, t1 - t0).toFixed(2));

    return {
      ok: true,
      workerComputeMs: computeMs,
      payloadBytes: 43,
      state: {
        ...prev,
        cells,
        selectedSlotIndex: target.slotIndex,
        activeBeam: {
          cloudId: target.linkedCloudId,
          slotIndex: target.slotIndex,
          tone: 'sealed',
        },
        workerJobsCompleted: prev.workerJobsCompleted + 1,
        lastWorkerComputeMs: computeMs,
        merkleChainHead: nextHead,
        lastSummary: `YOU sealed ${target.name} with FIDO2 Cold Key. Immutable CBOR Merkle head: ${nextHead.slice(0, 12)}…`,
      },
    };
  }

  if (cmd.type === 'TOGGLE_CLOUD') {
    const clouds = prev.clouds.map((cl) =>
      cl.id === cmd.cloudId ? { ...cl, linked: !cl.linked } : cl
    );
    const toggled = clouds.find((cl) => cl.id === cmd.cloudId);
    const anyLinked = clouds.some((cl) => cl.linked);
    const nextCoupling: CloudCouplingMode = anyLinked ? 'intertwined' : 'separated';
    const nextSwitchboard =
      !anyLinked
        ? { ...SWITCHBOARD_PRESETS['all-private'].config }
        : prev.cloudCoupling === 'separated' && anyLinked
          ? { ...SWITCHBOARD_PRESETS['hybrid-smart'].config }
          : prev.switchboard;
    const t1 = typeof performance !== 'undefined' ? performance.now() : 0.08;
    const computeMs = Number(Math.max(0.05, t1 - t0).toFixed(2));

    return {
      ok: true,
      workerComputeMs: computeMs,
      payloadBytes: 23,
      state: {
        ...prev,
        clouds,
        cloudCoupling: nextCoupling,
        switchboard: nextSwitchboard,
        activeBeam:
          toggled && toggled.linked
            ? { cloudId: toggled.id, slotIndex: prev.selectedSlotIndex, tone: 'proposal' }
            : prev.activeBeam?.cloudId === cmd.cloudId
              ? null
              : prev.activeBeam,
        workerJobsCompleted: prev.workerJobsCompleted + 1,
        lastWorkerComputeMs: computeMs,
        lastSummary: toggled
          ? `${toggled.label} ${toggled.linked ? 'linked via VLink QUIC UDP/443 (Ch. 100000)' : 'severed cleanly at the Sovereign Gate'}.`
          : prev.lastSummary,
      },
    };
  }

  if (cmd.type === 'SET_VLINK_MODE') {
    const profile = VLINK_SWITCH_PROFILES[cmd.mode];
    const t1 = typeof performance !== 'undefined' ? performance.now() : 0.06;
    const computeMs = Number(Math.max(0.05, t1 - t0).toFixed(2));
    return {
      ok: true,
      workerComputeMs: computeMs,
      payloadBytes: 18,
      state: {
        ...prev,
        vlinkMode: cmd.mode,
        workerJobsCompleted: prev.workerJobsCompleted + 1,
        lastWorkerComputeMs: computeMs,
        lastSummary: `VLink Switch → ${profile.label}: ${profile.renderSummary}.`,
      },
    };
  }

  if (cmd.type === 'SET_CLOUD_COUPLING') {
    const t1 = typeof performance !== 'undefined' ? performance.now() : 0.06;
    const computeMs = Number(Math.max(0.05, t1 - t0).toFixed(2));
    const isSeparated = cmd.mode === 'separated';
    const clouds = prev.clouds.map((cl) => ({
      ...cl,
      linked: isSeparated ? false : cl.id !== 'cloudflare',
    }));
    const nextSwitchboard: ComputeSwitchboardState = isSeparated
      ? { ...SWITCHBOARD_PRESETS['all-private'].config }
      : { ...SWITCHBOARD_PRESETS['hybrid-smart'].config };
    const nextHead = deterministicDigestHex(`${prev.merkleChainHead}:coupling:${cmd.mode}`);

    return {
      ok: true,
      workerComputeMs: computeMs,
      payloadBytes: 23,
      state: {
        ...prev,
        clouds,
        cloudCoupling: cmd.mode,
        switchboard: nextSwitchboard,
        activeBeam: isSeparated
          ? null
          : { cloudId: 'aws', slotIndex: prev.selectedSlotIndex, tone: 'proposal' },
        merkleChainHead: nextHead,
        workerJobsCompleted: prev.workerJobsCompleted + 1,
        lastWorkerComputeMs: computeMs,
        lastSummary: isSeparated
          ? 'Master Switch CUT (CR0=0x01): Cloud and Private Side physically separated (Air-Gap · 100% Private · 0 Cloud Links).'
          : 'Master Switch INTERTWINED (CR0=0x03): Elastic Cloud power routed through VLink Gate (0 B private data exposed).',
      },
    };
  }

  if (cmd.type === 'UPDATE_SWITCHBOARD' || cmd.type === 'APPLY_SWITCHBOARD_PRESET') {
    let nextSwitchboard: ComputeSwitchboardState;
    if (cmd.type === 'APPLY_SWITCHBOARD_PRESET') {
      nextSwitchboard = { ...SWITCHBOARD_PRESETS[cmd.preset].config };
    } else {
      const merged: ComputeSwitchboardState = { ...prev.switchboard, ...cmd.patch };
      if (cmd.patch.computeTarget !== undefined && cmd.patch.cpuAllocationPct === undefined) {
        merged.cpuAllocationPct =
          cmd.patch.computeTarget === 'cpu' ? 85 : cmd.patch.computeTarget === 'gpu' ? 15 : 50;
      } else if (cmd.patch.cpuAllocationPct !== undefined && cmd.patch.computeTarget === undefined) {
        const clamped = Math.min(100, Math.max(0, Math.round(cmd.patch.cpuAllocationPct)));
        merged.cpuAllocationPct = clamped;
        merged.computeTarget = clamped >= 75 ? 'cpu' : clamped <= 25 ? 'gpu' : 'both';
      }
      nextSwitchboard = merged;
    }
    const nextStateBase: SpatialFabricState = {
      ...prev,
      switchboard: nextSwitchboard,
    };
    const telemetry = computeSwitchboardTelemetry(nextStateBase);
    const shouldIntertwine = telemetry.cloudBurstPct > 0;
    const nextClouds =
      shouldIntertwine && prev.cloudCoupling === 'separated'
        ? prev.clouds.map((cl) => ({ ...cl, linked: cl.id !== 'cloudflare' }))
        : prev.clouds;
    const nextCoupling: CloudCouplingMode =
      telemetry.cloudBurstPct === 0 && !nextClouds.some((cl) => cl.linked)
        ? 'separated'
        : shouldIntertwine
          ? 'intertwined'
          : prev.cloudCoupling;
    const t1 = typeof performance !== 'undefined' ? performance.now() : 0.07;
    const computeMs = Number(Math.max(0.05, t1 - t0).toFixed(2));
    const nextHead = deterministicDigestHex(
      `${prev.merkleChainHead}:sw:${nextSwitchboard.computeTarget}:${nextSwitchboard.cpuAllocationPct}:${nextSwitchboard.secMode}:${nextSwitchboard.vchipRoute}:${nextSwitchboard.virtualDbRoute}:${nextSwitchboard.vgpuRail}`
    );

    return {
      ok: true,
      workerComputeMs: computeMs,
      payloadBytes: 23,
      state: {
        ...nextStateBase,
        clouds: nextClouds,
        cloudCoupling: nextCoupling,
        merkleChainHead: nextHead,
        workerJobsCompleted: prev.workerJobsCompleted + 1,
        lastWorkerComputeMs: computeMs,
        lastSummary: `vChip Switchboard: ${telemetry.cpuAllocationPct}% CPU / ${telemetry.gpuAllocationPct}% GPU · ${telemetry.privateComputePct}% Private (${telemetry.allocatedTflops} TFLOPS · ${telemetry.vchipDispatchLatencyUs} µs dispatch · 0 B exposed).`,
      },
    };
  }

  // RECLAIM_CELL
  const target = prev.cells[cmd.slotIndex];
  if (!target || target.status === 'warm-standby') {
    return {
      ok: false,
      error: 'Slot is already in pre-warmed standby.',
      state: prev,
      workerComputeMs: 0.04,
      payloadBytes: 20,
    };
  }

  const cells = prev.cells.map((c) =>
    c.slotIndex === target.slotIndex
      ? {
          ...c,
          name: `warm-slot-0${c.slotIndex + 1}`,
          status: 'warm-standby' as SpatialCellStatus,
          bootMs: 0,
          hostOriginDiffBytes: 0,
          unauthorizedCostUsd: 0,
          lastEvent: 'Bucket B evaporated · returned to pre-warmed snapshot pool',
        }
      : c
  );

  const t1 = typeof performance !== 'undefined' ? performance.now() : 0.09;
  const computeMs = Number(Math.max(0.05, t1 - t0).toFixed(2));

  return {
    ok: true,
    workerComputeMs: computeMs,
    payloadBytes: 26,
    state: {
      ...prev,
      cells,
      activeBeam:
        prev.activeBeam?.slotIndex === target.slotIndex ? null : prev.activeBeam,
      workerJobsCompleted: prev.workerJobsCompleted + 1,
      lastWorkerComputeMs: computeMs,
      lastSummary: `Evaporated ${target.name} and returned slot #${target.slotIndex + 1} to the pre-warmed pool.`,
    },
  };
}
