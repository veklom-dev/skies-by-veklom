import React from 'react';
import {
  LayoutDashboard,
  ShieldCheck,
  Cloud,
  Network,
  Globe2,
  ShieldAlert,
  FileCheck2,
  Terminal,
  Activity,
  Server,
  Zap,
  Code,
  Bell,
  RotateCcw,
  Scale
} from 'lucide-react';
import { NavigationTab } from '../types';

interface SidebarProps {
  activeTab: NavigationTab;
  onTabChange: (tab: NavigationTab) => void;
  activeNodeCount: number;
  unreadAlertCount?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onTabChange,
  activeNodeCount,
  unreadAlertCount = 0
}) => {
  const navItems: { id: NavigationTab; label: string; icon: React.ReactNode; badge?: string; badgeColor?: string }[] = [
    {
      id: 'overview',
      label: 'Overview (At-a-Glance)',
      icon: <LayoutDashboard className="w-4 h-4 text-emerald-400" />,
      badge: 'LIVE'
    },
    {
      id: 'practice-reset',
      label: 'Practice Reset (0.04ms)',
      icon: <RotateCcw className="w-4 h-4 text-emerald-400" />,
      badge: 'CoW RAM',
      badgeColor: 'bg-emerald-950/80 text-emerald-300 border-emerald-800/60'
    },
    {
      id: 'consequence-firewall',
      label: 'Consequence Firewall',
      icon: <ShieldCheck className="w-4 h-4 text-amber-400" />,
      badge: 'FLAGSHIP'
    },
    {
      id: 'risk-synthesis',
      label: 'Risk Synthesis (Law 0)',
      icon: <Scale className="w-4 h-4 text-cyan-400" />,
      badge: 'FORENSIC',
      badgeColor: 'bg-cyan-950/80 text-cyan-300 border-cyan-800/60'
    },
    {
      id: 'owned-fabric',
      label: 'Owned Fabric (Private Cloud)',
      icon: <Cloud className="w-4 h-4" />,
      badge: `${activeNodeCount} Live`
    },
    {
      id: 'federation',
      label: 'Cloud Federation',
      icon: <Network className="w-4 h-4" />
    },
    {
      id: 'substrate-topology',
      label: 'Substrate Topology',
      icon: <Globe2 className="w-4 h-4" />
    },
    {
      id: 'invariant-simulator',
      label: 'Invariant Simulator',
      icon: <ShieldAlert className="w-4 h-4" />
    },
    {
      id: 'alerts',
      label: 'Consequence Alerts',
      icon: <Bell className="w-4 h-4 text-rose-400" />,
      badge: unreadAlertCount > 0 ? `${unreadAlertCount} NEW` : undefined,
      badgeColor: unreadAlertCount > 0 ? 'bg-rose-950/90 text-rose-300 border-rose-800 animate-pulse' : undefined
    },
    {
      id: 'pgl-ledger',
      label: 'PGL Ledger Explorer',
      icon: <FileCheck2 className="w-4 h-4" />
    },
    {
      id: 'machine-discovery',
      label: 'Machine Discovery (MCP)',
      icon: <Terminal className="w-4 h-4" />
    },
    {
      id: 'measure',
      label: 'Credit Flywheel (Measure)',
      icon: <Activity className="w-4 h-4" />
    },
    {
      id: 'deployment-pricing',
      label: 'Substrate Deployment',
      icon: <Server className="w-4 h-4" />
    },
    {
      id: 'api-docs',
      label: 'REST API & OpenAPI',
      icon: <Code className="w-4 h-4 text-cyan-400" />,
      badge: 'v1.0'
    }
  ];

  return (
    <aside className="w-64 shrink-0 border-r border-slate-800/80 bg-[#070b12] flex flex-col justify-between p-3 select-none">
      <div className="space-y-1">
        <div className="px-3 py-2 text-[10px] font-mono tracking-wider text-slate-500 uppercase flex items-center justify-between">
          <span>SUBSTRATE NAV</span>
          <span className="text-amber-400 font-bold">COMPUTELESS</span>
        </div>

        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onTabChange(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium transition-colors text-left cursor-pointer ${
                isActive
                  ? 'bg-amber-500/15 text-amber-300 font-semibold border border-amber-500/30 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
              }`}
            >
              <div className="flex items-center gap-2.5 truncate">
                <span className={isActive ? 'text-amber-400' : 'text-slate-500'}>
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>
              </div>

              {item.badge && (
                <span className={`px-1.5 py-0.2 rounded text-[10px] font-mono tabular-nums border ${
                  item.badgeColor || 'bg-emerald-950/80 text-emerald-300 border-emerald-800/60'
                }`}>
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Bottom Core Invariants Box */}
      <div className="p-3 bg-slate-900/60 border border-slate-800/80 rounded-lg text-[11px] space-y-1.5 font-mono">
        <div className="flex items-center justify-between text-slate-400 text-[10px]">
          <span>COMPUTELESS INVARIANTS</span>
          <span className="text-amber-400 font-bold">ΔC = 0</span>
        </div>
        <div className="text-slate-400 text-[10px] space-y-0.5 leading-relaxed font-sans">
          <div>• Physical Host ≠ Machine Identity</div>
          <div>• Possession ≠ Authority (DENY_NODE_REVOKED)</div>
          <div>• Bounded memory aperture</div>
        </div>
      </div>
    </aside>
  );
};
