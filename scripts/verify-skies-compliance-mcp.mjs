import assert from 'node:assert/strict';

const base = process.env.SKIES_MCP_TEST_URL ?? 'http://127.0.0.1:5001';
const headers = { accept: 'application/json, text/event-stream', 'content-type': 'application/json' };
let nextId = 1;

async function rpc(method, params = {}) {
  const requestParams = {
    ...params,
    _meta: {
      'io.modelcontextprotocol/protocolVersion': '2026-07-28',
      'io.modelcontextprotocol/clientInfo': { name: 'skies-compliance-smoke', version: '1.0.0' },
      'io.modelcontextprotocol/clientCapabilities': {},
    },
  };
  const requestHeaders = {
    ...headers,
    'mcp-protocol-version': '2026-07-28',
    'mcp-method': method,
    ...(method === 'tools/call' && typeof params.name === 'string' ? { 'mcp-name': params.name } : {}),
  };
  const response = await fetch(`${base}/mcp`, {
    method: 'POST',
    headers: requestHeaders,
    body: JSON.stringify({ jsonrpc: '2.0', id: nextId++, method, params: requestParams }),
    signal: AbortSignal.timeout(15_000),
  });
  const body = response.status === 202 ? null : await response.json();
  return { response, body };
}

async function call(name, args) {
  const { response, body } = await rpc('tools/call', { name, arguments: args });
  assert.equal(response.status, 200, `${name} HTTP status`);
  assert.equal(body?.error, undefined, `${name} JSON-RPC error`);
  return body.result;
}

const healthResponse = await fetch(`${base}/health`);
assert.equal(healthResponse.status, 200, 'health endpoint');
const discoveryResponse = await fetch(`${base}/.well-known/mcp.json`);
assert.equal(discoveryResponse.status, 200, 'MCP discovery endpoint');
const discovery = await discoveryResponse.json();
const expectedTools = [
  'mask_and_validate_zone',
  'dry_run_sql_sandbox',
  'verify_execution_receipt',
  'issue_policy_attestation',
];
assert.deepEqual(discovery.tools.map((tool) => tool.name), expectedTools, 'default connector is limited to the four wedge tools');
for (const name of expectedTools) {
  const tool = discovery.tools.find((candidate) => candidate.name === name);
  assert.ok(tool, `discovery includes ${name}`);
  assert.equal(tool.inputSchema?.type, 'object', `${name} has inputSchema`);
}

const mask = await call('mask_and_validate_zone', {
  text: 'Test record RAMQ TEST-8804-1922',
  sovereignZone: 'ca-yul-02',
});
assert.equal(mask.structuredContent.ok, true, 'Canadian zone allowed');
assert.match(mask.structuredContent.redactedText, /\[RAMQ_1\]/, 'RAMQ tokenized');
assert.doesNotMatch(mask.structuredContent.redactedText, /TEST-8804-1922/, 'raw test identifier removed');

const denied = await call('mask_and_validate_zone', { text: 'test', sovereignZone: 'ca-edmonton-01' });
assert.equal(denied.isError, true, 'unknown Canadian zone fails closed');
assert.equal(denied.structuredContent.error, 'SOVEREIGN_ZONE_DENIED');

const dryRun = await call('dry_run_sql_sandbox', {
  sql: "UPDATE customers SET credit_limit = 1 WHERE customer_id = 'CUST-101'",
});
assert.equal(dryRun.structuredContent.ok, true, 'write dry-run succeeds in overlay');
assert.equal(dryRun.structuredContent.statementKind, 'WRITE_RAM_DELTA');
assert.equal(dryRun.structuredContent.baselineDiskBitIdentical, true, 'SQLite baseline parity');
assert.equal(dryRun.structuredContent.baselineSha256Before, dryRun.structuredContent.baselineSha256After, 'before/after baseline hashes match');
assert.equal(dryRun.structuredContent.sourceDiskMutationsBytes, 0, 'source disk mutation count is zero');

const freshRead = await call('dry_run_sql_sandbox', {
  sql: "SELECT credit_limit FROM customers WHERE customer_id = 'CUST-101'",
});
assert.equal(freshRead.structuredContent.rowsPreview?.[0]?.credit_limit, 45000, 'write dry-run is isolated from later calls');

const issued = await call('issue_policy_attestation', {
  sovereignZone: 'ca-yul-02',
  policyProfile: 'combined',
  subjectId: 'mcp-smoke-test',
  purpose: 'automated local MCP verification',
});
assert.equal(issued.structuredContent.ok, true, 'policy preflight and ledger append');
assert.equal(issued.structuredContent.ledgerDiagnostics.healthy, true, 'VLink ledger health');
const receipt = await call('verify_execution_receipt', {
  receipt: issued.structuredContent,
  expectedPublicKeyHex: issued.structuredContent.attestation.signerPublicKeyHex,
});
assert.equal(receipt.structuredContent.valid, true, 'signature and ledger membership verify');
assert.equal(receipt.structuredContent.exactLedgerMatch, true, 'event exactly matches live ledger');
assert.equal(receipt.structuredContent.attestationVerification.signerTrust, 'caller-pinned', 'signer key pin honored');

const tampered = structuredClone(issued.structuredContent);
tampered.ledgerEvent.summary += ' altered';
const tamperResult = await call('verify_execution_receipt', { receipt: tampered });
assert.equal(tamperResult.structuredContent.valid, false, 'tampered event rejected');

const notification = await fetch(`${base}/mcp`, {
  method: 'POST',
  headers,
  body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
});
assert.equal(notification.status, 202, 'notifications receive HTTP 202');

const blockedOrigin = await fetch(`${base}/mcp`, {
  method: 'POST',
  headers: { ...headers, origin: 'https://untrusted.example' },
  body: JSON.stringify({ jsonrpc: '2.0', id: nextId++, method: 'tools/list', params: {} }),
});
assert.equal(blockedOrigin.status, 403, 'untrusted browser origin rejected');

const mismatchedHeader = await fetch(`${base}/mcp`, {
  method: 'POST',
  headers: { ...headers, 'mcp-protocol-version': '2026-07-28', 'mcp-method': 'tools/call', 'mcp-name': 'not-the-body-name' },
  body: JSON.stringify({
    jsonrpc: '2.0', id: nextId++, method: 'tools/call',
    params: {
      name: 'mask_and_validate_zone', arguments: { text: 'test', sovereignZone: 'ca-yul-02' },
      _meta: {
        'io.modelcontextprotocol/protocolVersion': '2026-07-28',
        'io.modelcontextprotocol/clientInfo': { name: 'smoke', version: '1' },
        'io.modelcontextprotocol/clientCapabilities': {},
      },
    },
  }),
});
assert.equal(mismatchedHeader.status, 400, 'mirrored method/name header mismatch rejected');

console.log(JSON.stringify({
  status: 'PASS',
  service: base,
  requiredTools: expectedTools,
  checks: [
    'tool discovery schemas',
    'PII masking and strict Canadian zone allowlist',
    'isolated real SQLite in-memory write dry-run with disk parity',
    'signed policy attestation and VLink event ledger membership',
    'caller-pinned receipt verification and tamper rejection',
    'Streamable HTTP notification response',
    'browser Origin and mirrored-header validation',
  ],
}, null, 2));
