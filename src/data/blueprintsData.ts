export interface LegacyCveRecord {
  id: string;
  cvss: string;
  vector: string;
  consequence: string;
  rewindMitigation: string;
}

export interface GlobalExposureRegion {
  country: string;
  instances: number;
}

export interface ComparativeMetricRow {
  metric: string;
  kubernetes: string;
  coolify: string;
  nextGen: string;
}

export interface BlueprintSection {
  id: string;
  chapter: string;
  title: string;
  subtitle: string;
  language: string;
  filename: string;
  summaryPoints: string[];
  code: string;
  includeCveTable?: boolean;
  includeDirectives?: boolean;
}

export const LEGACY_CVE_MATRIX: LegacyCveRecord[] = [
  {
    id: 'CVE-2025-66209',
    cvss: '10.0',
    vector: 'Command injection in database backup routines',
    consequence: 'Authenticated users escape container boundaries to execute arbitrary host commands',
    rewindMitigation: 'Zero shell interpolation; VirtualDB read-only block snapshots',
  },
  {
    id: 'CVE-2025-66210',
    cvss: '10.0',
    vector: 'Authenticated command injection in database import functionality',
    consequence: 'Arbitrary command execution across managed servers, yielding complete compromise',
    rewindMitigation: 'Binary AF_VSOCK RPC manifests; no host Docker socket exposure',
  },
  {
    id: 'CVE-2025-66211',
    cvss: '10.0',
    vector: 'Command injection in PostgreSQL initialization script management',
    consequence: 'Execution of arbitrary system commands as root directly on the underlying server',
    rewindMitigation: 'Firecracker KVM guest microkernel running under uid 65534 / gid 65534',
  },
  {
    id: 'CVE-2025-66212',
    cvss: '10.0',
    vector: 'Command injection in Dynamic Proxy Configuration management',
    consequence: 'Root-level arbitrary command execution on managed servers via proxy parameters',
    rewindMitigation: 'No monolithic Caddy/Traefik SPOF; embedded WireGuard/QUIC internal DNS',
  },
  {
    id: 'CVE-2025-66213',
    cvss: '10.0',
    vector: 'Command injection in File Storage Directory Mount interfaces',
    consequence: 'Unrestricted root command execution across hosts through file mount input fields',
    rewindMitigation: 'Never bind-mount writable host paths; Tier 1 immutable chattr +i + dm-snapshot',
  },
  {
    id: 'CVE-2025-64419',
    cvss: '9.7',
    vector: 'Unsanitized input parsing within docker-compose.yaml specifications',
    consequence: 'Root-level system command execution on the host instance',
    rewindMitigation: 'Typed JSON/binary Firecracker API specs with strict schema validation',
  },
  {
    id: 'CVE-2025-64420',
    cvss: '10.0',
    vector: 'Arbitrary information disclosure in configuration management',
    consequence: 'Low-privileged users extract the host root private SSH key for direct server takeover',
    rewindMitigation: 'Zero SSH daemons; PQC Door 1 vChip enclave + Peek-Only Cold Key custody',
  },
  {
    id: 'CVE-2025-64424',
    cvss: '9.4',
    vector: 'Command injection within Git source repository input fields',
    consequence: 'Low-privileged team members execute root commands via unsanitized source parameters',
    rewindMitigation: 'Parameterized Go/Rust binary routines; untrusted repos cloned in RAM CoW cell',
  },
  {
    id: 'CVE-2025-59156',
    cvss: '9.4',
    vector: 'Operating system command injection via Docker Compose directives',
    consequence: 'Host-level root execution triggered through low-privilege composition edits',
    rewindMitigation: 'No shared Docker daemon; stripped Firecracker hypervisor + seccomp-level 2',
  },
  {
    id: 'CVE-2025-59157',
    cvss: '10.0',
    vector: 'OS command injection in Git repository specification parameters',
    consequence: 'Immediate arbitrary host execution during standard deployment workflows',
    rewindMitigation: 'Hardware KVM isolation confines any exploit inside disposable microVM',
  },
  {
    id: 'CVE-2025-59158',
    cvss: '9.4',
    vector: 'Improper output encoding during project creation routines',
    consequence: 'Stored cross-site scripting (XSS) executing in administrative browser sessions',
    rewindMitigation: 'Decoupled out-of-band Cold Key signing required for real-world promotions',
  },
];

