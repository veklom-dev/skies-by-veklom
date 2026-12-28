import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDeterministicEmbeddingVector,
  buildSmartBridgeDiscoveryManifest,
  DEFAULT_VEKLOM_NEXUS_ORIGIN,
  evaluateSmartBridgeGate,
  generateSmartBridgeConnectSnippets,
  isOriginAllowedForSmartBridge,
  mintSmartBridgeKey,
  scrubSmartBridgePayload,
  scrubSmartBridgeText,
  validateOutboundPeerUrl,
  validatePairedAppOrigin,
  verifySmartBridgeBearerToken,
  type PairedExternalAppRecord,
} from './smartBridgeHubEngine';

test('SmartBridge key minting hashes with SHA-256 and verifies timing-safely', () => {
  const minted = mintSmartBridgeKey();
  assert.ok(minted.rawKey.startsWith('vkl_sb_'));
  assert.equal(minted.keyHashSha256.length, 64);

  const paired: PairedExternalAppRecord[] = [
    {
      id: 'app-1',
      name: 'Veklom Nexus',
      origin: DEFAULT_VEKLOM_NEXUS_ORIGIN,
      keyPrefix: minted.keyPrefix,
      keyHashSha256: minted.keyHashSha256,
      createdAtIso: new Date().toISOString(),
      lastUsedAtIso: null,
      callCount: 0,
      revoked: false,
      systemPeer: true,
    },
  ];

  const okRes = verifySmartBridgeBearerToken(minted.rawKey, paired);
  assert.equal(okRes.valid, true);
  assert.equal(okRes.matchedApp?.id, 'app-1');

  const wrongRes = verifySmartBridgeBearerToken('vkl_sb_wrong_token_value_1234', paired);
  assert.equal(wrongRes.valid, false);

  paired[0].revoked = true;
  const revokedRes = verifySmartBridgeBearerToken(minted.rawKey, paired);
  assert.equal(revokedRes.valid, false);
});

test('Origin validation enforces http:/https: only and rejects dangerous protocols', () => {
  const okHttps = validatePairedAppOrigin(`${DEFAULT_VEKLOM_NEXUS_ORIGIN}/some/path`);
  assert.equal(okHttps.ok, true);
  assert.equal(okHttps.normalizedOrigin, DEFAULT_VEKLOM_NEXUS_ORIGIN);

  const badJs = validatePairedAppOrigin('javascript:alert(1)');
  assert.equal(badJs.ok, false);

  const badFtp = validatePairedAppOrigin('ftp://example.com');
  assert.equal(badFtp.ok, false);

  const badCreds = validatePairedAppOrigin('https://user:pass@example.com');
  assert.equal(badCreds.ok, false);
});

test('SSRF outbound validator allows Veklom Nexus HTTPS and blocks private/metadata hosts', () => {
  const good = validateOutboundPeerUrl(`${DEFAULT_VEKLOM_NEXUS_ORIGIN}/.well-known/smartbridge.json`);
  assert.equal(good.ok, true);

  assert.equal(validateOutboundPeerUrl('http://169.254.169.254/latest/meta-data').ok, false);
  assert.equal(validateOutboundPeerUrl('https://127.0.0.1:8092/test').ok, false);
  assert.equal(validateOutboundPeerUrl('https://10.0.0.5/internal').ok, false);
  assert.equal(validateOutboundPeerUrl('https://untrusted-evil-host.example/hook').ok, false);
});

test('CORS check strictly restricts cross-origin access to explicitly paired origins', () => {
  const minted = mintSmartBridgeKey();
  const paired: PairedExternalAppRecord[] = [
    {
      id: 'app-nexus',
      name: 'Veklom Nexus',
      origin: DEFAULT_VEKLOM_NEXUS_ORIGIN,
      keyPrefix: minted.keyPrefix,
      keyHashSha256: minted.keyHashSha256,
      createdAtIso: new Date().toISOString(),
      lastUsedAtIso: null,
      callCount: 0,
      revoked: false,
      systemPeer: true,
    },
  ];

  assert.equal(isOriginAllowedForSmartBridge(DEFAULT_VEKLOM_NEXUS_ORIGIN, paired), true);
  assert.equal(isOriginAllowedForSmartBridge('https://unpaired-origin.example', paired), false);
});

test('Secret & Quebec Law 25 PII scrubber redacts tokens, RAMQ, and SIN before routing', () => {
  const sample = 'Authorization Bearer secretTokenValue987654321 for RAMQ TREM84551201 and NAS 046-454-286';
  const scrubbed = scrubSmartBridgeText(sample);
  assert.ok(!scrubbed.scrubbedText.includes('secretTokenValue987654321'));
  assert.ok(!scrubbed.scrubbedText.includes('TREM84551201'));
  assert.ok(!scrubbed.scrubbedText.includes('046-454-286'));
  assert.ok(scrubbed.totalRedactions >= 3);

  const payloadScrub = scrubSmartBridgePayload({
    apiKey: 'private-credential-value',
    note: 'Check NAS 046-454-286',
  });
  const obj = payloadScrub.scrubbed as Record<string, string>;
  assert.equal(obj.apiKey, '[REDACTED_FIELD]');
  assert.ok(!obj.note.includes('046-454-286'));
});

test('Unified Kill Switch & Port Toggles immediately block traffic when engaged', () => {
  const openPorts = { openai: true, vlink: true, mcp: true, x402: true, uplinkSync: true };

  assert.equal(
    evaluateSmartBridgeGate({ vaultFrozen: false, ports: openPorts, port: 'openai' }).allowed,
    true
  );

  const frozen = evaluateSmartBridgeGate({ vaultFrozen: true, ports: openPorts, port: 'openai' });
  assert.equal(frozen.allowed, false);
  assert.equal(frozen.code, 'DENY_KILL_SWITCH');

  const portOff = evaluateSmartBridgeGate({
    vaultFrozen: false,
    ports: { ...openPorts, vlink: false },
    port: 'vlink',
  });
  assert.equal(portOff.allowed, false);
  assert.equal(portOff.code, 'DENY_PORT_DISABLED');
});

test('Deterministic embeddings, discovery manifest, and snippets use Veklom V-Link branding only', () => {
  const vecA = buildDeterministicEmbeddingVector('Veklom V-Link test', 32);
  const vecB = buildDeterministicEmbeddingVector('Veklom V-Link test', 32);
  assert.equal(vecA.length, 32);
  assert.deepEqual(vecA, vecB);

  const manifest = buildSmartBridgeDiscoveryManifest({
    selfOrigin: 'https://ais-dev-7vqafpu3wq3agwo2u5nngv-617968474214.us-west2.run.app',
    peerOrigin: DEFAULT_VEKLOM_NEXUS_ORIGIN,
    vaultFrozen: false,
    ports: { openai: true, vlink: true, mcp: true, x402: true, uplinkSync: true },
    merkleEpoch: 145,
    pairedAppCount: 2,
    uplinkStatus: 'CONNECTED',
  });
  assert.equal(manifest.busName, 'Veklom V-Link Bidirectional Bus');
  assert.equal(manifest.ports.vlink.enabled, true);

  const snippets = generateSmartBridgeConnectSnippets({
    hubOrigin: 'https://ais-dev-7vqafpu3wq3agwo2u5nngv-617968474214.us-west2.run.app',
    appName: 'Veklom Nexus',
  });
  const combined = Object.values(snippets).join('\n').toLowerCase();
  assert.ok(combined.includes('veklom v-link'));
  assert.ok(!combined.includes('vellum'));
});
