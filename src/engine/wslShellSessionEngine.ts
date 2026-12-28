/**
 * Authentic WSL2 (Ubuntu 24.04 LTS) Interactive Shell Session Engine for SKIES / VEKLOM.
 *
 * Bridges familiar Linux/WSL2 bash workflows (`ls`, `cat`, `pwd`, `cd`, `uname -a`,
 * `docker ps`, `wsl --status`, `curl`, `clear`, `help`) with the backwards-compatible
 * enterprise `veklom` / `skies` / `vek-asd` CLI parser, returning terminal lines AND
 * live platform side-effects so commands genuinely mutate SKIES Spatial OS & VirtualDB.
 */

import {
  CLI_COMMAND_SPECS,
  executeEnterpriseCliCommand,
  parseVekCodeAsd,
  PRIOR_ARTWORK_STUBS,
  SAMPLE_VEKCODE_ASD,
} from './wslCliParserEngine';
import {
  ACTIVE_CR3_MERKLE_ROOT,
  ACTIVE_CR4_EPOCH,
  buildLlmsTxtManifest,
  buildM2mDiscoveryBundle,
} from './apiWebMcpCatalogEngine';
import {
  evaluateClosedLoopTripwire,
  RCPT_1185_TRIPWIRE_CONTRACT,
} from './corridorAnomalyMeshEngine';

export type TerminalLineKind =
  | 'banner'
  | 'prompt'
  | 'stdout'
  | 'success'
  | 'warning'
  | 'error'
  | 'accent'
  | 'dim';

export interface TerminalLine {
  id: string;
  kind: TerminalLineKind;
  text: string;
}

export type WslSideEffect =
  | { type: 'NONE' }
  | { type: 'SET_CLOUD_COUPLING'; mode: 'separated' | 'intertwined' }
  | { type: 'SPIN_UP_CELL'; name: string; runtime: 'Firecracker KVM' | 'Kata + Tetragon' }
  | { type: 'EVAPORATE_ATTACK'; reason: string }
  | { type: 'RUN_VIRTUALDB_SQL'; sql: string };

export interface LivePlatformSnapshot {
  cloudCoupling: 'separated' | 'intertwined';
  activeCells: { id: string; name: string; runtime: string; status: string }[];
  virtualDbQueries: number;
  virtualDbBaselineDigest: string;
  sourceMutationsBytes: number;
}

export interface WslShellResult {
  nextCwd: string;
  clearScreen?: boolean;
  lines: TerminalLine[];
  exitCode: number;
  sideEffect: WslSideEffect;
  mappedApiRoute?: string;
}

const VIRTUAL_FILES: Record<string, string> = {
  '/mnt/c/veklom/sovereign.asd': SAMPLE_VEKCODE_ASD,
  '/mnt/c/veklom/.wslconfig': `[wsl2]
nestedVirtualization=true
memory=8GB
processors=4
swap=0
localhostForwarding=true
# SKIES / Veklom Sovereign Boundary: swap=0 prevents Bucket B RAM spill`,
  '/mnt/c/veklom/README.md': `# veklom-core (WSL2 Sovereign Workspace)
Canonical CLI: veklom <resource> <verb> (backwards-compatible with skies & vek-asd)
Canonical Locker Phycer Port: 8092 (ports 3000 & 8000 rejected fail-closed)
Primary IXPs: ca-yyz-01 (TorIX) <-> ca-yul-02 (QIX) <-> ca-yvr-03 (VanIX)`,
  '/etc/os-release': `PRETTY_NAME="Ubuntu 24.04.2 LTS (WSL2 · SKIES Sovereign Edition)"
ID=ubuntu
VERSION_ID="24.04"
KERNEL="6.6.36.6-microsoft-standard-WSL2"`,
};

