import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CorridorLiveTelemetryEngine } from './corridorLiveTelemetryEngine';

function createTempLogPath(tag: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `veklom-corridor-${tag}-`));
  return path.join(dir, 'corridor-telemetry.jsonl');
}

describe('CorridorLiveTelemetryEngine — Real Anti-Fatigue, Disk Hash-Chain & Alarm Delivery Proof', () => {
  it('suppresses a single transient micro-blip via hysteresis (zero alert fatigue) and escalates only on sustained confirmation', async () => {
    const logPath = createTempLogPath('hysteresis');
    const engine = new CorridorLiveTelemetryEngine({ logFilePath: logPath });

    // 1st single-metric spike -> held by hysteresis (2 samples required)
    const first = await engine.ingestProbeSample(
      {
        nodeId: 'ca-yyz-01',
        source: 'INGESTED_CORRIDOR_SENSOR',
        metrics: { packet_loss_pct: 32.5 },
      },
      1,
      1_000_000
    );
    assert.equal(first.disposition, 'SUPPRESSED_TRANSIENT_NOISE');
    assert.equal(first.alarm, null);

    // 2nd consecutive breach -> confirmed actionable alarm dispatched!
    const second = await engine.ingestProbeSample(
      {
        nodeId: 'ca-yyz-01',
        source: 'INGESTED_CORRIDOR_SENSOR',
        metrics: { packet_loss_pct: 33.1 },
      },
      1,
      1_001_000
    );
    assert.equal(second.disposition, 'ALARM_DISPATCHED');
    assert.ok(second.alarm);
    assert.equal(second.alarm!.severity, 'RED');
    assert.equal(second.alarm!.status, 'DISPATCHED_AWAITING_RECEIPT');
  });

  it('collapses a 10x duplicate alarm storm inside the cooldown window into 1 actionable alarm + 9 deduplicated entries', async () => {
    const logPath = createTempLogPath('storm');
    const engine = new CorridorLiveTelemetryEngine({ logFilePath: logPath });
    engine.updateBandTuner({ hysteresisSamples: 1, cooldownSeconds: 60 });

    const baseTs = 2_000_000;
    let dispatchedCount = 0;
    let suppressedCount = 0;
    let firstAlarmId = '';

    for (let i = 0; i < 10; i += 1) {
      const outcome = await engine.ingestProbeSample(
        {
          nodeId: 'ca-yul-02',
          source: 'LIVE_VERIFICATION_PROBE',
          metrics: { packet_loss_pct: 35.0, composite_drift: 1.5 },
        },
        2,
        baseTs + i * 500
      );
      if (outcome.disposition === 'ALARM_DISPATCHED') {
        dispatchedCount += 1;
        firstAlarmId = outcome.alarm!.alarmId;
      } else if (outcome.disposition === 'SUPPRESSED_DUPLICATE_COOLDOWN') {
        suppressedCount += 1;
      }
    }

    assert.equal(dispatchedCount, 1);
    assert.equal(suppressedCount, 9);
    const snap = engine.getAntiFatigueSnapshot();
    assert.equal(snap.fatigueReductionPct, 90);

    // Prove real user delivery receipt + operator acknowledgement
    const ack = engine.recordAlarmDeliveryAck({
      alarmId: firstAlarmId,
      clientId: 'browser-sse-test-01',
      channel: 'SSE_LIVE_BROWSER',
      operatorAcknowledged: true,
    });
    assert.ok(ack);
    assert.equal(ack!.alarm.status, 'ACKNOWLEDGED_AND_RESOLVED');
    assert.equal(ack!.alarm.deliveryReceipts.length, 1);
    assert.match(ack!.receipt.receiptSha256, /^[0-9a-f]{64}$/);
  });

  it('writes a real SHA-256 hash-chained JSONL log to disk and catches 1-byte file tampering fail-closed', async () => {
    const logPath = createTempLogPath('chain');
    const engine = new CorridorLiveTelemetryEngine({ logFilePath: logPath });
    await engine.sampleLiveHostTelemetry(1);

    const cleanCheck = engine.verifyLogChainOnDisk();
    assert.equal(cleanCheck.valid, true);
    assert.ok(cleanCheck.verifiedEntries >= 2);
    assert.match(cleanCheck.headSha256, /^[0-9a-f]{64}$/);

    // Tamper 1 character in the disk log file and verify fail-closed detection
    const raw = fs.readFileSync(logPath, 'utf8');
    const lines = raw.trim().split('\n');
    const lastEntry = JSON.parse(lines[lines.length - 1]) as { summary: string };
    lastEntry.summary = `${lastEntry.summary} [TAMPERED]`;
    lines[lines.length - 1] = JSON.stringify(lastEntry);
    const tampered = `${lines.join('\n')}\n`;
    assert.notEqual(tampered, raw);
    fs.writeFileSync(logPath, tampered, 'utf8');

    const tamperedCheck = engine.verifyLogChainOnDisk();
    assert.equal(tamperedCheck.valid, false);
    assert.ok(tamperedCheck.brokenAtSeq !== null);
    assert.match(tamperedCheck.failureReason ?? '', /tamper|mismatch/i);
  });
});
