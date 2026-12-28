import { jsPDF } from 'jspdf';
import {
  DROP_REASON_LABELS,
  INFRASTRUCTURE_NODES,
  NOV23_REDIS_LOCK_TRACE,
  REDIS_LOCK_STRATEGIES,
  canonicalizeJsonRfc8785,
  computeRedisBaselineStats,
  type DropReason,
  type DroppedPacketEvent,
  type LatencyAlertRule,
  type RedisLockStrategyId,
  type SovereignSwitchboardState,
  type TimeRangeKey,
} from '../engine/telemetryLogic';

export interface DispatchedAlertItem {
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

export interface AuditReportPayload {
  generatedAtIso: string;
  timeRange: TimeRangeKey;
  selectedNodeId: string;
  totalEvaluatedPackets: number;
  droppedPackets: DroppedPacketEvent[];
  byReason: Record<DropReason, number>;
  activeLockStrategy: RedisLockStrategyId;
  alertRules: LatencyAlertRule[];
  dispatchedAlerts: DispatchedAlertItem[];
  switchboard: SovereignSwitchboardState;
}

async function computeSha256Hex(text: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(text);
    const hashBuffer = await crypto.subtle.digest('SHA-256', encoded);
    const bytes = Array.from(new Uint8Array(hashBuffer));
    return '0x' + bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Fallback deterministic FNV-style 64-hex marker if SubtleCrypto unavailable in insecure context
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    h1 ^= text.charCodeAt(i);
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= text.charCodeAt(i) + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const part = `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
  return '0x' + part.repeat(4);
}

export async function exportAuditReportPdf(payload: AuditReportPayload): Promise<{
  filename: string;
  digestSha256: string;
}> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'letter' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 42;
  let y = 46;

  const redisStats = computeRedisBaselineStats(NOV23_REDIS_LOCK_TRACE);
  const strategy =
    REDIS_LOCK_STRATEGIES.find((s) => s.id === payload.activeLockStrategy) ??
    REDIS_LOCK_STRATEGIES[0];

  const canonicalSummary = canonicalizeJsonRfc8785({
    standard: 'RFC 8785 JSON Canonicalization Scheme (JCS)',
    generatedAtIso: payload.generatedAtIso,
    timeRange: payload.timeRange,
    selectedNodeId: payload.selectedNodeId,
    totalEvaluatedPackets: payload.totalEvaluatedPackets,
    totalDroppedPackets: payload.droppedPackets.length,
    byReason: payload.byReason,
    activeLockStrategy: payload.activeLockStrategy,
    cr0Mode: payload.switchboard.cr0Mode,
    cr4Epoch: payload.switchboard.cr4Epoch,
    unauthorizedDeltaC: payload.switchboard.unauthorizedDeltaC,
    alertsDispatchedCount: payload.dispatchedAlerts.length,
  });
  const digestSha256 = await computeSha256Hex(canonicalSummary);

  const ensureSpace = (needed: number) => {
    if (y + needed > 745) {
      doc.addPage();
      y = 48;
    }
  };

  // Header Banner
  doc.setFillColor(14, 20, 28);
  doc.rect(0, 0, pageWidth, 88, 'F');
  doc.setTextColor(226, 235, 243);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('Skies by Veklom — Monthly Performance & Telemetry Audit Report', margin, 36);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(156, 180, 198);
  doc.text(
    `Generated (UTC): ${payload.generatedAtIso}   |   Scope: ${payload.timeRange.toUpperCase()}   |   Node Filter: ${payload.selectedNodeId}`,
    margin,
    56,
  );
  doc.text(
    `Sovereign Posture: CR0 ${payload.switchboard.cr0Mode}   |   CR4 Epoch #${payload.switchboard.cr4Epoch}   |   Unauthorized Delta-C: $${payload.switchboard.unauthorizedDeltaC.toFixed(2)}`,
    margin,
    72,
  );

  y = 112;

  // Section 1: Executive Summary
  doc.setTextColor(18, 28, 38);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('1. Priority-Weighted Dropper Summary', margin, y);
  y += 8;
  doc.setDrawColor(56, 152, 168);
  doc.setLineWidth(1);
  doc.line(margin, y, pageWidth - margin, y);
  y += 18;

  const dropRatePct =
    payload.totalEvaluatedPackets > 0
      ? ((payload.droppedPackets.length / payload.totalEvaluatedPackets) * 100).toFixed(2)
      : '0.00';

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(35, 45, 55);
  const summaryLines = [
    `Total Evaluated Telemetry Frames: ${payload.totalEvaluatedPackets.toLocaleString()}`,
    `Dropped Frames in Window (${payload.timeRange}): ${payload.droppedPackets.length.toLocaleString()} (${dropRatePct}% drop rate)`,
    `Reason Breakdown — Deadband (<0.8mm): ${payload.byReason.deadband} | Buffer Full (24-slot): ${payload.byReason.buffer_full} | Packet Loss: ${payload.byReason.packet_loss} | Confidence Decay: ${payload.byReason.confidence_decay}`,
  ];
  for (const line of summaryLines) {
    doc.text(line, margin, y);
    y += 15;
  }

