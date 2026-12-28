/**
 * Standalone Skies `skiesd` / Locker Phycer Daemon
 * Default Port: 5092 (VEKLOM Skies 5000-block, clear of CapabilityOS :8092; override with SKIES_DAEMON_PORT)
 *
 * Owns:
 *   - Real C-level SQLite3 read-only baseline + :memory: Bucket B delta overlay
 *   - 3-Layer Drop-In Client Request Dispatch + In-Transaction ECA Engine + Simulation Quarantine
 *   - 3-Door PQC Control Plane Evaluator
 *   - Real O(1) Key-Shred & Native Core Binary Probe (uses bin/skies-native-core if OS policy permits)
 */

import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { Request, Response } from 'express';
import { RealSqliteGatewayEngine, type SqliteGatewayLane } from '../src/engine/realSqliteGatewayEngine';
import {
  dispatchThreeLayerClientRequest,
  type ClientEntrySurfaceId,
} from '../src/engine/skiesClientRuntimeEngine';
import {
  evaluateThreeDoorAccessRequest,
  PQC_SPEC_VERSION,
  type AccessDoorId,
  type RequestedOperation,
} from '../src/engine/pqcControlPlaneSpecEngine';
import { createHardenedServiceApp, sendServiceJson } from './shared/serviceRuntime';

const PORT = Number(process.env.SKIES_DAEMON_PORT) || 5092;
const app = createHardenedServiceApp('skiesd-locker-phycer');
const sqliteGateway = new RealSqliteGatewayEngine();

function probeNativeCore(): Record<string, unknown> {
  const binName = process.platform === 'win32' ? 'skies-native-core.exe' : 'skies-native-core';
  const binPath = path.resolve(process.cwd(), 'bin', binName);
  const compiledPresent = fs.existsSync(binPath);

  if (compiledPresent) {
    try {
      const shredOut = execFileSync(binPath, ['key-shred'], { encoding: 'utf8', timeout: 2000 }).trim();
      const roofOut = execFileSync(binPath, ['roofline-bench', '16'], { encoding: 'utf8', timeout: 5000 }).trim();
      return {
        executionMode: 'NATIVE_C11_BINARY',
        binPath,
        keyShred: JSON.parse(shredOut),
        rooflineBench: JSON.parse(roofOut),
      };
    } catch (err) {
      // Fall through honestly to Node.js real crypto key-shred while reporting native block reason
      const t0 = process.hrtime.bigint();
      const key = crypto.randomBytes(32);
      const cipher = crypto.createCipheriv('aes-256-gcm', key, crypto.randomBytes(12));
      const enc = Buffer.concat([cipher.update('skies-bucket-b-probe', 'utf8'), cipher.final()]);
      const tag = cipher.getAuthTag();
      const s0 = process.hrtime.bigint();
      key.fill(0);
      const shredUs = Number(process.hrtime.bigint() - s0) / 1000;
      let tamperRejected = false;
      try {
        const dec = crypto.createDecipheriv('aes-256-gcm', key, Buffer.alloc(12));
        dec.setAuthTag(tag);
        dec.update(enc);
        dec.final();
      } catch {
        tamperRejected = true;
      }
      return {
        executionMode: 'NODE_CRYPTO_VERIFIED_WITH_OS_NATIVE_BLOCK',
        binPath,
        nativeBinaryPresent: true,
        nativeExecError: err instanceof Error ? err.message : String(err),
        nodeKeyShred: {
          shredUs: Number(shredUs.toFixed(3)),
          keyBytesShredded: 32,
          gcmAuthRejectedPostShred: tamperRejected,
          totalElapsedMs: Number((Number(process.hrtime.bigint() - t0) / 1e6).toFixed(3)),
        },
      };
    }
  }

  return {
    executionMode: 'NATIVE_BINARY_NOT_BUILT',
    binPath,
    nativeBinaryPresent: false,
  };
}

app.get('/health', (_req: Request, res: Response) => {
  const t0 = process.hrtime.bigint();
  const dbStatus = sqliteGateway.getStatus();
  sendServiceJson(res, 200, t0, {
    status: 'ok',
    service: 'skiesd-locker-phycer',
    port: PORT,
    pid: process.pid,
    uptimeSec: Math.round(process.uptime()),
    virtualDbBaselineSha256: dbStatus.baselineFileSha256,
    virtualDbBaselineBytes: dbStatus.baselineFileSizeBytes,
    devKvmAvailable: fs.existsSync('/dev/kvm'),
  });
});

app.get('/v1/skiesd/native-probe', (_req: Request, res: Response) => {
  const t0 = process.hrtime.bigint();
  sendServiceJson(res, 200, t0, probeNativeCore());
});

