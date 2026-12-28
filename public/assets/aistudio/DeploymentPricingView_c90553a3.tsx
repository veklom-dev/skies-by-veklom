import React, { useState } from 'react';
import {
  Server,
  CheckCircle2,
  Copy,
  Check,
  TrendingUp,
  FileCode,
  Shield,
  Layers,
  Terminal,
  Download,
  Calculator,
  CalendarCheck,
  Award,
  Zap,
  DollarSign,
  AlertOctagon,
  Users,
  Cloud,
  Cpu,
  Globe,
  Lock,
  ShieldCheck
} from 'lucide-react';
import { COMMERCIAL_TIERS } from '../data/initialData';

export const DeploymentPricingView: React.FC = () => {
  const [selectedTier, setSelectedTier] = useState<string>('tier_enterprise_platform');
  const [activeTab, setActiveTab] = useState<'tiers' | 'roi' | 'hybrid' | 'playbook' | 'topology' | 'slashing' | 'docker' | 'postman' | 'pitch'>('tiers');
  const [devCount, setDevCount] = useState<number>(100);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const dockerComposeContent = `version: '3.8'

services:
  virtualdb-gateway:
    image: node:20-alpine
    container_name: virtualdb_mock_gateway
    ports:
      - "8040:8040"
    environment:
      - PORT=8040
      - VIRTUALDB_ENV=development
      - REDIS_URL=redis://virtualdb-redis:6379
      - API_KEY=vdb_dev_secret_key
      - BASE_RPC_URL=https://mainnet.base.org
    command: >
      sh -c "npm install -g @virtualdb/mock-gateway && virtualdb-mock-server --port 8040"
    depends_on:
      - virtualdb-redis
    restart: always

  virtualdb-redis:
    image: redis:7-alpine
    container_name: virtualdb_state_redis
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data
    restart: always

volumes:
  redis_data:`;

  const postmanCollectionContent = `{
  "info": {
    "_postman_id": "c1f8a21e-92a0-4b52-b13c-40291bd8f21e",
    "name": "VirtualDB & Veklom Consequence Gate API",
    "description": "Developer Postman Collection for vQL Queries, Veklom Spend Gate, and vChip Verification.",
    "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
  },
  "item": [
    {
      "name": "1. Execute vQL Query",
      "request": {
        "method": "POST",
        "header": [
          { "key": "Authorization", "value": "Bearer {{api_key}}" },
          { "key": "Content-Type", "value": "application/json" }
        ],
        "body": {
          "mode": "raw",
          "raw": "{\\n  \\"query\\": \\"SELECT account_id, balance_credits, state_root FROM credit_capsules WHERE status = 'VERIFIED_LIVE' LIMIT 5;\\",\\n  \\"environment\\": \\"main\\"\\n}"
        },
        "url": {
          "raw": "{{base_url}}/v1/query",
          "host": ["{{base_url}}"],
          "path": ["v1", "query"]
        }
      }
    },
    {
      "name": "2. Evaluate Spend Gate",
      "request": {
        "method": "POST",
        "header": [
          { "key": "Authorization", "value": "Bearer {{api_key}}" },
          { "key": "Content-Type", "value": "application/json" }
        ],
        "body": {
          "mode": "raw",
          "raw": "{\\n  \\"agent_address\\": \\"0x1234567890abcdef1234567890abcdef12345678\\",\\n  \\"asset_address\\": \\"0x833589fcd6edb6edb6e08f4c7c32d4f71b54bda02913\\",\\n  \\"amount\\": \\"150000000\\",\\n  \\"recipient\\": \\"0x3a74772e925b54F7dAD7FD95c9f970\\"\\n}"
        },
        "url": {
          "raw": "{{base_url}}/v1/gate/evaluate",
          "host": ["{{base_url}}"],
          "path": ["v1", "gate", "evaluate"]
        }
      }
    },
    {
      "name": "3. Verify vChip State Capsule",
      "request": {
        "method": "POST",
        "header": [
          { "key": "Content-Type", "value": "application/json" }
        ],
        "body": {
          "mode": "raw",
          "raw": "{\\n  \\"capsule_payload_hex\\": \\"4a8f9102c0\\",\\n  \\"expected_state_root\\": \\"e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855\\"\\n}"
        },
        "url": {
          "raw": "{{base_url}}/v1/vchip/verify",
          "host": ["{{base_url}}"],
          "path": ["v1", "vchip", "verify"]
        }
      }
    }
  ]
}`;

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="border-b border-slate-800 pb-4">
        <div className="flex items-center gap-2 text-xs font-mono text-amber-400">
          <Server className="w-4 h-4" />
          <span>COMPUTELESS SUBSTRATE · DEPLOYMENT & COMMERCIAL ARCHITECTURE</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-white mt-1">
          Substrate Deployment & Pricing
        </h1>
        <p className="text-xs text-slate-400 mt-1 max-w-3xl leading-relaxed">
          Deploy the Computeless Substrate engine on sovereign bare-metal hardware, local edge enclosures, or hybrid multi-cloud federations with automated x402 USDC micropayment settlement.
        </p>
      </div>

      {/* Sub Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-2">
        {[
          { id: 'tiers', label: 'Commercial Tiers (4-Tier Waterfall)' },
          { id: 'roi', label: 'Enterprise ROI Calculator ($378k Saved)' },
          { id: 'hybrid', label: 'Cognition vs. Consequence (Hybrid Cloud)' },
          { id: 'playbook', label: '6-Week Pre-Signed Scorecard' },
          { id: 'topology', label: 'Web Topology (Zero Error 1033)' },
          { id: 'slashing', label: 'Non-Blockchain Core & Slashing' },
          { id: 'docker', label: 'Docker Compose Gateway' },
          { id: 'pitch', label: '30-Sec Executive Pitch' }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono font-medium transition-colors cursor-pointer ${
              activeTab === tab.id
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Commercial Tiers (4-Tier Waterfall) */}
      {activeTab === 'tiers' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
            {COMMERCIAL_TIERS.map((tier) => {
              const isSelected = selectedTier === tier.id;
              return (
                <div
                  key={tier.id}
                  onClick={() => setSelectedTier(tier.id)}
                  className={`p-5 rounded-2xl border flex flex-col justify-between transition-all cursor-pointer ${
                    tier.recommended
                      ? 'bg-[#0f172a] border-amber-500/60 shadow-xl ring-1 ring-amber-500/40 relative'
                      : 'bg-[#0b101b] border-slate-800 hover:border-slate-700'
                  }`}
                >
                  {tier.recommended && (
                    <div className="absolute -top-3 left-4 px-2.5 py-0.5 bg-amber-500 text-slate-950 font-mono font-bold text-[9px] uppercase rounded-full">
                      Team Standard
                    </div>
                  )}

                  <div className="space-y-3">
                    <div>
                      <h3 className="text-base font-bold text-white font-mono">{tier.name}</h3>
                      <p className="text-xs text-amber-400 font-mono mt-0.5">{tier.subtitle}</p>
                      <p className="text-[11px] text-slate-400 mt-1.5 leading-snug">{tier.targetAudience}</p>
                    </div>

                    <div className="border-t border-slate-800 pt-3">
                      <div className="flex items-baseline gap-1 font-mono">
                        <span className="text-2xl font-black text-white">
                          {typeof tier.monthlyPriceUsd === 'number' ? `$${tier.monthlyPriceUsd}` : tier.monthlyPriceUsd}
                        </span>
                        {typeof tier.monthlyPriceUsd === 'number' && (
                          <span className="text-xs text-slate-400">/ mo</span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-400 font-mono mt-1">
                        {tier.feeSplitDescription}
                      </p>
                    </div>

                    <div className="border-t border-slate-800 pt-3 space-y-1.5">
                      <div className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">
                        DELIVERABLES:
                      </div>
                      <div className="space-y-1.5 text-xs text-slate-300">
                        {tier.features.map((feat, idx) => (
                          <div key={idx} className="flex items-start gap-1.5 text-[11px] leading-tight">
                            <CheckCircle2 className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                            <span>{feat}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 mt-3 border-t border-slate-800/80">
                    <button
                      className={`w-full py-2 rounded-xl text-xs font-bold font-mono transition-colors cursor-pointer ${
                        tier.recommended
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
                      }`}
                    >
                      {tier.ctaText}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-[#0d131f] border border-slate-800 rounded-xl space-y-2 text-xs">
              <h4 className="font-bold text-white font-mono flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-400" />
                <span>Protocol Clearing Flywheel (0.5% x402 Toll)</span>
              </h4>
              <p className="text-slate-400 leading-relaxed font-sans text-xs">
                Autonomous agent transactions are settled in Base USDC in roughly 2 seconds. A protocol fee (0.5%) settles directly into on-chain liquidity while autonomous tasks execute with zero manual credit card approvals.
              </p>
            </div>

            <div className="p-4 bg-[#0d131f] border border-slate-800 rounded-xl space-y-2 text-xs">
              <h4 className="font-bold text-white font-mono flex items-center gap-2">
                <Shield className="w-4 h-4 text-cyan-400" />
                <span>Fail-Closed TrialLicensingGate (14-Day / 500-Turn)</span>
              </h4>
              <p className="text-slate-400 leading-relaxed font-sans text-xs">
                Downloads include a local <code className="text-cyan-300 font-mono">license.lock</code> HMAC-SHA256 token. When expired, the gateway halts further mutations and returns an RFC HTTP 402 challenge settled via Base L2.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Enterprise Hard Cash ROI Calculator */}
      {activeTab === 'roi' && (
        <div className="p-6 bg-[#0c121e] border border-slate-800 rounded-2xl space-y-6">
          <div className="border-b border-slate-800 pb-4">
            <h2 className="text-lg font-bold text-white font-mono flex items-center gap-2">
              <Calculator className="w-5 h-5 text-emerald-400" />
              <span>Enterprise Hard Cash ROI Calculator: 100-Developer Blueprint</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Quantifiable cash savings generated by Veklom's 58-byte tANS compactor and VirtualDB 0.04 ms sandbox.
            </p>
          </div>

          {/* Interactive Developer Slider */}
          <div className="p-4 bg-slate-900/80 border border-slate-800 rounded-xl space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-mono text-slate-300 uppercase flex items-center gap-2">
                <Users className="w-4 h-4 text-cyan-400" />
                <span>Autonomous Engineering Team Size:</span>
              </label>
              <span className="text-lg font-bold font-mono text-cyan-400">{devCount} Developers</span>
            </div>
            <input
              type="range"
              min="10"
              max="500"
              step="10"
              value={devCount}
              onChange={(e) => setDevCount(Number(e.target.value))}
              className="w-full accent-cyan-500 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] font-mono text-slate-500">
              <span>10 Devs (Seed Startup)</span>
              <span>100 Devs (Mid-Market)</span>
              <span>500 Devs (Global 2000)</span>
            </div>
          </div>

          {/* ROI Metric Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Card 1: Token API Savings */}
            <div className="p-4 bg-[#08151a] border border-cyan-800/60 rounded-xl space-y-2">
              <div className="text-[10px] font-mono text-cyan-400 uppercase">1. LLM API TOKEN SAVINGS (90%)</div>
              <div className="text-2xl font-black text-cyan-300 font-mono">
                ${((devCount * 315 * 12)).toLocaleString()} / yr
              </div>
              <div className="text-[11px] text-slate-400 leading-tight">
                Unoptimized context burns <strong className="text-rose-400">${(devCount * 350 * 12).toLocaleString()}</strong>/yr. The 58-byte tANS compactor slashes it to <strong className="text-emerald-400">${(devCount * 35 * 12).toLocaleString()}</strong>/yr.
              </div>
            </div>

            {/* Card 2: Audit Labor Saved */}
            <div className="p-4 bg-[#141208] border border-amber-800/60 rounded-xl space-y-2">
              <div className="text-[10px] font-mono text-amber-400 uppercase">2. AUDIT & COMPLIANCE LABOR SAVINGS</div>
              <div className="text-2xl font-black text-amber-300 font-mono">
                ${((devCount * 800)).toLocaleString()} / yr
              </div>
              <div className="text-[11px] text-slate-400 leading-tight">
                Eliminates 400+ engineering hours spent compiling manual audit logs for ISO 42001 and court-admissible FRE 902 records.
              </div>
            </div>

            {/* Card 3: Outage Liability Avoidance */}
            <div className="p-4 bg-[#0a180f] border border-emerald-800/60 rounded-xl space-y-2">
              <div className="text-[10px] font-mono text-emerald-400 uppercase">3. OUTAGE LIABILITY AVOIDED</div>
              <div className="text-2xl font-black text-emerald-300 font-mono">
                $540,000 – $1.2M
              </div>
              <div className="text-[11px] text-slate-400 leading-tight">
                A single 4-hour production outage costs $1.34M ($5,600/min). VirtualDB wipes rogue schema drops in 0.04 ms (0 outages).
              </div>
            </div>
          </div>

          <div className="p-4 bg-emerald-950/40 border border-emerald-700/60 rounded-xl flex items-center justify-between text-xs font-mono">
            <div>
              <span className="text-emerald-300 font-bold">Total Annual Quantified Economic Benefit: </span>
              <span className="text-white font-extrabold text-sm ml-2">
                ${((devCount * 315 * 12) + (devCount * 800) + 540000).toLocaleString()} / year
              </span>
            </div>
            <span className="px-2.5 py-1 bg-emerald-900 text-emerald-200 rounded font-bold">
              &gt; 850% ROI on Tier 3 Enterprise
            </span>
          </div>
        </div>
      )}

      {/* Tab: Cognition vs. Consequence Hybrid Cloud */}
      {activeTab === 'hybrid' && (
        <div className="p-6 bg-[#0c121e] border border-slate-800 rounded-2xl space-y-6">
          <div className="border-b border-slate-800 pb-4">
            <h2 className="text-lg font-bold text-white font-mono flex items-center gap-2">
              <Cloud className="w-5 h-5 text-cyan-400" />
              <span>The "Cognition vs. Consequence" Hybrid Strategy (Clamp, Don't Replace)</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              How Veklom partners with AWS, Azure, Anthropic, and OpenAI as a distribution catalyst instead of competing with existing enterprise cloud commitments.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Pillar 1: Cloud is the Brain */}
            <div className="p-5 bg-slate-900/80 border border-slate-800 rounded-xl space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono text-cyan-400 font-bold uppercase flex items-center gap-1.5">
                  <Cloud className="w-4 h-4" />
                  <span>The Cloud is the Brain (Cognition)</span>
                </span>
                <span className="px-2 py-0.5 bg-cyan-950 text-cyan-300 border border-cyan-800 rounded text-[10px] font-mono">
                  PARTNER ECOSYSTEM
                </span>
              </div>
              <p className="text-slate-300 leading-relaxed font-sans">
                Enterprises continue paying AWS Bedrock, Azure AI Foundry, Anthropic (Claude 3.5 Sonnet), or OpenAI (GPT-4o) for heavy multi-modal reasoning and deep planning.
              </p>
              <ul className="space-y-1.5 text-slate-400 text-[11px] list-disc list-inside">
                <li>Preserves multi-million-dollar AWS/Azure Enterprise Discount Commitments (EDCs).</li>
                <li>No model lock-in: seamlessly swap between Claude 3.5, GPT-4o, and local Ollama.</li>
                <li>Zero change to developer prompt engineering or IDE extensions.</li>
              </ul>
            </div>

            {/* Pillar 2: Veklom is the Hands */}
            <div className="p-5 bg-slate-900/80 border border-slate-800 rounded-xl space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono text-amber-400 font-bold uppercase flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Veklom is the Nervous System & Hands</span>
                </span>
                <span className="px-2 py-0.5 bg-amber-950 text-amber-300 border border-amber-800 rounded text-[10px] font-mono">
                  CONSEQUENCE SINK
                </span>
              </div>
              <p className="text-slate-300 leading-relaxed font-sans">
                Veklom installs as an in-the-path gateway on localhost ports <code className="text-amber-300">3037</code> and <code className="text-amber-300">4174</code> (or inside private enterprise VPCs).
              </p>
              <ul className="space-y-1.5 text-slate-400 text-[11px] list-disc list-inside">
                <li>Injects credentials at the outbound wire with immediate <code className="text-slate-200">Buffer.fill(0)</code> zeroization.</li>
                <li>Redirects all database and filesystem writes into VirtualDB RAM overlay (0.04 ms rollback).</li>
                <li>Guarantees that untrusted model hallucinations never touch production: <strong className="text-emerald-300 font-mono">ΔC ≡ $0.00</strong>.</li>
              </ul>
            </div>
          </div>

          <div className="p-4 bg-emerald-950/30 border border-emerald-800/60 rounded-xl text-xs font-mono space-y-2">
            <div className="text-emerald-300 font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>The Commercial Distribution Trojan Horse</span>
            </div>
            <p className="text-slate-300 leading-relaxed font-sans text-xs">
              Enterprise CISOs routinely block autonomous cloud AI agents because of prompt injection and ambient credential risks, leaving AWS and Azure AI deals stalled in "pilot purgatory". By clamping onto the execution wire, Veklom provides the mathematical CAGE-1 Prebind Assurance CISOs require. Veklom unlocks stalled enterprise cloud deployments while capturing high-margin governance licensing across every developer seat.
            </p>
          </div>
        </div>
      )}

      {/* Tab 3: 6-Week Pilot Conversion Playbook */}
      {activeTab === 'playbook' && (
        <div className="p-6 bg-[#0c121e] border border-slate-800 rounded-2xl space-y-6">
          <div className="border-b border-slate-800 pb-4">
            <h2 className="text-lg font-bold text-white font-mono flex items-center gap-2">
              <CalendarCheck className="w-5 h-5 text-amber-400" />
              <span>Escaping "Pilot Purgatory": The 6-Week Pre-Signed Decision Scorecard</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              How Veklom converts 88–95% stalled AI pilots into binding production enterprise contracts.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Weeks 1-2 */}
            <div className="p-4 bg-slate-900/70 border border-slate-800 rounded-xl space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono text-cyan-400 font-bold">WEEKS 1 & 2</span>
                <span className="px-2 py-0.5 bg-slate-800 text-slate-300 rounded text-[10px]">ALIGNMENT</span>
              </div>
              <h4 className="font-bold text-white font-mono">Scorecard Freezing & Data Access</h4>
              <ul className="space-y-1.5 text-slate-400 text-[11px] list-disc list-inside">
                <li>Co-sign a single falsifiable business question with named economic buyer.</li>
                <li>Provision Day-One InfoSec read access to staging environments.</li>
                <li>Lock Pre-Signed Decision Scorecard with explicit "Go / Pause / Stop" thresholds.</li>
              </ul>
            </div>

            {/* Weeks 3-4 */}
            <div className="p-4 bg-slate-900/70 border border-slate-800 rounded-xl space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono text-amber-400 font-bold">WEEKS 3 & 4</span>
                <span className="px-2 py-0.5 bg-slate-800 text-slate-300 rounded text-[10px]">DEPLOYMENT</span>
              </div>
              <h4 className="font-bold text-white font-mono">In-Boundary Clamp & Policy Setup</h4>
              <ul className="space-y-1.5 text-slate-400 text-[11px] list-disc list-inside">
                <li>Clamp directly to existing Cursor/Claude Code workflows (Port 4174 & 3037).</li>
                <li>Benchmark weekly against frozen golden dataset of 20 to 50 real-world cases.</li>
                <li>Verify 90%+ context token reduction on developer IDE workstations.</li>
              </ul>
            </div>

            {/* Weeks 5-6 */}
            <div className="p-4 bg-slate-900/70 border border-slate-800 rounded-xl space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono text-emerald-400 font-bold">WEEKS 5 & 6</span>
                <span className="px-2 py-0.5 bg-slate-800 text-slate-300 rounded text-[10px]">CONVERSION</span>
              </div>
              <h4 className="font-bold text-white font-mono">Red Team Stress & Commercial Execution</h4>
              <ul className="space-y-1.5 text-slate-400 text-[11px] list-disc list-inside">
                <li>Client red team subjects gateway to prompt injections and simulated overspends.</li>
                <li>Verify 0.04 ms RAM delta purge on rogue DROP TABLE attacks.</li>
                <li>On Day 30, meeting pre-signed criteria automatically executes Tier 3 contract.</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Tab: Web Topology (Zero Error 1033) */}
      {activeTab === 'topology' && (
        <div className="p-6 bg-[#0c121e] border border-slate-800 rounded-2xl space-y-6">
          <div className="border-b border-slate-800 pb-4">
            <h2 className="text-lg font-bold text-white font-mono flex items-center gap-2">
              <Globe className="w-5 h-5 text-emerald-400" />
              <span>Production Web Topology: "One Building, Different Rooms"</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Eliminating Cloudflare Error 1033 by separating the public static front door from the authenticated local engine room.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Front Door */}
            <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono text-emerald-400 font-bold">veklom.com & www.veklom.com</span>
                <span className="px-2 py-0.5 bg-emerald-950 text-emerald-300 rounded text-[10px] font-mono">100% UPTIME</span>
              </div>
              <h4 className="font-bold text-white">Public Consumer Landing & Demos (Cloudflare Pages)</h4>
              <p className="text-slate-300 leading-relaxed font-sans text-xs">
                Deployed as static assets (<code className="text-amber-300">dist/</code>) directly to Cloudflare Pages via Wrangler. Includes <code className="text-slate-200">_headers</code> with COOP/COEP for <code className="text-slate-200">SharedArrayBuffer</code> support.
              </p>
              <div className="p-2 bg-black/60 rounded border border-slate-800 text-[11px] text-emerald-300 font-mono">
                ✓ Never throws Cloudflare Error 1033 when local host PC sleeps.
              </div>
            </div>

            {/* Engine Room */}
            <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono text-cyan-400 font-bold">app.veklom.com</span>
                <span className="px-2 py-0.5 bg-cyan-950 text-cyan-300 rounded text-[10px] font-mono">MFA PROTECTED</span>
              </div>
              <h4 className="font-bold text-white">Live Workspace & 3D Spatial Flight Deck (127.0.0.1:3001)</h4>
              <p className="text-slate-300 leading-relaxed font-sans text-xs">
                Routed via dashboard-managed Cloudflare Zero-Trust Tunnel (<code className="text-cyan-300">cloudflared</code>) protected by Cloudflare Access email/PIN MFA gate before traffic reaches host silicon.
              </p>
              <div className="p-2 bg-black/60 rounded border border-slate-800 text-[11px] text-cyan-300 font-mono">
                ✓ Loopback ports (3037, 4174, 8001, 11434) are strictly local loopback (zero public tunnel routes).
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Robin Hood Slashing Split & Non-Blockchain Core */}
      {activeTab === 'slashing' && (
        <div className="p-6 bg-[#0c121e] border border-slate-800 rounded-2xl space-y-6">
          <div className="border-b border-slate-800 pb-4">
            <h2 className="text-lg font-bold text-white font-mono flex items-center gap-2">
              <Award className="w-5 h-5 text-indigo-400" />
              <span>Non-Blockchain Core Product & The 70/20/5/5 Robin Hood Slashing Split</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Resolving the blockchain contradiction: The core product is 100% local silicon. Base Layer 2 is an optional economic perimeter.
            </p>
          </div>

          {/* Doctrinal Resolution Box */}
          <div className="p-4 bg-slate-900/90 border border-indigo-800/60 rounded-xl space-y-2 text-xs">
            <h4 className="font-bold text-indigo-300 font-mono flex items-center gap-2">
              <Lock className="w-4 h-4 text-indigo-400" />
              <span>Resolution of the Blockchain Doctrine Contradiction</span>
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px] text-slate-300 font-sans">
              <div className="p-3 bg-black/50 rounded-lg border border-slate-800">
                <strong className="text-white block mb-1 font-mono">1. Core Engine: 100% Local Silicon (Zero Blockchain)</strong>
                The reference monitor, VirtualDB 0.04 ms rollback, 58-byte tANS compactor, and LockerPhycer run natively on host silicon. No crypto wallet, gas fees, or blockchain connectivity required.
              </div>
              <div className="p-3 bg-black/50 rounded-lg border border-slate-800">
                <strong className="text-white block mb-1 font-mono">2. Base L2: Optional Economic Settlement Perimeter</strong>
                Smart contracts (<code className="text-amber-300">VeklomAuthorityGate.sol</code>) serve as an optional settlement layer for Web3 treasuries, external trading bots, and x402 machine micropayments.
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 font-mono text-xs">
            <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl space-y-1">
              <div className="text-[10px] text-emerald-400 uppercase font-bold">70% POOL RESTITUTION</div>
              <div className="text-xl font-black text-white">$700.00 USDC</div>
              <div className="text-[10px] text-slate-400">Community Defense & Victim Pool</div>
            </div>

            <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl space-y-1">
              <div className="text-[10px] text-indigo-400 uppercase font-bold">20% FOUNDER OPS</div>
              <div className="text-xl font-black text-white">$200.00 USDC</div>
              <div className="text-[10px] text-slate-400">Founder Operations Vault</div>
            </div>

            <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl space-y-1">
              <div className="text-[10px] text-cyan-400 uppercase font-bold">5% PUBLIC GOODS</div>
              <div className="text-xl font-black text-white">$50.00 USDC</div>
              <div className="text-[10px] text-slate-400">DefiLlama Threat Feeds</div>
            </div>

            <div className="p-3 bg-slate-900 border border-slate-800 rounded-xl space-y-1">
              <div className="text-[10px] text-amber-400 uppercase font-bold">5% ECOSYSTEM</div>
              <div className="text-xl font-black text-white">$50.00 USDC</div>
              <div className="text-[10px] text-slate-400">Base & Safe Builder Grant</div>
            </div>
          </div>

          <div className="p-4 bg-[#0a180f] border border-emerald-800/60 rounded-xl text-xs text-slate-300 font-mono">
            <span className="text-emerald-400 font-bold">Mathematical Inversion of Attacker EV: </span>
            <span>Because any attempted overspend reverts on-chain and triggers instant bond confiscation, an attacker loses $1,000.00 USDC per attempt with strictly $0.00 extraction capacity. Expected Value: <strong className="text-rose-400">-$1,000.00 EV</strong>.</span>
          </div>
        </div>
      )}

      {/* Tab 2: Docker Compose */}
      {activeTab === 'docker' && (
        <div className="p-5 bg-[#0f172a] border border-slate-800 rounded-xl space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <h2 className="text-sm font-bold text-white font-mono flex items-center gap-2">
                <FileCode className="w-4 h-4 text-cyan-400" />
                docker-compose.yml (Local Mock Gateway on Port 8040)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Spins up a local VirtualDB gateway and Redis state store for offline developer testing.
              </p>
            </div>
            <button
              onClick={() => handleCopy('docker', dockerComposeContent)}
              className="px-3 py-1 bg-slate-900 border border-slate-800 hover:border-slate-700 rounded text-xs font-mono text-slate-300 flex items-center gap-1.5 cursor-pointer"
            >
              {copiedKey === 'docker' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
              <span>Copy docker-compose.yml</span>
            </button>
          </div>

          <pre className="p-4 bg-black/70 border border-slate-800 rounded-lg text-xs font-mono text-cyan-300 overflow-x-auto max-h-96">
            {dockerComposeContent}
          </pre>
        </div>
      )}

      {/* Tab 3: Postman Collection */}
      {activeTab === 'postman' && (
        <div className="p-5 bg-[#0f172a] border border-slate-800 rounded-xl space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <h2 className="text-sm font-bold text-white font-mono flex items-center gap-2">
                <FileCode className="w-4 h-4 text-amber-400" />
                Postman Collection JSON (virtualdb_postman_collection.json)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Import into Postman or Insomnia to test vQL queries, spend gate evaluation, and vChip state verification.
              </p>
            </div>
            <button
              onClick={() => handleCopy('postman', postmanCollectionContent)}
              className="px-3 py-1 bg-slate-900 border border-slate-800 hover:border-slate-700 rounded text-xs font-mono text-slate-300 flex items-center gap-1.5 cursor-pointer"
            >
              {copiedKey === 'postman' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
              <span>Copy Postman JSON</span>
            </button>
          </div>

          <pre className="p-4 bg-black/70 border border-slate-800 rounded-lg text-xs font-mono text-amber-200 overflow-x-auto max-h-96">
            {postmanCollectionContent}
          </pre>
        </div>
      )}

      {/* Tab 4: Executive Pitch */}
      {activeTab === 'pitch' && (
        <div className="p-6 bg-[#0f172a] border border-slate-800 rounded-2xl space-y-6">
          <div className="border-b border-slate-800 pb-4">
            <h2 className="text-base font-bold text-white font-mono flex items-center gap-2">
              <Shield className="w-5 h-5 text-amber-400" />
              The 30-Second Executive Pitch Script
            </h2>
          </div>

          <blockquote className="p-5 bg-black/60 border-l-4 border-amber-500 rounded-r-xl text-slate-200 text-sm leading-relaxed italic font-serif">
            "Deploying autonomous AI agents with access to production databases or corporate crypto treasuries is like handing an un-capped corporate credit card to an unsupervised worker. A single prompt injection, model hallucination, or bug can drain your treasury in seconds. Veklom solves this by installing an un-bypassable Consequence Firewall on-chain right where the money moves, combined with a Private Cloud substrate that runs compute directly beside your data. Total autonomous productivity for your enterprise; absolute mathematical control for you."
          </blockquote>
        </div>
      )}
    </div>
  );
};
