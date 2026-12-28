import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateVlinkProvinceRoute,
  evaluateVirtualBdStoragePlan,
  evaluateVgpuSiliconAllocation,
} from './canadianSovereignFabricEngine';

test('vlink blocks Quebec Law 25 personal data exiting Quebec without valid 64-hex TIA artifact', () => {
  // Quebec to Ontario without TIA must block (Law 25 s. 17 treats QC->ON identically to QC->VA)
  const blockedOnt = evaluateVlinkProvinceRoute({
    sourceProvince: 'CA-QC',
    destinationId: 'ca-torix-toronto-metal',
    containsPersonalData: true,
    egressTbPerMonth: 100,
    workloadRole: 'stateless_compute_burst',
  });
  assert.equal(blockedOnt.verdict, 'BLOCKED_LAW25_MISSING_TIA');
  assert.equal(blockedOnt.blocked, true);
  assert.equal(blockedOnt.crossesQuebecBorder, true);

  // Attaching valid 64-hex SHA-256 TIA artifact unlocks domestic IXP transit at $0 egress
  const allowedWithTia = evaluateVlinkProvinceRoute({
    sourceProvince: 'CA-QC',
    destinationId: 'ca-torix-toronto-metal',
    containsPersonalData: true,
    tiaArtifactSha256: 'a'.repeat(64),
    egressTbPerMonth: 100,
    workloadRole: 'stateless_compute_burst',
  });
  assert.equal(allowedWithTia.verdict, 'ALLOWED_TIA_VERIFIED');
  assert.equal(allowedWithTia.blocked, false);
  assert.equal(allowedWithTia.monthlyEgressUsd, 0);
  assert.equal(allowedWithTia.annualSavingsVsAwsUsd, 7800 * 12);

  // Stateful database pinned to US hyperscaler is rejected by Data Gravity policy
  const blockedDb = evaluateVlinkProvinceRoute({
    sourceProvince: 'CA-ON',
    destinationId: 'aws-ca-central-1',
    containsPersonalData: false,
    egressTbPerMonth: 100,
    workloadRole: 'stateful_database',
  });
  assert.equal(blockedDb.verdict, 'BLOCKED_DATA_GRAVITY_POLICY');
  assert.equal(blockedDb.blocked, true);
  assert.equal(blockedDb.monthlyEgressUsd, 7800);
});

test('VIRTUALBD rejects synchronous WAN block writes and approves CSI two-tier local NVMe + async CoW', () => {
  const rejectedSync = evaluateVirtualBdStoragePlan({
    replicationMode: 'synchronous_wan_raid',
    datasetGb: 4000,
    dailyWriteChurnPct: 5,
    wanRttMs: 18,
    dedupeCompressionRatio: 4,
    targetCloudEgressPerGbUsd: 0.09,
  });
  assert.equal(rejectedSync.verdict, 'REJECTED_STORAGE_PHYSICS_VIOLATION');
  assert.equal(rejectedSync.blocked, true);
  assert.ok(rejectedSync.writeCommitLatencyUs > 18_000);
  assert.ok(rejectedSync.estimatedMaxSyncIops < 100);

  const approvedTwoTier = evaluateVirtualBdStoragePlan({
    replicationMode: 'csi_two_tier_async_cow',
    datasetGb: 4000,
    dailyWriteChurnPct: 5,
    wanRttMs: 18,
    dedupeCompressionRatio: 4,
    targetCloudEgressPerGbUsd: 0.09,
  });
  assert.equal(approvedTwoTier.verdict, 'APPROVED_CSI_TWO_TIER');
  assert.equal(approvedTwoTier.blocked, false);
  assert.ok(approvedTwoTier.writeCommitLatencyUs < 100);
  assert.ok(approvedTwoTier.estimatedMaxSyncIops > 10_000);
  assert.ok(approvedTwoTier.monthlyWanEgressUsd < rejectedSync.monthlyWanEgressUsd);
});

test('VGPU VEKLOM blocks unlicensed NVIDIA vGPU and consumer GPU slicing while approving license-free MxGPU SR-IOV', () => {
  const blockedUnlicensed = evaluateVgpuSiliconAllocation({
    workloadIntent: 'enterprise_vgpu_byol',
    siliconClass: 'nvidia_hopper_blackwell_dc',
    concurrentUsers: 40,
    hasNvidiaLicenseServer: false,
    nvidiaLicenseTier: 'none',
    enforceVramSanitization: true,
    enforceFirmwareAttestation: true,
  });
  assert.equal(blockedUnlicensed.verdict, 'BLOCKED_UNLICENSED_NVIDIA_VGPU');
  assert.equal(blockedUnlicensed.blocked, true);
  assert.match(blockedUnlicensed.enforcementRiskNote, /15 fps/i);
  assert.match(blockedUnlicensed.enforcementRiskNote, /HALTS CUDA/i);

  const blockedConsumer = evaluateVgpuSiliconAllocation({
    workloadIntent: 'fractional_multi_tenant',
    siliconClass: 'consumer_rtx_gpu',
    concurrentUsers: 12,
    hasNvidiaLicenseServer: false,
    nvidiaLicenseTier: 'none',
    enforceVramSanitization: true,
    enforceFirmwareAttestation: true,
  });
  assert.equal(blockedConsumer.verdict, 'BLOCKED_UNSUPPORTED_CONSUMER_GPU');
  assert.equal(blockedConsumer.blocked, true);

  const approvedMxGpu = evaluateVgpuSiliconAllocation({
    workloadIntent: 'fractional_multi_tenant',
    siliconClass: 'amd_instinct_mxgpu',
    concurrentUsers: 40,
    hasNvidiaLicenseServer: false,
    nvidiaLicenseTier: 'none',
    enforceVramSanitization: true,
    enforceFirmwareAttestation: true,
  });
  assert.equal(approvedMxGpu.verdict, 'APPROVED_SRIOV_LICENSE_FREE');
  assert.equal(approvedMxGpu.blocked, false);
  assert.equal(approvedMxGpu.annualVgpuLicenseUsd, 0);
  assert.equal(approvedMxGpu.annualSavingsVsRtxVwsUsd, 40 * 250);
});