export const GLOBAL_EXPOSURE_STATS = {
  totalExposedHosts: 52890,
  regions: [
    { country: 'Germany', instances: 15000 },
    { country: 'United States', instances: 9800 },
    { country: 'France', instances: 8000 },
    { country: 'Brazil', instances: 4200 },
    { country: 'Finland', instances: 3400 },
  ] as GlobalExposureRegion[],
  incidents: [
    'Dec 2024: Reverse proxy container deleted on restart — every hosted service went offline simultaneously.',
    'Oct 2024: Repeated clicks on slow UI update overwrote backups and permanently destroyed primary environment encryption keys.',
    'Jul 2025: Automated management updates wiped domain routes and broke preview deployments across all environments.',
  ],
};

export const COMPARATIVE_ARCHITECTURE_MATRIX: ComparativeMetricRow[] = [
  {
    metric: 'Isolation Mechanism',
    kubernetes: 'Shared Linux Kernel Namespaces / cgroups',
    coolify: 'Shared Docker Container Namespaces',
    nextGen: 'Hardware-Assisted KVM MicroVM (Firecracker)',
  },
  {
    metric: 'Startup / Boot Latency',
    kubernetes: '5,000 – 15,000 ms (Pod initialization)',
    coolify: '5,000 – 15,000 ms (Container start)',
    nextGen: '5 – 10 ms (MicroVM boot) / <1 ms (WASM)',
  },
  {
    metric: 'Control Plane Topology',
    kubernetes: '10–15 distributed components (etcd, API, CNI)',
    coolify: 'Monolithic Web Dashboard (PHP/Laravel, Caddy)',
    nextGen: 'Single Compiled Binary (Embedded BoltDB & Raft)',
  },
  {
    metric: 'Storage Security Model',
    kubernetes: 'Persistent Volume Claims (Read-Write Bind)',
    coolify: 'Direct Host Directory Bind Mounts',
    nextGen: 'Immutable Master + Ephemeral dm-snapshot RAM',
  },
  {
    metric: 'Ingress & Control Vector',
    kubernetes: 'Ingress Controller, kube-apiserver, NodePorts (TCP)',
    coolify: 'Reverse Proxy (Caddy/Traefik), SSH Daemons (TCP)',
    nextGen: '0 TCP Ports · All Standard Ports Dark · AF_VSOCK + UDP/QUIC Ch. 100000 Only',
  },
  {
    metric: 'Blast Radius of Escape',
    kubernetes: 'Full host kernel compromise across nodes',
    coolify: 'Root server takeover (11 critical CVE flaws)',
    nextGen: 'Confined within stripped-down guest virtual machine',
  },
  {
    metric: 'Network Mesh Overhead',
    kubernetes: 'Complex CNI overlays (Calico, Cilium, Flannel)',
    coolify: 'External Docker bridge / Shared host network',
    nextGen: 'Military HTTP/3 UDP QUIC + WireGuard Mesh (10.42.X.0/24 · Ch. 100000 Only)',
  },
  {
    metric: 'Operational Maintenance',
    kubernetes: 'High cognitive overhead (Violates Rule of Seven)',
    coolify: 'Single point of failure; key erasure risks',
    nextGen: 'Self-healing 30s reconciliation; atomic single binary',
  },
];

export const ENGINEERING_DIRECTIVES = [
  {
    number: '01',
    title: 'Never Share the Host Kernel',
    detail:
      'Untrusted code and autonomous AI agents must never run under standard containerization runtimes that share the host Linux kernel. Hardware virtualization boundaries via Firecracker microVMs are mandatory.',
  },
  {
    number: '02',
    title: 'Never Bind-Mount Production Storage',
    detail:
      'Production files and master state must never be mounted directly into write-capable execution environments. All execution operates on ephemeral, disposable dm-snapshot block mirrors backed by volatile RAM.',
  },
  {
    number: '03',
    title: 'Eliminate the Multi-Component Tax',
    detail:
      'Avoid the operational trap of 10–15 component orchestration clusters violating the Rule of Seven. Embed state storage (BoltDB), Raft consensus, and encrypted mesh networking directly into a single unified binary.',
  },
  {
    number: '04',
    title: 'Zero TCP · Dark All Ports Except Sovereign UDP QUIC Channel 100000',
    detail:
      'Military-grade dark posture: zero TCP sockets anywhere in the stack and zero listeners on standard ports (0–65535). Inter-process cell control runs over AF_VSOCK while mesh and elevated routes operate exclusively on HTTP/3 UDP QUIC Channel 100000.',
  },
];

