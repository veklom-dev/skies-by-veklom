import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Download,
  FileCheck2,
  FileCode2,
  Network,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  ALL_COMPLIANCE_FRAMEWORKS,
  ARCHITECTURE_DECISION_RECORDS,
  buildExecutiveAdrMarkdown,
  compileEcobeSpec,
  ComplianceFramework,
  createDefaultEcobeInput,
  DEFAULT_ECOBE_DSL,
  EcobeCloudAdapter,
  EcobeCompilerInput,
  EcobeDeploymentBoundary,
  EcobeIsolationTier,
  EcobePqcAlgorithm,
  UNSAFE_ECOBE_DSL,
} from '../engine/ecobeCompilerEngine';
import { ChlorineWashArchitecturePanel } from './ChlorineWashArchitecturePanel';
import { PqcControlPlaneSpecPanel } from './PqcControlPlaneSpecPanel';

type CompiledArtifactTab = 'cedar' | 'vlink-ebpf' | 'runtime' | 'oscal';
type ArchitectureWorkspaceTab = 'pqc-3door-spec' | 'chlorine-wash' | 'ecobe-compiler';

export function EcobeAdrView() {
  const [archTab, setArchTab] = useState<ArchitectureWorkspaceTab>('chlorine-wash');
  const [input, setInput] = useState<EcobeCompilerInput>(() => createDefaultEcobeInput());
  const [artifactTab, setArtifactTab] = useState<CompiledArtifactTab>('cedar');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const compiled = useMemo(() => compileEcobeSpec(input), [input]);

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard fallback ignored in restricted frames
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const handleDownloadAdr = () => {
    const md = buildExecutiveAdrMarkdown(input, compiled);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'SKIES-Executive-ADR-001-003-and-Ecobe-Spec.md';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const toggleRegulation = (fw: ComplianceFramework) => {
    setInput((prev) => {
      const exists = prev.regulations.includes(fw);
      return {
        ...prev,
        regulations: exists
          ? prev.regulations.filter((r) => r !== fw)
          : [...prev.regulations, fw],
      };
    });
  };

  const activeArtifact = useMemo(() => {
    switch (artifactTab) {
      case 'vlink-ebpf':
        return {
          title: 'VLink Zero-TCP nftables + Cilium Tetragon eBPF TracingPolicy',
          code: compiled.vlinkEbpfPolicy,
          tone: 'text-amber-200',
        };
      case 'runtime':
        return {
          title: '4-Tier Hardware Isolation Manifest (MicroVM / WASI / SEV-SNP + VLink)',
          code: compiled.runtimeManifest,
          tone: 'text-sky-200',
        };
      case 'oscal':
        return {
          title: 'Automated OSCAL + KSI Evidence & RFC 8949 CBOR Merkle Receipt',
          code: compiled.oscalEvidenceJson,
          tone: 'text-emerald-200',
        };
      default:
        return {
          title: 'Compiled AWS Cedar Dual-Gate Policy (Customer-Defined Boundary)',
          code: compiled.cedarPolicy,
          tone: 'text-emerald-200',
        };
    }
  }, [artifactTab, compiled]);

  return (
    <div className="space-y-6">
      {/* Architecture Sub-Workspace Switcher */}
      <div
        role="tablist"
        aria-label="Architecture Workspaces"
        className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
      >
        <button
          type="button"
          role="tab"
          aria-selected={archTab === 'pqc-3door-spec'}
          onClick={() => setArchTab('pqc-3door-spec')}
          className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            archTab === 'pqc-3door-spec'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          PQC 3-Door Control Plane &amp; vChip / vGPU / vDB Spec
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={archTab === 'chlorine-wash'}
          onClick={() => setArchTab('chlorine-wash')}
          className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            archTab === 'chlorine-wash'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          Four-Plane Consequence Fence (Chlorine Wash)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={archTab === 'ecobe-compiler'}
          onClick={() => setArchTab('ecobe-compiler')}
          className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            archTab === 'ecobe-compiler'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          Ecobe Compiler &amp; Executive ADRs
        </button>
      </div>

      {archTab === 'pqc-3door-spec' ? (
        <PqcControlPlaneSpecPanel />
      ) : archTab === 'chlorine-wash' ? (
        <ChlorineWashArchitecturePanel onOpenPqcSpec={() => setArchTab('pqc-3door-spec')} />
      ) : (
        <>
          {/* Header Banner */}
          <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="text-xs font-mono text-sky-700 dark:text-sky-400 font-semibold">
              SKIES · ECOBE ENGINE COMPILER &amp; VLINK FABRIC · ADR-001 TO ADR-003
            </div>
            <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white mt-1">
              Ecobe Compiler &amp; Executive Architecture Decision Record
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
              Compile declarative Ecobe policies directly into Cedar Dual-Gate rules, VLink stream vlink-qc-01 zero-TCP eBPF filters, 4-Tier hardware isolation manifests, and machine-readable OSCAL / CBOR Merkle evidence.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleCopy('exec-adr', buildExecutiveAdrMarkdown(input, compiled))}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedKey === 'exec-adr' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
                  Copied 1-Page ADR
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  Copy 1-Page ADR
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownloadAdr}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Download Executive ADR (.md)
            </button>
          </div>
        </div>
      </section>

      {/* Interactive Ecobe Engine Compiler Workbench */}
      <section
        aria-label="Ecobe Engine Compiler Workbench"
        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Ecobe Engine Compiler (Static Boundary Verifier &amp; 4-Target Emitter)
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <span
              className={`font-semibold ${
                compiled.ok
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              {compiled.ok
                ? `COMPILED · ${compiled.compileLatencyMs} ms · 0 ERRORS`
                : `REJECTED · ${compiled.diagnostics.filter((d) => d.severity === 'error').length} SECURITY ERRORS`}
            </span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span className="text-sky-700 dark:text-sky-400">{compiled.vlinkEndpoint}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 divide-y xl:divide-y-0 xl:divide-x divide-slate-200 dark:divide-slate-800">
          {/* Left: Ecobe Compiler Controls & DSL Source */}
          <div className="xl:col-span-5 p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Cell Name</span>
                <input
                  type="text"
                  value={input.cellName}
                  onChange={(e) => setInput((prev) => ({ ...prev, cellName: e.target.value }))}
                  className="mt-1 w-full px-3 py-1.5 text-xs font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">4-Tier Isolation</span>
                <select
                  value={input.isolationTier}
                  onChange={(e) =>
                    setInput((prev) => ({ ...prev, isolationTier: e.target.value as EcobeIsolationTier }))
                  }
                  className="mt-1 w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  <option value="tier1-firecracker">Tier 1 · Firecracker KVM</option>
                  <option value="tier2-ebpf-landlock">Tier 2 · Kata + Tetragon eBPF</option>
                  <option value="tier3-wasi-wit">Tier 3 · WASI 0.2/0.3 WIT</option>
                  <option value="tier4-sev-snp">Tier 4 · SEV-SNP / TDX / H100</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Customer Boundary</span>
                <select
                  value={input.deploymentBoundary}
                  onChange={(e) =>
                    setInput((prev) => ({
                      ...prev,
                      deploymentBoundary: e.target.value as EcobeDeploymentBoundary,
                    }))
                  }
                  className="mt-1 w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  <option value="customer-vpc">Private VPC (BYOC)</option>
                  <option value="aws-govcloud">AWS GovCloud</option>
                  <option value="azure-gov">Azure Government</option>
                  <option value="air-gapped-onprem">Air-Gapped On-Prem</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-400">VLink Cloud Adapter</span>
                <select
                  value={input.cloudAdapter}
                  onChange={(e) =>
                    setInput((prev) => ({ ...prev, cloudAdapter: e.target.value as EcobeCloudAdapter }))
                  }
                  className="mt-1 w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  <option value="aws-bedrock">AWS Bedrock AgentCore</option>
                  <option value="azure-foundry">Azure AI Foundry</option>
                  <option value="google-sovereign">Google Sovereign Cloud</option>
                  <option value="cloudflare-agent">Cloudflare Agent Cloud</option>
                </select>
              </label>
            </div>

            {/* PQC & Compliance Frameworks */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-slate-600 dark:text-slate-400">
                  OSCAL Regulatory Mandates
                </span>
                <div className="inline-flex items-center gap-1 font-mono">
                  {(['ML-DSA-65', 'ML-DSA-87'] as EcobePqcAlgorithm[]).map((alg) => (
                    <button
                      key={alg}
                      type="button"
                      onClick={() => setInput((prev) => ({ ...prev, pqcAlgorithm: alg }))}
                      className={`px-2 py-0.5 text-[11px] rounded border cursor-pointer ${
                        input.pqcAlgorithm === alg
                          ? 'border-sky-600 bg-sky-600 text-white'
                          : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {alg}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ALL_COMPLIANCE_FRAMEWORKS.map((fw) => {
                  const active = input.regulations.includes(fw);
                  return (
                    <button
                      key={fw}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleRegulation(fw)}
                      className={`px-2.5 py-1 text-[11px] font-mono rounded border transition-colors cursor-pointer ${
                        active
                          ? 'border-emerald-700/70 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                          : 'border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {fw}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Editable Ecobe DSL Source */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="ecobe-dsl-editor"
                  className="text-xs font-medium text-slate-600 dark:text-slate-400"
                >
                  Ecobe Policy Source (.ecobe)
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setInput((prev) => ({ ...prev, dslSource: UNSAFE_ECOBE_DSL }))}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/70 cursor-pointer whitespace-nowrap"
                  >
                    <ShieldAlert className="w-3 h-3" aria-hidden="true" />
                    Test Unsafe Spec
                  </button>
                  <button
                    type="button"
                    onClick={() => setInput((prev) => ({ ...prev, dslSource: DEFAULT_ECOBE_DSL }))}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    Reset Safe
                  </button>
                </div>
              </div>
              <textarea
                id="ecobe-dsl-editor"
                rows={9}
                value={input.dslSource}
                onChange={(e) => setInput((prev) => ({ ...prev, dslSource: e.target.value }))}
                spellCheck={false}
                className="w-full p-3 text-[11px] font-mono leading-relaxed rounded-md border border-slate-300 dark:border-slate-700 bg-slate-950 text-sky-200 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            {/* Diagnostics Output */}
            {compiled.diagnostics.length > 0 ? (
              <div
                role="alert"
                className="border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 rounded-md p-3 space-y-2"
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold text-red-800 dark:text-red-300">
                  <AlertOctagon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  Ecobe Static Guard Blocked Unsafe Compilation ({compiled.diagnostics.length})
                </div>
                <ul className="space-y-1.5 text-[11px] font-mono text-red-700 dark:text-red-300">
                  {compiled.diagnostics.map((diag) => (
                    <li key={`${diag.code}-${diag.line}`}>
                      <span className="font-semibold">
                        [{diag.code} L{diag.line}]
                      </span>{' '}
                      {diag.message}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="border border-emerald-300/70 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 rounded-md p-3 flex items-center justify-between gap-3 text-xs">
                <span className="flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300 font-medium">
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  All ADR-001, VLink Zero-TCP, and FIDO2 AAL3 invariants verified at compile time.
                </span>
                <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400 shrink-0">
                  IR {compiled.irDigest.slice(0, 10)}
                </span>
              </div>
            )}
          </div>

          {/* Right: Live 4-Target Compiled Artifacts */}
          <div className="xl:col-span-7 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Compiled Target Outputs">
                {[
                  { id: 'cedar' as const, label: 'Cedar Dual-Gate', icon: ShieldCheck },
                  { id: 'vlink-ebpf' as const, label: 'VLink + eBPF', icon: Network },
                  { id: 'runtime' as const, label: '4-Tier Runtime', icon: FileCode2 },
                  { id: 'oscal' as const, label: 'OSCAL + CBOR Merkle', icon: FileCheck2 },
                ].map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={artifactTab === t.id}
                      onClick={() => setArtifactTab(t.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        artifactTab === t.id
                          ? 'border-sky-600 bg-sky-600 text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                      {t.label}
                    </button>
                  );
                })}
              </div>

              <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                S_k: {compiled.merkleNextRoot.slice(0, 14)}…
              </span>
            </div>

            <div className="border border-slate-200 dark:border-slate-800 rounded-md overflow-hidden bg-slate-950 text-slate-100">
              <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between gap-3 text-xs font-mono">
                <span className="text-slate-200 truncate">{activeArtifact.title}</span>
                <button
                  type="button"
                  onClick={() => handleCopy(artifactTab, activeArtifact.code)}
                  className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-white cursor-pointer shrink-0"
                >
                  {copiedKey === artifactTab ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" aria-hidden="true" />
                      Copy Output
                    </>
                  )}
                </button>
              </div>
              <pre
                className={`p-4 text-[11px] font-mono leading-relaxed whitespace-pre-wrap break-words max-h-[420px] overflow-y-auto ${activeArtifact.tone}`}
              >
                {activeArtifact.code}
              </pre>
            </div>
          </div>
        </div>
      </section>

      {/* Executive 1-Page Architecture & Compliance Decision Record (Q1-Q3) */}
      <section aria-label="Architecture and Compliance Decision Records Q1 through Q3" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-base font-semibold text-slate-950 dark:text-white">
            Executive Architecture &amp; Compliance Decision Record (Q1 – Q3)
          </h3>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
            Due-Diligence Verified · VLink Zero-TCP · Customer-Hosted Sovereign Custody
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4">
          {ARCHITECTURE_DECISION_RECORDS.map((adr) => (
            <article
              key={adr.id}
              className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden"
            >
              <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-start justify-between gap-4">
                <div className="max-w-3xl">
                  <div className="text-xs font-mono font-semibold text-sky-700 dark:text-sky-400">
                    {adr.id} · ESTABLISHED DECISION
                  </div>
                  <h4 className="text-base font-bold text-slate-950 dark:text-white mt-1">
                    {adr.question}
                  </h4>
                  <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-300 mt-1.5">
                    {adr.decision}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                    {adr.rationale}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2 shrink-0 min-w-[210px]">
                  {adr.metrics.map((m) => (
                    <div
                      key={m.label}
                      className="px-3 py-2 rounded border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60"
                    >
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">{m.label}</div>
                      <div className="text-xs font-mono font-bold text-slate-950 dark:text-white tabular-nums mt-0.5">
                        {m.value}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-5 bg-slate-50/40 dark:bg-slate-950/30 grid grid-cols-1 md:grid-cols-2 gap-3">
                {adr.pillars.map((pillar) => (
                  <div
                    key={pillar.title}
                    className="p-3.5 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                  >
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      {pillar.title}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                      {pillar.detail}
                    </p>
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>
        </>
      )}
    </div>
  );
}
