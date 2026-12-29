import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertOctagon,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileCode2,
  Headphones,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Server,
  ShieldAlert,
  ShieldCheck,
  Square,
  Target,
  Volume2,
} from 'lucide-react';
import {
  ASSERTION_GENERATOR_SCRIPT,
  AssertionFaultMode,
  AUDIO_BRIEFING_CHAPTERS,
  buildMasterPlaybookMarkdown,
  CONSTRUCTION_MINDSET_QUOTE,
  evaluateEvidenceBundle,
  FOUR_STEP_MASTER_PLAYBOOK,
  NINE_DUE_DILIGENCE_ASSERTIONS,
  OUTREACH_TARGETS,
  SOURCE_REVISION,
} from '../engine/evidenceOutreachEngine';
import { copyTextReliably, ExportPayload, triggerReliableExport } from '../utils/exportFile';
import { VeklomActivityCue } from './VeklomActivityCue';
import { ExportPreviewModal } from './ExportPreviewModal';
import { EnterpriseDealRoomSection } from './EnterpriseDealRoomSection';
import { SovereignCutoverAndVerifierSection } from './SovereignCutoverAndVerifierSection';
import { SovereignExecutionPlaybookSection } from './SovereignExecutionPlaybookSection';

interface LiveAssertionEntry {
  assertion_id: string;
  execution_layer?: string;
  status: 'PASS' | 'FAIL_CLOSED' | 'NOT_RUN_KERNEL_PENDING';
  provenanceLabel:
    | 'Live Measured on This Host'
    | 'Static Historical Record'
    | 'NOT_RUN'
    | 'ROOT_REQUIRED_UNPRIVILEGED_WSL2';
  historicalArtifactStatus: string;
  liveProbeStatus: string;
  environmentFingerprint: string;
  measuredAtIso: string | null;
  expected_summary?: string;
  observed_summary?: string;
  residualLimitations?: string;
}

interface LiveEvidenceAssertionsResponse {
  ok?: boolean;
  checkedAtIso?: string;
  hostProbe?: {
    platform?: string;
    wsl2KvmAvailable?: boolean;
    firecrackerVersion?: string | null;
    guestRootfsStaged?: boolean;
    physicalFido2Present?: boolean;
    alsaSoundcardPresent?: boolean;
    wsl2?: {
      available?: boolean;
      kernelRelease?: string | null;
      passwordlessSudoAvailable?: boolean;
      guestRootfsNote?: string;
      fido2Detail?: string;
      alsaDetail?: string;
    };
    nativeCore?: {
      binaryPresent?: boolean;
      executableOk?: boolean;
      keyShred?: {
        residualNonZeroBytes?: number | null;
        shred1KbUs?: number | null;
      } | null;
      rooflineBench16?: {
        vectorizedGbPerSec?: number | null;
      } | null;
    };
  };
  assertions?: LiveAssertionEntry[];
  summaryCounts?: {
    total?: number;
    liveMeasuredOnHost?: number;
    staticHistoricalRecord?: number;
    rootRequiredUnprivilegedWsl2?: number;
    notRun?: number;
  };
}

