import React, { useState } from 'react';
import {
  Network,
  Server,
  Cloud,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Zap,
  Shield,
  Activity,
  ArrowRight
} from 'lucide-react';
import { FederationProvider } from '../types';

interface FederationProviderInterfaceProps {
  providers: FederationProvider[];
  onToggleProviderStatus: (id: string) => void;
}

export const FederationProviderInterface: React.FC<FederationProviderInterfaceProps> = ({
  providers,
  onToggleProviderStatus
}) => {
  const [selectedProviderId, setSelectedProviderId] = useState<string>(providers[0]?.id || '');
  const [testPayloadDestination, setTestPayloadDestination] = useState<string>('auto');
  const [routingVerdict, setRoutingVerdict] = useState<{
    target: string;
    reason: string;
    localityPct: number;
    latencyMs: number;
  } | null>(null);

  const selectedProvider = providers.find((p) => p.id === selectedProviderId) || providers[0];

  const handleSimulateRouting = () => {
    // Computeless priority rule: Bare-Metal first, cloud overflow only if capacity exhausted
    if (testPayloadDestination === 'auto' || testPayloadDestination === 'bare-metal') {
      setRoutingVerdict({
        target: 'Bare-Metal Fabric (Owned Local ds-veklom)',
        reason: 'Target dataset is resident on local NVMe storage. Locality invariant satisfied. Zero cloud egress.',
        localityPct: 100,
        latencyMs: 0.4
      });
    } else {
      setRoutingVerdict({
        target: 'AWS Sovereign Enclave (us-east-1)',
        reason: 'Cloud overflow route engaged. Confidential VM attested via FIPS 140-3 HSM key.',
        localityPct: 0,
        latencyMs: 38.2
      });
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="border-b border-slate-800 pb-4">
        <div className="flex items-center gap-2 text-xs font-mono text-cyan-400">
          <Network className="w-4 h-4" />
          <span>MULTI-CLOUD PROVIDER FEDERATION & TOPOLOGY MAPPING</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-white mt-1">
          Federation Provider Interface
        </h1>
        <p className="text-xs text-slate-400 mt-1 max-w-3xl leading-relaxed">
          Federate bare-metal infrastructure, confidential cloud enclaves, and on-premises datacenters into a single unified substrate. Enforces strict zero-ambient authority across provider boundaries with cryptographic state attestation.
        </p>
      </div>

      {/* Provider Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {providers.map((prov) => {
          const isSelected = prov.id === selectedProvider?.id;
          return (
            <div
              key={prov.id}
              onClick={() => setSelectedProviderId(prov.id)}
              className={`p-4 rounded-xl border transition-all cursor-pointer ${
                isSelected
                  ? 'bg-[#0f172a] border-cyan-500/60 ring-1 ring-cyan-500/30'
                  : 'bg-[#0d131f] border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-slate-400 text-[10px] uppercase truncate">{prov.type}</span>
                <span
                  className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${
                    prov.status === 'ACTIVE'
                      ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {prov.status}
                </span>
              </div>

              <div className="mt-2 font-bold text-white text-sm font-mono truncate">
                {prov.name}
              </div>

              <div className="mt-3 pt-3 border-t border-slate-800/80 space-y-1 text-xs text-slate-400 font-mono">
                <div className="flex justify-between">
                  <span>Region:</span>
                  <span className="text-slate-200">{prov.region}</span>
                </div>
                <div className="flex justify-between">
                  <span>Ping Latency:</span>
                  <span className={prov.pingMs < 5 ? 'text-emerald-400 font-bold' : 'text-slate-300'}>
                    {prov.pingMs} ms
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Locality:</span>
                  <span className={prov.dataLocalityPct === 100 ? 'text-emerald-400 font-bold' : 'text-slate-300'}>
                    {prov.dataLocalityPct}%
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* 2-Column Provider Topology & Routing Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Provider Topology Specs (7 cols) */}
        {selectedProvider && (
          <div className="lg:col-span-7 p-5 bg-[#0f172a] border border-slate-800 rounded-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="text-sm font-bold text-white font-mono flex items-center gap-2">
                <Server className="w-4 h-4 text-cyan-400" />
                PROVIDER TOPOLOGY: {selectedProvider.name}
              </h2>
              <button
                onClick={() => onToggleProviderStatus(selectedProvider.id)}
                className="px-2.5 py-1 bg-slate-900 border border-slate-800 hover:border-slate-700 rounded text-xs font-mono text-slate-300 cursor-pointer"
              >
                Toggle {selectedProvider.status === 'ACTIVE' ? 'Standby' : 'Active'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs font-mono">
              <div className="p-3 bg-slate-900/80 border border-slate-800 rounded-lg">
                <div className="text-slate-500 text-[10px]">CPU CAPACITY:</div>
                <div className="text-base text-white font-bold">{selectedProvider.cpuCapacityGhz} GHz</div>
              </div>
              <div className="p-3 bg-slate-900/80 border border-slate-800 rounded-lg">
                <div className="text-slate-500 text-[10px]">MEMORY POOL:</div>
                <div className="text-base text-white font-bold">{selectedProvider.ramCapacityGb} GB</div>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1.5 border-b border-slate-800 font-mono">
                <span className="text-slate-400">Gateway URI:</span>
                <code className="text-amber-300">{selectedProvider.endpoint}</code>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-800 font-mono">
                <span className="text-slate-400">Zero-Ambient Isolation:</span>
                <span className="text-emerald-400 font-bold">Enforced (Ephemeral Leases)</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-800 font-mono">
                <span className="text-slate-400">Evidence Lineage:</span>
                <span className="text-slate-200">FRE 902 Dual-State Ledger</span>
              </div>
            </div>
          </div>
        )}

        {/* Right: Dynamic Workload Router (5 cols) */}
        <div className="lg:col-span-5 p-5 bg-[#0f172a] border border-slate-800 rounded-xl space-y-4">
          <div className="border-b border-slate-800 pb-3">
            <h2 className="text-sm font-bold text-white font-mono flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-400" />
              Dynamic Locality Router
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Tests autonomous compute placement across federated nodes.
            </p>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block text-slate-400 mb-1 font-mono">Target Destination Preference</label>
              <select
                value={testPayloadDestination}
                onChange={(e) => setTestPayloadDestination(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 font-mono text-slate-200 focus:outline-none focus:border-amber-500"
              >
                <option value="auto">Automatic (Locality First - 100% Owned)</option>
                <option value="bare-metal">Force Bare-Metal Only</option>
                <option value="cloud-overflow">Simulate Cloud Overflow (AWS Enclave)</option>
              </select>
            </div>

            <button
              onClick={handleSimulateRouting}
              className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg text-xs font-mono cursor-pointer transition-colors shadow-md"
            >
              Evaluate Locality Routing
            </button>

            {routingVerdict && (
              <div className="p-3.5 bg-black/60 border border-slate-800 rounded-lg space-y-2 font-mono text-xs animate-fadeIn">
                <div className="flex items-center justify-between text-emerald-400 font-bold">
                  <span>✓ Routed: {routingVerdict.target}</span>
                  <span>{routingVerdict.latencyMs} ms</span>
                </div>
                <p className="text-[11px] text-slate-300 font-sans leading-relaxed">
                  {routingVerdict.reason}
                </p>
                <div className="text-[10px] text-slate-400 border-t border-slate-800 pt-1 flex justify-between">
                  <span>Data Locality: {routingVerdict.localityPct}%</span>
                  <span>Cloud Compute: {routingVerdict.localityPct === 100 ? '0.00 USD' : '0.04 USD'}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
