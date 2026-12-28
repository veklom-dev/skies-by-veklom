import React, { useState, useEffect } from 'react';
import {
  Code,
  Terminal,
  Send,
  Copy,
  Check,
  Download,
  ExternalLink,
  ShieldCheck,
  Layers,
  Database,
  Lock,
  Zap,
  CheckCircle2,
  AlertTriangle,
  FileCode,
  QrCode,
  Cpu
} from 'lucide-react';
import { FIREWALL_CONTRACT_BASE } from '../utils/consequenceEngine';

type EndpointId = 'vql' | 'spend-gate' | 'vchip' | 'firewall-status' | 'firewall-replay' | 'openapi';
type CodeLanguage = 'curl' | 'javascript' | 'python';

interface EndpointConfig {
  id: EndpointId;
  name: string;
  method: 'GET' | 'POST';
  path: string;
  tag: string;
  description: string;
  presets?: { label: string; body: any }[];
  defaultBody?: any;
}

const ENDPOINTS: EndpointConfig[] = [
  {
    id: 'vql',
    name: 'Execute vQL Query',
    method: 'POST',
    path: '/api/vql/query',
    tag: 'vQL',
    description: 'Execute VirtualDB query language against off-chain Merkle memory trees. Computes dual-state receipts and inclusion proofs.',
    defaultBody: {
      query: "SELECT * FROM state_capsules WHERE monotonic_epoch >= 104",
      verifyMerkleProof: true,
      callerIdentity: "node_earth_ds_veklom"
    },
    presets: [
      {
        label: 'SELECT State Capsules',
        body: {
          query: "SELECT * FROM state_capsules WHERE monotonic_epoch >= 104",
          verifyMerkleProof: true,
          callerIdentity: "node_earth_ds_veklom"
        }
      },
      {
        label: 'INSERT Consequence Record',
        body: {
          query: "INSERT INTO consequence_ledger (operation, delta_c, recipient) VALUES ('ESCROW_RELEASE', 1, '0x1Aed68edafC24cc936cFabEcF88012CdF5DA0601')",
          verifyMerkleProof: true,
          callerIdentity: "operator_admin_01"
        }
      },
      {
        label: 'EXPLAIN Invariant Theorem',
        body: {
          query: "EXPLAIN INVARIANT AntiReplayFencing",
          verifyMerkleProof: false
        }
      }
    ]
  },
  {
    id: 'spend-gate',
    name: 'Evaluate Spend Gate',
    method: 'POST',
    path: '/api/spend-gate/evaluate',
    tag: 'SpendGate',
    description: 'Evaluate ERC-7579 session spend against VeklomAuthorityGate.sol on Base L2. Enforces 0.01 ETH ceiling and CallPolicy allowlist.',
    defaultBody: {
      sessionKey: "0x7e44a91b2c8f0019e9841bbcefa04218903c719a",
      targetContract: "0x1Aed68edafC24cc936cFabEcF88012CdF5DA0601",
      functionSelector: "0x3b0a85bd",
      requestedAmountEth: 0.002,
      settlementToken: "USDC",
      tokenAmountUsdc: 5.00,
      monotonicEpoch: 1048590,
      leaseDurationSec: 3600
    },
    presets: [
      {
        label: 'Compliant Spend (0.002 ETH)',
        body: {
          sessionKey: "0x7e44a91b2c8f0019e9841bbcefa04218903c719a",
          targetContract: "0x1Aed68edafC24cc936cFabEcF88012CdF5DA0601",
          functionSelector: "0x3b0a85bd",
          requestedAmountEth: 0.002,
          settlementToken: "USDC",
          tokenAmountUsdc: 5.00,
          monotonicEpoch: 1048590,
          leaseDurationSec: 3600
        }
      },
      {
        label: 'Ceiling Exceeded (0.05 ETH -> 402 x402)',
        body: {
          sessionKey: "0x7e44a91b2c8f0019e9841bbcefa04218903c719a",
          targetContract: "0x1Aed68edafC24cc936cFabEcF88012CdF5DA0601",
          functionSelector: "0x3b0a85bd",
          requestedAmountEth: 0.05,
          settlementToken: "USDC",
          tokenAmountUsdc: 120.00,
          monotonicEpoch: 1048590,
          leaseDurationSec: 3600
        }
      },
      {
        label: 'Disallowed Target Address (403)',
        body: {
          sessionKey: "0x7e44a91b2c8f0019e9841bbcefa04218903c719a",
          targetContract: "0x9999999999999999999999999999999999999999",
          functionSelector: "0x3b0a85bd",
          requestedAmountEth: 0.001,
          settlementToken: "USDC",
          tokenAmountUsdc: 2.50,
          monotonicEpoch: 1048590,
          leaseDurationSec: 3600
        }
      }
    ]
  },
  {
    id: 'vchip',
    name: 'Verify vChip Capsule',
    method: 'POST',
    path: '/api/vchip/verify',
    tag: 'vChip',
    description: 'Verify 17×17 optical chromatic M4 matrix payload (289 modules, 82 functional, 207 data nibbles) and SHA-256 state root anchor.',
    defaultBody: {
      capsuleId: "cap_veklom_epoch_104",
      seed: "seed_veklom_vault_epoch_104",
      expectedStateRoot: "0x3b0a85bd6024544a072ddf06d31b0f292f8bf52884772a148a5b0d78bacd9fc1"
    },
    presets: [
      {
        label: 'Epoch 104 Capsule',
        body: {
          capsuleId: "cap_veklom_epoch_104",
          seed: "seed_veklom_vault_epoch_104",
          expectedStateRoot: "0x3b0a85bd6024544a072ddf06d31b0f292f8bf52884772a148a5b0d78bacd9fc1"
        }
      },
      {
        label: 'Epoch 105 Capsule',
        body: {
          capsuleId: "cap_veklom_epoch_105",
          seed: "seed_veklom_epoch_105",
          expectedStateRoot: "0xa7bb1bf8c48bfa4e072ddf06d31b0f292f8bf52884772a148a5b0d78bacd9fc1"
        }
      }
    ]
  },
  {
    id: 'firewall-status',
    name: 'Firewall Defense Status',
    method: 'GET',
    path: '/api/firewall/status',
    tag: 'ConsequenceFirewall',
    description: 'Retrieve real-time Consequence Firewall metrics, repelled threats count, and Base L2 contract sink details.'
  },
  {
    id: 'firewall-replay',
    name: 'Test Anti-Replay Invariant',
    method: 'POST',
    path: '/api/firewall/test-replay',
    tag: 'ConsequenceFirewall',
    description: 'Executes initial permit (Delta C = 1), then replays exact same permit to verify DENY_REPLAYED_OPERATION (Delta C = 0).'
  },
  {
    id: 'openapi',
    name: 'OpenAPI 3.1.0 Specification',
    method: 'GET',
    path: '/openapi.json',
    tag: 'Specification',
    description: 'Download or inspect the complete machine-readable OpenAPI 3.1.0 specification for VirtualDB & Veklom Consequence Gate.'
  }
];