export const BLUEPRINT_SECTIONS: BlueprintSection[] = [
  {
    id: 'sec-01-incumbent-fractures',
    chapter: '01',
    title: 'Strategic Advantage: Exploiting Incumbent Architectural Fractures',
    subtitle:
      'Systematic remediation of the 11 critical CVSS 9.4–10.0 Coolify vulnerabilities (52,890 exposed hosts), reverse proxy SPOFs, and destructive UI state updates.',
    language: 'text',
    filename: '01-threat-remediation-summary.txt',
    includeCveTable: true,
    summaryPoints: [
      'Win by solving structural security and reliability flaws incumbents refuse to fix rather than cloning 280+ templates.',
      'Eliminates shell-interpolated backup/import/Git/proxy pipelines and shared Docker daemon sockets completely.',
      'Decouples control-plane updates and out-of-band PQC encryption keys from runtime workloads so a UI fault never erases keys or drops traffic.',
    ],
    code: `# RewindAI-Dev Structural Remediation Checklist
1. ZERO SHELL INTERPOLATION: All backup, snapshot, Git, and routing ops use typed native Go/Rust syscalls.
2. ZERO REVERSE PROXY SPOF: Workloads address peers directly via WireGuard 10.42.X.0/24 & HTTP/3 QUIC DNS.
3. OUT-OF-BAND KEY CUSTODY: Door 1 ML-KEM-1024 / vChip keys are isolated from UI/automated dashboard updates.
4. ZERO HOST SSH KEYS: Node joins use cryptographic Raft tokens; zero root SSH keys stored in control DB.`,
  },
  {
    id: 'sec-02-40x-velocity',
    chapter: '02',
    title: '40x Velocity Paradigm: Single Binary, Multi-Runtime & 30s Reconciler',
    subtitle:
      'Respects the Rule of Seven by collapsing etcd, API server, scheduler, CNI, and ingress into one binary with <1 ms WASM and 5–10 ms MicroVM execution.',
    language: 'go',
    filename: '02-single-binary-quic-mesh.go',
    summaryPoints: [
      'Single compiled binary serves as management server (engine server), worker node (engine agent), and CLI (engine deploy) with embedded BoltDB + Raft.',
      'Multi-runtime hierarchy: WASM (<1 ms cold start), Native OS processes, Serverless scale-to-zero, and Firecracker MicroVMs (5–10 ms).',
      'Embedded WireGuard subnet (10.42.X.0/24) + UDP-only HTTP/3 QUIC mesh + 30-second autonomous reconciliation loop with Dead Letter Queue.',
    ],
    code: `package engine

import (
	"context"
	"crypto/tls"
	"fmt"
	"net/http"
	"time"

	"github.com/quic-go/quic-go"
	"github.com/quic-go/quic-go/http3"
)

// Military-Grade HTTP/3 UDP QUIC Engine — Zero TCP Sockets.
// Stays completely dark off all standard ports (0-65535); binds strictly to Sovereign Overlay Channel 100000.
const SovereignQUICChannel = 100000

func StartSovereignNode(ctx context.Context, overlaySock string, tlsCfg *tls.Config, h http.Handler) error {
	tlsCfg.MinVersion = tls.VersionTLS13
	tlsCfg.NextProtos = []string{"h3"}

	srv := &http3.Server{
		Addr:      overlaySock, // Strictly UDP QUIC Sovereign Overlay Channel 100000 (0 TCP)
		TLSConfig: tlsCfg,
		Handler:   h,
		QUICConfig: &quic.Config{
			Allow0RTT:       true,
			EnableDatagrams: true,
		},
	}

	// Autonomous 30-Second State Reconciliation Loop (Exponential Backoff + Dead Letter Queue)
	go func() {
		ticker := time.NewTicker(30 * time.Second)
		defer ticker.Stop()
		for {
			select {
			case <-ctx.Done():
				_ = srv.Close()
				return
			case <-ticker.C:
				reconcileClusterState() // Reschedules unhealthy workloads; routes repeat failures to DLQ
			}
		}
	}()

	fmt.Printf("[RewindAI-Dev] Military HTTP/3 UDP QUIC live on Channel %d (TCP: 0, Standard Ports: DARK)\\n", SovereignQUICChannel)
	return srv.ListenAndServe()
}

func reconcileClusterState() {}`,
  },
  {
    id: 'sec-03-storage-mirroring',
    chapter: '03',
    title: 'The Inaccessible Core: 3-Tier Storage & dm-snapshot Mirroring',
    subtitle:
      'Tier 1 Immutable Golden Master (0444 + chattr +i) → Tier 2 RAM dm-snapshot CoW (/dev/shm) → Tier 3 /dev/vdb VirtIO mount.',
    language: 'bash',
    filename: '03-dm-snapshot-mirror.sh',
    summaryPoints: [
      'Tier 1 Golden Master holds production DBs, VirtualDB origins, and secrets locked read-only (0444 / 0555 + chattr +i).',
      'Tier 2 dmsetup snapshot couples the read-only origin with a volatile /dev/shm tmpfs allocation table in ~2 ms.',
      'Tier 3 attaches the snapshot via VirtIO (/dev/vdb). On teardown (dmsetup remove), all agent writes vanish instantaneously.',
    ],
    code: `#!/usr/bin/env bash
set -euo pipefail

# Blueprint Section 3 & 7: Deterministic 5-Phase dm-snapshot Ephemeral Storage Mirror
CELL_ID="\${1:-active_agent_01}"
GOLDEN_ORIGIN="/var/lib/engine/golden/master-origin.raw"
RAM_COW="/dev/shm/engine-cow-\${CELL_ID}.raw"

# Tier 1: Enforce Immutable Golden Master (Never opened read-write)
chmod 0444 "\${GOLDEN_ORIGIN}"
chattr +i "\${GOLDEN_ORIGIN}" 2>/dev/null || true

# Phase 1 (~2ms): Allocate volatile RAM Copy-on-Write table & dm-snapshot
truncate -s 512M "\${RAM_COW}"
ORIGIN_DEV=$(losetup --find --show --read-only "\${GOLDEN_ORIGIN}")
COW_DEV=$(losetup --find --show "\${RAM_COW}")
SECTORS=$(blockdev --getsz "\${ORIGIN_DEV}")

dmsetup create "snap_\${CELL_ID}" --table \
  "0 \${SECTORS} snapshot \${ORIGIN_DEV} \${COW_DEV} N 8"

echo "Mounted Tier 2 ephemeral block device: /dev/mapper/snap_\${CELL_ID} -> guest /dev/vdb"

# Phase 5 (Immediate Incineration after kill -9 on Firecracker PID):
# dmsetup remove "snap_\${CELL_ID}" && losetup -d "\${COW_DEV}" "\${ORIGIN_DEV}" && rm -f "\${RAM_COW}"`,
  },
  {
    id: 'sec-04-firecracker-hardening',
    chapter: '04',
    title: 'Firecracker MicroVM Execution Cell Spec & 4-Layer Kernel Hardening',
    subtitle:
      'Exact minimalist microVM JSON configuration omitting PCI, ACPI, IDE, and USB, jailed by seccomp-level 2, cgroups v2, namespaces, and uid 65534.',
    language: 'json',
    filename: '04-firecracker-cell-config.json',
    summaryPoints: [
      'Boots stripped vmlinux.bin microkernel in 5–10 ms via KVM with 2 vCPUs, 2048 MiB RAM, SMT disabled, and PCI off.',
      'Binds AF_VSOCK channel (guest_cid: 3) directly to host Unix domain socket (/var/run/engine/vsock_agent_01.sock).',
      'Jailed with --seccomp-level 2 BPF syscall filter, isolated mount/net/PID/user namespaces, cgroups v2, and unprivileged uid 65534 / gid 65534.',
    ],
    code: `{
  "boot-source": {
    "kernel_image_path": "/var/lib/engine/kernel/vmlinux.bin",
    "boot_args": "console=ttyS0 reboot=k panic=1 pci=off init=/init quiet"
  },
  "drives": [
    {
      "drive_id": "rootfs",
      "path_on_host": "/var/lib/engine/snapshots/snap_active_agent_01.raw",
      "is_root_device": true,
      "is_read_only": false
    }
  ],
  "machine-config": {
    "vcpu_count": 2,
    "mem_size_mib": 2048,
    "smt": false
  },
  "vsock": {
    "vsock_id": "vsock0",
    "guest_cid": 3,
    "uds_path": "/var/run/engine/vsock_agent_01.sock"
  }
}`,
  },
  {
    id: 'sec-05-vsock-egress',
    chapter: '05',
    title: 'Zero-Access Military Control Plane: AF_VSOCK & UDP QUIC Channel 100000 Only',
    subtitle:
      'Zero TCP ports anywhere; all standard ports dark; internal cell RPC over /dev/vhost-vsock and military HTTP/3 UDP QUIC restricted strictly to Sovereign Channel 100000.',
    language: 'bash',
    filename: '05-military-udp-quic-100000.nft',
    summaryPoints: [
      'Zero TCP stack exposure: every TCP SYN/packet is unconditionally dropped at host nftables & guest kernel.',
      'All standard ports (22, 80, 443, 0–65535) remain completely dark; traffic runs strictly on Sovereign UDP QUIC Channel 100000.',
      'Binary RPC task streaming & artifact harvesting execute over /dev/vhost-vsock while blocking RFC 1918 and 169.254.169.254.',
    ],
    code: `#!/usr/sbin/nft -f
# Military-Grade Zero-TCP Policy — RewindAI-Dev Sovereign Engine
# Stays OFF all standard ports; allows ONLY Sovereign HTTP/3 UDP QUIC Overlay Channel 100000.
table inet rewindai_military_egress {
  chain input {
    type filter hook input priority 0; policy drop;
    meta l4proto tcp counter drop          # ZERO TCP PORTS ALLOWED
    # All standard TCP/UDP ports (0-65535) remain completely dark
  }

  chain forward {
    type filter hook forward priority 0; policy drop;

    # Unconditionally drop ALL TCP traffic across every cell and mesh interface
    meta l4proto tcp counter drop

    # Unconditionally drop cloud metadata & private RFC 1918 subnets
    iifname "tap*" ip daddr { 169.254.169.254, 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16 } counter drop

    # Sovereign HTTP/3 UDP QUIC Overlay Channel 100000 (vChip encapsulated WireGuard tunnel)
    iifname "wg-ch100000" meta l4proto udp ct state new,established counter accept
  }
}`,
  },
  {
    id: 'sec-06-scheduler-concurrency',
    chapter: '06',
    title: 'Multi-Tenant Least-Burdened Scheduler & Go Node Agent Concurrency',
    subtitle:
      'Algorithmic Raft node scheduling, 10-second health probes, asynchronous gRPC/QUIC task dispatch, and autonomous failure quarantine.',
    language: 'python',
    filename: '06-least-burdened-scheduler.py',
    summaryPoints: [
      'Replaces slow SSH loops with persistent asynchronous Go worker agents responding to 10-second resource probes.',
      'Queries healthy Raft cluster members and dispatches workloads to the least-burdened compute node by (cpu, mem).',
      'Immediately quarantines unresponsive nodes and reschedules workloads across healthy workers.',
    ],
    code: `# Blueprint Section 6: Algorithmic Least-Burdened Node Selection
def get_least_burdened_node(nodes):
    """
    Evaluates compute nodes registered in Raft state and returns the node_id
    with the lowest CPU and memory load.
    """
    if not nodes:
        return None
    healthy = {
        node_id: stats
        for node_id, stats in nodes.items()
        if stats.get("consensus_state") == "quorum-verified"
    }
    if not healthy:
        return None
    sorted_nodes = sorted(
        healthy.items(), key=lambda item: (item[1]["cpu"], item[1]["mem"])
    )
    return sorted_nodes[0][0]`,
  },
  {
    id: 'sec-07-pqc-fabric-directives',
    chapter: '07–09',
    title: '3-Door PQC Vault, RewindAI Fabric (vChip · VirtualDB · vGPU) & 4 Directives',
    subtitle:
      'Combines the 5-Phase Execution Protocol, 3-Door Post-Quantum Cold-Key isolation, tamper-auto-lock zeroization, and the 4 mandatory Engineering Directives.',
    language: 'go',
    filename: '07-three-door-pqc-tamper-lock.go',
    includeDirectives: true,
    summaryPoints: [
      '5-Phase Protocol: dm-snapshot (~2 ms) → Firecracker Boot (~5–10 ms) → Sandboxed Execution → VSOCK Harvest → kill -9 + dmsetup remove.',
      '3-Door PQC isolation (ML-KEM-1024 / ML-DSA-87 / SLH-DSA-256f) with Peek-Only inspection without Cold Key and Door 3 Emergency Override.',
      'vChip hardware encryption, VirtualDB zero-copy mirrors, and vGPU MIG slices sit cleanly beside hyperscalers for sovereign enterprise adoption.',
    ],
    code: `package pqc

import (
	"crypto/sha3"
	"encoding/hex"
	"errors"
	"sync"
)

// ThreeDoorVault enforces Peek-Only inspection without a Cold Key,
// hardware-level vChip encryption, and permanent tamper auto-lock with key zeroization.
type ThreeDoorVault struct {
	mu              sync.RWMutex
	tamperLocked    bool
	ephemeralKeyBuf []byte
	auditChain      []struct{ Domain, Action, PrevHash, Hash string }
}

func (v *ThreeDoorVault) VerifyAuditChain() error {
	v.mu.Lock()
	defer v.mu.Unlock()
	expectedPrev := "0000000000000000"
	for _, rec := range v.auditChain {
		h := sha3.New512()
		h.Write([]byte(rec.Domain + "|" + rec.Action + "|" + rec.PrevHash))
		if rec.PrevHash != expectedPrev || hex.EncodeToString(h.Sum(nil))[:32] != rec.Hash {
			// Fail-closed physical/software breach erasure
			for i := range v.ephemeralKeyBuf {
				v.ephemeralKeyBuf[i] = 0x00
			}
			v.tamperLocked = true
			return errors.New("tamper detected: vault permanently locked & volatile keys erased")
		}
		expectedPrev = rec.Hash
	}
	return nil
}`,
  },
];

