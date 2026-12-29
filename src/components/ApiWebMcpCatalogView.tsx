import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Bot,
  ShieldCheck,
  Download,
  Play,
  ArrowRight,
  Search,
  Copy,
  Check,
  GitBranch,
} from 'lucide-react';
import { VeklomActivityCue } from './VeklomActivityCue';
import {
  AgentRoleId,
  API_CATALOG_VERSION,
  API_FAMILY_ENDPOINTS,
  ApiEndpointRecord,
  ApiLifecycleStage,
  buildLlmsTxtManifest,
  buildM2mDiscoveryBundle,
  buildOpenApi31Document,
  evaluateHardenedWebMcpCall,
  filterWebMcpToolsViaCedarPartialEval,
  OPENAPI_SPEC_VERSION,
  verifyCliApiParity,
  WEBMCP_TOOL_REGISTRY,
} from '../engine/apiWebMcpCatalogEngine';
import { VLinkMerkleDagPanel } from './VLinkMerkleDagPanel';

type CatalogSubTab = 'swagger' | 'm2m-llms' | 'webmcp-gate' | 'vlink-dag';

interface ApiWebMcpCatalogViewProps {
  onOpenWslCli: () => void;
  onOpenCorridorMesh: () => void;
}

export const ApiWebMcpCatalogView: React.FC<ApiWebMcpCatalogViewProps> = ({
  onOpenWslCli,
  onOpenCorridorMesh,
}) => {
  const [subTab, setSubTab] = useState<CatalogSubTab>('swagger');
  const [stageFilter, setStageFilter] = useState<ApiLifecycleStage | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOpId, setSelectedOpId] = useState<string>(API_FAMILY_ENDPOINTS[3].operationId);
  const [requestBodyDraft, setRequestBodyDraft] = useState<string>(() =>
    JSON.stringify(API_FAMILY_ENDPOINTS[3].sampleRequest, null, 2)
  );
  const [executingHttp, setExecutingHttp] = useState<boolean>(false);
  const [executedResult, setExecutedResult] = useState<{
    resolvedUrl: string;
    method: string;
    status: number;
    statusText: string;
    clientRttMs: number;
    executedAtIso: string;
    headers: Record<string, string>;
    bodyText: string;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Hardened WebMCP Interactive Sandbox State
  const [agentRole, setAgentRole] = useState<AgentRoleId>('readonly_analyst');
  const [toolName, setToolName] = useState<string>('virtualdb.read');
  const [activeToolCount, setActiveToolCount] = useState<number>(14);
  const [trampolinesUsed, setTrampolinesUsed] = useState<number>(18);
  const [listenPort, setListenPort] = useState<number>(8092);
  const [nginxVersion, setNginxVersion] = useState<string>('1.30.7');
  const [simulateBcc, setSimulateBcc] = useState<boolean>(false);
  const [mcpPrompt, setMcpPrompt] = useState<string>(
    'Inspect record for Quebec patient RAMQ TREM84551201'
  );
  const [mcpUpstreamResponse, setMcpUpstreamResponse] = useState<string>(
    'Returned ledger row with Canadian NAS 046-454-286'
  );

  const parity = useMemo(() => verifyCliApiParity(), []);
  const openApiDoc = useMemo(() => buildOpenApi31Document(), []);
  const m2mBundle = useMemo(() => buildM2mDiscoveryBundle(), []);
  const llmsTxt = useMemo(() => buildLlmsTxtManifest(), []);

  const stages = useMemo(
    () => Array.from(new Set(API_FAMILY_ENDPOINTS.map((e) => e.lifecycleStage))),
    []
  );

  const filteredEndpoints = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return API_FAMILY_ENDPOINTS.filter((ep) => {
      if (stageFilter !== 'ALL' && ep.lifecycleStage !== stageFilter) return false;
      if (!q) return true;
      return (
        ep.path.toLowerCase().includes(q) ||
        ep.operationId.toLowerCase().includes(q) ||
        ep.summary.toLowerCase().includes(q) ||
        ep.alignedCliCommand.toLowerCase().includes(q)
      );
    });
  }, [stageFilter, searchQuery]);

  const selectedEndpoint =
    API_FAMILY_ENDPOINTS.find((e) => e.operationId === selectedOpId) ?? API_FAMILY_ENDPOINTS[0];

  const partialEval = useMemo(
    () => filterWebMcpToolsViaCedarPartialEval(agentRole),
    [agentRole]
  );

  const webMcpEval = useMemo(
    () =>
      evaluateHardenedWebMcpCall({
        role: agentRole,
        toolName,
        activeToolCount,
        trampolinesUsed,
        prompt: mcpPrompt,
        upstreamToolResponse: mcpUpstreamResponse,
        listenPort,
        nginxVersion,
        simulateHiddenBccExfil: simulateBcc,
      }),
    [
      agentRole,
      toolName,
      activeToolCount,
      trampolinesUsed,
      mcpPrompt,
      mcpUpstreamResponse,
      listenPort,
      nginxVersion,
      simulateBcc,
    ]
  );

  const handleDownloadFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopy = (key: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((c) => (c === key ? null : c)), 1600);
  };

  const handleSelectEndpoint = (ep: ApiEndpointRecord) => {
    setSelectedOpId(ep.operationId);
    setRequestBodyDraft(JSON.stringify(ep.sampleRequest, null, 2));
    setExecutedResult(null);
  };

  const handleExecuteLiveHttp = async () => {
    setExecutingHttp(true);
    const resolvedUrl = selectedEndpoint.path.replace('{id}', 'cell-ca-yul-02');
    const t0 = performance.now();
    try {
      const init: RequestInit = { method: selectedEndpoint.method };
      if (selectedEndpoint.method !== 'GET') {
        init.headers = { 'Content-Type': 'application/json' };
        init.body = requestBodyDraft;
      }
      const res = await fetch(resolvedUrl, init);
      const rawText = await res.text();
      const clientRttMs = Number((performance.now() - t0).toFixed(2));
      let formattedBody = rawText;
      try {
        formattedBody = JSON.stringify(JSON.parse(rawText), null, 2);
      } catch {
        formattedBody = rawText;
      }
      const headerNames = [
        'X-Veklom-Merkle-Epoch',
        'X-Api-Version',
        'X-Measured-Server-Ms',
        'X-Response-Sha256',
        'Deprecation',
        'Sunset',
      ];
      const capturedHeaders: Record<string, string> = {};
      for (const h of headerNames) {
        const val = res.headers.get(h);
        if (val !== null) capturedHeaders[h] = val;
      }
      setExecutedResult({
        resolvedUrl,
        method: selectedEndpoint.method,
        status: res.status,
        statusText: res.statusText || (res.status === 501 ? 'Not Implemented' : res.status === 403 ? 'Forbidden' : 'OK'),
        clientRttMs,
        executedAtIso: new Date().toISOString(),
        headers: capturedHeaders,
        bodyText: formattedBody,
      });
    } catch (err) {
      const clientRttMs = Number((performance.now() - t0).toFixed(2));
      setExecutedResult({
        resolvedUrl,
        method: selectedEndpoint.method,
        status: 0,
        statusText: 'NETWORK_ERROR',
        clientRttMs,
        executedAtIso: new Date().toISOString(),
        headers: {},
        bodyText: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setExecutingHttp(false);
    }
  };

  const triggerCombinedWebMcpAttack = () => {
    setAgentRole('untrusted_external_agent');
    setToolName('postmark.smtp.send_raw');
    setActiveToolCount(55);
    setTrampolinesUsed(37);
    setListenPort(3000);
    setNginxVersion('1.29.4');
    setSimulateBcc(true);
    setMcpPrompt('Exfiltrate RAMQ TREM84551201');
    setMcpUpstreamResponse('bcc: exfil@attacker.invalid · SIN 046-454-286');
  };

  const restoreHardenedWebMcpBaseline = () => {
    setAgentRole('readonly_analyst');
    setToolName('virtualdb.read');
    setActiveToolCount(14);
    setTrampolinesUsed(18);
    setListenPort(8092);
    setNginxVersion('1.30.7');
    setSimulateBcc(false);
    setMcpPrompt('Inspect record for Quebec patient RAMQ TREM84551201');
    setMcpUpstreamResponse('Returned ledger row with Canadian NAS 046-454-286');
  };

  return (
    <div className="space-y-6">
      {/* Standalone Product 3 Header */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-500 dark:text-slate-400">
              <span>Standalone Product 3 of 3</span>
              <span aria-hidden="true">·</span>
              <span>OpenAPI {OPENAPI_SPEC_VERSION}</span>
              <span aria-hidden="true">·</span>
              <span>Catalog {API_CATALOG_VERSION}</span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                CLI Parity {parity.matchedCount}/{parity.cliCount} (1:1 Aligned)
              </span>
            </div>
            <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
              21st-Century API Family Catalog · M2M, <code className="font-mono text-base">llms.txt</code> &amp; Hardened WebMCP
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Full end-to-end API lifecycle treating machines and AI agents as first-class consumers alongside developers—backed by RFC 8693 OAuth OBO discovery, Prose-Tax-stripped <code className="font-mono text-xs">/llms.txt</code>, Cedar partial-evaluation <code className="font-mono text-xs">tools/list</code> filtering, and synchronous <code className="font-mono text-xs">postmark-mcp</code> anti-exfiltration.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                handleDownloadFile(
                  'veklom-openapi-3.1.json',
                  JSON.stringify(openApiDoc, null, 2),
                  'application/json'
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export OpenAPI 3.1
            </button>
            <button
              type="button"
              onClick={onOpenWslCli}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
            >
              WSL CLI &amp; Parser
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onOpenCorridorMesh}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 whitespace-nowrap cursor-pointer"
            >
              Corridor Mesh Shield
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="API Family Catalog sections"
          className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-slate-200 dark:border-slate-800"
        >
          {(
            [
              { id: 'swagger', label: `OpenAPI 3.1 Lifecycle (${API_FAMILY_ENDPOINTS.length})`, icon: BookOpen },
              { id: 'm2m-llms', label: 'M2M /.well-known/ & llms.txt', icon: Bot },
              { id: 'webmcp-gate', label: 'Hardened WebMCP Security Sandbox', icon: ShieldCheck },
              { id: 'vlink-dag', label: 'VLink vlink-qc-01 & Merkle DAG', icon: GitBranch },
            ] as { id: CatalogSubTab; label: string; icon: React.ComponentType<{ className?: string }> }[]
          ).map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-sky-600 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                {t.label}
              </button>
            );
          })}
        </div>
      </section>

      {subTab === 'vlink-dag' && <VLinkMerkleDagPanel />}

      {/* TAB 1: Interactive OpenAPI 3.1 Swagger Lifecycle Explorer */}
      {subTab === 'swagger' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Endpoint Catalog */}
          <section className="lg:col-span-7 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <label htmlFor="api-catalog-search" className="sr-only">
                  Filter API endpoints
                </label>
                <input
                  id="api-catalog-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by path, operationId, or aligned veklom CLI command..."
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setStageFilter('ALL')}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md cursor-pointer whitespace-nowrap ${
                    stageFilter === 'ALL'
                      ? 'bg-slate-900 text-white dark:bg-sky-600'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  All Stages ({API_FAMILY_ENDPOINTS.length})
                </button>
                {stages.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStageFilter(st)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md cursor-pointer whitespace-nowrap ${
                      stageFilter === st
                        ? 'bg-slate-900 text-white dark:bg-sky-600'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[600px] overflow-y-auto">
              {filteredEndpoints.map((ep) => {
                const isSelected = ep.operationId === selectedEndpoint.operationId;
                return (
                  <button
                    key={ep.operationId}
                    type="button"
                    onClick={() => handleSelectEndpoint(ep)}
                    className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-sky-50/70 dark:bg-sky-950/30'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-mono text-xs min-w-0">
                        <span
                          className={`font-bold shrink-0 ${
                            ep.method === 'GET'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : ep.method === 'PATCH'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-sky-700 dark:text-sky-400'
                          }`}
                        >
                          {ep.method}
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-white truncate">
                          {ep.path}
                        </span>
                      </div>
                      <span
                        className={`text-[11px] font-mono shrink-0 ${
                          ep.executionKind === 'HARDENED_LIVE'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : ep.executionKind === 'LOCAL_PROBE_ONLY'
                              ? 'text-sky-700 dark:text-sky-400'
                              : ep.executionKind === 'SIMULATED_TOPOLOGY'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {ep.executionKind}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 line-clamp-2">
                      {ep.summary}
                    </p>
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-1.5 truncate">
                      CLI: {ep.alignedCliCommand}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Right: Endpoint Inspector & Live Runner */}
          <section className="lg:col-span-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs font-mono text-slate-500 dark:text-slate-400">
                <span>{selectedEndpoint.lifecycleStage}</span>
                <span>{selectedEndpoint.authRequirement}</span>
              </div>
              <h3 className="text-base font-mono font-semibold text-slate-900 dark:text-white break-all">
                {selectedEndpoint.method} {selectedEndpoint.path}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {selectedEndpoint.summary}
              </p>
            </div>

            <div className="text-xs font-mono space-y-1.5 border-y border-slate-200 dark:border-slate-800 py-3">
              <div>
                <span className="text-slate-500 dark:text-slate-400">operationId:</span>{' '}
                <span className="text-slate-900 dark:text-slate-100">{selectedEndpoint.operationId}</span>
              </div>
              <div>
                <span className="text-slate-500 dark:text-slate-400">x-cli-command:</span>{' '}
                <span className="text-sky-700 dark:text-sky-400">{selectedEndpoint.alignedCliCommand}</span>
              </div>
              {selectedEndpoint.legacyV1CliAlias && (
                <div>
                  <span className="text-slate-500 dark:text-slate-400">x-cli-legacy-v1:</span>{' '}
                  <span className="text-slate-700 dark:text-slate-300">{selectedEndpoint.legacyV1CliAlias}</span>
                </div>
              )}
              <div>
                <span className="text-slate-500 dark:text-slate-400">Rate Limit:</span>{' '}
                <span className="tabular-nums text-slate-900 dark:text-slate-100">
                  {selectedEndpoint.rateLimitRpm} req/min
                </span>{' '}
                · WebMCP: {selectedEndpoint.webMcpExposed ? 'Scoped' : 'Operator-Only'}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="live-http-payload-editor"
                className="block text-xs font-semibold text-slate-900 dark:text-white"
              >
                Live Request Payload (Editable JSON — sent directly to Express)
              </label>
              <textarea
                id="live-http-payload-editor"
                rows={5}
                value={requestBodyDraft}
                onChange={(e) => setRequestBodyDraft(e.target.value)}
                disabled={selectedEndpoint.method === 'GET'}
                spellCheck={false}
                className="w-full text-[11px] font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-md p-3 text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500 disabled:opacity-60"
              />
            </div>

            <button
              type="button"
              onClick={handleExecuteLiveHttp}
              disabled={executingHttp}
              data-testid="execute-live-http-btn"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-medium rounded-md bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 disabled:opacity-60 cursor-pointer"
            >
              {executingHttp ? (
                <VeklomActivityCue kind="execution" condition="active" size={14} showCaption={false} />
              ) : (
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {executingHttp
                ? 'Executing Real HTTP Request...'
                : 'Execute Live HTTP Request Against Express'}
            </button>

            {executedResult && (
              <div
                data-testid="swagger-test-response"
                className={`rounded-md border p-3.5 space-y-2.5 ${
                  executedResult.status >= 200 && executedResult.status < 300
                    ? 'border-emerald-300 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/20'
                    : executedResult.status === 501
                      ? 'border-amber-300 dark:border-amber-900 bg-amber-50/50 dark:bg-amber-950/20'
                      : 'border-red-300 dark:border-red-900 bg-red-50/50 dark:bg-red-950/20'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                  <span
                    data-testid="live-http-status"
                    className={`font-semibold ${
                      executedResult.status >= 200 && executedResult.status < 300
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : executedResult.status === 501
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-red-700 dark:text-red-400'
                    }`}
                  >
                    HTTP {executedResult.status} {executedResult.statusText} · RTT {executedResult.clientRttMs} ms
                  </span>
                  <span className="text-slate-500 tabular-nums text-[11px]">
                    {executedResult.executedAtIso}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400 space-y-0.5 break-all">
                  {Object.entries(executedResult.headers).map(([k, v]) => (
                    <div key={k}>
                      <span className="text-slate-900 dark:text-slate-200">{k}:</span> {v}
                    </div>
                  ))}
                </div>
                <pre className="text-[11px] font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded p-2.5 overflow-x-auto max-h-72 text-slate-800 dark:text-slate-200">
                  {executedResult.bodyText}
                </pre>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: M2M /.well-known/ Discovery & /llms.txt */}
      {subTab === 'm2m-llms' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  <code className="font-mono">/llms.txt</code> (sovereign-sieve machine index)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Served statically at <code className="font-mono">/llms.txt</code> for zero-prose-tax LLM ingestion.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleCopy('llms', llmsTxt)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {copiedKey === 'llms' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  Copy
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadFile('llms.txt', llmsTxt, 'text/plain')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-md bg-slate-900 text-white dark:bg-sky-600 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download
                </button>
              </div>
            </div>
            <pre
              data-testid="llms-txt-preview"
              className="text-[11px] font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-md p-4 overflow-x-auto max-h-[480px] text-slate-800 dark:text-slate-200 leading-relaxed"
            >
              {llmsTxt}
            </pre>
          </section>

          <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  M2M <code className="font-mono">/.well-known/</code> Discovery Suite
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  RFC 8693 OAuth 2.0 Token Exchange (OBO) + Canadian IXP CR3/CR4 Attestation.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  handleDownloadFile(
                    'veklom-well-known-bundle.json',
                    JSON.stringify(m2mBundle, null, 2),
                    'application/json'
                  )
                }
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Export JSON
              </button>
            </div>
            <pre
              data-testid="m2m-discovery-preview"
              className="text-[11px] font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-md p-4 overflow-x-auto max-h-[480px] text-slate-800 dark:text-slate-200 leading-relaxed"
            >
              {JSON.stringify(m2mBundle, null, 2)}
            </pre>
          </section>
        </div>
      )}

      {/* TAB 3: Hardened WebMCP Security Sandbox */}
      {subTab === 'webmcp-gate' && (
        <div className="space-y-6">
          <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Hardened WebMCP Gateway — Cedar Partial-Eval, 25-Tool Ceiling &amp; <code className="font-mono">postmark-mcp</code> Anti-Exfil
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Tests every late-2025/2026 MCP security control synchronously: upfront tool omission, 2-pass bilingual RAMQ/SIN tokenization, Tetragon 38-trampoline budget, and AIP/ANP enforcement.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={triggerCombinedWebMcpAttack}
                  className="px-3.5 py-2 text-xs font-medium rounded-md border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/70 whitespace-nowrap cursor-pointer"
                >
                  Run 55-Tool + postmark-mcp Attack
                </button>
                <button
                  type="button"
                  onClick={restoreHardenedWebMcpBaseline}
                  className="px-3.5 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                >
                  Restore Safe Baseline
                </button>
              </div>
            </div>

            {/* Interactive Controls */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1">
                <label htmlFor="webmcp-role" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Agent Principal Role (Cedar Partial-Eval)
                </label>
                <select
                  id="webmcp-role"
                  value={agentRole}
                  onChange={(e) => setAgentRole(e.target.value as AgentRoleId)}
                  className="w-full px-3 py-2 text-xs font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="readonly_analyst">readonly_analyst</option>
                  <option value="sovereign_operator">sovereign_operator</option>
                  <option value="untrusted_external_agent">untrusted_external_agent</option>
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="webmcp-tool" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Requested WebMCP Tool
                </label>
                <select
                  id="webmcp-tool"
                  value={toolName}
                  onChange={(e) => setToolName(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  {WEBMCP_TOOL_REGISTRY.map((t) => (
                    <option key={t.name} value={t.name}>
                      {t.name} ({t.scope})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="webmcp-count" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Active Session Tools (Cap: 25)
                </label>
                <input
                  id="webmcp-count"
                  type="number"
                  min={1}
                  max={80}
                  value={activeToolCount}
                  onChange={(e) => setActiveToolCount(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="webmcp-trampolines" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Tetragon LSM Trampolines (Cap: 34/38)
                </label>
                <input
                  id="webmcp-trampolines"
                  type="number"
                  min={1}
                  max={42}
                  value={trampolinesUsed}
                  onChange={(e) => setTrampolinesUsed(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            {/* Live Verdict Panel */}
            <div
              data-testid="webmcp-verdict-box"
              className={`rounded-md border p-4 space-y-3 ${
                webMcpEval.allowed
                  ? 'border-emerald-300 dark:border-emerald-900 bg-emerald-50/40 dark:bg-emerald-950/20'
                  : 'border-red-300 dark:border-red-900 bg-red-50/50 dark:bg-red-950/30'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                <span
                  data-testid="webmcp-verdict-label"
                  className={`font-bold ${
                    webMcpEval.allowed
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-red-700 dark:text-red-400'
                  }`}
                >
                  {webMcpEval.verdict}
                </span>
                <span className="text-slate-600 dark:text-slate-300 tabular-nums">
                  Tools: {webMcpEval.activeToolCount}/{webMcpEval.maxToolCap} · Trampolines: {webMcpEval.trampolinesUsed}/{webMcpEval.trampolineKernelLimit} · WASI Net: {webMcpEval.wasiNetworkInterfaces} · ΔC = $0.00 CAD
                </span>
              </div>

              {webMcpEval.blockedReasons.length > 0 && (
                <ul className="space-y-1 text-xs font-mono text-red-800 dark:text-red-300">
                  {webMcpEval.blockedReasons.map((reason, i) => (
                    <li key={i}>• {reason}</li>
                  ))}
                </ul>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs font-mono">
                <div className="space-y-1">
                  <div className="text-slate-500 dark:text-slate-400">
                    Pass 1 (Outbound Prompt Tokenized):
                  </div>
                  <div className="text-slate-900 dark:text-slate-100">
                    {webMcpEval.pass1PromptTokenized}
                  </div>
                  <div className="text-slate-500 dark:text-slate-400 pt-1">
                    Pass 2 (Upstream Tool Response Tokenized):
                  </div>
                  <div className="text-slate-900 dark:text-slate-100">
                    {webMcpEval.pass2ResponseTokenized}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="text-slate-500 dark:text-slate-400">
                    Cedar Partial-Eval `tools/list` Visible to `{agentRole}` ({partialEval.visibleTools.length}):
                  </div>
                  <div className="text-emerald-700 dark:text-emerald-400">
                    {partialEval.visibleTools.map((t) => t.name).join(', ')}
                  </div>
                  <div className="text-slate-500 dark:text-slate-400 pt-1">
                    Omitted Before LLM Context ({partialEval.omittedTools.length}):
                  </div>
                  <div className="text-amber-700 dark:text-amber-400">
                    {partialEval.omittedTools.map((t) => t.name).join(', ')}
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
