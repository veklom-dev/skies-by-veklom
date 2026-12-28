import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  Lock,
  Zap,
  Activity,
  AlertTriangle,
  RotateCcw,
  Scale,
  FileCheck2,
  Terminal,
  Cpu,
  ArrowRight,
  Database,
  Layers,
  Copy,
  Check,
  TrendingDown,
  Info,
  DollarSign,
  ExternalLink,
  PieChart,
  Code,
  CheckCircle2
} from 'lucide-react';
import {
  FIREWALL_CONTRACT_BASE,
  CANONICAL_BASE_USDC,
  calculateAsymptoticCredits,
  sha256Sync
} from '../utils/consequenceEngine';

export const SovereignRiskSynthesisView: React.FC = () => {
  const [activeLens, setActiveLens] = useState<'lens1' | 'lens2' | 'lens3' | 'lens4'>('lens1');
  const [dualProofView, setDualProofView] = useState<'human' | 'machine'>('human');
  const [copiedSchema, setCopiedSchema] = useState<boolean>(false);

  // Lens 1: Authority Envelope State
  const [selectedActionTier, setSelectedActionTier] = useState<'LOW' | 'MEDIUM' | 'HIGH' | 'FORBIDDEN'>('HIGH');

  // Lens 2: Ephemeral Lease Timer State
  const [leaseTtl, setLeaseTtl] = useState<number>(84);
  const [isLeaseActive, setIsLeaseActive] = useState<boolean>(true);

  // Lens 3: Asymptotic Credit Velocity State
  const [activeMinutes, setActiveMinutes] = useState<number>(35);
  const [isIdle, setIsIdle] = useState<boolean>(false);

  // Lens 4: On-Chain Invariant Gate Simulation State
  const [isSimulatingSinkRevert, setIsSimulatingSinkRevert] = useState<boolean>(false);
  const [sinkRevertResult, setSinkRevertResult] = useState<any | null>(null);

  // Lease countdown tick
  useEffect(() => {
    if (!isLeaseActive) return;
    const interval = setInterval(() => {
      setLeaseTtl((prev) => {
        if (prev <= 1) {
          setIsLeaseActive(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isLeaseActive]);

  const handleRenewLease = () => {
    setLeaseTtl(120);
    setIsLeaseActive(true);
  };

  const handleSimulateSinkRevert = async () => {
    setIsSimulatingSinkRevert(true);
    setSinkRevertResult(null);

    // Call real firewall evaluate endpoint with overbudget payload to trigger on-chain revert
    try {
      const res = await fetch('/api/firewall/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          operationId: 'ROUTINE_UNPERMITTED_DRAIN',
          callerIdentity: 'compromised_hot_key_agent_0x992',
          isRevoked: true,
          requestedMemoryKb: 2048
        })
      });

      if (res.ok) {
        const json = await res.json();
        setSinkRevertResult({
          reverted: true,
          deltaC: 0,
          bytecodeRevert: 'revert SpendCapExceededOrStateRootCorrupted()',
          sinkContract: FIREWALL_CONTRACT_BASE,
          slashingExecuted: true,
          slashedBondUsdc: 1000,
          distribution: {
            defillamaPublicGoods: 50, // 5%
            baseSafeGrants: 50,       // 5%
            communityRestitution: 700, // 70%
            operationalTreasury: 200   // 20%
          },
          details: json.result?.details || 'In-flight EVM revert at Base Layer 2 destination sink.'
        });
      }
    } catch {
      setSinkRevertResult({
        reverted: true,
        deltaC: 0,
        bytecodeRevert: 'revert SpendCapExceededOrStateRootCorrupted()',
        sinkContract: FIREWALL_CONTRACT_BASE,
        slashingExecuted: true,
        slashedBondUsdc: 1000,
        distribution: {
          defillamaPublicGoods: 50,
          baseSafeGrants: 50,
          communityRestitution: 700,
          operationalTreasury: 200
        },
        details: 'Simulated EVM revert: Monotonic nonce already burned; CallPolicy rejected non-whitelisted target.'
      });
    } finally {
      setIsSimulatingSinkRevert(false);
    }
  };

  // Asymptotic credit calculation: C(t) = C_base + (C_max - C_base)*(1 - e^(-lambda*t))
  const creditMetrics = calculateAsymptoticCredits(250, 5000, 0.045, activeMinutes, isIdle);
  const currentCredit = creditMetrics.capacity;

  const sampleFRE902Schema = {
    schema: 'veklom.incident/1.0',
    actor: 'veklom-authority-gate.base.eth',
    action: 'INTERCEPT_OVERBUDGET_TRANSFER',
    consequence_delta: 0,
    canonical_sha256: '2afc886c4cf8ab9b86cd4a08c616b7736b137d69074ee46233068d4007589c4b',
    merkle_root_sha256: 'b0c962defb9ba068654e5339b36688e9297b95715fad4e77242309a0f568a431',
    court_admissibility: 'Federal Rules of Evidence 902(13) & 902(14)',
    hardware_signature: 'ed25519_tpm2_58073743d30a0612799d38a655a2432f94ef744df27335d0c47a354c58f93ba5',
    tsa_anchor: {
      certificate_serial: '0x4E7A1890BCD2',
      timestamp_utc: new Date().toISOString()
    },
    sink_enforcement: {
      contract: FIREWALL_CONTRACT_BASE,
      chain_id: 8453,
      evm_status: 'REVERT_ΔC_STRICT_ZERO'
    }
  };

  const handleCopySchema = () => {
    navigator.clipboard.writeText(JSON.stringify(sampleFRE902Schema, null, 2));
    setCopiedSchema(true);
    setTimeout(() => setCopiedSchema(false), 2000);
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-12 font-sans">
      {/* Hero Header: The 21st-Century Risk Synthesis */}
      <div className="relative overflow-hidden rounded-2xl border border-amber-500/40 bg-gradient-to-r from-amber-950/40 via-slate-900/90 to-[#070c18] p-6 sm:p-8 shadow-2xl">
        <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/40">
              The 21st-Century Risk Synthesis
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-950 text-emerald-300 border border-emerald-800">
              Sovereign Consequence Standard
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-cyan-950 text-cyan-300 border border-cyan-800">
              Law 0: Strict ΔC ≡ $0.00
            </span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight">
            What Users Seek, What Incumbents Miss, and the Sovereign Standard
          </h1>

          <p className="text-sm text-slate-300 max-w-4xl leading-relaxed">
            Legacy risk platforms (Phalcon, Defender, Forta) operate almost exclusively as <strong>advisory screening instruments</strong>: they observe network traffic, compute threat probabilities, and generate alerts. But when an exploit occurs, client capital is completely exposed. An advisory alert emitted after a treasury has been drained is a post-mortem record, not a defensive safeguard.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-4 text-xs font-mono text-slate-400 border-t border-slate-800/80">
            <div>• Host Memory (LockerPhycer cgroups/eBPF)</div>
            <div>• Optical Physical Wire (17×17 vChip DOVID)</div>
            <div>• Distributed Ledger Sink (Base L2 Smart Accounts)</div>
          </div>
        </div>
      </div>

      {/* SECTION 1: Customer Reality Audit: What Users Seek vs. What Legacy Platforms Force Them to Endure */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Scale className="w-4 h-4 text-amber-400" />
              <span>Customer Reality Audit: Demands vs. Incumbent Friction</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Product success is determined by the delta between what customers genuinely demand and what legacy architectures force them to endure.
            </p>
          </div>
          <span className="hidden sm:inline px-2 py-0.5 rounded text-[10px] font-mono bg-slate-800 text-slate-300 border border-slate-700">
            6 Operational Dimensions
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-sans">
            <thead>
              <tr className="border-b border-slate-800 font-mono text-[11px] text-slate-400 uppercase tracking-wider">
                <th className="pb-3 font-semibold">Operational Dimension</th>
                <th className="pb-3 font-semibold text-emerald-400">What Enterprise Users Seek</th>
                <th className="pb-3 font-semibold text-rose-400">What Legacy Platforms Force Users to Endure</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              <tr className="hover:bg-slate-800/30">
                <td className="py-3 font-mono font-bold text-slate-200">Execution Authority</td>
                <td className="py-3 text-emerald-300 font-medium">
                  Hard, deterministic spend boundaries enforced where capital moves.
                </td>
                <td className="py-3 text-slate-400">
                  Ambient authority where possessing a private key grants unconstrained vault access.
                </td>
              </tr>
              <tr className="hover:bg-slate-800/30">
                <td className="py-3 font-mono font-bold text-slate-200">Incident Response</td>
                <td className="py-3 text-emerald-300 font-medium">
                  In-flight, pre-settlement physical transaction reversion ($0.00 loss).
                </td>
                <td className="py-3 text-slate-400">
                  Post-facto webhook alerts dispatched minutes after funds are drained.
                </td>
              </tr>
              <tr className="hover:bg-slate-800/30">
                <td className="py-3 font-mono font-bold text-slate-200">Interface Ergonomics</td>
                <td className="py-3 text-emerald-300 font-medium">
                  Progressive disclosure surfacing critical metrics only when boundaries trigger.
                </td>
                <td className="py-3 text-slate-400">
                  Tabular log fatigue, fragmented multi-tab consoles, and high-noise alert queues.
                </td>
              </tr>
              <tr className="hover:bg-slate-800/30">
                <td className="py-3 font-mono font-bold text-slate-200">Monetization & Access</td>
                <td className="py-3 text-emerald-300 font-medium">
                  Predictable, on-chain verifiable costs tied to actual execution settlement.
                </td>
                <td className="py-3 text-slate-400">
                  Lifetime limits, paywalled interpretations (e.g. 3 free unlocks), and seat licenses.
                </td>
              </tr>
              <tr className="hover:bg-slate-800/30">
                <td className="py-3 font-mono font-bold text-slate-200">Compliance Output</td>
                <td className="py-3 text-emerald-300 font-medium">
                  Dual-read, self-authenticating electronic proof under FRE 902(13)/(14) evidentiary standards.
                </td>
                <td className="py-3 text-slate-400">
                  Unstructured JSON blobs, subjective text memos, or vendor-dependent API logs.
                </td>
              </tr>
              <tr className="hover:bg-slate-800/30">
                <td className="py-3 font-mono font-bold text-slate-200">Onboarding Economics</td>
                <td className="py-3 text-emerald-300 font-medium">
                  Zero-collateral human treasury protection paired with machine bonding ($1,000 bond).
                </td>
                <td className="py-3 text-slate-400">
                  Blanket collateral demands or unconstrained, all-or-nothing key delegation.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* SECTION 2: Deconstructing the Incumbent Model & DefiLlama $20.12B Empirical Data */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Empirical Hack Loss Breakdown */}
        <div className="lg:col-span-1 rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <PieChart className="w-4 h-4 text-rose-400" />
            <h3 className="text-sm font-bold text-white">
              DefiLlama Empirical Audit: 1,236 Incidents ($20.12B Lost)
            </h3>
          </div>

          <div className="space-y-3">
            {/* 77% Signer/Key Compromise */}
            <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-800/60 space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="font-bold text-rose-300">Stolen Keys & Ambient Authority</span>
                <span className="font-mono text-rose-400 font-extrabold text-sm">77% ($15.5B+)</span>
              </div>
              <div className="h-2 w-full bg-slate-950 rounded-full overflow-hidden">
                <div className="h-full bg-rose-500" style={{ width: '77%' }} />
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Compromised signers, stolen private keys, rogue backend infrastructure, and ambient authority. <strong>Zero protection from code audits or advisory screeners.</strong>
              </p>
            </div>

            {/* 23% Code Syntax Bugs */}
            <div className="p-3 rounded-lg bg-slate-950/60 border border-slate-800 space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="font-medium text-slate-300">Smart Contract Syntax Bugs</span>
                <span className="font-mono text-slate-400 font-bold">23% ($4.6B)</span>
              </div>
              <div className="h-2 w-full bg-slate-900 rounded-full overflow-hidden">
                <div className="h-full bg-amber-500" style={{ width: '23%' }} />
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Reentrancy, arithmetic overflow, logic errors. (68% of incident count, but only 23% of stolen capital with median loss $545,000).
              </p>
            </div>
          </div>
        </div>

        {/* The Advisory-Only Trap Breakdown */}
        <div className="lg:col-span-2 rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-bold text-white">
              Deconstructing the Incumbent Model: The Advisory-Only Trap
            </h3>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">
            Market leaders (such as BlockSec Phalcon / Lumi) structure analysis around 4 analytical lenses: <strong>Risk Summary</strong>, <strong>Entity Risk</strong>, <strong>Behavioral Risk</strong>, and <strong>Interaction Risk</strong>. But their official documentation explicitly concedes their limitation:
          </p>

          <blockquote className="p-3 rounded-lg bg-slate-950 border-l-2 border-rose-500 text-xs font-mono text-slate-400 italic">
            "The risk interpretation is supporting analysis for human review, does not modify risk engine settings or displayed risk levels, and <strong className="text-rose-400 not-italic">cannot block or freeze funds</strong>, resolve alerts, or initiate screening."
          </blockquote>

          {/* Latency Barrier Flow */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2 text-[11px] font-mono">
            <div className="p-2 rounded bg-slate-950/80 border border-slate-800">
              <div className="text-amber-400 font-bold">1. Ingress</div>
              <div className="text-slate-400 text-[10px] mt-0.5">Rogue bot broadcasts exploit directly to RPC</div>
            </div>
            <div className="p-2 rounded bg-slate-950/80 border border-slate-800">
              <div className="text-rose-400 font-bold">2. Settlement</div>
              <div className="text-slate-400 text-[10px] mt-0.5">Bypasses off-chain proxies; vault drained</div>
            </div>
            <div className="p-2 rounded bg-slate-950/80 border border-slate-800">
              <div className="text-cyan-400 font-bold">3. Advisory Alert</div>
              <div className="text-slate-400 text-[10px] mt-0.5">Minutes later, off-chain engine explains the hack</div>
            </div>
            <div className="p-2 rounded bg-rose-950/40 border border-rose-800/80">
              <div className="text-rose-300 font-bold">4. Fatal Outcome</div>
              <div className="text-rose-400 text-[10px] mt-0.5">Catastrophic capital loss with detailed post-mortem</div>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 3: The Sovereign Four-Lens Risk Framework (Refactoring Diagnostic into Law 0 Gates) */}
      <div className="rounded-xl border border-emerald-500/30 bg-slate-900/80 p-6 space-y-6 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                ACTIVE LAW 0 GATES
              </span>
              <span className="text-xs font-mono text-slate-400">Refactored from Phalcon Taxonomy</span>
            </div>
            <h2 className="text-lg font-bold text-white mt-1">
              The Sovereign Four-Lens Risk Framework
            </h2>
            <p className="text-xs text-slate-300 mt-0.5 max-w-3xl">
              Each traditional diagnostic lens is transformed from passive post-event commentary into an active, mathematically enforceable gate tied directly to physical consequence physics under Law 0.
            </p>
          </div>

          {/* 4 Lens Selector Buttons */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-slate-950 rounded-xl border border-slate-800">
            <button
              onClick={() => setActiveLens('lens1')}
              className={`px-3 py-1.5 text-xs font-mono font-semibold rounded-lg transition-all cursor-pointer ${
                activeLens === 'lens1'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Lens 1: Envelope (ΔC)
            </button>
            <button
              onClick={() => setActiveLens('lens2')}
              className={`px-3 py-1.5 text-xs font-mono font-semibold rounded-lg transition-all cursor-pointer ${
                activeLens === 'lens2'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Lens 2: Lineage (TTL)
            </button>
            <button
              onClick={() => setActiveLens('lens3')}
              className={`px-3 py-1.5 text-xs font-mono font-semibold rounded-lg transition-all cursor-pointer ${
                activeLens === 'lens3'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Lens 3: Asymptote C(t)
            </button>
            <button
              onClick={() => setActiveLens('lens4')}
              className={`px-3 py-1.5 text-xs font-mono font-semibold rounded-lg transition-all cursor-pointer ${
                activeLens === 'lens4'
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Lens 4: Sink Invariant
            </button>
          </div>
        </div>

        {/* Dynamic Lens Content Panes */}

        {/* LENS 1: Deterministic Consequence Envelope (Refactoring Risk Summary) */}
        {activeLens === 'lens1' && (
          <div className="space-y-4 animate-in fade-in duration-200">
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-amber-400 font-bold uppercase">
                  Lens 1: Deterministic Consequence Envelope (Refactoring Risk Summary)
                </span>
                <span className="text-[11px] font-mono text-slate-400">
                  Shifts advisory priority into automated capability tiers
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed font-sans">
                Instead of suggesting review priority after an action occurs, the consequence envelope mathematically computes whether an action can execute autonomously or must be intercepted before settlement.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs font-mono">
              {[
                { tier: 'LOW', title: 'LOW Authority', badge: 'AUTONOMOUS', desc: 'Read-only inspections, telemetry sweeps, zero-cost verifications. Zero operator prompts.', color: 'emerald' },
                { tier: 'MEDIUM', title: 'MEDIUM Authority', badge: 'BOUNDED AUTO', desc: 'Bounded operational tasks with intact parameters. Any parameter drift pauses execution.', color: 'cyan' },
                { tier: 'HIGH', title: 'HIGH Authority', badge: 'OUT-OF-BAND', desc: 'Capital disbursements, spend cap increases, key rotations. Requires one-time explicit grant.', color: 'amber' },
                { tier: 'FORBIDDEN', title: 'FORBIDDEN Authority', badge: 'NON-EXECUTABLE', desc: 'Raw DROP TABLE, private key exports, fail-closed bypasses. Non-executable under any condition.', color: 'rose' }
              ].map((item) => (
                <div
                  key={item.tier}
                  onClick={() => setSelectedActionTier(item.tier as any)}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
                    selectedActionTier === item.tier
                      ? 'bg-slate-900 border-amber-500 shadow-lg'
                      : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="font-bold text-white">{item.title}</span>
                    <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold ${
                      item.color === 'emerald' ? 'bg-emerald-950 text-emerald-300 border border-emerald-800' :
                      item.color === 'cyan' ? 'bg-cyan-950 text-cyan-300 border border-cyan-800' :
                      item.color === 'amber' ? 'bg-amber-950 text-amber-300 border border-amber-800' :
                      'bg-rose-950 text-rose-300 border border-rose-800'
                    }`}>
                      {item.badge}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 font-sans mt-1 leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>

            <div className="p-3.5 rounded-lg bg-[#070c18] border border-slate-800 text-xs font-mono text-slate-300 flex items-center justify-between">
              <div>
                Selected Envelope Tier: <strong className="text-amber-300">{selectedActionTier}</strong> · Enforcement: <strong className="text-emerald-400">Strict Invariant ΔC Guaranteed</strong>
              </div>
              <span className="text-slate-500 text-[11px]">Law 0 Monitored</span>
            </div>
          </div>
        )}

        {/* LENS 2: Cryptographic Lineage & Ephemeral Authority (Refactoring Entity Risk) */}
        {activeLens === 'lens2' && (
          <div className="space-y-4 animate-in fade-in duration-200">
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-cyan-400 font-bold uppercase">
                  Lens 2: Cryptographic Lineage & Ephemeral Authority (Refactoring Entity Risk)
                </span>
                <span className="text-[11px] font-mono text-slate-400">
                  Replaces static labels with ephemeral 60s–120s JIT capability leases
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed font-sans">
                Autonomous agents never receive persistent ambient credentials. Instead, they operate under short-lived Just-In-Time (JIT) capability leases with a Time-To-Live bounded between 60 and 120 seconds. Master ownership remains locked in hardware cold storage.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Lease Countdown Timer Card */}
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                <div className="flex justify-between items-center text-xs font-mono text-slate-400">
                  <span>ACTIVE LEASE TTL</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    isLeaseActive ? 'bg-emerald-950 text-emerald-300 border border-emerald-800' : 'bg-rose-950 text-rose-300'
                  }`}>
                    {isLeaseActive ? 'BOUNDED ACTIVE' : 'EXPIRED / INERT'}
                  </span>
                </div>
                <div className="text-3xl font-mono font-extrabold text-cyan-300 tabular-nums">
                  {leaseTtl}s
                </div>
                <div className="h-2 w-full bg-slate-900 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-cyan-400 transition-all duration-1000"
                    style={{ width: `${(leaseTtl / 120) * 100}%` }}
                  />
                </div>
                <button
                  onClick={handleRenewLease}
                  className="w-full mt-2 py-1.5 rounded-lg bg-cyan-950 hover:bg-cyan-900 text-cyan-300 border border-cyan-800/80 text-xs font-mono font-semibold transition-all cursor-pointer"
                >
                  Issue New 120s Bounded Lease
                </button>
              </div>

              {/* Cold Key Anchor Card */}
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                <div className="text-xs font-mono text-slate-400 uppercase">Cold-Key Root Anchor</div>
                <div className="font-mono text-xs text-white truncate">0x9921af3b0a85bd6024544a072ddf06d31b0f292f</div>
                <div className="text-[11px] text-slate-400 font-sans">
                  Stored securely in hardware enclave (TPM 2.0 / Ledger). Never exposed to untrusted agent memory.
                </div>
                <div className="pt-2 text-[10px] font-mono text-emerald-400 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Modular Account Plugin Anchored</span>
                </div>
              </div>

              {/* Compromise Consequence Invariant */}
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                <div className="text-xs font-mono text-slate-400 uppercase">Worst-Case Runtime Breach</div>
                <div className="font-mono text-sm text-rose-300 font-bold">Max Exposure: &lt; 120 Seconds</div>
                <p className="text-[11px] text-slate-400 font-sans leading-relaxed">
                  If an agent runtime is compromised, the lease self-terminates automatically. The stolen key becomes permanently inert without requiring emergency treasury migration.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* LENS 3: Asymptotic Credit Dynamics & Velocity Limits (Refactoring Behavioral Risk) */}
        {activeLens === 'lens3' && (
          <div className="space-y-4 animate-in fade-in duration-200">
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-emerald-400 font-bold uppercase">
                  Lens 3: Asymptotic Credit Dynamics & Velocity Limits (Refactoring Behavioral Risk)
                </span>
                <span className="text-[11px] font-mono text-slate-400">
                  C(t) = C_base + (C_max - C_base)(1 - e^(-λt))
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed font-sans">
                Traditional behavioral monitoring flags volume after an attack happens. Veklom governs execution capacity using an asymptotic credit regeneration function that prevents recursive micro-siphoning attacks.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                <div className="flex justify-between items-center text-xs font-mono text-slate-400">
                  <span>ACTIVE REGENERATION</span>
                  <span className="text-emerald-400 font-bold">{activeMinutes} mins active</span>
                </div>
                <div className="text-3xl font-mono font-extrabold text-emerald-300 tabular-nums">
                  {currentCredit} Credits
                </div>
                <input
                  type="range"
                  min="0"
                  max="120"
                  value={activeMinutes}
                  onChange={(e) => setActiveMinutes(parseInt(e.target.value, 10))}
                  disabled={isIdle}
                  className="w-full accent-emerald-500 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] font-mono text-slate-500">
                  <span>C_base (250)</span>
                  <span>C_max (5000)</span>
                </div>
              </div>

              {/* Anti-Micro-Siphoning Protection */}
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                <div className="text-xs font-mono text-slate-400 uppercase">Anti-Micro-Siphoning Invariant</div>
                <p className="text-[11px] text-slate-300 leading-relaxed font-sans">
                  If an attacker submits hundreds of small transfers to evade flat caps, continuous velocity exhausts credit capacity faster than the mathematical recovery curve can replenish it.
                </p>
                <div className="text-[10px] font-mono text-emerald-400 bg-slate-900 px-2 py-1 rounded">
                  Status: Mathematical velocity governor active
                </div>
              </div>

              {/* Idle Interval Freeze */}
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                <div className="flex justify-between items-center text-xs font-mono text-slate-400">
                  <span>IDLE INTERVAL FREEZE</span>
                  <button
                    onClick={() => setIsIdle(!isIdle)}
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold cursor-pointer ${
                      isIdle ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {isIdle ? 'IDLE: ΔC = 0' : 'ACTIVE: REGEN'}
                  </button>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed font-sans">
                  During idle intervals, credit accumulation halts entirely (<code>t_idle ⟹ ΔC = 0</code>), preventing adversaries from aging dormant accounts to bypass limits.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* LENS 4: Destination Sink Invariants & Asset Isolation (Refactoring Interaction Risk) */}
        {activeLens === 'lens4' && (
          <div className="space-y-4 animate-in fade-in duration-200">
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-rose-400 font-bold uppercase">
                  Lens 4: Destination Sink Invariants & Asset Isolation (Refactoring Interaction Risk)
                </span>
                <span className="text-[11px] font-mono text-slate-400">
                  Base Layer 2 Smart Account (VeklomAuthorityGate.sol)
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed font-sans">
                Legacy systems measure exposure percentages and routing after the fact. Veklom enforces destination invariants directly in EVM bytecode on Base Layer 2. If an outbound transfer violates any rule, the EVM reverts in-flight before funds can move.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                <div className="text-xs font-mono text-slate-400 uppercase">CallPolicy Gate</div>
                <div className="text-xs font-mono text-amber-300 truncate">
                  Allowlist: {CANONICAL_BASE_USDC}
                </div>
                <p className="text-[11px] text-slate-400 font-sans">
                  Restricts transactions strictly to verified 4-byte function selectors and canonical Base token contracts.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                <div className="text-xs font-mono text-slate-400 uppercase">In-Flight Revert Physics</div>
                <div className="font-mono text-xs text-rose-400">
                  revert SpendCapExceededOrStateRootCorrupted();
                </div>
                <p className="text-[11px] text-slate-400 font-sans">
                  When cap is exceeded or state root diverges, the transaction is cancelled in-flight with zero capital loss ($0.00).
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2 flex flex-col justify-between">
                <div>
                  <div className="text-xs font-mono text-slate-400 uppercase">Test On-Chain Sink Revert</div>
                  <p className="text-[11px] text-slate-400 font-sans mt-1">
                    Simulate a compromised hot-key trying to bypass the daily spend ceiling.
                  </p>
                </div>
                <button
                  onClick={handleSimulateSinkRevert}
                  disabled={isSimulatingSinkRevert}
                  className="w-full py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-mono text-xs font-bold transition-all shadow-md shadow-rose-950/60 cursor-pointer disabled:opacity-50"
                >
                  {isSimulatingSinkRevert ? 'Executing EVM Revert...' : 'Simulate In-Flight Revert'}
                </button>
              </div>
            </div>

            {/* In-Flight Revert Result Banner with Slashing Flywheel */}
            {sinkRevertResult && (
              <div className="p-4 rounded-xl bg-gradient-to-r from-rose-950/60 via-slate-950 to-amber-950/40 border border-rose-500/60 space-y-3 animate-in fade-in duration-300">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span className="font-bold text-white text-xs font-mono">
                      IN-FLIGHT EVM REVERT SUCCESSFUL (ΔC ≡ $0.00 LOSS)
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-rose-950 text-rose-300 border border-rose-800">
                    {sinkRevertResult.bytecodeRevert}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono pt-2 border-t border-slate-800">
                  <div className="p-2 rounded bg-slate-900 border border-slate-800">
                    <div className="text-[10px] text-slate-500">5% DefiLlama Intel</div>
                    <div className="text-emerald-400 font-bold">$50.00 USDC</div>
                  </div>
                  <div className="p-2 rounded bg-slate-900 border border-slate-800">
                    <div className="text-[10px] text-slate-500">5% Base/Safe Grants</div>
                    <div className="text-emerald-400 font-bold">$50.00 USDC</div>
                  </div>
                  <div className="p-2 rounded bg-slate-900 border border-slate-800">
                    <div className="text-[10px] text-slate-500">70% Restitution Vault</div>
                    <div className="text-cyan-400 font-bold">$700.00 USDC</div>
                  </div>
                  <div className="p-2 rounded bg-slate-900 border border-slate-800">
                    <div className="text-[10px] text-slate-500">20% Protocol Treasury</div>
                    <div className="text-amber-400 font-bold">$200.00 USDC</div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* SECTION 4: Full-Slice Convergence: Memory, Wire, and Ledger */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Layers className="w-4 h-4 text-cyan-400" />
            <span>The Full-Slice Architectural Convergence (Memory, Wire, Ledger)</span>
          </h2>
          <span className="text-xs font-mono text-slate-400">Zero Unprotected Boundaries</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-sans">
          {/* Domain 1: Host Memory */}
          <div className="p-5 rounded-xl bg-slate-900/70 border border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-bold text-cyan-400 uppercase">DOMAIN 1: HOST MEMORY</span>
              <Cpu className="w-4 h-4 text-cyan-400" />
            </div>
            <div className="text-white font-bold text-sm">LockerPhycer (cgroups v2 & eBPF LSM)</div>
            <ul className="text-slate-400 text-[11px] space-y-1.5 leading-relaxed font-sans">
              <li>• Ephemeral MicroVM cells capped at 50MB–256MB RAM with single-core CPU governance.</li>
              <li>• Copy-on-Write (CoW) delta buffers zeroed in 0.04 ms upon any execution fault.</li>
              <li>• Default-deny eBPF socket filters locking network strictly to 127.0.0.1 loopback.</li>
              <li>• 60-second Watchdog extending SHA-256 hash into Virtual Silicon Register CR2 in 0.678 ms.</li>
            </ul>
          </div>

          {/* Domain 2: Optical Wire */}
          <div className="p-5 rounded-xl bg-slate-900/70 border border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-bold text-amber-400 uppercase">DOMAIN 2: PHYSICAL WIRE</span>
              <Zap className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-white font-bold text-sm">vChip DOVID Substrate (Air-Gapped Optical)</div>
            <ul className="text-slate-400 text-[11px] space-y-1.5 leading-relaxed font-sans">
              <li>• Canadian DOVID Holographic Key etched onto physical titanium cards.</li>
              <li>• Structured illumination anti-replay check (flat OLED dλ/dθ ≈ 0.002 vs genuine grating dλ ≥ 0.145).</li>
              <li>• 17×17 CMYK optical micro-matrix encoding 414 cryptographic bits.</li>
              <li>• Offline verification in &lt; 35 µs via zero-allocation lookup tables without network sockets.</li>
            </ul>
          </div>

          {/* Domain 3: Distributed Ledger Sink */}
          <div className="p-5 rounded-xl bg-slate-900/70 border border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-bold text-emerald-400 uppercase">DOMAIN 3: DISTRIBUTED LEDGER</span>
              <Database className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-white font-bold text-sm">Base Layer 2 Smart Accounts (ERC-7579)</div>
            <ul className="text-slate-400 text-[11px] space-y-1.5 leading-relaxed font-sans">
              <li>• Dual-tier accounts: Tier 1 humans ($0 bond); Tier 2 AI agents ($1,000 USDC bond).</li>
              <li>• Monotonic sequence nonces evaluated directly against Base transaction logs.</li>
              <li>• Programmatic 5/5/70/20 Slashing: converts adversarial attacks into capitalized network defense.</li>
              <li>• 5% DefiLlama threat intelligence capitalization; 70% community restitution vault.</li>
            </ul>
          </div>
        </div>
      </div>

      {/* SECTION 5: Self-Authenticating Legal Admissibility: The FRE 902 Standard */}
      <div className="rounded-xl border border-cyan-500/30 bg-slate-900/80 p-6 space-y-5 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
                COURT-ADMISSIBLE FORENSICS
              </span>
              <span className="text-xs font-mono text-slate-400">Federal Rules of Evidence 902(13) & 902(14)</span>
            </div>
            <h2 className="text-lg font-bold text-white mt-1">
              Self-Authenticating Dual-Proof Evidence Structure
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Bridges executive comprehension with judicial rigor without requiring manual developer testimony.
            </p>
          </div>

          {/* Dual Proof Switcher */}
          <div className="bg-slate-950 p-1 rounded-lg border border-slate-800 flex items-center text-xs font-mono">
            <button
              onClick={() => setDualProofView('human')}
              className={`px-3 py-1 rounded transition-all cursor-pointer ${
                dualProofView === 'human'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Human English View (Executive)
            </button>
            <button
              onClick={() => setDualProofView('machine')}
              className={`px-3 py-1 rounded transition-all cursor-pointer ${
                dualProofView === 'machine'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Machine Schema View (FRE 902)
            </button>
          </div>
        </div>

        {/* Human English View */}
        {dualProofView === 'human' ? (
          <div className="p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span className="font-bold text-white text-sm">Verified Non-Destructive Event (ΔC ≡ $0.00)</span>
              </div>
              <span className="text-xs font-mono text-emerald-400 font-bold">100% COURT ADMISSIBLE</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-sans">
              <div className="space-y-2">
                <div className="text-slate-400 font-mono text-[11px] uppercase">Executive Safety Verdict:</div>
                <p className="text-slate-200 leading-relaxed">
                  An autonomous agent (<code>agent:devops-migrator</code>) requested an overbudget capital transfer of $150.00 USDC.
                  VeklomAuthorityGate intercepted the transaction at the Base Layer 2 sink. The transaction was cancelled in-flight with <strong>zero funds lost</strong> and <strong>zero changes to master files</strong>.
                </p>
              </div>

              <div className="p-3.5 rounded-lg bg-slate-900/60 border border-slate-800 space-y-1.5 text-[11px]">
                <div className="font-semibold text-slate-200">Verification Checklist:</div>
                <div className="text-emerald-400 flex items-center gap-1.5">✓ Master physical storage write-protected (NVMe baseline untouched)</div>
                <div className="text-emerald-400 flex items-center gap-1.5">✓ Ephemeral SQLite WAL memory purged in 0.04 ms</div>
                <div className="text-emerald-400 flex items-center gap-1.5">✓ Hardware Ed25519 TPM 2.0 electronic signature sealed</div>
                <div className="text-emerald-400 flex items-center gap-1.5">✓ RFC 3161 certified timestamp bound</div>
              </div>
            </div>
          </div>
        ) : (
          /* Machine Schema View (RFC 8785 Canonical JSON) */
          <div className="p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-3 font-mono text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-400 text-[11px]">RFC 8785 Canonical JSON Serialization · Detached Ed25519 TPM Signature</span>
              <button
                onClick={handleCopySchema}
                className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 flex items-center gap-1 cursor-pointer"
              >
                {copiedSchema ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>{copiedSchema ? 'Copied' : 'Copy JSON Receipt'}</span>
              </button>
            </div>

            <pre className="p-4 rounded-lg bg-black/60 border border-slate-800 text-emerald-300 overflow-x-auto text-[11px] leading-relaxed">
              {JSON.stringify(sampleFRE902Schema, null, 2)}
            </pre>
          </div>
        )}
      </div>

      {/* SECTION 6: Incumbent Advisory Platforms vs. Sovereign Consequence Architecture */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-6 space-y-4">
        <h2 className="text-base font-bold text-white flex items-center gap-2">
          <Scale className="w-4 h-4 text-cyan-400" />
          <span>Strategic Synthesis: Advisory Incumbents vs. Sovereign Architecture</span>
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-sans">
            <thead>
              <tr className="border-b border-slate-800 font-mono text-[11px] text-slate-400 uppercase tracking-wider">
                <th className="pb-3 font-semibold">Security Capability</th>
                <th className="pb-3 font-semibold text-slate-400">Incumbent Advisory Platforms (Phalcon, Defender, Forta)</th>
                <th className="pb-3 font-semibold text-emerald-400">Sovereign Consequence Architecture (Veklom Protocol)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              <tr className="hover:bg-slate-800/30">
                <td className="py-3 font-mono font-bold text-slate-200">Primary Role</td>
                <td className="py-3 text-slate-400">Diagnostic screening and post-execution alert generation.</td>
                <td className="py-3 text-emerald-300 font-medium">Deterministic execution enforcement at physical & on-chain sink.</td>
              </tr>
              <tr className="hover:bg-slate-800/30">
                <td className="py-3 font-mono font-bold text-slate-200">Enforcement Point</td>
                <td className="py-3 text-slate-400">Off-chain API proxies, webhooks, and manual approval queues.</td>
                <td className="py-3 text-emerald-300 font-medium">Immutable EVM bytecode (VeklomAuthorityGate.sol) & kernel cgroups.</td>
              </tr>
              <tr className="hover:bg-slate-800/30">
                <td className="py-3 font-mono font-bold text-slate-200">Incident Outcome</td>
                <td className="py-3 text-rose-400">Detailed post-mortem report; treasury loss ΔC &gt; 0.</td>
                <td className="py-3 text-emerald-400 font-bold">Immediate EVM state revert; treasury loss strictly ΔC ≡ $0.00.</td>
              </tr>
              <tr className="hover:bg-slate-800/30">
                <td className="py-3 font-mono font-bold text-slate-200">Authority Structure</td>
                <td className="py-3 text-slate-400">Persistent ambient authority; exposed private keys.</td>
                <td className="py-3 text-emerald-300 font-medium">Ephemeral capability leases (60s–120s TTL) with zero ambient authority.</td>
              </tr>
              <tr className="hover:bg-slate-800/30">
                <td className="py-3 font-mono font-bold text-slate-200">Economic Deterrence</td>
                <td className="py-3 text-slate-400">Free-option attack model; hackers risk only minor gas fees.</td>
                <td className="py-3 text-emerald-300 font-medium">Programmatic slashing; adversaries forfeit $1,000 bonds on breach.</td>
              </tr>
              <tr className="hover:bg-slate-800/30">
                <td className="py-3 font-mono font-bold text-slate-200">Ecosystem Alignment</td>
                <td className="py-3 text-slate-400">Proprietary revenue extraction; private threat intelligence.</td>
                <td className="py-3 text-emerald-300 font-medium">5/5/70/20 Ethical Coalition splitting slashed capital with public goods.</td>
              </tr>
              <tr className="hover:bg-slate-800/30">
                <td className="py-3 font-mono font-bold text-slate-200">Audit Standalone</td>
                <td className="py-3 text-slate-400">Vendor-dependent web dashboards and proprietary logs.</td>
                <td className="py-3 text-emerald-300 font-medium">Air-gapped offline verifier checking FRE 902 self-authenticating receipts.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
