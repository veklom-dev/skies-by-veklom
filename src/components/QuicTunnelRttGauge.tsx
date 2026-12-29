import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Activity, Pause, Play, RefreshCw, RotateCcw, ShieldCheck, ShieldAlert } from 'lucide-react';
import { VeklomActivityCue } from './VeklomActivityCue';
import type { LiveServerHealthSnapshot } from '../engine/operatorGuidanceEngine';
import {
  appendQuicRttSample,
  buildJitterSparklineGeometry,
  deriveTunnelRttFromHealth,
  describeGaugeArc,
  QUIC_RTT_AMBER_MAX_MS,
  QUIC_RTT_GAUGE_MAX_MS,
  QUIC_RTT_GREEN_MAX_MS,
  summarizeQuicRttWindow,
  type QuicRttSample,
  type RttHealthBand,
} from '../engine/quicRttGaugeEngine';

export interface ServerHealthProbeOutcome {
  snapshot: LiveServerHealthSnapshot;
  clientRttMs: number;
}

export interface QuicTunnelRttGaugeProps {
  serverHealth?: LiveServerHealthSnapshot;
  onProbeServerHealth?: () => Promise<ServerHealthProbeOutcome | void>;
}

const DEFAULT_SERVER_HEALTH: LiveServerHealthSnapshot = {
  status: 'checking',
  measuredServerMs: null,
  rateLimitRemaining: null,
  rateLimitLimit: null,
  devKvmAvailable: false,
  checkedAtIso: null,
};

const BAND_TEXT_CLASS: Record<RttHealthBand, string> = {
  GREEN: 'text-emerald-700 dark:text-emerald-400',
  AMBER: 'text-amber-700 dark:text-amber-400',
  RED: 'text-red-700 dark:text-red-400',
  OFFLINE: 'text-slate-500 dark:text-slate-400',
};

const BAND_NEEDLE_STROKE: Record<RttHealthBand, string> = {
  GREEN: '#10b981',
  AMBER: '#f59e0b',
  RED: '#ef4444',
  OFFLINE: '#64748b',
};

