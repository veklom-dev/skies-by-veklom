#!/usr/bin/env node
/**
 * scripts/run-live-4rail-audit.mjs
 *
 * Real, zero-mock multi-rail telemetry & overhead audit against http://127.0.0.1:5000.
 * Measures baseline HTTP, full 4-rail unified showcase, vGPU 10k-cycle SharedArrayBuffer
 * ring latency, host RAM delta, and outputs a clean empirical comparison.
 */

import os from 'node:os';

const BASE = process.env.SKIES_URL || 'http://127.0.0.1:5000';
const ROUNDS = 5;

const memBeforeGb = os.freemem() / 1024 ** 3;
const totalMemGb = os.totalmem() / 1024 ** 3;

async function timedJson(path, init) {
  const t0 = performance.now();
  const res = await fetch(`${BASE}${path}`, init);
  const dt = performance.now() - t0;
  const data = await res.json();
  return { ok: res.ok, status: res.status, ms: dt, data };
}

function stats(arr) {
  const s = [...arr].sort((a, b) => a - b);
  const avg = s.reduce((a, b) => a + b, 0) / s.length;
  return {
    min: Number(s[0].toFixed(2)),
    p50: Number(s[Math.floor(s.length * 0.5)].toFixed(2)),
    avg: Number(avg.toFixed(2)),
    max: Number(s[s.length - 1].toFixed(2)),
  };
}

const readyMs = [];
const showcaseMs = [];
const vgpuMs = [];
const vgpuOps = [];
const vgpuUsPerOp = [];
let lastShowcase = null;
let lastVgpu = null;

for (let i = 0; i < ROUNDS; i++) {
  const r = await timedJson('/api/ready');
  readyMs.push(r.ms);

  const sh = await timedJson('/v1/showcase/addon/run', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  showcaseMs.push(sh.ms);
  lastShowcase = sh.data;

  const vg = await timedJson('/v1/vgpu/benchmark', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ iterations: 10000 }),
  });
  vgpuMs.push(vg.ms);
  vgpuOps.push(vg.data.benchmark.ringOpsPerSec);
  vgpuUsPerOp.push((vg.data.benchmark.ringElapsedMs * 1000) / vg.data.benchmark.ringIterations);
  lastVgpu = vg.data.benchmark;
}

const memAfterGb = os.freemem() / 1024 ** 3;
const memDeltaMb = Number(((memBeforeGb - memAfterGb) * 1024).toFixed(1));

const summary = {
  host: `${os.cpus()[0]?.model ?? 'CPU'} (${os.cpus().length} threads, ${totalMemGb.toFixed(1)} GB RAM)`,
  rounds: ROUNDS,
  baselineReadyMs: stats(readyMs),
  unified4RailShowcaseMs: stats(showcaseMs),
  vgpu10kRingHttpMs: stats(vgpuMs),
  vgpuAvgOpsPerSec: Math.round(vgpuOps.reduce((a, b) => a + b, 0) / vgpuOps.length),
  vgpuAvgUsPerCycle: Number((vgpuUsPerOp.reduce((a, b) => a + b, 0) / vgpuUsPerOp.length).toFixed(2)),
  sollyaMaxRelError: lastVgpu?.sollyaMaxRelError,
  ue5m3HeadroomVsE4m3: lastVgpu?.ue5m3HeadroomVsE4m3,
  virtualDbDiskMutatedBytes: lastShowcase?.virtualDb?.sourceDiskMutatedBytes ?? 0,
  ollamaOnline: lastShowcase?.ollama?.online ?? false,
  freeRamBeforeGb: Number(memBeforeGb.toFixed(2)),
  freeRamAfterGb: Number(memAfterGb.toFixed(2)),
  ramDeltaMb: memDeltaMb,
};

console.log(JSON.stringify(summary, null, 2));
