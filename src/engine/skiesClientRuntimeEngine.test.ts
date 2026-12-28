import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CLIENT_ENTRY_SURFACES,
  SIMULATION_QUARANTINE_POLICIES,
  SKIES_ZTA_ACS_RIG_CROSSWALK,
  claimClientIdentity,
  dispatchThreeLayerClientRequest,
  evaluateClosedLoopTelemetryRail,
} from './skiesClientRuntimeEngine';

describe('Skies by Veklom — 100% Client Runtime, 3-Layer Fabric & ZTA/ACS Crosswalk', () => {
  it('defines all 3 client entry surfaces and quarantines PantheonSim & GPEmu to CI/CD only', () => {
    assert.equal(CLIENT_ENTRY_SURFACES.length, 3);
    assert.deepEqual(
      CLIENT_ENTRY_SURFACES.map((s) => s.id),
      ['mcp_server', 'claimable_cli_sdk', 'oci_containers']
    );
    assert.equal(SIMULATION_QUARANTINE_POLICIES.length, 2);
    assert.ok(SIMULATION_QUARANTINE_POLICIES.every((p) => p.allowedInLiveClientDataPath === false));

    const blockedSim = dispatchThreeLayerClientRequest({
      surface: 'mcp_server',
      sovereignZone: 'ca-yul-02',
      subjectId: 'agent-ci-leak',
      operation: 'sql_query',
      requestedEngine: 'PantheonSim',
    });
    assert.equal(blockedSim.allowed, false);
    assert.equal(blockedSim.httpStatus, 403);
    assert.match(blockedSim.blockedReason ?? '', /SIMULATION_QUARANTINED_TO_CICD/);
    assert.equal(blockedSim.consequenceDeltaCad, 0);
  });

  it('binds Claimable CLI & SDK callers cryptographically and rejects foreign zones / >25 tools', () => {
    const okClaim = claimClientIdentity({
      callerType: 'human_operator',
      subjectId: 'anthony@veklom.ca',
      sovereignZone: 'ca-yul-02',
      requestedTools: ['virtualdb.read', 'skies.dispatch_3layer'],
      spendCapUsd: 100,
    });
    assert.equal(okClaim.ok, true);
    assert.equal(okClaim.claim?.status, 'CLAIMED_AND_SCOPED');
    assert.equal(okClaim.claim?.bindingDigestSha256.length, 64);

    const foreignClaim = claimClientIdentity({
      callerType: 'ai_agent',
      subjectId: 'rogue-agent',
      sovereignZone: 'us-east-1',
    });
    assert.equal(foreignClaim.ok, false);
    assert.equal(foreignClaim.errorCode, 'SOVEREIGN_ZONE_VIOLATION');

    const tooManyTools = claimClientIdentity({
      callerType: 'ai_agent',
      subjectId: 'agent-26',
      sovereignZone: 'ca-yyz-01',
      requestedTools: Array.from({ length: 26 }, (_, i) => `tool.${i}`),
    });
    assert.equal(tooManyTools.ok, false);
    assert.equal(tooManyTools.errorCode, 'MCP_TOOL_CAP_EXCEEDED');
  });

  it('routes Closed-Loop Telemetry Rail across CoW Page Faults, Write-Back Saturation, and DCGM SM Active', () => {
    // High CoW page faults + write-back saturation -> forkless Valkey 9.2 + Gen5 NVMe/CSD + ScaleFlux/UPMEM
    const saturated = evaluateClosedLoopTelemetryRail({
      cowPageFaultsPerSec: 5200,
      writeBackSaturationPct: 82,
      dcgmSmActivePct: 18,
      arithmeticIntensityFlopsPerByte: 1.5,
      branchDivergencePct: 10,
      datasetMb: 4096,
    });
    assert.equal(saturated.layer1Action.recommendedSnapshotMode, 'forkless_valkey92');
    assert.equal(saturated.layer2Action.targetMemoryTier, 'GEN5_NVME_CSD');
    assert.equal(saturated.layer2Action.writeBackDrainFenceActive, true);
    assert.equal(saturated.layer3Action.siliconTarget, 'NEAR_DATA_SILICON_SCALEFLUX_UPMEM');

    // Dense tensor workload -> DDR5 DRAM + Hardware MIG GPU + Tally/ElastiCo
    const denseGpu = evaluateClosedLoopTelemetryRail({
      cowPageFaultsPerSec: 400,
      writeBackSaturationPct: 15,
      dcgmSmActivePct: 38,
      arithmeticIntensityFlopsPerByte: 64,
      branchDivergencePct: 5,
      datasetMb: 128,
    });
    assert.equal(denseGpu.layer1Action.recommendedSnapshotMode, 'fork_cow');
    assert.equal(denseGpu.layer2Action.targetMemoryTier, 'DDR5_DRAM');
    assert.equal(denseGpu.layer3Action.siliconTarget, 'HARDWARE_MIG_GPU_TALLY_ELASTICO');

    // Branch-divergent SQL/query workload -> DuckDB / Velox / CuPBoP CPU
    const divergentSql = evaluateClosedLoopTelemetryRail({
      cowPageFaultsPerSec: 1200,
      writeBackSaturationPct: 28,
      dcgmSmActivePct: 22,
      arithmeticIntensityFlopsPerByte: 6,
      branchDivergencePct: 32,
      datasetMb: 64,
    });
    assert.equal(divergentSql.layer3Action.siliconTarget, 'IN_SITU_CPU_DUCKDB_VELOX_CUPBOP');
  });

  it('enforces In-Transaction ECA Engine & full 5-component NIST SP 800-207 / ACS / RIG Crosswalk', () => {
    assert.equal(SKIES_ZTA_ACS_RIG_CROSSWALK.length, 5);
    assert.deepEqual(
      SKIES_ZTA_ACS_RIG_CROSSWALK.map((r) => r.skiesComponent),
      ['Policy Engine', 'Ledger', 'Identity Resolution', 'Gating', 'Telemetry']
    );

    const committed = dispatchThreeLayerClientRequest({
      surface: 'oci_containers',
      sovereignZone: 'ca-yul-02',
      subjectId: 'deploy-pipeline-01',
      operation: 'tensor_inference',
      estimatedSpendUsd: 12,
      spendCapUsd: 50,
    });
    assert.equal(committed.allowed, true);
    assert.equal(committed.verdict, 'COMMITTED_VIA_3LAYER_FABRIC');
    assert.equal(committed.layer1.ecaGateVerdict, 'ECA_ALLOW_COMMIT');
    assert.equal(committed.ztaVerdict.overallDecision, 'PERMIT_SCOPED_EXECUTION');

    const piiBlocked = dispatchThreeLayerClientRequest({
      surface: 'mcp_server',
      sovereignZone: 'ca-yul-02',
      subjectId: 'agent-09',
      operation: 'sql_query',
      containsUnmaskedPii: true,
    });
    assert.equal(piiBlocked.allowed, false);
    assert.equal(piiBlocked.layer1.ecaGateVerdict, 'ECA_ABORT_ROLLBACK');
    assert.equal(piiBlocked.ztaVerdict.overallDecision, 'DENY_FAIL_CLOSED');
    assert.equal(piiBlocked.consequenceDeltaCad, 0);
  });
});
