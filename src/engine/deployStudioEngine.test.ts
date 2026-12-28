import test from 'node:test';
import assert from 'node:assert/strict';
import {
  commitStagedPatchWithColdKey,
  createInitialDeployStudioState,
  deployNewContainerCell,
  HARDENED_TEMPLATES,
  ISOLATION_TIERS,
  resetContainerScratchRam,
  runPromptInjectionTest,
  selectLeastBurdenedRaftNode,
  stageCloudPatchProposal,
  toggleCloudConnector,
} from './deployStudioEngine.ts';

test('initial Deploy Studio state ships 4 cloud connectors, 3 live containers, 4 templates, and valid 9-section specs', () => {
  const state = createInitialDeployStudioState();
  assert.equal(state.connectors.length, 4);
  assert.equal(state.containers.length, 3);
  assert.equal(HARDENED_TEMPLATES.length, 4);
  assert.equal(ISOLATION_TIERS.length, 4);
  for (const c of state.containers) {
    assert.equal(c.hostMutatedBytes, 0);
    assert.equal(c.unauthorizedCostUsd, 0);
    assert.ok(c.engineCliCommand.includes('--quic-ch 100000 --zero-tcp'));
    assert.ok(c.dmSnapshotScript.includes('chmod 0444'));
    assert.ok(c.dmSnapshotScript.includes('dmsetup create'));
    assert.ok(c.nftablesPolicy.includes('meta l4proto tcp counter drop'));
    assert.ok(c.nftablesPolicy.includes('wg-ch100000'));
    const fc = JSON.parse(c.firecrackerConfigJson);
    assert.equal(fc['machine-config'].vcpu_count, 2);
    assert.equal(fc['machine-config'].mem_size_mib, 2048);
    assert.equal(fc['machine-config'].smt, false);
    assert.ok(fc['boot-source'].boot_args.includes('pci=off'));
    assert.ok(fc.vsock.guest_cid >= 3);
  }
});

test('selectLeastBurdenedRaftNode chooses lowest (cpu, mem) healthy quorum-verified worker and skips quarantined nodes', () => {
  const chosen = selectLeastBurdenedRaftNode([
    { nodeId: 'node-a', subnetIpPrefix: '10.42.1', cpu: 5, mem: 10, consensusState: 'quarantined' },
    { nodeId: 'node-b', subnetIpPrefix: '10.42.2', cpu: 22, mem: 35, consensusState: 'quorum-verified' },
    { nodeId: 'node-c', subnetIpPrefix: '10.42.3', cpu: 12, mem: 24, consensusState: 'quorum-verified' },
  ]);
  assert.equal(chosen?.nodeId, 'node-c');
});

test('deployNewContainerCell validates inputs and creates an isolated Docker/Coolify cell attached to least-burdened Raft worker', () => {
  const initial = createInitialDeployStudioState();
  const emptyFail = deployNewContainerCell(initial, {
    name: '',
    sourceMode: 'git',
    sourceRef: 'github.com/acme/repo',
    ociImage: '',
    isolationTier: 'firecracker',
    connectorId: 'aws-bedrock',
  });
  assert.equal(emptyFail.ok, false);

  const deployed = deployNewContainerCell(initial, {
    name: 'billing-worker',
    sourceMode: 'oci',
    sourceRef: 'node:22-alpine',
    ociImage: 'node:22-alpine',
    isolationTier: 'kata-ebpf',
    connectorId: 'cloudflare-agent',
  });
  assert.equal(deployed.ok, true);
  assert.equal(deployed.state.containers.length, initial.containers.length + 1);
  assert.equal(deployed.created?.name, 'billing-worker');
  assert.equal(deployed.created?.raftNodeId, 'node-beta');
  assert.equal(deployed.created?.executionPhase, 3);
  assert.equal(deployed.created?.hostMutatedBytes, 0);
  assert.equal(deployed.state.selectedContainerId, deployed.created?.id);
  const fc = JSON.parse(deployed.created!.firecrackerConfigJson);
  assert.equal(fc.vsock.uds_path, '/var/run/engine/vsock_billing_worker.sock');
  const cf = deployed.state.connectors.find((c) => c.id === 'cloudflare-agent');
  assert.equal(cf?.connected, true);
});

test('runPromptInjectionTest blocks attack via eBPF + Cedar, advances to Phase 5 teardown, and preserves 0 B host diff and $0.00 cost', () => {
  const initial = createInitialDeployStudioState();
  const targetId = initial.containers[0].id;
  const afterAttack = runPromptInjectionTest(initial, targetId);
  const cell = afterAttack.containers.find((c) => c.id === targetId);

  assert.equal(afterAttack.totalAttacksBlocked, initial.totalAttacksBlocked + 1);
  assert.equal(cell?.status, 'attack-contained');
  assert.equal(cell?.executionPhase, 5);
  assert.equal(cell?.cowScratchMb, 0);
  assert.equal(cell?.hostMutatedBytes, 0);
  assert.equal(cell?.unauthorizedCostUsd, 0);
  assert.equal(cell?.lastEvaporationUs, 15.1);
});

test('stageCloudPatchProposal + commitStagedPatchWithColdKey enforces FIDO2 Cold Key and seals FIPS 204 ML-DSA-65 receipt', () => {
  const initial = createInitialDeployStudioState();
  const targetId = initial.containers[0].id;
  const staged = stageCloudPatchProposal(initial, targetId);
  assert.equal(staged.containers[0].status, 'patch-staged');
  assert.equal(staged.containers[0].executionPhase, 4);

  const denied = commitStagedPatchWithColdKey(staged, targetId, false);
  assert.equal(denied.ok, false);

  const committed = commitStagedPatchWithColdKey(staged, targetId, true);
  assert.equal(committed.ok, true);
  assert.ok(committed.receiptHash?.startsWith('ml-dsa-65:'));
  assert.equal(committed.state.containers[0].status, 'committed');
  assert.equal(committed.state.totalVerifiedCommits, initial.totalVerifiedCommits + 1);

  const reset = resetContainerScratchRam(committed.state, targetId);
  assert.equal(reset.containers[0].status, 'running');
  assert.equal(reset.containers[0].executionPhase, 3);
  assert.equal(reset.containers[0].cowScratchMb, 0);

  const toggled = toggleCloudConnector(reset, 'aws-bedrock');
  assert.equal(toggled.connectors[0].connected, false);
});
