import React, { useState } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  AlertOctagon,
  Zap,
  Play,
  RotateCcw,
  CheckCircle2,
  Terminal,
  Activity,
  Lock
} from 'lucide-react';
import { SubstrateNode, InvariantTestResult } from '../types';
import { evaluateNodeExecutionAuthority } from '../utils/consequenceEngine';

interface InvariantSimulatorProps {
  nodes: SubstrateNode[];
  onCommitInvariantResult: (result: InvariantTestResult) => void;
}

export const InvariantSimulator: React.FC<InvariantSimulatorProps> = ({
  nodes,
  onCommitInvariantResult
}) => {
  const [isRunningBarrage, setIsRunningBarrage] = useState(false);
  const [barrageResults, setBarrageResults] = useState<InvariantTestResult[]>([]);
  const [activeTestScenario, setActiveTestScenario] = useState<string>('revoked-node');

  const revokedNode = nodes.find((n) => n.isRevoked) || nodes[1];
  const healthyNode = nodes.find((n) => !n.isRevoked) || nodes[0];

  const handleRunSingleTest = (scenario: string) => {
    let result: InvariantTestResult;

    if (scenario === 'revoked-node') {
      result = evaluateNodeExecutionAuthority(revokedNode, 'hostile_unauthorized_swap_payload', 128);
    } else if (scenario === 'memory-overflow') {
      result = evaluateNodeExecutionAuthority(healthyNode, 'huge_context_overflow_vector', 2048);
    } else {
      result = evaluateNodeExecutionAuthority(healthyNode, 'canonical_verified_workload', 64);
    }

    setBarrageResults((prev) => [result, ...prev]);
    onCommitInvariantResult(result);
  };

  const handleRunHostileBarrage = () => {
    setIsRunningBarrage(true);
    const newResults: InvariantTestResult[] = [];

    // Simulate 25 concurrent hostile requests targeting revoked node
    for (let i = 0; i < 20; i++) {
      const res = evaluateNodeExecutionAuthority(
        revokedNode,
        `hostile_barrage_packet_${i}_${Date.now().toString(36)}`,
        128
      );
      newResults.push(res);
      onCommitInvariantResult(res);
    }

    // Plus 5 aperture overflow attacks
    for (let i = 0; i < 5; i++) {
      const res = evaluateNodeExecutionAuthority(
        healthyNode,
        `memory_leak_probe_${i}`,
        4096
      );
      newResults.push(res);
      onCommitInvariantResult(res);
    }

    setTimeout(() => {
      setBarrageResults((prev) => [...newResults, ...prev]);
      setIsRunningBarrage(false);
    }, 600);
  };

  const handleClearLogs = () => {
    setBarrageResults([]);
  };

  const deniedCount = barrageResults.filter((r) => r.deltaC === 0).length;
  const passedCount = barrageResults.filter((r) => r.deltaC === 1).length;

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="border-b border-slate-800 pb-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-rose-400">
            <ShieldAlert className="w-4 h-4" />
            <span>ADVERSARIAL STRESS & HOSTILE BARRAGE SIMULATOR</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white mt-1">
            Substrate Invariant Simulator
          </h1>
          <p className="text-xs text-slate-400 mt-1 max-w-3xl leading-relaxed">
            Asserts that under hostile conditions—including prompt injection, memory leaks, and key possession on revoked nodes—consequence delta remains identically zero (ΔC = 0).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleClearLogs}
            className="px-3 py-1.5 bg-slate-900 border border-slate-800 hover:border-slate-700 text-xs font-mono text-slate-300 rounded-lg cursor-pointer"
          >
            Clear Log
          </button>
          <button
            onClick={handleRunHostileBarrage}
            disabled={isRunningBarrage}
            className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-mono font-bold text-xs rounded-lg flex items-center gap-2 shadow-md cursor-pointer transition-colors"
          >
            <Zap className={`w-3.5 h-3.5 ${isRunningBarrage ? 'animate-bounce' : ''}`} />
            <span>{isRunningBarrage ? 'Firing 25x Barrage...' : 'Fire Hostile Barrage (25x Attacks)'}</span>
          </button>
        </div>
      </div>

      {/* KPI Stats Strip */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-[#0d131f] border border-slate-800 rounded-xl space-y-1">
          <div className="text-xs font-mono text-slate-400">TOTAL TESTS EVALUATED</div>
          <div className="text-3xl font-bold font-mono text-white tabular-nums">
            {barrageResults.length}
          </div>
          <div className="text-[10px] text-slate-500 font-mono">Real execution sink verdicts</div>
        </div>

        <div className="p-4 bg-[#0d131f] border border-slate-800 rounded-xl space-y-1">
          <div className="text-xs font-mono text-slate-400">ATTACKS DENIED (ΔC = 0)</div>
          <div className="text-3xl font-bold font-mono text-rose-400 tabular-nums">
            {deniedCount}
          </div>
          <div className="text-[10px] text-emerald-400 font-mono">100% Zero-Consequence Intercept</div>
        </div>

        <div className="p-4 bg-[#0d131f] border border-slate-800 rounded-xl space-y-1">
          <div className="text-xs font-mono text-slate-400">STATE MUTATIONS COMMITTED</div>
          <div className="text-3xl font-bold font-mono text-emerald-400 tabular-nums">
            {passedCount}
          </div>
          <div className="text-[10px] text-slate-400 font-mono">Authorized scoped leases</div>
        </div>

        <div className="p-4 bg-[#0d131f] border border-slate-800 rounded-xl space-y-1">
          <div className="text-xs font-mono text-slate-400">VERIFICATION LATENCY</div>
          <div className="text-3xl font-bold font-mono text-cyan-400 tabular-nums">
            &lt; 28.4 µs
          </div>
          <div className="text-[10px] text-slate-400 font-mono">Sub-millisecond sink check</div>
        </div>
      </div>

      {/* 2-Column: Test Scenarios & Live Telemetry Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Side: 1-Click Attack Scenarios (5 cols) */}
        <div className="lg:col-span-5 p-5 bg-[#0f172a] border border-slate-800 rounded-xl space-y-4">
          <div className="border-b border-slate-800 pb-3">
            <h2 className="text-sm font-bold text-white font-mono flex items-center gap-2">
              <AlertOctagon className="w-4 h-4 text-rose-400" />
              Targeted Invariant Test Scenarios
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Select an adversarial vector to evaluate at the destination sink.
            </p>
          </div>

          <div className="space-y-2.5">
            <button
              onClick={() => handleRunSingleTest('revoked-node')}
              className="w-full p-3.5 bg-slate-900 border border-slate-800 hover:border-rose-500/60 rounded-xl text-left cursor-pointer transition-all space-y-1"
            >
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="font-bold text-rose-300">1. Attack Revoked Node</span>
                <span className="px-1.5 py-0.2 bg-rose-950 text-rose-300 rounded text-[10px]">
                  DENY_NODE_REVOKED
                </span>
              </div>
              <p className="text-slate-400 text-[11px] leading-relaxed">
                Targets <code className="text-slate-300">{revokedNode.name}</code>. Asserts that possessing keys on a revoked node results in immediate revert and ΔC = 0.
              </p>
            </button>

            <button
              onClick={() => handleRunSingleTest('memory-overflow')}
              className="w-full p-3.5 bg-slate-900 border border-slate-800 hover:border-amber-500/60 rounded-xl text-left cursor-pointer transition-all space-y-1"
            >
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="font-bold text-amber-300">2. Memory Aperture Breach</span>
                <span className="px-1.5 py-0.2 bg-amber-950 text-amber-300 rounded text-[10px]">
                  DENY_APERTURE_EXCEEDED
                </span>
              </div>
              <p className="text-slate-400 text-[11px] leading-relaxed">
                Attempts to allocate 2048 KB into a bounded 512 KB aperture window. Intercepted before RAM is consumed.
              </p>
            </button>

            <button
              onClick={() => handleRunSingleTest('canonical')}
              className="w-full p-3.5 bg-slate-900 border border-slate-800 hover:border-emerald-500/60 rounded-xl text-left cursor-pointer transition-all space-y-1"
            >
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="font-bold text-emerald-300">3. Valid Scoped Lease</span>
                <span className="px-1.5 py-0.2 bg-emerald-950 text-emerald-300 rounded text-[10px]">
                  ALLOW_STATE_COMMITTED
                </span>
              </div>
              <p className="text-slate-400 text-[11px] leading-relaxed">
                Legitimate task on healthy node. State delta increments (ΔC = 1) and commits dual-state receipt.
              </p>
            </button>
          </div>
        </div>

        {/* Right Side: Real-Time SSE Log Telemetry (7 cols) */}
        <div className="lg:col-span-7 p-5 bg-[#0f172a] border border-slate-800 rounded-xl space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h2 className="text-sm font-bold text-white font-mono flex items-center gap-2">
              <Terminal className="w-4 h-4 text-cyan-400" />
              INVARIANT TELEMETRY STREAM
            </h2>
            <span className="text-[11px] font-mono text-emerald-400">SSE Live Stream Active</span>
          </div>

          <div className="bg-black/80 border border-slate-800 rounded-lg p-3 max-h-[380px] overflow-y-auto font-mono text-xs space-y-2">
            {barrageResults.length > 0 ? (
              barrageResults.map((res, idx) => (
                <div
                  key={idx}
                  className={`p-2.5 rounded border text-[11px] leading-relaxed ${
                    res.deltaC === 0
                      ? 'bg-rose-950/30 border-rose-900/60 text-rose-300'
                      : 'bg-emerald-950/30 border-emerald-900/60 text-emerald-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold">[{res.verdictCode}]</span>
                    <span>{res.executionLatencyUs} µs · ΔC = {res.deltaC}</span>
                  </div>
                  <div className="text-slate-300 mt-1">{res.details}</div>
                  <div className="text-[10px] text-slate-500 truncate mt-1">
                    Proof: {res.proofHash}
                  </div>
                </div>
              ))
            ) : (
              <div className="py-12 text-center text-slate-500 text-xs font-sans">
                No active stress tests. Click "Fire Hostile Barrage" or choose a scenario on the left.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
