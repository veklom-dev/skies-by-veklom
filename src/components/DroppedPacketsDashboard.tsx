import React, { useMemo, useState } from 'react';
import {
  Activity,
  Download,
  FileDown,
  Pause,
  Play,
  Zap,
} from 'lucide-react';
import {
  DROP_REASON_LABELS,
  INFRASTRUCTURE_NODES,
  aggregateDroppedPackets,
  filterDroppedPackets,
  type DropReason,
  type DroppedPacketEvent,
  type DropperConfig,
  type TimeRangeKey,
} from '../engine/telemetryLogic';

export interface DroppedPacketsDashboardProps {
  packets: DroppedPacketEvent[];
  totalEvaluatedPackets: number;
  driftResetCount: number;
  ringBufferOccupancy: number;
  config: DropperConfig;
  isStreaming: boolean;
  timeRange: TimeRangeKey;
  selectedNodeId: string;
  onChangeTimeRange: (range: TimeRangeKey) => void;
  onChangeNodeId: (nodeId: string) => void;
  onUpdateConfig: (patch: Partial<DropperConfig>) => void;
  onToggleStreaming: () => void;
  onInjectBurstStorm: () => void;
  onExportPdf: () => void;
  onExportCsv: () => void;
  isExportingPdf: boolean;
  lastExportMessage: string | null;
}

const REASON_COLORS: Record<DropReason, { bar: string; text: string; hex: string }> = {
  deadband: { bar: 'bg-[#3898A8]', text: 'text-[#67C6D6]', hex: '#3898A8' },
  buffer_full: { bar: 'bg-[#F59E0B]', text: 'text-[#FBBF24]', hex: '#F59E0B' },
  packet_loss: { bar: 'bg-[#DC2626]', text: 'text-[#F87171]', hex: '#DC2626' },
  confidence_decay: { bar: 'bg-[#3B82F6]', text: 'text-[#60A5FA]', hex: '#3B82F6' },
};

const TIME_RANGES: TimeRangeKey[] = ['15m', '1h', '6h', '24h', '7d'];

