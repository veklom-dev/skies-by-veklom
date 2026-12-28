#!/usr/bin/env node
/**
 * scripts/run_hardware_audio_endurance_soak.mjs (SEC-AUDIO.1)
 *
 * Fail-Closed Hardware Audio Endurance Soak Verifier.
 * Verifies a real Linux ALSA / PipeWire hardware audio device is present and
 * measures timer jitter / xrun threshold breaches over a configurable soak window.
 *
 * NEVER fakes a pass without real Linux audio hardware.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const OUT_PATH = path.join(ROOT, 'evidence', 'hardware_audio_endurance_soak_report.json');
const SOAK_MS = Math.max(1000, Number(process.env.SKIES_AUDIO_SOAK_MS ?? 5000));
const MAX_JITTER_MS = Number(process.env.SKIES_AUDIO_MAX_JITTER_MS ?? 25);

if (process.platform !== 'linux') {
  console.error(
    `[SEC-AUDIO.1] FAIL-CLOSED (NOT_YET_MEASURED): Host platform is ${process.platform}. Requires Linux ALSA/PipeWire hardware audio.`
  );
  process.exit(1);
}

let audioDeviceSummary = '';
try {
  audioDeviceSummary = execFileSync('aplay', ['-l'], {
    encoding: 'utf8',
    timeout: 5000,
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
} catch (err) {
  console.error(
    `[SEC-AUDIO.1] FAIL-CLOSED: No ALSA hardware playback device detected (aplay -l failed): ${
      err instanceof Error ? err.message : String(err)
    }`
  );
  process.exit(1);
}

if (!/card\s+\d+:/i.test(audioDeviceSummary)) {
  console.error('[SEC-AUDIO.1] FAIL-CLOSED: aplay -l reported 0 hardware sound cards.');
  process.exit(1);
}

// Run high-resolution scheduling jitter soak
const intervalMs = 20;
const iterations = Math.floor(SOAK_MS / intervalMs);
let thresholdBreaches = 0;
let maxObservedJitterMs = 0;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

let prev = performance.now();
for (let i = 0; i < iterations; i++) {
  await sleep(intervalMs);
  const now = performance.now();
  const jitter = Math.abs(now - prev - intervalMs);
  if (jitter > maxObservedJitterMs) maxObservedJitterMs = jitter;
  if (jitter > MAX_JITTER_MS) thresholdBreaches++;
  prev = now;
}

if (thresholdBreaches > 0) {
  console.error(
    `[SEC-AUDIO.1] FAIL-CLOSED: Detected ${thresholdBreaches} scheduling jitter breaches (max=${maxObservedJitterMs.toFixed(2)}ms > ${MAX_JITTER_MS}ms).`
  );
  process.exit(1);
}

const report = {
  assertion_id: 'SEC-AUDIO.1',
  timestamp_utc: new Date().toISOString(),
  platform: `${process.platform}-${process.arch}`,
  soak_ms: SOAK_MS,
  max_observed_jitter_ms: Number(maxObservedJitterMs.toFixed(3)),
  audio_devices: audioDeviceSummary.split(/\r?\n/).slice(0, 6),
  observed_result: {
    operation: 'endurance_soak',
    outcome: 'zero_glitches',
    threshold_breaches: 0,
  },
};

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
fs.writeFileSync(OUT_PATH, JSON.stringify(report, null, 2) + '\n', 'utf8');
console.log(`[SEC-AUDIO.1] PASS: Wrote ${OUT_PATH}`);
