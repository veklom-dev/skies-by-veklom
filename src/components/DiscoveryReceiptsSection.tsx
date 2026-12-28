import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Download,
  FileCode2,
  FileText,
  Flame,
  Link2,
  ShieldAlert,
  ShieldCheck,
  Swords,
  Terminal,
  Wallet,
} from 'lucide-react';
import {
  DISCOVERY_RECEIPTS,
  DiscoveryReceiptRecord,
  VEKLOM_FLIGHT_BRIEFING,
  verifyFlightBriefingInvariants,
  verifyReceiptLineage,
} from '../engine/discoveryReceiptsEngine';
import { ExportPayload, triggerReliableExport } from '../utils/exportFile';
import { ExportPreviewModal } from './ExportPreviewModal';
import { HardwareParadoxLabPanel } from './HardwareParadoxLabPanel';

type ReceiptInnerTab = 'debrief' | 'debate' | 'falsification' | 'trail';

export function DiscoveryReceiptsSection() {
  const [selectedReceiptId, setSelectedReceiptId] =
    useState<DiscoveryReceiptRecord['receiptId']>('RCPT-1190');
  const [innerTab, setInnerTab] = useState<ReceiptInnerTab>('debrief');
  const [tamperedEpoch, setTamperedEpoch] = useState<number | null>(null);
  const [exportPayload, setExportPayload] = useState<ExportPayload | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [loadingAsset, setLoadingAsset] = useState<string | null>(null);

  const lineage = useMemo(
    () => verifyReceiptLineage(DISCOVERY_RECEIPTS, tamperedEpoch),
    [tamperedEpoch]
  );

  const briefingCheck = useMemo(
    () => verifyFlightBriefingInvariants(VEKLOM_FLIGHT_BRIEFING),
    []
  );

  const activeReceipt =
    DISCOVERY_RECEIPTS.find((r) => r.receiptId === selectedReceiptId) ?? DISCOVERY_RECEIPTS[0];
  const activeLinkStatus =
    lineage.links.find((l) => l.receiptId === activeReceipt.receiptId) ?? lineage.links[0];

  const handleFetchAndExport = async (assetUrl: string, filename: string, mimeType: string) => {
    setExportError(null);
    setLoadingAsset(filename);
    try {
      const resp = await fetch(assetUrl);
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status} loading ${filename}`);
      }
      const rawText = await resp.text();
      const payload = triggerReliableExport(filename, rawText, mimeType);
      setExportPayload(payload);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Unable to load original attached artifact.'
      );
    } finally {
      setLoadingAsset(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Latest Discovery Receipt (RCPT-1191): Hardware Acceleration Paradox & Live Disproving Experiment */}
      <HardwareParadoxLabPanel />

      {/* Cryptographic 3-Epoch Discovery Lineage Vault */}
      <section
        aria-label="Poltergeist Discovery Lab Chained Receipts"
        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden"
      >
        {/* Top Lineage Verification Bar */}
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            {lineage.valid ? (
              <ShieldCheck
                className="w-5 h-5 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0"
                aria-hidden="true"
              />
            ) : (
              <ShieldAlert
                className="w-5 h-5 text-red-600 dark:text-red-400 mt-0.5 shrink-0"
                aria-hidden="true"
              />
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Poltergeist Discovery Receipts &amp; Cryptographic Lineage DAG (Epochs 1185–1190)
                </h2>
                <span
                  data-testid="discovery-lineage-verdict"
                  className={`text-[11px] font-mono font-semibold px-2 py-0.5 rounded border ${
                    lineage.valid
                      ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                      : 'border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/60 text-red-800 dark:text-red-300'
                  }`}
                >
                  {lineage.verdictLabel}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 max-w-3xl leading-relaxed">
                Recorded <span className="font-mono text-slate-700 dark:text-slate-300">LIVE_GEMINI_ORCHESTRATION</span>{' '}
                research &amp; falsification transcripts (Nov 23, 2026) verified as a parent-hash DAG across 6 main-lineage epochs
                plus 1 explicitly audited scientific fork (<span className="font-mono">RCPT-1188a → RCPT-1188b</span>).
                Distinguished from independently audited production silicon until hardware testbeds are signed off.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {tamperedEpoch === null ? (
              <button
                type="button"
                onClick={() => setTamperedEpoch(1186)}
                className="px-3.5 py-2 text-xs font-medium rounded-md border border-red-300 dark:border-red-900 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 whitespace-nowrap cursor-pointer"
              >
                Inject Hash Tamper (Epoch 1186)
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setTamperedEpoch(null)}
                className="px-3.5 py-2 text-xs font-medium rounded-md bg-emerald-600 text-white hover:bg-emerald-700 whitespace-nowrap cursor-pointer"
              >
                Restore Verified Chain
              </button>
            )}
          </div>
        </div>

        {/* Fail-Closed Hash Break Banner when Tampered */}
        {!lineage.valid && (
          <div
            role="alert"
            data-testid="lineage-tamper-alert"
            className="px-6 py-3 bg-red-50 dark:bg-red-950/50 border-b border-red-200 dark:border-red-900 text-xs font-mono text-red-800 dark:text-red-200 flex flex-wrap items-center justify-between gap-2"
          >
            <span>
              FAIL-CLOSED AT EPOCH {lineage.brokenAtEpoch}: Expected parent{' '}
              <strong>{lineage.expectedParentHash}</strong>, observed{' '}
              <strong>{lineage.observedParentHash}</strong>.
            </span>
            <span className="text-red-700 dark:text-red-300">Downstream trust halted</span>
          </div>
        )}

        {/* 7-Node Visual DAG Hash Chain Selector */}
        <div className="px-6 py-4 bg-slate-50/70 dark:bg-slate-950/40 border-b border-slate-200 dark:border-slate-800">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {DISCOVERY_RECEIPTS.map((rcpt, idx) => {
              const link = lineage.links[idx];
              const selected = rcpt.receiptId === activeReceipt.receiptId;
              const isFork = rcpt.branchRole === 'CORRECTED_FORK';
              return (
                <button
                  key={rcpt.receiptId}
                  type="button"
                  onClick={() => setSelectedReceiptId(rcpt.receiptId)}
                  aria-pressed={selected}
                  className={`text-left rounded-md border p-3.5 transition-colors cursor-pointer flex flex-col justify-between gap-3 ${
                    link.tampered
                      ? 'border-red-500 bg-red-50/70 dark:bg-red-950/30'
                      : selected
                        ? 'border-sky-600 dark:border-sky-500 bg-white dark:bg-slate-900 ring-1 ring-sky-500/30'
                        : isFork
                          ? 'border-amber-300/70 dark:border-amber-900/70 bg-amber-50/30 dark:bg-amber-950/15 hover:border-amber-400 dark:hover:border-amber-700'
                          : 'border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/60 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <Link2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
                        {rcpt.receiptId}
                      </span>
                      <span
                        className={`text-[10px] font-mono font-semibold whitespace-nowrap ${
                          !link.linkedToParent
                            ? 'text-red-600 dark:text-red-400'
                            : isFork
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {!link.linkedToParent
                          ? 'BROKEN'
                          : isFork
                            ? `FORK → ${rcpt.supersededBy}`
                            : 'LINKED'}
                      </span>
                    </div>

                    <div className="text-xs font-semibold text-slate-900 dark:text-white mt-1.5 leading-snug">
                      {rcpt.shortTitle}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                      {rcpt.domainTag}
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 space-y-1 text-[10px] font-mono tabular-nums text-slate-600 dark:text-slate-400">
                    <div className="flex items-center justify-between gap-2">
                      <span className="whitespace-nowrap shrink-0">
                        Parent{link.parentReceiptId ? ` (${link.parentReceiptId.replace('RCPT-', '')})` : ''}:
                      </span>
                      <span
                        className={
                          link.tampered
                            ? 'text-red-600 dark:text-red-400 font-semibold truncate'
                            : 'text-slate-700 dark:text-slate-300 truncate'
                        }
                      >
                        {link.parentHash}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span>Digest:</span>
                      <span className="text-sky-700 dark:text-sky-300 truncate">
                        {rcpt.canonicalDigest}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span>Peak Tension:</span>
                      <span className="text-amber-700 dark:text-amber-400 font-semibold">
                        {rcpt.tippingExplosion.peakPressureBar} Bar · EP {rcpt.epoch}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Receipt Workspace Header + Sub-Tabs + Export Controls */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Receipt inspection sections"
            className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 rounded-md"
          >
            {(
              [
                { id: 'debrief', label: 'Breakthrough & Debrief', icon: Flame },
                { id: 'debate', label: '3-Round Debate', icon: Swords },
                { id: 'falsification', label: 'Falsification Guards (3)', icon: ShieldCheck },
                { id: 'trail', label: '10-Event Trail', icon: Terminal },
              ] as { id: ReceiptInnerTab; label: string; icon: React.ComponentType<{ className?: string }> }[]
            ).map((tab) => {
              const Icon = tab.icon;
              const active = innerTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setInnerTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={loadingAsset !== null}
              onClick={() =>
                handleFetchAndExport(
                  activeReceipt.markdownAssetUrl,
                  activeReceipt.markdownFilename,
                  'text/markdown;charset=utf-8'
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              {loadingAsset === activeReceipt.markdownFilename
                ? 'Loading…'
                : `Export ${activeReceipt.receiptId} (.md)`}
            </button>

            {activeReceipt.jsonAssetUrl && activeReceipt.jsonFilename && (
              <button
                type="button"
                disabled={loadingAsset !== null}
                onClick={() =>
                  handleFetchAndExport(
                    activeReceipt.jsonAssetUrl!,
                    activeReceipt.jsonFilename!,
                    'application/json;charset=utf-8'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-slate-900 dark:bg-sky-600 text-white hover:bg-slate-800 dark:hover:bg-sky-500 cursor-pointer disabled:opacity-50"
              >
                <FileCode2 className="w-3.5 h-3.5" aria-hidden="true" />
                {loadingAsset === activeReceipt.jsonFilename
                  ? 'Loading…'
                  : `Export ${activeReceipt.receiptId} JSON`}
              </button>
            )}
          </div>
        </div>

        {exportError && (
          <div
            role="alert"
            className="px-6 py-2.5 bg-red-50 dark:bg-red-950/40 border-b border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300"
          >
            Artifact load failed: {exportError}
          </div>
        )}

        {/* Active Receipt Body */}
        <div className="p-6 space-y-5">
          {/* Mission & Digest Strip */}
          <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-slate-500 dark:text-slate-400">
              <span>
                {activeReceipt.receiptId} · EPOCH {activeReceipt.epoch} · {activeReceipt.timestampUtc}
              </span>
              <span
                className={
                  activeLinkStatus.linkedToParent
                    ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                    : 'text-red-600 dark:text-red-400 font-semibold'
                }
              >
                {activeReceipt.verdict} · {activeReceipt.provenance}
              </span>
            </div>
            <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
              <strong className="text-slate-900 dark:text-white">Mission:</strong>{' '}
              {activeReceipt.missionFull}
            </p>
          </div>

          {/* TAB 1: Breakthrough & Strategic Advisor Debrief */}
          {innerTab === 'debrief' && (
            <div className="space-y-5">
              {/* Tipping Explosion Box */}
              <div className="rounded-md border border-amber-300/70 dark:border-amber-800/70 bg-amber-50/50 dark:bg-amber-950/20 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Tipping-Point Explosion ({activeReceipt.tippingExplosion.peakPressureBar} Bar &gt;{' '}
                    {activeReceipt.tippingExplosion.tippingMarkBar} Bar Threshold)
                  </h3>
                  <span className="text-xs font-mono text-amber-800 dark:text-amber-300 tabular-nums">
                    Peak {activeReceipt.tippingExplosion.peakPressureBar} / 100 Bar
                  </span>
                </div>
                <div
                  className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden"
                  aria-hidden="true"
                >
                  <div
                    className="h-full bg-amber-500"
                    style={{ width: `${activeReceipt.tippingExplosion.peakPressureBar}%` }}
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs leading-relaxed">
                  <div>
                    <div className="font-mono uppercase text-[10px] text-slate-500 dark:text-slate-400">
                      Undeniable Agreement
                    </div>
                    <p className="text-slate-800 dark:text-slate-200 mt-1">
                      {activeReceipt.tippingExplosion.undeniableAgreement}
                    </p>
                  </div>
                  <div>
                    <div className="font-mono uppercase text-[10px] text-slate-500 dark:text-slate-400">
                      Breakthrough Spark
                    </div>
                    <p className="text-slate-800 dark:text-slate-200 mt-1">
                      {activeReceipt.tippingExplosion.breakthroughSpark}
                    </p>
                  </div>
                </div>
              </div>

              {/* Plain-English Strategic Debrief + 4-Step Build Plan */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-md border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Strategic Advisor Debrief
                  </h3>
                  <div className="space-y-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    <div>
                      <span className="font-semibold text-slate-900 dark:text-white">Headline: </span>
                      {activeReceipt.advisorDebrief.headlineDiscovery}
                    </div>
                    <div>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        Blind Spot Broken:{' '}
                      </span>
                      {activeReceipt.advisorDebrief.whyNobodyElseDidItYet}
                    </div>
                    <div>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        Plain-English Model:{' '}
                      </span>
                      {activeReceipt.advisorDebrief.howItWorksSimply}
                    </div>
                    <div>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        Commercial / Strategic Path:{' '}
                      </span>
                      {activeReceipt.advisorDebrief.futureValuePath}
                    </div>
                  </div>
                </div>

                <div className="rounded-md border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    4-Step Actionable Build Plan
                  </h3>
                  <ol className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                    {activeReceipt.advisorDebrief.actionableBuildPlan.map((step, i) => (
                      <li key={step} className="flex items-start gap-2.5 leading-relaxed">
                        <span className="font-mono font-bold text-sky-700 dark:text-sky-400 shrink-0">
                          0{i + 1}.
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] font-mono uppercase text-slate-500 dark:text-slate-400 mb-1.5">
                      Follow-On Research Prompts
                    </div>
                    <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
                      {activeReceipt.advisorDebrief.nextQuestions.map((q) => (
                        <li key={q} className="flex items-start gap-1.5">
                          <ArrowRight
                            className="w-3 h-3 mt-0.5 text-slate-400 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{q}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              {/* Telemetry Snapshot Strip */}
              <div>
                <h3 className="text-xs font-mono uppercase text-slate-500 dark:text-slate-400 mb-2">
                  Recorded Telemetry Snapshot
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {activeReceipt.telemetry.map((m) => (
                    <div
                      key={m.label}
                      className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 px-3 py-2.5"
                    >
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">{m.label}</div>
                      <div className="text-xs font-mono font-semibold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                        {m.value}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Escalating 3-Round Debate */}
          {innerTab === 'debate' && (
            <div className="space-y-4">
              {activeReceipt.debateRounds.map((round) => (
                <div
                  key={round.roundNumber}
                  className="rounded-md border border-slate-200 dark:border-slate-800 overflow-hidden"
                >
                  <div className="px-4 py-3 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-mono font-bold text-slate-900 dark:text-white">
                        Round {round.roundNumber}: {round.phaseName}
                      </span>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                        {round.roundSummary}
                      </p>
                    </div>
                    <div className="text-xs font-mono tabular-nums flex items-center gap-3 shrink-0">
                      <span className="text-amber-700 dark:text-amber-400 font-semibold">
                        {round.tensionBar} Bar
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        Residual {round.disagreementResidual}
                      </span>
                      <span
                        className={
                          round.agreedYet
                            ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                            : 'text-slate-600 dark:text-slate-300'
                        }
                      >
                        {round.agreedYet ? 'CONVERGED' : 'ESCALATING'}
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800">
                    {round.turns.map((turn) => (
                      <div key={`${round.roundNumber}-${turn.specialist}`} className="p-4 space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {turn.specialist}
                          </span>
                          <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                            vs {turn.attacksWho}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono text-sky-700 dark:text-sky-400">
                          {turn.roleLabel}
                        </div>
                        <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                          {turn.argument}
                        </p>
                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400 italic">
                          “{turn.oneUpClaim}”
                        </div>
                        <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                          Bound: <span className="text-slate-800 dark:text-slate-200">{turn.physicalBound}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TAB 3: Background Falsification Guards */}
          {innerTab === 'falsification' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {activeReceipt.falsificationGuards.map((g) => (
                <div
                  key={g.testName}
                  className="rounded-md border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[10px] font-mono uppercase text-slate-500 dark:text-slate-400">
                          {g.agentName}
                        </div>
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                          {g.testName}
                        </h3>
                      </div>
                      <span
                        className={`text-[10px] font-mono font-semibold shrink-0 ${
                          g.verdict === 'SURVIVED_WITH_GUARD'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {g.verdict}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-900 dark:text-white">Attack: </span>
                      <span className="text-slate-700 dark:text-slate-300 leading-relaxed">
                        {g.howWeTriedToBreakIt}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-red-700 dark:text-red-400">
                        Breaking Point:{' '}
                      </span>
                      <span className="text-slate-700 dark:text-slate-300 leading-relaxed">
                        {g.breakingPointFound}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                        Guard Added:{' '}
                      </span>
                      <span className="text-slate-700 dark:text-slate-300 leading-relaxed">
                        {g.guardAdded}
                      </span>
                    </div>
                  </div>
                  <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px] font-mono">
                    <span className="text-slate-500 dark:text-slate-400">Measured Bound</span>
                    <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
                      {g.measuredBound}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TAB 4: 10-Event Chronological SHA-256 Trail */}
          {innerTab === 'trail' && (
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-md">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400 font-medium">
                    <th className="py-2.5 px-4">Seq / Offset</th>
                    <th className="py-2.5 px-4">Stage &amp; Actor</th>
                    <th className="py-2.5 px-4">Summary</th>
                    <th className="py-2.5 px-4 text-right">Canonical Hash</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {activeReceipt.auditTrail.map((evt) => (
                    <tr key={evt.seq} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-4 font-mono tabular-nums whitespace-nowrap text-slate-600 dark:text-slate-400">
                        #{evt.seq.toString().padStart(2, '0')} · +{evt.elapsedMs} ms
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <div className="font-mono font-semibold text-slate-900 dark:text-white">
                          {evt.stage}
                        </div>
                        <div className="text-slate-500 dark:text-slate-400">
                          {evt.actor} ({evt.tensionBar} Bar)
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300 max-w-md">
                        <div className="font-medium text-slate-900 dark:text-white">{evt.summary}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {evt.detail}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-sky-700 dark:text-sky-300 whitespace-nowrap">
                        {evt.canonicalHash}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Veklom Flight Briefing (RFC 8785 · Base Mainnet Snapshot) */}
      <section
        aria-label="Veklom Flight Briefing RFC 8785 Snapshot"
        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-6 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <Wallet
              className="w-5 h-5 text-sky-600 dark:text-sky-400 mt-0.5 shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Veklom Flight Briefing · {VEKLOM_FLIGHT_BRIEFING.ensDomain}
                </h2>
                <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                  IMPORTED SNAPSHOT
                </span>
                <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300">
                  {VEKLOM_FLIGHT_BRIEFING.verificationVerdict}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                {VEKLOM_FLIGHT_BRIEFING.standard} · {VEKLOM_FLIGHT_BRIEFING.legalRule} ·{' '}
                <span className="font-mono">{VEKLOM_FLIGHT_BRIEFING.timestampUtc}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={loadingAsset !== null}
            onClick={() =>
              handleFetchAndExport(
                VEKLOM_FLIGHT_BRIEFING.assetUrl,
                VEKLOM_FLIGHT_BRIEFING.filename,
                'application/json;charset=utf-8'
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer shrink-0 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            {loadingAsset === VEKLOM_FLIGHT_BRIEFING.filename
              ? 'Loading…'
              : 'View / Export Raw Briefing JSON'}
          </button>
        </div>

        {/* Treasury Telemetry Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3.5">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Capital Protected</div>
            <div className="text-lg font-mono font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
              ${VEKLOM_FLIGHT_BRIEFING.capitalProtectedUsdc.toLocaleString('en-US')}
            </div>
            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
              USDC · {VEKLOM_FLIGHT_BRIEFING.network} (Chain {VEKLOM_FLIGHT_BRIEFING.chainId})
            </div>
          </div>

          <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3.5">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Daily Spend Cap</div>
            <div className="text-lg font-mono font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
              ${VEKLOM_FLIGHT_BRIEFING.spent24hUsdc.toFixed(2)} / ${VEKLOM_FLIGHT_BRIEFING.dailySpendCapUsdc}
            </div>
            <div className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 mt-0.5 tabular-nums">
              ${VEKLOM_FLIGHT_BRIEFING.remainingHeadroomUsdc.toFixed(2)} headroom ({briefingCheck.utilizationPct}% used)
            </div>
          </div>

          <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3.5">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Exploits Reverted</div>
            <div className="text-lg font-mono font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
              {VEKLOM_FLIGHT_BRIEFING.revertedExploitsCount}
            </div>
            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
              SafeSentinel policy gate
            </div>
          </div>

          <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3.5">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Net Treasury Loss</div>
            <div className="text-lg font-mono font-bold text-emerald-700 dark:text-emerald-400 mt-0.5 tabular-nums">
              ${VEKLOM_FLIGHT_BRIEFING.netTreasuryLossUsdc} (ΔC = {VEKLOM_FLIGHT_BRIEFING.deltaC})
            </div>
            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
              Invariants {briefingCheck.valid ? 'BALANCED' : 'CHECK FAILED'}
            </div>
          </div>
        </div>

        {/* Cryptographic Digests & Honest Provenance Disclosure */}
        <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-2 text-[11px] font-mono">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1.5 text-slate-600 dark:text-slate-400">
            <div className="truncate">
              Safe Vault:{' '}
              <span className="text-slate-900 dark:text-slate-200">{VEKLOM_FLIGHT_BRIEFING.safeVault}</span>
            </div>
            <div className="truncate">
              RFC 8785 Digest:{' '}
              <span className="text-sky-700 dark:text-sky-300">
                {VEKLOM_FLIGHT_BRIEFING.rfc8785DigestSha256}
              </span>
            </div>
            <div className="truncate">
              Merkle Root:{' '}
              <span className="text-slate-900 dark:text-slate-200">
                {VEKLOM_FLIGHT_BRIEFING.merkleRootSha256}
              </span>
            </div>
            <div className="truncate">
              Ed25519 Signature:{' '}
              <span className="text-slate-900 dark:text-slate-200">
                {VEKLOM_FLIGHT_BRIEFING.ed25519Signature}
              </span>
            </div>
          </div>
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 font-sans text-xs text-slate-500 dark:text-slate-400">
            {VEKLOM_FLIGHT_BRIEFING.provenanceDisclosure}
          </div>
        </div>
      </section>

      {exportPayload && (
        <ExportPreviewModal payload={exportPayload} onClose={() => setExportPayload(null)} />
      )}
    </div>
  );
}
