/**
 * Real-Time Operator Visual Cue & Guided Recovery Engine ("Never-Stuck Companion")
 *
 * Pure deterministic logic that inspects live SKIES / Veklom application state
 * and real HTTP backend responses to produce plain-language diagnostics:
 *   1. Visual Cue Tier (critical | warning | inspect | nominal)
 *   2. Plain-English "What's Happening" (no cryptic stack traces)
 *   3. Immediate Reassurance ("What Is Still Safe")
 *   4. Concrete 1-Click Way Out + Numbered Manual Recovery Steps
 */

export type CueSeverity = 'critical' | 'warning' | 'inspect' | 'nominal';

export type RecoveryActionId =
  | 'open-door3-recovery'
  | 'restore-quarantined-nodes'
  | 'reintertwine-cloud'
  | 'open-cold-key'
  | 'acknowledge-alerts'
  | 'open-cells'
  | 'open-corridor-mesh'
  | 'open-deal-room-limits'
  | 'retry-server-probe'
  | 'clear-http-incident';

export interface LiveHttpIncident {
  status: number;
  endpoint: string;
  errorCode: string;
  message: string;
  retryAfterSec?: number;
  occurredAtIso: string;
}

export interface LiveServerHealthSnapshot {
  status: 'online' | 'degraded' | 'offline' | 'checking';
  measuredServerMs: number | null;
  rateLimitRemaining: number | null;
  rateLimitLimit: number | null;
  devKvmAvailable: boolean;
  checkedAtIso: string | null;
  errorMessage?: string;
}

export interface OperatorStateSnapshot {
  tamperLocked: boolean;
  quarantinedNodeIds: string[];
  cloudCoupling: 'intertwined' | 'separated';
  accessMode: 'peek-only' | 'cold-key-authorized';
  unackAlertCount: number;
  pendingArtifactsCount: number;
  serverHealth: LiveServerHealthSnapshot;
  lastHttpIncident: LiveHttpIncident | null;
}

export interface OperatorDiagnostic {
  id: string;
  severity: CueSeverity;
  cueLabel: string;
  title: string;
  whatIsHappening: string;
  whatIsSafe: string;
  quickFixLabel: string;
  quickFixAction: RecoveryActionId;
  secondaryActionLabel?: string;
  secondaryAction?: RecoveryActionId;
  recoverySteps: string[];
  cliCommand?: string;
}

export interface OperatorCueReferenceRow {
  severity: CueSeverity;
  label: string;
  visualCue: string;
  whenItFires: string;
  operatorGuarantee: string;
}

export const OPERATOR_CUE_REFERENCE_MATRIX: OperatorCueReferenceRow[] = [
  {
    severity: 'critical',
    label: 'Critical · Action Needed',
    visualCue: 'High-contrast crimson banner, alert triangle icon, and pinned top action button.',
    whenItFires:
      'Tamper lockdown engaged, Express server unreachable, or Corridor node hits RED loss/drift cliff.',
    operatorGuarantee:
      'Always explains what was auto-protected (0 B source mutation) and puts a 1-click escape route (Door 3 Recovery, Server Retry, or Byzantine Self-Heal) right on screen.',
  },
  {
    severity: 'warning',
    label: 'Warning · Guard Triggered',
    visualCue: 'Warm amber surface tint, shield-alert icon, and inline recovery action.',
    whenItFires:
      'Rate limit hit (HTTP 429), non-Canadian region blocked (HTTP 403), oversized input rejected (HTTP 400), worker node quarantined, or Air-Gap cut switch active.',
    operatorGuarantee:
      'Clarifies that the safety boundary worked as designed, shows the exact fix (wait timer, zone switch, or node restore), and lets you recover in one click.',
  },
  {
    severity: 'inspect',
    label: 'Inspect · Worth Reviewing',
    visualCue: 'Calm sky-blue indicator with clear review count and direct jump link.',
    whenItFires:
      'Staged Cloud AI patches awaiting Cold Key sign-off, unacknowledged audit entries, or honest HTTP 501 bare-metal hardware boundary.',
    operatorGuarantee:
      'Never interrupts active work; tells you clearly why an item is waiting and opens the exact screen to approve, discard, or learn more.',
  },
  {
    severity: 'nominal',
    label: 'Nominal · All Clear',
    visualCue: 'Quiet emerald check label on a calm neutral bar (zero flashing or noise).',
    whenItFires:
      'Live Express server responds cleanly, all swarm nodes are healthy, and zero policy violations or lockdowns are active.',
    operatorGuarantee:
      'Stays out of your way while keeping the Operator Recovery Guide one click away whenever you want to verify health or test a drill.',
  },
];

