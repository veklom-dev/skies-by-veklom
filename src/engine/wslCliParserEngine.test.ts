import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canonicalizeRfc8785Json,
  COMPRESSED_TIMESCALE_MATRIX,
  encodeDcborHex,
  executeEnterpriseCliCommand,
  isValidCanadianSinLuhn,
  isValidQuebecRamqStructure,
  normalizeWslPath,
  parseEnterpriseCliCommand,
  parseVekCodeAsd,
  PRIOR_ARTWORK_STUBS,
  SAMPLE_VEKCODE_ASD,
  sanitizeLaw25BilingualPii,
} from './wslCliParserEngine';

test('VekCode .asd recursive-descent parser tracks SourceLocation and compiles Cedar MCP schema', () => {
  const parsed = parseVekCodeAsd(SAMPLE_VEKCODE_ASD);
  assert.equal(parsed.valid, true);
  assert.equal(parsed.nodes.length, 12);
  assert.equal(parsed.nodes[0].keyword, 'system');
  assert.equal(parsed.nodes[0].location.line, 1);
  assert.ok(parsed.compiledCedarPolicy.includes('Veklom::Action::"virtualdb.read"'));
  assert.ok(parsed.compiledCedarPolicy.includes('forbid'));
  assert.ok(parsed.dcborHex.length > 10);

  const bad = parseVekCodeAsd('unknown_directive foo\nsystem ok');
  assert.equal(bad.valid, false);
  assert.equal(bad.errors[0].location.line, 1);
});

test('RFC 8785 JCS and RFC 8949 §4.2.1 dCBOR enforce deterministic canonical ordering (100 before -1 bytewise)', () => {
  assert.equal(canonicalizeRfc8785Json({ b: 2, a: 1 }), '{"a":1,"b":2}');
  const result = encodeDcborHex({ '-1': 'neg', '100': 'pos' });
  assert.deepEqual(result.canonicalKeyOrder, ['100', '-1']);
  assert.ok(result.hex.startsWith('a21864'));
});

test('Quebec Law 25 bilingual structured validators mask RAMQ (male & female +50) and Luhn SIN only with proximity cues', () => {
  assert.equal(isValidQuebecRamqStructure('TREM84051201'), true);
  assert.equal(isValidQuebecRamqStructure('TREM84551201'), true);
  assert.equal(isValidQuebecRamqStructure('TREM84291201'), false);
  assert.equal(isValidCanadianSinLuhn('046-454-286'), true);
  assert.equal(isValidCanadianSinLuhn('046-454-287'), false);

  const sanitized = sanitizeLaw25BilingualPii(
    'Dossier assurance maladie TREM84551201 et NAS 046-454-286; ref commande ABCD12010101'
  );
  assert.equal(sanitized.findings.length, 2);
  assert.ok(sanitized.tokenized.includes('[RAMQ_1]'));
  assert.ok(sanitized.tokenized.includes('[SIN_1]'));
  assert.ok(sanitized.tokenized.includes('ABCD12010101'));
});

test('Enterprise WSL CLI parser upgrades legacy vek-asd/skies v1 commands, normalizes Windows paths, and blocks unsafe inputs', () => {
  const upgraded = parseEnterpriseCliCommand(
    'skies --legacy-v1 vault commit --bucket-b active --path C:\\veklom\\prod\\epoch.json'
  );
  assert.equal(upgraded.detectedVersion, 'v1');
  assert.equal(upgraded.domain, 'coldkey');
  assert.equal(upgraded.action, 'commit');
  assert.equal(upgraded.mappedApiPath, '/v1/ledger/commit');
  assert.equal(upgraded.wslPaths[0].normalizedPosix, '/mnt/c/veklom/prod/epoch.json');

  const vekAsd = parseEnterpriseCliCommand('vek-asd verify C:\\veklom\\sovereign.asd');
  assert.equal(vekAsd.domain, 'policy');
  assert.equal(vekAsd.action, 'verify');
  assert.equal(vekAsd.mappedApiPath, '/v1/policies/compile');

  const blocked = parseEnterpriseCliCommand('vek-asd dry-run --runtime kata-4.2.0 --port 3000');
  assert.equal(blocked.exitCode, 126);
  assert.ok(blocked.errors.some((e) => e.includes('FORBIDDEN_PORT_REJECTED')));
  assert.ok(blocked.errors.some((e) => e.includes('UNSAFE_RUNTIME_REJECTED')));

  const flood = executeEnterpriseCliCommand('veklom webmcp invoke --tool virtualdb.read --tool-count 55');
  assert.equal(flood.status, 'BLOCKED');
  assert.ok(flood.summary.includes('WEBMCP_TOOL_CAP_EXCEEDED'));

  assert.equal(COMPRESSED_TIMESCALE_MATRIX.length, 5);
  assert.equal(PRIOR_ARTWORK_STUBS.length, 5);
  assert.equal(normalizeWslPath('/mnt/c/../../etc/shadow').safeWithinBoundary, false);
});
