import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_ALERT_RULES,
  DEFAULT_DROPPER_CONFIG,
  INFRASTRUCTURE_NODES,
  aggregateDroppedPackets,
  createSeededRng,
  evaluateLatencyAlertRule,
  evaluatePacketWithDropper,
  filterDroppedPackets,
  generateSeedDroppedPackets,
  generateSeedLatencySeries,
  type DropperConfig,
  type DroppedPacketEvent,
  type LatencyAlertRule,
  type LatencyMetricSample,
  type RedisLockStrategyId,
  type RingBufferSlot,
  type SovereignSwitchboardState,
  type TimeRangeKey,
} from '../engine/telemetryLogic';
import {
  exportAuditReportPdf,
  exportDroppedPacketsCsv,
  type DispatchedAlertItem,
} from '../utils/pdfExporter';
import { DroppedPacketsDashboard } from './DroppedPacketsDashboard';
import { LatencyAlertsPanel } from './LatencyAlertsPanel';

const INITIAL_SWITCHBOARD: SovereignSwitchboardState = {
  cr0Mode: '0x03',
  cr1FenceLocked: true,
  cr4Epoch: 142,
  cloudOffloadCeilingPct: 45,
  gpuAllocationVgpu: 8,
  privateCpuCores: 64,
  dailyBudgetUsd: 500,
  spend24hUsd: 142.1,
  bucketBStagedKb: 0,
  isolationCellsActive: 4,
  isolationCellsMax: 12,
  unauthorizedDeltaC: 0,
  lastKeyShredCount: 0,
};

function createInitialBuffer(): RingBufferSlot[] {
  return Array.from({ length: 10 }, (_, idx) => ({
    packetId: `SEED-${100 + idx}`,
    energyMm: Number((1.2 + idx * 0.45).toFixed(2)),
    isImpulse: idx === 2 || idx === 7,
    nodeId: INFRASTRUCTURE_NODES[idx % INFRASTRUCTURE_NODES.length].id,
  }));
}

