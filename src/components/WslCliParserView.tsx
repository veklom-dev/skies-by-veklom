import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Terminal,
  FileCode2,
  Cpu,
  Copy,
  Check,
  ArrowRight,
  Layers,
  CheckCircle2,
  AlertTriangle,
  Play,
} from 'lucide-react';
import {
  CLI_COMMAND_SPECS,
  CLI_SCHEMA_POLICY_VERSION,
  COMPRESSED_TIMESCALE_MATRIX,
  parseVekCodeAsd,
  PRIOR_ARTWORK_STUBS,
  SAMPLE_VEKCODE_ASD,
} from '../engine/wslCliParserEngine';
import { LocalOllamaBridgePanel } from './LocalOllamaBridgePanel';

type CliSubTab = 'tui-terminal' | 'local-ollama' | 'vekcode-parser' | 'hardware-gates';

interface LiveServerCliResult {
  id: string;
  command: string;
  exitCode: number;
  stdout: string;
  stderr: string;
  measuredDurationMs: number;
  executedAtIso: string;
  executionMode: string;
  vlinkFrameCid?: string;
  merkleDagRootSha256?: string;
}

interface TuiQueueAlert {
  id: string;
  code: string;
  title: string;
  detail: string;
  fix: string;
  acked: boolean;
}

const INITIAL_QUEUE_ALERTS: TuiQueueAlert[] = [
  {
    id: 'q-coldkey',
    code: 'SEC',
    title: 'Hardware Key Required for Commits',
    detail: 'Fail-closed (exit 78 / HTTP 501) without physical FIDO2 tap',
    fix: 'Plug in USB-C/NFC security key before running `veklom coldkey commit`',
    acked: false,
  },
  {
    id: 'q-kvm',
    code: 'SEC',
    title: 'MicroVM Isolation Boundary (/dev/kvm)',
    detail: 'This container has no KVM hardware — cell start fails closed honestly',
    fix: 'Run on bare-metal Linux or WSL2 with nested virtualization for KVM cells',
    acked: false,
  },
];

function commandForMatrixSpec(index: number): string {
  const spec = CLI_COMMAND_SPECS[index] ?? CLI_COMMAND_SPECS[0];
  if (spec.domain === 'policy' && spec.action === 'verify') {
    return 'veklom policy verify examples/sovereign-prod.asd';
  }
  if (spec.domain === 'virtualdb' && spec.action === 'query') {
    return 'veklom virtualdb query --sql "SELECT customer_id, full_name, province, credit_limit FROM customers ORDER BY credit_limit DESC;"';
  }
  if (spec.domain === 'audit' && spec.action === 'verify-bundle') {
    return 'veklom audit verify-bundle';
  }
  if (spec.domain === 'webmcp' && spec.action === 'invoke') {
    return 'veklom webmcp invoke --role readonly_analyst --tool virtualdb.read --zone ca-yul-02';
  }
  if (spec.domain === 'mesh' && spec.action === 'inspect') {
    return 'veklom mesh inspect';
  }
  if (spec.domain === 'mesh' && spec.action === 'heal') {
    return 'veklom mesh heal';
  }
  return spec.wslExample;
}

interface WslCliParserViewProps {
  onOpenApiCatalog: () => void;
  onOpenCorridorMesh: () => void;
}

