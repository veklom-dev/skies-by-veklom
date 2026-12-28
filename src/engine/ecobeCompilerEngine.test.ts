import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARCHITECTURE_DECISION_RECORDS,
  buildExecutiveAdrMarkdown,
  compileEcobeSpec,
  createDefaultEcobeInput,
  UNSAFE_ECOBE_DSL,
} from './ecobeCompilerEngine.ts';

test('default Ecobe spec compiles cleanly into Cedar, VLink eBPF, Firecracker manifest, and OSCAL CBOR Merkle evidence', () => {
  const input = createDefaultEcobeInput();
  const out = compileEcobeSpec(input);

  assert.equal(out.ok, true);
  assert.equal(out.diagnostics.length, 0);
  assert.ok(out.vlinkEndpoint.startsWith('vlink://10.42.1.14:443/ch/100000/'));
  assert.ok(out.cedarPolicy.includes('vlink-udp-100000'));
  assert.ok(out.cedarPolicy.includes('fido2Aal3RequiredForCommit == true'));
  assert.ok(out.vlinkEbpfPolicy.includes('meta l4proto tcp counter drop'));
  assert.ok(out.vlinkEbpfPolicy.includes('169.254.169.254'));
  assert.ok(out.vlinkEbpfPolicy.includes('vlink-ch100000'));

  const manifest = JSON.parse(out.runtimeManifest);
  assert.equal(manifest.vlink_transport.channel, 100000);
  assert.equal(manifest.vlink_transport.tcp_ports_open, 0);
  assert.equal(manifest.vlink_transport.egress_credentials_location, 'isolated-vlink-proxy');

  const oscal = JSON.parse(out.oscalEvidenceJson);
  assert.equal(oscal['assessment-results'].human_authority_gate.standard, 'NIST SP 800-63 Rev 4 AAL3');
  assert.equal(oscal['assessment-results'].human_authority_gate.userVerification, 'required');
  assert.equal(oscal['assessment-results'].key_security_indicators.ksi_open_tcp_ports, 0);
  assert.equal(oscal['assessment-results'].key_security_indicators.ksi_unauthorized_cost_usd, 0);
});

test('Ecobe compiler rejects unsafe runc, TCP egress, writable bind mounts, VM secret injection, and skipped Cold Key', () => {
  const input = {
    ...createDefaultEcobeInput(),
    dslSource: UNSAFE_ECOBE_DSL,
  };
  const out = compileEcobeSpec(input);

  assert.equal(out.ok, false);
  const codes = out.diagnostics.map((d) => d.code);
  assert.ok(codes.includes('ECOBE-E001'));
  assert.ok(codes.includes('ECOBE-E002'));
  assert.ok(codes.includes('ECOBE-E003'));
  assert.ok(codes.includes('ECOBE-E004'));
  assert.ok(codes.includes('ECOBE-E005'));
});

test('ADR-001 to ADR-003 cover Q1-Q3 decisions and export a complete 1-page Executive ADR markdown', () => {
  assert.equal(ARCHITECTURE_DECISION_RECORDS.length, 3);
  assert.deepEqual(
    ARCHITECTURE_DECISION_RECORDS.map((a) => a.id),
    ['ADR-001', 'ADR-002', 'ADR-003']
  );

  const input = createDefaultEcobeInput();
  const compiled = compileEcobeSpec(input);
  const md = buildExecutiveAdrMarkdown(input, compiled);

  assert.ok(md.includes('ADR-001'));
  assert.ok(md.includes('ADR-002'));
  assert.ok(md.includes('ADR-003'));
  assert.ok(md.includes('VLink'));
  assert.ok(md.includes('$740K'));
  assert.ok(md.includes('OSCAL'));
  assert.ok(md.includes('FIDO2'));
});
