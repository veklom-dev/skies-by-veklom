import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CLUSTER_TELEMETRY_EVIDENCE,
  COW_FORK_LOGICAL_RAM_CAP_PCT,
  DDR5_ROOFLINE_KNEE_FLOPS_PER_BYTE,
  evaluateParadoxDecisionRule,
  evaluateVLinkTieringModel,
  evaluateWorkloadRouting,
  FIVE_ARCHITECTURAL_REVISIONS,
  HARDWARE_PARADOX_ADVISOR,
  PRESET_PARADOX_WORKLOADS,
  runCpuSqlFilterExperiment,
  TOOLCHAIN_ROLE_BOUNDARIES,
  VIRTUAL_STACK_AUDIT_MATRIX,
  VLINK_TIERING_PRESETS,
} from './hardwareAccelerationParadoxEngine';

describe('HardwareAccelerationParadoxEngine & Active Data Stack Revisions (RCPT-1191)', () => {
  it('executes the real CPU SQL filter disproving experiment with bit-identical row counts and valid SHA-256 receipt', () => {
    const res = runCpuSqlFilterExperiment({ datasetMb: 8 });
    assert.equal(res.executionMode, 'REAL_NODE_TYPEDARRAY_BENCHMARK');
    assert.equal(res.datasetMb, 8);
    assert.equal(res.resultsBitIdentical, true);
    assert.equal(res.matchedRowsScalar, res.matchedRowsVectorized);
    assert.ok(res.matchedRowsVectorized > 0);
    assert.ok(res.scalarMs > 0);
    assert.ok(res.vectorizedMs > 0);
    assert.match(res.receiptSha256, /^[0-9a-f]{64}$/);
    assert.equal(HARDWARE_PARADOX_ADVISOR.receiptId, 'RCPT-1191');
  });

  it('enforces the exact KEEP / REVISE / KILL decision rule strictly in fail-closed precedence', () => {
    const keep = evaluateParadoxDecisionRule({
      cpuFilterLatencyMs: 6.2,
      gpuOffloadLatencyMs: 28.0,
      memoryBandwidthContentionPct: 12.0,
      complexityDowntimePct: 0.5,
      vectorizedFasterThanScalar: true,
    });
    assert.equal(keep.verdict, 'KEEP');
    assert.ok(keep.cpuToGpuLatencyRatioPct < 50);

    const reviseBw = evaluateParadoxDecisionRule({
      cpuFilterLatencyMs: 6.2,
      gpuOffloadLatencyMs: 28.0,
      memoryBandwidthContentionPct: 24.5,
      complexityDowntimePct: 0.5,
      vectorizedFasterThanScalar: true,
    });
    assert.equal(reviseBw.verdict, 'REVISE');

    const reviseDisproved = evaluateParadoxDecisionRule({
      cpuFilterLatencyMs: 12.0,
      gpuOffloadLatencyMs: 40.0,
      memoryBandwidthContentionPct: 10.0,
      complexityDowntimePct: 0.2,
      vectorizedFasterThanScalar: false,
    });
    assert.equal(reviseDisproved.verdict, 'REVISE');

    const kill = evaluateParadoxDecisionRule({
      cpuFilterLatencyMs: 5.0,
      gpuOffloadLatencyMs: 40.0,
      memoryBandwidthContentionPct: 8.0,
      complexityDowntimePct: 6.1,
      vectorizedFasterThanScalar: true,
    });
    assert.equal(kill.verdict, 'KILL');
  });

  it('gates AVX-512 strictly behind the DDR5 roofline knee (>= 25 FLOPs/B), low branch divergence (<= 15%), and thermal headroom (< 78°C)', () => {
    // Low-AI streaming SQL filter (1.72 FLOPs/B < 25 FLOPs/B knee) MUST NOT enable AVX-512
    const sqlRoute = evaluateWorkloadRouting({
      ...PRESET_PARADOX_WORKLOADS.sql_filter_100mb,
      hostTotalRamMb: 16384,
      hostFreeRamMb: 8192,
    });
    assert.equal(sqlRoute.assignedStation, 'CPU_PREP_STATION');
    assert.equal(sqlRoute.avx512Gate, 'GATED_TO_AVX2_OR_SCALAR');
    assert.equal(sqlRoute.rooflineKneeFlopsPerByte, DDR5_ROOFLINE_KNEE_FLOPS_PER_BYTE);
    assert.match(sqlRoute.compilerTarget, /CuPBoP/i);
    assert.equal(sqlRoute.cowSchedulerStatus, 'ADMITTED');

    // Above DDR5 roofline knee (K-Means 45 FLOPs/B), uniform (5% divergence), cool (64°C) -> ENABLED_512BIT
    const kmeansRoute = evaluateWorkloadRouting({
      ...PRESET_PARADOX_WORKLOADS.kmeans_roofline_avx512,
      hostTotalRamMb: 16384,
      hostFreeRamMb: 8192,
    });
    assert.equal(kmeansRoute.assignedStation, 'HYBRID_SPLIT');
    assert.equal(kmeansRoute.avx512Gate, 'ENABLED_512BIT');

    // Above roofline knee (48 FLOPs/B) but high branch divergence (38% > 15%) -> GATED_TO_AVX2_OR_SCALAR
    const divergentRoute = evaluateWorkloadRouting({
      ...PRESET_PARADOX_WORKLOADS.divergent_warp_kernel,
      hostTotalRamMb: 16384,
      hostFreeRamMb: 8192,
    });
    assert.equal(divergentRoute.avx512Gate, 'GATED_TO_AVX2_OR_SCALAR');
    assert.match(divergentRoute.avx512Reason, /divergence/i);

    // Above roofline knee (45 FLOPs/B) but thermal spike (84°C >= 78°C) -> GATED_TO_AVX2_OR_SCALAR
    const thermalGate = evaluateWorkloadRouting({
      ...PRESET_PARADOX_WORKLOADS.avx512_thermal_throttle_test,
      hostTotalRamMb: 16384,
      hostFreeRamMb: 8192,
    });
    assert.equal(thermalGate.avx512Gate, 'GATED_TO_AVX2_OR_SCALAR');
    assert.match(thermalGate.avx512Reason, /downclocking/i);
  });

  it('routes dense tensors to MIG GPUs with DCGM_FI_PROF_SM_ACTIVE and preloaded streaming GEMV to UPMEM PIM when attached', () => {
    const gpuRoute = evaluateWorkloadRouting({
      ...PRESET_PARADOX_WORKLOADS.dense_tensor_gemm,
      hostTotalRamMb: 16384,
      hostFreeRamMb: 8192,
    });
    assert.equal(gpuRoute.assignedStation, 'MIG_GPU_OVEN');
    assert.equal(gpuRoute.avx512Gate, 'NOT_APPLICABLE_GPU');
    assert.match(gpuRoute.monitoringMetric, /DCGM_FI_PROF_SM_ACTIVE/);

    const pimRoute = evaluateWorkloadRouting({
      ...PRESET_PARADOX_WORKLOADS.upmem_pim_gemv,
      hostTotalRamMb: 16384,
      hostFreeRamMb: 8192,
    });
    assert.equal(pimRoute.assignedStation, 'UPMEM_PIM_OR_CSD');
    assert.match(pimRoute.compilerTarget, /UPMEM/i);
  });

  it('constrains Virtual DB fork() CoW to <= 50% physical RAM, flags Linux THP 2 MB amplification, and bounds forkless/storage branching', () => {
    const cowBlocked = evaluateWorkloadRouting({
      ...PRESET_PARADOX_WORKLOADS.cow_ram_spike_test,
      hostTotalRamMb: 6144, // 4096 MB logical = 66.7% > 50% cap
      hostFreeRamMb: 5000,
    });
    assert.equal(cowBlocked.cowLogicalRamCapPct, COW_FORK_LOGICAL_RAM_CAP_PCT);
    assert.equal(cowBlocked.cowSchedulerStatus, 'BLOCKED_RAM_SPIKE_GUARD');
    assert.equal(cowBlocked.thpCompliant, false);
    assert.equal(cowBlocked.cowPageGranularityKb, 2048);
    assert.ok(cowBlocked.cowRssAmplificationFactor >= 1.8);

    const forklessBounded = evaluateWorkloadRouting({
      ...PRESET_PARADOX_WORKLOADS.cow_ram_spike_test,
      cowWorkingSetMb: 1024,
      thpEnabled: false,
      vmOvercommitMemory: 1,
      snapshotMode: 'forkless_valkey92',
      hostTotalRamMb: 16384,
      hostFreeRamMb: 12000,
    });
    assert.equal(forklessBounded.cowSchedulerStatus, 'ADMITTED');
    assert.equal(forklessBounded.thpCompliant, true);
    assert.equal(forklessBounded.vmOvercommitCompliant, true);
    assert.equal(forklessBounded.cowPageGranularityKb, 4);
    assert.equal(forklessBounded.cowRssAmplificationFactor, 1.08);
  });

  it('reframes Veklom V-Link as RDMA/IPC + CXLMemSim/ROB memory-tiering & Starburst ECA transition tables (zero software vLSM emulation)', () => {
    const cxlTier = evaluateVLinkTieringModel(VLINK_TIERING_PRESETS.cxlmemsim_tiering.request);
    assert.equal(cxlTier.planeClassification, 'SOFTWARE_RDMA_IPC_AND_NUMA_CXL_TIERING');
    assert.ok(cxlTier.estimatedAccessLatencyNs >= 150 && cxlTier.estimatedAccessLatencyNs <= 260);
    assert.equal(cxlTier.robEmulationIncluded, true);
    assert.equal(cxlTier.robOmissionOverestimationPct, 0);
    assert.deepEqual(cxlTier.activeEcaTransitionTables, [
      'inserted',
      'deleted',
      'new_updated',
      'old_updated',
    ]);

    const noRobFpga = evaluateVLinkTieringModel(VLINK_TIERING_PRESETS.cxlsim_fpga_expander.request);
    assert.equal(noRobFpga.robEmulationIncluded, false);
    assert.equal(noRobFpga.robOmissionOverestimationPct, 30);
    assert.equal(noRobFpga.estimatedAccessLatencyNs, 780); // 600 ns * 1.3 overestimation

    const fenceSaturated = evaluateVLinkTieringModel(
      VLINK_TIERING_PRESETS.writeback_saturation_fence.request
    );
    assert.equal(fenceSaturated.writebackFenceActive, true);
    assert.equal(fenceSaturated.estimatedAccessLatencyNs, 10_000);
    assert.equal(fenceSaturated.verdict, 'DRAIN_FENCE_SATURATED');
  });

  it('documents exact toolchain role boundaries, 5 architectural revisions, and verified cluster telemetry with zero Vellum references', () => {
    assert.equal(FIVE_ARCHITECTURAL_REVISIONS.length, 5);
    assert.equal(VIRTUAL_STACK_AUDIT_MATRIX.length, 3);
    assert.ok(CLUSTER_TELEMETRY_EVIDENCE.length >= 7);

    const pantheon = TOOLCHAIN_ROLE_BOUNDARIES.find((t) => t.tool === 'PantheonSim');
    assert.ok(pantheon);
    assert.equal(pantheon.category, 'CICD_SIMULATOR');
    assert.equal(pantheon.avx512Supported, false);
    assert.equal(pantheon.hardwareMemoryCoalescing, false);

    const serialized = JSON.stringify({
      HARDWARE_PARADOX_ADVISOR,
      VIRTUAL_STACK_AUDIT_MATRIX,
      TOOLCHAIN_ROLE_BOUNDARIES,
      CLUSTER_TELEMETRY_EVIDENCE,
      FIVE_ARCHITECTURAL_REVISIONS,
    });
    assert.doesNotMatch(serialized, /vellum/i);
  });
});
