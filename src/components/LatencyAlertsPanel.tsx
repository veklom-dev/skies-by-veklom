import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Mail,
  Send,
  Sliders,
} from 'lucide-react';
import {
  NOV23_REDIS_LOCK_TRACE,
  REDIS_LOCK_STRATEGIES,
  computeRedisBaselineStats,
  evaluateLatencyAlertRule,
  type LatencyAlertRule,
  type LatencyMetricSample,
  type RedisLockStrategyId,
} from '../engine/telemetryLogic';
import type { DispatchedAlertItem } from '../utils/pdfExporter';

export interface LatencyAlertsPanelProps {
  activeStrategy: RedisLockStrategyId;
  latencySeries: LatencyMetricSample[];
  rules: LatencyAlertRule[];
  dispatchedAlerts: DispatchedAlertItem[];
  isDispatching: boolean;
  dispatchError: string | null;
  onSelectStrategy: (strategy: RedisLockStrategyId) => void;
  onSaveRule: (rule: LatencyAlertRule) => void;
  onSimulateBreachAndDispatch: (ruleId: string) => void;
  onAcknowledgeAlert: (alertId: string) => void;
}

export const LatencyAlertsPanel: React.FC<LatencyAlertsPanelProps> = ({
  activeStrategy,
  latencySeries,
  rules,
  dispatchedAlerts,
  isDispatching,
  dispatchError,
  onSelectStrategy,
  onSaveRule,
  onSimulateBreachAndDispatch,
  onAcknowledgeAlert,
}) => {
  const [editingRuleId, setEditingRuleId] = useState<string>(rules[0]?.id ?? 'rule-redis-lock');
  const [selectedEmailId, setSelectedEmailId] = useState<string | null>(
    dispatchedAlerts[0]?.id ?? null,
  );
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const activeRule = rules.find((r) => r.id === editingRuleId) ?? rules[0];
  const [thresholdPct, setThresholdPct] = useState<string>(
    String(activeRule?.thresholdPercentAboveBaseline ?? 10),
  );
  const [sustainedMins, setSustainedMins] = useState<string>(
    String(activeRule?.sustainedDurationMinutes ?? 5),
  );
  const [recipientsText, setRecipientsText] = useState<string>(
    activeRule?.recipients.join(', ') ?? 'eng-oncall@veklom.com',
  );
  const [formError, setFormError] = useState<string | null>(null);

  const handleSelectRuleTab = (rule: LatencyAlertRule) => {
    setEditingRuleId(rule.id);
    setThresholdPct(String(rule.thresholdPercentAboveBaseline));
    setSustainedMins(String(rule.sustainedDurationMinutes));
    setRecipientsText(rule.recipients.join(', '));
    setFormError(null);
    setSavedNotice(null);
  };

  const handleSubmitRule = (e: React.FormEvent) => {
    e.preventDefault();
    const pct = Number(thresholdPct);
    const mins = Number(sustainedMins);
    const emails = recipientsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (!Number.isFinite(pct) || pct <= 0 || pct > 500) {
      setFormError('Threshold percentage must be between 1% and 500%.');
      return;
    }
    if (!Number.isFinite(mins) || mins < 1 || mins > 120) {
      setFormError('Sustained duration must be between 1 and 120 minutes.');
      return;
    }
    if (emails.length === 0 || emails.some((em) => !em.includes('@'))) {
      setFormError('Provide at least one valid engineering email address.');
      return;
    }

    setFormError(null);
    onSaveRule({
      ...activeRule,
      thresholdPercentAboveBaseline: pct,
      sustainedDurationMinutes: mins,
      recipients: emails,
    });
    setSavedNotice(`Policy updated for ${activeRule.metricLabel}.`);
  };

  const redisStats = useMemo(() => computeRedisBaselineStats(NOV23_REDIS_LOCK_TRACE), []);

  const ruleEvaluations = useMemo(
    () => rules.map((r) => evaluateLatencyAlertRule(r, latencySeries)),
    [rules, latencySeries],
  );

  const activeEval =
    ruleEvaluations.find((ev) => ev.ruleId === activeRule.id) ?? ruleEvaluations[0];

  const selectedEmail =
    dispatchedAlerts.find((a) => a.id === selectedEmailId) ?? dispatchedAlerts[0] ?? null;

  // Build SVG coordinates for the selected rule's live latency curve
  const maxSeriesVal = Math.max(
    activeEval ? activeEval.thresholdMs * 1.4 : 2,
    ...latencySeries.map((s) =>
      activeRule.metricKey === 'redis_lock_acquisition' ? s.redisLockMs : s.telemetryUpdateMs,
    ),
  );

  const polylinePoints = latencySeries
    .map((sample, idx) => {
      const x = 44 + (idx / Math.max(1, latencySeries.length - 1)) * 576;
      const val =
        activeRule.metricKey === 'redis_lock_acquisition'
          ? sample.redisLockMs
          : sample.telemetryUpdateMs;
      const y = 175 - (val / maxSeriesVal) * 145;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const thresholdLineY = activeEval
    ? 175 - (activeEval.thresholdMs / maxSeriesVal) * 145
    : 120;

  return (
    <div className="mx-auto max-w-[1380px] space-y-6 px-6 py-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1E2A38] pb-5">
        <div>
          <p className="text-xs font-medium text-[#8CA3B8]">
            Automated SLA Guardrails · Redis Lock Optimization &amp; Engineering Email Dispatch
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white">
            Latency Anomaly Monitor &amp; Automated Alerting
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isDispatching}
            onClick={() => onSimulateBreachAndDispatch(activeRule.id)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#D99B26] px-4 py-2 text-xs font-semibold text-[#0B1017] transition-colors hover:bg-[#EBB03E] disabled:opacity-60"
          >
            <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
            {isDispatching ? 'Dispatching Email...' : 'Simulate Sustained Breach (>5m)'}
          </button>
        </div>
      </div>

      {dispatchError && (
        <div role="alert" className="rounded-lg border border-[#6E2228] bg-[#2D1115] px-4 py-3 text-xs text-[#FECACA]">
          {dispatchError}
        </div>
      )}

      {/* Top Row: Redis Lock Strategy Benchmark + Live Latency Threshold Chart */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Redis Lock Optimization Switcher & Nov 23 Trace */}
        <section className="rounded-xl border border-[#1E2A38] bg-[#101720] p-5 lg:col-span-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Redis Lock Strategy Benchmark
              </h2>
              <p className="mt-0.5 text-xs text-[#8CA3B8]">
                Nov 23 Trace: non-outlier mean{' '}
                <span className="font-mono text-[#E2EBF3]">{redisStats.nonOutlierMeanMs.toFixed(3)} ms</span> ·{' '}
                <span className="font-mono text-[#F59E0B]">lock:inventory_sku_993</span> spiked to{' '}
                <span className="font-mono text-[#F59E0B]">12.80 ms ({redisStats.outlierMultiplier}×)</span>
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-2.5">
            {REDIS_LOCK_STRATEGIES.map((spec) => {
              const isSelected = activeStrategy === spec.id;
              const widthPct = Math.max(4, Math.min(100, (spec.avgLatencyMs / 12.8) * 100));
              return (
                <button
                  key={spec.id}
                  type="button"
                  onClick={() => onSelectStrategy(spec.id)}
                  className={`block w-full rounded-lg border p-3 text-left transition-colors ${
                    isSelected
                      ? 'border-[#3898A8] bg-[#132530]'
                      : 'border-[#1E2A38] bg-[#0D131B] hover:border-[#2C3E50]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">{spec.name}</span>
                    <span className="font-mono text-xs tabular-nums text-[#E2EBF3]">
                      {spec.avgLatencyMs.toFixed(2)} ms avg · {spec.maxThroughputOpsSec.toLocaleString()} ops/s
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-3">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#1C2836]">
                      <div
                        className={`h-full ${
                          spec.id === 'evalsha_legacy'
                            ? 'bg-[#DC2626]'
                            : spec.id === 'atomic_set_nx_px'
                              ? 'bg-[#F59E0B]'
                              : 'bg-[#10B981]'
                        }`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                    <span className="w-24 text-right font-mono text-[11px] tabular-nums text-[#8CA3B8]">
                      {spec.reductionPercent > 0 ? `-${spec.reductionPercent}% latency` : 'Baseline spike'}
                    </span>
                  </div>
                  <div className="mt-1.5 font-mono text-[11px] text-[#7D94A8]">{spec.command}</div>
                </button>
              );
            })}
          </div>

          {/* Nov 23 5-Event Redis Trace Compact Table */}
          <div className="mt-4 overflow-x-auto border-t border-[#1E2A38] pt-3">
            <table className="w-full text-left text-[11px]">
              <thead>
                <tr className="text-[#7D94A8]">
                  <th className="pb-1.5 font-medium">Key / Resource</th>
                  <th className="pb-1.5 font-medium">Op</th>
                  <th className="pb-1.5 font-medium">Status</th>
                  <th className="pb-1.5 text-right font-medium">Latency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#192330] font-mono tabular-nums">
                {NOV23_REDIS_LOCK_TRACE.map((ev) => {
                  const isOutlier = ev.key === 'lock:inventory_sku_993';
                  return (
                    <tr key={ev.id}>
                      <td className={`py-1.5 ${isOutlier ? 'font-semibold text-[#FBBF24]' : 'text-[#CBD8E4]'}`}>
                        {ev.key}
                      </td>
                      <td className="py-1.5 text-[#8CA3B8]">{ev.operation}</td>
                      <td
                        className={`py-1.5 ${
                          ev.type === 'failed'
                            ? 'text-[#F59E0B]'
                            : ev.type === 'released'
                              ? 'text-[#67C6D6]'
                              : 'text-[#10B981]'
                        }`}
                      >
                        {ev.type}
                      </td>
                      <td
                        className={`py-1.5 text-right ${
                          isOutlier ? 'font-semibold text-[#FBBF24]' : 'text-[#E2EBF3]'
                        }`}
                      >
                        {ev.latencyMs.toFixed(2)} ms
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Live Threshold Chart & Rule Configuration */}
        <section className="flex flex-col justify-between rounded-xl border border-[#1E2A38] bg-[#101720] p-5 lg:col-span-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 rounded-lg bg-[#0B1017] p-1">
                {rules.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => handleSelectRuleTab(r)}
                    className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      activeRule.id === r.id
                        ? 'bg-[#3898A8] text-[#071016]'
                        : 'text-[#8CA3B8] hover:text-white'
                    }`}
                  >
                    {r.metricLabel}
                  </button>
                ))}
              </div>

              {activeEval && (
                <div
                  className={`inline-flex items-center gap-1.5 font-mono text-xs font-semibold ${
                    activeEval.triggered ? 'text-[#F87171]' : 'text-[#10B981]'
                  }`}
                >
                  {activeEval.triggered ? (
                    <>
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                      BREACHING ({activeEval.sustainedMinutes.toFixed(1)}m)
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      NOMINAL
                    </>
                  )}
                </div>
              )}
            </div>

            {/* SVG Latency Curve vs Threshold Line */}
            <div className="mt-4 rounded-lg border border-[#1A2431] bg-[#0B1017] p-3">
              <svg
                viewBox="0 0 640 195"
                className="h-44 w-full"
                role="img"
                aria-label="Live latency curve compared against baseline alert threshold"
              >
                {[0, 0.5, 1].map((f, i) => {
                  const y = 175 - f * 145;
                  return (
                    <g key={i}>
                      <line x1={44} y1={y} x2={620} y2={y} stroke="#1B2634" />
                      <text
                        x={38}
                        y={y + 3}
                        textAnchor="end"
                        fill="#7D94A8"
                        fontSize="9.5"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {(maxSeriesVal * f).toFixed(1)}
                      </text>
                    </g>
                  );
                })}

                {/* Threshold line */}
                <line
                  x1={44}
                  y1={thresholdLineY}
                  x2={620}
                  y2={thresholdLineY}
                  stroke="#F59E0B"
                  strokeWidth="1.5"
                  strokeDasharray="5 4"
                />
                <text
                  x={618}
                  y={Math.max(14, thresholdLineY - 5)}
                  textAnchor="end"
                  fill="#FBBF24"
                  fontSize="9.5"
                  fontFamily="JetBrains Mono, monospace"
                >
                  Alert Threshold: {activeEval?.thresholdMs.toFixed(2)} ms (+{activeRule.thresholdPercentAboveBaseline}%)
                </text>

                {/* Observed latency polyline */}
                <polyline
                  fill="none"
                  stroke={activeEval?.triggered ? '#F87171' : '#3898A8'}
                  strokeWidth="2.2"
                  points={polylinePoints}
                />
              </svg>
              <div className="mt-1 flex items-center justify-between font-mono text-[11px] tabular-nums text-[#8CA3B8]">
                <span>Baseline: {activeRule.baselineMs.toFixed(2)} ms</span>
                <span>Observed: {activeEval?.observedMs.toFixed(2) ?? '0.00'} ms</span>
                <span>Window: 20m rolling</span>
              </div>
            </div>

            {/* Editable Alert Policy Form */}
            <form onSubmit={handleSubmitRule} className="mt-4 space-y-3 border-t border-[#1E2A38] pt-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Sliders className="h-3.5 w-3.5 text-[#3898A8]" aria-hidden="true" />
                Configure Automated Threshold &amp; Engineering Recipients
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="alert-threshold-pct" className="block text-[11px] text-[#8CA3B8]">
                    Deviation Threshold (% above baseline)
                  </label>
                  <input
                    id="alert-threshold-pct"
                    type="number"
                    min={1}
                    max={500}
                    value={thresholdPct}
                    onChange={(e) => setThresholdPct(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#243446] bg-[#0B1017] px-3 py-1.5 font-mono text-xs text-white focus:border-[#3898A8] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="alert-sustained-mins" className="block text-[11px] text-[#8CA3B8]">
                    Sustained Duration (minutes)
                  </label>
                  <input
                    id="alert-sustained-mins"
                    type="number"
                    min={1}
                    max={120}
                    value={sustainedMins}
                    onChange={(e) => setSustainedMins(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#243446] bg-[#0B1017] px-3 py-1.5 font-mono text-xs text-white focus:border-[#3898A8] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="alert-recipients" className="block text-[11px] text-[#8CA3B8]">
                  Engineering Team Email Recipients (comma-separated)
                </label>
                <input
                  id="alert-recipients"
                  type="text"
                  value={recipientsText}
                  onChange={(e) => setRecipientsText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#243446] bg-[#0B1017] px-3 py-1.5 font-mono text-xs text-white focus:border-[#3898A8] focus:outline-none"
                />
              </div>

              {formError && <p className="text-xs text-[#F87171]">{formError}</p>}
              {savedNotice && <p className="text-xs text-[#10B981]">{savedNotice}</p>}

              <div className="flex items-center justify-end gap-2">
                <button
                  type="submit"
                  className="rounded-lg border border-[#2C6E7A] bg-[#132630] px-3.5 py-1.5 text-xs font-medium text-[#DDF4F8] transition-colors hover:bg-[#1A3542]"
                >
                  Save Alert Rule
                </button>
              </div>
            </form>
          </div>
        </section>
      </div>

      {/* Bottom Section: Engineering Email Notification Dispatch Log & Email Inspector */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-[#1E2A38] bg-[#101720] lg:col-span-6">
          <div className="flex items-center justify-between border-b border-[#1E2A38] px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Send className="h-4 w-4 text-[#3898A8]" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-white">
                Engineering Email Dispatch Log
              </h2>
            </div>
            <span className="font-mono text-xs tabular-nums text-[#8CA3B8]" data-testid="dispatched-alerts-count">
              {dispatchedAlerts.length} sent
            </span>
          </div>

          <div className="divide-y divide-[#1A2431]">
            {dispatchedAlerts.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#8CA3B8]">
                No threshold breaches dispatched yet. Click &ldquo;Simulate Sustained Breach (&gt;5m)&rdquo; to verify automated engineering email delivery.
              </div>
            ) : (
              dispatchedAlerts.map((alert) => {
                const isSelected = selectedEmail?.id === alert.id;
                return (
                  <button
                    key={alert.id}
                    type="button"
                    onClick={() => setSelectedEmailId(alert.id)}
                    className={`block w-full px-5 py-3.5 text-left transition-colors hover:bg-[#15202D] ${
                      isSelected ? 'bg-[#142430]' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-white">
                        {alert.id} · {alert.metricName}
                      </span>
                      <span
                        className={`font-mono text-[11px] font-semibold ${
                          alert.acknowledged
                            ? 'text-[#10B981]'
                            : alert.severity === 'critical'
                              ? 'text-[#F87171]'
                              : 'text-[#FBBF24]'
                        }`}
                      >
                        {alert.acknowledged ? 'ACKNOWLEDGED' : alert.severity.toUpperCase()}
                      </span>
                    </div>
                    <div className="mt-1 font-mono text-[11px] tabular-nums text-[#9CB0C2]">
                      +{alert.deviationPercent.toFixed(1)}% ({alert.observedMs.toFixed(2)} ms vs{' '}
                      {alert.baselineMs.toFixed(2)} ms) · {alert.sustainedMinutes.toFixed(1)}m sustained
                    </div>
                    <div className="mt-1 truncate text-[11px] text-[#7D94A8]">
                      To: {alert.recipients.join(', ')} · Nodes: {alert.affectedComponents.join(', ')}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Full Formatted Engineering Email Preview */}
        <section className="rounded-xl border border-[#1E2A38] bg-[#101720] p-5 lg:col-span-6">
          <div className="flex items-center justify-between border-b border-[#1E2A38] pb-3">
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-[#3898A8]" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-white">Dispatched Email Payload Preview</h2>
            </div>
            {selectedEmail && !selectedEmail.acknowledged && (
              <button
                type="button"
                onClick={() => onAcknowledgeAlert(selectedEmail.id)}
                className="rounded-md border border-[#1E4D3C] bg-[#0F2720] px-2.5 py-1 text-[11px] font-medium text-[#B7F2D8] transition-colors hover:bg-[#15382E]"
              >
                Acknowledge Incident
              </button>
            )}
          </div>

          {selectedEmail ? (
            <div className="mt-3 space-y-2.5 text-xs">
              <div className="grid grid-cols-[76px_1fr] gap-y-1.5 text-[11px]">
                <span className="text-[#7D94A8]">To</span>
                <span className="font-mono text-[#E2EBF3]">{selectedEmail.recipients.join(', ')}</span>
                <span className="text-[#7D94A8]">Subject</span>
                <span className="font-semibold text-white">{selectedEmail.subject}</span>
                <span className="text-[#7D94A8]">Sent UTC</span>
                <span className="font-mono text-[#9CB0C2]">{selectedEmail.dispatchedAt}</span>
                <span className="text-[#7D94A8]">Digest</span>
                <span className="truncate font-mono text-[#67C6D6]">
                  {selectedEmail.canonicalDigestSha256}
                </span>
              </div>

              <pre className="mt-3 max-h-56 overflow-auto whitespace-pre-wrap rounded-lg border border-[#1A2431] bg-[#090D12] p-3.5 font-mono text-[11px] leading-relaxed text-[#CBD8E4]">
                {selectedEmail.body}
              </pre>
            </div>
          ) : (
            <div className="py-10 text-center text-xs text-[#7D94A8]">
              Select a dispatched alert from the log to inspect its engineering email notification and RFC 8785 SHA-256 digest.
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