export const TelemetryDropperView: React.FC = () => {
  const [subView, setSubView] = useState<'packets' | 'alerts'>('packets');
  const [dropperConfig, setDropperConfig] = useState<DropperConfig>(DEFAULT_DROPPER_CONFIG);
  const [ringBuffer, setRingBuffer] = useState<RingBufferSlot[]>(() => createInitialBuffer());
  const [packets, setPackets] = useState<DroppedPacketEvent[]>(() =>
    generateSeedDroppedPackets(Date.now(), 160)
  );
  const [totalEvaluatedPackets, setTotalEvaluatedPackets] = useState(1420);
  const [driftResetCount, setDriftResetCount] = useState(4);
  const [isStreaming, setIsStreaming] = useState(true);
  const [timeRange, setTimeRange] = useState<TimeRangeKey>('1h');
  const [selectedNodeId, setSelectedNodeId] = useState<string>('all');

  const [activeLockStrategy, setActiveLockStrategy] =
    useState<RedisLockStrategyId>('evalsha_legacy');
  const [latencySeries, setLatencySeries] = useState<LatencyMetricSample[]>(() =>
    generateSeedLatencySeries(Date.now(), 'evalsha_legacy', false)
  );
  const [alertRules, setAlertRules] = useState<LatencyAlertRule[]>(DEFAULT_ALERT_RULES);
  const [dispatchedAlerts, setDispatchedAlerts] = useState<DispatchedAlertItem[]>([]);
  const [isDispatchingAlert, setIsDispatchingAlert] = useState(false);
  const [dispatchError, setDispatchError] = useState<string | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [lastExportMessage, setLastExportMessage] = useState<string | null>(null);

  const streamSeqRef = useRef(0);
  const streamRngRef = useRef(createSeededRng(7741));
  const ringBufferRef = useRef(ringBuffer);
  ringBufferRef.current = ringBuffer;

  useEffect(() => {
    fetch('/v1/telemetry/alerts/history')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.alerts) setDispatchedAlerts(data.alerts);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!isStreaming) return;
    const timer = setInterval(() => {
      const rng = streamRngRef.current;
      streamSeqRef.current += 1;
      const now = Date.now();
      const node = INFRASTRUCTURE_NODES[streamSeqRef.current % INFRASTRUCTURE_NODES.length];
      const isImpulse = rng() > 0.85;
      const deviation = isImpulse ? 2.4 + rng() * 6 : rng() * 1.4;
      const outcome = evaluatePacketWithDropper(
        {
          id: `PKT-${5000 + streamSeqRef.current}`,
          nodeId: node.id,
          timestampMs: now,
          lastPosMm: 100,
          currentPosMm: 100 + deviation,
          predictedPosMm: rng() > 0.96 ? 82 : 100 + deviation * 0.4,
          timeSinceLastSyncMs: rng() > 0.9 ? 540 : 40,
          isImpulse,
          lossRoll: rng() * 100,
        },
        ringBufferRef.current,
        dropperConfig
      );
      setRingBuffer(outcome.nextBuffer);
      setTotalEvaluatedPackets((c) => c + 1);
      if (outcome.driftResetTriggered) setDriftResetCount((c) => c + 1);
      const added: DroppedPacketEvent[] = [];
      if (outcome.droppedEvent) added.push(outcome.droppedEvent);
      if (outcome.evictedEvent) added.push(outcome.evictedEvent);
      if (added.length > 0) {
        setPackets((prev) => [...added, ...prev].slice(0, 500));
      }
    }, 1200);
    return () => clearInterval(timer);
  }, [isStreaming, dropperConfig]);

  const nowMs = useMemo(() => Math.max(Date.now(), packets[0]?.timestampMs ?? Date.now()), [packets]);
  const filteredPackets = useMemo(
    () => filterDroppedPackets(packets, { timeRange, nodeId: selectedNodeId, reason: 'all' }, nowMs),
    [packets, timeRange, selectedNodeId, nowMs]
  );
  const stats = useMemo(
    () => aggregateDroppedPackets(filteredPackets, timeRange, nowMs, 12),
    [filteredPackets, timeRange, nowMs]
  );

  const handleInjectBurstStorm = () => {
    const rng = streamRngRef.current;
    let buf = [...ringBufferRef.current];
    const extra: DroppedPacketEvent[] = [];
    for (let i = 0; i < 30; i++) {
      streamSeqRef.current += 1;
      const node = INFRASTRUCTURE_NODES[i % INFRASTRUCTURE_NODES.length];
      const out = evaluatePacketWithDropper(
        {
          id: `BURST-${streamSeqRef.current}`,
          nodeId: node.id,
          timestampMs: Date.now(),
          lastPosMm: 100,
          currentPosMm: 100 + rng() * 4,
          predictedPosMm: 100,
          timeSinceLastSyncMs: 600,
          isImpulse: i % 5 === 0,
          lossRoll: rng() * 100,
        },
        buf,
        dropperConfig
      );
      buf = out.nextBuffer;
      if (out.droppedEvent) extra.push(out.droppedEvent);
      if (out.evictedEvent) extra.push(out.evictedEvent);
    }
    setRingBuffer(buf);
    setTotalEvaluatedPackets((c) => c + 30);
    setPackets((prev) => [...extra, ...prev].slice(0, 500));
  };

  const handleExportPdf = async () => {
    setIsExportingPdf(true);
    try {
      const res = await exportAuditReportPdf({
        generatedAtIso: new Date().toISOString(),
        timeRange,
        selectedNodeId,
        totalEvaluatedPackets,
        droppedPackets: filteredPackets,
        byReason: stats.byReason,
        activeLockStrategy,
        alertRules,
        dispatchedAlerts,
        switchboard: INITIAL_SWITCHBOARD,
      });
      setLastExportMessage(`Exported ${res.filename} (${res.digestSha256.slice(0, 18)}…)`);
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleSimulateBreachAndDispatch = async (ruleId: string) => {
    const rule = alertRules.find((r) => r.id === ruleId);
    if (!rule) return;
    setIsDispatchingAlert(true);
    setDispatchError(null);
    try {
      const breachedSeries = generateSeedLatencySeries(Date.now(), activeLockStrategy, true);
      setLatencySeries(breachedSeries);
      const evalRes = evaluateLatencyAlertRule(rule, breachedSeries);
      const res = await fetch('/v1/telemetry/alerts/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ruleId: rule.id,
          metricName: rule.metricLabel,
          recipients: rule.recipients,
          observedMs: evalRes.observedMs || rule.baselineMs * 1.35,
          baselineMs: rule.baselineMs,
          deviationPercent: evalRes.deviationPercent || 35,
          sustainedMinutes: evalRes.sustainedMinutes || rule.sustainedDurationMinutes + 1,
          affectedComponents: ['torix-ca-01', 'qix-ca-02'],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Dispatch failed');
      setDispatchedAlerts((prev) => [data.alert, ...prev]);
    } catch (err) {
      setDispatchError(err instanceof Error ? err.message : 'Alert dispatch failed');
    } finally {
      setIsDispatchingAlert(false);
    }
  };

  const handleAcknowledgeAlert = async (alertId: string) => {
    const res = await fetch(`/v1/telemetry/alerts/${encodeURIComponent(alertId)}/acknowledge`, {
      method: 'POST',
    });
    if (res.ok) {
      setDispatchedAlerts((prev) =>
        prev.map((a) => (a.id === alertId ? { ...a, acknowledged: true } : a))
      );
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Priority-Weighted Dropper Telemetry, Redis Lock Contention & Audit PDF Export
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Blended from Skies Telemetry & 3D Workspace — live 24-slot ring dropper, Redis lock alerting, and RFC 8785 PDF audit reports.
          </p>
        </div>
        <div className="flex gap-2 text-xs">
          <button
            type="button"
            onClick={() => setSubView('packets')}
            className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
              subView === 'packets'
                ? 'bg-slate-900 dark:bg-sky-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            Dropped Packets & PDF Export
          </button>
          <button
            type="button"
            onClick={() => setSubView('alerts')}
            className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
              subView === 'alerts'
                ? 'bg-slate-900 dark:bg-sky-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            Redis Lock & Latency Alerts
          </button>
        </div>
      </div>

      {subView === 'packets' ? (
        <DroppedPacketsDashboard
          packets={packets}
          totalEvaluatedPackets={totalEvaluatedPackets}
          driftResetCount={driftResetCount}
          ringBufferOccupancy={ringBuffer.length}
          config={dropperConfig}
          isStreaming={isStreaming}
          timeRange={timeRange}
          selectedNodeId={selectedNodeId}
          onChangeTimeRange={setTimeRange}
          onChangeNodeId={setSelectedNodeId}
          onUpdateConfig={(patch) => setDropperConfig((prev) => ({ ...prev, ...patch }))}
          onToggleStreaming={() => setIsStreaming((s) => !s)}
          onInjectBurstStorm={handleInjectBurstStorm}
          onExportPdf={() => void handleExportPdf()}
          onExportCsv={() => exportDroppedPacketsCsv(filteredPackets, timeRange)}
          isExportingPdf={isExportingPdf}
          lastExportMessage={lastExportMessage}
        />
      ) : (
        <LatencyAlertsPanel
          activeStrategy={activeLockStrategy}
          latencySeries={latencySeries}
          rules={alertRules}
          dispatchedAlerts={dispatchedAlerts}
          isDispatching={isDispatchingAlert}
          dispatchError={dispatchError}
          onSelectStrategy={(strategy) => {
            setActiveLockStrategy(strategy);
            setLatencySeries(generateSeedLatencySeries(Date.now(), strategy, false));
          }}
          onSaveRule={(rule) =>
            setAlertRules((prev) => prev.map((r) => (r.id === rule.id ? rule : r)))
          }
          onSimulateBreachAndDispatch={(ruleId) => void handleSimulateBreachAndDispatch(ruleId)}
          onAcknowledgeAlert={(id) => void handleAcknowledgeAlert(id)}
        />
      )}
    </div>
  );
};
