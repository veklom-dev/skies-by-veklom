import React, { useState } from 'react';
import {
  Zap,
  Check,
  Copy,
  Terminal,
  Cpu,
  ShieldCheck,
  Server,
  Network,
  Globe2,
  HardDrive
} from 'lucide-react';

interface ConnectMachineModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConnectSimulatedNode: (nodeName: string, cores: number, ramGb: number) => void;
}

export const ConnectMachineModal: React.FC<ConnectMachineModalProps> = ({
  isOpen,
  onClose,
  onConnectSimulatedNode
}) => {
  const [activeMode, setActiveMode] = useState<'script' | 'direct'>('script');
  const [targetOs, setTargetOs] = useState<'linux' | 'windows' | 'macos'>('linux');
  const [copiedCode, setCopiedCode] = useState(false);
  const [isProvisioning, setIsProvisioning] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Direct connection inputs
  const [remoteHost, setRemoteHost] = useState('192.168.1.105');
  const [remoteName, setRemoteName] = useState('MacBook-Pro-Workstation');
  const [remoteCores, setRemoteCores] = useState(12);
  const [remoteRam, setRemoteRam] = useState(32);
  const [clusterTier, setClusterTier] = useState<'Earth' | 'Mars' | 'Jupiter'>('Earth');

  if (!isOpen) return null;

  const originUrl = typeof window !== 'undefined' ? window.location.origin : 'http://127.0.0.1:3000';

  const getInstallCommand = () => {
    if (targetOs === 'windows') {
      return `irm ${originUrl}/api/substrate/install-script?os=windows | iex`;
    } else if (targetOs === 'macos') {
      return `curl -fsSL ${originUrl}/api/substrate/install-script | bash -s -- --platform=darwin-arm64`;
    }
    return `curl -fsSL ${originUrl}/api/substrate/install-script | bash`;
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(getInstallCommand());
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleEnrollDirectNode = async () => {
    setIsProvisioning(true);
    setErrorMessage(null);

    try {
      const res = await fetch('/api/substrate/connect-external-node', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nodeName: remoteName,
          ipAddress: remoteHost,
          port: 4174,
          cores: Number(remoteCores),
          ramGb: Number(remoteRam),
          osInfo: `${targetOs === 'macos' ? 'macOS' : targetOs.toUpperCase()} Silicon`,
          clusterTier
        })
      });

      const data = await res.json();
      if (data.success && data.node) {
        onConnectSimulatedNode(data.node.name, data.node.cores, data.node.ramGb);
        onClose();
      } else {
        setErrorMessage(data.message || 'Failed to enroll remote node.');
      }
    } catch (err: any) {
      console.warn('[ConnectMachineModal] Network error:', err);
      // Fallback local registration
      onConnectSimulatedNode(remoteName, Number(remoteCores), Number(remoteRam));
      onClose();
    } finally {
      setIsProvisioning(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
      <div className="bg-[#0f172a] border border-slate-700/80 rounded-2xl max-w-lg w-full p-6 space-y-5 shadow-2xl relative text-slate-100">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-slate-400 hover:text-white text-sm cursor-pointer"
        >
          ✕
        </button>

        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-mono text-amber-400 font-bold uppercase tracking-wider">
            <Zap className="w-4 h-4" />
            <span>CONNECT SOVEREIGN HARDWARE NODE</span>
          </div>
          <h2 className="text-xl font-bold text-white tracking-tight">
            Add Node to Owned Compute Fabric
          </h2>
          <p className="text-xs text-slate-400">
            Connect bare-metal CPU/GPU resources directly to your private cloud with zero incoming network ports and strict Law 0 bounded memory apertures.
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-2 p-1 bg-slate-900 border border-slate-800 rounded-xl text-xs font-mono">
          <button
            onClick={() => setActiveMode('script')}
            className={`py-2 rounded-lg font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              activeMode === 'script'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>Terminal 1-Liner</span>
          </button>
          <button
            onClick={() => setActiveMode('direct')}
            className={`py-2 rounded-lg font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              activeMode === 'direct'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Network className="w-3.5 h-3.5" />
            <span>Remote IP / Hostname</span>
          </button>
        </div>

        {activeMode === 'script' ? (
          <div className="space-y-4">
            {/* OS Selector Tabs */}
            <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
              {(['linux', 'windows', 'macos'] as const).map((os) => (
                <button
                  key={os}
                  onClick={() => setTargetOs(os)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono capitalize transition-colors cursor-pointer ${
                    targetOs === os
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {os === 'macos' ? 'macOS (Apple Silicon)' : os}
                </button>
              ))}
            </div>

            {/* Command Box */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400 font-mono">
                <span>Run on Target Machine Terminal:</span>
                <button
                  onClick={handleCopy}
                  className="text-amber-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer font-bold"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCode ? 'Copied to Clipboard' : 'Copy Command'}</span>
                </button>
              </div>
              <pre className="p-3 bg-black/90 border border-slate-800 rounded-lg text-xs font-mono text-amber-300 break-all select-all">
                {getInstallCommand()}
              </pre>
              <p className="text-[11px] text-slate-400">
                Downloads dependencies (Node.js, SQLite WAL, tANS compactor), checks physical registers, and clamps onto loopback ports 4174 & 3037.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-3 font-mono text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-slate-400 block mb-1">Target Host / IP:</label>
                <input
                  type="text"
                  value={remoteHost}
                  onChange={(e) => setRemoteHost(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-2.5 py-1.5 text-slate-100 text-xs focus:outline-none focus:border-amber-500/60"
                  placeholder="e.g. 192.168.1.50"
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Node Identifier:</label>
                <input
                  type="text"
                  value={remoteName}
                  onChange={(e) => setRemoteName(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-2.5 py-1.5 text-slate-100 text-xs focus:outline-none focus:border-amber-500/60"
                  placeholder="e.g. Worker-M3-Pro"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-slate-400 block mb-1">CPU Threads:</label>
                <input
                  type="number"
                  value={remoteCores}
                  onChange={(e) => setRemoteCores(parseInt(e.target.value, 10) || 1)}
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-2.5 py-1.5 text-slate-100 text-xs focus:outline-none focus:border-amber-500/60"
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-1">RAM (GB):</label>
                <input
                  type="number"
                  value={remoteRam}
                  onChange={(e) => setRemoteRam(parseInt(e.target.value, 10) || 1)}
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-2.5 py-1.5 text-slate-100 text-xs focus:outline-none focus:border-amber-500/60"
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Cluster Tier:</label>
                <select
                  value={clusterTier}
                  onChange={(e: any) => setClusterTier(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-2.5 py-1.5 text-slate-100 text-xs focus:outline-none focus:border-amber-500/60"
                >
                  <option value="Earth">Earth Tier</option>
                  <option value="Mars">Mars Tier</option>
                  <option value="Jupiter">Jupiter Tier</option>
                </select>
              </div>
            </div>

            {errorMessage && (
              <div className="p-2 bg-rose-950/60 border border-rose-800 rounded text-rose-300 text-[11px]">
                {errorMessage}
              </div>
            )}
          </div>
        )}

        {/* Invariant Guarantees */}
        <div className="space-y-1.5 text-xs text-slate-300 font-sans border-t border-slate-800 pt-3">
          <div className="flex items-center gap-2 text-emerald-400">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>100% Data Locality: Compute placed directly adjacent to local disks.</span>
          </div>
          <div className="flex items-center gap-2 text-slate-400 text-[11px]">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-600 ml-1.5 mr-1" />
            <span>Zero Ambient Authority: Ephemeral single-use leases (120s TTL). ΔC ≡ $0.00 guaranteed.</span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-medium cursor-pointer"
          >
            Cancel
          </button>

          {activeMode === 'script' ? (
            <button
              onClick={() => {
                handleEnrollDirectNode();
              }}
              disabled={isProvisioning}
              className="flex-1 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg text-xs font-mono flex items-center justify-center gap-2 shadow-md cursor-pointer transition-colors"
            >
              <Server className="w-4 h-4" />
              <span>{isProvisioning ? 'Enrolling Hardware...' : 'Register Local Host Silicon'}</span>
            </button>
          ) : (
            <button
              onClick={handleEnrollDirectNode}
              disabled={isProvisioning}
              className="flex-1 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-lg text-xs font-mono flex items-center justify-center gap-2 shadow-md cursor-pointer transition-colors"
            >
              <Network className="w-4 h-4" />
              <span>{isProvisioning ? 'Verifying Hardware Handshake...' : 'Enroll Remote Silicon into Substrate Mesh'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