export const DroppedPacketsDashboard: React.FC<DroppedPacketsDashboardProps> = ({
  packets,
  totalEvaluatedPackets,
  driftResetCount,
  ringBufferOccupancy,
  config,
  isStreaming,
  timeRange,
  selectedNodeId,
  onChangeTimeRange,
  onChangeNodeId,
  onUpdateConfig,
  onToggleStreaming,
  onInjectBurstStorm,
  onExportPdf,
  onExportCsv,
  isExportingPdf,
  lastExportMessage,
}) => {
  const [reasonFilter, setReasonFilter] = useState<DropReason | 'all'>('all');
  const [hoveredBucketIdx, setHoveredBucketIdx] = useState<number | null>(null);

  const nowMs = useMemo(() => {
    const newest = packets[0]?.timestampMs ?? Date.now();
    return Math.max(Date.now(), newest);
  }, [packets]);

  const filteredPackets = useMemo(
    () => filterDroppedPackets(packets, { timeRange, nodeId: selectedNodeId, reason: reasonFilter }, nowMs),
    [packets, timeRange, selectedNodeId, reasonFilter, nowMs],
  );

  const stats = useMemo(
    () => aggregateDroppedPackets(filteredPackets, timeRange, nowMs, 12),
    [filteredPackets, timeRange, nowMs],
  );

  const maxBucketTotal = Math.max(4, ...stats.buckets.map((b) => b.total));
  const dropRatePct =
    totalEvaluatedPackets > 0
      ? ((stats.totalDropped / Math.max(totalEvaluatedPackets, stats.totalDropped)) * 100).toFixed(1)
      : '0.0';

  const hoveredBucket = hoveredBucketIdx !== null ? stats.buckets[hoveredBucketIdx] : null;

  return (
    <div className="mx-auto max-w-[1380px] space-y-4 px-6 py-4">
      {/* Header & Controls Bar */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1E2A38] pb-4">
        <div>
          <p className="text-xs font-medium text-[#8CA3B8]">
            Priority-Weighted Dropper · Real-Time Ingest Telemetry
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white">
            Dropped Packet Visualization &amp; Audit Console
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onToggleStreaming}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#243446] bg-[#121B26] px-3.5 py-2 text-xs font-medium text-[#E2EBF3] transition-colors hover:bg-[#192636]"
          >
            {isStreaming ? (
              <>
                <Pause className="h-3.5 w-3.5 text-[#3898A8]" aria-hidden="true" />
                Pause Live Ingest
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                Resume Live Ingest
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onInjectBurstStorm}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#8A5A12] bg-[#261B0A] px-3.5 py-2 text-xs font-medium text-[#FDE68A] transition-colors hover:bg-[#35250E]"
          >
            <Zap className="h-3.5 w-3.5 text-[#F59E0B]" aria-hidden="true" />
            Inject Burst Storm
          </button>

          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#243446] bg-[#121B26] px-3.5 py-2 text-xs font-medium text-[#CBD8E4] transition-colors hover:bg-[#192636]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </button>

          <button
            type="button"
            onClick={onExportPdf}
            disabled={isExportingPdf}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#3898A8] px-4 py-2 text-xs font-semibold text-[#071016] transition-colors hover:bg-[#49AEC0] disabled:opacity-60"
          >
            <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
            {isExportingPdf ? 'Building PDF...' : 'Export Audit PDF'}
          </button>
        </div>
      </div>

      {lastExportMessage && (
        <div
          role="status"
          className="flex items-center justify-between rounded-lg border border-[#1E4D3C] bg-[#0E241E] px-4 py-2.5 text-xs text-[#B7F2D8]"
        >
          <span>{lastExportMessage}</span>
        </div>
      )}

      {/* 4-Column KPI Summary Strip (tabular-nums) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#1E2A38] bg-[#101720] p-4">
          <div className="text-xs text-[#8CA3B8]">Dropped Packets ({timeRange})</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-semibold tabular-nums text-white" data-testid="kpi-dropped-count">
              {stats.totalDropped.toLocaleString()}
            </span>
            <span className="font-mono text-xs tabular-nums text-[#F59E0B]">
              {dropRatePct}% drop rate
            </span>
          </div>
          <div className="mt-2 text-xs text-[#7D94A8]">
            Evaluated total: <span className="font-mono tabular-nums text-[#CBD8E4]">{totalEvaluatedPackets.toLocaleString()}</span>
          </div>
        </div>

        <div className="rounded-xl border border-[#1E2A38] bg-[#101720] p-4">
          <div className="text-xs text-[#8CA3B8]">Ring Buffer Occupancy</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-semibold tabular-nums text-white">
              {ringBufferOccupancy}
            </span>
            <span className="font-mono text-xs text-[#8CA3B8]">/ {config.ringBufferCapacity} slots</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#1C2836]">
            <div
              className="h-full bg-[#3898A8] transition-all"
              style={{
                width: `${Math.min(100, (ringBufferOccupancy / config.ringBufferCapacity) * 100)}%`,
              }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-[#1E2A38] bg-[#101720] p-4">
          <div className="text-xs text-[#8CA3B8]">Deadband Filtered (&lt;{config.deadbandThresholdMm.toFixed(1)}mm)</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-semibold tabular-nums text-white">
              {stats.byReason.deadband.toLocaleString()}
            </span>
            <span className="font-mono text-xs text-[#67C6D6]">ambient noise</span>
          </div>
          <div className="mt-2 text-xs text-[#7D94A8]">
            Buffer full evictions: <span className="font-mono tabular-nums text-[#FBBF24]">{stats.byReason.buffer_full}</span>
          </div>
        </div>

        <div className="rounded-xl border border-[#1E2A38] bg-[#101720] p-4">
          <div className="text-xs text-[#8CA3B8]">Hard Drift Resets (&gt;{config.resetDriftThresholdMm.toFixed(0)}mm)</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-semibold tabular-nums text-white">
              {driftResetCount}
            </span>
            <span className="font-mono text-xs text-[#10B981]">bypassed queue</span>
          </div>
          <div className="mt-2 text-xs text-[#7D94A8]">
            Simulated loss: <span className="font-mono tabular-nums text-[#CBD8E4]">{config.simulatedPacketLossPct}%</span>
          </div>
        </div>
      </div>

      {/* Filter & Dropper Parameter Calibration Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#1E2A38] bg-[#101720] px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Time Range Segmented Control */}
          <div className="flex items-center gap-1 rounded-lg bg-[#0B1017] p-1" role="group" aria-label="Time range filter">
            {TIME_RANGES.map((tr) => (
              <button
                key={tr}
                type="button"
                onClick={() => onChangeTimeRange(tr)}
                className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  timeRange === tr
                    ? 'bg-[#3898A8] text-[#071016]'
                    : 'text-[#8CA3B8] hover:text-white'
                }`}
              >
                {tr}
              </button>
            ))}
          </div>

          {/* Server / Node Filter */}
          <div className="flex items-center gap-2">
            <label htmlFor="packet-node-filter" className="text-xs text-[#8CA3B8]">
              Server / Node
            </label>
            <select
              id="packet-node-filter"
              value={selectedNodeId}
              onChange={(e) => onChangeNodeId(e.target.value)}
              className="rounded-lg border border-[#243446] bg-[#0B1017] px-2.5 py-1.5 text-xs text-[#E2EBF3] focus:border-[#3898A8] focus:outline-none"
            >
              <option value="all">All Servers (6)</option>
              {INFRASTRUCTURE_NODES.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.shortLabel} ({n.id})
                </option>
              ))}
            </select>
          </div>

          {/* Drop Reason Filter */}
          <div className="flex items-center gap-2">
            <label htmlFor="packet-reason-filter" className="text-xs text-[#8CA3B8]">
              Drop Reason
            </label>
            <select
              id="packet-reason-filter"
              value={reasonFilter}
              onChange={(e) => setReasonFilter(e.target.value as DropReason | 'all')}
              className="rounded-lg border border-[#243446] bg-[#0B1017] px-2.5 py-1.5 text-xs text-[#E2EBF3] focus:border-[#3898A8] focus:outline-none"
            >
              <option value="all">All Reasons</option>
              {(Object.keys(DROP_REASON_LABELS) as DropReason[]).map((reason) => (
                <option key={reason} value={reason}>
                  {DROP_REASON_LABELS[reason]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Live Dropper Threshold Sliders */}
        <div className="flex flex-wrap items-center gap-5">
          <label className="flex items-center gap-2 text-xs text-[#8CA3B8]">
            <span>Deadband</span>
            <input
              type="range"
              min="0.2"
              max="2.0"
              step="0.1"
              value={config.deadbandThresholdMm}
              onChange={(e) => onUpdateConfig({ deadbandThresholdMm: parseFloat(e.target.value) })}
              className="veklom-range w-20"
            />
            <span className="w-11 font-mono tabular-nums text-[#E2EBF3]">
              {config.deadbandThresholdMm.toFixed(1)}mm
            </span>
          </label>

          <label className="flex items-center gap-2 text-xs text-[#8CA3B8]">
            <span>Packet Loss</span>
            <input
              type="range"
              min="0"
              max="40"
              step="1"
              value={config.simulatedPacketLossPct}
              onChange={(e) =>
                onUpdateConfig({ simulatedPacketLossPct: parseInt(e.target.value, 10) })
              }
              className="veklom-range w-20"
            />
            <span className="w-9 font-mono tabular-nums text-[#E2EBF3]">
              {config.simulatedPacketLossPct}%
            </span>
          </label>
        </div>
      </div>

      {/* 2-Column Analytics Grid: Stacked Time-Series Chart + Reason & Node Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Stacked SVG Time-Series Chart */}
        <section className="rounded-xl border border-[#1E2A38] bg-[#101720] p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Dropped Packets Over Time ({timeRange})
              </h2>
              <p className="mt-0.5 text-xs text-[#8CA3B8]">
                Hover bars to inspect reason distribution per time bucket
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#9CB0C2]">
              {(Object.keys(DROP_REASON_LABELS) as DropReason[]).map((reason) => (
                <span key={reason} className="inline-flex items-center gap-1.5">
                  <span
                    className="inline-block h-2 w-2 rounded-xs"
                    style={{ backgroundColor: REASON_COLORS[reason].hex }}
                  />
                  {reason.replace('_', ' ')}
                </span>
              ))}
            </div>
          </div>

          <div className="relative mt-3">
            <svg
              viewBox="0 0 640 230"
              className="h-52 w-full select-none"
              role="img"
              aria-label="Stacked bar chart of dropped packets by reason over time"
            >
              {/* Horizontal hairline grid */}
              {[0, 0.25, 0.5, 0.75, 1].map((frac, idx) => {
                const yPos = 195 - frac * 165;
                const val = Math.round(maxBucketTotal * frac);
                return (
                  <g key={idx}>
                    <line
                      x1={38}
                      y1={yPos}
                      x2={628}
                      y2={yPos}
                      stroke="#1E2A38"
                      strokeDasharray={idx === 0 ? undefined : '3 3'}
                    />
                    <text
                      x={32}
                      y={yPos + 3}
                      textAnchor="end"
                      fill="#7D94A8"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              {/* Stacked Bars */}
              {stats.buckets.map((bucket, idx) => {
                const slotW = (628 - 44) / stats.buckets.length;
                const barW = Math.max(14, slotW - 12);
                const x = 44 + idx * slotW + (slotW - barW) / 2;
                const order: DropReason[] = [
                  'deadband',
                  'buffer_full',
                  'packet_loss',
                  'confidence_decay',
                ];
                let currentY = 195;

                return (
                  <g
                    key={bucket.bucketStartMs}
                    onMouseEnter={() => setHoveredBucketIdx(idx)}
                    onMouseLeave={() => setHoveredBucketIdx(null)}
                    className="cursor-crosshair"
                  >
                    {/* Invisible hover column */}
                    <rect
                      x={44 + idx * slotW}
                      y={20}
                      width={slotW}
                      height={180}
                      fill={hoveredBucketIdx === idx ? 'rgba(56,152,168,0.08)' : 'transparent'}
                    />
                    {order.map((reason) => {
                      const count = bucket[reason];
                      if (count <= 0) return null;
                      const h = (count / maxBucketTotal) * 165;
                      currentY -= h;
                      return (
                        <rect
                          key={reason}
                          x={x}
                          y={currentY}
                          width={barW}
                          height={Math.max(1.5, h)}
                          rx={1}
                          fill={REASON_COLORS[reason].hex}
                          opacity={hoveredBucketIdx === null || hoveredBucketIdx === idx ? 0.92 : 0.45}
                        />
                      );
                    })}
                    <text
                      x={x + barW / 2}
                      y={214}
                      textAnchor="middle"
                      fill="#8CA3B8"
                      fontSize="9.5"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {bucket.label}
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Crosshair Readout Strip */}
            <div className="mt-2 flex flex-wrap items-center justify-between border-t border-[#1E2A38] pt-2.5 font-mono text-xs tabular-nums text-[#9CB0C2]">
              {hoveredBucket ? (
                <>
                  <span className="text-white">Bucket {hoveredBucket.label}</span>
                  <span>Total: {hoveredBucket.total}</span>
                  <span className="text-[#67C6D6]">Deadband: {hoveredBucket.deadband}</span>
                  <span className="text-[#FBBF24]">Buffer Full: {hoveredBucket.buffer_full}</span>
                  <span className="text-[#F87171]">Packet Loss: {hoveredBucket.packet_loss}</span>
                  <span className="text-[#60A5FA]">Decay: {hoveredBucket.confidence_decay}</span>
                </>
              ) : (
                <>
                  <span>Peak bucket: {maxBucketTotal} dropped frames</span>
                  <span>
                    Stream status: {isStreaming ? 'Live ingest active (60Hz simulation)' : 'Paused'}
                  </span>
                </>
              )}
            </div>
          </div>
        </section>

        {/* Breakdown by Reason & Affected Servers/Nodes */}
        <section className="space-y-5 rounded-xl border border-[#1E2A38] bg-[#101720] p-5 lg:col-span-5">
          <div>
            <h2 className="text-sm font-semibold text-white">Drop Reason Distribution</h2>
            <div className="mt-3 space-y-3">
              {(Object.keys(DROP_REASON_LABELS) as DropReason[]).map((reason) => {
                const count = stats.byReason[reason];
                const pct =
                  stats.totalDropped > 0 ? Math.round((count / stats.totalDropped) * 100) : 0;
                return (
                  <div key={reason}>
                    <div className="flex items-center justify-between text-xs">
                      <span className={REASON_COLORS[reason].text}>
                        {DROP_REASON_LABELS[reason]}
                      </span>
                      <span className="font-mono tabular-nums text-[#E2EBF3]">
                        {count} <span className="text-[#7D94A8]">({pct}%)</span>
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#192431]">
                      <div
                        className={`h-full ${REASON_COLORS[reason].bar}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="border-t border-[#1E2A38] pt-3">
            <h2 className="text-sm font-semibold text-white">Affected Servers &amp; Nodes</h2>
            <div className="mt-2 divide-y divide-[#1A2431]">
              {INFRASTRUCTURE_NODES.map((node) => {
                const info = stats.byNode[node.id] ?? { total: 0, topReason: 'deadband' as DropReason };
                const isSelected = selectedNodeId === node.id;
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => onChangeNodeId(isSelected ? 'all' : node.id)}
                    className={`flex w-full items-center justify-between py-1.5 text-left text-xs transition-colors hover:bg-[#15202D] ${
                      isSelected ? 'bg-[#142531] px-2 -mx-2 rounded' : ''
                    }`}
                  >
                    <div>
                      <div className="font-medium text-[#E2EBF3]">
                        {node.shortLabel}{' '}
                        <span className="font-mono text-[11px] text-[#7D94A8]">{node.id}</span>
                      </div>
                      <div className="text-[11px] text-[#7D94A8]">
                        Primary cause: {DROP_REASON_LABELS[info.topReason]}
                      </div>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <div className="text-sm font-semibold text-white">{info.total}</div>
                      <div className="text-[11px] text-[#7D94A8]">{node.rttMs.toFixed(1)} ms RTT</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* Real-Time Dropped Packet Event Log Table */}
      <section className="rounded-xl border border-[#1E2A38] bg-[#101720]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2A38] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-[#3898A8]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-white">
              Real-Time Dropped Packet Log
            </h2>
            <span className="font-mono text-xs tabular-nums text-[#8CA3B8]">
              · Showing {Math.min(40, filteredPackets.length)} of {filteredPackets.length} matching frames
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#1E2A38] bg-[#0D131B] text-[11px] font-medium text-[#8CA3B8]">
                <th className="px-4 py-2.5">Timestamp (UTC)</th>
                <th className="px-4 py-2.5">Packet ID</th>
                <th className="px-4 py-2.5">Affected Server / Node</th>
                <th className="px-4 py-2.5">Drop Reason</th>
                <th className="px-4 py-2.5 text-right">Deviation</th>
                <th className="px-4 py-2.5 text-right">Buffer</th>
                <th className="px-4 py-2.5">Diagnostic Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#18222F] font-mono tabular-nums">
              {filteredPackets.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center font-sans text-sm text-[#8CA3B8]">
                    No dropped packets match the active time range and server filters.
                  </td>
                </tr>
              ) : (
                filteredPackets.slice(0, 40).map((pkt) => {
                  const node = INFRASTRUCTURE_NODES.find((n) => n.id === pkt.nodeId);
                  return (
                    <tr key={pkt.id} className="hover:bg-[#141E2B]">
                      <td className="whitespace-nowrap px-4 py-2.5 text-[#9CB0C2]">
                        {new Date(pkt.timestampMs).toISOString().replace('T', ' ').slice(0, 19)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-white">{pkt.packetId}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 font-sans text-[#CBD8E4]">
                        {node?.shortLabel ?? pkt.nodeId}{' '}
                        <span className="font-mono text-[11px] text-[#7D94A8]">({pkt.nodeId})</span>
                      </td>
                      <td className={`whitespace-nowrap px-4 py-2.5 font-sans font-medium ${REASON_COLORS[pkt.reason].text}`}>
                        {DROP_REASON_LABELS[pkt.reason]}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right text-[#E2EBF3]">
                        {pkt.deviationMm.toFixed(2)} mm
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right text-[#9CB0C2]">
                        {pkt.bufferOccupancy}/{pkt.bufferCapacity}
                      </td>
                      <td className="max-w-sm truncate px-4 py-2.5 font-sans text-[#9CB0C2]">
                        {pkt.detail}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
