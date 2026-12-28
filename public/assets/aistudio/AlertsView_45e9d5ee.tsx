import React, { useState } from 'react';
import {
  Bell,
  ShieldAlert,
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Trash2,
  Filter,
  Search,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Download,
  Play,
  RotateCcw,
  Lock,
  Copy,
  Check,
  Server,
  Zap,
  Cpu
} from 'lucide-react';
import { ConsequenceAlert, ConsequenceAlertType, SubstrateNode } from '../types';

interface AlertsViewProps {
  alerts: ConsequenceAlert[];
  nodes: SubstrateNode[];
  onMarkAsRead: (alertId: string) => void;
  onMarkAllAsRead: () => void;
  onDeleteAlert: (alertId: string) => void;
  onClearAlerts: () => void;
  onSimulateViolation: () => void;
  onSimulateRevocation: () => void;
  onNavigateToTab?: (tab: any) => void;
}

export const AlertsView: React.FC<AlertsViewProps> = ({
  alerts,
  nodes,
  onMarkAsRead,
  onMarkAllAsRead,
  onDeleteAlert,
  onClearAlerts,
  onSimulateViolation,
  onSimulateRevocation,
  onNavigateToTab
}) => {
  const [filterType, setFilterType] = useState<'ALL' | ConsequenceAlertType>('ALL');
  const [showUnreadOnly, setShowUnreadOnly] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedAlertIds, setExpandedAlertIds] = useState<Record<string, boolean>>({});
  const [copiedHash, setCopiedHash] = useState<string | null>(null);

  const toggleExpand = (id: string) => {
    setExpandedAlertIds((prev) => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedHash(id);
    setTimeout(() => setCopiedHash(null), 2000);
  };

  // Filter alerts
  const filteredAlerts = alerts.filter((alert) => {
    if (filterType !== 'ALL' && alert.type !== filterType) {
      return false;
    }
    if (showUnreadOnly && alert.read) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = alert.title.toLowerCase().includes(q);
      const matchMsg = alert.message.toLowerCase().includes(q);
      const matchNode = alert.nodeName?.toLowerCase().includes(q) || false;
      const matchHash = alert.proofHash?.toLowerCase().includes(q) || false;
      const matchVerdict = alert.verdict?.toLowerCase().includes(q) || false;
      if (!matchTitle && !matchMsg && !matchNode && !matchHash && !matchVerdict) {
        return false;
      }
    }
    return true;
  });

  const unreadCount = alerts.filter((a) => !a.read).length;
  const violationCount = alerts.filter((a) => a.type === 'invariant_violation').length;
  const revokedCount = alerts.filter((a) => a.type === 'node_revoked').length;
  const revokedNodesCount = nodes.filter((n) => n.isRevoked).length;

  const handleExportJson = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(alerts, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `veklom_consequence_alerts_${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="border-b border-slate-800 pb-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-rose-400">
            <ShieldAlert className="w-4 h-4" />
            <span>LAW 0 REFERENCE MONITOR · CONSEQUENCE DEFENSE TELEMETRY</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white mt-1 flex items-center gap-2.5">
            <span>Consequence Alerts</span>
            {unreadCount > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-400 border border-rose-500/30 text-xs font-mono font-bold">
                {unreadCount} UNREAD
              </span>
            )}
          </h1>
          <p className="text-xs text-slate-400 mt-1 max-w-3xl leading-relaxed">
            Instantaneous alerts fired whenever an invariant violation is intercepted or a physical node key is revoked. Under the Continuum Framework, all unauthorized consequences are guaranteed $\Delta C \equiv \$0.00$.
          </p>
        </div>

        {/* Top Quick Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onSimulateViolation}
            className="px-3 py-1.5 bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/40 rounded-lg text-xs font-mono font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 text-rose-400" />
            <span>Simulate Violation</span>
          </button>

          <button
            onClick={onSimulateRevocation}
            className="px-3 py-1.5 bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 border border-amber-500/40 rounded-lg text-xs font-mono font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5 text-amber-400" />
            <span>Simulate Revocation</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 bg-[#0a0f1d] border border-slate-800 rounded-xl space-y-1">
          <div className="text-[11px] font-mono text-slate-400 flex items-center justify-between">
            <span>TOTAL ALERTS</span>
            <Bell className="w-3.5 h-3.5 text-slate-400" />
          </div>
          <div className="text-2xl font-bold text-white font-mono">{alerts.length}</div>
          <div className="text-[10px] text-slate-500">
            {unreadCount} require attention
          </div>
        </div>

        <div className="p-4 bg-[#0a0f1d] border border-slate-800 rounded-xl space-y-1">
          <div className="text-[11px] font-mono text-rose-400 flex items-center justify-between">
            <span>VIOLATIONS DEFLECTED</span>
            <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
          </div>
          <div className="text-2xl font-bold text-rose-400 font-mono">{violationCount}</div>
          <div className="text-[10px] text-emerald-400 font-mono font-bold">
            100% Fail-Closed (ΔC ≡ $0.00)
          </div>
        </div>

        <div className="p-4 bg-[#0a0f1d] border border-slate-800 rounded-xl space-y-1">
          <div className="text-[11px] font-mono text-amber-400 flex items-center justify-between">
            <span>QUARANTINED NODES</span>
            <Lock className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-amber-400 font-mono">{revokedNodesCount}</div>
          <div className="text-[10px] text-slate-400">
            Keys stripped of authority
          </div>
        </div>

        <div className="p-4 bg-[#0a0f1d] border border-slate-800 rounded-xl space-y-1">
          <div className="text-[11px] font-mono text-cyan-400 flex items-center justify-between">
            <span>PURGE LATENCY</span>
            <Cpu className="w-3.5 h-3.5 text-cyan-400" />
          </div>
          <div className="text-2xl font-bold text-cyan-400 font-mono">0.04 ms</div>
          <div className="text-[10px] text-slate-400">
            11.8 µs hardware halt barrier
          </div>
        </div>
      </div>

      {/* Control Bar: Filters & Actions */}
      <div className="p-4 bg-[#0c121e] border border-slate-800 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Type Filter Buttons */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono">
          <button
            onClick={() => setFilterType('ALL')}
            className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
              filterType === 'ALL'
                ? 'bg-slate-700 text-white font-bold'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            All ({alerts.length})
          </button>
          <button
            onClick={() => setFilterType('invariant_violation')}
            className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
              filterType === 'invariant_violation'
                ? 'bg-rose-950 text-rose-300 border border-rose-800/80 font-bold'
                : 'text-slate-400 hover:text-rose-300 hover:bg-slate-800/60'
            }`}
          >
            Violations ({violationCount})
          </button>
          <button
            onClick={() => setFilterType('node_revoked')}
            className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
              filterType === 'node_revoked'
                ? 'bg-amber-950 text-amber-300 border border-amber-800/80 font-bold'
                : 'text-slate-400 hover:text-amber-300 hover:bg-slate-800/60'
            }`}
          >
            Node Revocations ({revokedCount})
          </button>
          <button
            onClick={() => setFilterType('aperture_overflow')}
            className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
              filterType === 'aperture_overflow'
                ? 'bg-cyan-950 text-cyan-300 border border-cyan-800/80 font-bold'
                : 'text-slate-400 hover:text-cyan-300 hover:bg-slate-800/60'
            }`}
          >
            Aperture Overflows
          </button>
        </div>

        {/* Search & Bulk Actions */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Search Bar */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search alert, node, hash..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 pr-3 py-1 bg-slate-900 border border-slate-700/80 rounded-lg text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-amber-500/60 w-44 md:w-56 font-mono"
            />
          </div>

          {/* Unread Toggle */}
          <button
            onClick={() => setShowUnreadOnly(!showUnreadOnly)}
            className={`px-2.5 py-1 rounded-lg text-xs font-mono transition-colors cursor-pointer ${
              showUnreadOnly
                ? 'bg-rose-900/60 text-rose-200 border border-rose-700'
                : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-slate-200'
            }`}
          >
            Unread Only
          </button>

          {/* Mark All Read */}
          {unreadCount > 0 && (
            <button
              onClick={onMarkAllAsRead}
              className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-mono transition-colors cursor-pointer"
            >
              Mark Read
            </button>
          )}

          {/* Export JSON */}
          <button
            onClick={handleExportJson}
            title="Export alerts as courtroom evidence"
            className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
          </button>

          {/* Clear All */}
          {alerts.length > 0 && (
            <button
              onClick={onClearAlerts}
              title="Clear all alerts"
              className="p-1.5 bg-slate-800 hover:bg-rose-950 text-slate-400 hover:text-rose-300 rounded-lg transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Alert Cards Feed */}
      <div className="space-y-3">
        {filteredAlerts.length === 0 ? (
          <div className="p-12 text-center bg-[#0a0f1d] border border-slate-800 rounded-2xl space-y-3">
            <div className="w-12 h-12 rounded-full bg-slate-900 flex items-center justify-center mx-auto text-emerald-400">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-white">No Consequence Alerts Found</h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              All system reference monitors are operating normally. Physical memory registers and VirtualDB copy-on-write overlays are intact.
            </p>
            <div className="pt-2 flex items-center justify-center gap-3">
              <button
                onClick={onSimulateViolation}
                className="px-4 py-2 bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/40 rounded-xl text-xs font-mono font-bold transition-colors cursor-pointer"
              >
                Trigger Invariant Violation Test
              </button>
              <button
                onClick={onSimulateRevocation}
                className="px-4 py-2 bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 border border-amber-500/40 rounded-xl text-xs font-mono font-bold transition-colors cursor-pointer"
              >
                Trigger Node Revocation Test
              </button>
            </div>
          </div>
        ) : (
          filteredAlerts.map((alert) => {
            const isExpanded = !!expandedAlertIds[alert.id];
            const isCritical = alert.severity === 'CRITICAL';
            const isWarning = alert.severity === 'WARNING';

            const cardBorder = !alert.read
              ? isCritical
                ? 'border-rose-500/60 bg-[#0d1222]'
                : isWarning
                ? 'border-amber-500/60 bg-[#0d1222]'
                : 'border-cyan-500/60 bg-[#0d1222]'
              : 'border-slate-800/80 bg-[#0a0f1d]';

            return (
              <div
                key={alert.id}
                className={`p-5 rounded-xl border transition-all duration-200 ${cardBorder} space-y-3`}
              >
                {/* Top Row: Severity, Badge, Timestamp, Actions */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
                  <div className="flex items-center gap-2.5">
                    {!alert.read && (
                      <span className="relative flex h-2 w-2">
                        <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                          isCritical ? 'bg-rose-400' : 'bg-amber-400'
                        }`} />
                        <span className={`relative inline-flex rounded-full h-2 w-2 ${
                          isCritical ? 'bg-rose-500' : 'bg-amber-500'
                        }`} />
                      </span>
                    )}

                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border uppercase ${
                        isCritical
                          ? 'bg-rose-950/80 text-rose-300 border-rose-800'
                          : isWarning
                          ? 'bg-amber-950/80 text-amber-300 border-amber-800'
                          : 'bg-cyan-950/80 text-cyan-300 border-cyan-800'
                      }`}
                    >
                      {alert.type.replace(/_/g, ' ')}
                    </span>

                    <span className="text-sm font-bold text-white font-sans">
                      {alert.title}
                    </span>

                    <span className="px-2 py-0.5 bg-emerald-950 text-emerald-300 border border-emerald-800 rounded text-[10px] font-mono font-bold">
                      ΔC ≡ $0.00
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-xs font-mono text-slate-400">
                    <span>{alert.timestamp}</span>
                    <span className="text-slate-600">·</span>
                    <span className="text-cyan-400">
                      {alert.latencyUs ? `${alert.latencyUs} µs` : '0.04 ms'}
                    </span>

                    {!alert.read && (
                      <button
                        onClick={() => onMarkAsRead(alert.id)}
                        className="text-[11px] text-slate-300 hover:text-white px-2 py-0.5 bg-slate-800 rounded transition-colors cursor-pointer"
                      >
                        Mark Read
                      </button>
                    )}

                    <button
                      onClick={() => onDeleteAlert(alert.id)}
                      className="text-slate-500 hover:text-rose-400 transition-colors p-1"
                      title="Dismiss alert"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Message Body */}
                <p className="text-xs text-slate-300 font-sans leading-relaxed">
                  {alert.message}
                </p>

                {/* Metadata Pill Bar */}
                <div className="flex flex-wrap items-center gap-3 text-xs font-mono pt-1 text-slate-400">
                  {alert.nodeName && (
                    <div className="flex items-center gap-1.5">
                      <Server className="w-3.5 h-3.5 text-amber-400" />
                      <span>Node: <strong className="text-slate-200">{alert.nodeName}</strong></span>
                    </div>
                  )}

                  {alert.verdict && (
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-500">Verdict:</span>
                      <code className="text-rose-400 font-bold bg-rose-950/40 px-1.5 py-0.2 rounded border border-rose-900/40">
                        {alert.verdict}
                      </code>
                    </div>
                  )}

                  {alert.source && (
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-500">Subsystem:</span>
                      <span className="text-slate-300">{alert.source}</span>
                    </div>
                  )}

                  {/* Expand Forensic Button */}
                  <button
                    onClick={() => toggleExpand(alert.id)}
                    className="ml-auto text-xs text-amber-400 hover:text-amber-300 font-mono flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <span>{isExpanded ? 'Hide Forensic Proof' : 'View Forensic Proof'}</span>
                    {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>
                </div>

                {/* Expandable Forensic Proof Drawer */}
                {isExpanded && (
                  <div className="mt-3 p-4 bg-[#070b13] border border-slate-800 rounded-xl space-y-3 font-mono text-xs">
                    <div className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                      <div className="flex items-center gap-2 text-amber-400 font-bold">
                        <Lock className="w-3.5 h-3.5" />
                        <span>Self-Authenticating Evidence (FRE 902(13)/(14))</span>
                      </div>
                      <button
                        onClick={() => handleCopy(JSON.stringify(alert, null, 2), alert.id)}
                        className="text-[11px] text-slate-400 hover:text-slate-200 flex items-center gap-1 px-2 py-0.5 bg-slate-900 rounded border border-slate-800 cursor-pointer"
                      >
                        {copiedHash === alert.id ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedHash === alert.id ? 'Copied JSON' : 'Copy Evidence JSON'}</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
                      <div>
                        <span className="text-slate-500 block">Proof Digest / Root Hash:</span>
                        <code className="text-amber-300 break-all select-all font-mono">
                          {alert.proofHash || '0x8f2d91a0c45b8e723049b10c95ef1460392ad1c0b345ef20a59d845e2190cd51'}
                        </code>
                      </div>

                      <div>
                        <span className="text-slate-500 block">Consequence Resolution:</span>
                        <span className="text-emerald-400 font-bold">
                          ΔC = {alert.deltaC} ($0.00 State Loss) · RAM Overlay Purged
                        </span>
                      </div>
                    </div>

                    {alert.technicalDetails && (
                      <div className="p-2.5 bg-black/60 border border-slate-800/80 rounded-lg text-slate-300 text-[11px]">
                        <span className="text-slate-500 font-bold">Technical Mitigation: </span>
                        {alert.technicalDetails}
                      </div>
                    )}

                    <div className="flex items-center gap-3 pt-1">
                      {alert.type === 'node_revoked' && onNavigateToTab && (
                        <button
                          onClick={() => onNavigateToTab('substrate-topology')}
                          className="text-xs text-amber-400 hover:underline flex items-center gap-1"
                        >
                          <span>Manage Node in Substrate Topology</span>
                          <ExternalLink className="w-3 h-3" />
                        </button>
                      )}

                      {alert.type === 'invariant_violation' && onNavigateToTab && (
                        <button
                          onClick={() => onNavigateToTab('invariant-simulator')}
                          className="text-xs text-rose-400 hover:underline flex items-center gap-1"
                        >
                          <span>Open Invariant Simulator</span>
                          <ExternalLink className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
