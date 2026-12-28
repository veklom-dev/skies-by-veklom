import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  BirdseyeTelemetry,
  buildZeroPiiBirdseyeEvent,
  classifyDevice,
  extractRefHost,
  shouldRecordBirdseyePath,
  verifyBirdseyeApiKey,
} from './birdseyeTelemetry.js';

test('BirdseyeTelemetry classifies devices and referrers with zero PII', () => {
  assert.equal(classifyDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)', '/'), 'mobile');
  assert.equal(classifyDevice('Mozilla/5.0 (Windows NT 10.0)', '/'), 'desktop');
  assert.equal(classifyDevice('curl/8.4.0', '/'), 'bot');
  assert.equal(classifyDevice('Mozilla/5.0', '/api/ready'), 'api');
  assert.equal(extractRefHost('https://www.linkedin.com/feed/'), 'linkedin.com');
  assert.equal(extractRefHost(undefined), 'direct');
});

test('BirdseyeTelemetry records synchronously and summarizes daily traffic accurately', () => {
  const tmpFile = path.join(os.tmpdir(), `birdseye-test-${Date.now()}-${Math.random().toString(36).slice(2)}.jsonl`);
  const tracker = new BirdseyeTelemetry(tmpFile);
  const now = new Date('2026-12-18T19:35:00Z');

  try {
    tracker.record({ method: 'GET', path: '/', status: 200, latencyMs: 12, country: 'CA', refHost: 'linkedin.com', device: 'mobile' }, now);
    tracker.record({ method: 'GET', path: '/api/ready', status: 200, latencyMs: 4, country: 'US', refHost: 'direct', device: 'api' }, now);
    tracker.record({ method: 'GET', path: '/missing', status: 404, latencyMs: 2, country: 'CA', refHost: 'direct', device: 'desktop' }, now);

    // Synchronous read-after-write consistency without setTimeout
    const s = tracker.summarize('2026-12-18');
    assert.equal(s.totalEvents, 3);
    assert.equal(s.errorCount, 1);
    assert.equal(s.byCountry.CA, 2);
    assert.equal(s.byCountry.US, 1);
    assert.equal(s.byRefHost['linkedin.com'], 1);
    assert.equal(s.avgLatencyMs, 6);
  } finally {
    fs.rmSync(tmpFile, { force: true });
  }
});

test('shouldRecordBirdseyePath excludes noise, analytics polling, and SSE streams while keeping visitor & API routes', () => {
  assert.equal(shouldRecordBirdseyePath('/'), true);
  assert.equal(shouldRecordBirdseyePath('/landing'), true);
  assert.equal(shouldRecordBirdseyePath('/api/ready'), true);
  assert.equal(shouldRecordBirdseyePath('/v1/status'), true);
  assert.equal(shouldRecordBirdseyePath('/.well-known/mcp.json'), true);

  assert.equal(shouldRecordBirdseyePath('/v1/analytics/birdseye'), false);
  assert.equal(shouldRecordBirdseyePath('/v1/analytics/birdseye/summary'), false);
  assert.equal(shouldRecordBirdseyePath('/v1/corridor/stream'), false);
  assert.equal(shouldRecordBirdseyePath('/v1/substrate/metrics/stream'), false);
  assert.equal(shouldRecordBirdseyePath('/custom/events/stream'), false);

  assert.equal(shouldRecordBirdseyePath('/assets/index-abc.js'), false);
  assert.equal(shouldRecordBirdseyePath('/@vite/client'), false);
  assert.equal(shouldRecordBirdseyePath('/node_modules/vite/dist/client.mjs'), false);
  assert.equal(shouldRecordBirdseyePath('/src/main.tsx'), false);
  assert.equal(shouldRecordBirdseyePath('/favicon.ico'), false);
});

