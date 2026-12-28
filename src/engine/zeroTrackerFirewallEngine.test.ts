import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ALLOWED_OUTBOUND_HOSTS,
  ELECTRON_HARDENING_BASELINE,
  evaluateExternalLinkUrl,
  evaluateNavigationUrl,
  evaluateOutboundUrl,
} from './zeroTrackerFirewallEngine';

describe('Default-Deny Zero-Tracker Outbound Firewall & Electron Hardening', () => {
  it('allows only loopback and explicit HTTPS allowlist hosts', () => {
    assert.ok(DEFAULT_ALLOWED_OUTBOUND_HOSTS.includes('127.0.0.1'));
    assert.ok(DEFAULT_ALLOWED_OUTBOUND_HOSTS.includes('generativelanguage.googleapis.com'));
    assert.ok(DEFAULT_ALLOWED_OUTBOUND_HOSTS.includes('api.stripe.com'));

    assert.equal(evaluateOutboundUrl('http://127.0.0.1:3000/status').allowed, true);
    assert.equal(evaluateOutboundUrl('http://localhost:8092/health').allowed, true);
    assert.equal(evaluateOutboundUrl('https://generativelanguage.googleapis.com/v1beta/models').allowed, true);
    assert.equal(evaluateOutboundUrl('https://api.stripe.com/v1/charges').allowed, true);
    // Rejects plaintext HTTP to non-loopback allowlisted host
    assert.equal(evaluateOutboundUrl('http://api.stripe.com/v1/charges').allowed, false);
  });

  it('automatically blocks ad networks, trackers, telemetry beacons, and C2 hosts by default-deny', () => {
    const blockedSamples = [
      'https://doubleclick.net/pixel',
      'https://google-analytics.com/g/collect',
      'https://adnxs.com/bid',
      'https://scorecardresearch.com/b',
      'https://telemetry.dropbox.com/ingest',
      'https://r.openai.com/track',
      'https://browser-http-intake.logs.datadoghq.com/api/v2/logs',
      'https://unknown-c2-dropper.example.xyz/beacon',
    ];
    for (const url of blockedSamples) {
      const res = evaluateOutboundUrl(url);
      assert.equal(res.allowed, false, `Expected ${url} to be blocked`);
      assert.equal(res.consequenceDeltaCad, 0);
    }
  });

  it('enforces loopback-locked will-navigate, https-only external links, and Electron sandbox flags', () => {
    assert.equal(ELECTRON_HARDENING_BASELINE.sandbox, true);
    assert.equal(ELECTRON_HARDENING_BASELINE.webviewTag, false);
    assert.equal(ELECTRON_HARDENING_BASELINE.allowRunningInsecureContent, false);

    assert.equal(evaluateNavigationUrl('http://127.0.0.1:3000/').allowed, true);
    assert.equal(evaluateNavigationUrl('https://evil.example.com/phish').allowed, false);

    assert.equal(evaluateExternalLinkUrl('https://www.cyber.gov.au/ism/2026-12').allowed, true);
    assert.equal(evaluateExternalLinkUrl('http://insecure.example.com').allowed, false);
    assert.equal(evaluateExternalLinkUrl('file:///etc/passwd').allowed, false);
  });
});
