import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeLifecycleSteps,
  computeSwitchboardTelemetry,
  createInitialSpatialFabricState,
  processSpatialCommand,
  SPATIAL_POOL_CAPACITY,
  VLINK_SWITCH_PROFILES,
} from './spatialFabricEngine';

test('Initial spatial fabric pre-warms 8 container slots (3 active, 5 warm-standby) and 4 cloud beacons', () => {
  const initial = createInitialSpatialFabricState();
  assert.equal(initial.cells.length, SPATIAL_POOL_CAPACITY);
  assert.equal(initial.clouds.length, 4);

  const active = initial.cells.filter((c) => c.status !== 'warm-standby');
  const warm = initial.cells.filter((c) => c.status === 'warm-standby');
  assert.equal(active.length, 3);
  assert.equal(warm.length, 5);
  assert.equal(initial.clouds.filter((c) => c.linked).length, 3);
});

test('SPIN_UP_CELL claims next pre-warmed slot with 0 B host diff and rejects cleanly when pool is full', () => {
  let state = createInitialSpatialFabricState();

  const spin = processSpatialCommand(state, {
    type: 'SPIN_UP_CELL',
    name: 'edge-billing',
    runtime: 'Firecracker KVM',
    cloudId: 'aws',
  });
  assert.equal(spin.ok, true);
  assert.equal(spin.state.cells[3].name, 'edge-billing');
  assert.equal(spin.state.cells[3].status, 'running');
  assert.equal(spin.state.cells[3].hostOriginDiffBytes, 0);
  assert.equal(spin.state.selectedSlotIndex, 3);
  state = spin.state;

  // Fill remaining 4 warm slots
  for (let i = 0; i < 4; i++) {
    const res = processSpatialCommand(state, {
      type: 'SPIN_UP_CELL',
      name: `svc-${i}`,
    });
    assert.equal(res.ok, true);
    state = res.state;
  }

  // 9th spin-up should gracefully report pool exhaustion
  const overflow = processSpatialCommand(state, {
    type: 'SPIN_UP_CELL',
    name: 'overflow-cell',
  });
  assert.equal(overflow.ok, false);
  assert.ok(overflow.error?.includes('8 pre-warmed slots'));
});

test('SIMULATE_ATTACK blocks with $0.00 cost and SEAL_COLD_KEY advances deterministic Merkle chain', () => {
  const initial = createInitialSpatialFabricState();
  const prevHead = initial.merkleChainHead;

  const atk = processSpatialCommand(initial, { type: 'SIMULATE_ATTACK', slotIndex: 0 });
  assert.equal(atk.ok, true);
  assert.equal(atk.state.cells[0].status, 'blocked');
  assert.equal(atk.state.cells[0].hostOriginDiffBytes, 0);
  assert.equal(atk.state.cells[0].unauthorizedCostUsd, 0);
  assert.equal(atk.state.activeBeam?.tone, 'blocked');
  assert.notEqual(atk.state.merkleChainHead, prevHead);

  const seal = processSpatialCommand(atk.state, { type: 'SEAL_COLD_KEY', slotIndex: 0 });
  assert.equal(seal.ok, true);
  assert.equal(seal.state.cells[0].status, 'sealed');
  assert.equal(seal.state.activeBeam?.tone, 'sealed');
  assert.notEqual(seal.state.merkleChainHead, atk.state.merkleChainHead);

  const cloudToggle = processSpatialCommand(seal.state, { type: 'TOGGLE_CLOUD', cloudId: 'cloudflare' });
  assert.equal(cloudToggle.ok, true);
  assert.equal(cloudToggle.state.clouds.find((c) => c.id === 'cloudflare')?.linked, true);
});

test('SET_VLINK_MODE switches stealth/turbo/hyper cleanly and computeLifecycleSteps tracks end-to-end readiness', () => {
  const initial = createInitialSpatialFabricState();
  assert.equal(initial.vlinkMode, 'turbo');
  assert.equal(Object.keys(VLINK_SWITCH_PROFILES).length, 3);

  const hyper = processSpatialCommand(initial, { type: 'SET_VLINK_MODE', mode: 'hyper' });
  assert.equal(hyper.ok, true);
  assert.equal(hyper.state.vlinkMode, 'hyper');
  assert.ok(hyper.state.lastSummary.includes('Hyper Flow'));

  const stealth = processSpatialCommand(hyper.state, { type: 'SET_VLINK_MODE', mode: 'stealth' });
  assert.equal(stealth.ok, true);
  assert.equal(stealth.state.vlinkMode, 'stealth');
  assert.ok(stealth.state.lastSummary.includes('Stealth'));

  const steps = computeLifecycleSteps(stealth.state);
  assert.equal(steps.length, 5);
  assert.equal(steps.every((s) => s.done), true);
});

