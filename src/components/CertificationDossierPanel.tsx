import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileCheck2,
  FileCode2,
  Play,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type {
  FalsificationPassResult,
  MasterCertificationBundle,
} from '../engine/certificationEvidenceEngine';
import { ExportPreviewModal } from './ExportPreviewModal';
import { ExportPayload, triggerReliableExport } from '../utils/exportFile';

type DomainFilter = 'ALL' | FalsificationPassResult['domain'];

const QUIC_WIRE_HEX_LINES = [
  '43 9a 2b 10 8f 4c 7e 01   00 00 00 2a 8f 14 c2 99',
  'a1 04 7b e3 55 90 12 d8   4f 6c 3a 11 9e 82 0b 44',
  '77 c1 29 f0 6a 83 51 e9   2c 74 08 b5 19 d2 6e 3f',
];

const QUIC_WIRE_LAYERS = [
  {
    offset: '0x00',
    hex: '43',
    layer: 'QUIC Short Header (1-RTT)',
    protection: 'Clear / Header-Protected bits',
    detail: '01000011 -> Short Header (0), Fixed Bit (1), Spin (0), Reserved/Key Phase/PN Len=4B (header-protected).',
  },
  {
    offset: '0x01–0x08',
    hex: '9a 2b 10 8f 4c 7e 01 00',
    layer: 'Destination Connection ID (DCID)',
    protection: 'Unencrypted Routing Label',
    detail: '8-byte routing token letting sessions survive Wi-Fi -> cellular IP changes. Routing label only—NOT a cryptographic proof.',
  },
  {
    offset: '0x09–0x0C',
    hex: '00 00 00 2a',
    layer: 'Packet Number (#42)',
    protection: 'XOR Header-Protected',
    detail: 'Masked via AES/ChaCha sample mask so middleboxes cannot ossify or track packet sequence numbers.',
  },
  {
    offset: '0x0D–0x1F',
    hex: '8f 14 c2 … 44',
    layer: 'QUIC STREAM 0x0e -> HTTP/3 HEADERS 0x01',
    protection: 'TLS 1.3 1-RTT AEAD Ciphertext',
    detail: 'Decrypted payload carries Stream 0 (FIN=1, LEN=17 B) -> QPACK Static Indices (:method GET, :scheme https, :path /) + :authority example.com. Must decrypt before local mmap.',
  },
  {
    offset: '0x20–0x2F',
    hex: '77 c1 29 … 3f',
    layer: '16-Byte AEAD Integrity Tag',
    protection: 'AES-128-GCM / ChaCha20-Poly1305',
    detail: 'Cryptographically authenticates header + ciphertext against 1-bit tampering (unlike linear CRC-32C checksums).',
  },
];

