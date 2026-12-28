import React, { useMemo, useState } from 'react';
import {
  Activity,
  ChevronDown,
  ChevronRight,
  Cloud,
  Flame,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  SpatialCloudId,
  SpatialFabricState,
  SpatialWorkerCommand,
} from '../../engine/spatialFabricEngine';
import {
  ACTIVE_SECURITY_ADVISORIES,
  analyzeRedisLockOutlier,
  CapabilityProvenance,
  CLOUD_ENDPOINT_DISCLOSURES,
  computeEconomicsCrossover,
  NOV23_REDIS_LOCK_EVENTS,
  SelectedSpatialEntity,
  SPATIAL_LANDMARKS,
  SpatialLandmarkId,
  VGPU_PATHS,
} from '../../engine/spatialWorkspaceEngine';

interface SpatialObjectInspectorProps {
  entity: SelectedSpatialEntity;
  fabric: SpatialFabricState;
  onDispatch: (command: SpatialWorkerCommand) => void;
  onOpenLocksTab: () => void;
  onClose: () => void;
}

const PROVENANCE_BADGE: Record<CapabilityProvenance, string> = {
  AVAILABLE: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  PREVIEW: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
  PLANNED: 'border-slate-600 bg-slate-800 text-slate-300',
  SIMULATED: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
};

const BUYER_PLAIN_ENGLISH: Record<
  SpatialLandmarkId,
  { headline: string; whatItDoes: string; whyItProtectsYou: string }
> = {
  'ca-vault-racks': {
    headline: 'Canadian Private Servers',
    whatItDoes:
      'Runs your workloads on private Canadian hardware with zero open public ports.',
    whyItProtectsYou:
      'Traffic connects outbound only, so attackers scanning the internet cannot reach your servers.',
  },
  'private-data-keys': {
    headline: 'Private Database & Keys',
    whatItDoes:
      'Stores your real customer database and encryption keys strictly on local Canadian drives.',
    whyItProtectsYou:
      'Untrusted AI agents can only read a safe copy — your real files stay locked and untouched (0 bytes changed).',
  },
  'vchip-substrate': {
    headline: 'Traffic & Compute Switchboard',
    whatItDoes:
      'Switches your system between 100% Private (Air-Gap), Hybrid Split, and Cloud Burst in one click.',
    whyItProtectsYou:
      'You control where every task runs and can cut external cloud access immediately.',
  },
  'write-fence': {
    headline: 'Read-Only Safety Wall',
    whatItDoes:
      'Separates your private Canadian data from external cloud AI tools.',
    whyItProtectsYou:
      'Blocks unapproved writes and stops personal customer data from leaving Canada.',
  },
  'tokenization-bridge': {
    headline: 'Automatic Privacy Masker',
    whatItDoes:
      'Replaces names, Quebec RAMQ numbers, and Canadian SINs with safe placeholders before calling any cloud AI.',
    whyItProtectsYou:
      'The cloud provider helps with the work without ever seeing your customer’s real personal identity.',
  },
  'bucket-b-staging': {
    headline: 'Temporary Memory Sandbox',
    whatItDoes:
      'Holds every AI-proposed change in temporary RAM so you can inspect it first.',
    whyItProtectsYou:
      'Nothing touches your real database until your checks pass and you approve it.',
  },
  'key-shred-plinth': {
    headline: 'Instant Emergency Kill Switch',
    whatItDoes:
      'Destroys the temporary encryption key in RAM immediately if a rule is violated.',
    whyItProtectsYou:
      'Wipes the untrusted session instantly with zero damage to your real data ($0 unauthorized loss).',
  },
  'hardware-key-dock': {
    headline: 'Physical Security Key Approval',
    whatItDoes:
      'Requires a real physical USB-C or NFC security key tap before saving important changes.',
    whyItProtectsYou:
      'Prevents stolen passwords or runaway AI agents from approving changes without a real person present.',
  },
};

