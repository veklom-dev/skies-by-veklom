import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeDmarcRecord,
  analyzeSpfRecord,
  diagnoseHttpStatus,
  isSafePublicHostname,
  parseMxToolboxReport,
  VEKLOM_BASELINE_MXTOOLBOX_REPORT,
} from './domainHealthEngine';

test('isSafePublicHostname rejects SSRF targets (localhost, IPv4, internal) and allows valid domains', () => {
  assert.equal(isSafePublicHostname('veklom.com'), true);
  assert.equal(isSafePublicHostname('api.veklom.com'), true);
  assert.equal(isSafePublicHostname('localhost'), false);
  assert.equal(isSafePublicHostname('127.0.0.1'), false);
  assert.equal(isSafePublicHostname('169.254.169.254'), false);
  assert.equal(isSafePublicHostname('db.internal'), false);
  assert.equal(isSafePublicHostname('metadata.google.internal'), false);
});

test('SPF, DMARC, and HTTP 530 analyzers produce accurate severity and remediation', () => {
  const spfOk = analyzeSpfRecord(['v=spf1 include:_spf.mx.cloudflare.net ~all'], 'veklom.com');
  assert.equal(spfOk.finding.severity, 'PASS');

  const spfDup = analyzeSpfRecord(['v=spf1 include:a.com ~all', 'v=spf1 include:b.com ~all'], 'veklom.com');
  assert.equal(spfDup.finding.severity, 'ERROR');

  const dmarcReject = analyzeDmarcRecord(['v=DMARC1; p=reject; rua=mailto:dmarc@veklom.com'], 'veklom.com');
  assert.equal(dmarcReject.finding.severity, 'PASS');

  const dmarcNone = analyzeDmarcRecord(['v=DMARC1; p=none'], 'veklom.com');
  assert.equal(dmarcNone.finding.severity, 'WARNING');

  const http530 = diagnoseHttpStatus(530, 'veklom.com');
  assert.equal(http530.severity, 'ERROR');
  assert.equal(http530.priority, 'High');
  assert.match(http530.plainEnglishExplanation, /Cloudflare/i);
});

test('parseMxToolboxReport decodes veklom.com 265 passed / 0 blacklist errors / HTTP 530 cleanly', () => {
  const samplePaste = `
VEKLOM.COM Domain Health Report
Problems
1 Errors
3 Warning
265 Passed
Blacklist
0 Errors
0 Warning
208 Passed
Mail Server
0 Errors
1 Warning
43 Passed
Web Server
1 Errors
0 Warning
0 Passed
DNS
0 Errors
2 Warning
14 Passed
httpveklom.comThe remote server returned an error: (530) <none>. (http://veklom.com)
dnsveklom.comSOA Serial Number Format is Invalid
dnsveklom.comSOA Expire Value out of recommended range
mxveklom.com[SUPPLEMENTAL]Brand Logo not appearing in inboxes
v=spf1 include:_spf.mx.cloudflare.net ~all
DMARC Quarantine/Reject policy enabled
brenna.ns.cloudflare.com houston.ns.cloudflare.com route1.mx.cloudflare.net route3.mx.cloudflare.net
`;
  const parsed = parseMxToolboxReport(samplePaste);
  assert.equal(parsed.domain, 'veklom.com');
  assert.equal(parsed.counts.totalPassed, 265);
  assert.equal(parsed.counts.blacklistErrors, 0);
  assert.equal(parsed.counts.blacklistPassed, 208);
  assert.equal(parsed.counts.webErrors, 1);
  assert.equal(parsed.records.httpStatus, 530);
  assert.match(parsed.blacklistTruthNote, /0 Errors.*208 Passed/i);
  assert.equal(VEKLOM_BASELINE_MXTOOLBOX_REPORT.counts.blacklistPassed, 208);
});