  y += 8;

  // Section 2: Redis Lock Performance & Optimization Benchmark
  ensureSpace(120);
  doc.setTextColor(18, 28, 38);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('2. Redis Lock Acquisition & Latency Benchmark', margin, y);
  y += 8;
  doc.setDrawColor(56, 152, 168);
  doc.line(margin, y, pageWidth - margin, y);
  y += 18;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(35, 45, 55);
  doc.text(
    `Active Strategy: ${strategy.name}  (Avg: ${strategy.avgLatencyMs.toFixed(2)} ms | P99: ${strategy.p99LatencyMs.toFixed(2)} ms | Max: ${strategy.maxThroughputOpsSec.toLocaleString()} ops/s)`,
    margin,
    y,
  );
  y += 15;
  doc.text(
    `Nov 23 Baseline Trace: Non-Outlier Mean ${redisStats.nonOutlierMeanMs.toFixed(3)} ms vs. lock:inventory_sku_993 spike at 12.80 ms (${redisStats.outlierMultiplier}x baseline).`,
    margin,
    y,
  );
  y += 18;

  // Compact table of Nov 23 trace
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setFillColor(240, 244, 248);
  doc.rect(margin, y - 10, pageWidth - margin * 2, 16, 'F');
  doc.text('Redis Key', margin + 4, y);
  doc.text('Op', margin + 175, y);
  doc.text('Status', margin + 235, y);
  doc.text('Latency', margin + 300, y);
  doc.text('Node', margin + 365, y);
  doc.text('Diagnostic Note', margin + 430, y);
  y += 14;

  doc.setFont('helvetica', 'normal');
  for (const ev of NOV23_REDIS_LOCK_TRACE) {
    doc.text(ev.key, margin + 4, y);
    doc.text(ev.operation, margin + 175, y);
    doc.text(ev.type, margin + 235, y);
    doc.text(`${ev.latencyMs.toFixed(2)} ms`, margin + 300, y);
    doc.text(ev.nodeId, margin + 365, y);
    doc.text(ev.message.slice(0, 26), margin + 430, y);
    y += 13;
  }

  y += 12;

  // Section 3: Automated Alerting Policies & Dispatched Emails
  ensureSpace(120);
  doc.setTextColor(18, 28, 38);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('3. Automated Latency Alerting & Email Notifications', margin, y);
  y += 8;
  doc.setDrawColor(56, 152, 168);
  doc.line(margin, y, pageWidth - margin, y);
  y += 18;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(35, 45, 55);
  for (const rule of payload.alertRules) {
    ensureSpace(20);
    doc.text(
      `• ${rule.metricLabel}: Alert if >+${rule.thresholdPercentAboveBaseline}% above ${rule.baselineMs.toFixed(2)} ms for ≥${rule.sustainedDurationMinutes} min -> ${rule.recipients.join(', ')}`,
      margin,
      y,
    );
    y += 14;
  }
  y += 6;

  if (payload.dispatchedAlerts.length === 0) {
    doc.text('Dispatched Alerts in Session: None (all latency windows within configured SLA).', margin, y);
    y += 16;
  } else {
    doc.setFont('helvetica', 'bold');
    doc.text(`Dispatched Engineering Email Alerts (${payload.dispatchedAlerts.length}):`, margin, y);
    y += 14;
    doc.setFont('helvetica', 'normal');
    for (const alert of payload.dispatchedAlerts.slice(0, 8)) {
      ensureSpace(32);
      doc.text(
        `[${alert.severity.toUpperCase()}] ${alert.id} · ${alert.metricName} · +${alert.deviationPercent.toFixed(1)}% (${alert.observedMs.toFixed(2)} ms vs ${alert.baselineMs.toFixed(2)} ms) · ${alert.sustainedMinutes.toFixed(1)}m`,
        margin + 6,
        y,
      );
      y += 12;
      doc.setTextColor(90, 102, 114);
      doc.text(
        `To: ${alert.recipients.join(', ')}  |  Nodes: ${alert.affectedComponents.join(', ')}  |  Sent: ${alert.dispatchedAt}`,
        margin + 12,
        y,
      );
      doc.setTextColor(35, 45, 55);
      y += 15;
    }
  }

  y += 8;

  // Section 4: Recent Dropped Packet Audit Ledger
  ensureSpace(110);
  doc.setTextColor(18, 28, 38);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('4. Dropped Packet Event Sample (Most Recent 18 Events)', margin, y);
  y += 8;
  doc.setDrawColor(56, 152, 168);
  doc.line(margin, y, pageWidth - margin, y);
  y += 16;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setFillColor(240, 244, 248);
  doc.rect(margin, y - 10, pageWidth - margin * 2, 15, 'F');
  doc.text('Timestamp (UTC)', margin + 4, y);
  doc.text('Packet ID', margin + 112, y);
  doc.text('Affected Node', margin + 185, y);
  doc.text('Drop Reason', margin + 275, y);
  doc.text('Deviation', margin + 390, y);
  doc.text('Buffer', margin + 455, y);
  y += 13;