export function SpatialObjectInspector({
  entity,
  fabric,
  onDispatch,
  onOpenLocksTab,
  onClose,
}: SpatialObjectInspectorProps) {
  const [utilPct, setUtilPct] = useState<number>(35);
  const [showTechSpecs, setShowTechSpecs] = useState<boolean>(false);
  const redisAnalysis = useMemo(() => analyzeRedisLockOutlier(), []);
  const economics = useMemo(() => computeEconomicsCrossover(utilPct), [utilPct]);

  if (entity.kind === 'cell') {
    const cell = fabric.cells[entity.slotIndex] ?? fabric.cells[0];
    return (
      <aside
        aria-label="Selected 3D Object Inspector"
        data-testid="spatial-object-inspector"
        className="w-[345px] max-w-[90vw] rounded-lg border border-slate-700 bg-[#0d1420] text-slate-200 shadow-2xl overflow-hidden"
      >
        <div className="px-3.5 py-2.5 border-b border-slate-800 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[10px] font-mono">
              <span className="text-sky-400">ISOLATED WORKER CELL</span>
              <span className={`px-1.5 py-0.5 rounded border ${PROVENANCE_BADGE.AVAILABLE}`}>
                READY
              </span>
            </div>
            <h3 className="text-sm font-semibold text-white truncate mt-0.5">{cell.name}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close object inspector"
            className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-3.5 space-y-2.5 text-xs">
          <p className="text-[12px] text-slate-200 leading-relaxed">
            Runs untrusted code inside a disposable sandbox. Your original host files stay read-only ({cell.hostOriginDiffBytes} B changed).
          </p>

          <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
            <div className="rounded border border-slate-800 bg-[#090d14] px-2.5 py-1.5">
              <div className="text-[10px] text-slate-400">Isolation</div>
              <div className="text-sky-300 font-semibold truncate">{cell.runtime}</div>
            </div>
            <div className="rounded border border-slate-800 bg-[#090d14] px-2.5 py-1.5">
              <div className="text-[10px] text-slate-400">Status</div>
              <div className="text-white font-semibold uppercase">{cell.status}</div>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={() =>
                onDispatch({ type: 'SIMULATE_ATTACK', slotIndex: entity.slotIndex })
              }
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded border border-red-900 bg-red-950/60 text-red-200 hover:bg-red-900/70 cursor-pointer"
            >
              <Flame className="w-3 h-3" aria-hidden="true" />
              Test Emergency Wipe
            </button>
            <button
              type="button"
              onClick={() =>
                onDispatch({ type: 'SEAL_COLD_KEY', slotIndex: entity.slotIndex })
              }
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded border border-emerald-800 bg-emerald-950/60 text-emerald-200 hover:bg-emerald-900/70 cursor-pointer"
            >
              <KeyRound className="w-3 h-3" aria-hidden="true" />
              Approve with Key
            </button>
          </div>
        </div>
      </aside>
    );
  }

  if (entity.kind === 'cloud') {
    const cloud = fabric.clouds.find((c) => c.id === entity.cloudId) ?? fabric.clouds[0];
    const disc = CLOUD_ENDPOINT_DISCLOSURES[entity.cloudId as SpatialCloudId];
    const isAirGap = fabric.cloudCoupling === 'separated';
    const effectivelyLinked = !isAirGap && cloud.linked;

    return (
      <aside
        aria-label="Selected 3D Object Inspector"
        data-testid="spatial-object-inspector"
        className="w-[360px] max-w-[92vw] max-h-[calc(100%-130px)] overflow-y-auto rounded-lg border border-slate-700 bg-[#0d1420] text-slate-200 shadow-2xl"
      >
        <div className="px-3.5 py-2.5 border-b border-slate-800 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[10px] font-mono">
              <span className="text-sky-400">OPTIONAL CLOUD COMPUTE</span>
              <span className={`px-1.5 py-0.5 rounded border ${PROVENANCE_BADGE[disc.provenance]}`}>
                {disc.provenance}
              </span>
            </div>
            <h3 className="text-sm font-semibold text-white leading-snug mt-0.5">
              {disc.canadianLabel}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close object inspector"
            className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-3.5 space-y-3 text-xs">
          {/* Plain-English Buyer Summary */}
          <div className="space-y-1.5">
            <p className="text-[12px] text-slate-100 leading-relaxed">
              Extra AI compute hosted in Canada. Only privacy-masked text reaches this provider — never your raw customer records.
            </p>
            <div className="rounded border border-amber-500/35 bg-amber-950/25 px-2.5 py-1.5 text-[11px] text-amber-200">
              <strong>Legal note:</strong> {disc.residencyDisclosure}
            </div>
          </div>

          {/* Primary Action First */}
          <div className="flex flex-wrap items-center justify-between gap-2 py-2 border-y border-slate-800">
            <span className="text-[11px] font-mono">
              Status:{' '}
              <strong className={effectivelyLinked ? 'text-sky-400' : 'text-emerald-400'}>
                {isAirGap ? 'AIR-GAP OFF' : cloud.linked ? 'MASKED LINK ON' : 'DISCONNECTED'}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => onDispatch({ type: 'TOGGLE_CLOUD', cloudId: cloud.id })}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded border border-slate-600 bg-slate-800 text-white hover:bg-slate-700 cursor-pointer"
            >
              <Cloud className="w-3 h-3 text-sky-400" aria-hidden="true" />
              {cloud.linked ? 'Disconnect Cloud' : 'Enable Masked Link'}
            </button>
          </div>

          {/* Collapsible Deep Cost & Compliance Specs */}
          <button
            type="button"
            onClick={() => setShowTechSpecs((v) => !v)}
            className="w-full flex items-center justify-between text-[11px] font-medium text-sky-300 hover:text-sky-200 cursor-pointer"
          >
            <span>Cost Calculator &amp; Technical Details ({disc.residencyTraps.length} guardrails)</span>
            {showTechSpecs ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          </button>

          {showTechSpecs && (
            <div className="space-y-2.5 pt-1">
              <div className="rounded border border-slate-800 bg-[#090d14] p-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span className="text-slate-400">Cloud vs. Private GPU Cost</span>
                  <span className="text-sky-300 font-semibold">{utilPct}% Busy</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={95}
                  step={5}
                  value={utilPct}
                  onChange={(e) => setUtilPct(Number(e.target.value))}
                  aria-label="GPU Utilization Percentage"
                  className="w-full accent-sky-500 cursor-pointer"
                />
                <div className="grid grid-cols-3 gap-1.5 text-[10px] font-mono">
                  <div className="rounded bg-slate-900 px-1.5 py-1">
                    <div className="text-slate-500">Masked Cloud</div>
                    <div className="text-amber-300 font-semibold">${economics.modeACachedPer1MUsd}/1M</div>
                  </div>
                  <div className="rounded bg-slate-900 px-1.5 py-1">
                    <div className="text-slate-500">H100 Private</div>
                    <div className="text-sky-300 font-semibold">${economics.modeBH100Per1MUsd}/1M</div>
                  </div>
                  <div className="rounded bg-slate-900 px-1.5 py-1">
                    <div className="text-slate-500">B200 Private</div>
                    <div className="text-emerald-300 font-semibold">${economics.modeBB200Per1MUsd}/1M</div>
                  </div>
                </div>
                <div className="text-[10px] text-emerald-300 font-semibold">
                  {economics.recommendedMode}
                </div>
              </div>

              <div className="rounded border border-slate-800 bg-[#090d14] p-2.5 space-y-1">
                <div className="text-[10px] font-mono font-semibold text-slate-300 uppercase">
                  Data Residency Guardrails
                </div>
                <ul className="space-y-1 text-[10px] text-slate-400 list-disc pl-4 leading-snug">
                  {disc.residencyTraps.map((trap) => (
                    <li key={trap}>{trap}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded border border-slate-800 bg-[#090d14] px-2.5 py-2 text-[10px] font-mono text-slate-300 leading-snug">
                {disc.peeringEconomics}
              </div>
            </div>
          )}
        </div>
      </aside>
    );
  }

  // Landmark Inspector — Clean Plain-English Buyer Summary First + Expandable Engineering Details
  const lm = SPATIAL_LANDMARKS[entity.landmarkId];
  const plain = BUYER_PLAIN_ENGLISH[lm.id];

  return (
    <aside
      aria-label="Selected 3D Object Inspector"
      data-testid="spatial-object-inspector"
      className="w-[360px] max-w-[92vw] max-h-[calc(100%-130px)] overflow-y-auto rounded-lg border border-slate-700 bg-[#0d1420] text-slate-200 shadow-2xl"
    >
      <div className="px-3.5 py-2.5 border-b border-slate-800 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
            <span className="text-sky-400 uppercase">{lm.zoneLabel}</span>
            <span className={`px-1.5 py-0.5 rounded border ${PROVENANCE_BADGE[lm.provenance]}`}>
              {lm.provenance}
            </span>
          </div>
          <h3 className="text-sm font-semibold text-white leading-snug mt-0.5">
            {plain.headline}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close object inspector"
          className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="p-3.5 space-y-3 text-xs">
        {/* Fast 3-Second Buyer Summary */}
        <div className="space-y-1.5">
          <p className="text-[12px] text-slate-100 leading-relaxed">
            <strong>What it does:</strong> {plain.whatItDoes}
          </p>
          <p className="text-[12px] text-emerald-300/95 leading-relaxed">
            <strong>Why it protects you:</strong> {plain.whyItProtectsYou}
          </p>
        </div>

        {/* Visual Concrete Example for Privacy Masker */}
        {lm.id === 'tokenization-bridge' && (
          <div className="rounded border border-amber-500/35 bg-amber-950/20 p-2.5 space-y-1 font-mono text-[10px]">
            <div className="text-slate-400">
              Your private data: &quot;Jean Tremblay · RAMQ TREJ 8405 1219&quot;
            </div>
            <div className="text-emerald-300 bg-[#090d14] rounded px-2 py-1 border border-slate-800">
              Sent to cloud AI: &quot;[PERSON_1] · [RAMQ_1]&quot;
            </div>
          </div>
        )}

        {/* Primary 1-Click Operator Action */}
        <div className="flex flex-wrap gap-1.5">
          {lm.id === 'key-shred-plinth' && (
            <button
              type="button"
              onClick={() =>
                onDispatch({ type: 'SIMULATE_ATTACK', slotIndex: fabric.selectedSlotIndex })
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold rounded bg-red-700 text-white hover:bg-red-600 cursor-pointer"
            >
              <Flame className="w-3 h-3" aria-hidden="true" />
              Test Emergency Wipe
            </button>
          )}
          {lm.id === 'hardware-key-dock' && (
            <button
              type="button"
              onClick={() =>
                onDispatch({ type: 'SEAL_COLD_KEY', slotIndex: fabric.selectedSlotIndex })
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold rounded bg-emerald-600 text-white hover:bg-emerald-500 cursor-pointer"
            >
              <KeyRound className="w-3 h-3" aria-hidden="true" />
              Approve with Security Key
            </button>
          )}
          {(lm.id === 'write-fence' || lm.id === 'tokenization-bridge') && (
            <button
              type="button"
              onClick={() =>
                onDispatch({
                  type: 'SET_CLOUD_COUPLING',
                  mode: fabric.cloudCoupling === 'separated' ? 'intertwined' : 'separated',
                })
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold rounded bg-sky-600 text-white hover:bg-sky-500 cursor-pointer"
            >
              <ShieldAlert className="w-3 h-3" aria-hidden="true" />
              {fabric.cloudCoupling === 'separated'
                ? 'Enable Masked Cloud Burst'
                : 'Switch to 100% Air-Gap'}
            </button>
          )}
          {lm.id === 'bucket-b-staging' && (
            <button
              type="button"
              onClick={onOpenLocksTab}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold rounded bg-amber-600 text-white hover:bg-amber-500 cursor-pointer"
            >
              <Lock className="w-3 h-3" aria-hidden="true" />
              Inspect Staged Locks
            </button>
          )}
        </div>

        {/* Collapsible Engineering & Compliance Specs */}
        <div className="pt-2 border-t border-slate-800">
          <button
            type="button"
            onClick={() => setShowTechSpecs((v) => !v)}
            className="w-full flex items-center justify-between text-[11px] font-medium text-sky-300 hover:text-sky-200 cursor-pointer"
          >
            <span>Technical &amp; Compliance Specs</span>
            {showTechSpecs ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          </button>

          {showTechSpecs && (
            <div className="mt-2.5 space-y-2.5">
              <div className="rounded border border-slate-800 bg-[#090d14] px-2.5 py-2 space-y-1 font-mono text-[10px]">
                <div className="text-emerald-300 font-semibold">{lm.primaryMetric}</div>
                <div className="text-slate-400">{lm.secondaryMetric}</div>
                <div className="text-sky-300/90 pt-0.5 border-t border-slate-800/80">
                  {lm.residencyDisclosure}
                </div>
              </div>

              {lm.id === 'bucket-b-staging' && (
                <div className="rounded border border-amber-500/35 bg-amber-950/20 p-2 space-y-1 font-mono text-[10px]">
                  <div className="flex items-center justify-between text-amber-300 font-semibold">
                    <span className="inline-flex items-center gap-1">
                      <Activity className="w-3 h-3" aria-hidden="true" />
                      Redis Lock Trace
                    </span>
                    <span>{redisAnalysis.outlierMultiplier}× Outlier</span>
                  </div>
                  {NOV23_REDIS_LOCK_EVENTS.map((ev) => (
                    <div key={ev.id} className="flex items-center justify-between gap-2 text-slate-300">
                      <span className="truncate">{ev.lockKey}</span>
                      <span className="shrink-0 tabular-nums">{ev.latencyMs.toFixed(2)} ms</span>
                    </div>
                  ))}
                </div>
              )}

              {lm.id === 'ca-vault-racks' && (
                <div className="rounded border border-emerald-500/30 bg-emerald-950/20 p-2 space-y-1 text-[10px] font-mono">
                  <div className="text-emerald-300 font-semibold flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                    {ACTIVE_SECURITY_ADVISORIES[0].cveIds.join(' · ')}
                  </div>
                  <div className="text-slate-300 leading-snug">
                    {ACTIVE_SECURITY_ADVISORIES[0].skiesPosture}
                  </div>
                </div>
              )}

              {lm.id === 'private-data-keys' && (
                <div className="rounded border border-slate-800 bg-[#090d14] p-2 space-y-1 text-[10px] font-mono">
                  <div className="text-sky-300 font-semibold">Supported GPU Passthrough Paths</div>
                  {VGPU_PATHS.map((p) => (
                    <div key={p.id} className="flex items-center justify-between gap-2 text-slate-300">
                      <span className="truncate">{p.name}</span>
                      <span className="text-slate-500 shrink-0">{p.vendor}</span>
                    </div>
                  ))}
                </div>
              )}

              <ul className="space-y-1 text-[10px] text-slate-400 list-disc pl-4 leading-snug">
                {lm.technicalDetails.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
