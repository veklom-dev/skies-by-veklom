import React, { useEffect, useMemo, useState } from 'react';
import { Activity, Pause, Play, ShieldAlert, ShieldCheck } from 'lucide-react';
import { SOVEREIGN_QUIC_CHANNEL, SovereignState } from '../engine/sovereignEngine';
import {
  advanceTelemetryTick,
  createInitialTelemetrySeries,
  QuicTelemetrySeries,
  simulateTcpProbeBlocked,
  summarizeTelemetry,
} from '../engine/quicTelemetryEngine';

interface QuicTelemetryPanelProps {
  state: SovereignState;
}

const PROBE_PORTS = [443, 22, 80, 6443, 2375];

export function QuicTelemetryPanel({ state }: QuicTelemetryPanelProps) {
  const [series, setSeries] = useState<QuicTelemetrySeries>(() =>
    createInitialTelemetrySeries(state, 20)
  );
  const [isStreaming, setIsStreaming] = useState(true);
  const [probeIdx, setProbeIdx] = useState(0);

  useEffect(() => {
    if (!isStreaming) return;
    const timer = window.setInterval(() => {
      setSeries((prev) => advanceTelemetryTick(prev, state, 20));
    }, 1200);
    return () => window.clearInterval(timer);
  }, [isStreaming, state]);

  // Immediately emit a telemetry update if tamper lockdown triggers
  useEffect(() => {
    if (state.tamperLocked) {
      setSeries((prev) => advanceTelemetryTick(prev, state, 20));
    }
  }, [state.tamperLocked, state]);

  const summary = useMemo(() => summarizeTelemetry(series, state), [series, state]);

  const handleTestTcpProbe = () => {
    const port = PROBE_PORTS[probeIdx % PROBE_PORTS.length];
    setProbeIdx((i) => i + 1);
    setSeries((prev) => simulateTcpProbeBlocked(prev, port));
  };

  // SVG Chart geometry (crisp responsive viewBox)
  const chartW = 540;
  const chartH = 190;
  const padL = 42;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;

  const samples = series.samples;
  const maxRttScale = 1.0; // 0.00 ms to 1.00 ms scale
  const maxPps = Math.max(4000, ...samples.map((s) => s.udpPacketsPerSec));

  const points = samples.map((s, idx) => {
    const x =
      samples.length > 1
        ? padL + (idx / (samples.length - 1)) * innerW
        : padL + innerW / 2;
    const clampedRtt = Math.min(maxRttScale, Math.max(0, s.udpRttMs));
    const y = padT + innerH - (clampedRtt / maxRttScale) * innerH;
    const barH = (s.udpPacketsPerSec / maxPps) * (innerH * 0.45);
    return { x, y, barH, sample: s };
  });

  const rttLinePath = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const rttAreaPath =
    points.length > 1
      ? `M ${points[0].x.toFixed(1)},${(padT + innerH).toFixed(1)} ` +
        points.map((p) => `L ${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ') +
        ` L ${points[points.length - 1].x.toFixed(1)},${(padT + innerH).toFixed(1)} Z`
      : '';

  const statusMeta =
    summary.channelStatus === 'DARK_SEALED'
      ? {
          label: 'SEALED · TAMPER LOCKED',
          tone: 'text-red-600 dark:text-red-400',
          detail: 'All datagram flows zeroized via vChip',
        }
      : summary.channelStatus === 'DEGRADED_QUORUM'
        ? {
            label: `CH. ${SOVEREIGN_QUIC_CHANNEL} · FAILOVER`,
            tone: 'text-amber-700 dark:text-amber-400',
            detail: `${summary.healthyNodesCount}/${summary.totalNodesCount} Raft workers active · 0 TCP`,
          }
        : {
            label: `CH. ${SOVEREIGN_QUIC_CHANNEL} · ACTIVE`,
            tone: 'text-emerald-700 dark:text-emerald-400',
            detail: 'All standard ports (0–65535) DARK',
          };

  return (
    <section
      aria-label="QUIC Telemetry"
      className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-start gap-3">
          <Activity
            className="w-5 h-5 text-sky-700 dark:text-sky-400 mt-0.5 shrink-0"
            aria-hidden="true"
          />
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              QUIC Telemetry
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
              Real-time HTTP/3 UDP latency, datagram packet flow, and Sovereign Channel{' '}
              {SOVEREIGN_QUIC_CHANNEL} status under strict Zero-TCP enforcement.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleTestTcpProbe}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer whitespace-nowrap"
          >
            <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
            Test TCP Probe Drop
          </button>

          <button
            type="button"
            onClick={() => setIsStreaming((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            {isStreaming ? (
              <>
                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                Pause Stream
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                Resume Stream
              </>
            )}
          </button>
        </div>
      </div>

      {/* 4-Column Zero-TCP & Channel 100000 Metrics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
        <div className="px-6 py-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Channel {SOVEREIGN_QUIC_CHANNEL} Status
          </div>
          <div className={`text-sm font-mono font-semibold mt-1 ${statusMeta.tone}`}>
            {statusMeta.label}
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            {statusMeta.detail}
          </div>
        </div>

        <div className="px-6 py-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Zero-TCP Enforcement
          </div>
          <div className="text-sm font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums mt-1 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{summary.tcpSocketsOpen} TCP Sockets Open</span>
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400 mt-1">
            {summary.totalTcpBlocked.toLocaleString()} TCP probes dropped · Std ports: 0
          </div>
        </div>

        <div className="px-6 py-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            HTTP/3 UDP Latency (RTT)
          </div>
          <div className="text-sm font-mono font-semibold text-slate-900 dark:text-white tabular-nums mt-1">
            {summary.latestRttMs.toFixed(2)} ms{' '}
            <span className="text-xs font-normal text-sky-700 dark:text-sky-400">
              · 0-RTT {summary.zeroRttRatioPct}%
            </span>
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400 mt-1">
            Avg {summary.avgRttMs.toFixed(2)} ms · p95 {summary.p99RttMs.toFixed(2)} ms
          </div>
        </div>

        <div className="px-6 py-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            UDP Datagram Packet Flow
          </div>
          <div className="text-sm font-mono font-semibold text-slate-900 dark:text-white tabular-nums mt-1">
            {summary.currentUdpPps.toLocaleString()} pkt/s
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400 mt-1">
            AF_VSOCK: {summary.currentVsockOps.toLocaleString()} rpc/s · Total{' '}
            {(summary.totalUdpDelivered / 1000).toFixed(1)}k
          </div>
        </div>
      </div>

      {/* Live Charts & Packet Flow Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
        {/* Left: Real-Time SVG Latency & UDP Packet Throughput Chart */}
        <div className="lg:col-span-6 p-6 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                HTTP/3 UDP RTT &amp; Channel {SOVEREIGN_QUIC_CHANNEL} Throughput
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                20-tick rolling telemetry window · Stream {isStreaming ? 'Live (1.2s)' : 'Paused'}
              </p>
            </div>
            <div className="flex items-center gap-4 text-[11px] font-mono text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-sky-600 dark:bg-sky-400 inline-block" />
                UDP RTT (ms)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-sky-200 dark:bg-sky-900/80 inline-block rounded-[2px]" />
                UDP pkt/s
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-emerald-600 dark:bg-emerald-400 inline-block" />
                TCP = 0
              </span>
            </div>
          </div>

          <div className="border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/60 rounded-md p-3">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              role="img"
              aria-label="Real-time HTTP/3 UDP latency and Channel 100000 packet throughput chart"
              className="w-full h-48 block"
            >
              {/* Horizontal Gridlines */}
              {[0, 0.25, 0.5, 0.75, 1.0].map((val) => {
                const y = padT + innerH - (val / maxRttScale) * innerH;
                return (
                  <g key={val}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={chartW - padR}
                      y2={y}
                      className="stroke-slate-200 dark:stroke-slate-800"
                      strokeWidth="1"
                      strokeDasharray={val === 0 ? undefined : '3 3'}
                    />
                    <text
                      x={padL - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
                    >
                      {val.toFixed(2)}
                    </text>
                  </g>
                );
              })}

              {/* UDP Packet Flow Bars */}
              {points.map((p) => (
                <rect
                  key={`bar-${p.sample.tick}`}
                  x={p.x - 5}
                  y={padT + innerH - p.barH}
                  width={10}
                  height={Math.max(1, p.barH)}
                  rx={1.5}
                  className="fill-sky-200/80 dark:fill-sky-900/60"
                />
              ))}

              {/* Subtle RTT Area Fill */}
              {rttAreaPath && (
                <path
                  d={rttAreaPath}
                  className="fill-sky-500/10 dark:fill-sky-400/10"
                />
              )}

              {/* HTTP/3 UDP RTT Polyline */}
              {rttLinePath && (
                <polyline
                  fill="none"
                  points={rttLinePath}
                  className="stroke-sky-600 dark:stroke-sky-400"
                  strokeWidth="2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              )}

              {/* Latest RTT Point Marker */}
              {points.length > 0 && (
                <circle
                  cx={points[points.length - 1].x}
                  cy={points[points.length - 1].y}
                  r={3.5}
                  className="fill-sky-600 dark:fill-sky-400 stroke-white dark:stroke-slate-950"
                  strokeWidth="1.5"
                />
              )}

              {/* Zero-TCP Baseline Emphasis */}
              <line
                x1={padL}
                y1={padT + innerH}
                x2={chartW - padR}
                y2={padT + innerH}
                className="stroke-emerald-600 dark:stroke-emerald-400"
                strokeWidth="2"
              />

              {/* X-Axis Labels */}
              {samples.length > 0 && (
                <>
                  <text
                    x={padL}
                    y={chartH - 8}
                    textAnchor="start"
                    className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
                  >
                    {samples[0].timestamp}
                  </text>
                  <text
                    x={padL + innerW / 2}
                    y={chartH - 8}
                    textAnchor="middle"
                    className="fill-emerald-700 dark:fill-emerald-400 text-[10px] font-mono font-medium"
                  >
                    TCP FLOW: 0.00 pkt/s (HARD-DROPPED)
                  </text>
                  <text
                    x={chartW - padR}
                    y={chartH - 8}
                    textAnchor="end"
                    className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
                  >
                    {samples[samples.length - 1].timestamp}
                  </text>
                </>
              )}
            </svg>
          </div>

          <div className="grid grid-cols-3 gap-3 text-xs font-mono tabular-nums">
            <div className="border border-slate-200 dark:border-slate-800 rounded-md px-3 py-2">
              <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                WireGuard Tunnel
              </div>
              <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                wg-ch100000
              </div>
            </div>
            <div className="border border-slate-200 dark:border-slate-800 rounded-md px-3 py-2">
              <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                Epoch Firewall
              </div>
              <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                TAI64N · 0-RTT Off (Mut)
              </div>
            </div>
            <div className="border border-slate-200 dark:border-slate-800 rounded-md px-3 py-2">
              <div className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                Standard Ports
              </div>
              <div className="font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
                0–65535 DARK
              </div>
            </div>
          </div>
        </div>

        {/* Right: Live Channel 100000 Packet Flow & Zero-TCP Filter Ledger */}
        <div className="lg:col-span-6 p-6 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Live Packet Flow &amp; Zero-TCP Filter Stream
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  UDP QUIC Channel {SOVEREIGN_QUIC_CHANNEL} frames, AF_VSOCK RPCs, and dropped TCP probes.
                </p>
              </div>
              <span className="text-xs font-mono text-emerald-700 dark:text-emerald-400 shrink-0">
                nftables: meta l4proto tcp drop
              </span>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800 mt-1">
              {series.events.map((evt) => {
                const isDrop = evt.verdict === 'DROP_ZERO_TCP';
                const isVsock = evt.verdict === 'PASS_AF_VSOCK';
                return (
                  <div
                    key={evt.id}
                    className="py-2.5 flex items-center justify-between gap-3 text-xs font-mono"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                          {evt.timestamp}
                        </span>
                        <span
                          className={`font-semibold shrink-0 ${
                            isDrop
                              ? 'text-red-600 dark:text-red-400'
                              : isVsock
                                ? 'text-sky-700 dark:text-sky-400'
                                : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {evt.frameType}
                        </span>
                      </div>
                      <div className="text-slate-600 dark:text-slate-400 truncate mt-0.5">
                        {evt.route}
                      </div>
                    </div>

                    <div className="text-right shrink-0 tabular-nums">
                      <div
                        className={`font-semibold ${
                          isDrop
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {isDrop
                          ? 'DROP · 0-TCP'
                          : isVsock
                            ? 'PASS · VSOCK'
                            : `PASS · CH.${SOVEREIGN_QUIC_CHANNEL}`}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {evt.rttMs !== null ? `${evt.rttMs.toFixed(2)} ms · ` : ''}
                        {evt.bytes} B
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
            <span>Zero TCP listener verification active across all Raft workers.</span>
            <span className="font-mono text-slate-900 dark:text-white">
              Overlay: UDP/{SOVEREIGN_QUIC_CHANNEL}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
