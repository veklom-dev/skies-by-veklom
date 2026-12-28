import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  FOUR_PRODUCTION_GATES,
  verifyAssertionRecordsBundle,
  verifyEvidenceBundleOnDisk,
  type HardenedAssertionRecord16Pt,
} from './evidenceBundleVerifierEngine';

function makeRecord(
  overrides: Partial<HardenedAssertionRecord16Pt> = {}
): HardenedAssertionRecord16Pt {
  const hash = 'a'.repeat(64);
  return {
    assertion_id: 'SEC-SANDBOX.5',
    execution_layer: 'kernel_microvm_required',
    exact_test_command: 'node tests/test_microvm_governed_cli.mjs',
    environment_fingerprint: 'linux-x64-node-v22.14.0',
    runtime_commit_hash: 'a84f3c91d20e7b44f12c9e88a31d7b5f0c94e21a',
    working_tree_dirty: false,
    input_fixture_hash: 'c'.repeat(64),
    expected_result: {
      operation: 'write_to_protected_path',
      outcome: 'denied',
      errno: 'EROFS',
    },
    observed_result: {
      operation: 'write_to_protected_path',
      outcome: 'denied',
      errno: 'EROFS',
    },
    artifact_present: true,
    artifact_hash_matches: true,
    test_passed: true,
    verification_status: 'VERIFIED',
    verification_scopes: {
      schema_valid: true,
      artifact_hash_matches: true,
      test_outcome_matches: true,
      reproduced_by_other_operator: false,
      independent_assessment_completed: false,
    },
    raw_stdout_stderr: 'Denied write to :ro mount with errno=EROFS.',
    evidence_artifact_path: 'evidence/microvm_cell_hardening_proof.json',
    artifact_sha256: hash,
    verification_method: 'SHA-256 binary digest + structured observed_result predicate evaluation',
    residual_limitations:
      'Tested write attempts against declared protected paths were denied under the recorded configuration.',
    local_verifier_command: 'node tools/verify-evidence-bundle.mjs',
    reproducible: true,
    failure_mode: 'fail_closed',
    ...overrides,
  };
}

describe('Hardened 9-Assertion / 5-Scope Evidence Bundle Verifier', () => {
  it('passes cleanly when presence, SHA-256 digest, EROFS denial, and 0_external_packets all match', () => {
    const erofs = makeRecord();
    const pcap = makeRecord({
      assertion_id: 'SEC-PCAP.1',
      expected_result: {
        operation: 'outbound_egress_capture',
        outcome: '0_external_packets',
        external_packets: 0,
        tcp_sockets: 0,
      },
      observed_result: {
        operation: 'outbound_egress_capture',
        outcome: '0_external_packets',
        external_packets: 0,
        tcp_sockets: 0,
      },
      raw_stdout_stderr: 'QUIC UDP/443 Logical Channel 100000 verified (0 external packets).',
      evidence_artifact_path: 'evidence/offline_capture_audit.json',
    });

    const report = verifyAssertionRecordsBundle([erofs, pcap], {
      scope: 'all',
      checkDiskArtifacts: false,
    });
    assert.equal(report.exit_code, 0);
    assert.equal(report.overall_verdict, 'ALL_NINE_VERIFIED');
    assert.equal(report.verification_scopes.schema_valid, true);
    assert.equal(report.verification_scopes.artifact_hash_matches, true);
    assert.equal(report.verification_scopes.test_outcome_matches, true);
    assert.equal(report.verification_scopes.reproduced_by_other_operator, false);
    assert.equal(report.verification_scopes.independent_assessment_completed, false);
  });

  it('FAILS CLOSED when SEC-SANDBOX.5 returns EACCES instead of EROFS even with present=true and hash_ok=true', () => {
    const eacces = makeRecord({
      observed_result: {
        operation: 'write_to_protected_path',
        outcome: 'denied',
        errno: 'EACCES',
      },
    });
    const report = verifyAssertionRecordsBundle([eacces], {
      scope: 'all',
      checkDiskArtifacts: false,
    });
    assert.equal(report.exit_code, 1);
    assert.equal(report.results[0].artifact_present, true);
    assert.equal(report.results[0].artifact_hash_matches, true);
    assert.equal(report.results[0].test_outcome_matches, false);
    assert.ok(report.results[0].failure_codes.includes('OUTCOME_MISMATCH'));
  });

  it('FAILS CLOSED when SEC-SANDBOX.5 reports OK_PRESENT instead of structured EROFS denial', () => {
    const okPresent = makeRecord({ observed_result: 'OK_PRESENT' });
    const report = verifyAssertionRecordsBundle([okPresent], {
      scope: 'all',
      checkDiskArtifacts: false,
    });
    assert.equal(report.exit_code, 1);
    assert.equal(report.hygiene_summary.zero_ok_present_conflations, false);
    assert.ok(report.results[0].failure_codes.includes('PRESENCE_CONFLATED_WITH_PASS'));
  });

  it('FAILS CLOSED when SEC-PCAP.1 leaks 1 external packet even with present=true and hash_ok=true', () => {
    const leak = makeRecord({
      assertion_id: 'SEC-PCAP.1',
      expected_result: {
        operation: 'outbound_egress_capture',
        outcome: '0_external_packets',
        external_packets: 0,
        tcp_sockets: 0,
      },
      observed_result: {
        operation: 'outbound_egress_capture',
        outcome: 'leaked',
        external_packets: 1,
        tcp_sockets: 1,
      },
    });
    const report = verifyAssertionRecordsBundle([leak], {
      scope: 'all',
      checkDiskArtifacts: false,
    });
    assert.equal(report.exit_code, 1);
    assert.equal(report.results[0].artifact_present, true);
    assert.equal(report.results[0].artifact_hash_matches, true);
    assert.equal(report.results[0].test_outcome_matches, false);
    assert.ok(report.results[0].failure_codes.includes('OUTCOME_MISMATCH'));
  });

  it('FAILS CLOSED on mochi-puff placeholder commit SHA and invalid UDP/100000 port labels', () => {
    const bad = makeRecord({
      runtime_commit_hash: 'mochi-puff-internal-beta-rc1-HEAD',
      raw_stdout_stderr: 'UDP/100000 active',
    });
    const report = verifyAssertionRecordsBundle([bad], {
      scope: 'all',
      checkDiskArtifacts: false,
    });
    assert.equal(report.exit_code, 1);
    assert.equal(report.hygiene_summary.all_git_shas_valid, false);
    assert.equal(report.hygiene_summary.zero_invalid_udp_port_labels, false);
    assert.ok(report.results[0].failure_codes.includes('NON_IMMUTABLE_COMMIT_PLACEHOLDER'));
    assert.ok(report.results[0].failure_codes.includes('INVALID_UDP_PORT_LABEL'));
  });

  it('verifies 4 production gates and on-disk helper export', () => {
    assert.equal(FOUR_PRODUCTION_GATES.length, 4);
    assert.equal(typeof verifyEvidenceBundleOnDisk, 'function');
  });
});