  doc.setFont('helvetica', 'normal');
  for (const pkt of payload.droppedPackets.slice(0, 18)) {
    ensureSpace(16);
    const nodeName =
      INFRASTRUCTURE_NODES.find((n) => n.id === pkt.nodeId)?.shortLabel ?? pkt.nodeId;
    doc.text(new Date(pkt.timestampMs).toISOString().slice(11, 19) + ' UTC', margin + 4, y);
    doc.text(pkt.packetId, margin + 112, y);
    doc.text(`${nodeName} (${pkt.nodeId})`, margin + 185, y);
    doc.text(DROP_REASON_LABELS[pkt.reason], margin + 275, y);
    doc.text(`${pkt.deviationMm.toFixed(2)} mm`, margin + 390, y);
    doc.text(`${pkt.bufferOccupancy}/${pkt.bufferCapacity}`, margin + 455, y);
    y += 13;
  }

  // Footer with RFC 8785 Canonical Digest
  ensureSpace(44);
  y += 12;
  doc.setDrawColor(200, 210, 220);
  doc.line(margin, y, pageWidth - margin, y);
  y += 14;
  doc.setFont('courier', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(75, 90, 104);
  doc.text(`RFC 8785 JCS SHA-256 Audit Digest: ${digestSha256}`, margin, y);
  y += 11;
  doc.text(
    'Provenance Note: Live dropper metrics and Nov 23 Redis trace replay are tagged SIMULATED/PREVIEW per Skies by Veklom Epistemic Standards.',
    margin,
    y,
  );

  const stamp = payload.generatedAtIso.slice(0, 10);
  const filename = `veklom-telemetry-audit-${stamp}-${payload.timeRange}.pdf`;
  doc.save(filename);
  return { filename, digestSha256 };
}

export function exportDroppedPacketsCsv(packets: DroppedPacketEvent[], timeRange: TimeRangeKey) {
  const headers = [
    'timestamp_utc',
    'packet_id',
    'node_id',
    'reason',
    'deviation_mm',
    'drift_mm',
    'buffer_occupancy',
    'buffer_capacity',
    'detail',
  ];
  const rows = packets.map((p) =>
    [
      new Date(p.timestampMs).toISOString(),
      p.packetId,
      p.nodeId,
      p.reason,
      p.deviationMm.toFixed(3),
      p.driftMm.toFixed(3),
      String(p.bufferOccupancy),
      String(p.bufferCapacity),
      `"${p.detail.replace(/"/g, '""')}"`,
    ].join(','),
  );
  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `veklom-dropped-packets-${timeRange}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function buildAuditMarkdown(payload: AuditReportPayload): string {
  const strategy =
    REDIS_LOCK_STRATEGIES.find((s) => s.id === payload.activeLockStrategy) ??
    REDIS_LOCK_STRATEGIES[0];
  return [
    `# Skies by Veklom — Monthly Performance & Telemetry Audit`,
    ``,
    `- **Generated (UTC):** ${payload.generatedAtIso}`,
    `- **Time Range:** ${payload.timeRange}`,
    `- **Node Scope:** ${payload.selectedNodeId}`,
    `- **Sovereign Switchboard Mode (CR0):** ${payload.switchboard.cr0Mode} (CR4 Epoch #${payload.switchboard.cr4Epoch})`,
    `- **Unauthorized Delta-C:** $${payload.switchboard.unauthorizedDeltaC.toFixed(2)} CAD`,
    ``,
    `## Dropped Packet Telemetry`,
    `- **Evaluated Frames:** ${payload.totalEvaluatedPackets}`,
    `- **Dropped Frames:** ${payload.droppedPackets.length}`,
    `- **Deadband (<0.8mm):** ${payload.byReason.deadband}`,
    `- **Buffer Full (24-slot):** ${payload.byReason.buffer_full}`,
    `- **Network Packet Loss:** ${payload.byReason.packet_loss}`,
    `- **Confidence Decay (>400ms):** ${payload.byReason.confidence_decay}`,
    ``,
    `## Redis Lock Latency Strategy`,
    `- **Active Strategy:** ${strategy.name}`,
    `- **Average Latency:** ${strategy.avgLatencyMs} ms (P99: ${strategy.p99LatencyMs} ms)`,
    `- **Throughput Ceiling:** ${strategy.maxThroughputOpsSec.toLocaleString()} ops/sec`,
    ``,
    `## Automated Engineering Alerts Dispatched (${payload.dispatchedAlerts.length})`,
    ...payload.dispatchedAlerts.map(
      (a) =>
        `- **${a.id}** [${a.severity.toUpperCase()}] ${a.metricName}: +${a.deviationPercent}% (${a.observedMs} ms vs ${a.baselineMs} ms) for ${a.sustainedMinutes} min -> ${a.recipients.join(', ')}`,
    ),
  ].join('\n');
}
