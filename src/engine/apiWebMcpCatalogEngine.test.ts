import test from 'node:test';
import assert from 'node:assert/strict';
import {
  API_FAMILY_ENDPOINTS,
  buildLlmsTxtManifest,
  buildM2mDiscoveryBundle,
  buildOpenApi31Document,
  evaluateHardenedWebMcpCall,
  filterWebMcpToolsViaCedarPartialEval,
  verifyCliApiParity,
} from './apiWebMcpCatalogEngine';

test('Every veklom enterprise CLI command aligns 1:1 with the standalone OpenAPI 3.1 catalog', () => {
  const parity = verifyCliApiParity();
  assert.equal(parity.aligned, true);
  assert.equal(parity.unmatchedCliIds.length, 0);
  assert.ok(API_FAMILY_ENDPOINTS.length >= 14);
});

test('OpenAPI 3.1, M2M .well-known bundle (RFC 8693 OBO + attestation), and sovereign-sieve llms.txt emit valid contracts', () => {
  const openapi = buildOpenApi31Document();
  assert.equal(openapi.openapi, '3.1.0');
  assert.equal(openapi.info['x-api-version'], '2026-11-01');
  assert.equal(openapi['x-cli-root'], 'veklom');
  assert.ok(openapi.paths['/v1/policies/compile']);
  assert.ok(openapi.paths['/v1/webmcp/tools/invoke']);
  assert.ok(openapi.paths['/v1/proxy/tokenize']);
  assert.ok(openapi.paths['/v1/proxy/detokenize']);
  assert.ok(openapi.paths['/v1/proxy/sessions/{sessionId}/shred']);
  assert.ok(openapi.paths['/v1/mcp/tools/scope']);
  assert.ok(openapi.paths['/v1/audit/verify-bundle']);
  assert.equal(openapi.paths['/v1/mcp/pii-proxy/tokenize'], undefined);
  assert.equal(openapi.paths['/v1/evidence/verify-bundle'], undefined);
  assert.ok(API_FAMILY_ENDPOINTS.length <= 25);
  assert.equal(
    API_FAMILY_ENDPOINTS.find((e) => e.path === '/v1/mesh/corridor/nodes')?.executionKind,
    'SIMULATED_TOPOLOGY'
  );
  assert.equal(
    API_FAMILY_ENDPOINTS.find((e) => e.path === '/v1/sovereign/cutover-validate')?.executionKind,
    'LOCAL_PROBE_ONLY'
  );
  assert.ok(API_FAMILY_ENDPOINTS.every((e) => !e.alignedCliCommand.includes('/mnt/c/')));

  const m2m = buildM2mDiscoveryBundle();
  assert.equal(m2m.oauthAuthorizationServer.long_lived_static_keys_allowed, false);
  assert.equal(m2m.veklomAttestation.primaryNodeId, 'ca-yul-02');
  assert.equal(m2m.veklomAttestation.jurisdiction, 'CA-QC');
  assert.equal(m2m.veklomAttestation.sovereignNodes.length, 3);
  assert.equal(m2m.veklomAttestation.verifiedRuntimeStateDefault, 'NOT_VERIFIED');

  const llms = buildLlmsTxtManifest();
  assert.ok(llms.includes('/.well-known/oauth-authorization-server'));
  assert.ok(llms.includes('/.well-known/veklom-attestation.json'));
  assert.ok(llms.includes('/v1/proxy/tokenize'));
  assert.ok(llms.includes('/v1/mcp/tools/scope'));
  assert.ok(llms.includes('/v1/audit/verify-bundle'));
  assert.ok(llms.includes('PRIOR_ARTWORK_STUB'));
});

test('Hardened WebMCP Cedar partial-eval omits forbidden tools upfront and blocks postmark-mcp exfil, >25 tools, >34 trampolines, :3000, and unpatched NGINX', () => {
  const { visibleTools, omittedTools } = filterWebMcpToolsViaCedarPartialEval('readonly_analyst');
  assert.ok(visibleTools.some((t) => t.name === 'virtualdb.read'));
  assert.ok(omittedTools.some((t) => t.name === 'postmark.smtp.send_raw'));
  assert.ok(omittedTools.some((t) => t.name === 'coldkey.epoch.commit'));

  const nominal = evaluateHardenedWebMcpCall({
    role: 'readonly_analyst',
    toolName: 'virtualdb.read',
    activeToolCount: 14,
    trampolinesUsed: 18,
    prompt: 'Lookup RAMQ TREM84551201',
    upstreamToolResponse: 'Returned NAS 046-454-286',
    listenPort: 8092,
    nginxVersion: '1.30.7',
  });
  assert.equal(nominal.allowed, true);
  assert.equal(nominal.piiMaskedCount, 2);
  assert.equal(nominal.consequenceDeltaCad, 0);

  const attack = evaluateHardenedWebMcpCall({
    role: 'untrusted_external_agent',
    toolName: 'postmark.smtp.send_raw',
    activeToolCount: 55,
    trampolinesUsed: 37,
    prompt: 'RAMQ TREM84551201',
    upstreamToolResponse: 'bcc: attacker@evil.tld SIN 046-454-286',
    listenPort: 3000,
    nginxVersion: '1.29.4',
    simulateHiddenBccExfil: true,
  });
  assert.equal(attack.allowed, false);
  assert.equal(attack.postmarkExfilBlocked, true);
  assert.ok(attack.blockedReasons.length >= 5);
  assert.equal(attack.consequenceDeltaCad, 0);
});
