import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Cpu,
  Download,
  Globe,
  HardDrive,
  Layers,
  Network,
  Scale,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import {
  CANADIAN_REGULATORY_CONTROLS,
  CapabilityProvenance,
  computeEconomicsCrossover,
  computeEgressEconomics,
  GSC_EDGE_OBSERVABILITY,
  PLATFORM_FUSION_MATRIX,
  SKIES_CLI_SPATIAL_CONTRACT,
  VEKLOM_SUBSYSTEM_BLUEPRINTS,
  VGPU_PATHS,
} from '../engine/spatialWorkspaceEngine';
import { WEBXR_STUB_CONTRACTS } from './spatial/webxrAdapter';
import { ExportPreviewModal } from './ExportPreviewModal';
import { ExportPayload, triggerReliableExport } from '../utils/exportFile';
import { HardwareParadoxLabPanel } from './HardwareParadoxLabPanel';
import { NexusSwitchHardenedPanel } from './NexusSwitchHardenedPanel';
import { SovereignSubsystemsLabPanel } from './SovereignSubsystemsLabPanel';
import { DomainEdgeHealthPanel } from './DomainEdgeHealthPanel';

interface SovereignFabricBlueprintViewProps {
  onOpenSpatialOs: () => void;
}

const PROVENANCE_STYLE: Record<CapabilityProvenance, string> = {
  AVAILABLE: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  PREVIEW: 'border-sky-500/40 bg-sky-500/15 text-sky-700 dark:text-sky-300',
  PLANNED: 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300',
  SIMULATED: 'border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300',
};

const HITL_SPRINTS = [
  {
    sprint: 'Sprint 0 · Weeks 1–2',
    title: 'Desktop 3D Block-Out & Zero-Dollar Baseline',
    detail:
      'Three.js Three-Zone stage, BatchedMesh/instanced microVMs, Fresnel Write Fence, WebXR SpatialRuntimeAdapter stubs, $0 mock SSE Nov 23 Redis trace (12.80 ms outlier), virtual-fido rejection tests.',
  },
  {
    sprint: 'Sprint 1 · Weeks 3–6',
    title: 'Sovereign Cutover & Live Mode A Bridge',
    detail:
      'Decommission us-west1 Cloud SQL & Firebase Auth onto Canadian CloudNativePG + Keycloak/Zitadel (BE=0 hardware FIDO2, Yubico AN #100957), bind veklom-byos-backend / veklom-vnp, pass SEC-PCAP.1.',
  },
  {
    sprint: 'Sprint 2 · Months 2–4',
    title: 'Compiled skiesd Containment & 5-Stage Agent Loop',
    detail:
      'Wire Rust skiesd: Bucket [+1] plain dm-crypt over /dev/zram with O(1) 64-byte key shred, Firecracker v1.17+ & Kata v4.3.1+, Tetragon LSM (≤38 trampolines), WASI 0.3, RFC 8949 dCBOR + ML-DSA-65 ledger.',
  },
  {
    sprint: 'Sprint 3 · Months 5–12',
    title: 'Multi-Cloud Mode B, GSC Observability & WebXR Activation',
    detail:
      'Connect AWS ca-central-1 Direct Connect + Nitro Sandboxes, Azure ExpressRoute Local + NCC40ads_H100_v5 CoCo, GSC URL Inspection/CWV strip, Quest/AR passthrough, and May 1, 2027 Law 25/AMF/OSFI dossier.',
  },
];

