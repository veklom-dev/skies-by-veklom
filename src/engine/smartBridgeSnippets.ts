/**
 * Browser-safe types and zero-rewrite connection snippet generators
 * for the Veklom SmartBridge Hub (OpenAI-compatible + Veklom V-Link Bidirectional Bus).
 */

export type SmartBridgePortKey = 'openai' | 'vlink' | 'mcp' | 'x402' | 'uplinkSync';

export interface SmartBridgePortConfig {
  openai: boolean;
  vlink: boolean;
  mcp: boolean;
  x402: boolean;
  uplinkSync: boolean;
}

export interface SmartBridgePublicPairedApp {
  id: string;
  name: string;
  origin: string;
  keyPrefix: string;
  createdAtIso: string;
  lastUsedAtIso: string | null;
  callCount: number;
  revoked: boolean;
  systemPeer: boolean;
}

export interface SmartBridgeUplinkHeartbeat {
  peerName: string;
  peerOrigin: string;
  openaiBaseUrl: string;
  vlinkEndpoint: string;
  x402Network: string;
  apiKeyConfigured: boolean;
  autoSyncEnabled: boolean;
  autoSyncIntervalSec: number;
  status: 'CONNECTED' | 'DISCOVERY_ONLY' | 'AUTH_REQUIRED' | 'UNREACHABLE' | 'PAUSED';
  lastAttemptAtIso: string | null;
  lastSuccessAtIso: string | null;
  lastDiscoveryHttpStatus: number | null;
  lastVlinkHttpStatus: number | null;
  lastLatencyMs: number | null;
  discoveredPorts: string[];
  consecutiveSuccesses: number;
  totalSyncAttempts: number;
  lastMessage: string;
}

export interface SmartBridgeTrafficRow {
  id: string;
  timestampIso: string;
  direction: 'inbound' | 'outbound' | 'loopback';
  port: SmartBridgePortKey;
  route: string;
  peerName: string;
  httpStatus: number;
  latencyMs: number;
  scrubbedCount: number;
  verdict: 'ALLOW' | 'DENY_KILL_SWITCH' | 'DENY_PORT_DISABLED' | 'DENY_AUTH' | 'UPSTREAM_DEGRADED';
  summary: string;
}

export interface SmartBridgeTestCheck {
  id: string;
  label: string;
  route: string;
  httpStatus: number;
  passed: boolean;
  latencyMs: number;
  detail: string;
}

export interface SmartBridgeStatePayload {
  selfOrigin: string;
  vaultFrozen: boolean;
  maxAllowanceUsdc: number;
  merkleEpoch: number;
  ports: SmartBridgePortConfig;
  models: {
    id: string;
    routingMode: string;
    description: string;
  }[];
  pairedApps: SmartBridgePublicPairedApp[];
  uplink: SmartBridgeUplinkHeartbeat;
  recentTraffic: SmartBridgeTrafficRow[];
}

export type ConnectSnippetTabId =
  | 'env'
  | 'typescript'
  | 'python'
  | 'vlinkDirect'
  | 'curl'
  | 'aiPrompt';

export function buildClientConnectSnippets(params: {
  hubOrigin: string;
  appName: string;
  keyPlaceholder?: string;
}): Record<ConnectSnippetTabId, string> {
  const origin = params.hubOrigin.replace(/\/+$/, '');
  const key = params.keyPlaceholder || '<YOUR_PAIRED_SMARTBRIDGE_KEY>';
  const appName = params.appName.trim() || 'Veklom Nexus';

  return {
    env: `# Paste into ${appName}'s .env (Minimal HITL SmartBridge Config — server-side only)
OPENAI_BASE_URL="${origin}/v1"
OPENAI_API_KEY="${key}"
VEKLOM_SMARTBRIDGE_ORIGIN="${origin}"
VEKLOM_VLINK_ENDPOINT="${origin}/api/bridge/vlink/invoke"
VEKLOM_X402_NETWORK="base"`,

    typescript: `import OpenAI from "openai";

// Plug into Veklom SmartBridge Hub (OpenAI + Veklom V-Link) with zero code rewrite:
export const smartBridge = new OpenAI({
  baseURL: "${origin}/v1",
  apiKey: process.env.OPENAI_API_KEY || "${key}",
});

const completion = await smartBridge.chat.completions.create({
  model: "veklom-hybrid-split",
  messages: [{ role: "user", content: "Verify & summarize task via Veklom V-Link" }],
});
console.log(completion.choices[0].message.content);`,

    python: `from openai import OpenAI
import os

client = OpenAI(
    base_url="${origin}/v1",
    api_key=os.environ.get("OPENAI_API_KEY", "${key}"),
)
resp = client.chat.completions.create(
    model="veklom-sovereign-v1",
    messages=[{"role": "user", "content": "Run deterministic Veklom V-Link check"}],
)
print(resp.choices[0].message.content)`,

    vlinkDirect: `// Direct Veklom V-Link Hub call (routes AI, x402, TOPLOC, or VirtualDB through 1 pipe)
const res = await fetch("${origin}/api/bridge/vlink/invoke", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "Authorization": \`Bearer \${process.env.OPENAI_API_KEY}\`,
  },
  body: JSON.stringify({
    capability: "vlink.dispatch",
    task: "sync_external_app_state",
    sensitivity: "regulated",
    payload: { sourceApp: "${appName}", action: "verify_and_route" },
  }),
});
const receipt = await res.json();`,

    curl: `curl -X POST "${origin}/v1/chat/completions" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer ${key}" \\
  -d '{"model":"veklom-hybrid-split","messages":[{"role":"user","content":"Ping Veklom SmartBridge Hub"}]}'`,

    aiPrompt: `Connect this application to my Veklom SmartBridge Hub so AI inference, Veklom V-Link routing, and x402 safety checks work automatically with minimal setup:
1. Add these environment variables to .env / .env.example (keeping the token on the server only, never in browser client bundles):
   OPENAI_BASE_URL=${origin}/v1
   OPENAI_API_KEY=${key}
   VEKLOM_VLINK_ENDPOINT=${origin}/api/bridge/vlink/invoke
2. Point any OpenAI SDK client or server proxy to baseURL = process.env.OPENAI_BASE_URL using model "veklom-hybrid-split" (or "veklom-sovereign-v1" for zero-egress PII).
3. For direct Veklom V-Link hub commands, POST JSON to process.env.VEKLOM_VLINK_ENDPOINT with Authorization: Bearer \${process.env.OPENAI_API_KEY}.
4. Auto-discover all hub ports & health anytime via GET ${origin}/.well-known/smartbridge.json.`,
  };
}
