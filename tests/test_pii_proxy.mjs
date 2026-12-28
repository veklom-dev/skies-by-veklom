import assert from 'node:assert/strict';
import {
  SessionTokenVault,
  scopeMcpTools,
  isValidLuhn,
  isValidRamqStructure,
  POLICY_VERSION,
} from '../proxy/pii_tokenization_proxy.mjs';

const mockBilingualNer = (text) => {
  const spans = [];
  for (const name of ['Jean-Luc Tremblay', 'Marie-Claire Gagnon']) {
    let idx = text.indexOf(name);
    while (idx !== -1) {
      spans.push({ type: 'PERSON', start: idx, end: idx + name.length, validator: 'ner_mock' });
      idx = text.indexOf(name, idx + name.length);
    }
  }
  return spans;
};

assert.equal(isValidRamqStructure('TREM', '85', '04', '12', '01'), true);
assert.equal(isValidRamqStructure('GAGN', '92', '57', '19', '04'), true);
assert.equal(isValidRamqStructure('FAKE', '92', '13', '19', '04'), false);
assert.equal(isValidRamqStructure('FAKE', '91', '02', '29', '04'), false);
assert.equal(isValidLuhn('046454286'), true);
assert.equal(isValidLuhn('046454287'), false);

const vault = new SessionTokenVault({ tenantId: 'qc-health-01', sessionId: 'sess-101' });

const promptFr =
  "Patient: Jean-Luc Tremblay. Numéro d'assurance maladie (RAMQ): TREM 8504 1201. " +
  'Son NAS (assurance sociale) est 046-454-286. Confirmer le dossier de Jean-Luc Tremblay.';

const outbound = vault.tokenize(promptFr, { hop: 'prompt', nerProvider: mockBilingualNer });
assert.equal(outbound.policyVersion, POLICY_VERSION);
assert.ok(!outbound.redactedText.includes('TREM 8504 1201'));
assert.ok(!outbound.redactedText.includes('046-454-286'));
assert.ok(!outbound.redactedText.includes('Jean-Luc Tremblay'));
assert.ok(outbound.redactedText.includes('[RAMQ_1]'));
assert.ok(outbound.redactedText.includes('[SIN_1]'));
assert.equal(outbound.redactedText.match(/\[PERSON_1\]/g)?.length, 2);

const orderText = 'Order reference ABCD 8504 1201 and invoice 046454286 shipped.';
const orderRes = vault.tokenize(orderText, { hop: 'rag_chunk' });
assert.equal(orderRes.redactedText, orderText);

const cloudReply = 'Dossier vérifié pour [PERSON_1] (carte [RAMQ_1], NAS [SIN_1]).';
const rehydrated = vault.detokenizeAndVerify(cloudReply, { hop: 'llm_response' });
assert.equal(
  rehydrated.rehydratedText,
  'Dossier vérifié pour Jean-Luc Tremblay (carte TREM 8504 1201, NAS 046-454-286).'
);

assert.throws(
  () =>
    vault.detokenizeAndVerify('Patient Marie-Claire Gagnon RAMQ GAGN 9257 1904', {
      hop: 'mcp_tool_response',
      nerProvider: mockBilingualNer,
    }),
  (err) => err.code === 'UNMAPPED_PII_REFUSED'
);

const mockTools = Array.from({ length: 60 }, (_, i) => ({ name: `tool_${i}` }));
const allowSet = new Set(mockTools.slice(0, 40).map((t) => t.name));
const scoped = scopeMcpTools(mockTools, allowSet);
assert.equal(scoped.length, 25);

vault.shred();
assert.throws(() => vault.detokenizeAndVerify('[PERSON_1]'), /VAULT_SHREDDED/);

console.log('ALL_7_BILINGUAL_MCP_PII_PROXY_TESTS_PASSED');