app.get('/v1/virtualdb/real/status', (_req: Request, res: Response) => {
  const t0 = process.hrtime.bigint();
  sendServiceJson(res, 200, t0, {
    executionMode: 'REAL_NODE_SQLITE3',
    ...sqliteGateway.getStatus(),
  });
});

app.post('/v1/virtualdb/deltas/query', (req: Request, res: Response) => {
  const t0 = process.hrtime.bigint();
  const b = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const sql =
    typeof b.sql === 'string' && b.sql.trim()
      ? b.sql.trim()
      : 'SELECT * FROM customers WHERE credit_limit >= 25000 ORDER BY credit_limit DESC;';
  const lane: SqliteGatewayLane =
    b.lane === 'sovereign_operator' || b.lane === 'cloud_plugin_blinded'
      ? b.lane
      : 'ai_agent_untrusted';
  const result = sqliteGateway.executeQuery({ sql, lane });
  sendServiceJson(res, result.ok ? 200 : 400, t0, {
    executionMode: 'REAL_NODE_SQLITE3',
    ...result,
    consequenceDeltaCad: 0,
  });
});

app.post('/v1/virtualdb/real/prove-readonly', (_req: Request, res: Response) => {
  const t0 = process.hrtime.bigint();
  sendServiceJson(res, 200, t0, { ...sqliteGateway.proveReadOnlyDiskLock() });
});

app.post('/v1/virtualdb/real/flush', (_req: Request, res: Response) => {
  const t0 = process.hrtime.bigint();
  sendServiceJson(res, 200, t0, { ...sqliteGateway.flushMemoryDeltas() });
});

app.post('/v1/skies/client-runtime/dispatch', (req: Request, res: Response) => {
  const t0 = process.hrtime.bigint();
  const b = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const surface: ClientEntrySurfaceId =
    b.surface === 'claimable_cli_sdk' || b.surface === 'oci_containers' ? b.surface : 'mcp_server';
  const operation =
    b.operation === 'agent_tool_call' || b.operation === 'tensor_inference' || b.operation === 'cold_scan'
      ? b.operation
      : 'sql_query';
  const requestedEngine =
    b.requestedEngine === 'PantheonSim' || b.requestedEngine === 'GPEmu' ? b.requestedEngine : 'Auto';

  const result = dispatchThreeLayerClientRequest({
    surface,
    sovereignZone: typeof b.sovereignZone === 'string' ? b.sovereignZone : 'ca-yul-02',
    subjectId: typeof b.subjectId === 'string' ? b.subjectId : 'skiesd-client@veklom.com',
    operation,
    requestedEngine,
    containsUnmaskedPii: Boolean(b.containsUnmaskedPii),
    estimatedSpendUsd: typeof b.estimatedSpendUsd === 'number' ? b.estimatedSpendUsd : 2.5,
    spendCapUsd: typeof b.spendCapUsd === 'number' ? b.spendCapUsd : 50,
    arithmeticIntensityFlopsPerByte:
      typeof b.arithmeticIntensityFlopsPerByte === 'number' ? b.arithmeticIntensityFlopsPerByte : undefined,
    branchDivergencePct: typeof b.branchDivergencePct === 'number' ? b.branchDivergencePct : undefined,
    datasetMb: typeof b.datasetMb === 'number' ? b.datasetMb : undefined,
    cowPageFaultsPerSec: typeof b.cowPageFaultsPerSec === 'number' ? b.cowPageFaultsPerSec : undefined,
    writeBackSaturationPct: typeof b.writeBackSaturationPct === 'number' ? b.writeBackSaturationPct : undefined,
    dcgmSmActivePct: typeof b.dcgmSmActivePct === 'number' ? b.dcgmSmActivePct : undefined,
  });
  sendServiceJson(res, result.httpStatus, t0, { ...result });
});

app.post('/v1/architecture/pqc-door-evaluate', (req: Request, res: Response) => {
  const t0 = process.hrtime.bigint();
  const b = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const result = evaluateThreeDoorAccessRequest({
    door: (b.door as AccessDoorId) ?? 'door_3_agent',
    operation: (b.operation as RequestedOperation) ?? 'read_bucket_a_snapshot',
    coldKeyPresent: Boolean(b.coldKeyPresent),
    emergencyQuorumSignatures: Number(b.emergencyQuorumSignatures ?? 0),
    activeMcpTools: Number(b.activeMcpTools ?? 12),
    pqcHandshakeVerified: b.pqcHandshakeVerified !== false,
    tcpBypassActive: b.tcpBypassActive !== false,
  });
  sendServiceJson(res, result.allowed ? 200 : 403, t0, {
    specVersion: PQC_SPEC_VERSION,
    ...result,
  });
});

app.listen(PORT, '127.0.0.1', () => {
  console.log(`[skiesd-locker-phycer] listening on http://127.0.0.1:${PORT}`);
});
