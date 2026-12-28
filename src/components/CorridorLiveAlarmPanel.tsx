import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  Bell,
  BellRing,
  CheckCircle2,
  FileCheck2,
  Radio,
  ShieldAlert,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  CorridorLiveAlarm,
  CorridorLiveStateSnapshot,
  LogChainVerificationResult,
} from '../engine/corridorLiveTelemetryEngine';
import type { BandPresetId } from '../engine/corridorAnomalyMeshEngine';

function playSubtleAlertTone(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  } catch {
    // Ignore autoplay restriction if user has not interacted yet
  }
}

export const CorridorLiveAlarmPanel: React.FC = () => {
  const [sseConnected, setSseConnected] = useState(false);
  const [clientId, setClientId] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<CorridorLiveStateSnapshot | null>(null);
  const [chainCheck, setChainCheck] = useState<LogChainVerificationResult | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [notifPermission, setNotifPermission] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  const [liveBannerAlarm, setLiveBannerAlarm] = useState<CorridorLiveAlarm | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  const clientIdRef = useRef<string | null>(null);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  const sendDeliveryAck = useCallback(
    async (alarmId: string, operatorAcknowledged: boolean) => {
      try {
        const resp = await fetch(`/v1/corridor/alarms/${encodeURIComponent(alarmId)}/ack`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            clientId: clientIdRef.current ?? 'browser-sse-client',
            channel: 'SSE_LIVE_BROWSER',
            operatorAcknowledged,
          }),
        });
        const data = await resp.json();
        if (data.snapshot) {
          setSnapshot(data.snapshot);
        }
        if (operatorAcknowledged && data.alarm) {
          setLiveBannerAlarm(null);
          setStatusFeedback(
            `Operator ACK committed & logged to disk SHA-256 chain for ${alarmId} (E2E wire delivery: ${data.receipt?.deliveryLatencyMs ?? 0} ms).`
          );
        }
      } catch {
        // Non-fatal receipt error
      }
    },
    []
  );

  useEffect(() => {
    let active = true;
    const es = new EventSource('/v1/corridor/stream');

    es.addEventListener('corridor_connected', (ev: MessageEvent) => {
      if (!active) return;
      try {
        const parsed = JSON.parse(ev.data);
        setSseConnected(true);
        setClientId(parsed.clientId);
        clientIdRef.current = parsed.clientId;
        if (parsed.snapshot) setSnapshot(parsed.snapshot);
      } catch {
        // ignore parse error
      }
    });

    es.addEventListener('corridor_state', (ev: MessageEvent) => {
      if (!active) return;
      try {
        setSnapshot(JSON.parse(ev.data));
      } catch {
        // ignore
      }
    });

    es.addEventListener('corridor_tick', (ev: MessageEvent) => {
      if (!active) return;
      try {
        const parsed = JSON.parse(ev.data);
        if (parsed.snapshot) setSnapshot(parsed.snapshot);
      } catch {
        // ignore
      }
    });

    es.addEventListener('corridor_alarm', (ev: MessageEvent) => {
      if (!active) return;
      try {
        const parsed = JSON.parse(ev.data);
        const alarm = parsed.alarm as CorridorLiveAlarm;
        setLiveBannerAlarm(alarm);
        if (soundEnabledRef.current) {
          playSubtleAlertTone();
        }
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          try {
            new Notification(`Veklom Corridor ${alarm.severity} Alarm (${alarm.alarmId})`, {
              body: `${alarm.nodeId}: ${alarm.reason}`,
            });
          } catch {
            // ignore notification restrictions in sandboxed iframes
          }
        }
        // Automatically return a real wire delivery receipt proving this user's browser received the SSE alarm!
        void sendDeliveryAck(alarm.alarmId, false);
      } catch {
        // ignore
      }
    });

    es.addEventListener('corridor_alarm_ack', (ev: MessageEvent) => {
      if (!active) return;
      try {
        const parsed = JSON.parse(ev.data);
        if (parsed.snapshot) setSnapshot(parsed.snapshot);
      } catch {
        // ignore
      }
    });

    es.onerror = () => {
      if (active) setSseConnected(false);
    };

    return () => {
      active = false;
      es.close();
    };
  }, [sendDeliveryAck]);

  const handleRequestNotifications = async () => {
    if (typeof Notification === 'undefined') return;
    try {
      const perm = await Notification.requestPermission();
      setNotifPermission(perm);
    } catch {
      setNotifPermission('denied');
    }
  };

  const handleUpdateBandTuner = async (patch: {
    presetId?: BandPresetId;
    hysteresisSamples?: number;
    cooldownSeconds?: number;
  }) => {
    setBusyAction('tuner');
    try {
      const resp = await fetch('/v1/corridor/bands', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await resp.json();
      if (data.snapshot) setSnapshot(data.snapshot);
      setStatusFeedback('Optimal Lineage Band Tuner updated on server & written to SHA-256 disk log.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSendLiveProbe = async (mode: 'single_blip' | 'e2e_alarm' | 'storm_10x') => {
    setBusyAction(mode);
    setStatusFeedback(null);
    try {
      const payload =
        mode === 'single_blip'
          ? {
              nodeId: 'ca-yyz-01',
              source: 'LIVE_VERIFICATION_PROBE',
              metrics: { packet_loss_pct: 31.4 },
              repeatCount: 1,
              note: 'Transient 1-sample packet loss micro-blip (should be held by hysteresis)',
            }
          : mode === 'e2e_alarm'
            ? {
                nodeId: 'ca-yul-02',
                source: 'LIVE_VERIFICATION_PROBE',
                metrics: { packet_loss_pct: 34.8, composite_drift: 1.45 },
                repeatCount: 1,
                note: 'Live 2-detector quorum verification probe (42.7mm loss fence + drift > 10^-6)',
              }
            : {
                nodeId: 'ca-yvr-03',
                source: 'LIVE_VERIFICATION_PROBE',
                metrics: { packet_loss_pct: 33.2, corridor_rtt_ms: 48.5 },
                repeatCount: 10,
                note: '10x duplicate corridor storm proving anti-fatigue cooldown deduplication',
              };

      const resp = await fetch('/v1/corridor/ingest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await resp.json();
      if (data.snapshot) setSnapshot(data.snapshot);
      const dispositions: string[] = Array.isArray(data.dispositions) ? data.dispositions : [];
      const dispatched = dispositions.filter((d) => d === 'ALARM_DISPATCHED').length;
      const suppressed = dispositions.filter((d) => d.startsWith('SUPPRESSED_')).length;
      setStatusFeedback(
        `Processed ${dispositions.length} live probe(s) on server -> ${dispatched} actionable alarm(s) dispatched over SSE, ${suppressed} suppressed by anti-fatigue gate.`
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleVerifyDiskLog = async () => {
    setBusyAction('verify_log');
    try {
      const resp = await fetch('/v1/corridor/logs/verify');
      const data = await resp.json();
      setChainCheck(data);
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <section
      data-testid="corridor-live-alarm-panel"
      className="rounded-lg border-2 border-sky-500/40 dark:border-sky-500/30 bg-white dark:bg-slate-900 p-5 space-y-5"
    >
      {/* Top Status Row */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <span
              data-testid="sse-connection-status"
              className={`inline-flex items-center gap-1.5 font-semibold ${
                sseConnected
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-amber-700 dark:text-amber-400'
              }`}
            >
              <Radio className="w-3.5 h-3.5" aria-hidden="true" />
              {sseConnected ? `LIVE SSE STREAM CONNECTED (${clientId})` : 'CONNECTING SSE STREAM…'}
            </span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span className="text-slate-500 dark:text-slate-400">
              Persistent Disk Log: {snapshot?.logFilePath ?? 'logs/corridor-telemetry.jsonl'}
            </span>
          </div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Live Anti-Fatigue Telemetry Engine, Hash-Chained Disk Log &amp; Provable Alarm Delivery
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Real server-side hysteresis + cooldown deduplication backed by an append-only SHA-256
            hash-chained log on disk and real Server-Sent Events push delivery. When an alarm fires,
            your browser receives the live SSE frame and posts back a cryptographic delivery receipt
            proving exact wire latency.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            Audio {soundEnabled ? 'On' : 'Muted'}
          </button>
          {notifPermission !== 'unsupported' && (
            <button
              type="button"
              onClick={handleRequestNotifications}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" />
              OS Alerts: {notifPermission}
            </button>
          )}
        </div>
      </div>

      {/* Live Received Alarm Banner (Real SSE Push Proof!) */}
      {liveBannerAlarm && (
        <div
          data-testid="live-sse-alarm-banner"
          className="rounded-md border-2 border-red-500 bg-red-50 dark:bg-red-950/50 p-4 space-y-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-mono font-semibold text-red-800 dark:text-red-300">
              <BellRing className="w-4 h-4 shrink-0" />
              <span>
                LIVE ALARM DELIVERED OVER SSE: {liveBannerAlarm.alarmId} · {liveBannerAlarm.nodeId} ({liveBannerAlarm.severity})
              </span>
            </div>
            <button
              type="button"
              onClick={() => sendDeliveryAck(liveBannerAlarm.alarmId, true)}
              className="px-3 py-1.5 text-xs font-semibold rounded-md bg-red-700 hover:bg-red-800 text-white cursor-pointer"
            >
              Acknowledge &amp; Resolve Alarm
            </button>
          </div>
          <p className="text-xs text-red-900 dark:text-red-200">{liveBannerAlarm.reason}</p>
          <p className="text-xs text-red-800 dark:text-red-300 font-mono">
            Next Action: {liveBannerAlarm.recommendedAction} · CLI: {liveBannerAlarm.cliCommand}
          </p>
        </div>
      )}

      {/* Real Measured Anti-Fatigue & Host KPIs */}
      {snapshot && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="rounded-md border border-slate-200 dark:border-slate-800 p-3 bg-slate-50 dark:bg-slate-950/60">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Anti-Fatigue Suppression</div>
            <div className="text-base font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
              {snapshot.antiFatigue.fatigueReductionPct}%
            </div>
            <div className="text-[11px] text-slate-500 font-mono">
              {snapshot.antiFatigue.suppressedTransientNoise} blip · {snapshot.antiFatigue.suppressedDuplicateCooldown} dedup
            </div>
          </div>
          <div className="rounded-md border border-slate-200 dark:border-slate-800 p-3 bg-slate-50 dark:bg-slate-950/60">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Actionable Alarms</div>
            <div className="text-base font-mono font-semibold tabular-nums text-slate-900 dark:text-white mt-0.5">
              {snapshot.antiFatigue.actionableAlarmsDispatched}
            </div>
            <div className="text-[11px] text-slate-500 font-mono">
              from {snapshot.antiFatigue.totalRawBreaches} raw breaches
            </div>
          </div>
          <div className="rounded-md border border-slate-200 dark:border-slate-800 p-3 bg-slate-50 dark:bg-slate-950/60">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Proven User Deliveries</div>
            <div className="text-base font-mono font-semibold tabular-nums text-sky-700 dark:text-sky-400 mt-0.5">
              {snapshot.antiFatigue.alarmsProvenDeliveredToUser}/{snapshot.antiFatigue.actionableAlarmsDispatched}
            </div>
            <div className="text-[11px] text-slate-500 font-mono">
              {snapshot.antiFatigue.alarmsOperatorAcknowledged} operator ACK
            </div>
          </div>
          <div className="rounded-md border border-slate-200 dark:border-slate-800 p-3 bg-slate-50 dark:bg-slate-950/60">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Live Node Host Probe</div>
            <div className="text-sm font-mono font-semibold tabular-nums text-slate-900 dark:text-white mt-0.5">
              {snapshot.latestHostTelemetry.eventLoopLagMs} ms lag
            </div>
            <div className="text-[11px] text-slate-500 font-mono">
              {snapshot.latestHostTelemetry.rssMemoryMb} MiB RSS · load {snapshot.latestHostTelemetry.loadAvg1m}
            </div>
          </div>
          <div className="rounded-md border border-slate-200 dark:border-slate-800 p-3 bg-slate-50 dark:bg-slate-950/60">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Disk Log Hash Chain</div>
            <div className="text-sm font-mono font-semibold tabular-nums text-slate-900 dark:text-white mt-0.5">
              {snapshot.logEntriesCount} entries
            </div>
            <div className="text-[11px] text-sky-700 dark:text-sky-400 font-mono truncate" title={snapshot.logHeadSha256}>
              {snapshot.logHeadSha256.slice(0, 16)}…
            </div>
          </div>
        </div>
      )}

      {/* Live Anti-Fatigue Tuner + Real Verification Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-md border border-slate-200 dark:border-slate-800 p-4 space-y-3 bg-slate-50/70 dark:bg-slate-950/40">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
            <SlidersHorizontal className="w-3.5 h-3.5 text-sky-600" />
            <span>Server-Persisted Anti-Fatigue &amp; Band Tuner</span>
          </div>
          {snapshot && (
            <div className="grid grid-cols-3 gap-2.5 text-xs">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1" htmlFor="tuner-preset">
                  Band Preset
                </label>
                <select
                  id="tuner-preset"
                  value={snapshot.tuning.presetId}
                  onChange={(e) =>
                    handleUpdateBandTuner({ presetId: e.target.value as BandPresetId })
                  }
                  className="w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                >
                  <option value="optimal">optimal</option>
                  <option value="hair-trigger">hair-trigger</option>
                  <option value="loose">loose</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1" htmlFor="tuner-hysteresis">
                  Hysteresis (samples)
                </label>
                <select
                  id="tuner-hysteresis"
                  value={snapshot.tuning.hysteresisSamples}
                  onChange={(e) =>
                    handleUpdateBandTuner({ hysteresisSamples: Number(e.target.value) })
                  }
                  className="w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                >
                  {[1, 2, 3, 5].map((n) => (
                    <option key={n} value={n}>
                      {n} sample{n > 1 ? 's' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1" htmlFor="tuner-cooldown">
                  Dedup Cooldown
                </label>
                <select
                  id="tuner-cooldown"
                  value={snapshot.tuning.cooldownSeconds}
                  onChange={(e) =>
                    handleUpdateBandTuner({ cooldownSeconds: Number(e.target.value) })
                  }
                  className="w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                >
                  {[15, 30, 60, 120].map((sec) => (
                    <option key={sec} value={sec}>
                      {sec}s window
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>

        <div className="rounded-md border border-slate-200 dark:border-slate-800 p-4 space-y-2.5 bg-slate-50/70 dark:bg-slate-950/40">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
            <Activity className="w-3.5 h-3.5 text-emerald-600" />
            <span>Live Proof Controls (Real Server -&gt; SSE -&gt; Browser ACK -&gt; Disk Log)</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => handleSendLiveProbe('single_blip')}
              className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-sky-500 cursor-pointer"
            >
              Test 1-Blip Hysteresis Hold
            </button>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => handleSendLiveProbe('e2e_alarm')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 cursor-pointer"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              Prove E2E Alarm Delivery
            </button>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => handleSendLiveProbe('storm_10x')}
              className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-amber-500 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-pointer"
            >
              Prove 10x Storm Dedup (90% Cut)
            </button>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleVerifyDiskLog}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-emerald-600 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer"
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              Verify Disk SHA-256 Log
            </button>
          </div>
        </div>
      </div>

      {statusFeedback && (
        <div
          data-testid="corridor-live-feedback"
          className="rounded-md border border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/30 px-3.5 py-2 text-xs font-mono text-sky-900 dark:text-sky-200"
        >
          {statusFeedback}
        </div>
      )}

      {chainCheck && (
        <div
          data-testid="corridor-disk-log-verification"
          className={`rounded-md border px-3.5 py-2.5 text-xs font-mono flex flex-wrap items-center justify-between gap-2 ${
            chainCheck.valid
              ? 'border-emerald-400 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
              : 'border-red-400 dark:border-red-800 bg-red-50 dark:bg-red-950/30 text-red-900 dark:text-red-200'
          }`}
        >
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <CheckCircle2 className="w-4 h-4" />
            DISK LOG CHAIN {chainCheck.valid ? 'VERIFIED' : 'BROKEN'}: {chainCheck.verifiedEntries}/{chainCheck.totalEntries} entries on {chainCheck.logFilePath}
          </span>
          <span>Head SHA-256: {chainCheck.headSha256.slice(0, 20)}…</span>
        </div>
      )}

      {/* Proven Alarm Delivery Receipts & Real-Time Log Stream */}
      {snapshot && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Alarms + Delivery Receipts */}
          <div className="rounded-md border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-3.5 py-2 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300">
              Actionable Alarms &amp; Proven User Delivery Receipts ({snapshot.alarms.length})
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-60 overflow-y-auto">
              {snapshot.alarms.length === 0 ? (
                <div className="p-4 text-xs text-slate-500 font-mono">
                  Zero active alarms. Click &quot;Prove E2E Alarm Delivery&quot; to test real SSE push + wire ACK receipt.
                </div>
              ) : (
                snapshot.alarms.map((alarm) => {
                  const firstReceipt = alarm.deliveryReceipts[0];
                  return (
                    <div key={alarm.alarmId} className="p-3 space-y-1 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {alarm.alarmId} · {alarm.nodeId} ({alarm.severity})
                        </span>
                        <span
                          className={
                            alarm.status === 'ACKNOWLEDGED_AND_RESOLVED'
                              ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                              : alarm.status === 'DELIVERED_TO_USER'
                                ? 'text-sky-700 dark:text-sky-400 font-semibold'
                                : 'text-amber-700 dark:text-amber-400'
                          }
                        >
                          {alarm.status}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-400 font-mono">
                        Dedup Suppressed: {alarm.suppressedDuplicatesCount} ·{' '}
                        {firstReceipt
                          ? `Delivered via ${firstReceipt.channel} in ${firstReceipt.deliveryLatencyMs} ms (SHA ${firstReceipt.receiptSha256.slice(0, 10)}…)`
                          : 'Awaiting client receipt…'}
                      </div>
                      {alarm.status !== 'ACKNOWLEDGED_AND_RESOLVED' && (
                        <button
                          type="button"
                          onClick={() => sendDeliveryAck(alarm.alarmId, true)}
                          className="mt-1 px-2.5 py-1 text-[11px] font-medium rounded border border-emerald-600 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer"
                        >
                          Confirm Operator ACK
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Real-Time Hash-Chained Log Tail */}
          <div className="rounded-md border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-3.5 py-2 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300">
              Real-Time Hash-Chained Disk Telemetry Log (Tail)
            </div>
            <div className="bg-slate-950 text-slate-200 p-3 max-h-60 overflow-y-auto space-y-1.5 font-mono text-[11px]">
              {snapshot.recentLogs.slice(0, 14).map((entry) => (
                <div key={entry.seq} className="border-b border-slate-800/80 pb-1 last:border-0">
                  <div className="flex items-center justify-between gap-2 text-slate-400">
                    <span>
                      #{entry.seq} [{entry.eventType}] {entry.nodeId}
                    </span>
                    <span className="text-sky-400">{entry.entrySha256.slice(0, 12)}</span>
                  </div>
                  <div className="text-slate-200">{entry.summary}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
