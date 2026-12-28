import React, { useState } from 'react';
import { Copy, Check, Download, FileCode2, ShieldAlert } from 'lucide-react';
import {
  BLUEPRINT_SECTIONS,
  COMPARATIVE_ARCHITECTURE_MATRIX,
  ENGINEERING_DIRECTIVES,
  GLOBAL_EXPOSURE_STATS,
  LEGACY_CVE_MATRIX,
  buildCompleteBlueprintMarkdown,
} from '../data/blueprintsData';
import { ACTIVE_SECURITY_ADVISORIES } from '../engine/spatialWorkspaceEngine';
import { copyTextReliably, ExportPayload, triggerReliableExport } from '../utils/exportFile';
import { ExportPreviewModal } from './ExportPreviewModal';

export function BlueprintsStudioView() {
  const [activeId, setActiveId] = useState<string>(BLUEPRINT_SECTIONS[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [exportPayload, setExportPayload] = useState<ExportPayload | null>(null);
  const [lastExportStatus, setLastExportStatus] = useState<string | null>(null);

  const activeBlueprint =
    BLUEPRINT_SECTIONS.find((b) => b.id === activeId) ?? BLUEPRINT_SECTIONS[0];

  const handleCopyCode = async () => {
    const ok = await copyTextReliably(activeBlueprint.code);
    setCopiedId(ok ? activeBlueprint.id : null);
    if (ok) {
      window.setTimeout(() => setCopiedId(null), 1800);
    }
  };

  const handleDownloadFullBlueprint = () => {
    const markdown = buildCompleteBlueprintMarkdown();
    const payload = triggerReliableExport(
      'skies-9-section-sovereign-blueprint.md',
      markdown,
      'text/markdown;charset=utf-8'
    );
    setExportPayload(payload);
    setLastExportStatus(
      `Exported ${payload.filename} (${(payload.byteLength / 1024).toFixed(1)} KB)`
    );
  };

  const handleDownloadSingleFile = () => {
    const payload = triggerReliableExport(
      activeBlueprint.filename,
      activeBlueprint.code,
      'text/plain;charset=utf-8'
    );
    setExportPayload(payload);
    setLastExportStatus(
      `Exported ${payload.filename} (${(payload.byteLength / 1024).toFixed(1)} KB)`
    );
  };

  return (
    <div className="space-y-6">
      {/* Blueprints Header */}
      <section className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="text-xs font-mono text-sky-700 dark:text-sky-400 font-semibold">
              SKIES — Where the cloud meets its private side. · Reference Architecture &amp; Specs
            </div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white mt-1">
              Complete 9-Section Architectural Blueprints Studio
            </h2>
            <p className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-1.5">
              Vek-ASD · VekCode · Vek-Contain-URS · RewindAI-Dev Control Plane · Hardware-Backed WebAuthn Gate · VLink QUIC (UDP/443 · Ch. 100000 · 0 Inbound TCP)
            </p>
          </div>
          <div className="flex flex-col items-end gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleDownloadFullBlueprint}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              Download Full Blueprint (.md)
            </button>
            {lastExportStatus && (
              <span
                role="status"
                className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400"
              >
                {lastExportStatus}
              </span>
            )}
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-mono tabular-nums">
          <div>
            <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">Legacy Coolify CVEs</div>
            <div className="text-sm font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">
              11/11 Mitigated by Design
            </div>
          </div>
          <div>
            <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">Exposed Legacy Hosts</div>
            <div className="text-sm font-bold text-red-700 dark:text-red-400 mt-0.5">
              {GLOBAL_EXPOSURE_STATS.totalExposedHosts.toLocaleString()} Worldwide
            </div>
          </div>
          <div>
            <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">Target Isolation Latency</div>
            <div className="text-sm font-bold text-slate-950 dark:text-white mt-0.5">
              5–10 ms VM · &lt;1 ms WASM
            </div>
          </div>
          <div>
            <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">VLink Transport</div>
            <div className="text-sm font-bold text-sky-700 dark:text-sky-400 mt-0.5">
              QUIC UDP/443 · Ch. 100000
            </div>
          </div>
        </div>

        {/* Active Late-2026 Security Advisory Posture Strip (NGINX HTTP/2 CVEs + Kata/runc) */}
        <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-3">
          {ACTIVE_SECURITY_ADVISORIES.map((adv) => (
            <div
              key={adv.id}
              className="rounded-md border border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 p-3 text-xs space-y-1"
            >
              <div className="flex items-center justify-between gap-2 font-mono">
                <span className="inline-flex items-center gap-1.5 font-semibold text-amber-900 dark:text-amber-300">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  {adv.cveIds.join(' · ')}
                </span>
                <span className="text-[11px] text-red-700 dark:text-red-400 font-semibold">
                  CVSS {adv.cvss.toFixed(1)} · {adv.disclosedDate}
                </span>
              </div>
              <div className="text-slate-700 dark:text-slate-300 leading-snug">
                <strong className="text-slate-900 dark:text-white">{adv.component}:</strong> {adv.remediation}
              </div>
              <div className="text-[11px] text-emerald-800 dark:text-emerald-400 font-mono">
                SKIES Posture: {adv.skiesPosture}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Split Master-Detail Blueprint Navigator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Chapter List */}
        <nav
          aria-label="Blueprint Modules"
          className="lg:col-span-4 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg divide-y divide-slate-200 dark:divide-slate-800"
        >
          {BLUEPRINT_SECTIONS.map((sec) => {
            const isSelected = sec.id === activeBlueprint.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setActiveId(sec.id)}
                className={`w-full text-left p-4 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-600 ${
                  isSelected
                    ? 'bg-sky-50/80 dark:bg-sky-950/40'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-mono text-slate-500 dark:text-slate-400 gap-2">
                  <span className="shrink-0">Section {sec.chapter}</span>
                  <span className="truncate">{sec.filename}</span>
                </div>
                <div
                  className={`text-sm font-semibold mt-1 ${
                    isSelected
                      ? 'text-sky-900 dark:text-sky-200'
                      : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {sec.title}
                </div>
              </button>
            );
          })}
        </nav>

        {/* Active Blueprint Specification */}
        <article className="lg:col-span-8 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg overflow-hidden">
          <div className="p-6 border-b border-slate-200 dark:border-slate-800">
            <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
              Section {activeBlueprint.chapter} · {activeBlueprint.filename}
            </div>
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white mt-1">
              {activeBlueprint.title}
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              {activeBlueprint.subtitle}
            </p>

            <ul className="mt-4 space-y-1.5 text-sm text-slate-700 dark:text-slate-300 list-disc pl-5">
              {activeBlueprint.summaryPoints.map((pt) => (
                <li key={pt}>{pt}</li>
              ))}
            </ul>
          </div>

          {/* Section 1 Embedded Verified 11-CVE Matrix & Exposure Breakdown */}
          {activeBlueprint.includeCveTable && (
            <div className="border-b border-slate-200 dark:border-slate-800">
              <div className="px-6 py-4 bg-slate-50 dark:bg-slate-950/50 border-b border-slate-200 dark:border-slate-800">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Verified Legacy Self-Hosted Vulnerabilities (11 Critical CVEs)
                  </h4>
                  <span className="text-xs font-mono tabular-nums text-red-700 dark:text-red-400 font-semibold">
                    {GLOBAL_EXPOSURE_STATS.totalExposedHosts.toLocaleString()} Exposed Hosts Worldwide
                  </span>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
                  {GLOBAL_EXPOSURE_STATS.regions.map((r) => (
                    <span key={r.country}>
                      {r.country}: {r.instances.toLocaleString()}
                    </span>
                  ))}
                </div>
                <ul className="mt-3 space-y-1 text-xs text-slate-600 dark:text-slate-400 list-disc pl-4">
                  {GLOBAL_EXPOSURE_STATS.incidents.map((inc) => (
                    <li key={inc}>{inc}</li>
                  ))}
                </ul>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 font-medium text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 px-6">CVE ID</th>
                      <th className="py-2.5 px-3 text-right">CVSS</th>
                      <th className="py-2.5 px-4">Attack Vector</th>
                      <th className="py-2.5 px-6">RewindAI-Dev Mitigation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {LEGACY_CVE_MATRIX.map((cve) => (
                      <tr key={cve.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-6 font-mono font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                          {cve.id}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-red-700 dark:text-red-400 whitespace-nowrap">
                          {cve.cvss}
                        </td>
                        <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">
                          {cve.vector}
                        </td>
                        <td className="py-2.5 px-6 text-emerald-800 dark:text-emerald-300">
                          {cve.rewindMitigation}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Section 8 Comparative Technical Architecture Matrix & Section 9 Four Mandatory Engineering Directives */}
          {activeBlueprint.includeDirectives && (
            <>
              <div className="border-b border-slate-200 dark:border-slate-800">
                <div className="px-6 py-4 bg-slate-50 dark:bg-slate-950/50 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-baseline justify-between gap-2">
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Section 8: Comparative Technical Architecture Matrix
                  </h4>
                  <span className="text-xs font-mono text-sky-700 dark:text-sky-400">
                    Kubernetes vs. Coolify vs. Next-Gen AI Execution Cell
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 font-medium text-slate-500 dark:text-slate-400">
                        <th className="py-2.5 px-5">Architectural Metric</th>
                        <th className="py-2.5 px-3">Kubernetes (k3s / k8s)</th>
                        <th className="py-2.5 px-3">Coolify / Legacy PaaS</th>
                        <th className="py-2.5 px-5 text-emerald-700 dark:text-emerald-400">
                          SKIES Execution Cell
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {COMPARATIVE_ARCHITECTURE_MATRIX.map((row) => (
                        <tr key={row.metric} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-2.5 px-5 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                            {row.metric}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">
                            {row.kubernetes}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">
                            {row.coolify}
                          </td>
                          <td className="py-2.5 px-5 font-medium text-emerald-800 dark:text-emerald-300">
                            {row.nextGen}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="p-6 border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Section 9: Four Mandatory Engineering Directives
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                  {ENGINEERING_DIRECTIVES.map((dir) => (
                    <div
                      key={dir.number}
                      className="p-4 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                    >
                      <div className="text-xs font-mono text-sky-700 dark:text-sky-400 font-semibold">
                        Directive {dir.number}
                      </div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
                        {dir.title}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                        {dir.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          <div className="px-6 py-3 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-mono text-slate-700 dark:text-slate-300">
              <FileCode2 className="w-4 h-4 text-slate-500" aria-hidden="true" />
              <span>{activeBlueprint.filename}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
              >
                {copiedId === activeBlueprint.id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    Copy Spec
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleDownloadSingleFile}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Save File
              </button>
            </div>
          </div>

          <pre className="p-6 text-xs font-mono leading-relaxed text-slate-800 dark:text-slate-200 bg-slate-50/50 dark:bg-slate-950/70 overflow-x-auto max-h-[540px]">
            <code>{activeBlueprint.code}</code>
          </pre>
        </article>
      </div>

      <ExportPreviewModal
        payload={exportPayload}
        onClose={() => setExportPayload(null)}
      />
    </div>
  );
}