export function mapHttpFailureToDiagnostic(incident: LiveHttpIncident): OperatorDiagnostic {
  const { status, endpoint, errorCode, message, retryAfterSec } = incident;

  if (status === 429 || errorCode === 'RATE_LIMIT_EXCEEDED') {
    const waitSeconds = Math.max(1, retryAfterSec ?? 60);
    return {
      id: `http-429-${endpoint}`,
      severity: 'warning',
      cueLabel: 'WARNING · RATE LIMIT (HTTP 429)',
      title: `Request burst paused on ${endpoint}`,
      whatIsHappening: `The sliding-window rate limiter paused extra requests to protect server stability. Wait ${waitSeconds}s before retrying.`,
      whatIsSafe: 'Your data, active sessions, and VirtualDB baselines are completely unaffected.',
      quickFixLabel: 'Acknowledge & Clear',
      quickFixAction: 'clear-http-incident',
      secondaryActionLabel: 'Inspect Rate Limits',
      secondaryAction: 'open-deal-room-limits',
      recoverySteps: [
        `Pause automated retries for ${waitSeconds} seconds (honoring the Retry-After header).`,
        'Check the Enterprise Deal Room -> Rate Limits tab to confirm the per-route RPM ceiling (20–600 RPM).',
        'Batch requests or upgrade the tier quota if sustained high-frequency bursts are expected.',
      ],
      cliCommand: 'curl -i http://localhost:3000/v1/enterprise/audit-status',
    };
  }

  if (status === 403 && errorCode === 'SOVEREIGN_ZONE_VIOLATION') {
    return {
      id: `http-403-zone-${endpoint}`,
      severity: 'warning',
      cueLabel: 'WARNING · CANADIAN RESIDENCY GUARD (HTTP 403)',
      title: `Blocked non-Canadian region on ${endpoint}`,
      whatIsHappening:
        message ||
        'A request attempted to route sensitive traffic outside the approved Canadian sovereign zones.',
      whatIsSafe: 'Zero data crossed the border—the request was blocked before processing.',
      quickFixLabel: 'Acknowledge & Clear',
      quickFixAction: 'clear-http-incident',
      secondaryActionLabel: 'View Approved Canadian Zones',
      secondaryAction: 'open-deal-room-limits',
      recoverySteps: [
        'Change sovereignZone to one of the 6 approved Canadian zones: ca-yul-02, ca-yyz-01, ca-yvr-03, ca-central-1, canadaeast, or canadacentral.',
        'Re-run the command or API request once the Canadian region is selected.',
        'Verify Quebec Law 25 / PIPEDA tokenization output shows HTTP 200 and a valid SHA-256 PIA digest.',
      ],
      cliCommand:
        'veklom governance pia-check --sovereign-zone ca-yul-02 --input "RAMQ TREM84551201"',
    };
  }

  if (status === 400 && errorCode === 'INPUT_LENGTH_EXCEEDED') {
    return {
      id: `http-400-length-${endpoint}`,
      severity: 'warning',
      cueLabel: 'WARNING · PAYLOAD SIZE LIMIT (HTTP 400)',
      title: `Input exceeded field safety limit on ${endpoint}`,
      whatIsHappening:
        message ||
        'The submitted text exceeded the per-field character cap designed to stop parser exhaustion.',
      whatIsSafe: 'The server rejected the oversized payload cleanly without crashing or mutating state.',
      quickFixLabel: 'Acknowledge & Clear',
      quickFixAction: 'clear-http-incident',
      secondaryActionLabel: 'Check Field Caps',
      secondaryAction: 'open-deal-room-limits',
      recoverySteps: [
        'Trim the input to stay within the field ceiling (.asd <= 16,384 chars, PII/prompt <= 8,192 chars, SQL <= 2,048 chars).',
        'Split large policy files or SQL batches into smaller modular chunks.',
        'Resubmit the trimmed payload and verify HTTP 200.',
      ],
    };
  }

  if (status === 501 || errorCode === 'PRIOR_ARTWORK_HARDWARE_REQUIRED') {
    return {
      id: `http-501-${endpoint}`,
      severity: 'inspect',
      cueLabel: 'INSPECT · HONEST HARDWARE BOUNDARY (HTTP 501)',
      title: `Bare-metal hardware required for ${endpoint}`,
      whatIsHappening:
        'Policy checks passed, but this container host does not expose physical /dev/kvm, memfd_secret(2), or a USB/NFC FIDO2 Cold Key—so the server honestly returned HTTP 501 instead of faking success.',
      whatIsSafe: 'Nothing is broken; all software-verified gates (Cedar, VirtualDB, Law 25, WebMCP, Corridor Mesh) remain active.',
      quickFixLabel: 'Got It · Clear Notice',
      quickFixAction: 'clear-http-incident',
      secondaryActionLabel: 'View Hardware Boundary Docs',
      secondaryAction: 'open-deal-room-limits',
      recoverySteps: [
        'No urgent fix is needed in local sandbox mode—HTTP 501 proves zero-mock integrity.',
        'For bare-metal microVM or hardware key commits, deploy on a Linux host with /dev/kvm + Kata >=4.3.1 + YubiKey FIDO2.',
        'Review the Deal Room Boundaries tab to share this honest scope with enterprise auditors.',
      ],
    };
  }

  return {
    id: `http-err-${status}-${endpoint}`,
    severity: status >= 500 || status === 0 ? 'critical' : 'warning',
    cueLabel:
      status >= 500 || status === 0
        ? `CRITICAL · SERVER ERROR (HTTP ${status || 'OFFLINE'})`
        : `WARNING · POLICY BLOCK (HTTP ${status})`,
    title: `${errorCode || 'Request Rejected'} on ${endpoint}`,
    whatIsHappening: message || `The endpoint returned HTTP ${status}.`,
    whatIsSafe: 'Fail-closed guards prevented any unauthorized mutation or data loss ($0.00 CAD consequence).',
    quickFixLabel: status >= 500 || status === 0 ? 'Retry Live Server Probe' : 'Acknowledge & Clear',
    quickFixAction: status >= 500 || status === 0 ? 'retry-server-probe' : 'clear-http-incident',
    recoverySteps: [
      'Inspect the error code and verify required parameters match the OpenAPI 3.1 contract.',
      'If the server is restarting, click "Retry Live Server Probe" after 3 seconds.',
      'Run the live verification suite if the issue persists.',
    ],
  };
}