export const ApiExplorerView: React.FC = () => {
  const [selectedEndpointId, setSelectedEndpointId] = useState<EndpointId>('vql');
  const [selectedLanguage, setSelectedLanguage] = useState<CodeLanguage>('curl');
  const [requestBodyText, setRequestBodyText] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isExecuting, setIsExecuting] = useState<boolean>(false);
  const [executionResult, setExecutionResult] = useState<{
    status: number;
    statusText: string;
    durationMs: number;
    headers: Record<string, string>;
    data: any;
  } | null>(null);

  // OpenAPI raw state
  const [openApiSpec, setOpenApiSpec] = useState<any | null>(null);

  const currentEndpoint = ENDPOINTS.find((e) => e.id === selectedEndpointId) || ENDPOINTS[0];

  // Initialize request body when endpoint changes
  useEffect(() => {
    if (currentEndpoint.defaultBody) {
      setRequestBodyText(JSON.stringify(currentEndpoint.defaultBody, null, 2));
    } else {
      setRequestBodyText('');
    }
    setExecutionResult(null);
  }, [selectedEndpointId]);

  // Load OpenAPI spec once for preview
  useEffect(() => {
    fetch('/openapi.json')
      .then((res) => res.json())
      .then((data) => setOpenApiSpec(data))
      .catch(() => {});
  }, []);

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleSelectPreset = (body: any) => {
    setRequestBodyText(JSON.stringify(body, null, 2));
  };

  const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
  const fullUrl = `${baseUrl}${currentEndpoint.path}`;

  // Generate code snippet
  const generateSnippet = (): string => {
    if (selectedLanguage === 'curl') {
      if (currentEndpoint.method === 'GET') {
        return `curl -X GET "${fullUrl}" \\
  -H "Accept: application/json"`;
      }
      return `curl -X POST "${fullUrl}" \\
  -H "Content-Type: application/json" \\
  -d '${requestBodyText.replace(/\n/g, '').replace(/\s{2,}/g, ' ')}'`;
    }

    if (selectedLanguage === 'javascript') {
      if (currentEndpoint.method === 'GET') {
        return `const response = await fetch("${fullUrl}", {
  method: "GET",
  headers: {
    "Accept": "application/json"
  }
});
const data = await response.json();
console.log(data);`;
      }
      return `const response = await fetch("${fullUrl}", {
  method: "POST",
  headers: {
    "Content-Type": "application/json"
  },
  body: JSON.stringify(${requestBodyText || '{}'})
});
const data = await response.json();
console.log(data);`;
    }

    // Python (requests)
    if (currentEndpoint.method === 'GET') {
      return `import requests

url = "${fullUrl}"
headers = {"Accept": "application/json"}

response = requests.get(url, headers=headers)
print(response.json())`;
    }

    return `import requests
import json

url = "${fullUrl}"
headers = {"Content-Type": "application/json"}
payload = ${requestBodyText || '{}'}

response = requests.post(url, headers=headers, json=payload)
print(f"Status: {response.status_code}")
print(response.json())`;
  };

  // Live Execute
  const handleExecuteLive = async () => {
    setIsExecuting(true);
    setExecutionResult(null);

    const startTime = performance.now();
    try {
      const options: RequestInit = {
        method: currentEndpoint.method,
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        }
      };

      if (currentEndpoint.method === 'POST' && requestBodyText.trim()) {
        try {
          JSON.parse(requestBodyText);
          options.body = requestBodyText;
        } catch (e: any) {
          setIsExecuting(false);
          setExecutionResult({
            status: 400,
            statusText: 'Client JSON Parse Error',
            durationMs: 0,
            headers: {},
            data: { error: 'Invalid JSON in request body editor', message: e.message }
          });
          return;
        }
      }

      const res = await fetch(currentEndpoint.path, options);
      const endTime = performance.now();
      const resHeaders: Record<string, string> = {};
      res.headers.forEach((val, key) => {
        resHeaders[key] = val;
      });

      let json: any;
      try {
        json = await res.json();
      } catch {
        json = { raw: await res.text() };
      }

      setExecutionResult({
        status: res.status,
        statusText: res.statusText || (res.status === 200 ? 'OK' : res.status === 402 ? 'Payment Required' : 'Status'),
        durationMs: Number((endTime - startTime).toFixed(2)),
        headers: resHeaders,
        data: json
      });
    } catch (err: any) {
      setExecutionResult({
        status: 500,
        statusText: 'Network / Client Error',
        durationMs: 0,
        headers: {},
        data: { error: err.message }
      });
    } finally {
      setIsExecuting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 font-sans">
      {/* Header */}
      <div className="bg-[#0d1322] border border-slate-800 rounded-2xl p-6 shadow-xl relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-cyan-950/70 border border-cyan-800/80 rounded-full text-xs font-mono text-cyan-300">
              <Code className="w-3.5 h-3.5 text-cyan-400" />
              <span>VirtualDB & Veklom Consequence Gate REST API · OpenAPI 3.1.0</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              REST API & Interactive Sandbox
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-3xl leading-relaxed">
              Test and integrate off-chain vQL queries, evaluate autonomous spend gates backed by Base L2 (Chain ID 8453), and verify optical vChip state capsules with live cryptographic receipts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <a
              href="/openapi.json"
              download="openapi.json"
              className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-mono font-medium flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-cyan-400" />
              <span>openapi.json</span>
            </a>
            <a
              href="/openapi.json"
              target="_blank"
              rel="noreferrer"
              className="px-3.5 py-2 bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-300 border border-cyan-500/40 rounded-xl text-xs font-mono font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>Raw Spec</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Endpoint Navigation (4 cols) */}
        <div className="lg:col-span-4 bg-[#0a0f1c] border border-slate-800 rounded-2xl p-4 space-y-2">
          <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400 px-2 py-1 flex items-center justify-between border-b border-slate-800/80 pb-2">
            <span>API ENDPOINTS</span>
            <span className="text-cyan-400">{ENDPOINTS.length} Operations</span>
          </div>

          <div className="space-y-1.5 pt-1">
            {ENDPOINTS.map((endpoint) => {
              const isSelected = selectedEndpointId === endpoint.id;
              return (
                <button
                  key={endpoint.id}
                  onClick={() => setSelectedEndpointId(endpoint.id)}
                  className={`w-full text-left p-3 rounded-xl transition-all cursor-pointer flex flex-col gap-1 border ${
                    isSelected
                      ? 'bg-cyan-500/10 border-cyan-500/40 text-white shadow-sm'
                      : 'bg-slate-900/40 border-slate-800/60 text-slate-300 hover:bg-slate-800/50 hover:text-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold truncate">{endpoint.name}</span>
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded font-bold ${
                        endpoint.method === 'POST'
                          ? 'bg-amber-950/80 text-amber-300 border border-amber-800/60'
                          : 'bg-emerald-950/80 text-emerald-300 border border-emerald-800/60'
                      }`}
                    >
                      {endpoint.method}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 truncate">
                    {endpoint.path}
                  </div>
                  <div className="text-[10px] text-slate-500 line-clamp-1">
                    {endpoint.description}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Quick Base L2 Anchor Notice */}
          <div className="p-3 bg-slate-900/60 border border-slate-800/80 rounded-xl space-y-1 text-[11px] font-mono text-slate-400 mt-4">
            <div className="flex items-center justify-between text-slate-300">
              <span className="font-bold">ON-CHAIN SINK</span>
              <span className="text-amber-400 font-bold">BASE L2</span>
            </div>
            <div className="text-[10px] break-all text-slate-500">
              {FIREWALL_CONTRACT_BASE}
            </div>
          </div>
        </div>

        {/* Right Column: Interactive Sandbox & Code Snippets (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          {/* Endpoint Details Card */}
          <div className="bg-[#0c1220] border border-slate-800 rounded-2xl p-6 space-y-5 shadow-lg">
            {/* Header info */}
            <div className="space-y-2 border-b border-slate-800/80 pb-4">
              <div className="flex items-center gap-2">
                <span
                  className={`text-xs font-mono font-bold px-2 py-0.5 rounded ${
                    currentEndpoint.method === 'POST'
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                      : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  }`}
                >
                  {currentEndpoint.method}
                </span>
                <span className="font-mono text-sm sm:text-base font-bold text-white break-all">
                  {currentEndpoint.path}
                </span>
                <span className="ml-auto text-xs font-mono text-cyan-400 bg-cyan-950/60 px-2 py-0.5 rounded border border-cyan-800/60">
                  {currentEndpoint.tag}
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {currentEndpoint.description}
              </p>
            </div>

            {/* Presets if available */}
            {currentEndpoint.presets && currentEndpoint.presets.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono uppercase text-slate-400">Example Payloads:</div>
                <div className="flex flex-wrap gap-2">
                  {currentEndpoint.presets.map((preset) => (
                    <button
                      key={preset.label}
                      onClick={() => handleSelectPreset(preset.body)}
                      className="text-xs px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white rounded-lg border border-slate-700/80 transition-colors cursor-pointer font-medium"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Request Body Editor (for POST) */}
            {currentEndpoint.method === 'POST' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                  <span>REQUEST BODY (JSON)</span>
                  <span className="text-cyan-400">application/json</span>
                </div>
                <textarea
                  rows={7}
                  value={requestBodyText}
                  onChange={(e) => setRequestBodyText(e.target.value)}
                  className="w-full bg-[#080d18] border border-slate-700/80 rounded-xl p-3 text-xs font-mono text-cyan-200 placeholder-slate-600 focus:outline-none focus:border-cyan-500 transition-colors leading-relaxed selection:bg-cyan-500/30"
                  placeholder="{}"
                />
              </div>
            )}

            {/* Snippet Generator Tabs */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1 bg-slate-900/80 p-1 rounded-lg border border-slate-800">
                  {(['curl', 'javascript', 'python'] as CodeLanguage[]).map((lang) => (
                    <button
                      key={lang}
                      onClick={() => setSelectedLanguage(lang)}
                      className={`text-xs px-3 py-1 rounded-md font-mono transition-colors cursor-pointer ${
                        selectedLanguage === lang
                          ? 'bg-cyan-500 text-slate-950 font-bold shadow-sm'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {lang === 'curl' ? 'cURL' : lang === 'javascript' ? 'JavaScript' : 'Python'}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleCopy(generateSnippet(), 'snippet')}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg text-xs font-mono flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {copiedKey === 'snippet' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Snippet</span>
                      </>
                    )}
                  </button>

                  <button
                    onClick={handleExecuteLive}
                    disabled={isExecuting}
                    className="px-4 py-1.5 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-slate-950 font-bold rounded-lg text-xs flex items-center gap-2 shadow-lg shadow-emerald-500/20 transition-all cursor-pointer disabled:opacity-50"
                  >
                    {isExecuting ? (
                      <>
                        <Zap className="w-3.5 h-3.5 animate-spin" />
                        <span>Executing...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5 fill-current" />
                        <span>Execute Live in Substrate</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Code Snippet Box */}
              <div className="relative bg-[#070b14] border border-slate-800 rounded-xl p-4 overflow-x-auto">
                <pre className="text-xs font-mono text-emerald-300 leading-relaxed whitespace-pre">
                  {generateSnippet()}
                </pre>
              </div>
            </div>

            {/* Execution Response Inspector */}
            {executionResult && (
              <div className="space-y-2 pt-2 border-t border-slate-800/80 animate-in fade-in duration-200">
                <div className="flex items-center justify-between text-xs font-mono">
                  <div className="flex items-center gap-2">
                    <span className="text-slate-400">RESPONSE STATUS:</span>
                    <span
                      className={`px-2 py-0.5 rounded font-bold ${
                        executionResult.status >= 200 && executionResult.status < 300
                          ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                          : executionResult.status === 402
                          ? 'bg-amber-950 text-amber-300 border border-amber-800'
                          : 'bg-rose-950 text-rose-300 border border-rose-800'
                      }`}
                    >
                      {executionResult.status} {executionResult.statusText}
                    </span>
                    <span className="text-slate-500">|</span>
                    <span className="text-slate-400">
                      Duration: <strong className="text-cyan-400">{executionResult.durationMs} ms</strong>
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {executionResult.data?.dualStateReceipt?.deltaC !== undefined && (
                      <span className="px-2 py-0.5 bg-slate-900 border border-slate-700 text-slate-200 text-[10px] rounded">
                        ΔC = {executionResult.data.dualStateReceipt.deltaC}
                      </span>
                    )}
                    {executionResult.data?.deltaC !== undefined && (
                      <span className="px-2 py-0.5 bg-slate-900 border border-slate-700 text-slate-200 text-[10px] rounded">
                        ΔC = {executionResult.data.deltaC}
                      </span>
                    )}
                    <button
                      onClick={() => handleCopy(JSON.stringify(executionResult.data, null, 2), 'response')}
                      className="text-slate-400 hover:text-white flex items-center gap-1 text-[11px] cursor-pointer"
                    >
                      {copiedKey === 'response' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>Copy</span>
                    </button>
                  </div>
                </div>

                {/* Response Body Pre */}
                <div className="bg-[#070b14] border border-slate-800 rounded-xl p-4 max-h-96 overflow-y-auto">
                  <pre className="text-xs font-mono text-cyan-200 leading-relaxed whitespace-pre-wrap">
                    {JSON.stringify(executionResult.data, null, 2)}
                  </pre>
                </div>
              </div>
            )}
          </div>

          {/* Full OpenAPI 3.1.0 JSON Preview Section */}
          {selectedEndpointId === 'openapi' && openApiSpec && (
            <div className="bg-[#0c1220] border border-slate-800 rounded-2xl p-6 space-y-4 shadow-lg">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <FileCode className="w-4 h-4 text-cyan-400" />
                  <h3 className="text-sm font-bold text-white font-mono">
                    openapi.json (OpenAPI 3.1.0 Specification)
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleCopy(JSON.stringify(openApiSpec, null, 2), 'openapi-raw')}
                    className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded text-xs font-mono flex items-center gap-1 cursor-pointer"
                  >
                    {copiedKey === 'openapi-raw' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>Copy JSON</span>
                  </button>
                  <a
                    href="/openapi.json"
                    download="openapi.json"
                    className="px-2.5 py-1 bg-cyan-600 hover:bg-cyan-500 text-white rounded text-xs font-mono flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    <span>Download</span>
                  </a>
                </div>
              </div>

              <div className="bg-[#070b14] border border-slate-800 rounded-xl p-4 max-h-[500px] overflow-y-auto">
                <pre className="text-xs font-mono text-slate-300 leading-relaxed whitespace-pre-wrap">
                  {JSON.stringify(openApiSpec, null, 2)}
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
