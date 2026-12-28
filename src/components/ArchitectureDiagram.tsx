import React from 'react';
import { SovereignState } from '../engine/sovereignEngine';

interface ArchitectureDiagramProps {
  state: SovereignState;
  selectedLayer: string | null;
  onSelectLayer: (layerId: string) => void;
}

const LAYER_DETAILS: Record<string, { title: string; detail: string; guarantee: string }> = {
  golden: {
    title: 'Tier 1 · Door 1: Immutable Golden Master Storage',
    detail:
      'Production databases, VirtualDB origins, and PQC roots live on host persistent storage locked with chattr +i and 0444 / 0555 read-only permissions inside vChip AES-256-XTS encryption.',
    guarantee: 'Never bind-mounted read-write. Hardware and filesystem drivers block every runtime mutation.',
  },
  snapshot: {
    title: 'Tier 2: Ephemeral dm-snapshot CoW Mirror (/dev/shm)',
    detail:
      'Allocates a volatile RAM Copy-on-Write allocation table via dmsetup create in ~2 ms over the immutable origin. All agent writes, installs, and deletes land strictly in scratch RAM.',
    guarantee: 'Dissolved via dmsetup remove on halt; Tier 1 Golden Master stays byte-identical.',
  },
  firecracker: {
    title: 'Tier 3 · Door 2: Firecracker MicroVM & Multi-Runtime Cell',
    detail:
      'Hardware KVM microVM (5–10 ms boot, 2 vCPU, pci=off, --seccomp-level 2, uid 65534, cgroups v2) mounting /dev/vdb, plus <1 ms WASM, Serverless, and Native runtimes backed by vChip, VirtualDB & vGPU.',
    guarantee: 'No shared host kernel. Agent believes it controls the host while confined in an audited cell.',
  },
  mesh: {
    title: 'Military HTTP/3 UDP QUIC Mesh · Channel 100000 Only',
    detail:
      'Single compiled binary (BoltDB + Raft + WireGuard 10.42.X.0/24). Zero TCP sockets anywhere; all standard ports (0–65535) remain completely dark. Cell IPC runs strictly over AF_VSOCK and UDP QUIC Channel 100000.',
    guarantee: 'Eliminates SSH daemons, TCP stacks, reverse proxy SPOFs, and 10–15 component Kubernetes sprawl.',
  },
  cloud: {
    title: 'Hybrid Sovereign-Cloud Boundary (Channel 100000 Gate)',
    detail:
      'Sits beside hyperscalers. Private workloads stay 100% offline sovereign; elevated endpoints communicate exclusively over UDP QUIC Channel 100000 while tap0 nftables drops RFC 1918 and 169.254.169.254.',
    guarantee: 'Cloud never receives access to Golden Master containers or files.',
  },
};