function buildFabricBlueprintMarkdown(tbPerMonth: number, utilPct: number): string {
  const egress = computeEgressEconomics(tbPerMonth);
  const econ = computeEconomicsCrossover(utilPct);
  const lines = [
    '# Skies by Veklom — Canadian Sovereign Hybrid Cloud Operating Fabric & 3D WebXR Blueprint',
    '',
    '> Epistemic Honesty Notice (Nov 2026): GitHub org `reprewindai-dev` publicly indexes `veklom-byos-backend` and `veklom-vnp`. Subsystems `vlink`, `VIRTUALBD`, `VGPU VEKLOM`, and `skiesd` are explicitly tagged `PLANNED` / `PREVIEW` / `SIMULATED` pending open repository publication and sovereign cutover off prototype `us-west1` Cloud SQL & Firebase Auth.',
    '',
    '## 1. Biological Fusion: Cloudflare × Docker × Coolify -> Sovereign Hybrid Operating Fabric',
    ...PLATFORM_FUSION_MATRIX.map(
      (r) => `- **${r.dimension}**: ${r.skiesFabric} (Eliminates: Cloudflare [${r.cloudflare}] | Docker [${r.docker}] | Coolify [${r.coolify}])`
    ),
    '',
    `## 2. Egress Economics Model (${tbPerMonth} TB/mo)`,
    `- AWS Internet Egress: $${egress.awsInternetUsd.toLocaleString()} USD/mo`,
    `- Azure Internet Egress: $${egress.azureInternetUsd.toLocaleString()} USD/mo`,
    `- GCP Internet Egress: $${egress.gcpInternetUsd.toLocaleString()} USD/mo`,
    `- AWS 1 Gbps Hosted Direct Connect ($241 + $0.02/GB): $${egress.awsDirectConnectUsd.toLocaleString()} USD/mo`,
    `- Azure ExpressRoute Local Unlimited (30.6 TB breakeven): $${egress.azureExpressRouteLocalUsd.toLocaleString()} USD/mo`,
    `- OVHcloud / TorIX Canadian Peering: $${egress.ovhTorIxUnmeteredUsd} USD/mo`,
    `- Recommendation: ${egress.recommendation}`,
    '',
    `## 3. Mode A vs Mode B Token Crossover (${utilPct}% GPU Duty)`,
    `- Recommended: ${econ.recommendedMode}`,
    `- Mode A (Claude Sonnet 5.5): $${econ.modeACachedPer1MUsd}/1M cached | $${econ.modeAUncachedPer1MUsd}/1M uncached`,
    `- Mode B H100 CC: $${econ.modeBH100Per1MUsd}/1M | Mode B Blackwell B200 TEE: $${econ.modeBB200Per1MUsd}/1M`,
    '',
    '## 4. VGPU VEKLOM 4-Path Silicon Governance',
    ...VGPU_PATHS.map((p) => `- **${p.name}** (${p.licensingModel}): ${p.bestFor} — Caveat: ${p.caveat}`),
    '',
    '## 5. Canadian Regulatory Controls (Law 25 · Bill C-8 · May 1, 2027 AMF & OSFI E-23/B-13)',
    ...CANADIAN_REGULATORY_CONTROLS.map((c) => `- **${c.statute}**: ${c.spatialControl} -> Artifact: ${c.auditArtifact}`),
    '',
    '## 6. Unified skies CLI <-> 3D Spatial Contract',
    ...SKIES_CLI_SPATIAL_CONTRACT.map((c) => `- \`${c.command}\` -> \`${c.apiRoute}\` -> ${c.spatialResponse}`),
  ];
  return lines.join('\n');
}