test('buildZeroPiiBirdseyeEvent normalizes fields and strips all PII', () => {
  const longPath = `/${'a'.repeat(200)}?secret=pii-token&email=user@example.com`;
  const ev = buildZeroPiiBirdseyeEvent({
    method: 'post-custom-long-method',
    path: longPath,
    status: 201,
    latencyMs: 12.3456,
    cfIpCountry: ' ca ',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    referer: 'https://www.google.ca/search?q=veklom+secret',
  });

  assert.equal(ev.method, 'POST-CUSTOM-');
  assert.equal(ev.path.length, 160);
  assert.equal(ev.path.includes('?'), false);
  assert.equal(ev.status, 201);
  assert.equal(ev.latencyMs, 12.35);
  assert.equal(ev.country, 'CA');
  assert.equal(ev.refHost, 'google.ca');
  assert.equal(ev.device, 'desktop');

  const fallbackEv = buildZeroPiiBirdseyeEvent({
    method: 'get',
    path: '',
    status: 200,
    latencyMs: -5,
    cfIpCountry: 'invalid country!',
    userAgent: undefined,
    referer: 'not-a-url',
  });
  assert.equal(fallbackEv.method, 'GET');
  assert.equal(fallbackEv.path, '/');
  assert.equal(fallbackEv.latencyMs, 0);
  assert.equal(fallbackEv.country, 'UNKNOWN');
  assert.equal(fallbackEv.refHost, 'direct');
  assert.equal(fallbackEv.device, 'bot');
  assert.deepEqual(Object.keys(fallbackEv).sort(), [
    'country',
    'device',
    'latencyMs',
    'method',
    'path',
    'refHost',
    'status',
  ]);
});

test('verifyBirdseyeApiKey enforces fail-closed constant-time digest verification', () => {
  assert.deepEqual(verifyBirdseyeApiKey('Bearer abc', undefined, []), {
    authorized: false,
    reason: 'not_configured',
  });
  assert.deepEqual(verifyBirdseyeApiKey('Bearer abc', undefined, ['', '   ']), {
    authorized: false,
    reason: 'not_configured',
  });

  const keys = ['primary-secret-key', 'secondary-secret-key'];
  assert.deepEqual(verifyBirdseyeApiKey(undefined, undefined, keys), {
    authorized: false,
    reason: 'missing_token',
  });
  assert.deepEqual(verifyBirdseyeApiKey('Basic dXNlcjpwYXNz', undefined, keys), {
    authorized: false,
    reason: 'missing_token',
  });
  assert.deepEqual(verifyBirdseyeApiKey('Bearer wrong-key', undefined, keys), {
    authorized: false,
    reason: 'invalid_token',
  });
  assert.deepEqual(verifyBirdseyeApiKey('Bearer primary-secret-key', undefined, keys), {
    authorized: true,
    reason: 'ok',
  });
  assert.deepEqual(verifyBirdseyeApiKey('bearer secondary-secret-key', undefined, keys), {
    authorized: true,
    reason: 'ok',
  });
  assert.deepEqual(verifyBirdseyeApiKey(undefined, 'secondary-secret-key', keys), {
    authorized: true,
    reason: 'ok',
  });
});

test('shouldRecordBirdseyePath handles uppercase, query strings, and trailing slashes on excluded paths', () => {
  assert.equal(shouldRecordBirdseyePath('/v1/analytics/birdseye?day=2026-12-21'), false);
  assert.equal(shouldRecordBirdseyePath('/V1/ANALYTICS/BIRDSEYE'), false);
  assert.equal(shouldRecordBirdseyePath('/v1/corridor/stream?token=1'), false);
  assert.equal(shouldRecordBirdseyePath('/v1/corridor/stream/'), false);
  assert.equal(shouldRecordBirdseyePath('/ASSETS/index-abc.js'), false);
  assert.equal(shouldRecordBirdseyePath('/favicon.ico?v=2'), false);
});

test('BirdseyeTelemetry.summarize avoids Object.prototype key collision such as constructor', () => {
  const tmpFile = path.join(os.tmpdir(), `birdseye-proto-${Date.now()}-${Math.random().toString(36).slice(2)}.jsonl`);
  const tracker = new BirdseyeTelemetry(tmpFile);
  const now = new Date('2026-12-21T19:00:00Z');

  try {
    const ev = buildZeroPiiBirdseyeEvent({
      method: 'GET',
      path: '/',
      status: 200,
      latencyMs: 5,
      cfIpCountry: 'CA',
      userAgent: 'Mozilla/5.0',
      referer: 'https://constructor/secret',
    });
    tracker.record(ev, now);

    const s = tracker.summarize('2026-12-21');
    assert.equal(s.byRefHost.constructor, 1);
  } finally {
    fs.rmSync(tmpFile, { force: true });
  }
});
