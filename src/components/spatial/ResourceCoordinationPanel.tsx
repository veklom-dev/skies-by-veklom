import React from 'react';
import { Activity, Check, Lock, RefreshCw, ShieldAlert, ShieldCheck, Square } from 'lucide-react';
import {
  evaluateActionGate,
  ResourceCoordinationState,
  SequencerBusSnapshot,
} from '../../engine/switchboardCoordinationEngine';
import { analyzeRedisLockOutlier } from '../../engine/spatialWorkspaceEngine';

interface ResourceCoordinationPanelProps {
  coordination: ResourceCoordinationState;
  bus: SequencerBusSnapshot;
  onSelectResource: (resourceId: string) => void;
  onRenewLease: (resourceId: string) => void;
  onApproveCommit: (resourceId: string) => void;
  onSimulateStaleFence: (resourceId: string) => void;
  onEmergencyStop: (resourceId: string) => void;
}

const STATE_BADGE: Record<string, { label: string; cls: string }> = {
  held: { label: 'Held', cls: 'text-sky-300 border-sky-500/35 bg-sky-500/10' },
  'awaiting-approval': {
    label: 'Awaiting approval',
    cls: 'text-amber-300 border-amber-500/40 bg-amber-500/10',
  },
  acquiring: { label: 'Acquiring', cls: 'text-slate-300 border-slate-600 bg-slate-800/70' },
  released: { label: 'Released', cls: 'text-emerald-300 border-emerald-500/35 bg-emerald-500/10' },
  'fenced-estop': { label: 'Fenced E-Stop', cls: 'text-rose-300 border-rose-500/40 bg-rose-500/10' },
};