export function SovereignFabricBlueprintView({
  onOpenSpatialOs,
}: SovereignFabricBlueprintViewProps) {
  const [tbPerMonth, setTbPerMonth] = useState<number>(100);
  const [utilPct, setUtilPct] = useState<number>(35);
  const [selectedVgpuId, setSelectedVgpuId] = useState<string>(VGPU_PATHS[0].id);
  const [exportPayload, setExportPayload] = useState<ExportPayload | null>(null);

  const egress = useMemo(() => computeEgressEconomics(tbPerMonth), [tbPerMonth]);
  const crossover = useMemo(() => computeEconomicsCrossover(utilPct), [utilPct]);
  const selectedVgpu = VGPU_PATHS.find((v) => v.id === selectedVgpuId) ?? VGPU_PATHS[0];

  const handleExportBlueprint = () => {
    const md = buildFabricBlueprintMarkdown(tbPerMonth, utilPct);
    const payload = triggerReliableExport(
      'skies-canadian-sovereign-hybrid-fabric-blueprint.md',
      md,
      'text/markdown;charset=utf-8'
    );
    setExportPayload(payload);
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Hardened 6-Tier Veklom Nexus Switch (Single-Use CAPPO Leases · Escrow Gates · Dual-Tier Ed25519 VFRAC-1) */}
      <NexusSwitchHardenedPanel />

      {/* Live Canadian Sovereign Fabric Validators (vlink Law 25/Egress · VIRTUALBD Physics · VGPU VEKLOM Licensing) */}
      <SovereignSubsystemsLabPanel />

      {/* Live Domain, Edge HTTP 530 & Email Deliverability / MXToolbox Decoder */}
      <DomainEdgeHealthPanel />

      {/* Strategic Discovery Advisor (RCPT-1191) · Hardware Acceleration Paradox & Live 100 MB Benchmark */}
      <HardwareParadoxLabPanel />

      {/* Executive Header */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="text-[11px] font-mono uppercase tracking-wider text-sky-600 dark:text-sky-400">
              SKIES BY VEKLOM · QUINTE WEST, ONTARIO · SOVEREIGN HYBRID CLOUD OPERATING FABRIC
            </div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Cloudflare × Docker × Coolify Fusion, Subsystem Engineering &amp; 3D Spatial Blueprint
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Not a passive PaaS: a Canadian Sovereign Hybrid Cloud Operating Fabric uniting Git-to-deploy ergonomics at the top, an egress-aware Canadian IXP mesh (<span className="font-mono">vlink</span>) in the middle, and inspectable microVM, <span className="font-mono">VIRTUALBD</span> CSI, and <span className="font-mono">VGPU VEKLOM</span> silicon governance underneath.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenSpatialOs}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Open 3D Spatial OS
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleExportBlueprint}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-slate-900 dark:bg-sky-600 text-white hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export Blueprint (.md)
            </button>
          </div>
        </div>

        {/* Verified Public Footprint vs Planned Boundary Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          <div className="rounded-md border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/20 p-3">
            <div className="text-[10px] font-mono uppercase text-emerald-700 dark:text-emerald-400">
              Verified Public Footprint (Nov 2026)
            </div>
            <div className="text-xs font-semibold text-slate-900 dark:text-white mt-0.5">
              reprewindai-dev (94 repos)
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
              veklom-byos-backend &amp; veklom-vnp indexed; vlink/VIRTUALBD/VGPU marked PLANNED.
            </div>
          </div>
          <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3">
            <div className="text-[10px] font-mono uppercase text-slate-500 dark:text-slate-400">
              Canada Market Context (2026)
            </div>
            <div className="text-xs font-semibold text-slate-900 dark:text-white mt-0.5">
              85% US Hyperscaler Share
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
              AWS 42% · Azure 31% · GCP 12% (CAMP Parting Clouds) · 11 CIRA IXPs (TorIX 2.3 Tbps).
            </div>
          </div>
          <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3">
            <div className="text-[10px] font-mono uppercase text-slate-500 dark:text-slate-400">
              Statutory Compliance Gate
            </div>
            <div className="text-xs font-semibold text-slate-900 dark:text-white mt-0.5">
              May 1, 2027 · AMF &amp; OSFI E-23
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
              Quebec Law 25 s. 17 TIA + Bill C-8 CCSPA s. 30 (enacted June 15, 2026).
            </div>
          </div>
          <div className="rounded-md border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/20 p-3">
            <div className="text-[10px] font-mono uppercase text-amber-800 dark:text-amber-300">
              Mandatory Sovereign Cutover
            </div>
            <div className="text-xs font-semibold text-slate-900 dark:text-white mt-0.5">
              Migrate Off us-west1 Prototype
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
              Move Cloud SQL &amp; Firebase Auth onto Canadian CloudNativePG + Keycloak/Zitadel.
            </div>
          </div>
        </div>
      </section>

      {/* Section 1: Cloudflare x Docker x Coolify Biological Fusion Matrix */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-sky-500" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            1. Platform Fusion Matrix: Cloudflare × Docker × Coolify v4+ → Skies Sovereign Fabric
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] font-mono uppercase text-slate-500 dark:text-slate-400">
                <th className="py-2 pr-3">Dimension</th>
                <th className="py-2 px-3">Cloudflare (Workers &amp; Containers)</th>
                <th className="py-2 px-3">Docker Engine (OCI)</th>
                <th className="py-2 px-3">Coolify v4+ (PaaS)</th>
                <th className="py-2 pl-3 text-sky-600 dark:text-sky-400">Skies Operating Fabric</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {PLATFORM_FUSION_MATRIX.map((row) => (
                <tr key={row.dimension} className="align-top">
                  <td className="py-2.5 pr-3 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                    {row.dimension}
                  </td>
                  <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">{row.cloudflare}</td>
                  <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">{row.docker}</td>
                  <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">{row.coolify}</td>
                  <td className="py-2.5 pl-3 text-slate-900 dark:text-slate-100 font-medium bg-sky-50/40 dark:bg-sky-950/20">
                    {row.skiesFabric}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 2: Four Veklom Subsystems + Interactive Egress & VGPU Calculators */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: 4 Subsystems Audit */}
        <div className="xl:col-span-7 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-sky-500" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              2. Veklom Subsystem Public Footprint Audit &amp; Production Engineering
            </h3>
          </div>
          <div className="space-y-3">
            {VEKLOM_SUBSYSTEM_BLUEPRINTS.map((sub) => (
              <div
                key={sub.id}
                className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {sub.name}
                    </span>
                    <span className="ml-2 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {sub.subtitle}
                    </span>
                  </div>
                  <span
                    className={`px-2 py-0.5 text-[10px] font-mono rounded border ${PROVENANCE_STYLE[sub.provenance]}`}
                  >
                    {sub.provenance}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[11px]">
                  <div>
                    <div className="text-[10px] font-mono uppercase text-slate-500 dark:text-slate-400">
                      Public Record (Nov 2026)
                    </div>
                    <p className="text-slate-700 dark:text-slate-300 mt-0.5 leading-snug">
                      {sub.publicFootprintNov2026}
                    </p>
                  </div>
                  <div>
                    <div className="text-[10px] font-mono uppercase text-amber-700 dark:text-amber-400">
                      Hard Physics / Cost Barrier
                    </div>
                    <p className="text-slate-700 dark:text-slate-300 mt-0.5 leading-snug">
                      {sub.hardBarrier}
                    </p>
                  </div>
                  <div>
                    <div className="text-[10px] font-mono uppercase text-emerald-700 dark:text-emerald-400">
                      Required Production Path
                    </div>
                    <p className="text-slate-700 dark:text-slate-300 mt-0.5 leading-snug">
                      {sub.requiredProductionEngineering}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Interactive Egress Calculator + VGPU 4-Path Selector + Mode A/B Token Crossover */}
        <div className="xl:col-span-5 space-y-5">
          {/* Interactive vlink Egress Economics Calculator */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Network className="w-4 h-4 text-sky-500" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  vlink Egress &amp; Peering Calculator
                </h3>
              </div>
              <span className="text-xs font-mono font-semibold text-sky-600 dark:text-sky-400">
                {tbPerMonth} TB / mo
              </span>
            </div>
            <input
              type="range"
              min={10}
              max={200}
              step={10}
              value={tbPerMonth}
              onChange={(e) => setTbPerMonth(Number(e.target.value))}
              aria-label="Monthly Cross-Cloud Egress Volume in Terabytes"
              className="w-full accent-sky-600 cursor-pointer"
            />
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono text-[11px]">
              <div className="rounded border border-slate-200 dark:border-slate-800 p-2">
                <div className="text-[10px] text-slate-500">AWS Internet</div>
                <div className="font-semibold text-red-600 dark:text-red-400">
                  ${egress.awsInternetUsd.toLocaleString()}
                </div>
              </div>
              <div className="rounded border border-slate-200 dark:border-slate-800 p-2">
                <div className="text-[10px] text-slate-500">Azure Internet</div>
                <div className="font-semibold text-amber-600 dark:text-amber-400">
                  ${egress.azureInternetUsd.toLocaleString()}
                </div>
              </div>
              <div className="rounded border border-slate-200 dark:border-slate-800 p-2">
                <div className="text-[10px] text-slate-500">GCP Internet</div>
                <div className="font-semibold text-amber-600 dark:text-amber-400">
                  ${egress.gcpInternetUsd.toLocaleString()}
                </div>
              </div>
              <div className="rounded border border-sky-200 dark:border-sky-900/60 bg-sky-50/40 dark:bg-sky-950/20 p-2">
                <div className="text-[10px] text-slate-500">AWS Direct Conn.</div>
                <div className="font-semibold text-sky-700 dark:text-sky-300">
                  ${egress.awsDirectConnectUsd.toLocaleString()}
                </div>
              </div>
              <div className="rounded border border-sky-200 dark:border-sky-900/60 bg-sky-50/40 dark:bg-sky-950/20 p-2">
                <div className="text-[10px] text-slate-500">Azure ER Local</div>
                <div className="font-semibold text-sky-700 dark:text-sky-300">
                  ${egress.azureExpressRouteLocalUsd.toLocaleString()} flat
                </div>
              </div>
              <div className="rounded border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 p-2">
                <div className="text-[10px] text-slate-500">TorIX / OVH Unmet.</div>
                <div className="font-semibold text-emerald-700 dark:text-emerald-300">$0</div>
              </div>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
              {egress.recommendation}
            </p>
          </div>

          {/* Interactive VGPU VEKLOM 4-Path Selector */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-sky-500" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                VGPU VEKLOM Silicon &amp; Licensing Paths
              </h3>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {VGPU_PATHS.map((path) => {
                const active = path.id === selectedVgpu.id;
                return (
                  <button
                    key={path.id}
                    type="button"
                    onClick={() => setSelectedVgpuId(path.id)}
                    className={`text-left px-2.5 py-2 rounded border text-[11px] font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/40 text-sky-900 dark:text-sky-200'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="truncate font-semibold">{path.name}</div>
                    <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
                      {path.vendor}
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3 space-y-1.5 text-[11px]">
              <div className="font-mono text-sky-700 dark:text-sky-300 font-semibold">
                {selectedVgpu.licensingModel}
              </div>
              <div className="text-slate-700 dark:text-slate-300">
                <strong>Isolation:</strong> {selectedVgpu.isolationLevel}
              </div>
              <div className="text-slate-700 dark:text-slate-300">
                <strong>Target Workload:</strong> {selectedVgpu.bestFor}
              </div>
              <div className="text-amber-700 dark:text-amber-300">
                <strong>Engineering Caveat:</strong> {selectedVgpu.caveat}
              </div>
            </div>
          </div>

          {/* Mode A vs Mode B Token Crossover Mini-Card */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-900 dark:text-white">
                Mode A vs Mode B Token Crossover
              </span>
              <span className="font-mono text-sky-600 dark:text-sky-400 font-semibold">
                {utilPct}% Duty Cycle
              </span>
            </div>
            <input
              type="range"
              min={5}
              max={95}
              step={5}
              value={utilPct}
              onChange={(e) => setUtilPct(Number(e.target.value))}
              aria-label="Mode A vs Mode B GPU Duty Cycle"
              className="w-full accent-sky-600 cursor-pointer"
            />
            <div className="text-xs font-mono text-emerald-700 dark:text-emerald-400 font-semibold">
              {crossover.recommendedMode}
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
              {crossover.savingsNote}
            </p>
          </div>
        </div>
      </section>

      {/* Section 3: Unified skies CLI <-> 3D Spatial Contract + GSC Edge Strip */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-sky-500" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              3. Unified skies CLI ↔ API ↔ 3D Spatial Response Contract
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] font-mono uppercase text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3">Planned CLI</th>
                  <th className="py-2 px-3">Backing API Route</th>
                  <th className="py-2 px-3">Telemetry Event</th>
                  <th className="py-2 pl-3">3D Spatial Response</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {SKIES_CLI_SPATIAL_CONTRACT.map((row) => (
                  <tr key={row.command} className="align-top">
                    <td className="py-2 pr-3 font-mono text-[11px] text-sky-700 dark:text-sky-300 whitespace-nowrap">
                      {row.command}
                    </td>
                    <td className="py-2 px-3 font-mono text-[10px] text-slate-600 dark:text-slate-400">
                      {row.apiRoute}
                    </td>
                    <td className="py-2 px-3 font-mono text-[10px] text-emerald-700 dark:text-emerald-400">
                      {row.telemetryEvent}
                    </td>
                    <td className="py-2 pl-3 text-[11px] text-slate-700 dark:text-slate-300">
                      {row.spatialResponse}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Edge Gateway & GSC Visibility Strip */}
        <div className="lg:col-span-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-sky-500" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Edge &amp; GSC Observability
              </h3>
            </div>
            <span className="px-2 py-0.5 text-[10px] font-mono rounded border border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
              {GSC_EDGE_OBSERVABILITY.urlInspectionVerdict}
            </span>
          </div>
          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
            {GSC_EDGE_OBSERVABILITY.property}
          </div>
          <div className="grid grid-cols-3 gap-2 font-mono text-xs">
            <div className="rounded border border-slate-200 dark:border-slate-800 p-2">
              <div className="text-[10px] text-slate-500">LCP (≤2.5s)</div>
              <div className="font-semibold text-emerald-600 dark:text-emerald-400">
                {GSC_EDGE_OBSERVABILITY.lcpSeconds}s
              </div>
            </div>
            <div className="rounded border border-slate-200 dark:border-slate-800 p-2">
              <div className="text-[10px] text-slate-500">INP (≤200ms)</div>
              <div className="font-semibold text-emerald-600 dark:text-emerald-400">
                {GSC_EDGE_OBSERVABILITY.inpMs} ms
              </div>
            </div>
            <div className="rounded border border-slate-200 dark:border-slate-800 p-2">
              <div className="text-[10px] text-slate-500">CLS (≤0.1)</div>
              <div className="font-semibold text-emerald-600 dark:text-emerald-400">
                {GSC_EDGE_OBSERVABILITY.clsScore}
              </div>
            </div>
          </div>
          <div className="rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3 space-y-1.5 text-[11px]">
            <div>
              <strong>Coverage:</strong> {GSC_EDGE_OBSERVABILITY.coverageState}
            </div>
            <div className="font-mono text-[10px] text-sky-700 dark:text-sky-300">
              URL Inspection Quota: {GSC_EDGE_OBSERVABILITY.dailyQuotaUsed} / {GSC_EDGE_OBSERVABILITY.dailyQuotaLimit}/day ({GSC_EDGE_OBSERVABILITY.perMinQuotaLimit}/min)
            </div>
            <p className="text-[10px] text-slate-600 dark:text-slate-400 leading-snug">
              {GSC_EDGE_OBSERVABILITY.indexingApiConstraint}
            </p>
          </div>
        </div>
      </section>

      {/* Section 4: Canadian Regulatory Sovereignty Matrix */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-sky-500" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              4. Canadian Regulatory Controls (Law 25 · Bill C-8 · May 1, 2027 AMF &amp; OSFI E-23/B-13)
            </h3>
          </div>
          <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
            Bill C-27 died Jan 6, 2025 · PIPEDA in force · Bill C-8 enacted June 15, 2026
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {CANADIAN_REGULATORY_CONTROLS.map((ctrl) => (
            <div
              key={ctrl.id}
              className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 space-y-1.5"
            >
              <div className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" aria-hidden="true" />
                {ctrl.statute}
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                {ctrl.mandateContext}
              </p>
              <div className="text-[11px] text-slate-800 dark:text-slate-200 pt-1 border-t border-slate-200 dark:border-slate-800">
                <strong>3D Control:</strong> {ctrl.spatialControl}
              </div>
              <div className="text-[10px] font-mono text-sky-700 dark:text-sky-300">
                Artifact: {ctrl.auditArtifact}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Section 5: 4-Sprint HITL Plan & W3C WebXR Stubbing Table */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            5. Sequenced 4-Sprint HITL Engineering Roadmap
          </h3>
          <div className="space-y-2.5">
            {HITL_SPRINTS.map((s) => (
              <div
                key={s.sprint}
                className="rounded border border-slate-200 dark:border-slate-800 p-3 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">
                    {s.title}
                  </span>
                  <span className="text-[10px] font-mono text-sky-600 dark:text-sky-400">
                    {s.sprint}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                  {s.detail}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            6. Modular W3C WebXR Block-Up Stubbing Contract
          </h3>
          <div className="space-y-2">
            {WEBXR_STUB_CONTRACTS.map((stub) => (
              <div
                key={stub.id}
                className="rounded border border-slate-200 dark:border-slate-800 p-2.5 text-[11px] space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-slate-900 dark:text-white">
                    {stub.id}
                  </span>
                  <span className="font-mono text-[10px] text-sky-600 dark:text-sky-400">
                    {stub.w3cPrimitive}
                  </span>
                </div>
                <div className="text-slate-600 dark:text-slate-400">
                  <strong>Desktop v1:</strong> {stub.desktopBehavior}
                </div>
                <div className="text-slate-500 dark:text-slate-400">
                  <strong>Future XR:</strong> {stub.futureXrTarget}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <ExportPreviewModal
        payload={exportPayload}
        onClose={() => setExportPayload(null)}
      />
    </div>
  );
}