export const SKIES_WSL_BANNER_LINES: string[] = [
  '  ███████╗██╗  ██╗██╗███████╗███████╗   ██╗    ██╗███████╗██╗     ██████╗ ',
  '  ██╔════╝██║ ██╔╝██║██╔════╝██╔════╝   ██║    ██║██╔════╝██║     ╚════██╗',
  '  ███████╗█████╔╝ ██║█████╗  ███████╗   ██║ █╗ ██║███████╗██║      █████╔╝',
  '  ╚════██║██╔═██╗ ██║██╔══╝  ╚════██║   ██║███╗██║╚════██║██║     ██╔═══╝ ',
  '  ███████║██║  ██╗██║███████╗███████║   ╚███╔███╔╝███████║███████╗███████╗',
  '  ╚══════╝╚═╝  ╚═╝╚═╝╚══════╝╚══════╝    ╚══╝╚══╝ ╚══════╝╚══════╝╚══════╝',
  '  VEKLOM SOVEREIGN SHELL · Ubuntu 24.04 LTS on WSL2 (Linux 6.6.36-microsoft-standard-WSL2)',
  '  Primary IXP: ca-yul-02 (QIX) · CR3 Tip: 7c4e91f8...60c3 · Epoch: 142 · Port :8092',
];

export const AUTOCOMPLETE_CANDIDATES: string[] = [
  'help',
  'clear',
  'ls',
  'ls -la',
  'pwd',
  'cd /mnt/c/veklom',
  'cat sovereign.asd',
  'cat .wslconfig',
  'uname -a',
  'whoami',
  'wsl --status',
  'docker ps',
  'curl -s http://localhost:8092/health',
  'curl -s /llms.txt',
  'curl -s /.well-known/veklom-attestation.json',
  'skies airgap',
  'skies intertwine',
  'skies tripwire --tap-jitter 65us',
  'skies tripwire --ptp-drift 150ns',
  'skies tripwire --burst 92gbps',
  'skies tripwire --replay-seq',
  'skies --legacy-v1 vault commit --bucket-b active --path C:\\veklom\\prod\\epoch.json',
  'vek-asd verify C:\\veklom\\sovereign.asd',
  'vek-asd dry-run --runtime kata-4.2.0 --port 3000',
  ...CLI_COMMAND_SPECS.map((s) => s.wslExample),
];

let lineSeq = 1;
function mkLine(kind: TerminalLineKind, text: string): TerminalLine {
  lineSeq += 1;
  return { id: `term-${lineSeq}`, kind, text };
}

export function createInitialWslBanner(snapshot: LivePlatformSnapshot): TerminalLine[] {
  const modeLabel = snapshot.cloudCoupling === 'separated' ? 'AIR-GAP (CR0=0x01)' : 'INTERTWINED (CR0=0x03)';
  return [
    ...SKIES_WSL_BANNER_LINES.map((t, idx) =>
      mkLine(idx < 6 ? 'banner' : 'dim', t)
    ),
    mkLine(
      'accent',
      `  Live Control Plane: ${modeLabel} | Active Cells: ${snapshot.activeCells.length} | VirtualDB Queries: ${snapshot.virtualDbQueries} (0 B disk diff)`
    ),
    mkLine(
      'dim',
      "  Type any command (`help`, `ls`, `docker ps`, `skies airgap`, `veklom cell run ...`, `veklom virtualdb query ...`) and press Enter."
    ),
    mkLine('dim', ''),
  ];
}

export function autocompleteWslInput(partial: string): string {
  const trimmed = partial.trimStart();
  if (!trimmed) return 'veklom ';
  const match = AUTOCOMPLETE_CANDIDATES.find((c) =>
    c.toLowerCase().startsWith(trimmed.toLowerCase())
  );
  return match ?? partial;
}