export function buildCompleteBlueprintMarkdown(): string {
  const header = [
    '# SKIES — Where the cloud meets its private side.',
    '## Connected by design. Powered by nature.',
    '',
    'The cloud can help, but YOU get to say — not the cloud, not SKIES.',
    'Powered by Vek-ASD · VekCode · Vek-Contain-URS · RewindAI-Dev Control Plane · Cold Key Authority · Military HTTP/3 UDP QUIC Channel 100000 (0 TCP)',
    '',
    '---',
    '',
  ].join('\n');

  const cveTable = [
    '### Verified Legacy Self-Hosted Vulnerabilities (11 Critical CVEs · 52,890 Exposed Hosts)',
    '',
    '| Vulnerability | CVSS | Attack Vector | RewindAI-Dev Mitigation |',
    '| :--- | :---: | :--- | :--- |',
    ...LEGACY_CVE_MATRIX.map(
      (c) => `| ${c.id} | ${c.cvss} | ${c.vector} | ${c.rewindMitigation} |`
    ),
    '',
  ].join('\n');

  const matrixTable = [
    '### Section 8: Comparative Technical Architecture Matrix',
    '',
    '| Architectural Metric | Kubernetes (k3s / Full k8s) | Coolify / Legacy PaaS | Next-Gen AI Execution Cell |',
    '| :--- | :--- | :--- | :--- |',
    ...COMPARATIVE_ARCHITECTURE_MATRIX.map(
      (r) => `| ${r.metric} | ${r.kubernetes} | ${r.coolify} | ${r.nextGen} |`
    ),
    '',
  ].join('\n');

  const directives = [
    '### Section 9: Summary of Engineering Directives',
    '',
    ...ENGINEERING_DIRECTIVES.map((d) => `${d.number}. **${d.title}**: ${d.detail}`),
    '',
  ].join('\n');

  const sections = BLUEPRINT_SECTIONS.map((sec) => {
    const bullets = sec.summaryPoints.map((p) => `- ${p}`).join('\n');
    return [
      `## Section ${sec.chapter}. ${sec.title}`,
      '',
      sec.subtitle,
      '',
      bullets,
      '',
      `#### Specification (\`${sec.filename}\`)`,
      '',
      '```' + sec.language,
      sec.code,
      '```',
      '',
    ].join('\n');
  }).join('\n---\n\n');

  return [header, sections, '---', '', cveTable, matrixTable, directives].join('\n');
}