export function EvidenceAndOutreachView({
  initialSection = 'evidence',
}: {
  initialSection?: 'evidence' | 'deal-room' | 'playbook';
} = {}) {
  const [viewSection, setViewSection] = useState<'evidence' | 'deal-room' | 'playbook'>(initialSection);
  useEffect(() => {
    setViewSection(initialSection);
  }, [initialSection]);
  const [faults, setFaults] = useState<Record<string, AssertionFaultMode>>({});
  const [selectedAssertionId, setSelectedAssertionId] = useState<string>('SEC-SANDBOX.5');
  const [inspectorTab, setInspectorTab] = useState<'record' | 'script'>('record');
  const [tierFilter, setTierFilter] = useState<'all' | 'tier1' | 'tier2'>('all');
  const [activeChapterId, setActiveChapterId] = useState<string>(AUDIO_BRIEFING_CHAPTERS[0].id);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [speechRate, setSpeechRate] = useState<number>(1.05);
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [exportModalPayload, setExportModalPayload] = useState<ExportPayload | null>(null);
  const [liveEvidence, setLiveEvidence] = useState<LiveEvidenceAssertionsResponse | null>(null);
  const [liveLoading, setLiveLoading] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);

  const fetchLiveAssertions = useCallback(async () => {
    setLiveLoading(true);
    setLiveError(null);
    try {
      const res = await fetch('/v1/evidence/live-assertions', {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = (await res.json()) as LiveEvidenceAssertionsResponse;
      setLiveEvidence(json);
    } catch (err) {
      setLiveError(
        err instanceof Error ? err.message : 'Unable to reach /v1/evidence/live-assertions.'
      );
    } finally {
      setLiveLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchLiveAssertions();
  }, [fetchLiveAssertions]);

  const bundle = useMemo(() => evaluateEvidenceBundle(faults), [faults]);

  const selectedRecord = useMemo(
    () =>
      bundle.records.find((r) => r.assertion_id === selectedAssertionId) ?? bundle.records[0],
    [bundle.records, selectedAssertionId]
  );

  const activeChapter = useMemo(
    () =>
      AUDIO_BRIEFING_CHAPTERS.find((c) => c.id === activeChapterId) ??
      AUDIO_BRIEFING_CHAPTERS[0],
    [activeChapterId]
  );

  const filteredTargets = useMemo(() => {
    if (tierFilter === 'tier1') {
      return OUTREACH_TARGETS.filter((t) => t.tier.startsWith('Tier 1'));
    }
    if (tierFilter === 'tier2') {
      return OUTREACH_TARGETS.filter((t) => t.tier.startsWith('Tier 2'));
    }
    return OUTREACH_TARGETS;
  }, [tierFilter]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleCopy = async (key: string, text: string) => {
    await copyTextReliably(text);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1600);
  };

  const handleDownloadJson = () => {
    const payload = triggerReliableExport(
      'assertion_records_16pt.json',
      JSON.stringify(bundle.records, null, 2),
      'application/json;charset=utf-8'
    );
    setExportModalPayload(payload);
  };

  const handleDownloadMasterPlaybook = () => {
    const payload = triggerReliableExport(
      'SKIES-Reproducible-Evidence-And-Playbook.md',
      buildMasterPlaybookMarkdown(bundle),
      'text/markdown;charset=utf-8'
    );
    setExportModalPayload(payload);
  };

  const stopAudio = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setIsPaused(false);
  };

  const speakText = (text: string, chapterIdForHighlight?: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setSpeechNotice(
        'Browser Speech Synthesis is unavailable in this environment — full transcript is shown below.'
      );
      return;
    }
    setSpeechNotice(null);
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = speechRate;
    utterance.onstart = () => {
      setIsSpeaking(true);
      setIsPaused(false);
      if (chapterIdForHighlight) {
        setActiveChapterId(chapterIdForHighlight);
      }
    };
    utterance.onend = () => {
      setIsSpeaking(false);
      setIsPaused(false);
    };
    utterance.onerror = () => {
      setIsSpeaking(false);
      setIsPaused(false);
    };
    window.speechSynthesis.speak(utterance);
  };

  const handlePlayPauseChapter = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setSpeechNotice(
        'Browser Speech Synthesis is unavailable in this environment — full transcript is shown below.'
      );
      return;
    }
    if (isSpeaking && !isPaused) {
      window.speechSynthesis.pause();
      setIsPaused(true);
      return;
    }
    if (isSpeaking && isPaused) {
      window.speechSynthesis.resume();
      setIsPaused(false);
      return;
    }
    speakText(activeChapter.spokenScript, activeChapter.id);
  };

  const handlePlayFullBriefing = () => {
    const fullScript = AUDIO_BRIEFING_CHAPTERS.map((c) => c.spokenScript).join(' ');
    speakText(fullScript);
  };

  const setAssertionFault = (id: string, mode: AssertionFaultMode) => {
    setSelectedAssertionId(id);
    setFaults((prev) => {
      if (mode === 'clean') {
        const next = { ...prev };
        delete next[id];
        return next;
      }
      return { ...prev, [id]: mode };
    });
  };

  const isClean = bundle.status === 'LOCAL_VERIFIER_PASSED';

  return (
    <div className="space-y-6">
      {/* Workspace Mode Switcher: 9-Assertion Evidence vs. Enterprise Deal Room */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg px-4 py-3"
        role="tablist"
        aria-label="Proof and Enterprise Deal Room Views"
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            role="tab"
            aria-selected={viewSection === 'evidence'}
            onClick={() => setViewSection('evidence')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
              viewSection === 'evidence'
                ? 'border-slate-900 bg-slate-900 text-white dark:border-sky-600 dark:bg-sky-600'
                : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            9-Assertion Evidence &amp; Partner Tracks
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewSection === 'deal-room'}
            onClick={() => setViewSection('deal-room')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
              viewSection === 'deal-room'
                ? 'border-slate-900 bg-slate-900 text-white dark:border-sky-600 dark:bg-sky-600'
                : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Enterprise Deal Room · Ownership, Limits, Legal &amp; Flywheel
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewSection === 'playbook'}
            onClick={() => setViewSection('playbook')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
              viewSection === 'playbook'
                ? 'border-slate-900 bg-slate-900 text-white dark:border-sky-600 dark:bg-sky-600'
                : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Sovereign Execution Playbook &amp; Physics Appendix
          </button>
        </div>
        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
          Zero Mocks · Live Express Rate Limits · Counsel-Draft Due Diligence
        </span>
      </div>

      {viewSection === 'deal-room' ? (
        <EnterpriseDealRoomSection />
      ) : viewSection === 'playbook' ? (
        <SovereignExecutionPlaybookSection onExportPayload={setExportModalPayload} />
      ) : (
        <>
      {/* Top Executive Evidence Banner */}
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="text-xs font-mono text-sky-700 dark:text-sky-400 font-semibold">
              SKIES · NINE ASSERTIONS (16 FIELDS EACH) · FAIL-CLOSED EVIDENCE WORKSPACE
            </div>
            <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white mt-1">
              Reproducible Security Evidence Workspace &amp; Partner Execution Plan
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
              Inspect exact test commands, structured expected vs. observed outcomes (e.g., <code className="font-mono text-sky-700 dark:text-sky-400">errno: EROFS</code>), negative tamper drills, and explicit residual limitations. Audio overview and partner tracks below are supporting commercial context—not technical evidence.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadJson}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileCode2 className="w-3.5 h-3.5" aria-hidden="true" />
              Export 16-Field JSON
            </button>
            <button
              type="button"
              onClick={handleDownloadMasterPlaybook}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export Playbook (.md)
            </button>
          </div>
        </div>

        {/* Honest 4-Column Status Strip */}
        <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-mono tabular-nums">
          <div>
            <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
              Local Verifier Gate ({bundle.runId})
            </div>
            <div
              className={`text-sm font-bold mt-0.5 ${
                isClean
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              {isClean ? 'LOCAL VERIFIER PASSED · EXIT 0' : 'FAIL CLOSED · EXIT 1'}
            </div>
          </div>
          <div>
            <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
              Nine Assertions (16 Fields Each)
            </div>
            <div className="text-sm font-bold text-slate-950 dark:text-white mt-0.5">
              {bundle.passedCount}/{bundle.totalCount} · Canonicalization Separate
            </div>
          </div>
          <div>
            <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
              Potential Partners &amp; Prospects
            </div>
            <div className="text-sm font-bold text-sky-700 dark:text-sky-400 mt-0.5">
              3 Clouds · 5 Cyber/Edge
            </div>
          </div>
          <div>
            <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
              Commercial Hypothesis
            </div>
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5">
              Customer-Controlled Multi-Cloud
            </div>
          </div>
        </div>

        {/* 5-Level Verification Scope Separation Strip */}
        <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Verification Scope Separation (Local Harness vs. Independent Audit)
            </span>
            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
              rev {SOURCE_REVISION.git_commit_sha.slice(0, 10)} · dirty={String(SOURCE_REVISION.working_tree_dirty)} · {SOURCE_REVISION.release_tag}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            {bundle.verificationScopes.map((scope) => (
              <div
                key={scope.id}
                className={`rounded-md border px-3 py-2 text-[11px] ${
                  scope.status === 'passed'
                    ? 'border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/50 dark:bg-emerald-950/25'
                    : scope.status === 'failed'
                      ? 'border-red-300 dark:border-red-900 bg-red-50/60 dark:bg-red-950/35'
                      : 'border-amber-200 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20'
                }`}
              >
                <div className="flex items-start justify-between gap-1.5 font-mono font-semibold leading-tight">
                  <span className="text-slate-900 dark:text-slate-100">{scope.label}</span>
                  {scope.status === 'passed' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                  ) : scope.status === 'failed' ? (
                    <AlertOctagon className="w-3.5 h-3.5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
                  ) : (
                    <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
                  )}
                </div>
                <p className="text-[10px] text-slate-600 dark:text-slate-400 mt-1 leading-snug">
                  {scope.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Live Host & WSL2 Evidence Probe (/v1/evidence/live-assertions) */}
      <section
        aria-label="Live Host and WSL2 Assertion Status"
        data-testid="live-host-evidence-section"
        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-6 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Server className="w-4 h-4 text-emerald-500" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Live Host &amp; WSL2 Verification Status
              </h3>
              <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-mono font-semibold text-emerald-700 dark:text-emerald-300">
                Live Measured on This Host
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Separates live Windows/WSL2 measurements from archived Linux historical records and checks missing physical hardware honestly.
            </p>
          </div>
          <button
            type="button"
            disabled={liveLoading}
            onClick={() => {
              void fetchLiveAssertions();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {liveLoading ? (
              <VeklomActivityCue kind="discovery" condition="active" size={14} showCaption={false} />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            Probe Host Live
          </button>
        </div>

        {liveError && (
          <div className="rounded-md border border-amber-300 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/35 px-3 py-2 text-xs font-mono text-amber-800 dark:text-amber-300">
            Live probe unavailable ({liveError}). Showing local static reference harness below.
          </div>
        )}

        {liveEvidence?.hostProbe && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs font-mono">
            <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3">
              <div className="text-[10px] text-slate-500">WSL2 /dev/kvm</div>
              <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                {liveEvidence.hostProbe.wsl2KvmAvailable ? 'AVAILABLE (R/W)' : 'ABSENT'}
              </div>
            </div>
            <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3">
              <div className="text-[10px] text-slate-500">Firecracker</div>
              <div className="font-semibold text-slate-900 dark:text-white mt-0.5 truncate">
                {liveEvidence.hostProbe.firecrackerVersion ?? 'Not found'}
              </div>
            </div>
            <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3">
              <div className="text-[10px] text-slate-500">Guest Kernel/RootFS</div>
              <div className="font-semibold text-amber-600 dark:text-amber-400 mt-0.5">
                {liveEvidence.hostProbe.guestRootfsStaged ? 'STAGED' : 'NOT STAGED (Honest)'}
              </div>
            </div>
            <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3">
              <div className="text-[10px] text-slate-500">Native C11 Core</div>
              <div className="font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">
                {liveEvidence.hostProbe.nativeCore?.executableOk
                  ? liveEvidence.hostProbe.nativeCore.rooflineBench16?.vectorizedGbPerSec
                    ? `${liveEvidence.hostProbe.nativeCore.rooflineBench16.vectorizedGbPerSec} GB/s`
                    : 'ONLINE'
                  : 'ABSENT'}
              </div>
            </div>
          </div>
        )}

        {liveEvidence?.summaryCounts && (
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
            <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 text-emerald-700 dark:text-emerald-300">
              Live Measured on This Host: {liveEvidence.summaryCounts.liveMeasuredOnHost ?? 0}
            </span>
            <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 text-amber-700 dark:text-amber-300">
              Static Historical Record: {liveEvidence.summaryCounts.staticHistoricalRecord ?? 0}
            </span>
            <span className="rounded-full border border-orange-500/40 bg-orange-500/10 px-2.5 py-0.5 text-orange-700 dark:text-orange-300">
              ROOT_REQUIRED_UNPRIVILEGED_WSL2: {liveEvidence.summaryCounts.rootRequiredUnprivilegedWsl2 ?? 0}
            </span>
            <span className="rounded-full border border-slate-500/40 bg-slate-500/10 px-2.5 py-0.5 text-slate-600 dark:text-slate-300">
              NOT_RUN: {liveEvidence.summaryCounts.notRun ?? 0}
            </span>
          </div>
        )}

        {liveEvidence?.assertions && liveEvidence.assertions.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {liveEvidence.assertions.map((item, idx) => {
              const id = item.assertion_id || `assertion-${idx}`;
              const provLabel = item.provenanceLabel;
              const badgeClass =
                provLabel === 'Live Measured on This Host'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : provLabel === 'ROOT_REQUIRED_UNPRIVILEGED_WSL2'
                    ? 'border-orange-500/40 bg-orange-500/10 text-orange-700 dark:text-orange-300'
                    : provLabel === 'NOT_RUN'
                      ? 'border-slate-500/40 bg-slate-500/10 text-slate-600 dark:text-slate-300'
                      : 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300';
              return (
                <div
                  key={id}
                  className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-slate-900 dark:text-white">{id}</span>
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-mono ${badgeClass}`}>
                      {provLabel}
                    </span>
                  </div>
                  <div className="font-mono text-[11px] text-sky-700 dark:text-sky-400">
                    {item.historicalArtifactStatus || item.status}
                  </div>
                  {item.liveProbeStatus && (
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                      {item.liveProbeStatus}
                    </p>
                  )}
                  <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
                    env={item.environmentFingerprint}
                    {item.measuredAtIso ? ` · ${item.measuredAtIso}` : ''}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Live On-Disk Fail-Closed Black-Box Verifier, Canadian PG17/OIDC Cutover & Bilingual MCP PII Proxy */}
      <SovereignCutoverAndVerifierSection />

      {/* 9-Assertion 16-Field Fail-Closed Evidence Harness (Primary Technical Evidence First) */}
      <section
        aria-label="Nine-Assertion Fail-Closed Evidence Harness"
        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {isClean ? (
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              ) : (
                <AlertOctagon className="w-4 h-4 text-red-600 dark:text-red-400" aria-hidden="true" />
              )}
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Automated Fail-Closed Evidence Harness (9 Assertions · 16 Fields Each)
              </h3>
              <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-mono font-semibold text-amber-700 dark:text-amber-300">
                Static Historical Record + Simulated Fault Drill
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Run <code className="font-mono text-sky-700 dark:text-sky-400">node tools/verify-evidence-bundle.mjs</code>. The fault buttons below are a simulated client drill demonstrating fail-closed behavior.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAssertionFault('SEC-SANDBOX.5', 'missing')}
              className="px-3 py-1.5 text-xs font-medium rounded-md border border-red-300 dark:border-red-900 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer whitespace-nowrap"
            >
              Simulate Missing EROFS Fault
            </button>
            <button
              type="button"
              onClick={() => setAssertionFault('SEC-PCAP.1', 'tampered')}
              className="px-3 py-1.5 text-xs font-medium rounded-md border border-amber-300 dark:border-amber-900 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer whitespace-nowrap"
            >
              Simulate PCAP Hash Tamper
            </button>
            <button
              type="button"
              onClick={() => setFaults({})}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-emerald-600 text-white hover:bg-emerald-500 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Restore Drill &amp; Verify All 9 (Exit 0)
            </button>
          </div>
        </div>

        {!isClean && (
          <div
            role="alert"
            className="px-6 py-3 bg-red-50 dark:bg-red-950/50 border-b border-red-200 dark:border-red-900 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-red-800 dark:text-red-200"
          >
            <span className="flex items-center gap-2 font-semibold">
              <ShieldAlert className="w-4 h-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
              FAIL CLOSED (EXIT 1): Local verifier aborted because {bundle.failedAssertionIds.join(', ')} failed artifact hash or outcome verification.
            </span>
            <span>failure_mode: &quot;fail_closed&quot;</span>
          </div>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-12 divide-y xl:divide-y-0 xl:divide-x divide-slate-200 dark:divide-slate-800">
          {/* 9-Assertion Matrix */}
          <div className="xl:col-span-7 overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pl-4 pr-2">Assertion</th>
                  <th className="py-2.5 px-2">Measured Scope &amp; Expected → Observed</th>
                  <th className="py-2.5 px-2">Local Gate</th>
                  <th className="py-2.5 pl-2 pr-4 text-right">Negative Test</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {NINE_DUE_DILIGENCE_ASSERTIONS.map((spec) => {
                  const rec = bundle.records.find((r) => r.assertion_id === spec.id)!;
                  const faultMode = faults[spec.id] ?? 'clean';
                  const selected = selectedAssertionId === spec.id;
                  const expTag = rec.expected_result.errno ?? rec.expected_result.outcome;
                  const obsTag = rec.observed_result.errno ?? rec.observed_result.outcome;
                  return (
                    <tr
                      key={spec.id}
                      onClick={() => setSelectedAssertionId(spec.id)}
                      className={`cursor-pointer transition-colors ${
                        selected
                          ? 'bg-sky-50/70 dark:bg-sky-950/30'
                          : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/35'
                      }`}
                    >
                      <td className="py-2.5 pl-4 pr-2 align-top">
                        <div className="font-mono font-semibold text-slate-950 dark:text-white whitespace-nowrap">
                          {spec.id}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight mt-0.5">
                          {spec.proofCategory}
                        </div>
                      </td>
                      <td className="py-2.5 px-2 align-top max-w-[300px]">
                        <div className="text-slate-700 dark:text-slate-300 leading-snug">
                          {spec.auditorProofSummary}
                        </div>
                        <div className="text-[11px] font-mono mt-1 break-all">
                          <span className="text-sky-700 dark:text-sky-400">{spec.exactTestCommand}</span>
                          <span className="text-slate-400"> · exp=</span>
                          <span className="text-slate-900 dark:text-slate-200">{expTag}</span>
                          <span className="text-slate-400"> · obs=</span>
                          <span
                            className={
                              rec.verification_checks.test_passed
                                ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                                : 'text-red-600 dark:text-red-400 font-semibold'
                            }
                          >
                            {obsTag}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 align-top whitespace-nowrap font-mono">
                        {rec.verification_checks.test_passed ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            PASS
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400 font-semibold">
                            <AlertOctagon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            FAIL
                          </span>
                        )}
                      </td>
                      <td
                        className="py-2.5 pl-2 pr-4 align-top text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {faultMode === 'clean' ? (
                          <button
                            type="button"
                            onClick={() => setAssertionFault(spec.id, 'tampered')}
                            className="px-2 py-1 text-[11px] font-mono rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-700 dark:hover:text-red-300 cursor-pointer"
                          >
                            Break
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setAssertionFault(spec.id, 'clean')}
                            className="px-2 py-1 text-[11px] font-mono rounded border border-emerald-500/60 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 cursor-pointer"
                          >
                            Restore
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* 16-Field JSON & Generator Script Inspector */}
          <div className="xl:col-span-5 p-4 flex flex-col gap-3 bg-slate-50/40 dark:bg-slate-950/50">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1" role="tablist" aria-label="Evidence Payload Inspector">
                <button
                  type="button"
                  role="tab"
                  aria-selected={inspectorTab === 'record'}
                  onClick={() => setInspectorTab('record')}
                  className={`px-2.5 py-1 text-[11px] font-mono rounded border cursor-pointer ${
                    inspectorTab === 'record'
                      ? 'border-sky-600 bg-sky-600 text-white'
                      : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  16-Field Record ({selectedRecord.assertion_id})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={inspectorTab === 'script'}
                  onClick={() => setInspectorTab('script')}
                  className={`px-2.5 py-1 text-[11px] font-mono rounded border cursor-pointer ${
                    inspectorTab === 'script'
                      ? 'border-sky-600 bg-sky-600 text-white'
                      : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Generator (.mjs)
                </button>
              </div>
              <button
                type="button"
                onClick={() =>
                  handleCopy(
                    inspectorTab,
                    inspectorTab === 'record'
                      ? JSON.stringify(selectedRecord, null, 2)
                      : ASSERTION_GENERATOR_SCRIPT
                  )
                }
                className="inline-flex items-center gap-1 text-xs text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white cursor-pointer"
              >
                {copiedKey === inspectorTab ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    Copy
                  </>
                )}
              </button>
            </div>

            <div className="border border-slate-200 dark:border-slate-800 rounded-md overflow-hidden bg-slate-950 flex-1 flex flex-col">
              <div className="px-3.5 py-2 border-b border-slate-800 flex items-center justify-between text-[11px] font-mono text-slate-400">
                <span className="truncate">
                  {inspectorTab === 'record'
                    ? `evidence/assertion_records_16pt.json · ${selectedRecord.assertion_id}`
                    : 'tools/generate_assertion_records.mjs'}
                </span>
                <span
                  className={`shrink-0 ml-2 ${
                    selectedRecord.verification_checks.test_passed
                      ? 'text-emerald-400'
                      : 'text-red-400'
                  }`}
                >
                  {inspectorTab === 'record'
                    ? selectedRecord.verification_checks.verification_status
                    : 'Node.js ESM'}
                </span>
              </div>
              <pre className="p-3.5 text-[11px] font-mono leading-relaxed text-sky-200 whitespace-pre-wrap break-all max-h-[680px] overflow-y-auto flex-1">
                {inspectorTab === 'record'
                  ? JSON.stringify(selectedRecord, null, 2)
                  : ASSERTION_GENERATOR_SCRIPT}
              </pre>
            </div>
          </div>
        </div>
      </section>

      {/* Supporting Strategy Briefing Player */}
      <section
        aria-label="Strategy Audio Briefing Player"
        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Headphones className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Supporting Strategy Overview (Commercial Context — Not Technical Evidence)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Built-in local speech briefing (0 external API spend) with chapter scrubbing and readable transcript.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePlayPauseChapter}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors cursor-pointer whitespace-nowrap"
            >
              {isSpeaking && !isPaused ? (
                <>
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  Pause Briefing
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  {isPaused ? 'Resume Chapter' : `Listen Ch. ${activeChapter.chapterNumber}`}
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handlePlayFullBriefing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
              Play Full 4-Ch Briefing
            </button>
            {isSpeaking && (
              <button
                type="button"
                onClick={stopAudio}
                aria-label="Stop audio playback"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-red-300 dark:border-red-900 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
              >
                <Square className="w-3 h-3" aria-hidden="true" />
                Stop
              </button>
            )}
            <select
              aria-label="Audio playback speed"
              value={speechRate}
              onChange={(e) => setSpeechRate(Number(e.target.value))}
              className="px-2.5 py-1.5 text-xs font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <option value={0.9}>0.90x</option>
              <option value={1.05}>1.05x</option>
              <option value={1.25}>1.25x</option>
              <option value={1.5}>1.50x</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
          <div
            className="lg:col-span-5 divide-y divide-slate-200 dark:divide-slate-800"
            role="tablist"
            aria-label="Audio Briefing Chapters"
          >
            {AUDIO_BRIEFING_CHAPTERS.map((ch) => {
              const selected = ch.id === activeChapter.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => {
                    stopAudio();
                    setActiveChapterId(ch.id);
                  }}
                  className={`w-full text-left px-5 py-3.5 transition-colors cursor-pointer ${
                    selected
                      ? 'bg-sky-50/80 dark:bg-sky-950/35 border-l-2 border-l-sky-600 dark:border-l-sky-400'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="text-sky-700 dark:text-sky-400 font-semibold">
                      CHAPTER 0{ch.chapterNumber}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">{ch.durationLabel}</span>
                  </div>
                  <div className="text-xs font-semibold text-slate-950 dark:text-white mt-0.5">
                    {ch.title}
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                    {ch.summary}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-7 p-5 flex flex-col justify-between gap-4 bg-slate-50/40 dark:bg-slate-950/40">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono font-semibold text-sky-700 dark:text-sky-400">
                  TRANSCRIPT · CHAPTER 0{activeChapter.chapterNumber} ({activeChapter.durationLabel})
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(activeChapter.id, activeChapter.spokenScript)}
                  className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  {copiedKey === activeChapter.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      Copy Script
                    </>
                  )}
                </button>
              </div>
              <h4 className="text-sm font-semibold text-slate-950 dark:text-white">
                {activeChapter.title}
              </h4>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {activeChapter.spokenScript}
              </p>
              {speechNotice && (
                <div className="text-[11px] font-mono text-amber-700 dark:text-amber-400">
                  {speechNotice}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-slate-800 dark:text-slate-200">
                Positioning: “Where the cloud meets its private side.”
              </span>
              <span className="font-mono text-emerald-700 dark:text-emerald-400">
                Customer-controlled boundary
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Potential Partners & Strategic Prospects Matrix */}
      <section
        aria-label="Potential Partners and Strategic Prospects Matrix"
        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Potential Partners &amp; Strategic Prospects
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Supporting outreach matrix separating Technical Integration Partners, Design Partner tracks, and longer-term Strategic Prospects.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter Partner Tiers">
            {(
              [
                { id: 'all', label: 'All Tracks (8)' },
                { id: 'tier1', label: 'Clouds (3)' },
                { id: 'tier2', label: 'Cyber & Edge (5)' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={tierFilter === f.id}
                onClick={() => setTierFilter(f.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                  tierFilter === f.id
                    ? 'border-slate-900 bg-slate-900 text-white dark:border-sky-600 dark:bg-sky-600'
                    : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredTargets.map((target) => (
            <div
              key={target.id}
              className="border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 rounded-md p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-mono text-sky-700 dark:text-sky-400 font-semibold">
                      {target.tier} · {target.track}
                    </div>
                    <div className="text-sm font-bold text-slate-950 dark:text-white mt-0.5 flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                      {target.organization}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(target.id, target.tailoredPitch)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                  >
                    {copiedKey === target.id ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-500" aria-hidden="true" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" aria-hidden="true" />
                        Copy Note
                      </>
                    )}
                  </button>
                </div>

                <div className="text-[11px] text-slate-600 dark:text-slate-400">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    Relevant Leadership:
                  </span>{' '}
                  {target.executiveTitles.join(' · ')}
                </div>

                <div className="text-[11px] text-amber-800 dark:text-amber-300/90 leading-relaxed">
                  <span className="font-semibold">Context:</span> {target.strategicCompOrContext}
                </div>
              </div>

              <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
                “{target.tailoredPitch}”
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4-Step Execution Playbook */}
      <section
        aria-label="Four-Step Execution Playbook"
        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              4-Step Verification &amp; Pilot Execution Plan
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Sequenced from honest local evidence and hardware-key testing to peer reproduction and 3 regulated design partners.
            </p>
          </div>
          <span className="text-xs font-mono text-emerald-700 dark:text-emerald-400">
            Customer-Hosted First · Measured Outcomes
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800">
          {FOUR_STEP_MASTER_PLAYBOOK.map((s) => (
            <div key={s.step} className="p-5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                <span className="font-bold text-sky-700 dark:text-sky-400">STEP 0{s.step}</span>
                <span className="text-slate-500 dark:text-slate-400">{s.timeframe}</span>
              </div>
              <div className="text-sm font-semibold text-slate-950 dark:text-white leading-snug">
                {s.title}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{s.goal}</p>
              <ul className="space-y-1.5 pt-1 text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
                {s.actions.map((act) => (
                  <li key={act} className="flex items-start gap-1.5">
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold mt-0.5">›</span>
                    <span>{act}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="max-w-3xl">
            <span className="font-mono font-semibold text-sky-700 dark:text-sky-400 mr-2">
              CONSTRUCTION MINDSET:
            </span>
            <span className="italic text-slate-800 dark:text-slate-200">
              “{CONSTRUCTION_MINDSET_QUOTE}”
            </span>
          </div>
          <span className="font-mono text-slate-500 dark:text-slate-400">
            Measured Unauthorized Cost: $0.00 (Tested Scope)
          </span>
        </div>
      </section>

      <ExportPreviewModal
        payload={exportModalPayload}
        onClose={() => setExportModalPayload(null)}
      />
        </>
      )}
    </div>
  );
}