test('Switchboard routes compute across SEC/vChip/VirtualDB/vGPU with monotonic power/cost and 0 B private exposure', () => {
  const initial = createInitialSpatialFabricState();

  const allPriv = processSpatialCommand(initial, {
    type: 'APPLY_SWITCHBOARD_PRESET',
    preset: 'all-private',
  });
  assert.equal(allPriv.ok, true);
  const privTel = computeSwitchboardTelemetry(allPriv.state);
  assert.equal(privTel.privateComputePct, 100);
  assert.equal(privTel.cloudBurstPct, 0);
  assert.equal(privTel.privateDataExposedBytes, 0);
  assert.equal(privTel.activePreset, 'all-private');
  assert.ok(privTel.savingsVsAllCloudPct >= 80);

  const surge = processSpatialCommand(allPriv.state, {
    type: 'APPLY_SWITCHBOARD_PRESET',
    preset: 'cloud-surge',
  });
  assert.equal(surge.ok, true);
  const surgeTel = computeSwitchboardTelemetry(surge.state);
  assert.ok(surgeTel.allocatedTflops > privTel.allocatedTflops * 4);
  assert.ok(surgeTel.throughputTokPerSec > privTel.throughputTokPerSec * 4);
  assert.ok(surgeTel.estimatedHourlyUsd > privTel.estimatedHourlyUsd);
  assert.equal(surgeTel.privateDataExposedBytes, 0);
  assert.equal(surgeTel.activePreset, 'cloud-surge');

  const customFlip = processSpatialCommand(allPriv.state, {
    type: 'UPDATE_SWITCHBOARD',
    patch: { vchipRoute: 'cloud-burst' },
  });
  assert.equal(customFlip.ok, true);
  const customTel = computeSwitchboardTelemetry(customFlip.state);
  assert.equal(customTel.activePreset, 'custom');
  assert.ok(customTel.privateComputePct < 100 && customTel.privateComputePct > 50);
  assert.equal(customTel.privateDataExposedBytes, 0);

  // CPU vs GPU vs Both allocation inside vChip die
  const cpuFocus = processSpatialCommand(initial, {
    type: 'UPDATE_SWITCHBOARD',
    patch: { computeTarget: 'cpu' },
  });
  const gpuFocus = processSpatialCommand(initial, {
    type: 'UPDATE_SWITCHBOARD',
    patch: { computeTarget: 'gpu' },
  });
  const cpuTel = computeSwitchboardTelemetry(cpuFocus.state);
  const gpuTel = computeSwitchboardTelemetry(gpuFocus.state);
  assert.equal(cpuTel.cpuAllocationPct, 85);
  assert.equal(gpuTel.gpuAllocationPct, 85);
  assert.ok(cpuTel.cpuOpsPerSecK > gpuTel.cpuOpsPerSecK);
  assert.ok(gpuTel.allocatedTflops > cpuTel.allocatedTflops);
  assert.ok(cpuTel.vchipDispatchLatencyUs < 50 && gpuTel.vchipDispatchLatencyUs < 50);

  // Custom slider auto-syncs computeTarget
  const sliderRes = processSpatialCommand(initial, {
    type: 'UPDATE_SWITCHBOARD',
    patch: { cpuAllocationPct: 60 },
  });
  assert.equal(sliderRes.state.switchboard.computeTarget, 'both');
  assert.equal(computeSwitchboardTelemetry(sliderRes.state).gpuAllocationPct, 40);
});

test('SET_CLOUD_COUPLING physically cuts all cloud links in separated mode and cleanly re-intertwines power', () => {
  const initial = createInitialSpatialFabricState();
  assert.equal(initial.cloudCoupling, 'intertwined');

  const cut = processSpatialCommand(initial, { type: 'SET_CLOUD_COUPLING', mode: 'separated' });
  assert.equal(cut.ok, true);
  assert.equal(cut.state.cloudCoupling, 'separated');
  assert.equal(cut.state.clouds.every((c) => !c.linked), true);
  assert.equal(cut.state.activeBeam, null);
  assert.equal(computeSwitchboardTelemetry(cut.state).privateComputePct, 100);
  assert.equal(computeSwitchboardTelemetry(cut.state).privateDataExposedBytes, 0);

  const link = processSpatialCommand(cut.state, { type: 'SET_CLOUD_COUPLING', mode: 'intertwined' });
  assert.equal(link.ok, true);
  assert.equal(link.state.cloudCoupling, 'intertwined');
  assert.equal(link.state.clouds.filter((c) => c.linked).length, 3);
  assert.equal(computeSwitchboardTelemetry(link.state).privateDataExposedBytes, 0);
});