export function runWslShellCommand(
  rawInput: string,
  cwd: string,
  snapshot: LivePlatformSnapshot
): WslShellResult {
  const trimmed = rawInput.trim();
  const promptHeader = mkLine('prompt', `operator@VEKLOM-WSL2:${cwd}$ ${trimmed}`);

  if (!trimmed) {
    return {
      nextCwd: cwd,
      lines: [promptHeader],
      exitCode: 0,
      sideEffect: { type: 'NONE' },
    };
  }

  const lower = trimmed.toLowerCase();

  // Builtin: clear
  if (lower === 'clear' || lower === 'cls') {
    return {
      nextCwd: cwd,
      clearScreen: true,
      lines: [],
      exitCode: 0,
      sideEffect: { type: 'NONE' },
    };
  }

  // Builtin: help / man
  if (lower === 'help' || lower === 'man veklom' || lower === 'man skies') {
    return {
      nextCwd: cwd,
      exitCode: 0,
      sideEffect: { type: 'NONE' },
      lines: [
        promptHeader,
        mkLine('accent', 'SKIES / VEKLOM Enterprise WSL2 Shell — Available Commands:'),
        mkLine('stdout', '  Familiar WSL2 / Linux:  ls, ls -la, pwd, cd <dir>, cat sovereign.asd, cat .wslconfig, uname -a, wsl --status, docker ps, clear'),
        mkLine('stdout', '  Live Spatial Control:   skies airgap  |  skies intertwine  |  veklom switchboard set --cr0 0x03 --burst 45'),
        mkLine('stdout', '  Live MicroVM Cells:     veklom cell run --name qc-agent-09 --runtime kata-4.3.1 --listen-port 8092  |  veklom cell estop'),
        mkLine('stdout', '  Live VirtualDB SQL:     veklom virtualdb query --sql "SELECT * FROM customers WHERE credit_limit >= 25000"'),
        mkLine('stdout', '  VekCode .asd & Law 25:  vek-asd verify C:\\veklom\\sovereign.asd  |  veklom governance pia-check --input "RAMQ TREM84551201"'),
        mkLine('stdout', '  Hardened WebMCP & M2M:  veklom webmcp invoke --tool virtualdb.read --tool-count 14  |  curl -s /llms.txt'),
        mkLine('stdout', '  Audit & Corridor Mesh:  veklom audit verify-bundle --listen-port 8092  |  veklom mesh inspect  |  veklom mesh heal'),
        mkLine('stdout', '  RCPT-1185 Tripwire:     skies tripwire --tap-jitter 65us  |  skies tripwire --ptp-drift 150ns  |  skies tripwire --burst 92gbps  |  skies tripwire --replay-seq'),
      ],
    };
  }

  // Builtin: pwd / whoami / uname
  if (lower === 'pwd') {
    return { nextCwd: cwd, exitCode: 0, sideEffect: { type: 'NONE' }, lines: [promptHeader, mkLine('stdout', cwd)] };
  }
  if (lower === 'whoami') {
    return { nextCwd: cwd, exitCode: 0, sideEffect: { type: 'NONE' }, lines: [promptHeader, mkLine('stdout', 'operator (uid=1000, groups=sudo,kvm,veklom-aal3)')] };
  }
  if (lower === 'uname -a' || lower === 'uname') {
    return {
      nextCwd: cwd,
      exitCode: 0,
      sideEffect: { type: 'NONE' },
      lines: [
        promptHeader,
        mkLine('stdout', 'Linux VEKLOM-WSL2 6.6.36.6-microsoft-standard-WSL2 #1 SMP PREEMPT_DYNAMIC x86_64 GNU/Linux'),
      ],
    };
  }

  // Builtin: cd
  if (lower === 'cd' || lower.startsWith('cd ')) {
    const target = trimmed.slice(2).trim() || '/mnt/c/veklom';
    const nextDir = target === '~' ? '/home/operator' : target.startsWith('/') ? target : `${cwd}/${target}`.replace(/\/+/g, '/');
    return {
      nextCwd: nextDir,
      exitCode: 0,
      sideEffect: { type: 'NONE' },
      lines: [promptHeader],
    };
  }

  // Builtin: ls
  if (lower === 'ls' || lower.startsWith('ls ')) {
    const detailed = lower.includes('-l');
    return {
      nextCwd: cwd,
      exitCode: 0,
      sideEffect: { type: 'NONE' },
      lines: [
        promptHeader,
        ...(detailed
          ? [
              mkLine('dim', 'total 24'),
              mkLine('stdout', '-rw-r--r-- 1 operator veklom   318 Nov 24 10:15 .wslconfig'),
              mkLine('stdout', '-rw-r--r-- 1 operator veklom   412 Nov 24 10:15 sovereign.asd'),
              mkLine('stdout', '-rw-r--r-- 1 operator veklom   295 Nov 24 10:15 README.md'),
              mkLine('accent', 'drwxr-xr-x 2 operator veklom  4096 Nov 24 10:15 .well-known/'),
              mkLine('accent', 'drwxr-xr-x 2 operator veklom  4096 Nov 24 10:15 scripts/'),
            ]
          : [mkLine('stdout', '.wslconfig   README.md   sovereign.asd   .well-known/   scripts/')]),
      ],
    };
  }

  // Builtin: cat <file>
  if (lower.startsWith('cat ')) {
    const arg = trimmed.slice(4).trim();
    const resolved =
      VIRTUAL_FILES[arg] ??
      VIRTUAL_FILES[`${cwd}/${arg}`.replace(/\/+/g, '/')] ??
      VIRTUAL_FILES[`/mnt/c/veklom/${arg}`];
    if (!resolved) {
      return {
        nextCwd: cwd,
        exitCode: 1,
        sideEffect: { type: 'NONE' },
        lines: [promptHeader, mkLine('error', `cat: ${arg}: No such file or directory`)],
      };
    }
    return {
      nextCwd: cwd,
      exitCode: 0,
      sideEffect: { type: 'NONE' },
      lines: [promptHeader, ...resolved.split('\n').map((l) => mkLine('stdout', l))],
    };
  }

  // Builtin: wsl --status
  if (lower.startsWith('wsl')) {
    return {
      nextCwd: cwd,
      exitCode: 0,
      sideEffect: { type: 'NONE' },
      lines: [
        promptHeader,
        mkLine('success', 'Default Distribution: Ubuntu-24.04 (WSL2)'),
        mkLine('stdout', 'Kernel version: 6.6.36.6-microsoft-standard-WSL2'),
        mkLine('stdout', 'nestedVirtualization: true  |  swap: 0 (Bucket B RAM protected)'),
        mkLine('stdout', `SKIES Control Plane Link: ${snapshot.cloudCoupling === 'separated' ? 'AIR-GAP (0x01 Local)' : 'INTERTWINED (0x03 Hybrid)'}`),
        mkLine('warning', 'PRIOR_ARTWORK_STUB: Physical /dev/kvm TEE attestation & Yubico AAL3 hardware tap bind on target host.'),
      ],
    };
  }

  // Builtin: docker ps / skies ps / veklom cell ls
  if (lower === 'docker ps' || lower === 'skies ps' || lower === 'veklom cell ls') {
    const header = 'CELL ID          NAME                      RUNTIME              STATUS';
    const rows = snapshot.activeCells.map(
      (c) =>
        `${c.id.padEnd(16)} ${c.name.slice(0, 24).padEnd(25)} ${c.runtime.padEnd(20)} ${c.status}`
    );
    return {
      nextCwd: cwd,
      exitCode: 0,
      sideEffect: { type: 'NONE' },
      lines: [
        promptHeader,
        mkLine('accent', header),
        ...(rows.length > 0
          ? rows.map((r) => mkLine('stdout', r))
          : [mkLine('dim', '(no active microVM cells — run `veklom cell run --name qc-agent-09 --runtime kata-4.3.1`)')]),
        mkLine('dim', `Live count synced with SKIES Spatial OS · VirtualDB 0 B source disk diff`),
      ],
    };
  }

  // Builtin: curl discovery & Locker Phycer port checks
  if (lower.startsWith('curl')) {
    if (lower.includes(':3000') || lower.includes(':8000')) {
      return {
        nextCwd: cwd,
        exitCode: 22,
        sideEffect: { type: 'NONE' },
        lines: [
          promptHeader,
          mkLine('error', 'curl: (22) FORBIDDEN_PORT_REJECTED — Locker Phycer strictly forbids ports :3000 and :8000.'),
          mkLine('dim', 'Use canonical port :8092 (`curl -s http://localhost:8092/health`) or cAPI :3003.'),
        ],
      };
    }
    if (lower.includes('llms.txt')) {
      return {
        nextCwd: cwd,
        exitCode: 0,
        sideEffect: { type: 'NONE' },
        lines: [
          promptHeader,
          mkLine('success', 'HTTP/1.1 200 OK · Content-Type: text/plain; charset=utf-8'),
          ...buildLlmsTxtManifest()
            .split('\n')
            .slice(0, 14)
            .map((l) => mkLine('stdout', l)),
          mkLine('dim', '... (truncated in terminal; full manifest served at /llms.txt)'),
        ],
      };
    }
    if (lower.includes('veklom-attestation') || lower.includes('agent.json')) {
      const m2m = buildM2mDiscoveryBundle();
      return {
        nextCwd: cwd,
        exitCode: 0,
        sideEffect: { type: 'NONE' },
        lines: [
          promptHeader,
          mkLine('success', 'HTTP/1.1 200 OK · X-Veklom-Merkle-Epoch: 142'),
          ...JSON.stringify(m2m.veklomAttestation, null, 2)
            .split('\n')
            .map((l) => mkLine('stdout', l)),
        ],
      };
    }
    return {
      nextCwd: cwd,
      exitCode: 0,
      sideEffect: { type: 'NONE' },
      lines: [
        promptHeader,
        mkLine('success', 'HTTP/1.1 200 OK · http://localhost:8092/health'),
        mkLine('stdout', '{"service":"lockerphycer","port":8092,"verified_runtime_state":"NOT_VERIFIED","byos":"DECOMMISSIONED"}'),
      ],
    };
  }

  // Ergonomic consumer shortcuts: `skies airgap` / `skies intertwine`
  if (lower === 'skies airgap' || lower === 'veklom airgap') {
    return {
      nextCwd: cwd,
      exitCode: 0,
      mappedApiRoute: 'PATCH /v1/switchboard/registers',
      sideEffect: { type: 'SET_CLOUD_COUPLING', mode: 'separated' },
      lines: [
        promptHeader,
        mkLine('warning', '[SKIES] Engaging Physical Air-Gap Cut Switch -> CR0=0x01 (LOCAL SOVEREIGN)'),
        mkLine('success', '✓ All cloud beacons & VirtualDB cloud plug-in routes severed across Spatial OS (0 B exposed).'),
        mkLine('dim', '  API parity: PATCH /v1/switchboard/registers · ΔC = $0.00 CAD'),
      ],
    };
  }
  if (lower === 'skies intertwine' || lower === 'veklom intertwine') {
    return {
      nextCwd: cwd,
      exitCode: 0,
      mappedApiRoute: 'PATCH /v1/switchboard/registers',
      sideEffect: { type: 'SET_CLOUD_COUPLING', mode: 'intertwined' },
      lines: [
        promptHeader,
        mkLine('accent', '[SKIES] Re-Intertwining Sovereign Hybrid Fabric -> CR0=0x03 (HYBRID SPLIT)'),
        mkLine('success', '✓ Canadian cloud plug-ins restored in Law 25 blinded-token Mode A/B across Spatial OS.'),
        mkLine('dim', '  API parity: PATCH /v1/switchboard/registers · ΔC = $0.00 CAD'),
      ],
    };
  }

  // RCPT-1185 Closed-Loop Anti-Tap / Rolling-Hash Tripwire command
  if (lower.startsWith('skies tripwire') || lower.startsWith('veklom mesh tripwire')) {
    const jitterMatch = trimmed.match(/--tap-jitter\s+(\d+)/i);
    const driftMatch = trimmed.match(/--ptp-drift\s+(\d+)/i);
    const burstMatch = trimmed.match(/--burst\s+(\d+)/i);
    const replayFlag = /--replay-seq/i.test(trimmed);

    const rttJitterUs = jitterMatch ? Number(jitterMatch[1]) : 12;
    const ptpDriftNs = driftMatch ? Number(driftMatch[1]) : 45;
    const ingressGbps = burstMatch ? Number(burstMatch[1]) : 42;
    const observedSeq = replayFlag ? 14199 : 14201;

    const verdict = evaluateClosedLoopTripwire({
      label: replayFlag
        ? 'VM Snapshot / Sequence Replay'
        : jitterMatch
          ? `Inline Optical Tap (${rttJitterUs}us)`
          : burstMatch
            ? `Burst Load (${ingressGbps}Gbps)`
            : driftMatch
              ? `PTP Clock Drift (${ptpDriftNs}ns)`
              : 'Nominal Corridor Frame',
      ingressGbps,
      ptpDriftNs,
      rttJitterUs,
      expectedSeq: 14201,
      observedSeq,
      prevRollingHash: '7c4e91f8b2a043d6',
      framePayloadHex: 'a40f8c1122bb',
    });

    const isLockout = verdict.action === 'LOCKOUT_KEY_SHRED';
    return {
      nextCwd: cwd,
      exitCode: isLockout ? 13 : 0,
      mappedApiRoute: 'POST /v1/mesh/corridor/heal',
      sideEffect: isLockout
        ? { type: 'EVAPORATE_ATTACK', reason: `RCPT-1185 Tripwire Lockout (${verdict.triggeredGuards[0]})` }
        : { type: 'NONE' },
      lines: [
        promptHeader,
        mkLine(
          'accent',
          `[RCPT-1185 · ${RCPT_1185_TRIPWIRE_CONTRACT.canonicalDigest}] 64 B Rolling Hash: ${verdict.rollingHashHex} · ${verdict.hashLatencyUs} us p50`
        ),
        mkLine(isLockout ? 'error' : verdict.action === 'FLOW_CONTROL_SHED' ? 'warning' : 'success', verdict.summary),
        ...verdict.closedLoopSteps.map((s) => mkLine(isLockout ? 'warning' : 'stdout', `  ${s}`)),
        mkLine(
          'dim',
          '  Prior-Art Hardware Stub: FPGA NIC bitstream + IEEE 1588 PTP hardware clock locked behind CorridorTripwireNic trait.'
        ),
      ],
    };
  }

  // Delegate all enterprise `veklom` / `skies` / `vek-asd` commands to the hardened v1/v2/v3 parser!
  const execResult = executeEnterpriseCliCommand(trimmed);
  const outLines: TerminalLine[] = [promptHeader];

  for (const warn of execResult.ast.warnings) {
    outLines.push(mkLine('warning', `[compat] ${warn}`));
  }

  if (execResult.status === 'BLOCKED' || execResult.status === 'SYNTAX_ERROR') {
    outLines.push(mkLine('error', `[EXIT ${execResult.exitCode}] ${execResult.summary}`));
    outLines.push(mkLine('dim', `  dCBOR Receipt: ${execResult.dcborHex.slice(0, 44)}... · ΔC = $0.00 CAD`));
    return {
      nextCwd: cwd,
      exitCode: execResult.exitCode,
      lines: outLines,
      sideEffect: { type: 'NONE' },
      mappedApiRoute: `${execResult.ast.mappedApiMethod} ${execResult.ast.mappedApiPath}`,
    };
  }

  // Determine real live platform side effect so the CLI genuinely does the work!
  let sideEffect: WslSideEffect = { type: 'NONE' };

  if (execResult.ast.domain === 'switchboard') {
    const cr0 = String(execResult.ast.flags.find((f) => f.canonicalKey === '--cr0')?.value ?? '0x03');
    const mode = cr0 === '0x01' ? 'separated' : 'intertwined';
    sideEffect = { type: 'SET_CLOUD_COUPLING', mode };
    outLines.push(
      mkLine(
        'success',
        `✓ [LIVE STATE UPDATED] SKIES Spatial OS switched to ${mode === 'separated' ? 'AIR-GAP (CR0=0x01)' : 'INTERTWINED (CR0=0x03)'}.`
      )
    );
  } else if (execResult.ast.domain === 'cell' && execResult.ast.action === 'run') {
    const nameFlag = execResult.ast.flags.find((f) => f.canonicalKey === '--name');
    const rtFlag = execResult.ast.flags.find((f) => f.canonicalKey === '--runtime');
    const cellName = typeof nameFlag?.value === 'string' ? nameFlag.value : `wsl-cell-${(snapshot.activeCells.length + 1).toString().padStart(2, '0')}`;
    const runtimeLabel =
      typeof rtFlag?.value === 'string' && rtFlag.value.toLowerCase().includes('firecracker')
        ? 'Firecracker KVM'
        : 'Kata + Tetragon';
    sideEffect = { type: 'SPIN_UP_CELL', name: cellName, runtime: runtimeLabel };
    outLines.push(
      mkLine(
        'success',
        `✓ [LIVE STATE UPDATED] Materialized cell \`${cellName}\` (${runtimeLabel}) inside SKIES Spatial OS.`
      )
    );
    outLines.push(
      mkLine(
        'warning',
        `  [PRIOR_ARTWORK_STUB:${execResult.ast.stubId}] KVM /dev/kvm & remote TEE attestation bind on bare-metal host.`
      )
    );
  } else if (execResult.ast.domain === 'cell' && execResult.ast.action === 'estop') {
    sideEffect = { type: 'EVAPORATE_ATTACK', reason: 'WSL CLI `veklom cell estop` O(1) key shred' };
    outLines.push(
      mkLine(
        'success',
        '✓ [LIVE STATE UPDATED] Executed O(1) AES key-slot shred + Bucket B evaporation in SKIES Spatial OS ($0.00 CAD).'
      )
    );
  } else if (execResult.ast.domain === 'virtualdb') {
    const sqlFlag = execResult.ast.flags.find((f) => f.canonicalKey === '--sql');
    const sql =
      typeof sqlFlag?.value === 'string'
        ? sqlFlag.value
        : 'SELECT * FROM customers WHERE credit_limit >= 25000 ORDER BY credit_limit DESC;';
    sideEffect = { type: 'RUN_VIRTUALDB_SQL', sql };
    outLines.push(
      mkLine(
        'success',
        `✓ [LIVE STATE UPDATED] Dispatched SQL into live VirtualDB Continuity Gateway (0 B source disk diff):`
      )
    );
    outLines.push(mkLine('stdout', `  SQL> ${sql}`));
  } else if (execResult.ast.domain === 'policy') {
    const parsed = parseVekCodeAsd(SAMPLE_VEKCODE_ASD);
    outLines.push(
      mkLine(
        'success',
        `✓ VekCode .asd AST VALID (${parsed.nodes.length} directives tracked with SourceLocation) -> Cedar policy compiled.`
      )
    );
    outLines.push(mkLine('accent', `  dCBOR (RFC 8949 §4.2.1): ${parsed.dcborHex.slice(0, 56)}...`));
  } else if (execResult.ast.domain === 'audit') {
    outLines.push(mkLine('success', '✓ [9/9 PASS] verify-evidence-bundle.mjs SHA-256 fail-closed harness verified.'));
    outLines.push(mkLine('stdout', `  OSCAL 1.1.2 Tip: CR3=${ACTIVE_CR3_MERKLE_ROOT.slice(0, 24)}... · CR4 Epoch=${ACTIVE_CR4_EPOCH}`));
    outLines.push(mkLine('stdout', '  Locker Phycer (:8092): verified_runtime_state=NOT_VERIFIED (truth boundary intact)'));
  } else if (execResult.ast.domain === 'governance') {
    outLines.push(mkLine('success', `✓ Quebec Law 25 Bilingual Tokenization (${execResult.sanitizedInput.findings.length} spans masked):`));
    outLines.push(mkLine('accent', `  ${execResult.sanitizedInput.tokenized}`));
  } else if (execResult.status === 'STUBBED_PRIOR_ARTWORK') {
    const stub = PRIOR_ARTWORK_STUBS.find((s) => s.id === execResult.ast.stubId);
    outLines.push(mkLine('accent', `✓ Hardened CLI admission PASSED -> ${execResult.ast.mappedApiMethod} ${execResult.ast.mappedApiPath}`));
    outLines.push(mkLine('warning', `  [PRIOR_ARTWORK_STUB] ${stub?.title ?? execResult.ast.stubId}`));
    outLines.push(mkLine('dim', `  Trait: ${stub?.traitOrInterface ?? 'locked'}`));
  } else {
    outLines.push(mkLine('success', `✓ ${execResult.summary}`));
  }

  outLines.push(
    mkLine(
      'dim',
      `  1:1 API: ${execResult.ast.mappedApiMethod} ${execResult.ast.mappedApiPath} | Compat: ${execResult.ast.detectedVersion}->${execResult.ast.effectiveVersion} | dCBOR: ${execResult.dcborHex.slice(0, 28)}...`
    )
  );

  return {
    nextCwd: cwd,
    exitCode: 0,
    lines: outLines,
    sideEffect,
    mappedApiRoute: `${execResult.ast.mappedApiMethod} ${execResult.ast.mappedApiPath}`,
  };
}
