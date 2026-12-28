import React, { useEffect, useState } from 'react';
import {
  Cpu,
  HardDrive,
  Network,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type {
  CanadianProvinceCode,
  NvidiaVgpuLicenseTier,
  VgpuAllocationEvaluation,
  VgpuSiliconClass,
  VgpuWorkloadIntent,
  VirtualBdStorageEvaluation,
  VlinkDestinationId,
  VlinkRouteEvaluation,
} from '../engine/canadianSovereignFabricEngine';

type SubsystemTab = 'vlink' | 'virtualbd' | 'vgpu';

const DEMO_VALID_TIA = '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08';

export function SovereignSubsystemsLabPanel() {
  const [activeTab, setActiveTab] = useState<SubsystemTab>('vlink');

  // Tab 1: vlink state
  const [sourceProvince, setSourceProvince] = useState<CanadianProvinceCode>('CA-QC');
  const [destinationId, setDestinationId] = useState<VlinkDestinationId>('ca-torix-toronto-metal');
  const [containsPersonalData, setContainsPersonalData] = useState<boolean>(true);
  const [hasTiaAttached, setHasTiaAttached] = useState<boolean>(false);
  const [egressTb, setEgressTb] = useState<number>(100);
  const [workloadRole, setWorkloadRole] = useState<'stateful_database' | 'stateless_compute_burst'>('stateless_compute_burst');
  const [vlinkEval, setVlinkEval] = useState<VlinkRouteEvaluation | null>(null);

  // Tab 2: VIRTUALBD state
  const [replicationMode, setReplicationMode] = useState<'synchronous_wan_raid' | 'csi_two_tier_async_cow'>('csi_two_tier_async_cow');
  const [datasetGb, setDatasetGb] = useState<number>(4000);
  const [wanRttMs, setWanRttMs] = useState<number>(18);
  const [dedupeRatio, setDedupeRatio] = useState<number>(4);
  const [vbdEval, setVbdEval] = useState<VirtualBdStorageEvaluation | null>(null);

  // Tab 3: VGPU VEKLOM state
  const [workloadIntent, setWorkloadIntent] = useState<VgpuWorkloadIntent>('fractional_multi_tenant');
  const [siliconClass, setSiliconClass] = useState<VgpuSiliconClass>('amd_instinct_mxgpu');
  const [concurrentUsers, setConcurrentUsers] = useState<number>(40);
  const [hasNvidiaLicenseServer, setHasNvidiaLicenseServer] = useState<boolean>(false);
  const [nvidiaLicenseTier, setNvidiaLicenseTier] = useState<NvidiaVgpuLicenseTier>('none');
  const [enforceVramSanitization, setEnforceVramSanitization] = useState<boolean>(true);
  const [enforceFirmwareAttestation, setEnforceFirmwareAttestation] = useState<boolean>(true);
  const [vgpuEval, setVgpuEval] = useState<VgpuAllocationEvaluation | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const resp = await fetch('/v1/fabric/evaluate-vlink', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceProvince,
          destinationId,
          containsPersonalData,
          tiaArtifactSha256: hasTiaAttached ? DEMO_VALID_TIA : '',
          egressTbPerMonth: egressTb,
          workloadRole,
        }),
      });
      if (resp.ok && !cancelled) {
        const data = await resp.json();
        setVlinkEval(data.evaluation);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [sourceProvince, destinationId, containsPersonalData, hasTiaAttached, egressTb, workloadRole]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const resp = await fetch('/v1/fabric/evaluate-virtualbd', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          replicationMode,
          datasetGb,
          dailyWriteChurnPct: 5,
          wanRttMs,
          dedupeCompressionRatio: dedupeRatio,
          targetCloudEgressPerGbUsd: 0.09,
        }),
      });
      if (resp.ok && !cancelled) {
        const data = await resp.json();
        setVbdEval(data.evaluation);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [replicationMode, datasetGb, wanRttMs, dedupeRatio]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const resp = await fetch('/v1/fabric/evaluate-vgpu', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workloadIntent,
          siliconClass,
          concurrentUsers,
          hasNvidiaLicenseServer,
          nvidiaLicenseTier,
          enforceVramSanitization,
          enforceFirmwareAttestation,
        }),
      });
      if (resp.ok && !cancelled) {
        const data = await resp.json();
        setVgpuEval(data.evaluation);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    workloadIntent,
    siliconClass,
    concurrentUsers,
    hasNvidiaLicenseServer,
    nvidiaLicenseTier,
    enforceVramSanitization,
    enforceFirmwareAttestation,
  ]);

  return (
    <section
      aria-labelledby="sovereign-subsystems-lab-heading"
      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="space-y-1 max-w-3xl">
          <div className="text-xs font-mono text-sky-700 dark:text-sky-400">
            Production Engineering Gates · Built on veklom-byos-backend &amp; veklom-vnp
          </div>
          <h3
            id="sovereign-subsystems-lab-heading"
            className="text-lg font-bold tracking-tight text-slate-900 dark:text-white"
          >
            Live Subsystem Validators: vlink Egress/Law 25, VIRTUALBD Physics &amp; VGPU VEKLOM Licensing
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Test the three hard physics, cost, and licensing barriers required to run a Canadian Sovereign Hybrid Cloud Operating Fabric across bare metal and public clouds without hidden egress bills, WAN storage stalls, or GPU vendor lockouts.
          </p>
        </div>

        {/* Interactive Tab Selector */}
        <div
          role="tablist"
          aria-label="Veklom Subsystem Production Validators"
          className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 rounded-md border border-slate-200 dark:border-slate-800"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'vlink'}
            onClick={() => setActiveTab('vlink')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'vlink'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Network className="w-3.5 h-3.5" aria-hidden="true" />
            vlink Law 25 &amp; Egress
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'virtualbd'}
            onClick={() => setActiveTab('virtualbd')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'virtualbd'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <HardDrive className="w-3.5 h-3.5" aria-hidden="true" />
            VIRTUALBD Physics
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'vgpu'}
            onClick={() => setActiveTab('vgpu')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'vgpu'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" aria-hidden="true" />
            VGPU VEKLOM Gate
          </button>
        </div>
      </div>

      {/* TAB 1: vlink */}
      {activeTab === 'vlink' && (
        <div role="tabpanel" className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="font-medium text-slate-700 dark:text-slate-300">Verified Resident Province</span>
                <select
                  value={sourceProvince}
                  onChange={(e) => setSourceProvince(e.target.value as CanadianProvinceCode)}
                  className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-white"
                >
                  <option value="CA-QC">Quebec (CA-QC · Law 25)</option>
                  <option value="CA-ON">Ontario (CA-ON)</option>
                  <option value="CA-BC">British Columbia (CA-BC)</option>
                  <option value="CA-AB">Alberta (CA-AB)</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-medium text-slate-700 dark:text-slate-300">Workload Role</span>
                <select
                  value={workloadRole}
                  onChange={(e) => setWorkloadRole(e.target.value as 'stateful_database' | 'stateless_compute_burst')}
                  className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-white"
                >
                  <option value="stateless_compute_burst">Stateless Compute Burst</option>
                  <option value="stateful_database">Stateful Primary Database</option>
                </select>
              </label>
            </div>

            <label className="block space-y-1">
              <span className="font-medium text-slate-700 dark:text-slate-300">Target Mesh Destination</span>
              <select
                value={destinationId}
                onChange={(e) => setDestinationId(e.target.value as VlinkDestinationId)}
                className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-white"
              >
                <option value="ca-qix-montreal-metal">Canadian Bare Metal · Montreal (QIX · $0 Egress)</option>
                <option value="ca-torix-toronto-metal">Canadian Bare Metal · Toronto/Quinte West (TorIX · $0 Egress)</option>
                <option value="ca-ovh-bhs-unmetered">OVHcloud Beauharnois Unmetered (CA-QC · $0 Egress)</option>
                <option value="aws-ca-central-1">AWS ca-central-1 (Montreal · US-owned · $7,800/100TB)</option>
                <option value="azure-canada-central">Azure Canada Central (Toronto · US-owned · $6,400/100TB)</option>
                <option value="gcp-us-east4-burst">Google Cloud us-east4 (Virginia · US · $6,254/100TB)</option>
              </select>
            </label>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={containsPersonalData}
                  onChange={(e) => setContainsPersonalData(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-700 accent-sky-600"
                />
                <span className="text-slate-700 dark:text-slate-300">Contains Personal Data (PI)</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasTiaAttached}
                  onChange={(e) => setHasTiaAttached(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-700 accent-sky-600"
                />
                <span className="text-slate-700 dark:text-slate-300">Valid Law 25 s. 17 TIA SHA-256 Attached</span>
              </label>
            </div>

            <label className="block space-y-1">
              <div className="flex justify-between font-mono text-[11px] tabular-nums">
                <span className="text-slate-700 dark:text-slate-300">Monthly Cross-Cloud Egress Volume</span>
                <strong className="text-sky-700 dark:text-sky-400">{egressTb} TB / mo</strong>
              </div>
              <input
                type="range"
                min={10}
                max={300}
                step={10}
                value={egressTb}
                onChange={(e) => setEgressTb(Number(e.target.value))}
                className="w-full accent-sky-600 cursor-pointer"
              />
            </label>
          </div>

          <div className="lg:col-span-7 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 pt-4 lg:pt-0 lg:pl-5 space-y-3 text-xs">
            {vlinkEval && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {vlinkEval.blocked ? (
                      <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
                    ) : (
                      <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                    )}
                    <span
                      data-testid="vlink-verdict"
                      className={`font-mono font-bold ${
                        vlinkEval.blocked ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {vlinkEval.verdict}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
                    Peering: {vlinkEval.peeringExchange}
                  </span>
                </div>

                <div className="font-mono text-[11px] text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-3 py-2">
                  {vlinkEval.routePath}
                </div>

                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{vlinkEval.statuteNotice}</p>
                <p className="text-slate-600 dark:text-slate-400 leading-relaxed">{vlinkEval.recommendation}</p>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800 font-mono tabular-nums">
                  <div>
                    <div className="text-[11px] text-slate-500">Selected Monthly</div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      ${vlinkEval.monthlyEgressUsd.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">100 TB AWS / Azure</div>
                    <div className="text-sm font-semibold text-red-700 dark:text-red-400">
                      $7,800 / $6,400
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">100 TB GCP / Mid</div>
                    <div className="text-sm font-semibold text-amber-700 dark:text-amber-400">
                      $6,254 / $750
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Annual Savings vs AWS</div>
                    <div className="text-sm font-bold text-emerald-700 dark:text-emerald-400">
                      ${vlinkEval.annualSavingsVsAwsUsd.toLocaleString()}/yr
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: VIRTUALBD */}
      {activeTab === 'virtualbd' && (
        <div role="tabpanel" className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 space-y-3 text-xs">
            <div className="space-y-1.5">
              <span className="font-medium text-slate-700 dark:text-slate-300 block">Storage Replication Architecture</span>
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => setReplicationMode('csi_two_tier_async_cow')}
                  aria-pressed={replicationMode === 'csi_two_tier_async_cow'}
                  className={`text-left px-3 py-2 rounded-md border transition-colors cursor-pointer ${
                    replicationMode === 'csi_two_tier_async_cow'
                      ? 'border-sky-600 bg-sky-50 dark:bg-sky-950/35 text-slate-900 dark:text-white font-semibold'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  CSI Two-Tier: Local NVMe Ceph/DRBD (&lt;100 µs) + Async Compressed CoW Snapshots
                </button>
                <button
                  type="button"
                  onClick={() => setReplicationMode('synchronous_wan_raid')}
                  aria-pressed={replicationMode === 'synchronous_wan_raid'}
                  className={`text-left px-3 py-2 rounded-md border transition-colors cursor-pointer ${
                    replicationMode === 'synchronous_wan_raid'
                      ? 'border-amber-600 bg-amber-50 dark:bg-amber-950/35 text-slate-900 dark:text-white font-semibold'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Anti-Pattern: Synchronous Cross-Cloud WAN RAID Block Mirror
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 font-mono text-[11px] tabular-nums">
              <label className="block space-y-1">
                <span className="text-slate-700 dark:text-slate-300">Dataset Size: {datasetGb} GB</span>
                <input
                  type="range"
                  min={500}
                  max={20000}
                  step={500}
                  value={datasetGb}
                  onChange={(e) => setDatasetGb(Number(e.target.value))}
                  className="w-full accent-sky-600 cursor-pointer"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-slate-700 dark:text-slate-300">Cross-Cloud WAN RTT: {wanRttMs} ms</span>
                <input
                  type="range"
                  min={4}
                  max={80}
                  step={2}
                  value={wanRttMs}
                  onChange={(e) => setWanRttMs(Number(e.target.value))}
                  className="w-full accent-sky-600 cursor-pointer"
                />
              </label>
            </div>

            <label className="block space-y-1 font-mono text-[11px] tabular-nums">
              <span className="text-slate-700 dark:text-slate-300">Async Snapshot Dedupe/Compression Ratio: {dedupeRatio}×</span>
              <input
                type="range"
                min={1}
                max={8}
                step={0.5}
                value={dedupeRatio}
                onChange={(e) => setDedupeRatio(Number(e.target.value))}
                className="w-full accent-sky-600 cursor-pointer"
              />
            </label>
          </div>

          <div className="lg:col-span-7 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 pt-4 lg:pt-0 lg:pl-5 space-y-3 text-xs">
            {vbdEval && (
              <>
                <div className="flex items-center gap-2">
                  {vbdEval.blocked ? (
                    <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
                  ) : (
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                  )}
                  <span
                    data-testid="virtualbd-verdict"
                    className={`font-mono font-bold ${
                      vbdEval.blocked ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {vbdEval.verdict}
                  </span>
                </div>

                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{vbdEval.physicsSummary}</p>
                <p className="text-slate-500 dark:text-slate-400">{vbdEval.rpoNote}</p>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800 font-mono tabular-nums">
                  <div>
                    <div className="text-[11px] text-slate-500">Write Commit Latency</div>
                    <div className={`text-sm font-bold ${vbdEval.blocked ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
                      {vbdEval.writeCommitLatencyUs.toLocaleString()} µs
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Sync QD=1 IOPS</div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      {vbdEval.estimatedMaxSyncIops.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Daily WAN Wire</div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {vbdEval.dailyReplicatedWireGb} GB/d
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Metered Egress Est.</div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      ${vbdEval.monthlyWanEgressUsd.toLocaleString()}/mo
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: VGPU VEKLOM */}
      {activeTab === 'vgpu' && (
        <div role="tabpanel" className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 space-y-3 text-xs">
            <label className="block space-y-1">
              <span className="font-medium text-slate-700 dark:text-slate-300">Tenant GPU Workload Path</span>
              <select
                value={workloadIntent}
                onChange={(e) => setWorkloadIntent(e.target.value as VgpuWorkloadIntent)}
                className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-white"
              >
                <option value="fractional_multi_tenant">Fractional Multi-Tenant Sharing (Default: AMD MxGPU SR-IOV)</option>
                <option value="peak_single_tenant_training">Peak Single-Tenant Training (Whole-GPU IOMMU Passthrough)</option>
                <option value="nvidia_datacenter_inference">Data-Center Multi-Tenant Inference (NVIDIA MIG up to 7 slices)</option>
                <option value="enterprise_vgpu_byol">Enterprise NVIDIA vGPU Profile (Requires Active NLS BYOL)</option>
              </select>
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="font-medium text-slate-700 dark:text-slate-300">Host Silicon Class</span>
                <select
                  value={siliconClass}
                  onChange={(e) => setSiliconClass(e.target.value as VgpuSiliconClass)}
                  className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-white"
                >
                  <option value="amd_instinct_mxgpu">AMD Instinct MxGPU (SR-IOV)</option>
                  <option value="nvidia_hopper_blackwell_dc">NVIDIA Ampere/Hopper/Blackwell DC</option>
                  <option value="consumer_rtx_gpu">Consumer RTX GPU (No SR-IOV/MIG)</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="font-medium text-slate-700 dark:text-slate-300">NVIDIA BYOL Tier</span>
                <select
                  value={nvidiaLicenseTier}
                  onChange={(e) => {
                    const tier = e.target.value as NvidiaVgpuLicenseTier;
                    setNvidiaLicenseTier(tier);
                    setHasNvidiaLicenseServer(tier !== 'none');
                  }}
                  className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-white"
                >
                  <option value="none">No License Server (Unlicensed)</option>
                  <option value="vApps_10">vApps ($10 / CCU / yr)</option>
                  <option value="vPC_50">vPC ($50 / CCU / yr)</option>
                  <option value="rtx_vWS_250">RTX vWS ($250 / CCU / yr)</option>
                </select>
              </label>
            </div>

            <label className="block space-y-1 font-mono text-[11px] tabular-nums">
              <span className="text-slate-700 dark:text-slate-300">Concurrent Tenant Users (CCUs): {concurrentUsers}</span>
              <input
                type="range"
                min={5}
                max={200}
                step={5}
                value={concurrentUsers}
                onChange={(e) => setConcurrentUsers(Number(e.target.value))}
                className="w-full accent-sky-600 cursor-pointer"
              />
            </label>

            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enforceVramSanitization}
                  onChange={(e) => setEnforceVramSanitization(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-700 accent-sky-600"
                />
                <span className="text-slate-700 dark:text-slate-300">Teardown VRAM Sanitization</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enforceFirmwareAttestation}
                  onChange={(e) => setEnforceFirmwareAttestation(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-700 accent-sky-600"
                />
                <span className="text-slate-700 dark:text-slate-300">Firmware Attestation</span>
              </label>
            </div>
          </div>

          <div className="lg:col-span-7 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 pt-4 lg:pt-0 lg:pl-5 space-y-3 text-xs">
            {vgpuEval && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {vgpuEval.blocked ? (
                      <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
                    ) : (
                      <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                    )}
                    <span
                      data-testid="vgpu-verdict"
                      className={`font-mono font-bold ${
                        vgpuEval.blocked ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {vgpuEval.verdict}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold">
                    Annual License Cost: ${vgpuEval.annualVgpuLicenseUsd.toLocaleString()} USD/yr
                  </span>
                </div>

                <div className="font-semibold text-slate-900 dark:text-white">{vgpuEval.assignedPath}</div>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{vgpuEval.enforcementRiskNote}</p>

                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1 font-mono text-[11px]">
                  {vgpuEval.hardeningChecks.map((chk) => (
                    <div
                      key={chk}
                      className={chk.startsWith('PASS') ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}
                    >
                      {chk}
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
