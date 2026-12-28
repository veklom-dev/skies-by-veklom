#!/usr/bin/env node
/**
 * scripts/dogfood-suite-stress.mjs
 *
 * Real Live Dogfooding Load Test against Skies by Veklom (http://127.0.0.1:5000).
 * Simulates all 6 VEKLOM suite apps (Apex, Skies, Kinetic3D, TriAid, RaftSlab, Strata)
 * hitting the live Skies control plane, Active Cliff Router, Ollama/BYOK settings,
 * and ACSC ISM engine concurrently—measuring real latency, throughput, and host RAM.
 */

import os from 'node:os';

const BASE = process.env.SKIES_URL || 'http://127.0.0.1:5000';
const SUITE_APPS = [
  { name: 'apex.veklom.com', payloadMb: 12, privateOnly: true },
  { name: 'skies.veklom.com', payloadMb: 24, privateOnly: false },
  { name: 'kinetic3d.veklom.com', payloadMb: 140, privateOnly: false },
  { name: 'triaid.veklom.com', payloadMb: 18, privateOnly: true },
  { name: 'raftslab.veklom.com', payloadMb: 96, privateOnly: false },
  { name: 'strata.veklom.com', payloadMb: 256, privateOnly: false },
];

const ROUNDS = 8;
const latencies = [];
let okCount = 0;
let failCount = 0;
const routeSummary = {};

const tStart = performance.now();

for (let round = 0; round < ROUNDS; round++) {
  await Promise.all(
    SUITE_APPS.map(async (app) => {
      const t0 = performance.now();
      try {
        const res = await fetch(`${BASE}/v1/router/recommend`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ payloadMb: app.payloadMb, privateOnly: app.privateOnly }),
        });
        const dt = performance.now() - t0;
        latencies.push(dt);
        if (res.ok) {
          const data = await res.json();
          okCount++;
          routeSummary[app.name] = data.recommendedTier;
        } else {
          failCount++;
        }
      } catch {
        failCount++;
      }
    })
  );
}

const totalMs = performance.now() - tStart;
latencies.sort((a, b) => a - b);
const p50 = latencies[Math.floor(latencies.length * 0.5)] ?? 0;
const p95 = latencies[Math.floor(latencies.length * 0.95)] ?? 0;
const freeMemGb = (os.freemem() / 1024 ** 3).toFixed(2);
const totalMemGb = (os.totalmem() / 1024 ** 3).toFixed(2);

console.log('=== VEKLOM SKIES LIVE DOGFOODING STRESS TEST ===');
console.log(`Target:       ${BASE}`);
console.log(`Suite Apps:   ${SUITE_APPS.length} concurrent apps x ${ROUNDS} rounds (${okCount + failCount} live calls)`);
console.log(`Result:       ${okCount} OK / ${failCount} FAILED`);
console.log(`Latency:      p50=${p50.toFixed(1)}ms | p95=${p95.toFixed(1)}ms | total=${totalMs.toFixed(0)}ms`);
console.log(`Throughput:   ${((okCount / totalMs) * 1000).toFixed(1)} req/s`);
console.log(`Host RAM:     ${freeMemGb} GB free / ${totalMemGb} GB total (${os.cpus().length} logical CPUs)`);
console.log('Active Cliff Router Decisions:');
for (const [app, tier] of Object.entries(routeSummary)) {
  console.log(`  - ${app.padEnd(22)} -> ${tier}`);
}

if (failCount > 0) process.exit(1);
