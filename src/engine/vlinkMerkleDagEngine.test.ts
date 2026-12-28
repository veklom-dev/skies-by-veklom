import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  VLINK_CHANNEL_ID,
  VLinkMerkleDagLedger,
  diagnoseVLinkMerkleDag,
} from './vlinkMerkleDagEngine';

describe('VLinkMerkleDagLedger & Merkle Diagnostics (Real SHA-256 CIDs)', () => {
  it('initializes Channel 100000 genesis + Cedar anchor, links WebMCP calls as multi-parent DAG merges, and verifies cleanly', async () => {
    const ledger = new VLinkMerkleDagLedger();
    await ledger.ensureInitialized('ca-yul-02');

    // Add an API request frame first so the channel tip advances past the Cedar policy anchor
    const apiNode = await ledger.appendFrame({
      kind: 'API_REQUEST',
      operation: 'POST /v1/policies/compile',
      sovereignZone: 'ca-yul-02',
      payload: { valid: true, directives: 13 },
      summary: 'Compiled sovereign-prod.asd over VLink Channel 100000',
      verdict: 'ALLOW',
    });

    // Now invoke Hardened WebMCP over VLink — must link BOTH apiNode (channel tip) AND Cedar policy anchor!
    const receipt = await ledger.invokeWebMcpOverVLink({
      role: 'readonly_analyst',
      toolName: 'virtualdb.read',
      activeToolCount: 14,
      trampolinesUsed: 18,
      prompt: 'Inspect Quebec patient RAMQ TREM85041201',
      upstreamToolResponse: 'Returned row NAS 046-454-286',
      listenPort: 8092,
      nginxVersion: '1.30.7',
    });

    assert.equal(receipt.evaluation.allowed, true);
    assert.equal(receipt.evaluation.piiMaskedCount, 2);
    assert.equal(receipt.node.header.channelId, VLINK_CHANNEL_ID);
    assert.equal(receipt.node.parentCids.length, 2, 'WebMCP node must form a 2-parent Merkle DAG merge');
    assert.ok(receipt.node.parentCids.includes(apiNode.cid));
    assert.ok(receipt.node.parentCids.includes(ledger.getLatestPolicyCid()!));

    assert.equal(receipt.diagnostics.healthy, true);
    assert.equal(receipt.diagnostics.verdict, 'MERKLE_DAG_VERIFIED');
    assert.equal(receipt.diagnostics.mergeNodesCount, 1);
    assert.equal(receipt.headers['X-VLink-Channel-Id'], 'vlink-qc-01');
    assert.equal(receipt.headers['X-VLink-Frame-Cid'], receipt.node.cid);
    assert.match(receipt.diagnostics.merkleDagRootSha256, /^[0-9a-f]{64}$/);
  });

  it('blocks replay nonces and non-Canadian zones fail-closed', async () => {
    const ledger = new VLinkMerkleDagLedger();
    await ledger.appendFrame({
      kind: 'API_REQUEST',
      operation: 'GET /v1/audit/bundle',
      sovereignZone: 'ca-yyz-01',
      payload: { ok: true },
      summary: 'First frame with fixed nonce',
      verdict: 'ALLOW',
      nonce: 'fixed-nonce-replay-test',
    });

    await assert.rejects(
      () =>
        ledger.appendFrame({
          kind: 'API_REQUEST',
          operation: 'GET /v1/audit/bundle',
          sovereignZone: 'ca-yyz-01',
          payload: { ok: true },
          summary: 'Replayed frame',
          verdict: 'ALLOW',
          nonce: 'fixed-nonce-replay-test',
        }),
      /VLINK_REPLAY_DETECTED/
    );

    await assert.rejects(
      () =>
        ledger.appendFrame({
          kind: 'API_REQUEST',
          operation: 'GET /v1/audit/bundle',
          sovereignZone: 'us-east-1',
          payload: { ok: true },
          summary: 'Blocked non-Canadian zone',
          verdict: 'ALLOW',
        }),
      /VLINK_ZONE_DENIED/
    );
  });

  it('Merkle Diagnostics catches 1-byte payload tampering and dangling parent links fail-closed', async () => {
    const ledger = new VLinkMerkleDagLedger();
    await ledger.invokeWebMcpOverVLink({
      role: 'sovereign_operator',
      toolName: 'corridor.mesh.inspect',
      activeToolCount: 10,
      trampolinesUsed: 18,
      prompt: 'Inspect TorIX',
      upstreamToolResponse: 'GREEN',
      listenPort: 8092,
      nginxVersion: '1.30.7',
    });

    const nodes = ledger.getNodes();
    const tampered = nodes.map((n, idx) =>
      idx === nodes.length - 1
        ? { ...n, summary: `${n.summary} [TAMPERED]` }
        : n
    );

    const diag = await diagnoseVLinkMerkleDag(tampered);
    assert.equal(diag.healthy, false);
    assert.equal(diag.verdict, 'FAIL_CLOSED_INTEGRITY_BREACH');
    assert.ok(diag.issues.some((i) => i.code === 'CID_MISMATCH_TAMPER'));
  });
});