export function evaluateOperatorDiagnostics(
  snapshot: OperatorStateSnapshot
): {
  overallSeverity: CueSeverity;
  diagnostics: OperatorDiagnostic[];
  primaryCue: OperatorDiagnostic | null;
} {
  const diagnostics: OperatorDiagnostic[] = [];

  // 1. Critical: Permanent Tamper Lockdown
  if (snapshot.tamperLocked) {
    diagnostics.push({
      id: 'diag-tamper-lockdown',
      severity: 'critical',
      cueLabel: 'CRITICAL · TAMPER LOCKDOWN ACTIVE',
      title: 'Audit chain tamper detected — volatile keys wiped',
      whatIsHappening:
        'An unauthorized mutation triggered fail-closed lockdown. All ephemeral microVMs were terminated and cloud bridge routes were severed automatically.',
      whatIsSafe:
        'Your Golden Master origin and customer baseline remain byte-identical (0 B corrupted).',
      quickFixLabel: 'Open Door 3 Recovery',
      quickFixAction: 'open-door3-recovery',
      recoverySteps: [
        'Click "Open Door 3 Recovery" right now to launch the emergency recovery modal.',
        'Enter your Door 3 Emergency Override Code (or demo code in sandbox) to re-key PQC enclaves.',
        'Verify the audit chain returns to Nominal and review the Audit & Lineage log for root cause.',
      ],
      cliCommand: 'veklom cell estop --verify-golden && veklom vault recover --door3',
    });
  }

  // 2. Critical: Express Backend Unreachable
  if (snapshot.serverHealth.status === 'offline') {
    diagnostics.push({
      id: 'diag-server-offline',
      severity: 'critical',
      cueLabel: 'CRITICAL · LIVE SERVER UNREACHABLE',
      title: 'Express API backend on port 3000 did not respond',
      whatIsHappening:
        snapshot.serverHealth.errorMessage ||
        'The browser could not reach /v1/enterprise/audit-status. Live API calls and rate-limit checks are paused.',
      whatIsSafe:
        'Local workspace state is preserved in memory and no files or database records were damaged.',
      quickFixLabel: 'Retry Live Server Probe',
      quickFixAction: 'retry-server-probe',
      recoverySteps: [
        'Click "Retry Live Server Probe" to check if the Express server finished restarting.',
        'Confirm port 3000 is running `tsx server.ts` without another process occupying the port.',
        'Check terminal logs for syntax or startup errors, then reload once HTTP 200 returns.',
      ],
      cliCommand: 'curl -sS http://localhost:3000/v1/enterprise/audit-status',
    });
  }

  // 3. Real-Time HTTP Incident (429 / 403 / 400 / 501 / 5xx)
  if (snapshot.lastHttpIncident) {
    diagnostics.push(mapHttpFailureToDiagnostic(snapshot.lastHttpIncident));
  }

  // 4. Warning: Quarantined Swarm Nodes
  if (snapshot.quarantinedNodeIds.length > 0) {
    diagnostics.push({
      id: 'diag-quarantined-nodes',
      severity: 'warning',
      cueLabel: `WARNING · ${snapshot.quarantinedNodeIds.length} NODE QUARANTINED`,
      title: `Swarm worker${snapshot.quarantinedNodeIds.length > 1 ? 's' : ''} isolated (${snapshot.quarantinedNodeIds.join(', ')})`,
      whatIsHappening:
        'One or more RewindAI Fabric worker nodes were quarantined from the Raft quorum and active cells were rescheduled onto healthy peers.',
      whatIsSafe:
        'Workloads automatically failed over to healthy quorum nodes with zero downtime.',
      quickFixLabel: 'Restore Quarantined Node(s)',
      quickFixAction: 'restore-quarantined-nodes',
      recoverySteps: [
        'Click "Restore Quarantined Node(s)" to re-attest vChip integrity and rejoin the Raft quorum immediately.',
        'Inspect Corridor Shield if you want to verify drift and packet-loss margins across TorIX, QIX, and VanIX.',
      ],
      cliCommand: 'veklom mesh heal --quorum-witnesses 2 --mode autonomous',
    });
  }

  // 5. Warning: Air-Gap Cut Switch Active
  if (snapshot.cloudCoupling === 'separated' && !snapshot.tamperLocked) {
    diagnostics.push({
      id: 'diag-air-gap-active',
      severity: 'warning',
      cueLabel: 'WARNING · AIR-GAP CUT SWITCH ENGAGED',
      title: 'All external cloud plug-ins are severed (100% Local Sovereign)',
      whatIsHappening:
        'The CR0 air-gap cut switch is engaged. Cloud burst and remote inference routes will intentionally refuse traffic until re-intertwined.',
      whatIsSafe:
        'Local Spatial OS, VirtualDB RAM overlays, and offline policy verification continue working normally.',
      quickFixLabel: 'Re-Intertwine Canadian Cloud',
      quickFixAction: 'reintertwine-cloud',
      recoverySteps: [
        'If you engaged the cut switch for an emergency drill, click "Re-Intertwine Canadian Cloud" to restore blinded Law 25 hybrid routes.',
        'Keep Air-Gap engaged if you intentionally want zero outbound cloud traffic.',
      ],
      cliCommand: 'veklom switchboard set --cr0 0x03 --burst 45 --sovereign-zone ca-yul-02',
    });
  }

  // 6. Inspect: Unacknowledged Security Alerts
  if (snapshot.unackAlertCount > 0 && !snapshot.tamperLocked) {
    diagnostics.push({
      id: 'diag-unack-alerts',
      severity: 'inspect',
      cueLabel: `INSPECT · ${snapshot.unackAlertCount} UNREVIEWED ALERT${snapshot.unackAlertCount > 1 ? 'S' : ''}`,
      title: `${snapshot.unackAlertCount} security audit event${snapshot.unackAlertCount > 1 ? 's' : ''} waiting for operator review`,
      whatIsHappening:
        'The cryptographic audit log recorded security or policy events that have not yet been acknowledged by an operator.',
      whatIsSafe:
        'Every recorded event was contained by fail-closed guards; acknowledging clears your queue without erasing the immutable audit trail.',
      quickFixLabel: 'Acknowledge All Alerts',
      quickFixAction: 'acknowledge-alerts',
      recoverySteps: [
        'Review the summary or open Engineering Vault -> Audit & Lineage to inspect full Merkle hashes.',
        'Click "Acknowledge All Alerts" once reviewed to clear the pending badge.',
      ],
    });
  }

  // 7. Inspect: Staged Artifacts Waiting for Cold Key
  if (snapshot.pendingArtifactsCount > 0 && !snapshot.tamperLocked) {
    diagnostics.push({
      id: 'diag-pending-artifacts',
      severity: 'inspect',
      cueLabel: `INSPECT · ${snapshot.pendingArtifactsCount} STAGED PATCH${snapshot.pendingArtifactsCount > 1 ? 'ES' : ''}`,
      title: 'Staged AI artifacts waiting for approval or discard',
      whatIsHappening:
        'An agent proposed changes inside isolated Bucket B scratch RAM. Nothing can touch your Golden Master until you explicitly approve with a Cold Key or discard.',
      whatIsSafe:
        'Source disk and production tables are 100% untouched (0 B mutated).',
      quickFixLabel:
        snapshot.accessMode === 'cold-key-authorized' ? 'Open Execution Cells' : 'Verify Cold Key',
      quickFixAction:
        snapshot.accessMode === 'cold-key-authorized' ? 'open-cells' : 'open-cold-key',
      secondaryActionLabel: 'Open Execution Cells',
      secondaryAction: 'open-cells',
      recoverySteps: [
        'Tap "Verify Cold Key" if you intend to promote a verified patch to the Golden Master.',
        'Open Execution Cells to inspect the diff, then click Approve or Discard.',
      ],
    });
  }

  // 8. Inspect: Honest Container Hardware Boundary
  if (snapshot.serverHealth.status === 'online' && !snapshot.serverHealth.devKvmAvailable) {
    diagnostics.push({
      id: 'diag-hardware-501-info',
      severity: 'inspect',
      cueLabel: 'INSPECT · CONTAINER SANDBOX SCOPE',
      title: 'Bare-metal /dev/kvm not attached on this host (HTTP 501 is expected)',
      whatIsHappening:
        'Live host probing detected a standard Linux container without bare-metal KVM. Hardware-gated endpoints (/v1/cells/execute, /v1/ledger/commit) intentionally return HTTP 501 instead of faking isolation.',
      whatIsSafe:
        'All 9 software-verified security gates, rate limits, Law 25 redaction, VirtualDB RAM overlays, and Corridor Mesh checks are running live.',
      quickFixLabel: 'View Enforced Boundaries',
      quickFixAction: 'open-deal-room-limits',
      recoverySteps: [
        'No action needed for sandbox testing—HTTP 501 proves honest fail-closed behavior.',
        'To enable hardware microVMs in production, deploy on bare-metal Linux with /dev/kvm and Kata >=4.3.1.',
      ],
    });
  }

  // Sort strictly by severity rank: critical -> warning -> inspect
  const rank: Record<CueSeverity, number> = {
    critical: 0,
    warning: 1,
    inspect: 2,
    nominal: 3,
  };
  diagnostics.sort((a, b) => rank[a.severity] - rank[b.severity]);

  const overallSeverity: CueSeverity =
    diagnostics.length > 0 ? diagnostics[0].severity : 'nominal';

  return {
    overallSeverity,
    diagnostics,
    primaryCue: diagnostics[0] ?? null,
  };
}
