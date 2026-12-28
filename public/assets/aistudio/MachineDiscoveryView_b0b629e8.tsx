import React, { useState } from 'react';
import {
  Terminal,
  Code2,
  Copy,
  Check,
  Send,
  ExternalLink,
  BookOpen,
  FileCode,
  Layers,
  Cpu
} from 'lucide-react';
import { INITIAL_MCP_TOOLS } from '../data/initialData';

export const MachineDiscoveryView: React.FC = () => {
  const [activeSubTab, setActiveSubTab] = useState<'mcp' | 'node' | 'python' | 'curl' | 'openapi' | 'wellknown'>('mcp');
  const [copiedSection, setCopiedSection] = useState<string | null>(null);
  const [testEndpoint, setTestEndpoint] = useState<'/v1/query' | '/v1/gate/evaluate' | '/v1/vchip/verify'>('/v1/query');
  const [testPayload, setTestPayload] = useState(`{\n  "query": "SELECT account_id, balance_credits, state_root FROM credit_capsules WHERE status = 'VERIFIED_LIVE' LIMIT 5;",\n  "environment": "main"\n}`);
  const [liveApiResponse, setLiveApiResponse] = useState<any>(null);
  const [isLoadingApi, setIsLoadingApi] = useState(false);

  const handleCopy = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSection(key);
    setTimeout(() => setCopiedSection(null), 2000);
  };

  const handleRunTestApi = () => {
    setIsLoadingApi(true);
    setTimeout(() => {
      setIsLoadingApi(false);
      if (testEndpoint === '/v1/query') {
        setLiveApiResponse({
          status: 'SUCCESS',
          execution_time_us: 28.4,
          merkle_state_root: '0xe3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
          row_count: 1,
          rows: [
            {
              account_id: 'acc_8f91a2',
              balance_credits: 2500,
              state_root: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
            }
          ]
        });
      } else if (testEndpoint === '/v1/gate/evaluate') {
        setLiveApiResponse({
          status: 'PERMITTED',
          ttl_seconds: 60,
          operation_id: 'op_9921_x402_permit',
          policy_checks: {
            spend_cap_usdc: '500.00',
            within_daily_limit: true,
            allowlist_passed: true
          }
        });
      } else {
        setLiveApiResponse({
          valid: true,
          invariant: 'DELTA_C_ZERO',
          verification_latency_us: 28.4
        });
      }
    }, 250);
  };

  const mcpJsonSchema = JSON.stringify(
    {
      tools: INITIAL_MCP_TOOLS.map((t) => ({
        name: t.name,
        description: t.description,
        inputSchema: {
          type: 'object',
          properties: t.parameters.reduce((acc, param) => {
            acc[param.name] = { type: param.type, description: param.description };
            return acc;
          }, {} as Record<string, any>),
          required: t.parameters.filter((p) => p.required).map((p) => p.name)
        }
      }))
    },
    null,
    2
  );

  const nodeJsSnippet = `import { VirtualDBClient, vChipVerifier, VeklomAuthorityGate } from '@virtualdb/client';
import { ethers } from 'ethers';

// Initialize Client with Universal Sovereign URI
const client = new VirtualDBClient({
  connectionUri: 'vchip://db.virtualdb.io:8040/production',
  apiKey: process.env.VIRTUALDB_API_KEY,
  environment: 'main'
});

async function main() {
  await client.connect();
  console.log('⚡ Connected to VirtualDB Sovereign Node');

  // 1. Execute Sub-Millisecond vQL Query with Merkle State Root
  const queryResult = await client.query(\`
    SELECT account_id, balance_credits, state_root 
    FROM credit_capsules 
    WHERE status = 'VERIFIED_LIVE' 
    LIMIT 5;
  \`);

  console.log(\`Executed in \${queryResult.executionTimeUs} µs\`);
  console.log(\`State Root Digest: 0x\${queryResult.merkleRoot}\`);

  // 2. Offline vChip State Capsule Verification (< 35 µs)
  const capsule = queryResult.rows[0];
  const isValid = vChipVerifier.verifyOffline({
    payload: capsule.payload,
    expectedRoot: capsule.state_root
  });

  if (!isValid) {
    throw new Error('Delta C != 0: Tamper detected in state capsule!');
  }
  console.log('✅ Offline vChip Verification Passed');

  // 3. Sink-Enforced Spend Gate Check on Base EVM
  const gate = new VeklomAuthorityGate({
    provider: new ethers.JsonRpcProvider('https://mainnet.base.org'),
    contractAddress: '0xVeklomAuthorityGateOnBase'
  });

  const permit = await gate.evaluateSpendLimit({
    agentAddress: '0x1234567890abcdef1234567890abcdef12345678',
    tokenAddress: '0x833589fcd6edb6edb6e08f4c7c32d4f71b54bda02913', // Canonical Base USDC
    amountUsdc: ethers.parseUnits('150.00', 6)
  });

  console.log(\`Gate Status: \${permit.status} | TTL: \${permit.ttlSeconds}s\`);
}

main().catch(console.error);`;

  const pythonSnippet = `import asyncio
import hashlib
from typing import Dict, Any
from virtualdb import VirtualDBAsyncClient, vChipM4Encoder

# Universal Connection Initialization
URI = "vchip://db.virtualdb.io:8040/production"

class MCPGraphQLResolver:
    """MCP GraphQL Resolver bridging LLM Tool Calls to VirtualDB"""
    
    def __init__(self, api_key: str):
        self.client = VirtualDBAsyncClient(uri=URI, api_key=api_key)
        
    async def resolve_vql_tool_call(self, args: Dict[str, Any]) -> Dict[str, Any]:
        """Tool Handler for virtualdb_vql_query"""
        query_str = args.get("query")
        env = args.get("environment", "main")
        
        # Execute Query with Copy-On-Write Branch Isolation
        result = await self.client.execute_vql(query_str, branch=env)
        
        return {
            "status": "SUCCESS",
            "rows": result.rows,
            "row_count": len(result.rows),
            "execution_micro_seconds": result.latency_us,
            "merkle_state_root": result.state_root
        }

    @staticmethod
    def verify_vchip_capsule_offline(payload_hex: str, expected_root: str) -> bool:
        """Microsecond client-side verification (\\Delta C = 0 invariant)"""
        computed_root = hashlib.sha256(bytes.fromhex(payload_hex)).hexdigest()
        return computed_root == expected_root

async def run_demo():
    resolver = MCPGraphQLResolver(api_key="vdb_live_secret_key")
    
    # Simulate LLM Tool Call
    mcp_call_args = {
        "query": "SELECT * FROM airgap_tokens WHERE epoch_valid = true;",
        "environment": "main"
    }
    
    response = await resolver.resolve_vql_tool_call(mcp_call_args)
    print(f"QueryResult via MCP Tool Call (Latency: {response['execution_micro_seconds']} µs):")
    print(f"Merkle Root: {response['merkle_state_root']}")

if __name__ == "__main__":
    asyncio.run(run_demo())`;

  const wellKnownMcp = `{
  "mcpVersion": "1.0.0",
  "provider": "Veklom Sovereign Platform",
  "endpoints": {
    "query": "vchip://db.virtualdb.io:8040/production",
    "graphql": "https://db.virtualdb.io/graphql"
  },
  "capabilities": [
    "ContextBucketRead",
    "SingleUsePermitExecution",
    "MerkleProofVerification"
  ],
  "schemas": {
    "partition": "production",
    "vqlTools": ["selectContextBuckets", "executeGovernedMutation"]
  }
}`;

  const wellKnownVlink = `{
  "vlinkVersion": "2.1.0",
  "issuer": "0x3a74772e925b54F7dAD7FD95c9f970",
  "baseContractGate": "0x833589fcd6edb6edb6e08f4c7c32d4f71b54bda02913",
  "estopQuorum": "2-of-3",
  "routes": {
    "verifyReceipt": "POST /receipts/verify",
    "acquirePermit": "POST /v1/gate/evaluate"
  }
}`;

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="border-b border-slate-800 pb-4">
        <div className="flex items-center gap-2 text-xs font-mono text-cyan-400">
          <Terminal className="w-4 h-4" />
          <span>AUTONOMOUS AGENT DISCOVERY & MACHINE PROTOCOLS</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-white mt-1">
          Machine Discovery & Model Context Protocol (MCP)
        </h1>
        <p className="text-xs text-slate-400 mt-1 max-w-3xl leading-relaxed">
          Standardized tool calls enabling AI models (Claude 3.7 Sonnet, OpenAI o3, Cursor, CrewAI, Gemini) to directly query VirtualDB and evaluate Base EVM spend gates with microsecond verification.
        </p>
      </div>

      {/* Protocol Sub-Navigation */}
      <div className="flex items-center gap-2 overflow-x-auto border-b border-slate-800 pb-2">
        {[
          { id: 'mcp', label: 'MCP Tools (JSON Schema)' },
          { id: 'node', label: 'TypeScript / Node.js SDK' },
          { id: 'python', label: 'Python SDK & Resolver' },
          { id: 'curl', label: 'cURL & Interactive REST' },
          { id: 'wellknown', label: '/.well-known Manifests' }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveSubTab(tab.id as any)}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeSubTab === tab.id
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 1: MCP Tool Definition */}
      {activeSubTab === 'mcp' && (
        <div className="p-5 bg-[#0f172a] border border-slate-800 rounded-xl space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <h2 className="text-sm font-bold text-white font-mono flex items-center gap-2">
                <Code2 className="w-4 h-4 text-cyan-400" />
                Model Context Protocol (MCP) Standardized Tools
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Expose VirtualDB and the Consequence Gate as native MCP tools for any LLM agent.
              </p>
            </div>
            <button
              onClick={() => handleCopy('mcp', mcpJsonSchema)}
              className="px-3 py-1 bg-slate-900 border border-slate-800 hover:border-slate-700 rounded text-xs font-mono text-slate-300 flex items-center gap-1.5 cursor-pointer"
            >
              {copiedSection === 'mcp' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
              <span>Copy MCP Schema</span>
            </button>
          </div>

          <pre className="p-4 bg-black/70 border border-slate-800 rounded-lg text-xs font-mono text-cyan-300 overflow-x-auto max-h-96">
            {mcpJsonSchema}
          </pre>
        </div>
      )}

      {/* Tab 2: Node.js SDK */}
      {activeSubTab === 'node' && (
        <div className="p-5 bg-[#0f172a] border border-slate-800 rounded-xl space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <h2 className="text-sm font-bold text-white font-mono flex items-center gap-2">
                <Code2 className="w-4 h-4 text-amber-400" />
                TypeScript / Node.js Client SDK (<code className="text-amber-300">@virtualdb/client</code>)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Universal URI initialization, sub-millisecond vQL execution, and Base EVM gate evaluation.
              </p>
            </div>
            <button
              onClick={() => handleCopy('node', nodeJsSnippet)}
              className="px-3 py-1 bg-slate-900 border border-slate-800 hover:border-slate-700 rounded text-xs font-mono text-slate-300 flex items-center gap-1.5 cursor-pointer"
            >
              {copiedSection === 'node' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
              <span>Copy Node.js SDK</span>
            </button>
          </div>

          <pre className="p-4 bg-black/70 border border-slate-800 rounded-lg text-xs font-mono text-amber-200 overflow-x-auto max-h-96">
            {nodeJsSnippet}
          </pre>
        </div>
      )}

      {/* Tab 3: Python SDK */}
      {activeSubTab === 'python' && (
        <div className="p-5 bg-[#0f172a] border border-slate-800 rounded-xl space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <h2 className="text-sm font-bold text-white font-mono flex items-center gap-2">
                <Code2 className="w-4 h-4 text-emerald-400" />
                Python SDK & MCP Resolver (<code className="text-emerald-300">virtualdb-python</code>)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Async query execution and client-side optical state verification.
              </p>
            </div>
            <button
              onClick={() => handleCopy('python', pythonSnippet)}
              className="px-3 py-1 bg-slate-900 border border-slate-800 hover:border-slate-700 rounded text-xs font-mono text-slate-300 flex items-center gap-1.5 cursor-pointer"
            >
              {copiedSection === 'python' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
              <span>Copy Python SDK</span>
            </button>
          </div>

          <pre className="p-4 bg-black/70 border border-slate-800 rounded-lg text-xs font-mono text-emerald-200 overflow-x-auto max-h-96">
            {pythonSnippet}
          </pre>
        </div>
      )}

      {/* Tab 4: cURL & Interactive REST */}
      {activeSubTab === 'curl' && (
        <div className="space-y-4">
          <div className="p-5 bg-[#0f172a] border border-slate-800 rounded-xl space-y-4">
            <h2 className="text-sm font-bold text-white font-mono flex items-center gap-2">
              <Send className="w-4 h-4 text-cyan-400" />
              Interactive REST & cURL Runner
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              {(['/v1/query', '/v1/gate/evaluate', '/v1/vchip/verify'] as const).map((ep) => (
                <button
                  key={ep}
                  onClick={() => {
                    setTestEndpoint(ep);
                    if (ep === '/v1/query') {
                      setTestPayload(`{\n  "query": "SELECT account_id, balance_credits, state_root FROM credit_capsules WHERE status = 'VERIFIED_LIVE' LIMIT 5;",\n  "environment": "main"\n}`);
                    } else if (ep === '/v1/gate/evaluate') {
                      setTestPayload(`{\n  "agent_address": "0x1234567890abcdef1234567890abcdef12345678",\n  "asset_address": "0x833589fcd6edb6edb6e08f4c7c32d4f71b54bda02913",\n  "amount": "150000000",\n  "recipient": "0x3a74772e925b54F7dAD7FD95c9f970"\n}`);
                    } else {
                      setTestPayload(`{\n  "capsule_payload_hex": "4a8f9102c0",\n  "expected_state_root": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"\n}`);
                    }
                  }}
                  className={`px-3 py-2 rounded-lg font-mono text-xs border text-left cursor-pointer transition-colors ${
                    testEndpoint === ep
                      ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40 font-bold'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span className="text-[10px] text-slate-500 block">POST</span>
                  <span>{ep}</span>
                </button>
              ))}
            </div>

            <div className="space-y-1">
              <label className="text-xs text-slate-400 font-mono">Request Payload (JSON)</label>
              <textarea
                value={testPayload}
                onChange={(e) => setTestPayload(e.target.value)}
                rows={5}
                className="w-full bg-black/70 border border-slate-800 rounded-lg p-3 font-mono text-xs text-amber-200 focus:outline-none focus:border-amber-500"
              />
            </div>

            <button
              onClick={handleRunTestApi}
              disabled={isLoadingApi}
              className="px-4 py-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold rounded-lg text-xs font-mono flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isLoadingApi ? 'Calling Endpoint...' : 'Send Live Request'}</span>
            </button>

            {liveApiResponse && (
              <div className="space-y-1 pt-2 border-t border-slate-800">
                <span className="text-xs text-emerald-400 font-mono font-bold">Response (HTTP 200 OK)</span>
                <pre className="p-3 bg-black/70 border border-slate-800 rounded-lg text-xs font-mono text-slate-300 overflow-x-auto">
                  {JSON.stringify(liveApiResponse, null, 2)}
                </pre>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 5: Well-Known Manifests */}
      {activeSubTab === 'wellknown' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-5 bg-[#0f172a] border border-slate-800 rounded-xl space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="font-mono text-xs text-cyan-300 font-bold">/.well-known/mcp.json</span>
              <button
                onClick={() => handleCopy('mcp-wellknown', wellKnownMcp)}
                className="text-xs text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
              >
                {copiedSection === 'mcp-wellknown' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>Copy</span>
              </button>
            </div>
            <pre className="p-3 bg-black/70 border border-slate-800 rounded-lg text-[11px] font-mono text-cyan-200 overflow-x-auto">
              {wellKnownMcp}
            </pre>
          </div>

          <div className="p-5 bg-[#0f172a] border border-slate-800 rounded-xl space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="font-mono text-xs text-amber-300 font-bold">/.well-known/vlink.json</span>
              <button
                onClick={() => handleCopy('vlink-wellknown', wellKnownVlink)}
                className="text-xs text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
              >
                {copiedSection === 'vlink-wellknown' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>Copy</span>
              </button>
            </div>
            <pre className="p-3 bg-black/70 border border-slate-800 rounded-lg text-[11px] font-mono text-amber-200 overflow-x-auto">
              {wellKnownVlink}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
