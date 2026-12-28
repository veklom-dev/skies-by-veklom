import React, { useEffect, useState } from 'react';
import { VeklomActivityCue } from './VeklomActivityCue';
import {
  ChevronDown,
  ChevronUp,
  Globe,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import type { DomainHealthReport } from '../engine/domainHealthEngine';

export function DomainEdgeHealthPanel() {
  const [domainInput, setDomainInput] = useState<string>('veklom.com');
  const [report, setReport] = useState<DomainHealthReport | null>(null);
  const [probing, setProbing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showPasteDecoder, setShowPasteDecoder] = useState<boolean>(false);
  const [pasteInput, setPasteInput] = useState<string>('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const resp = await fetch('/v1/domain-health/baseline');
        if (resp.ok && !cancelled) {
          const data = await resp.json();
          setReport(data.report);
        }
      } catch {
        // Ignore initial load error
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleLiveProbe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!domainInput.trim()) return;
    setProbing(true);
    setErrorMsg(null);
    try {
      const resp = await fetch('/v1/domain-health/probe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: domainInput.trim() }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.message || 'Domain health probe failed');
      }
      setReport(data.report);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to probe domain.');
    } finally {
      setProbing(false);
    }
  };

  const handleDecodePaste = async () => {
    if (!pasteInput.trim()) return;
    setProbing(true);
    setErrorMsg(null);
    try {
      const resp = await fetch('/v1/domain-health/parse-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawText: pasteInput }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.message || 'Unable to decode report');
      }
      setReport(data.report);
      setShowPasteDecoder(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to parse report.');
    } finally {
      setProbing(false);
    }
  };

  return (
    <section
      aria-labelledby="domain-edge-health-heading"
      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="space-y-1 max-w-3xl">
          <div className="text-xs font-mono text-sky-700 dark:text-sky-400">
            Edge DNS, Email Auth &amp; Origin Tunnel Diagnostics · Live Node.js Probe + MXToolbox Decoder
          </div>
          <h3
            id="domain-edge-health-heading"
            className="text-lg font-bold tracking-tight text-slate-900 dark:text-white"
          >
            Domain, MX &amp; Origin Health Inspector (veklom.com &amp; Customer Domains)
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Checks authoritative DNS delegation, Cloudflare MX/SPF/DMARC alignment, origin HTTP 530 tunnel reachability, and decodes pasted MXToolbox Domain Health reports into plain-English actions without false blacklist alarms.
          </p>
        </div>

        <form onSubmit={handleLiveProbe} className="flex items-center gap-2">
          <label htmlFor="domain-health-input" className="sr-only">
            Public domain name to probe
          </label>
          <input
            id="domain-health-input"
            type="text"
            value={domainInput}
            onChange={(e) => setDomainInput(e.target.value)}
            placeholder="veklom.com"
            className="w-44 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-white"
          />
          <button
            type="submit"
            disabled={probing}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md bg-slate-900 dark:bg-sky-600 text-white hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            {probing ? 'Probing...' : 'Probe Live DNS'}
          </button>
        </form>
      </div>

      {probing && (
        <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-4 py-2.5">
          <VeklomActivityCue
            kind="transport"
            condition="active"
            label={`Probing live DNS & edge routes for ${domainInput || 'veklom.com'}`}
            size={22}
          />
        </div>
      )}

      {errorMsg && (
        <div role="alert" className="rounded-md border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/30 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      {report && (
        <div className="space-y-4">
          {/* Summary Counters Row (Zero-Pill Tabular) */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 py-2 border-b border-slate-200 dark:border-slate-800 font-mono tabular-nums text-xs">
            <div>
              <div className="text-[11px] text-slate-500">Domain · Source</div>
              <div className="font-bold text-slate-900 dark:text-white truncate">{report.domain}</div>
              <div className="text-[10px] text-slate-500">{report.sourceMode}</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Overall Health</div>
              <div className="font-semibold text-slate-900 dark:text-white">
                <span className="text-red-600 dark:text-red-400">{report.counts.totalErrors} Err</span>
                {' · '}
                <span className="text-amber-600 dark:text-amber-400">{report.counts.totalWarnings} Warn</span>
                {' · '}
                <span className="text-emerald-700 dark:text-emerald-400">{report.counts.totalPassed} Pass</span>
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Blacklist Status</div>
              <div className="font-semibold text-emerald-700 dark:text-emerald-400">
                {report.counts.blacklistErrors} Listed · {report.counts.blacklistPassed} Passed
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Mail Auth (MX/SPF/DMARC)</div>
              <div className="font-semibold text-slate-900 dark:text-white">
                {report.counts.mailErrors} Err · {report.counts.mailPassed} Passed
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Web Edge Probe</div>
              <div
                className={`font-semibold ${
                  report.records.httpStatus === 530 || report.counts.webErrors > 0
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {report.records.httpStatus ? `HTTP ${report.records.httpStatus}` : 'Unreachable'}
              </div>
            </div>
          </div>

          {/* Plain-English Blacklist Truth Clarification */}
          <div className="rounded-md border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 px-4 py-3 text-xs text-slate-800 dark:text-slate-200 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <strong className="text-slate-900 dark:text-white">Blacklist Truth Check:</strong>{' '}
              {report.blacklistTruthNote}
            </div>
          </div>

          {/* Actionable Findings Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3">Category</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3">Finding &amp; Plain-English Meaning</th>
                  <th className="py-2 pl-3">Recommended Fix</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {report.findings.map((f) => (
                  <tr key={f.id} className="align-top">
                    <td className="py-2.5 pr-3 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                      {f.category}
                    </td>
                    <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                      <span
                        className={
                          f.severity === 'ERROR'
                            ? 'text-red-600 dark:text-red-400 font-bold'
                            : f.severity === 'WARNING'
                              ? 'text-amber-700 dark:text-amber-400 font-semibold'
                              : 'text-emerald-700 dark:text-emerald-400 font-semibold'
                        }
                      >
                        {f.severity} ({f.priority})
                      </span>
                    </td>
                    <td className="py-2.5 px-3 space-y-0.5">
                      <div className="font-semibold text-slate-900 dark:text-white">{f.title}</div>
                      <div className="text-slate-600 dark:text-slate-400 leading-snug">
                        {f.plainEnglishExplanation}
                      </div>
                    </td>
                    <td className="py-2.5 pl-3 text-slate-700 dark:text-slate-300 leading-snug">
                      {f.recommendedAction}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Live DNS Record Snapshot */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800 font-mono text-[11px]">
            <div>
              <div className="text-slate-500">Authoritative NS</div>
              <div className="text-slate-800 dark:text-slate-200 mt-0.5">
                {report.records.ns.length > 0 ? report.records.ns.join(', ') : 'None resolved'}
              </div>
            </div>
            <div>
              <div className="text-slate-500">MX Routing</div>
              <div className="text-slate-800 dark:text-slate-200 mt-0.5">
                {report.records.mx.length > 0
                  ? report.records.mx.map((m) => `${m.priority} ${m.exchange}`).join(' · ')
                  : 'No MX records'}
              </div>
            </div>
            <div>
              <div className="text-slate-500">SPF / DMARC</div>
              <div className="text-slate-800 dark:text-slate-200 mt-0.5 break-all">
                {report.records.spf || 'No SPF'} · {report.records.dmarc || 'No DMARC'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Collapsible MXToolbox Paste Decoder */}
      <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-2.5">
        <button
          type="button"
          onClick={() => setShowPasteDecoder((v) => !v)}
          aria-expanded={showPasteDecoder}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 dark:text-sky-400 hover:underline cursor-pointer"
        >
          {showPasteDecoder ? (
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          {showPasteDecoder ? 'Hide' : 'Paste & Decode'} Any MXToolbox Domain Health Export
        </button>

        {showPasteDecoder && (
          <div className="space-y-2">
            <textarea
              rows={4}
              value={pasteInput}
              onChange={(e) => setPasteInput(e.target.value)}
              placeholder="Paste raw MXToolbox SuperTool Domain Health text here to separate real errors from passed DNSBL rows..."
              aria-label="Raw MXToolbox Domain Health report text"
              className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-xs font-mono text-slate-900 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={handleDecodePaste}
              disabled={probing || !pasteInput.trim()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md bg-slate-900 dark:bg-sky-600 text-white hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Globe className="w-3.5 h-3.5" aria-hidden="true" />
              Decode Report
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
