/**
 * Standalone Skies Closed-Loop Telemetry, Dropper & Alert Collector Service
 * Default Port: 5081 (VEKLOM Skies 5000-block; override with SKIES_TELEMETRY_PORT)
 */

import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import {
  DEFAULT_DROPPER_CONFIG,
  evaluatePacketWithDropper,
  type DroppedPacketEvent,
  type RingBufferSlot,
} from '../src/engine/telemetryLogic';
import { evaluateClosedLoopTelemetryRail } from '../src/engine/skiesClientRuntimeEngine';
import {
  createHardenedServiceApp,
  readJsonState,
  sendServiceJson,
  writeJsonState,
} from './shared/serviceRuntime';

const PORT = Number(process.env.SKIES_TELEMETRY_PORT) || 5081;
const app = createHardenedServiceApp('skies-telemetry-collector');

interface PersistedAlert {
  id: string;
  ruleId: string;
  metricName: string;
  severity: 'warning' | 'critical';
  recipients: string[];
  subject: string;
  body: string;
  observedMs: number;
  baselineMs: number;
  deviationPercent: number;
  sustainedMinutes: number;
  affectedComponents: string[];
  dispatchedAt: string;
  deliveryStatus: string;
  canonicalDigestSha256: string;
  acknowledged: boolean;
}

const alertHistory: PersistedAlert[] = readJsonState<PersistedAlert[]>('alerts.json', []);
let ringBuffer: RingBufferSlot[] = [];
const droppedLog: DroppedPacketEvent[] = [];

app.get('/health', (_req: Request, res: Response) => {
  const t0 = process.hrtime.bigint();
  sendServiceJson(res, 200, t0, {
    status: 'ok',
    service: 'skies-telemetry-collector',
    port: PORT,
    pid: process.pid,
    uptimeSec: Math.round(process.uptime()),
    persistedAlerts: alertHistory.length,
    ringBufferOccupancy: ringBuffer.length,
    droppedEventsBuffered: droppedLog.length,
  });
});

app.post('/v1/skies/closed-loop/evaluate', (req: Request, res: Response) => {
  const t0 = process.hrtime.bigint();
  const b = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const decision = evaluateClosedLoopTelemetryRail({
    cowPageFaultsPerSec: Number(b.cowPageFaultsPerSec ?? 950),
    writeBackSaturationPct: Number(b.writeBackSaturationPct ?? 24),
    dcgmSmActivePct: Number(b.dcgmSmActivePct ?? 38),
    arithmeticIntensityFlopsPerByte: Number(b.arithmeticIntensityFlopsPerByte ?? 4.2),
    branchDivergencePct: Number(b.branchDivergencePct ?? 22),
    datasetMb: Number(b.datasetMb ?? 128),
  });
  sendServiceJson(res, 200, t0, { ...decision });
});

app.post('/v1/telemetry/dropper/ingest', (req: Request, res: Response) => {
  const t0 = process.hrtime.bigint();
  const b = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const outcome = evaluatePacketWithDropper(
    {
      id: String(b.id ?? `PKT-${Date.now()}`),
      nodeId: String(b.nodeId ?? 'torix-ca-01'),
      timestampMs: Number(b.timestampMs ?? Date.now()),
      lastPosMm: Number(b.lastPosMm ?? 100),
      currentPosMm: Number(b.currentPosMm ?? 102.5),
      predictedPosMm: Number(b.predictedPosMm ?? 101),
      timeSinceLastSyncMs: Number(b.timeSinceLastSyncMs ?? 45),
      isImpulse: Boolean(b.isImpulse),
      lossRoll: Number(b.lossRoll ?? 50),
    },
    ringBuffer,
    DEFAULT_DROPPER_CONFIG
  );
  ringBuffer = outcome.nextBuffer;
  if (outcome.droppedEvent) droppedLog.unshift(outcome.droppedEvent);
  if (outcome.evictedEvent) droppedLog.unshift(outcome.evictedEvent);
  if (droppedLog.length > 250) droppedLog.length = 250;

  sendServiceJson(res, 200, t0, {
    accepted: outcome.accepted,
    driftResetTriggered: outcome.driftResetTriggered,
    ringBufferOccupancy: ringBuffer.length,
    droppedEvent: outcome.droppedEvent,
    evictedEvent: outcome.evictedEvent,
  });
});

app.get('/v1/telemetry/alerts/history', (_req: Request, res: Response) => {
  const t0 = process.hrtime.bigint();
  sendServiceJson(res, 200, t0, { alerts: alertHistory });
});

app.post('/v1/telemetry/alerts/dispatch', (req: Request, res: Response) => {
  const t0 = process.hrtime.bigint();
  const b = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const recipients = Array.isArray(b.recipients)
    ? b.recipients.map((r) => String(r).trim()).filter(Boolean)
    : [];
  if (recipients.length === 0) {
    sendServiceJson(res, 400, t0, { error: 'At least one recipient email is required.' });
    return;
  }
  const metricName = String(b.metricName ?? 'Telemetry Latency').slice(0, 120);
  const observedMs = Number(b.observedMs ?? 1.8);
  const baselineMs = Number(b.baselineMs ?? 0.725);
  const deviationPercent = Number(b.deviationPercent ?? 35);
  const sustainedMinutes = Number(b.sustainedMinutes ?? 6);
  const severity: 'warning' | 'critical' = deviationPercent >= 50 ? 'critical' : 'warning';
  const id = `ALT-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const dispatchedAt = new Date().toISOString();
  const canonicalDigestSha256 =
    '0x' +
    crypto
      .createHash('sha256')
      .update(JSON.stringify({ id, metricName, recipients, observedMs, baselineMs, dispatchedAt }))
      .digest('hex');

  const record: PersistedAlert = {
    id,
    ruleId: String(b.ruleId ?? 'custom'),
    metricName,
    severity,
    recipients,
    subject: `[${severity.toUpperCase()}] ${metricName} +${deviationPercent.toFixed(1)}% above baseline (${sustainedMinutes.toFixed(1)}m sustained)`,
    body: `Skies by Veklom — Telemetry Collector Alert (${id})\nMetric: ${metricName}\nObserved: ${observedMs.toFixed(2)} ms vs Baseline: ${baselineMs.toFixed(2)} ms`,
    observedMs,
    baselineMs,
    deviationPercent,
    sustainedMinutes,
    affectedComponents: Array.isArray(b.affectedComponents) ? b.affectedComponents.map(String) : ['torix-ca-01'],
    dispatchedAt,
    deliveryStatus: 'dispatched',
    canonicalDigestSha256,
    acknowledged: false,
  };
  alertHistory.unshift(record);
  if (alertHistory.length > 100) alertHistory.length = 100;
  writeJsonState('alerts.json', alertHistory);
  sendServiceJson(res, 201, t0, { alert: record });
});

app.post('/v1/telemetry/alerts/:id/acknowledge', (req: Request, res: Response) => {
  const t0 = process.hrtime.bigint();
  const found = alertHistory.find((a) => a.id === req.params.id);
  if (!found) {
    sendServiceJson(res, 404, t0, { error: 'Alert not found.' });
    return;
  }
  found.acknowledged = true;
  writeJsonState('alerts.json', alertHistory);
  sendServiceJson(res, 200, t0, { alert: found });
});

app.listen(PORT, '127.0.0.1', () => {
  console.log(`[skies-telemetry-collector] listening on http://127.0.0.1:${PORT}`);
});
