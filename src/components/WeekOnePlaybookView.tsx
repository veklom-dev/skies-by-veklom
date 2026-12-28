import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  CheckSquare,
  Cloud,
  Copy,
  Download,
  FileCode2,
  KeyRound,
  ShieldAlert,
  Square,
  Users,
} from 'lucide-react';
import {
  buildWeekOnePlaybookMarkdown,
  calculateCreditReadiness,
  CANADIAN_RETAIL_CHECKS,
  computeWeekOneProgress,
  CreditPrereqs,
  HARD_WALLS,
  HARDWARE_KEY_COMPARISON,
  KEY_BYPASS_METHODS,
  SEVEN_DAY_TASKS,
  STARTUP_CREDIT_PROGRAMS,
  WeekOneSnippet,
  ZERO_DOLLAR_CODE_SNIPPETS,
} from '../engine/weekOnePlaybookEngine';

export function WeekOnePlaybookView() {
  const [completedTasks, setCompletedTasks] = useState<string[]>(['d1-wsl-kvm']);
  const [activeSnippetId, setActiveSnippetId] = useState<WeekOneSnippet['id']>('playwright-cdp');
  const [selectedCredits, setSelectedCredits] = useState<string[]>(() =>
    STARTUP_CREDIT_PROGRAMS.map((p) => p.id)
  );
  const [prereqs, setPrereqs] = useState<CreditPrereqs>({
    cardOnFile: false,
    registeredDomain: false,
    livePublicSite: false,
    legalEntity: false,
  });
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const progress = useMemo(() => computeWeekOneProgress(completedTasks), [completedTasks]);
  const creditSummary = useMemo(
    () => calculateCreditReadiness(selectedCredits, prereqs),
    [selectedCredits, prereqs]
  );
  const activeSnippet = useMemo(
    () =>
      ZERO_DOLLAR_CODE_SNIPPETS.find((s) => s.id === activeSnippetId) ??
      ZERO_DOLLAR_CODE_SNIPPETS[0],
    [activeSnippetId]
  );

  const toggleTask = (id: string) => {
    setCompletedTasks((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]
    );
  };

  const toggleCredit = (id: string) => {
    setSelectedCredits((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    );
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard ignored in restricted frames
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const handleDownloadPlaybook = () => {
    const md = buildWeekOnePlaybookMarkdown(completedTasks, creditSummary);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'SKIES-Zero-Dollar-Week-One-Playbook.md';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const dayGroups: ('Days 1–2' | 'Days 3–5' | 'Days 6–7')[] = [
    'Days 1–2',
    'Days 3–5',
    'Days 6–7',
  ];

  return (
    <div className="space-y-6">
      {/* Top Hero & Metrics Bar */}
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="text-xs font-mono text-sky-700 dark:text-sky-400 font-semibold">
              SKIES · ZERO-DOLLAR WEEK-ONE PLAYBOOK · $0 UPFRONT EXECUTION
            </div>
            <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white mt-1">
              Key Bypasses, Local KVM/Firecracker Dev &amp; Cloud Credit Prep
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
              Build, test, and queue the entire SKIES stack this week for $0 before buying the $29 USD Security Key C NFC (SKU #100957) and submitting up to $19,000 in non-dilutive startup credit applications next week.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadPlaybook}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export Playbook (.md)
          </button>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-mono tabular-nums">
          <div>
            <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">Week-One Spend</div>
            <div className="text-sm font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">
              $0.00 Today
            </div>
          </div>
          <div>
            <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">7-Day Progress</div>
            <div className="text-sm font-bold text-slate-950 dark:text-white mt-0.5">
              {progress.completedCount}/{progress.totalCount} ({progress.percent}%)
            </div>
          </div>
          <div>
            <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">Next Week Key Target</div>
            <div className="text-sm font-bold text-sky-700 dark:text-sky-400 mt-0.5">
              $29 USD · SKU #100957
            </div>
          </div>
          <div>
            <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">Queued Startup Credits</div>
            <div className="text-sm font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">
              ${creditSummary.readyNowUsd.toLocaleString()} / ${creditSummary.selectedMaxUsd.toLocaleString()}
            </div>
          </div>
        </div>

        {/* Two Hard Walls Callout */}
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
          {HARD_WALLS.map((wall) => (
            <div
              key={wall.title}
              className="p-3.5 rounded-md border border-amber-300/70 dark:border-amber-900/80 bg-amber-50/70 dark:bg-amber-950/30 text-xs"
            >
              <div className="flex items-center gap-1.5 font-semibold text-amber-900 dark:text-amber-300">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                {wall.title}
              </div>
              <p className="text-amber-800 dark:text-amber-200/80 mt-1 leading-relaxed">
                {wall.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive 7-Day Action Sequence */}
      <section
        aria-label="7-Day Action Sequence Checklist"
        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              7-Day Execution Sequence (Until Funds Clear)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Check off each zero-dollar workstream across Days 1–7 to queue your hardware key and credit applications.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-sky-700 dark:text-sky-400 font-semibold">
            {progress.completedCount} of {progress.totalCount} Complete ({progress.percent}%)
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
          {dayGroups.map((group) => (
            <div key={group} className="p-5 space-y-3">
              <div className="text-xs font-mono font-semibold text-sky-700 dark:text-sky-400">
                {group}
              </div>
              <div className="space-y-2.5">
                {SEVEN_DAY_TASKS.filter((t) => t.window === group).map((task) => {
                  const checked = completedTasks.includes(task.id);
                  return (
                    <button
                      key={task.id}
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      onClick={() => toggleTask(task.id)}
                      className={`w-full text-left p-3 rounded-md border transition-colors cursor-pointer flex items-start gap-2.5 ${
                        checked
                          ? 'border-emerald-500/50 bg-emerald-50/50 dark:bg-emerald-950/25'
                          : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      {checked ? (
                        <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                          <span className="text-slate-500 dark:text-slate-400">{task.category}</span>
                          <span
                            className={
                              task.costUsd === 0
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-amber-600 dark:text-amber-400'
                            }
                          >
                            {task.costUsd === 0 ? '$0' : '$29 USD (Next Wk)'}
                          </span>
                        </div>
                        <div
                          className={`text-xs font-semibold mt-0.5 ${
                            checked
                              ? 'line-through text-slate-500 dark:text-slate-400'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {task.title}
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                          {task.detail}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Software Key Bypasses + Copy-Ready $0 Dev Snippets */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section
          aria-label="Zero-Dollar Hardware Key Substitutes"
          className="xl:col-span-6 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Bypassing the Hardware Key Right Now ($0)
            </h3>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {KEY_BYPASS_METHODS.map((item) => (
              <div key={item.id} className="p-4 space-y-1.5 text-xs">
                <div className="font-semibold text-slate-950 dark:text-white">{item.method}</div>
                <div className="text-slate-600 dark:text-slate-400">
                  <span className="font-medium text-slate-800 dark:text-slate-200">Emulates:</span>{' '}
                  {item.emulates}
                </div>
                <div className="text-emerald-800 dark:text-emerald-300">
                  <span className="font-medium">Works for:</span> {item.worksFor}
                </div>
                <div className="text-amber-800 dark:text-amber-300">
                  <span className="font-medium">Hard limits:</span> {item.hardLimits}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section
          aria-label="Copy-Ready Zero-Dollar Engineering Scripts"
          className="xl:col-span-6 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden"
        >
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <FileCode2 className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              $0 Local Dev &amp; Proxy Snippets
            </div>
            <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Zero-Dollar Code Templates">
              {ZERO_DOLLAR_CODE_SNIPPETS.map((snip) => (
                <button
                  key={snip.id}
                  type="button"
                  role="tab"
                  aria-selected={activeSnippet.id === snip.id}
                  onClick={() => setActiveSnippetId(snip.id)}
                  className={`px-2 py-1 text-[11px] font-mono rounded border transition-colors cursor-pointer whitespace-nowrap ${
                    activeSnippet.id === snip.id
                      ? 'border-sky-600 bg-sky-600 text-white'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {snip.label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 space-y-3">
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {activeSnippet.summary}
            </p>
            <div className="border border-slate-200 dark:border-slate-800 rounded-md overflow-hidden bg-slate-950">
              <div className="px-3.5 py-2 border-b border-slate-800 flex items-center justify-between text-xs font-mono text-slate-300">
                <span>{activeSnippet.filename}</span>
                <button
                  type="button"
                  onClick={() => handleCopy(activeSnippet.id, activeSnippet.code)}
                  className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-white cursor-pointer"
                >
                  {copiedKey === activeSnippet.id ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" aria-hidden="true" />
                      Copy
                    </>
                  )}
                </button>
              </div>
              <pre className="p-3.5 text-[11px] font-mono leading-relaxed text-sky-200 whitespace-pre-wrap break-words max-h-72 overflow-y-auto">
                {activeSnippet.code}
              </pre>
            </div>
          </div>
        </section>
      </div>

      {/* Next-Week Hardware Key Reality Check & Canadian Retail Traps */}
      <section
        aria-label="Security Key C NFC Reality Check and Canadian Retail Trap Guard"
        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Before You Buy Next Week: Security Key C NFC ($29 USD) vs. YubiKey 5C NFC ($58 USD)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Identical FIDO2, OpenSSH ed25519-sk, pam_u2f, and NIST AAL3 behavior — verify FW 5.7+/5.8 and watch Canadian SKU traps.
            </p>
          </div>
          <span className="text-xs font-mono text-amber-700 dark:text-amber-400">
            CF Zero Trust SSH Caveat: FW 5.7.4 AAGUID b7d3f68e…
          </span>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 divide-y xl:divide-y-0 xl:divide-x divide-slate-200 dark:divide-slate-800">
          <div className="xl:col-span-7 overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-4">Feature / Protocol</th>
                  <th className="py-2.5 px-3 text-sky-700 dark:text-sky-400">Security Key C NFC ($29)</th>
                  <th className="py-2.5 px-4">YubiKey 5C NFC ($58)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {HARDWARE_KEY_COMPARISON.map((row) => (
                  <tr key={row.feature} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                    <td className="py-2 px-4 font-medium text-slate-900 dark:text-white">
                      {row.feature}
                    </td>
                    <td className="py-2 px-3 font-mono text-slate-700 dark:text-slate-300">
                      {row.securityKeyCNfc}
                    </td>
                    <td className="py-2 px-4 font-mono text-slate-600 dark:text-slate-400">
                      {row.yubiKey5CNfc}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="xl:col-span-5 p-4 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
              <ShieldAlert className="w-4 h-4 text-red-500" aria-hidden="true" />
              Canadian Pricing &amp; SKU Trap Guard
            </div>
            {CANADIAN_RETAIL_CHECKS.map((chk) => (
              <div
                key={chk.seller}
                className={`p-3 rounded-md border text-xs ${
                  chk.verdict === 'trap'
                    ? 'border-red-300 dark:border-red-900 bg-red-50/60 dark:bg-red-950/35'
                    : chk.verdict === 'safe'
                      ? 'border-emerald-300 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/25'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2 font-mono">
                  <span className="font-semibold text-slate-900 dark:text-white">{chk.seller}</span>
                  <span
                    className={`font-bold ${
                      chk.verdict === 'trap'
                        ? 'text-red-600 dark:text-red-400'
                        : chk.verdict === 'safe'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {chk.price}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                  {chk.skuOrModel}
                </div>
                <p className="text-[11px] text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">
                  {chk.note}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Startup Cloud & AI Credits Readiness Calculator + YC Startup School */}
      <section
        aria-label="Startup Cloud and AI Credits Calculator"
        className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Cloud className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Bootstrapped Startup Cloud &amp; AI Credit Readiness Calculator (2026)
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Toggle your active prerequisites below to verify exactly how much of the $19,000 non-dilutive stack is unlockable right now.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <span className="text-emerald-700 dark:text-emerald-400 font-bold tabular-nums">
              Ready Now: ${creditSummary.readyNowUsd.toLocaleString()}
            </span>
            <span aria-hidden="true" className="text-slate-400">/</span>
            <span className="text-slate-600 dark:text-slate-300 tabular-nums">
              Selected Max: ${creditSummary.selectedMaxUsd.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Prerequisite Gate Toggles */}
        <div className="px-6 py-3.5 bg-slate-50/70 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400 mr-1">
            Application Gatekeepers:
          </span>
          {(
            [
              { key: 'cardOnFile', label: 'Payment Card on File' },
              { key: 'registeredDomain', label: 'Custom Domain Email' },
              { key: 'livePublicSite', label: 'Live Public Website' },
              { key: 'legalEntity', label: 'Legal Business Entity' },
            ] as { key: keyof CreditPrereqs; label: string }[]
          ).map((gate) => {
            const active = prereqs[gate.key];
            return (
              <button
                key={gate.key}
                type="button"
                aria-pressed={active}
                onClick={() => setPrereqs((prev) => ({ ...prev, [gate.key]: !prev[gate.key] }))}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {active ? (
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Square className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                {gate.label}
              </button>
            );
          })}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-5">Include</th>
                <th className="py-2.5 px-3">Program</th>
                <th className="py-2.5 px-3">Bootstrapped Tier</th>
                <th className="py-2.5 px-3">Coverage &amp; Fine-Print Blockers</th>
                <th className="py-2.5 px-5 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {STARTUP_CREDIT_PROGRAMS.map((prog) => {
                const isSelected = selectedCredits.includes(prog.id);
                const cardOk = !prog.requiresCard || prereqs.cardOnFile;
                const webOk =
                  !prog.requiresDomainAndSite || (prereqs.registeredDomain && prereqs.livePublicSite);
                const isReady = cardOk && webOk;
                return (
                  <tr key={prog.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                    <td className="py-3 px-5">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={isSelected}
                        aria-label={`Include ${prog.program}`}
                        onClick={() => toggleCredit(prog.id)}
                        className="cursor-pointer text-sky-600 dark:text-sky-400"
                      >
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-400" aria-hidden="true" />
                        )}
                      </button>
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-950 dark:text-white whitespace-nowrap">
                      {prog.program}
                    </td>
                    <td className="py-3 px-3 font-mono text-sky-700 dark:text-sky-400 whitespace-nowrap">
                      {prog.bootstrappedTier}
                    </td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300 space-y-1">
                      <div>{prog.coveredAndExclusions}</div>
                      <div className="text-[11px] text-amber-700 dark:text-amber-400">
                        Note: {prog.finePrintWarning}
                      </div>
                    </td>
                    <td className="py-3 px-5 text-right font-mono whitespace-nowrap">
                      {!isSelected ? (
                        <span className="text-slate-500">Skipped</span>
                      ) : isReady ? (
                        <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                          {prog.id === 'microsoft' && !prereqs.legalEntity ? '$200 READY' : 'READY'}
                        </span>
                      ) : (
                        <span className="text-amber-600 dark:text-amber-400">BLOCKED</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* YC Startup School Strip */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-start gap-2.5 max-w-3xl">
            <Users className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <span className="font-semibold text-slate-900 dark:text-white">
                YC Startup School &amp; Co-Founder Matching ($0 · No Card · 0% Equity · ~1-Week Approval Clock):
              </span>{' '}
              <span className="text-slate-600 dark:text-slate-400">
                Include live GitHub/prototype/demo links (~5× more matches), avoid locking to one rigid idea, and use the 15 weekly invites for 2–4 week trial builds. Solo founders remain accepted in every YC batch since W24.
              </span>
            </div>
          </div>
          <span className="font-mono text-emerald-700 dark:text-emerald-400 shrink-0">
            Submit Days 3–5 · $0
          </span>
        </div>
      </section>
    </div>
  );
}