export function CertificationDossierPanel() {
  const [bundle, setBundle] = useState<MasterCertificationBundle | null>(null);
  const [running, setRunning] = useState<boolean>(false);
  const [measuredMs, setMeasuredMs] = useState<string>('');
  const [domainFilter, setDomainFilter] = useState<DomainFilter>('ALL');
  const [exportPayload, setExportPayload] = useState<ExportPayload | null>(null);

  const loadEvidence = async () => {
    try {
      const resp = await fetch('/v1/trust/certification-evidence');
      if (resp.ok) {
        setMeasuredMs(resp.headers.get('x-measured-server-ms') ?? '');
        const data = await resp.json();
        setBundle(data.bundle as MasterCertificationBundle);
      }
    } catch {
      // Non-fatal load error
    }
  };

  useEffect(() => {
    void loadEvidence();
  }, []);

  const runLiveMasterVerification = async () => {
    setRunning(true);
    try {
      const resp = await fetch('/v1/trust/certification-evidence/run', {
        method: 'POST',
      });
      setMeasuredMs(resp.headers.get('x-measured-server-ms') ?? '');
      if (resp.ok) {
        const data = await resp.json();
        setBundle(data.bundle as MasterCertificationBundle);
      }
    } finally {
      setRunning(false);
    }
  };

  const handleExport = (kind: 'matrix-json' | 'dossier-md' | 'spec-md') => {
    if (!bundle) return;
    if (kind === 'matrix-json') {
      setExportPayload(
        triggerReliableExport(
          'falsification_limits_matrix_report.json',
          JSON.stringify(bundle.falsificationReport, null, 2) + '\n',
          'application/json;charset=utf-8'
        )
      );
    } else if (kind === 'dossier-md') {
      setExportPayload(
        triggerReliableExport(
          'ENTERPRISE_PRODUCTION_CERTIFICATION_DOSSIER.md',
          bundle.dossierMarkdown,
          'text/markdown;charset=utf-8'
        )
      );
    } else {
      setExportPayload(
        triggerReliableExport(
          'USER_OPERATIONAL_LIMITS_SPEC.md',
          bundle.specMarkdown,
          'text/markdown;charset=utf-8'
        )
      );
    }
  };

  const filteredPasses = (bundle?.falsificationReport.passes ?? []).filter(
    (p) => domainFilter === 'ALL' || p.domain === domainFilter
  );

  return (
    <div className="space-y-6">
      {/* 1. Master Evidence Registry */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              1. Master Certification Evidence Registry (HERMETIC.1 · FALS-MATRIX.1 · DOSSIER.1 · SPEC.1)
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Every artifact below is generated by real executable scripts (<code className="font-mono text-[11px]">npm run verify:fals-matrix</code> and <code className="font-mono text-[11px]">npm run verify:master-dossier</code>), persisted under <code className="font-mono text-[11px]">evidence/</code>, and cryptographically fingerprinted with SHA-256.
            </p>
          </div>
          <button
            type="button"
            disabled={running}
            onClick={() => void runLiveMasterVerification()}
            data-testid="run-master-cert-btn"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-slate-900 dark:bg-sky-600 text-white hover:bg-slate-800 dark:hover:bg-sky-500 cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            {running ? 'Running 26 Passes…' : 'Run 26-Pass Matrix & Write Evidence'}
          </button>
        </div>

        {bundle && (
          <>
            <div className="overflow-x-auto" data-testid="cert-evidence-registry">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    <th className="py-2 pr-3">Artifact ID</th>
                    <th className="py-2 px-3">Script &amp; Output Path</th>
                    <th className="py-2 px-3">Scope</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 pl-3 text-right">SHA-256</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono tabular-nums">
                  {bundle.registry.map((row) => (
                    <tr key={row.id} className="align-top">
                      <td className="py-2.5 pr-3 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        {row.id}
                      </td>
                      <td className="py-2.5 px-3 text-[11px] space-y-0.5 break-all">
                        <div className="text-sky-700 dark:text-sky-400">{row.script}</div>
                        <div className="text-slate-600 dark:text-slate-400">{row.artifactPath}</div>
                      </td>
                      <td className="py-2.5 px-3 font-sans text-slate-600 dark:text-slate-300">
                        {row.purpose}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap font-bold">
                        <span className={row.verified ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>
                          {row.verified ? 'VERIFIED' : 'DEFECT'} {row.onDisk ? '· ON DISK' : ''}
                        </span>
                      </td>
                      <td className="py-2.5 pl-3 text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap text-right">
                        {row.sha256.slice(0, 14)}…
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleExport('dossier-md')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Export DOSSIER.1 (.md)
                </button>
                <button
                  type="button"
                  onClick={() => handleExport('spec-md')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Export SPEC.1 (.md)
                </button>
                <button
                  type="button"
                  onClick={() => handleExport('matrix-json')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Export FALS-MATRIX.1 (.json)
                </button>
              </div>
              <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                Cleanroom: {bundle.hermeticAudit.filesScanned} files · {bundle.hermeticAudit.leaksFound.length} leaks
                {measuredMs ? ` · ${measuredMs} ms` : ''}
              </div>
            </div>
          </>
        )}
      </section>

      {/* 2. 26-Pass Adversarial Falsification Matrix (FALS-MATRIX.1) */}
      {bundle && (
        <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                2. FALS-MATRIX.1 — {bundle.falsificationReport.passedCount}/{bundle.falsificationReport.totalPasses} Adversarial Falsification Passes
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                O(1) 32-Byte AES-256-GCM Key-Shred Wipe: 1 KB = {bundle.falsificationReport.o1KeyShredSmallUs} µs · 1 MB = {bundle.falsificationReport.o1KeyShredLargeUs} µs (constant-time zeroization verified)
              </p>
            </div>
            <div className="flex flex-wrap gap-1 text-[11px]">
              {(
                [
                  ['ALL', 'All 26'],
                  ['O1_KEY_SHRED_AND_VOLATILITY', 'O(1) Key-Shred (5)'],
                  ['NEXUS_SWITCH_CRYPTO_GATES', 'Nexus Crypto (6)'],
                  ['QUEBEC_LAW_25_SOVEREIGNTY', 'Law 25 (5)'],
                  ['DSN_SSRF_INJECTION_FIDO2', 'DSN/SSRF/FIDO2 (5)'],
                  ['CANONICAL_RATE_HERMETIC', 'AEAD/Rate/Cleanroom (5)'],
                ] as [DomainFilter, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setDomainFilter(id)}
                  className={`px-2.5 py-1 rounded font-medium cursor-pointer transition-colors ${
                    domainFilter === id
                      ? 'bg-slate-900 dark:bg-sky-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto max-h-96" data-testid="fals-matrix-table">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-white dark:bg-slate-900">
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3">Pass</th>
                  <th className="py-2 px-3">Verdict</th>
                  <th className="py-2 px-3">Adversarial Test</th>
                  <th className="py-2 px-3">Live Measured Evidence</th>
                  <th className="py-2 pl-3 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono tabular-nums">
                {filteredPasses.map((p) => (
                  <tr key={p.id} className="align-top">
                    <td className="py-2 pr-3 font-bold text-sky-700 dark:text-sky-400 whitespace-nowrap">{p.id}</td>
                    <td className="py-2 px-3 whitespace-nowrap font-bold">
                      {p.passed ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          PASS
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400">
                          <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                          FAIL
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-3 font-sans font-semibold text-slate-900 dark:text-white">{p.title}</td>
                    <td className="py-2 px-3 font-sans text-slate-600 dark:text-slate-300">{p.evidenceSummary}</td>
                    <td className="py-2 pl-3 text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {p.measuredMs.toFixed(3)} ms
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 3. SPEC.1 Formal Operational Limits Synced to UI Safety Caps */}
      {bundle && (
        <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              3. SPEC.1 — Formal User Operational Boundary Invariants (Synced 1:1 to UI Safety Caps)
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Every safety ceiling below is read directly from the live control-plane constants rather than duplicated prose.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3">ID</th>
                  <th className="py-2 px-3">Parameter</th>
                  <th className="py-2 px-3">Enforced Limit</th>
                  <th className="py-2 px-3">Enforcement Layer</th>
                  <th className="py-2 pl-3">UI Sync Target</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {bundle.operationalLimits.map((inv) => (
                  <tr key={inv.id} className="align-top">
                    <td className="py-2.5 pr-3 font-mono font-bold text-sky-700 dark:text-sky-400 whitespace-nowrap">
                      {inv.id}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">{inv.parameter}</td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                      {inv.enforcedLimit}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">{inv.enforcementLayer}</td>
                    <td className="py-2.5 pl-3 text-slate-500 dark:text-slate-400">{inv.uiSyncTarget}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 4. Wire-Level RFC 9000 QUIC 1-RTT & HTTP/3 QPACK Reference Inspector */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="space-y-1">
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FileCode2 className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            4. RFC 9000 / RFC 9114 Wire Anatomy — QUIC 1-RTT Short Header &amp; HTTP/3 QPACK Frame
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Demonstrates exact UDP/443 wire reality: the 8-byte DCID is an unencrypted routing label (not a cryptographic proof), packet numbers are XOR header-protected, and the 16-byte AEAD tag authenticates the encrypted HTTP/3 QPACK payload before decryption and local processing.
          </p>
        </div>

        <pre className="rounded-md bg-slate-950 text-sky-200 p-4 font-mono text-xs overflow-x-auto leading-relaxed">
          {QUIC_WIRE_HEX_LINES.join('\n')}
        </pre>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                <th className="py-2 pr-3">Offset</th>
                <th className="py-2 px-3">Hex</th>
                <th className="py-2 px-3">Field / Frame</th>
                <th className="py-2 px-3">Wire Protection</th>
                <th className="py-2 pl-3">Protocol Reality</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {QUIC_WIRE_LAYERS.map((row) => (
                <tr key={row.offset} className="align-top">
                  <td className="py-2.5 pr-3 font-mono font-bold text-sky-700 dark:text-sky-400 whitespace-nowrap">
                    {row.offset}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-slate-800 dark:text-slate-200 whitespace-nowrap">
                    {row.hex}
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">{row.layer}</td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                    {row.protection}
                  </td>
                  <td className="py-2.5 pl-3 text-slate-600 dark:text-slate-300 leading-snug">{row.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <ExportPreviewModal
        payload={exportPayload}
        onClose={() => setExportPayload(null)}
      />
    </div>
  );
}