export const QuicTunnelRttGauge: React.FC<QuicTunnelRttGaugeProps> = ({
  serverHealth: serverHealthProp,
  onProbeServerHealth,
}) => {
  const serverHealth = serverHealthProp ?? DEFAULT_SERVER_HEALTH;

  const [samples, setSamples] = useState<QuicRttSample[]>(() => {
    const now = Date.now();
    const initial = deriveTunnelRttFromHealth(serverHealth);
    if (serverHealth.status === 'checking' && initial.tunnelRttMs === 0) {
      return [];
    }
    return appendQuicRttSample([], {
      timestampMs: now,
      tunnelRttMs: initial.tunnelRttMs,
      serverComputeMs: initial.serverComputeMs,
      serverStatus: serverHealth.status,
    });
  });

  const [isPolling, setIsPolling] = useState<boolean>(true);
  const [manualProbing, setManualProbing] = useState<boolean>(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [hoveredSampleId, setHoveredSampleId] = useState<string | null>(null);
  const lastHealthCheckedRef = useRef<string | null>(serverHealth.checkedAtIso);
  const inFlightRef = useRef<boolean>(false);
  const serverHealthRef = useRef<LiveServerHealthSnapshot>(serverHealth);
  const onProbeRef = useRef<(() => Promise<ServerHealthProbeOutcome | void>) | undefined>(onProbeServerHealth);

  serverHealthRef.current = serverHealth;
  onProbeRef.current = onProbeServerHealth;

  // Sync whenever parent serverHealth snapshot updates externally
  useEffect(() => {
    if (!serverHealth.checkedAtIso || serverHealth.checkedAtIso === lastHealthCheckedRef.current) {
      return;
    }
    lastHealthCheckedRef.current = serverHealth.checkedAtIso;
    const derived = deriveTunnelRttFromHealth(serverHealth);
    const ts = Date.now();
    setNowMs(ts);
    setSamples((prev) =>
      appendQuicRttSample(prev, {
        timestampMs: ts,
        tunnelRttMs: derived.tunnelRttMs,
        serverComputeMs: derived.serverComputeMs,
        serverStatus: serverHealth.status,
      })
    );
  }, [serverHealth]);

  // Execute a real live health snapshot probe and measure true client-to-server wire RTT
  const executeLiveHealthProbe = useCallback(async (options?: { manual?: boolean }) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    const isManual = options?.manual === true;
    if (isManual) {
      setManualProbing(true);
    }
    const t0 = performance.now();
    try {
      const probeFn = onProbeRef.current;
      const outcome = probeFn ? await probeFn() : undefined;
      const measuredWireRttMs =
        outcome && typeof outcome.clientRttMs === 'number'
          ? outcome.clientRttMs
          : Number((performance.now() - t0).toFixed(2));
      const snap = outcome?.snapshot ?? serverHealthRef.current;
      const ts = Date.now();
      const derived = deriveTunnelRttFromHealth(snap, measuredWireRttMs);
      if (snap.checkedAtIso) {
        lastHealthCheckedRef.current = snap.checkedAtIso;
      }
      setNowMs(ts);
      setSamples((prev) =>
        appendQuicRttSample(prev, {
          timestampMs: ts,
          tunnelRttMs: derived.tunnelRttMs,
          serverComputeMs: derived.serverComputeMs,
          serverStatus: snap.status,
        })
      );
    } finally {
      inFlightRef.current = false;
      if (isManual) {
        setManualProbing(false);
      }
    }
  }, []);

  // Kick off an immediate real probe on mount, then poll strictly every 2 seconds (30 RPM << 120 RPM limit)
  useEffect(() => {
    if (!isPolling) return;
    void executeLiveHealthProbe();
    const interval = window.setInterval(() => {
      void executeLiveHealthProbe();
    }, 2000);
    return () => window.clearInterval(interval);
  }, [isPolling, executeLiveHealthProbe]);

  const handleResetWindow = () => {
    setSamples([]);
    setHoveredSampleId(null);
    void executeLiveHealthProbe({ manual: true });
  };

  const summary = useMemo(
    () => summarizeQuicRttWindow(samples, serverHealth),
    [samples, serverHealth]
  );

  const sparkline = useMemo(
    () => buildJitterSparklineGeometry(samples, nowMs, 480, 128),
    [samples, nowMs]
  );

  const hoveredPoint =
    sparkline.points.find((p) => p.sample.id === hoveredSampleId) ??
    (sparkline.points.length > 0 ? sparkline.points[sparkline.points.length - 1] : null);

  // Radial gauge geometry (180-degree semicircle)
  const cx = 140;
  const cy = 128;
  const radius = 98;
  const greenFrac = QUIC_RTT_GREEN_MAX_MS / QUIC_RTT_GAUGE_MAX_MS; // 0.375
  const amberFrac = QUIC_RTT_AMBER_MAX_MS / QUIC_RTT_GAUGE_MAX_MS; // 0.625

  const greenArc = describeGaugeArc(cx, cy, radius, 0, greenFrac);
  const amberArc = describeGaugeArc(cx, cy, radius, greenFrac, amberFrac);
  const redArc = describeGaugeArc(cx, cy, radius, amberFrac, 1);
  const activeArc = describeGaugeArc(cx, cy, radius, 0, summary.gaugeNormalized);

  const gaugeTicks = [0, 15, 25, 40].map((ms) => {
    const frac = ms / QUIC_RTT_GAUGE_MAX_MS;
    const rad = Math.PI * (1 - frac);
    const xInner = cx + (radius - 13) * Math.cos(rad);
    const yInner = cy - (radius - 13) * Math.sin(rad);
    const xOuter = cx + (radius + 6) * Math.cos(rad);
    const yOuter = cy - (radius + 6) * Math.sin(rad);
    const xLabel = cx + (radius + 20) * Math.cos(rad);
    const yLabel = cy - (radius + 17) * Math.sin(rad);
    return { ms, xInner, yInner, xOuter, yOuter, xLabel, yLabel };
  });

  return (
    <section
      aria-label="QUIC UDP/443 Tunnel RTT Gauge and 60-Second Jitter Sparkline"
      data-testid="quic-tunnel-rtt-gauge"
      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-500 dark:text-slate-400">
            <span>QUIC UDP/443 Sovereign Tunnel</span>
            <span aria-hidden="true">·</span>
            <span>Source: Live Server Health Snapshot</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {isPolling ? 'Live 2s Poll (60s Rolling)' : 'Polling Paused'}
            </span>
          </div>
          <h3 className="text-base font-semibold tracking-tight text-slate-900 dark:text-white">
            QUIC UDP/443 Tunnel RTT Gauge &amp; 60-Second Latency Jitter Sparkline
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Visualizes real-time round-trip latency against Canadian IXP corridor bands (&lt;15 ms GREEN, 15–25 ms AMBER, &ge;25 ms RED) and tracks instantaneous IPDV latency jitter over the last 60 seconds.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void executeLiveHealthProbe({ manual: true })}
            disabled={manualProbing}
            data-testid="quic-rtt-probe-now-btn"
            className="inline-flex items-center justify-center gap-1.5 min-w-[144px] px-3 py-1.5 text-xs font-medium rounded-md bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 disabled:opacity-60 whitespace-nowrap cursor-pointer"
          >
            {manualProbing ? (
              <VeklomActivityCue kind="transport" condition="active" size={14} showCaption={false} />
            ) : (
              <RefreshCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{manualProbing ? 'Probing…' : 'Probe Health Now'}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsPolling((prev) => !prev)}
            data-testid="quic-rtt-toggle-poll-btn"
            className="inline-flex items-center justify-center gap-1.5 min-w-[138px] px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
          >
            {isPolling ? (
              <>
                <Pause className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Pause Live 60s</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Resume Live 60s</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleResetWindow}
            data-testid="quic-rtt-reset-window-btn"
            className="inline-flex items-center justify-center gap-1.5 min-w-[138px] px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Reset 60s Window</span>
          </button>
        </div>
      </div>

      {/* Main Split: Left Radial RTT Gauge (5 cols) · Right 60-Second Jitter Sparkline (7 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
        {/* Left: Radial Semicircle QUIC UDP/443 RTT Gauge */}
        <div className="lg:col-span-5 p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-col items-center">
            <svg
              viewBox="0 0 280 166"
              role="img"
              aria-label={`QUIC UDP/443 tunnel RTT gauge reading ${summary.currentRttMs.toFixed(2)} milliseconds, ${summary.bandLabel}`}
              className="w-full max-w-[300px] h-auto block"
            >
              {/* Background Track */}
              <path
                d={describeGaugeArc(cx, cy, radius, 0, 1)}
                fill="none"
                className="stroke-slate-100 dark:stroke-slate-800/80"
                strokeWidth="16"
                strokeLinecap="butt"
              />

              {/* Lineage Band Threshold Arcs (GREEN <15ms, AMBER 15-25ms, RED 25-40ms) */}
              <path d={greenArc} fill="none" stroke="#10b981" strokeOpacity="0.28" strokeWidth="16" />
              <path d={amberArc} fill="none" stroke="#f59e0b" strokeOpacity="0.28" strokeWidth="16" />
              <path d={redArc} fill="none" stroke="#ef4444" strokeOpacity="0.28" strokeWidth="16" />

              {/* Live Active RTT Fill Arc */}
              {summary.gaugeNormalized > 0 && (
                <path
                  d={activeArc}
                  fill="none"
                  stroke={BAND_NEEDLE_STROKE[summary.band]}
                  strokeWidth="16"
                  strokeLinecap="butt"
                />
              )}

              {/* Threshold Ticks & Numeric Scale Labels */}
              {gaugeTicks.map((t) => (
                <g key={t.ms}>
                  <line
                    x1={t.xInner.toFixed(1)}
                    y1={t.yInner.toFixed(1)}
                    x2={t.xOuter.toFixed(1)}
                    y2={t.yOuter.toFixed(1)}
                    className="stroke-slate-400 dark:stroke-slate-600"
                    strokeWidth="1.2"
                  />
                  <text
                    x={t.xLabel.toFixed(1)}
                    y={t.yLabel.toFixed(1)}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className="fill-slate-500 dark:fill-slate-400 font-mono text-[10px]"
                  >
                    {t.ms}
                  </text>
                </g>
              ))}

              {/* Rotating Instrument Needle (compositor transform around pivot) */}
              <g
                style={{
                  transform: `rotate(${summary.needleAngleDeg}deg)`,
                  transformOrigin: `${cx}px ${cy}px`,
                }}
                className="transition-transform duration-300 ease-out motion-reduce:transition-none"
              >
                <line
                  x1={cx}
                  y1={cy}
                  x2={cx}
                  y2={cy - radius + 14}
                  stroke={BAND_NEEDLE_STROKE[summary.band]}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <circle
                  cx={cx}
                  cy={cy}
                  r="5.5"
                  className="fill-slate-900 dark:fill-white"
                  stroke={BAND_NEEDLE_STROKE[summary.band]}
                  strokeWidth="2"
                />
              </g>

              {/* Center Numeric Readout */}
              <text
                x={cx}
                y={cy - 22}
                textAnchor="middle"
                data-testid="quic-rtt-current-value"
                className="fill-slate-900 dark:fill-white font-mono text-[26px] font-semibold"
              >
                {serverHealth.status === 'offline' ? 'OFFLINE' : `${summary.currentRttMs.toFixed(2)} ms`}
              </text>
              <text
                x={cx}
                y={cy + 22}
                textAnchor="middle"
                className="fill-slate-500 dark:fill-slate-400 font-mono text-[10px]"
              >
                SERVER COMPUTE {summary.serverComputeMs.toFixed(2)} ms · UDP/443
              </text>
            </svg>

            <div className="flex items-center gap-1.5 text-xs font-mono font-semibold mt-1">
              {summary.band === 'GREEN' ? (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
              ) : (
                <ShieldAlert className={`w-3.5 h-3.5 shrink-0 ${BAND_TEXT_CLASS[summary.band]}`} aria-hidden="true" />
              )}
              <span data-testid="quic-rtt-band-label" className={BAND_TEXT_CLASS[summary.band]}>
                {summary.bandLabel}
              </span>
            </div>
          </div>

          {/* Server Health Snapshot Grounding Strip */}
          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs font-mono tabular-nums">
            <div>
              <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                Server Health Snapshot
              </div>
              <div className="font-semibold text-slate-900 dark:text-white mt-0.5 uppercase">
                {serverHealth.status}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                API Rate-Limit Headroom
              </div>
              <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                {serverHealth.rateLimitRemaining !== null && serverHealth.rateLimitLimit !== null
                  ? `${serverHealth.rateLimitRemaining} / ${serverHealth.rateLimitLimit} RPM`
                  : 'Checking…'}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                Uncertainty Margin U(t)
              </div>
              <div className="font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
                {summary.uncertaintyMarginMm} mm / 15.0 mm
              </div>
            </div>
            <div>
              <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                Host KVM Isolation
              </div>
              <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                {serverHealth.devKvmAvailable ? '/dev/kvm Ready' : 'Sandbox (Honest 501)'}
              </div>
            </div>
          </div>
        </div>

        {/* Right: 60-Second Real-Time Latency Jitter Sparkline */}
        <div className="lg:col-span-7 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Real-Time Latency Jitter Sparkline (Last 60 Seconds)
                </h4>
              </div>
              <span
                data-testid="quic-jitter-sample-count"
                className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400"
              >
                {summary.sampleCount} sample{summary.sampleCount === 1 ? '' : 's'} · {summary.windowSpanSec}s span
              </span>
            </div>

            {/* 4-Column Jitter & RTT KPI Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-2.5 border-y border-slate-200 dark:border-slate-800 text-xs font-mono tabular-nums">
              <div>
                <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                  Mean IPDV Jitter
                </div>
                <div
                  data-testid="quic-mean-jitter-value"
                  className="text-sm font-semibold text-sky-700 dark:text-sky-400 mt-0.5"
                >
                  ±{summary.meanJitterMs.toFixed(2)} ms
                </div>
              </div>
              <div>
                <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                  RFC 3550 Jitter
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                  {summary.rfc3550JitterMs.toFixed(2)} ms
                </div>
              </div>
              <div>
                <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                  Peak 60s Jitter
                </div>
                <div className="text-sm font-semibold text-amber-700 dark:text-amber-400 mt-0.5">
                  ±{summary.peakJitterMs.toFixed(2)} ms
                </div>
              </div>
              <div>
                <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                  p95 / Min–Max RTT
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                  {summary.p95RttMs.toFixed(1)} ms{' '}
                  <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                    ({summary.minRttMs.toFixed(1)}–{summary.maxRttMs.toFixed(1)})
                  </span>
                </div>
              </div>
            </div>

            {/* Sparkline SVG Viewport */}
            <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 p-3">
              <svg
                viewBox={`0 0 ${sparkline.width} ${sparkline.height}`}
                role="img"
                aria-label="Real-time latency jitter sparkline over the trailing 60 seconds"
                data-testid="quic-jitter-sparkline-svg"
                className="w-full h-32 block"
              >
                <defs>
                  <linearGradient id="quicJitterAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0284c7" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#0284c7" stopOpacity="0.02" />
                  </linearGradient>
                </defs>

                {/* Horizontal Gridlines (0, 50%, 100% of dynamic jitter ceiling) */}
                {[0, 0.5, 1].map((frac) => {
                  const y = 14 + (1 - frac) * (sparkline.height - 36);
                  const val = (frac * sparkline.maxJitterScaleMs).toFixed(1);
                  return (
                    <g key={frac}>
                      <line
                        x1="34"
                        y1={y.toFixed(1)}
                        x2={sparkline.width - 12}
                        y2={y.toFixed(1)}
                        className="stroke-slate-200 dark:stroke-slate-800"
                        strokeWidth="1"
                        strokeDasharray={frac === 0 ? undefined : '3 3'}
                      />
                      <text
                        x="30"
                        y={(y + 3).toFixed(1)}
                        textAnchor="end"
                        className="fill-slate-500 dark:fill-slate-400 font-mono text-[9px]"
                      >
                        {val}
                      </text>
                    </g>
                  );
                })}

                {/* Area Fill */}
                {sparkline.areaPath && (
                  <path d={sparkline.areaPath} fill="url(#quicJitterAreaGrad)" />
                )}

                {/* Sparkline Stroke */}
                {sparkline.polylinePoints && (
                  <polyline
                    fill="none"
                    points={sparkline.polylinePoints}
                    className="stroke-sky-600 dark:stroke-sky-400"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Interactive Sample Nodes */}
                {sparkline.points.map((pt, idx) => {
                  const isLatest = idx === sparkline.points.length - 1;
                  const isHovered = pt.sample.id === hoveredPoint?.sample.id;
                  return (
                    <circle
                      key={pt.sample.id}
                      cx={pt.x}
                      cy={pt.y}
                      r={isHovered ? 4.5 : isLatest ? 3.5 : 2.5}
                      onMouseEnter={() => setHoveredSampleId(pt.sample.id)}
                      onMouseLeave={() => setHoveredSampleId(null)}
                      className={
                        isHovered || isLatest
                          ? 'fill-sky-600 dark:fill-sky-400 stroke-white dark:stroke-slate-950 cursor-pointer'
                          : 'fill-sky-500/70 dark:fill-sky-400/70 cursor-pointer'
                      }
                      strokeWidth={isHovered || isLatest ? 1.5 : 0}
                    />
                  );
                })}

                {/* Trailing 60-Second Time Axis Labels */}
                <text
                  x="34"
                  y={sparkline.height - 5}
                  textAnchor="start"
                  className="fill-slate-500 dark:fill-slate-400 font-mono text-[9px]"
                >
                  -60s
                </text>
                <text
                  x={(34 + sparkline.width - 12) / 2}
                  y={sparkline.height - 5}
                  textAnchor="middle"
                  className="fill-slate-500 dark:fill-slate-400 font-mono text-[9px]"
                >
                  -30s (IPDV |ΔRTT| ms)
                </text>
                <text
                  x={sparkline.width - 12}
                  y={sparkline.height - 5}
                  textAnchor="end"
                  className="fill-slate-500 dark:fill-slate-400 font-mono text-[9px]"
                >
                  Now
                </text>
              </svg>
            </div>
          </div>

          {/* Selected / Latest Sample Readout Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400">
            {hoveredPoint ? (
              <span>
                Sample {hoveredPoint.sample.timestampLabel} UTC · RTT{' '}
                <strong className="text-slate-900 dark:text-white">
                  {hoveredPoint.sample.tunnelRttMs.toFixed(2)} ms
                </strong>{' '}
                · Server {hoveredPoint.sample.serverComputeMs.toFixed(2)} ms · Jitter{' '}
                <strong className="text-sky-700 dark:text-sky-400">
                  ±{hoveredPoint.sample.jitterDeltaMs.toFixed(2)} ms
                </strong>
              </span>
            ) : (
              <span>Collecting first live health snapshot sample from /v1/enterprise/audit-status…</span>
            )}
            <span>
              Calibrated Freeze Bound: 154 ms (a_env = 1,200 mm/s²)
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
