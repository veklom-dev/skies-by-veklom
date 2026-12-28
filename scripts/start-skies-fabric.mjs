#!/usr/bin/env node
/**
 * Unified Multi-Port Skies Fabric Launcher
 * Starts all 4 dedicated Skies services on their zero-overlap VEKLOM 5000-block ports
 * (keeping 3000-3099 and 8000-8099 100% exclusive to CapabilityOS RC1):
 *   - :5001  skies-mcp-proxy            (MCP Server + Claimable Identity + Bilingual PII Proxy)
 *   - :5092  skiesd-locker-phycer       (VirtualDB CoW + In-Transaction ECA + 3-Door PQC)
 *   - :5081  skies-telemetry-collector  (Closed-Loop Telemetry Rail + Dropper + Alerts)
 *   - :5000  skies-control-plane        (Spatial OS 3D UI + OpenAPI Gateway)
 */

import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const tsxCli = path.resolve(rootDir, 'node_modules', 'tsx', 'dist', 'cli.mjs');

const mcpPort = process.env.SKIES_MCP_PORT || '5001';
const daemonPort = process.env.SKIES_DAEMON_PORT || '5092';
const telemetryPort = process.env.SKIES_TELEMETRY_PORT || '5081';
const controlPort = process.env.PORT || '5000';

const services = [
  { name: `mcp-proxy (:${mcpPort})`, script: 'services/mcp-proxy-server.ts', extraEnv: { SKIES_MCP_PORT: mcpPort } },
  { name: `skiesd (:${daemonPort})`, script: 'services/skiesd-daemon.ts', extraEnv: { SKIES_DAEMON_PORT: daemonPort } },
  { name: `telemetry (:${telemetryPort})`, script: 'services/telemetry-collector.ts', extraEnv: { SKIES_TELEMETRY_PORT: telemetryPort } },
  { name: `control-plane (:${controlPort})`, script: 'server.ts', extraEnv: { PORT: controlPort } },
];

const children = services.map((svc) => {
  const child = spawn(process.execPath, [tsxCli, svc.script], {
    cwd: rootDir,
    stdio: 'inherit',
    env: { ...process.env, ...svc.extraEnv },
  });
  child.on('exit', (code) => {
    console.log(`[fabric] ${svc.name} exited with code ${code}`);
  });
  return child;
});

function shutdown() {
  for (const c of children) {
    if (!c.killed) c.kill('SIGTERM');
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