export function ResourceCoordinationPanel({
  coordination,
  bus,
  onSelectResource,
  onRenewLease,
  onApproveCommit,
  onSimulateStaleFence,
  onEmergencyStop,
}: ResourceCoordinationPanelProps) {
  const selected =
    coordination.resources.find((r) => r.id === coordination.selectedResourceId) ??
    coordination.resources[0];
  const gateOpen = evaluateActionGate(selected.gate);
  const redisOutlier = analyzeRedisLockOutlier();

  return (
    <div
      role="tabpanel"
      aria-label="Resource Coordination and Lock Acquisition Monitor"
      className="pointer-events-auto border border-slate-700/80 bg-[#0d1420] rounded-xl px-4 py-3 shadow-2xl space-y-2.5"
    >
      {/* Top: Compact CR0-CR4 Virtual Register Bus Strip + Nov 23 Redis 12.80ms Outlier */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800/90">
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
          {bus.registers.map((reg) => (
            <span
              key={reg.register}
              title={`${reg.designation}: ${reg.mandate}`}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-800 bg-slate-900/90 text-slate-300"
            >
              <span className="text-sky-400 font-semibold">{reg.register}</span>
              <span className="text-white">{reg.hexValue}</span>
            </span>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono text-slate-400 tabular-nums">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-amber-500/40 bg-amber-500/10 text-amber-200">
            <Activity className="w-3 h-3 text-amber-400" aria-hidden="true" />
            Nov 23 Redis Outlier: {redisOutlier.outlierKey} {redisOutlier.outlierLatencyMs.toFixed(2)} ms ({redisOutlier.outlierMultiplier}× vs {redisOutlier.normalMeanMs} ms mean · fail-fast {redisOutlier.failFastLatencyMs} ms)
          </span>
          <span>
            Stale Blocked: <span className="text-white">{coordination.staleWritesBlocked}</span>
          </span>
        </div>
      </div>

      {/* Main Split: Left 4-Row Resource Lock Table | Right Enforcement & Action Gate */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Left: Coordinated Resources */}
        <div className="lg:col-span-7 space-y-1">
          <div className="grid grid-cols-12 px-2 text-[10px] font-mono uppercase tracking-wider text-slate-500">
            <span className="col-span-3">Resource</span>
            <span className="col-span-3">Owner</span>
            <span className="col-span-3">State</span>
            <span className="col-span-1 text-right">Lease</span>
            <span className="col-span-2 text-right">Waiting</span>
          </div>
          {coordination.resources.map((res) => {
            const isSelected = res.id === selected.id;
            const badge = STATE_BADGE[res.state] ?? STATE_BADGE.held;
            return (
              <button
                key={res.id}
                type="button"
                onClick={() => onSelectResource(res.id)}
                aria-pressed={isSelected}
                className={`w-full grid grid-cols-12 items-center px-2.5 py-1.5 rounded-lg border text-left text-[11px] transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-sky-500/70 bg-slate-900 text-white'
                    : 'border-slate-800/80 bg-slate-900/45 text-slate-300 hover:border-slate-700'
                }`}
              >
                <span className="col-span-3 font-medium truncate pr-1">{res.resource}</span>
                <span className="col-span-3 text-slate-400 truncate pr-1">{res.currentOwner}</span>
                <span className="col-span-3 pr-1">
                  <span
                    className={`inline-block px-1.5 py-0.5 rounded border text-[9px] font-mono whitespace-nowrap ${badge.cls}`}
                  >
                    {badge.label}
                  </span>
                </span>
                <span className="col-span-1 text-right font-mono tabular-nums text-[10px] text-slate-300 pr-1.5">
                  {res.leaseRemainingSec > 0 ? `${res.leaseRemainingSec}s` : '—'}
                </span>
                <span className="col-span-2 text-right text-[10px] text-slate-400 truncate pl-2">
                  {res.waiting.length === 0
                    ? 'None'
                    : res.waiting.length === 1
                      ? res.waiting[0].operation
                      : `${res.waiting.length} jobs`}
                </span>
              </button>
            );
          })}
        </div>

        {/* Right: Selected Resource Coordinator & 5-Predicate Enforcement Gate */}
        <div className="lg:col-span-5 rounded-lg border border-slate-800 bg-slate-900/85 p-2.5 flex flex-col justify-between gap-2">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Lock className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
                <span className="text-xs font-semibold text-white truncate">{selected.resource}</span>
              </div>
              <span className="text-[10px] font-mono text-slate-400 tabular-nums shrink-0">
                Fence #{selected.fenceToken} · {selected.operation}
              </span>
            </div>

            {/* 5-Predicate Enforcement Formula */}
            <div className="flex flex-wrap items-center gap-1 text-[9px] font-mono">
              {[
                { label: 'Policy', ok: selected.gate.policyAllows },
                { label: 'Lease', ok: selected.gate.leaseValid },
                { label: 'Fence', ok: selected.gate.fenceAccepted },
                { label: 'Verify', ok: selected.gate.verificationPasses },
                { label: 'Approval', ok: selected.gate.requiredApprovalPresent },
              ].map((pred) => (
                <span
                  key={pred.label}
                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border ${
                    pred.ok
                      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                      : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                  }`}
                >
                  {pred.ok && <Check className="w-2.5 h-2.5" aria-hidden="true" />}
                  {pred.label}
                </span>
              ))}
              <span
                className={`ml-auto text-[9px] font-semibold ${
                  gateOpen ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {gateOpen ? 'GATE OPEN' : 'GATED'}
              </span>
            </div>

            <p className="text-[10px] font-mono text-slate-300 leading-snug line-clamp-2">
              {selected.lastAuditNote}
            </p>
          </div>

          {/* Action Buttons — Single Crisp Row */}
          <div className="flex flex-wrap items-center gap-1 pt-1.5 border-t border-slate-800/80">
            <button
              type="button"
              onClick={() => onApproveCommit(selected.id)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-semibold bg-emerald-600 text-white hover:bg-emerald-500 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
              Approve &amp; Release
            </button>
            <button
              type="button"
              onClick={() => onRenewLease(selected.id)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-mono bg-slate-800 text-slate-200 hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-3 h-3 shrink-0" aria-hidden="true" />
              Renew
            </button>
            <button
              type="button"
              onClick={() => onSimulateStaleFence(selected.id)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-mono bg-amber-950/70 border border-amber-500/35 text-amber-200 hover:bg-amber-900/70 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ShieldAlert className="w-3 h-3 shrink-0" aria-hidden="true" />
              Stale Fence
            </button>
            <button
              type="button"
              onClick={() => onEmergencyStop(selected.id)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-mono bg-rose-950/70 border border-rose-500/35 text-rose-200 hover:bg-rose-900/70 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Square className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
              E-Stop
            </button>
          </div>
        </div>
      </div>

      <div className="text-[10px] font-mono text-slate-400 flex flex-wrap items-center justify-between gap-2">
        <span className="truncate">
          One resource. One accountable owner. Cloud prepares — authorized owners commit.
        </span>
        <span className="text-slate-300 truncate">{coordination.lastEvent}</span>
      </div>
    </div>
  );
}