export function ArchitectureDiagram({
  state,
  selectedLayer,
  onSelectLayer,
}: ArchitectureDiagramProps) {
  const activeCellCount = state.cells.filter(
    (c) => c.status === 'running' || c.status === 'awaiting-approval'
  ).length;
  const elevatedRoutes = state.cloudRoutes.filter((r) => r.elevatedPermission).length;
  const activeKey = selectedLayer ?? 'firecracker';
  const info = LAYER_DETAILS[activeKey] ?? LAYER_DETAILS.firecracker;

  const nodeClass = (id: string) => {
    const isSelected = activeKey === id;
    if (state.tamperLocked) {
      return isSelected
        ? 'border-red-600 bg-red-50/70 dark:bg-red-950/40 text-red-950 dark:text-red-100'
        : 'border-red-300 dark:border-red-900 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100';
    }
    return isSelected
      ? 'border-sky-600 dark:border-sky-400 bg-sky-50/70 dark:bg-sky-950/30 text-slate-900 dark:text-white'
      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 hover:border-slate-400 dark:hover:border-slate-600';
  };

  return (
    <section
      aria-label="Zero-Access Sovereign Execution Architecture Schematic"
      className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-lg p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            3-Tier Storage &amp; Military UDP QUIC Topology
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Zero TCP ports anywhere. All standard ports dark — strictly restricted to AF_VSOCK and UDP QUIC Channel 100000.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
          <span>{activeCellCount} Active Cells</span>
          <span aria-hidden="true">·</span>
          <span>0 TCP Ports</span>
          <span aria-hidden="true">·</span>
          <span>UDP QUIC Ch. 100000 Only</span>
          <span aria-hidden="true">·</span>
          <span>
            {state.tamperLocked
              ? 'TAMPER LOCKED'
              : state.offlineSovereignMode
                ? '100% Offline Sovereign'
                : `Hybrid Cloud (${elevatedRoutes} elevated)`}
          </span>
        </div>
      </div>

      {/* Horizontal Flow Pipeline */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-3 mt-5">
        <button
          type="button"
          onClick={() => onSelectLayer('golden')}
          className={`text-left p-4 rounded-md border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-600 ${nodeClass('golden')}`}
        >
          <div className="text-xs font-mono text-slate-500 dark:text-slate-400">Tier 01 · Door 1</div>
          <div className="text-sm font-semibold mt-1">Golden Master Vault</div>
          <div className="text-xs text-slate-600 dark:text-slate-400 mt-2 font-mono tabular-nums whitespace-nowrap">
            {state.goldenFiles.length} Files · :ro Immutable
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            0444 + chattr +i · vChip
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelectLayer('snapshot')}
          className={`text-left p-4 rounded-md border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-600 ${nodeClass('snapshot')}`}
        >
          <div className="text-xs font-mono text-slate-500 dark:text-slate-400">Tier 02 · CoW</div>
          <div className="text-sm font-semibold mt-1">dm-snapshot Mirror</div>
          <div className="text-xs text-slate-600 dark:text-slate-400 mt-2 font-mono tabular-nums whitespace-nowrap">
            ~2 ms /dev/shm RAM
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            dmsetup remove on halt
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelectLayer('firecracker')}
          className={`text-left p-4 rounded-md border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-600 ${nodeClass('firecracker')}`}
        >
          <div className="text-xs font-mono text-slate-500 dark:text-slate-400">Tier 03 · Door 2</div>
          <div className="text-sm font-semibold mt-1">Firecracker / WASM</div>
          <div className="text-xs text-slate-600 dark:text-slate-400 mt-2 font-mono tabular-nums whitespace-nowrap">
            {activeCellCount} Cells · /dev/vdb
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            seccomp-2 · uid 65534
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelectLayer('mesh')}
          className={`text-left p-4 rounded-md border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-600 ${nodeClass('mesh')}`}
        >
          <div className="text-xs font-mono text-slate-500 dark:text-slate-400">Military UDP Mesh</div>
          <div className="text-sm font-semibold mt-1">HTTP/3 QUIC 100000</div>
          <div className="text-xs text-slate-600 dark:text-slate-400 mt-2 font-mono tabular-nums whitespace-nowrap">
            0 TCP · Std Ports DARK
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            AF_VSOCK + 10.42.X.0/24
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelectLayer('cloud')}
          className={`text-left p-4 rounded-md border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-600 ${nodeClass('cloud')}`}
        >
          <div className="text-xs font-mono text-slate-500 dark:text-slate-400">Boundary Gate</div>
          <div className="text-sm font-semibold mt-1">Hybrid Cloud Gate</div>
          <div className="text-xs text-slate-600 dark:text-slate-400 mt-2 font-mono tabular-nums whitespace-nowrap">
            {state.offlineSovereignMode ? 'Air-Gapped Offline' : `${elevatedRoutes} Elevated Ch.100000`}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Master Access: NEVER
          </div>
        </button>
      </div>

      {/* Selected Layer Inspector Footer */}
      <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="md:col-span-2">
          <div className="text-sm font-semibold text-slate-900 dark:text-white">{info.title}</div>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
            {info.detail}
          </p>
        </div>
        <div className="md:border-l md:border-slate-200 md:dark:border-slate-800 md:pl-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Cryptographic &amp; Isolation Guarantee
          </div>
          <p className="text-sm font-medium text-slate-900 dark:text-slate-100 mt-1">
            {info.guarantee}
          </p>
        </div>
      </div>
    </section>
  );
}