export const WslCliParserView: React.FC<WslCliParserViewProps> = ({
  onOpenApiCatalog,
  onOpenCorridorMesh,
}) => {
  const [subTab, setSubTab] = useState<CliSubTab>('tui-terminal');
  const [activePane, setActivePane] = useState<'queue' | 'matrix' | 'input'>('matrix');
  const [alerts, setAlerts] = useState<TuiQueueAlert[]>(INITIAL_QUEUE_ALERTS);
  const [selectedAlertIdx, setSelectedAlertIdx] = useState<number>(0);
  const [selectedCmdIdx, setSelectedCmdIdx] = useState<number>(0);
  const [cliInput, setCliInput] = useState<string>('veklom doctor');
  const [transcript, setTranscript] = useState<LiveServerCliResult[]>([]);
  const [runningLive, setRunningLive] = useState<boolean>(false);
  const [showShortcuts, setShowShortcuts] = useState<boolean>(false);
  const [asdSource, setAsdSource] = useState<string>(SAMPLE_VEKCODE_ASD);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const tuiBoxRef = useRef<HTMLDivElement | null>(null);

  const parsedAsd = useMemo(() => parseVekCodeAsd(asdSource), [asdSource]);
  const unackedCount = alerts.filter((a) => !a.acked).length;
  const hardenedCount = CLI_COMMAND_SPECS.filter((s) => s.executionKind === 'HARDENED_LIVE').length;
  const gatedCount = CLI_COMMAND_SPECS.length - hardenedCount;
  const latestResult = transcript[0] ?? null;

  const handleRunCli = async (cmdToRun?: string) => {
    const line = (cmdToRun ?? cliInput).trim();
    if (!line) return;
    if (cmdToRun) setCliInput(cmdToRun);

    setRunningLive(true);
    try {
      const resp = await fetch('/v1/cli/exec', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command: line }),
      });
      const data = await resp.json();
      const entry: LiveServerCliResult = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        command: data.command ?? line,
        exitCode: typeof data.exitCode === 'number' ? data.exitCode : resp.ok ? 0 : 1,
        stdout: typeof data.stdout === 'string' ? data.stdout : JSON.stringify(data, null, 2),
        stderr: typeof data.stderr === 'string' ? data.stderr : '',
        measuredDurationMs: Number(data.measuredDurationMs ?? 0),
        executedAtIso: data.executedAtIso ?? new Date().toISOString(),
        executionMode: data.executionMode ?? 'REAL_NODE_CLI_ENGINE',
        vlinkFrameCid: resp.headers.get('x-vlink-frame-cid') ?? data.vlinkFrame?.cid,
        merkleDagRootSha256:
          resp.headers.get('x-vlink-merkle-dag-root') ?? data.merkleDagRootSha256,
      };
      setTranscript((prev) => [entry, ...prev.slice(0, 14)]);
    } catch (err) {
      setTranscript((prev) => [
        {
          id: `${Date.now()}-err`,
          command: line,
          exitCode: 1,
          stdout: '',
          stderr: err instanceof Error ? err.message : 'Failed to reach /v1/cli/exec.',
          measuredDurationMs: 0,
          executedAtIso: new Date().toISOString(),
          executionMode: 'NETWORK_ERROR',
        },
        ...prev.slice(0, 14),
      ]);
    } finally {
      setRunningLive(false);
    }
  };

  useEffect(() => {
    void handleRunCli('veklom doctor');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1600);
  };

  const ackSelected = () => {
    setAlerts((prev) =>
      prev.map((a, idx) => (idx === selectedAlertIdx ? { ...a, acked: true } : a))
    );
  };

  const ackAll = () => {
    setAlerts((prev) => prev.map((a) => ({ ...a, acked: true })));
  };

  const handleTuiKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    // Allow normal typing when focused in the command input
    if (document.activeElement === inputRef.current) {
      if (e.key === 'Escape') {
        e.preventDefault();
        setActivePane('matrix');
        tuiBoxRef.current?.focus();
      }
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      const next = activePane === 'queue' ? 'matrix' : activePane === 'matrix' ? 'input' : 'queue';
      setActivePane(next);
      if (next === 'input') {
        inputRef.current?.focus();
      }
      return;
    }

    if (e.key === ':' || e.key === '/') {
      e.preventDefault();
      setActivePane('input');
      inputRef.current?.focus();
      return;
    }

    if (e.key === '?') {
      e.preventDefault();
      setShowShortcuts((v) => !v);
      return;
    }

    if (e.key === 'a') {
      e.preventDefault();
      ackSelected();
      return;
    }

    if (e.key === 'A') {
      e.preventDefault();
      ackAll();
      return;
    }

    if (e.key === 'j' || e.key === 'ArrowDown') {
      e.preventDefault();
      if (activePane === 'queue') {
        setSelectedAlertIdx((idx) => (idx + 1) % alerts.length);
      } else {
        setSelectedCmdIdx((idx) => {
          const next = (idx + 1) % CLI_COMMAND_SPECS.length;
          setCliInput(commandForMatrixSpec(next));
          return next;
        });
      }
      return;
    }

    if (e.key === 'k' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (activePane === 'queue') {
        setSelectedAlertIdx((idx) => (idx - 1 + alerts.length) % alerts.length);
      } else {
        setSelectedCmdIdx((idx) => {
          const next = (idx - 1 + CLI_COMMAND_SPECS.length) % CLI_COMMAND_SPECS.length;
          setCliInput(commandForMatrixSpec(next));
          return next;
        });
      }
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      void handleRunCli(cliInput);
    }
  };

  return (
    <div className="space-y-5">
      {/* Compact Plain-English Header */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono">
              <span>Veklom Guardrail TUI &amp; Real CLI</span>
              <span aria-hidden="true">·</span>
              <span>{CLI_SCHEMA_POLICY_VERSION}</span>
              <span aria-hidden="true">·</span>
              <span>macOS · Linux · Windows WSL2</span>
            </div>
            <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
              Terminal-Native Guardrail TUI &amp; Standalone CLI
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Use the live keyboard-driven terminal dashboard right here in your browser, or run the exact same standalone binary directly in your macOS / Linux / WSL2 terminal with{' '}
              <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-emerald-300">
                npm run tui
              </code>{' '}
              or{' '}
              <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-sky-300">
                npm run cli -- doctor
              </code>
              .
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenApiCatalog}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              API &amp; VLink DAG
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onOpenCorridorMesh}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 cursor-pointer"
            >
              Corridor Live Alarms
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div role="tablist" aria-label="Terminal and CLI Modes" className="flex flex-wrap gap-2 pt-1">
          {[
            { id: 'tui-terminal' as const, label: 'Guardrail TUI & Live Terminal', icon: Terminal },
            { id: 'local-ollama' as const, label: 'Local Ollama AI (127.0.0.1:11434)', icon: Cpu },
            { id: 'vekcode-parser' as const, label: 'Policy (.asd) Compiler', icon: FileCode2 },
            { id: 'hardware-gates' as const, label: `Hardware Gates (${PRIOR_ARTWORK_STUBS.length})`, icon: Layers },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-950 text-emerald-300 border-slate-800 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700'
                    : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-400'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* TAB 1: REAL TERMINAL-NATIVE GUARDRAIL TUI */}
      {subTab === 'tui-terminal' && (
        <div className="space-y-4">
          {/* Interactive Terminal Frame (htop / k9s style TUI) */}
          <div
            ref={tuiBoxRef}
            tabIndex={0}
            onKeyDown={handleTuiKeyDown}
            data-testid="veklom-guardrail-tui"
            aria-label="Veklom Guardrail Interactive Terminal User Interface"
            className="rounded-lg border-2 border-slate-700 bg-[#070b11] text-slate-200 font-mono text-xs shadow-2xl overflow-hidden focus:outline-none focus:border-emerald-500"
          >
            {/* Top TUI Title Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-[#0d1522] border-b border-slate-700">
              <div className="flex items-center gap-2">
                <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-400" aria-hidden="true" />
                <span className="font-bold tracking-wide text-emerald-300">
                  VEKLOM GUARDRAIL TUI
                </span>
                <span className="text-slate-500">·</span>
                <span className="text-slate-400">REAL NODE.JS ENGINE (/v1/cli/exec)</span>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-slate-400">
                <span>LIVE: {hardenedCount}</span>
                <span>HW-GATED: {gatedCount}</span>
                <button
                  type="button"
                  onClick={() => handleCopy('tui-cmd', 'npm run tui')}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-700 bg-slate-900 text-sky-300 hover:border-sky-500 cursor-pointer"
                  title="Copy standalone terminal TUI command for macOS / Linux / WSL2"
                >
                  {copiedId === 'tui-cmd' ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      Copied `npm run tui`
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      Launch on Mac/WSL2: npm run tui
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Split Top Panes: Left = Operator Review Queue, Right = Runtime Status & 11-Command Matrix */}
            <div className="grid grid-cols-1 lg:grid-cols-12 border-b border-slate-700">
              {/* LEFT PANE: OPERATOR REVIEW QUEUE */}
              <div
                onClick={() => setActivePane('queue')}
                className={`lg:col-span-4 p-3.5 border-b lg:border-b-0 lg:border-r border-slate-700 space-y-3 cursor-pointer ${
                  activePane === 'queue' ? 'bg-[#0b1320]' : 'bg-[#070b11]'
                }`}
              >
                <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
                  <span className="font-bold text-amber-300">
                    {activePane === 'queue' ? '▶ ' : '  '}OPERATOR REVIEW QUEUE ({unackedCount})
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      ackAll();
                    }}
                    className="text-[10px] px-1.5 py-0.5 rounded border border-slate-700 text-slate-300 hover:border-emerald-500 hover:text-emerald-300 cursor-pointer"
                  >
                    [A] Ack All
                  </button>
                </div>

                <div className="space-y-2.5">
                  {alerts.map((alert, idx) => {
                    const selected = activePane === 'queue' && idx === selectedAlertIdx;
                    return (
                      <div
                        key={alert.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setActivePane('queue');
                          setSelectedAlertIdx(idx);
                        }}
                        className={`p-2 rounded border ${
                          selected
                            ? 'border-amber-500/70 bg-amber-950/25'
                            : 'border-slate-800 bg-[#090f18]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className={alert.acked ? 'text-emerald-400' : 'text-amber-300 font-semibold'}>
                            {selected ? '▸ ' : '  '}[{alert.acked ? 'ACK' : alert.code}] {alert.title}
                          </span>
                          {!alert.acked && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setAlerts((prev) =>
                                  prev.map((a) => (a.id === alert.id ? { ...a, acked: true } : a))
                                );
                              }}
                              className="text-[10px] text-emerald-400 hover:underline cursor-pointer shrink-0"
                            >
                              [a] ack
                            </button>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 pl-3 mt-0.5">{alert.detail}</div>
                        <div className="text-[11px] text-sky-300 pl-3 mt-0.5">Fix: {alert.fix}</div>
                      </div>
                    );
                  })}
                </div>

                <div className="pt-2 border-t border-slate-800 text-[11px] text-slate-400 space-y-1">
                  <div className="text-slate-300 font-semibold">Quick Real Checks:</div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: 'doctor', cmd: 'veklom doctor' },
                      { label: 'policy .asd', cmd: 'veklom policy verify examples/sovereign-prod.asd' },
                      { label: 'sqlite3', cmd: 'veklom virtualdb query' },
                      { label: 'vlink dag', cmd: 'veklom vlink dag verify' },
                      { label: '9-pt audit', cmd: 'veklom audit run --sign ecdsa --zone ca-yul-02' },
                      { label: 'block CVE', cmd: 'veklom cell run --runtime kata-4.2.0 --port 3000' },
                    ].map((btn) => (
                      <button
                        key={btn.label}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleRunCli(btn.cmd);
                        }}
                        className="px-2 py-0.5 rounded border border-slate-700 bg-slate-900 text-slate-200 hover:border-emerald-500 hover:text-emerald-300 cursor-pointer"
                      >
                        $ {btn.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* RIGHT PANE: RUNTIME STATUS & 11-COMMAND MATRIX */}
              <div
                onClick={() => setActivePane('matrix')}
                className={`lg:col-span-8 p-3.5 space-y-2.5 cursor-pointer ${
                  activePane === 'matrix' ? 'bg-[#0a111d]' : 'bg-[#070b11]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-1.5">
                  <span className="font-bold text-sky-300">
                    {activePane === 'matrix' ? '▶ ' : '  '}RUNTIME STATUS &amp; 11-COMMAND MATRIX (Click or Enter to Run)
                  </span>
                  <span className="text-[11px] text-slate-400">
                    API 2026-11-01 · v1/v2 aliases supported
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                  <div className="rounded border border-slate-800 bg-[#060a10] px-2.5 py-1.5">
                    <span className="text-slate-500">HARDENED_LIVE: </span>
                    <span className="text-emerald-400 font-bold">{hardenedCount} / 11</span>
                  </div>
                  <div className="rounded border border-slate-800 bg-[#060a10] px-2.5 py-1.5">
                    <span className="text-slate-500">HARDWARE GATED: </span>
                    <span className="text-amber-300 font-bold">{gatedCount} (Exit 78 / 501)</span>
                  </div>
                  <div className="rounded border border-slate-800 bg-[#060a10] px-2.5 py-1.5">
                    <span className="text-slate-500">DISK DIFF: </span>
                    <span className="text-emerald-400 font-bold">0 B (Read-Only Lock)</span>
                  </div>
                </div>

                {/* Dense Monospace TUI Matrix */}
                <div className="rounded border border-slate-800 bg-[#05080d] divide-y divide-slate-800/70 max-h-[250px] overflow-y-auto">
                  {CLI_COMMAND_SPECS.map((spec, idx) => {
                    const selected = idx === selectedCmdIdx;
                    const isLive = spec.executionKind === 'HARDENED_LIVE';
                    return (
                      <div
                        key={spec.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setActivePane('matrix');
                          setSelectedCmdIdx(idx);
                          const cmd = commandForMatrixSpec(idx);
                          setCliInput(cmd);
                          void handleRunCli(cmd);
                        }}
                        className={`flex items-center justify-between gap-2 px-2.5 py-1.5 text-[11px] transition-colors cursor-pointer ${
                          selected
                            ? 'bg-emerald-950/50 text-white'
                            : 'text-slate-300 hover:bg-slate-900'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={selected ? 'text-emerald-400 font-bold' : 'text-slate-600'}>
                            {selected ? '▸' : ' '}
                          </span>
                          <span className="font-semibold text-white truncate">
                            veklom {spec.domain} {spec.action}
                          </span>
                          {spec.v1Alias && (
                            <span className="hidden sm:inline text-slate-500 truncate">
                              ({spec.v1Alias})
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="hidden md:inline text-sky-400">
                            {spec.apiMethod} {spec.apiPath}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              isLive
                                ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                                : 'bg-amber-950 text-amber-300 border border-amber-800'
                            }`}
                          >
                            {isLive ? 'LIVE' : 'HW-501'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* COMMAND INPUT BAR */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleRunCli(cliInput);
              }}
              className={`flex items-center gap-2 px-4 py-2.5 border-b border-slate-700 ${
                activePane === 'input' ? 'bg-[#0d1829]' : 'bg-[#090e17]'
              }`}
            >
              <span className="text-emerald-400 font-bold select-none shrink-0">veklom@sovereign:~$</span>
              <input
                ref={inputRef}
                type="text"
                value={cliInput}
                onFocus={() => setActivePane('input')}
                onChange={(e) => setCliInput(e.target.value)}
                aria-label="Veklom Terminal Command Input"
                placeholder="Type any command (e.g. veklom doctor, veklom virtualdb query, vek-asd verify examples/sovereign-prod.asd)"
                className="flex-1 bg-transparent text-white placeholder-slate-500 focus:outline-none text-xs font-mono"
              />
              <button
                type="submit"
                disabled={runningLive}
                className="inline-flex items-center gap-1 px-3 py-1 rounded bg-emerald-600 text-white font-semibold text-[11px] hover:bg-emerald-500 disabled:opacity-60 cursor-pointer shrink-0"
              >
                <Play className="w-3 h-3" aria-hidden="true" />
                {runningLive ? 'Running…' : 'Run [Enter]'}
              </button>
            </form>

            {/* LIVE TERMINAL RESULT PANE */}
            <div className="p-4 bg-[#05080d] space-y-3 min-h-[210px] max-h-[340px] overflow-y-auto">
              {latestResult ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] border-b border-slate-800 pb-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {latestResult.exitCode === 0 ? (
                        <span className="inline-flex items-center gap-1 text-emerald-400 font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          EXIT 0 (OK)
                        </span>
                      ) : latestResult.exitCode === 78 ? (
                        <span className="inline-flex items-center gap-1 text-amber-300 font-bold">
                          <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                          EXIT 78 (HARDWARE GATE / HTTP 501)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-red-400 font-bold">
                          <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                          EXIT {latestResult.exitCode} (FAIL-CLOSED)
                        </span>
                      )}
                      <span className="text-slate-500">·</span>
                      <span className="text-sky-300">{latestResult.measuredDurationMs.toFixed(1)} ms</span>
                      <span className="text-slate-500">·</span>
                      <span className="text-slate-400">{latestResult.executionMode}</span>
                    </div>
                    {latestResult.vlinkFrameCid && (
                      <span className="text-[10px] text-slate-400">
                        VLink CID: {latestResult.vlinkFrameCid.slice(0, 18)}…
                      </span>
                    )}
                  </div>

                  {latestResult.stdout && (
                    <pre
                      data-testid="tui-terminal-stdout"
                      className="text-emerald-200 whitespace-pre-wrap break-words leading-relaxed text-[11px]"
                    >
                      {latestResult.stdout}
                    </pre>
                  )}
                  {latestResult.stderr && (
                    <pre className="text-amber-300 whitespace-pre-wrap break-words leading-relaxed text-[11px] border-t border-slate-800 pt-2">
                      {latestResult.stderr}
                    </pre>
                  )}

                  {transcript.length > 1 && (
                    <details className="pt-2 border-t border-slate-800/80">
                      <summary className="text-[11px] text-slate-400 hover:text-slate-200 cursor-pointer">
                        Previous terminal commands ({transcript.length - 1})
                      </summary>
                      <div className="mt-2 space-y-1.5">
                        {transcript.slice(1).map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => void handleRunCli(item.command)}
                            className="w-full text-left flex items-center justify-between gap-2 px-2 py-1 rounded bg-slate-900/70 hover:bg-slate-800 text-[11px] cursor-pointer"
                          >
                            <span className="text-slate-300 truncate">$ {item.command}</span>
                            <span
                              className={
                                item.exitCode === 0
                                  ? 'text-emerald-400'
                                  : item.exitCode === 78
                                    ? 'text-amber-300'
                                    : 'text-red-400'
                              }
                            >
                              exit={item.exitCode}
                            </span>
                          </button>
                        ))}
                      </div>
                    </details>
                  )}
                </div>
              ) : (
                <div className="text-slate-500">Connecting to real Node.js CLI runtime…</div>
              )}
            </div>

            {/* Bottom TUI Keybinding Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-[#0d1522] border-t border-slate-700 text-[11px] text-slate-400">
              <span>
                [Enter] Execute · [j/k] Navigate · [Tab] Switch pane · [:] Type command · [a/A] Ack alerts · [?] Help
              </span>
              {showShortcuts && (
                <span className="text-emerald-300">
                  Tip: Click inside this frame to use vim-style j/k/Tab shortcuts, or run `npm run tui` in macOS Terminal / WSL2.
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: LOCAL OLLAMA BRIDGE */}
      {subTab === 'local-ollama' && <LocalOllamaBridgePanel />}

      {/* TAB 3: VEKCODE .ASD COMPILER */}
      {subTab === 'vekcode-parser' && (
        <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Policy File Compiler (.asd → Cedar)
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Edit a policy file below to check syntax errors, block injection attempts, and generate a deterministic Cedar policy.
              </p>
            </div>
            <span
              className={`px-2.5 py-1 rounded text-xs font-mono font-semibold ${
                parsedAsd.valid
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                  : 'bg-red-50 text-red-700 border border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800'
              }`}
            >
              {parsedAsd.valid ? `VALID (${parsedAsd.nodes.length} rules)` : `BLOCKED (${parsedAsd.errors.length} error(s))`}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <textarea
              value={asdSource}
              onChange={(e) => setAsdSource(e.target.value)}
              rows={13}
              aria-label="VekCode policy source"
              className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-slate-950 text-emerald-300 font-mono text-xs p-3.5 focus:outline-none focus:border-sky-500"
            />
            <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 font-mono text-xs overflow-auto max-h-[300px]">
              {parsedAsd.errors.length > 0 ? (
                <div className="space-y-1.5 text-red-600 dark:text-red-400">
                  {parsedAsd.errors.map((err, i) => (
                    <div key={i}>
                      Line {err.location.line}:{err.location.column} — {err.message}
                    </div>
                  ))}
                </div>
              ) : (
                <pre className="text-slate-800 dark:text-sky-300 whitespace-pre-wrap">
                  {parsedAsd.compiledCedarPolicy}
                </pre>
              )}
            </div>
          </div>
        </section>
      )}

      {/* TAB 4: HONEST HARDWARE BOUNDARIES */}
      {subTab === 'hardware-gates' && (
        <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              What Runs Live Today vs. What Requires Bare-Metal Hardware
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              No fake hardware simulations: everything runnable in userspace is live now, and kernel/physical-key operations fail closed cleanly until connected to real hardware.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {COMPRESSED_TIMESCALE_MATRIX.map((row) => (
              <div
                key={row.id}
                className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 space-y-1.5 text-xs"
              >
                <div className="font-semibold text-slate-900 dark:text-white">{row.subsystem}</div>
                <div className="text-emerald-700 dark:text-emerald-400">
                  <strong>Live now:</strong> {row.hardenedNow}
                </div>
                <div className="text-amber-700 dark:text-amber-300">
                  <strong>Requires hardware:</strong> {row.stubbedPriorArt}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
