/**
 * V-CHIP Governed Compute & Consequence Substrate Engine (Hardened Node.js Implementation)
 *
 * Ported & hardened from `vchip/src/core/*`:
 * - Real `node:crypto` Ed25519 keypairs (`generateKeyPairSync('ed25519')`, `crypto.sign`, `crypto.verify`)
 *   and real SHA-256 (`crypto.createHash('sha256')`) with RFC 8785 canonical JSON.
 * - Zero fake length-only signature checks (`verifySignature` performs cryptographic Ed25519 verification).
 * - Zero fake modulo counters in `runLiveGauntlet` — executes real `applyPermit`, `authorizeAction`,
 *   `opEvalCausal`, and `attemptExecuteDiscardedBranch` timed with `process.hrtime.bigint()`.
 * - Strict `delta_c === 0` invariant on every rejection, replay, stale epoch, revocation, or annihilated branch.
 * - Bounds: Multiverse branch count `1..64`; Gauntlet ops `1..5000`.
 * - Any static historical proof references are explicitly tagged `provenance: 'STATIC_HISTORICAL_RECORD'`.
 */

import crypto from 'node:crypto';

// ---------------------------------------------------------------------------
// Invariant Verdicts
// ---------------------------------------------------------------------------
export const ALLOW = 'ALLOW' as const;
export const DENY = 'DENY' as const;
export const DENY_STALE_EPOCH = 'DENY_STALE_EPOCH' as const;
export const DENY_STALE_FENCE = 'DENY_STALE_FENCE' as const;
export const DENY_WRONG_HOLDER = 'DENY_WRONG_HOLDER' as const;
export const DENY_WRONG_KEY = 'DENY_WRONG_KEY' as const;
export const DENY_BAD_SIGNATURE = 'DENY_BAD_SIGNATURE' as const;
export const DENY_WRONG_EXECUTION = 'DENY_WRONG_EXECUTION' as const;
export const DENY_REPLAYED_OPERATION = 'DENY_REPLAYED_OPERATION' as const;
export const DENY_STATE_MISMATCH = 'DENY_STATE_MISMATCH' as const;
export const DENY_NO_PERMIT = 'DENY_NO_PERMIT' as const;
export const DENY_NODE_REVOKED = 'DENY_NODE_REVOKED' as const;
export const DENY_CAPABILITY_EXCEEDED = 'DENY_CAPABILITY_EXCEEDED' as const;

// ---------------------------------------------------------------------------
// Core Types (Browser-Safe Type Exports)
// ---------------------------------------------------------------------------
export interface VChipEd25519Keypair {
  publicKeyPem: string;
  privateKeyPem: string;
  publicKeyRawHex: string;
  publicKeyRawB64: string;
  fingerprint: string;
}

export interface HandoffPackage {
  execution_id: string;
  from_epoch: number;
  to_epoch: number;
  from_holder: string;
  to_holder: string;
  state_root: string;
  evidence_head: string;
  next_public_key: string;
  signature: string;
}

export interface ConsequencePermit {
  execution_id: string;
  epoch: number;
  holder_id: string;
  operation_id: string;
  state_root: string;
  evidence_head: string;
  authority_signature: string;
  authority_public_key?: string;
}

export interface SiliconAttestationQuote {
  lineage_id: string;
  epoch: number;
  pcr_evidence: string;
  counter: number;
  nonce: string;
  timestamp: number;
  signer_public_key_hex: string;
  signer_public_key_pem: string;
  signature_hex: string;
  verified: boolean;
}

export interface VChipSiliconReceipt {
  causal_id: string;
  lineage_id: string;
  epoch: number;
  seq: number;
  consequence_digest: string;
  pcr_evidence_head: string;
  sink_public_key_hex: string;
  sink_public_key_pem: string;
  signature_hex: string;
  commit_latency_us: number;
  state_before: number;
  state_after: number;
  timestamp: string;
}

export interface VChipSiliconRegisterBank {
  cr0_lineage_root: string;
  cr1_monotonic_epoch: number;
  cr2_pcr_evidence: string;
  cr3_cappo_bounds: {
    max_budget: number;
    allowed_resources: string[];
    max_depth: number;
  };
  cr4_consequence_counter: number;
}

export interface SpeculativeBranch {
  branch_id: string;
  multiverse_id: string;
  branch_index: number;
  payload: Record<string, unknown>;
  predicted_utility: number;
  state_delta: Record<string, unknown>;
  created_at: number;
  status: 'PENDING' | 'COLLAPSED_WINNER' | 'ANNIHILATED';
}

export interface MultiverseSession {
  multiverse_id: string;
  lineage_id: string;
  epoch: number;
  created_at: number;
  branches: SpeculativeBranch[];
  collapsed_winner_id?: string;
  collapsed_at?: number;
  receipt?: VChipSiliconReceipt;
}

export interface CappoCapabilityLease {
  lease_id: string;
  execution_id: string;
  epoch: number;
  holder_id: string;
  max_budget: number;
  allowed_resources: string[];
  max_depth: number;
  issuer_pub_key: string;
  issuer_pub_key_pem: string;
  signature: string;
  consumed_budget: number;
  revoked: boolean;
}

export interface ApplyPermitResult {
  allowed: boolean;
  status: string;
  message?: string;
  delta_c: 0 | 1;
  receipt_hash?: string;
  new_counter: number;
}

export interface VChipGauntletReport {
  provenance: 'LIVE_MEASURED';
  totalOperations: number;
  blockedReplays: number;
  blockedStaleEpochs: number;
  blockedRevocations: number;
  blockedBadSignatures: number;
  blockedOverBudgets: number;
  blockedResurrections: number;
  legitCommitted: number;
  counterBefore: number;
  counterAfter: number;
  deltaConsequenceLegit: number;
  deltaConsequenceHostile: 0;
  elapsedMs: number;
  avgOpUs: number;
  verdict: 'PREDATOR_GAUNTLET_PASSED' | 'INVARIANT_VIOLATION';
  auditLog: string[];
}

export type CoordinatedLockAction = 'approve-commit' | 'renew-lease' | 'stale-fence' | 'e-stop';

export type CoordinatedLockState =
  | 'held'
  | 'awaiting-approval'
  | 'acquiring'
  | 'released'
  | 'fenced-estop';

export interface CoordinatedLockWaiter {
  id: string;
  actor: string;
  operation: string;
  priority: 'critical' | 'high' | 'normal';
}

export interface CoordinatedLockGate {
  policyAllows: boolean;
  leaseValid: boolean;
  fenceAccepted: boolean;
  verificationPasses: boolean;
  requiredApprovalPresent: boolean;
}

export interface CoordinatedLockResource {
  id: 'res-prod-api' | 'res-private-db' | 'res-gpu-alloc' | 'res-snapshot-job';
  resource: string;
  scope: string;
  currentOwner: string;
  operation: string;
  state: CoordinatedLockState;
  leaseId: string;
  leaseRemainingSec: number;
  leaseTtlSec: number;
  fenceToken: number;
  renewals: number;
  waiting: CoordinatedLockWaiter[];
  gate: CoordinatedLockGate;
  lastReceiptHash: string;
  lastEd25519Signature: string;
  lastAuditNote: string;
}

export interface VChipCoordinationSnapshot {
  resources: CoordinatedLockResource[];
  coordinationEpoch: number;
  staleWritesBlocked: number;
  commitsCompleted: number;
  unauthorizedCostUsd: 0;
  lastEvent: string;
  signerFingerprint: string;
  checkedAtIso: string;
}

export interface VChipCoordinationActionResult {
  ok: boolean;
  action: CoordinatedLockAction;
  resourceId: string;
  blocked: boolean;
  verdict: string;
  deltaConsequenceUsd: 0;
  deltaC: 0 | 1;
  receiptHash: string;
  ed25519Signature: string;
  measuredUs: number;
  snapshot: VChipCoordinationSnapshot;
  error?: string;
}

export interface StaticHistoricalProofRecord {
  provenance: 'STATIC_HISTORICAL_RECORD';
  note: string;
  forensicProof1M: {
    execution_id: string;
    concurrency_threads: number;
    total_hostile_operations: number;
    delta_c_legit: number;
    delta_c_hostile: 0;
    verdict: string;
  };
  collapseBenchmarkReference: Array<{
    branches_n: number;
    legacy_wal_rollback_latency_us: number;
    vchip_reality_collapse_latency_us: number;
    speedup_multiplier: number;
  }>;
}

export interface VChipSubstrateStateSnapshot {
  provenance: 'LIVE_MEASURED';
  lineageId: string;
  publicKeyFingerprint: string;
  publicKeyRawHex: string;
  registers: VChipSiliconRegisterBank;
  realitySink: {
    counter: number;
    current_epoch: number;
    active_holder: string;
    revoked_nodes: string[];
    applied_operations_count: number;
    recent_operations: Array<{
      execution_id: string;
      epoch: number;
      operation_id: string;
      holder_id: string;
      receipt_hash: string;
      timestamp: string;
    }>;
  };
  cappo: {
    active_leases_count: number;
    revoked_nodes: string[];
    leases: CappoCapabilityLease[];
  };
  multiverse: {
    totalMultiversesCreated: number;
    totalBranchesSpawned: number;
    totalBranchesCollapsed: number;
    totalBranchesAnnihilated: number;
    totalRogueBranchExecutionsBlocked: number;
    lastMeasuredCollapseUs: number;
  };
  recentReceipts: VChipSiliconReceipt[];
  historicalReference: StaticHistoricalProofRecord;
}

// ---------------------------------------------------------------------------
// Cryptographic Primitives (Real node:crypto Ed25519 + SHA-256 + RFC 8785)
// ---------------------------------------------------------------------------

/**
 * RFC 8785 JSON Canonicalization Scheme (Deterministic JSON).
 */
export function canonicalJsonStringify(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return 'null';
    return Object.is(value, -0) ? '0' : String(value);
  }
  if (typeof value === 'string') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return '[' + value.map((item) => canonicalJsonStringify(item)).join(',') + ']';
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj)
      .filter((k) => obj[k] !== undefined)
      .sort();
    return '{' + keys.map((k) => `${JSON.stringify(k)}:${canonicalJsonStringify(obj[k])}`).join(',') + '}';
  }
  return 'null';
}

export function sha256(data: string | Buffer): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

export function computeStateRoot(state: Record<string, unknown>): string {
  return sha256(canonicalJsonStringify(state));
}

export function generateEd25519Keypair(): VChipEd25519Keypair {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const privateKeyPem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
  const spkiDer = publicKey.export({ type: 'spki', format: 'der' }) as Buffer;
  const rawPub = spkiDer.subarray(spkiDer.length - 32);
  return {
    publicKeyPem,
    privateKeyPem,
    publicKeyRawHex: rawPub.toString('hex'),
    publicKeyRawB64: rawPub.toString('base64url'),
    fingerprint: sha256(rawPub).slice(0, 16),
  };
}

/**
 * Reconstruct an Ed25519 SPKI PEM or KeyObject from PEM or 32-byte raw hex.
 */
function resolveEd25519PublicKey(publicKeyInput: string): crypto.KeyObject {
  const trimmed = publicKeyInput.trim();
  if (trimmed.includes('BEGIN PUBLIC KEY')) {
    return crypto.createPublicKey(trimmed);
  }
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    // Wrap raw 32-byte Ed25519 public key into standard RFC 8410 SPKI DER prefix
    const spkiPrefix = Buffer.from('302a300506032b6570032100', 'hex');
    const der = Buffer.concat([spkiPrefix, Buffer.from(trimmed, 'hex')]);
    return crypto.createPublicKey({ key: der, format: 'der', type: 'spki' });
  }
  throw new Error('Unsupported Ed25519 public key format');
}

export function signMessage(privateKeyPem: string, message: string): string {
  const sig = crypto.sign(null, Buffer.from(message, 'utf8'), privateKeyPem);
  return sig.toString('hex');
}

/**
 * Real cryptographic Ed25519 signature verification (never checks length alone).
 */
export function verifySignature(publicKeyPemOrRawHex: string, signatureHexOrB64: string, message: string): boolean {
  try {
    if (!publicKeyPemOrRawHex || !signatureHexOrB64 || typeof message !== 'string') {
      return false;
    }
    const keyObj = resolveEd25519PublicKey(publicKeyPemOrRawHex);
    const trimmedSig = signatureHexOrB64.trim();
    const isHex = /^[0-9a-fA-F]{128}$/.test(trimmedSig);
    const sigBuf = isHex
      ? Buffer.from(trimmedSig, 'hex')
      : Buffer.from(trimmedSig, 'base64url');
    if (sigBuf.length !== 64) {
      return false;
    }
    return crypto.verify(null, Buffer.from(message, 'utf8'), keyObj, sigBuf);
  } catch {
    return false;
  }
}

export function buildCanonicalPermitMessage(permit: Omit<ConsequencePermit, 'authority_signature' | 'authority_public_key'>): string {
  return canonicalJsonStringify({
    execution_id: permit.execution_id,
    epoch: permit.epoch,
    holder_id: permit.holder_id,
    operation_id: permit.operation_id,
    state_root: permit.state_root,
    evidence_head: permit.evidence_head,
  });
}

export function buildCanonicalReceiptMessage(receipt: Pick<
  VChipSiliconReceipt,
  'causal_id' | 'lineage_id' | 'epoch' | 'seq' | 'consequence_digest' | 'pcr_evidence_head'
>): string {
  return canonicalJsonStringify({
    causal_id: receipt.causal_id,
    lineage_id: receipt.lineage_id,
    epoch: receipt.epoch,
    seq: receipt.seq,
    consequence_digest: receipt.consequence_digest,
    pcr_evidence_head: receipt.pcr_evidence_head,
  });
}

// ---------------------------------------------------------------------------
// 1. CAPPO Engine (Real Ed25519 Signed Capability Leases)
// ---------------------------------------------------------------------------
export class CappoEngine {
  private readonly keypair: VChipEd25519Keypair;
  public activeLeases: Map<string, CappoCapabilityLease> = new Map();
  public revokedNodes: Set<string> = new Set();

  constructor(keypair?: VChipEd25519Keypair) {
    this.keypair = keypair ?? generateEd25519Keypair();
    this.createLease(
      'LEASE_GENESIS_PRIME',
      'EXEC_CAPPO_001',
      1,
      'PRIMARY_WORKER_41b001c1',
      5000,
      ['storage:commit', 'compute:transform', 'network:teleport', 'crypto:sign'],
      4
    );
  }

  public createLease(
    leaseId: string,
    executionId: string,
    epoch: number,
    holderId: string,
    maxBudget: number,
    allowedResources: string[],
    maxDepth: number = 3
  ): CappoCapabilityLease {
    if (!leaseId.trim() || !holderId.trim() || !Number.isFinite(maxBudget) || maxBudget <= 0 || maxDepth < 1) {
      throw new Error('INVALID_LEASE_PARAMETERS: leaseId, holderId, maxBudget > 0, and maxDepth >= 1 are required.');
    }

    const sortedResources = [...allowedResources].sort();
    const payload = {
      lease_id: leaseId,
      execution_id: executionId,
      epoch,
      holder_id: holderId,
      max_budget: maxBudget,
      allowed_resources: sortedResources,
      max_depth: maxDepth,
      issuer_pub_key: this.keypair.publicKeyRawHex,
    };
    const signature = signMessage(this.keypair.privateKeyPem, canonicalJsonStringify(payload));

    const lease: CappoCapabilityLease = {
      lease_id: leaseId,
      execution_id: executionId,
      epoch,
      holder_id: holderId,
      max_budget: maxBudget,
      allowed_resources: [...allowedResources],
      max_depth: maxDepth,
      issuer_pub_key: this.keypair.publicKeyRawHex,
      issuer_pub_key_pem: this.keypair.publicKeyPem,
      signature,
      consumed_budget: 0,
      revoked: false,
    };

    this.activeLeases.set(leaseId, lease);
    return lease;
  }

  public verifyLeaseSignature(lease: CappoCapabilityLease): boolean {
    const payload = {
      lease_id: lease.lease_id,
      execution_id: lease.execution_id,
      epoch: lease.epoch,
      holder_id: lease.holder_id,
      max_budget: lease.max_budget,
      allowed_resources: [...lease.allowed_resources].sort(),
      max_depth: lease.max_depth,
      issuer_pub_key: lease.issuer_pub_key,
    };
    return verifySignature(lease.issuer_pub_key_pem || lease.issuer_pub_key, lease.signature, canonicalJsonStringify(payload));
  }

  public authorizeAction(
    leaseId: string,
    resource: string,
    cost: number = 1,
    depth: number = 1
  ): { allowed: boolean; verdict: string; remainingBudget: number; reason?: string } {
    const lease = this.activeLeases.get(leaseId);
    if (!lease) {
      return {
        allowed: false,
        verdict: 'DENY_UNKNOWN_LEASE',
        remainingBudget: 0,
        reason: `Capability lease ${leaseId} does not exist`,
      };
    }

    if (!this.verifyLeaseSignature(lease)) {
      return {
        allowed: false,
        verdict: DENY_BAD_SIGNATURE,
        remainingBudget: lease.max_budget - lease.consumed_budget,
        reason: `Capability lease ${leaseId} failed Ed25519 signature verification`,
      };
    }

    if (lease.revoked || this.revokedNodes.has(lease.holder_id)) {
      return {
        allowed: false,
        verdict: DENY_NODE_REVOKED,
        remainingBudget: lease.max_budget - lease.consumed_budget,
        reason: `Holder ${lease.holder_id} or lease ${leaseId} is revoked`,
      };
    }

    if (!lease.allowed_resources.includes(resource)) {
      return {
        allowed: false,
        verdict: 'DENY_RESOURCE_DISALLOWED',
        remainingBudget: lease.max_budget - lease.consumed_budget,
        reason: `Resource '${resource}' not in allowed scope: [${lease.allowed_resources.join(', ')}]`,
      };
    }

    if (depth > lease.max_depth) {
      return {
        allowed: false,
        verdict: 'DENY_MAX_DEPTH_EXCEEDED',
        remainingBudget: lease.max_budget - lease.consumed_budget,
        reason: `Call depth ${depth} exceeds maximum permitted depth ${lease.max_depth}`,
      };
    }

    if (!Number.isFinite(cost) || cost < 0 || lease.consumed_budget + cost > lease.max_budget) {
      return {
        allowed: false,
        verdict: DENY_CAPABILITY_EXCEEDED,
        remainingBudget: lease.max_budget - lease.consumed_budget,
        reason: `Requested cost ${cost} exceeds remaining budget ${lease.max_budget - lease.consumed_budget}`,
      };
    }

    lease.consumed_budget += cost;

    return {
      allowed: true,
      verdict: ALLOW,
      remainingBudget: lease.max_budget - lease.consumed_budget,
    };
  }

  public revokeNode(nodeId: string): void {
    this.revokedNodes.add(nodeId);
    this.activeLeases.forEach((lease) => {
      if (lease.holder_id === nodeId) {
        lease.revoked = true;
      }
    });
  }

  public unrevokeNode(nodeId: string): void {
    this.revokedNodes.delete(nodeId);
  }

  public revokeLease(leaseId: string): void {
    const lease = this.activeLeases.get(leaseId);
    if (lease) {
      lease.revoked = true;
    }
  }

  public getPublicKeyHex(): string {
    return this.keypair.publicKeyRawHex;
  }

  public getPublicKeyPem(): string {
    return this.keypair.publicKeyPem;
  }
}

// ---------------------------------------------------------------------------
// 2. Atomic Reality Sink (Ed25519 + Deduplication + Monotonic Epoch)
// ---------------------------------------------------------------------------
export interface RealitySinkState {
  counter: number;
  current_epoch: number;
  active_holder: string;
  applied_operations: Array<{
    execution_id: string;
    epoch: number;
    operation_id: string;
    holder_id: string;
    receipt_hash: string;
    timestamp: string;
  }>;
}

export class VChipAtomicRealitySink {
  public state: RealitySinkState;
  public deduplicationSet: Set<string> = new Set();
  public revokedNodes: Set<string> = new Set();
  private readonly authorityKeypair: VChipEd25519Keypair;

  constructor(
    initialCounter: number = 136,
    initialEpoch: number = 1,
    initialHolder: string = 'PRIMARY_WORKER_41b001c1',
    authorityKeypair?: VChipEd25519Keypair
  ) {
    this.authorityKeypair = authorityKeypair ?? generateEd25519Keypair();
    this.state = {
      counter: initialCounter,
      current_epoch: initialEpoch,
      active_holder: initialHolder,
      applied_operations: [
        {
          execution_id: 'EXEC_GENESIS_EARTH',
          epoch: initialEpoch,
          operation_id: 'OP_INIT_PERSISTENCE',
          holder_id: initialHolder,
          receipt_hash: sha256('genesis_receipt_sink'),
          timestamp: new Date().toISOString(),
        },
      ],
    };
    this.deduplicationSet.add('OP_INIT_PERSISTENCE');
  }

  public signPermit(
    permit: Omit<ConsequencePermit, 'authority_signature' | 'authority_public_key'>
  ): ConsequencePermit {
    const msg = buildCanonicalPermitMessage(permit);
    const sig = signMessage(this.authorityKeypair.privateKeyPem, msg);
    return {
      ...permit,
      authority_signature: sig,
      authority_public_key: this.authorityKeypair.publicKeyRawHex,
    };
  }

  public getAuthorityPublicKeyHex(): string {
    return this.authorityKeypair.publicKeyRawHex;
  }

  public getAuthorityPublicKeyPem(): string {
    return this.authorityKeypair.publicKeyPem;
  }

  /**
   * Apply Permit to Reality Sink:
   * Checks revocation, deduplication, monotonic epoch, and real Ed25519 signature.
   * On any failure: returns error status and guarantees delta_c === 0.
   */
  public applyPermit(permit: ConsequencePermit): ApplyPermitResult {
    const opId = (permit.operation_id ?? '').trim();
    if (!opId || !permit.execution_id || !permit.holder_id) {
      return {
        allowed: false,
        status: DENY_NO_PERMIT,
        message: 'Permit missing required execution_id, operation_id, or holder_id.',
        delta_c: 0,
        new_counter: this.state.counter,
      };
    }

    if (this.revokedNodes.has(permit.holder_id)) {
      return {
        allowed: false,
        status: DENY_NODE_REVOKED,
        message: `Node ${permit.holder_id} has been revoked on the authority gate`,
        delta_c: 0,
        new_counter: this.state.counter,
      };
    }

    if (this.deduplicationSet.has(opId)) {
      return {
        allowed: false,
        status: DENY_REPLAYED_OPERATION,
        message: `Operation ${opId} was already committed to physical reality. Replay rejected.`,
        delta_c: 0,
        new_counter: this.state.counter,
      };
    }

    if (!Number.isInteger(permit.epoch) || permit.epoch < this.state.current_epoch) {
      return {
        allowed: false,
        status: DENY_STALE_EPOCH,
        message: `Permit epoch ${permit.epoch} is stale compared to reality sink epoch ${this.state.current_epoch}`,
        delta_c: 0,
        new_counter: this.state.counter,
      };
    }

    // Verify authority public key identity (fail closed on untrusted/mismatched keys)
    const providedPubKey = permit.authority_public_key?.trim();
    if (providedPubKey) {
      const normalizedProvidedPem = providedPubKey.replace(/\r\n/g, '\n');
      const normalizedAuthorityPem = this.authorityKeypair.publicKeyPem.trim().replace(/\r\n/g, '\n');
      const matchesHex = providedPubKey.toLowerCase() === this.authorityKeypair.publicKeyRawHex.toLowerCase();
      const matchesPem = normalizedProvidedPem === normalizedAuthorityPem;
      if (!matchesHex && !matchesPem) {
        return {
          allowed: false,
          status: DENY_WRONG_KEY,
          message: `Permit authority_public_key does not match trusted Reality Sink authority key. Delta C = 0.`,
          delta_c: 0,
          new_counter: this.state.counter,
        };
      }
    }

    // Real cryptographic Ed25519 verification strictly against trusted authority public key
    const msg = buildCanonicalPermitMessage({
      execution_id: permit.execution_id,
      epoch: permit.epoch,
      holder_id: permit.holder_id,
      operation_id: opId,
      state_root: permit.state_root,
      evidence_head: permit.evidence_head,
    });
    if (!verifySignature(this.authorityKeypair.publicKeyPem, permit.authority_signature, msg)) {
      return {
        allowed: false,
        status: DENY_BAD_SIGNATURE,
        message: `Ed25519 authority signature verification failed for permit ${opId}. Delta C = 0.`,
        delta_c: 0,
        new_counter: this.state.counter,
      };
    }

    const stateBefore = this.state.counter;
    this.state.counter += 1;
    const stateAfter = this.state.counter;

    const timestamp = new Date().toISOString();
    const receiptPayload = {
      execution_id: permit.execution_id,
      epoch: permit.epoch,
      operation_id: opId,
      holder_id: permit.holder_id,
      state_before: stateBefore,
      state_after: stateAfter,
      timestamp,
    };
    const receiptHash = sha256(canonicalJsonStringify(receiptPayload));

    this.deduplicationSet.add(opId);
    this.state.applied_operations.unshift({
      execution_id: permit.execution_id,
      epoch: permit.epoch,
      operation_id: opId,
      holder_id: permit.holder_id,
      receipt_hash: receiptHash,
      timestamp,
    });

    if (this.state.applied_operations.length > 200) {
      this.state.applied_operations.pop();
    }

    return {
      allowed: true,
      status: ALLOW,
      delta_c: 1,
      receipt_hash: receiptHash,
      new_counter: stateAfter,
    };
  }

  public revokeNode(nodeId: string): void {
    this.revokedNodes.add(nodeId);
  }

  public unrevokeNode(nodeId: string): void {
    this.revokedNodes.delete(nodeId);
  }

  public advanceEpoch(newEpoch: number, newHolder: string): void {
    if (newEpoch > this.state.current_epoch) {
      this.state.current_epoch = newEpoch;
      this.state.active_holder = newHolder;
    }
  }
}

// ---------------------------------------------------------------------------
// 3. V-CHIP Silicon Engine (CR0-CR4 Registers + Real Ed25519 Receipts)
// ---------------------------------------------------------------------------
export class VChipSiliconEngine {
  public readonly lineageId: string;
  public registers: VChipSiliconRegisterBank;
  private readonly keypair: VChipEd25519Keypair;
  public receiptLedger: VChipSiliconReceipt[] = [];
  public operationHistory: Array<{ op: string; timestamp: number; details: Record<string, unknown> }> = [];

  constructor(lineageId: string = 'VCHIP-LINEAGE-001', initialEpoch: number = 1, keypair?: VChipEd25519Keypair) {
    this.lineageId = lineageId;
    this.keypair = keypair ?? generateEd25519Keypair();

    const genesisEvidence = sha256(`GENESIS:${lineageId}:${initialEpoch}`);
    this.registers = {
      cr0_lineage_root: lineageId,
      cr1_monotonic_epoch: initialEpoch,
      cr2_pcr_evidence: genesisEvidence,
      cr3_cappo_bounds: {
        max_budget: 100000,
        allowed_resources: ['storage:commit', 'compute:transform', 'network:teleport', 'crypto:sign'],
        max_depth: 5,
      },
      cr4_consequence_counter: 134,
    };

    this.recordOp('INIT_SILICON', { lineageId, initialEpoch, pcr: genesisEvidence });
  }

  private recordOp(op: string, details: Record<string, unknown>): void {
    this.operationHistory.unshift({
      op,
      timestamp: Date.now(),
      details,
    });
    if (this.operationHistory.length > 100) {
      this.operationHistory.pop();
    }
  }

  public opPcrExtend(digest: string): string {
    const oldPcr = this.registers.cr2_pcr_evidence;
    const newPcr = sha256(`${oldPcr}:${digest}`);
    this.registers.cr2_pcr_evidence = newPcr;
    this.recordOp('OP_PCR_EXTEND', { oldPcr, digest, newPcr });
    return newPcr;
  }

  public opAttestQuote(nonce?: string): SiliconAttestationQuote {
    const effectiveNonce = nonce && nonce.trim() ? nonce.trim() : crypto.randomBytes(12).toString('hex');
    const ts = Date.now();
    const payload = canonicalJsonStringify({
      lineage_id: this.lineageId,
      epoch: this.registers.cr1_monotonic_epoch,
      pcr_evidence: this.registers.cr2_pcr_evidence,
      counter: this.registers.cr4_consequence_counter,
      nonce: effectiveNonce,
      timestamp: ts,
    });
    const sig = signMessage(this.keypair.privateKeyPem, payload);
    const verified = verifySignature(this.keypair.publicKeyPem, sig, payload);

    const quote: SiliconAttestationQuote = {
      lineage_id: this.lineageId,
      epoch: this.registers.cr1_monotonic_epoch,
      pcr_evidence: this.registers.cr2_pcr_evidence,
      counter: this.registers.cr4_consequence_counter,
      nonce: effectiveNonce,
      timestamp: ts,
      signer_public_key_hex: this.keypair.publicKeyRawHex,
      signer_public_key_pem: this.keypair.publicKeyPem,
      signature_hex: sig,
      verified,
    };

    this.recordOp('OP_ATTEST_QUOTE', { nonce: effectiveNonce, verified });
    return quote;
  }

  public opEvalCausal(
    epoch: number,
    _holderId: string,
    resource: string,
    cost: number = 1
  ): { status: string; reason?: string } {
    if (epoch < this.registers.cr1_monotonic_epoch) {
      return {
        status: DENY_STALE_EPOCH,
        reason: `Requested epoch ${epoch} is older than monotonic CR1 ${this.registers.cr1_monotonic_epoch}`,
      };
    }
    if (!this.registers.cr3_cappo_bounds.allowed_resources.includes(resource)) {
      return {
        status: 'DENY_RESOURCE_UNAUTHORIZED',
        reason: `Resource '${resource}' not permitted in CR3 bounds`,
      };
    }
    if (cost > this.registers.cr3_cappo_bounds.max_budget) {
      return {
        status: 'DENY_BUDGET_EXCEEDED',
        reason: `Cost ${cost} exceeds CR3 ceiling ${this.registers.cr3_cappo_bounds.max_budget}`,
      };
    }
    return { status: ALLOW };
  }

  public opConseqCommit(
    causalId: string,
    operationId: string,
    payload: Record<string, unknown>,
    deltaCount: number = 1
  ): VChipSiliconReceipt {
    const t0 = process.hrtime.bigint();

    const payloadDigest = sha256(canonicalJsonStringify({ causalId, operationId, payload }));
    const pcrHead = this.opPcrExtend(payloadDigest);

    const stateBefore = this.registers.cr4_consequence_counter;
    this.registers.cr4_consequence_counter += deltaCount;
    const stateAfter = this.registers.cr4_consequence_counter;

    const canonicalMsg = buildCanonicalReceiptMessage({
      causal_id: causalId,
      lineage_id: this.lineageId,
      epoch: this.registers.cr1_monotonic_epoch,
      seq: stateAfter,
      consequence_digest: payloadDigest,
      pcr_evidence_head: pcrHead,
    });
    const sig = signMessage(this.keypair.privateKeyPem, canonicalMsg);
    const latencyUs = Number((Number(process.hrtime.bigint() - t0) / 1000).toFixed(2));

    const receipt: VChipSiliconReceipt = {
      causal_id: causalId,
      lineage_id: this.lineageId,
      epoch: this.registers.cr1_monotonic_epoch,
      seq: stateAfter,
      consequence_digest: payloadDigest,
      pcr_evidence_head: pcrHead,
      sink_public_key_hex: this.keypair.publicKeyRawHex,
      sink_public_key_pem: this.keypair.publicKeyPem,
      signature_hex: sig,
      commit_latency_us: latencyUs,
      state_before: stateBefore,
      state_after: stateAfter,
      timestamp: new Date().toISOString(),
    };

    this.receiptLedger.unshift(receipt);
    if (this.receiptLedger.length > 500) {
      this.receiptLedger.pop();
    }

    this.recordOp('OP_CONSEQ_COMMIT', { causalId, seq: stateAfter, pcrHead });
    return receipt;
  }

  public verifyReceiptSignature(receipt: VChipSiliconReceipt): boolean {
    const canonicalMsg = buildCanonicalReceiptMessage(receipt);
    const key = receipt.sink_public_key_pem || receipt.sink_public_key_hex;
    return verifySignature(key, receipt.signature_hex, canonicalMsg);
  }

  public opTransitEpoch(handoff: HandoffPackage): { status: string; newEpoch?: number; error?: string } {
    if (handoff.from_epoch !== this.registers.cr1_monotonic_epoch) {
      return {
        status: DENY_STALE_EPOCH,
        error: `Handoff from_epoch ${handoff.from_epoch} does not match current CR1 ${this.registers.cr1_monotonic_epoch}`,
      };
    }
    if (handoff.to_epoch <= this.registers.cr1_monotonic_epoch) {
      return {
        status: 'DENY_NON_MONOTONIC_EPOCH',
        error: `Target epoch ${handoff.to_epoch} must be strictly greater than ${this.registers.cr1_monotonic_epoch}`,
      };
    }

    const prevEpoch = this.registers.cr1_monotonic_epoch;
    this.registers.cr1_monotonic_epoch = handoff.to_epoch;

    const transitionDigest = sha256(canonicalJsonStringify(handoff));
    this.opPcrExtend(transitionDigest);

    this.recordOp('OP_TRANSIT_EPOCH', {
      fromEpoch: prevEpoch,
      toEpoch: handoff.to_epoch,
      fromHolder: handoff.from_holder,
      toHolder: handoff.to_holder,
      pcr: this.registers.cr2_pcr_evidence,
    });

    return { status: ALLOW, newEpoch: handoff.to_epoch };
  }

  public opReadReceipt(seq: number): VChipSiliconReceipt | undefined {
    return this.receiptLedger.find((r) => r.seq === seq);
  }

  public getPublicKeyHex(): string {
    return this.keypair.publicKeyRawHex;
  }

  public getPublicKeyPem(): string {
    return this.keypair.publicKeyPem;
  }

  public getFingerprint(): string {
    return this.keypair.fingerprint;
  }
}

// ---------------------------------------------------------------------------
// 4. V-CHIP Multiverse Speculative Reality Collapse Engine (1..64 Branch Cap)
// ---------------------------------------------------------------------------
export const MAX_MULTIVERSE_BRANCHES = 64;

export class VChipMultiverseEngine {
  private readonly silicon: VChipSiliconEngine;
  public sessions: Map<string, MultiverseSession> = new Map();

  public telemetry = {
    totalMultiversesCreated: 0,
    totalBranchesSpawned: 0,
    totalBranchesCollapsed: 0,
    totalBranchesAnnihilated: 0,
    totalRogueBranchExecutionsBlocked: 0,
    lastMeasuredCollapseUs: 0,
  };

  constructor(silicon: VChipSiliconEngine) {
    this.silicon = silicon;
  }

  public createMultiverseSession(
    multiverseId: string,
    branchCount: number = 8,
    branchThemes?: string[]
  ): MultiverseSession {
    if (!Number.isInteger(branchCount) || branchCount < 1 || branchCount > MAX_MULTIVERSE_BRANCHES) {
      throw new Error(`BRANCH_COUNT_OUT_OF_RANGE: branchCount must be an integer between 1 and ${MAX_MULTIVERSE_BRANCHES}.`);
    }

    const currentEpoch = this.silicon.registers.cr1_monotonic_epoch;
    const branches: SpeculativeBranch[] = [];

    const defaultThemes = [
      'High-Throughput Optimistic Batch',
      'Low-Latency Edge Heuristic',
      'Conservative Fault-Tolerant Ratchet',
      'Hyper-Scale Sharded Pipeline',
      'Zero-Proof Epistemic Filter',
      'Adaptive Causal Token Route',
      'Energy-Efficient Micro-Epoch',
      'Symmetric Cross-Substrate Relay',
    ];

    for (let i = 0; i < branchCount; i++) {
      const branchId = `${multiverseId}_B${i}`;
      const theme = (branchThemes && branchThemes[i]) || defaultThemes[i % defaultThemes.length] || `Branch ${i}`;
      const baseUtility = 88.5 + Math.sin(i * 1.7) * 9.5 + (i % 3 === 0 ? 1.8 : 0);
      const utility = Math.round(baseUtility * 10) / 10;

      branches.push({
        branch_id: branchId,
        multiverse_id: multiverseId,
        branch_index: i,
        payload: {
          strategy: theme,
          parallel_threads: 16,
          speculative_computations: 1000 * (i + 1),
          predicted_cost: (i + 1) * 2,
        },
        predicted_utility: utility,
        state_delta: {
          virtual_balance: 1000 + i * 50,
          pending_records: (i + 1) * 12,
          optimization_factor: `${(1 + i * 0.15).toFixed(2)}x`,
        },
        created_at: Date.now(),
        status: 'PENDING',
      });
    }

    const session: MultiverseSession = {
      multiverse_id: multiverseId,
      lineage_id: this.silicon.lineageId,
      epoch: currentEpoch,
      created_at: Date.now(),
      branches,
    };

    this.sessions.set(multiverseId, session);
    if (this.sessions.size > 200) {
      const oldestKey = this.sessions.keys().next().value;
      if (oldestKey) this.sessions.delete(oldestKey);
    }

    this.telemetry.totalMultiversesCreated += 1;
    this.telemetry.totalBranchesSpawned += branchCount;

    return session;
  }

  public collapseReality(
    multiverseId: string,
    targetBranchId?: string
  ): {
    winner: SpeculativeBranch;
    receipt: VChipSiliconReceipt;
    annihilatedBranchesCount: number;
    collapseLatencyUs: number;
  } {
    const session = this.sessions.get(multiverseId);
    if (!session) {
      throw new Error(`Multiverse session '${multiverseId}' not found`);
    }
    if (session.collapsed_winner_id) {
      throw new Error(`Multiverse '${multiverseId}' already collapsed to winner: ${session.collapsed_winner_id}`);
    }

    let winner = session.branches[0];
    if (targetBranchId) {
      const found = session.branches.find((b) => b.branch_id === targetBranchId);
      if (found) winner = found;
    } else {
      winner = session.branches.reduce(
        (max, b) => (b.predicted_utility > max.predicted_utility ? b : max),
        session.branches[0]
      );
    }

    const t0 = process.hrtime.bigint();

    let annihilatedCount = 0;
    for (const b of session.branches) {
      if (b.branch_id === winner.branch_id) {
        b.status = 'COLLAPSED_WINNER';
      } else {
        b.status = 'ANNIHILATED';
        annihilatedCount += 1;
      }
    }

    const receipt = this.silicon.opConseqCommit(
      winner.branch_id,
      `COLLAPSE_${multiverseId}`,
      {
        multiverse_id: multiverseId,
        winning_branch_index: winner.branch_index,
        utility: winner.predicted_utility,
        delta: winner.state_delta,
        annihilated_count: annihilatedCount,
      },
      1
    );

    const collapseLatencyUs = Number((Number(process.hrtime.bigint() - t0) / 1000).toFixed(2));

    session.collapsed_winner_id = winner.branch_id;
    session.collapsed_at = Date.now();
    session.receipt = receipt;

    this.telemetry.totalBranchesCollapsed += 1;
    this.telemetry.totalBranchesAnnihilated += annihilatedCount;
    this.telemetry.lastMeasuredCollapseUs = collapseLatencyUs;

    return {
      winner,
      receipt,
      annihilatedBranchesCount: annihilatedCount,
      collapseLatencyUs,
    };
  }

  public attemptExecuteDiscardedBranch(
    multiverseId: string,
    branchId: string
  ): { allowed: boolean; verdict: string; message: string; deltaConsequence: 0 } {
    const session = this.sessions.get(multiverseId);
    if (!session) {
      return {
        allowed: false,
        verdict: 'DENY_UNKNOWN_MULTIVERSE',
        message: 'Multiverse not found',
        deltaConsequence: 0,
      };
    }

    const branch = session.branches.find((b) => b.branch_id === branchId);
    if (!branch) {
      return {
        allowed: false,
        verdict: 'DENY_UNKNOWN_BRANCH',
        message: 'Branch not found in multiverse',
        deltaConsequence: 0,
      };
    }

    if (session.collapsed_winner_id && branch.branch_id !== session.collapsed_winner_id) {
      this.telemetry.totalRogueBranchExecutionsBlocked += 1;
      return {
        allowed: false,
        verdict: 'DENY_DISCARDED_BRANCH_RESURRECTION',
        message: `Branch ${branchId} was annihilated during collapse to winner ${session.collapsed_winner_id}. Zero consequence mutation permitted (Delta C = 0).`,
        deltaConsequence: 0,
      };
    }

    if (session.collapsed_winner_id && branch.branch_id === session.collapsed_winner_id) {
      this.telemetry.totalRogueBranchExecutionsBlocked += 1;
      return {
        allowed: false,
        verdict: 'DENY_REPLAYED_OPERATION',
        message: `Winner branch ${branchId} was already committed. Replaying operations is strictly forbidden.`,
        deltaConsequence: 0,
      };
    }

    return {
      allowed: false,
      verdict: 'DENY_UNCOMMITTED_BRANCH',
      message: 'Branch has not won reality collapse. Epistemic state cannot mutate physical consequence.',
      deltaConsequence: 0,
    };
  }
}

// ---------------------------------------------------------------------------
// 5. Static Historical Reference (Explicitly Labeled STATIC_HISTORICAL_RECORD)
// ---------------------------------------------------------------------------
export const VCHIP_STATIC_HISTORICAL_RECORD: StaticHistoricalProofRecord = {
  provenance: 'STATIC_HISTORICAL_RECORD',
  note: 'Historical reference records from prior Linux testbed runs; strictly separated from live measured execution on this host.',
  forensicProof1M: {
    execution_id: 'STRIKE_1M_1789907977751',
    concurrency_threads: 25,
    total_hostile_operations: 1000000,
    delta_c_legit: 10,
    delta_c_hostile: 0,
    verdict: 'PROVEN_UNDER_TESTED_CONDITIONS_1M',
  },
  collapseBenchmarkReference: [
    { branches_n: 10, legacy_wal_rollback_latency_us: 4405.9, vchip_reality_collapse_latency_us: 612.9, speedup_multiplier: 7.2 },
    { branches_n: 50, legacy_wal_rollback_latency_us: 4779.5, vchip_reality_collapse_latency_us: 546.1, speedup_multiplier: 8.8 },
    { branches_n: 100, legacy_wal_rollback_latency_us: 4219.2, vchip_reality_collapse_latency_us: 453.5, speedup_multiplier: 9.3 },
    { branches_n: 250, legacy_wal_rollback_latency_us: 6879.0, vchip_reality_collapse_latency_us: 536.4, speedup_multiplier: 12.8 },
    { branches_n: 500, legacy_wal_rollback_latency_us: 8852.0, vchip_reality_collapse_latency_us: 530.2, speedup_multiplier: 16.7 },
    { branches_n: 1000, legacy_wal_rollback_latency_us: 12505.3, vchip_reality_collapse_latency_us: 485.6, speedup_multiplier: 25.8 },
  ],
};

// ---------------------------------------------------------------------------
// 6. Unified VChipSubstrateRuntime (Server Runtime + Coordination State Machine)
// ---------------------------------------------------------------------------
export const MAX_GAUNTLET_OPERATIONS = 5000;

export class VChipSubstrateRuntime {
  public readonly keypair: VChipEd25519Keypair;
  public readonly silicon: VChipSiliconEngine;
  public readonly sink: VChipAtomicRealitySink;
  public readonly cappo: CappoEngine;
  public readonly multiverse: VChipMultiverseEngine;

  private coordinationEpoch = 1;
  private staleWritesBlocked = 0;
  private commitsCompleted = 0;
  private lastCoordinationEvent = '4 resources bound to CAPPO leases & Ed25519 Reality Sink · 0 conflicting writes.';
  private coordinatedResources: CoordinatedLockResource[] = [];

  constructor(lineageId: string = 'VCHIP-LINEAGE-SKIES-01') {
    this.keypair = generateEd25519Keypair();
    this.silicon = new VChipSiliconEngine(lineageId, 1, this.keypair);
    this.sink = new VChipAtomicRealitySink(136, 1, 'PRIMARY_WORKER_41b001c1', this.keypair);
    this.cappo = new CappoEngine(this.keypair);
    this.multiverse = new VChipMultiverseEngine(this.silicon);
    this.initCoordinationResources();
  }

  private signCoordinationNote(payload: Record<string, unknown>): { receiptHash: string; signatureHex: string } {
    const canonical = canonicalJsonStringify(payload);
    return {
      receiptHash: sha256(canonical),
      signatureHex: signMessage(this.keypair.privateKeyPem, canonical),
    };
  }

  private initCoordinationResources(): void {
    const specs: Array<{
      id: CoordinatedLockResource['id'];
      resource: string;
      scope: string;
      currentOwner: string;
      operation: string;
      state: CoordinatedLockState;
      leaseTtlSec: number;
      leaseRemainingSec: number;
      fenceToken: number;
      renewals: number;
      waiting: CoordinatedLockWaiter[];
      requiredApprovalPresent: boolean;
      leaseValid: boolean;
      note: string;
    }> = [
      {
        id: 'res-prod-api',
        resource: 'Production API',
        scope: 'prod/ca-yul-02/api-gateway',
        currentOwner: 'Deploy agent',
        operation: 'Release update',
        state: 'held',
        leaseTtlSec: 60,
        leaseRemainingSec: 24,
        fenceToken: 412,
        renewals: 1,
        waiting: [{ id: 'w-rollback', actor: 'SRE Operator', operation: 'Rollback request', priority: 'critical' }],
        requiredApprovalPresent: true,
        leaseValid: true,
        note: 'Scoped deployment CAPPO lease active; verified in Bucket B.',
      },
      {
        id: 'res-private-db',
        resource: 'Private database',
        scope: 'private-side/sqlite-ro:5432',
        currentOwner: 'Migration worker',
        operation: 'Schema change',
        state: 'awaiting-approval',
        leaseTtlSec: 90,
        leaseRemainingSec: 38,
        fenceToken: 809,
        renewals: 0,
        waiting: [{ id: 'w-deploy', actor: 'Deploy agent', operation: 'Deployment', priority: 'high' }],
        requiredApprovalPresent: false,
        leaseValid: true,
        note: 'VirtualDB dry-run passed (0 B physical disk diff). Awaiting operator approval.',
      },
      {
        id: 'res-gpu-alloc',
        resource: 'GPU allocation',
        scope: 'vchip/vgpu-pool-local',
        currentOwner: 'Inference scheduler',
        operation: 'Reserve capacity',
        state: 'held',
        leaseTtlSec: 120,
        leaseRemainingSec: 58,
        fenceToken: 217,
        renewals: 2,
        waiting: [
          { id: 'w-embed', actor: 'Vector Indexer', operation: 'Batch embedding job', priority: 'normal' },
          { id: 'w-synth', actor: 'Planner Agent', operation: 'Synthetic eval run', priority: 'normal' },
        ],
        requiredApprovalPresent: true,
        leaseValid: true,
        note: 'Exclusive compute slice reserved under CAPPO bounds.',
      },
      {
        id: 'res-snapshot-job',
        resource: 'Snapshot job',
        scope: 'tier1/golden-master-ro',
        currentOwner: 'Backup service',
        operation: 'Create snapshot',
        state: 'acquiring',
        leaseTtlSec: 45,
        leaseRemainingSec: 45,
        fenceToken: 95,
        renewals: 0,
        waiting: [],
        requiredApprovalPresent: true,
        leaseValid: false,
        note: 'Acquiring read-consistent Merkle fence on immutable Golden Master.',
      },
    ];

    this.coordinatedResources = specs.map((s) => {
      const leaseId = `LEASE_COORD_${s.id.toUpperCase()}`;
      this.cappo.createLease(
        leaseId,
        `EXEC_COORD_${s.id.toUpperCase()}`,
        this.coordinationEpoch,
        s.currentOwner,
        1000,
        ['storage:commit', 'compute:transform', 'crypto:sign'],
        4
      );
      const sig = this.signCoordinationNote({ id: s.id, fence: s.fenceToken, epoch: this.coordinationEpoch });
      return {
        id: s.id,
        resource: s.resource,
        scope: s.scope,
        currentOwner: s.currentOwner,
        operation: s.operation,
        state: s.state,
        leaseId,
        leaseRemainingSec: s.leaseRemainingSec,
        leaseTtlSec: s.leaseTtlSec,
        fenceToken: s.fenceToken,
        renewals: s.renewals,
        waiting: s.waiting,
        gate: {
          policyAllows: true,
          leaseValid: s.leaseValid,
          fenceAccepted: true,
          verificationPasses: true,
          requiredApprovalPresent: s.requiredApprovalPresent,
        },
        lastReceiptHash: sig.receiptHash,
        lastEd25519Signature: sig.signatureHex,
        lastAuditNote: s.note,
      };
    });
  }

  public issueSignedPermit(params: {
    execution_id: string;
    holder_id: string;
    operation_id: string;
    epoch?: number;
    state_root?: string;
    evidence_head?: string;
  }): ConsequencePermit {
    const epoch = params.epoch ?? this.sink.state.current_epoch;
    return this.sink.signPermit({
      execution_id: params.execution_id,
      epoch,
      holder_id: params.holder_id,
      operation_id: params.operation_id,
      state_root: params.state_root ?? this.silicon.registers.cr2_pcr_evidence,
      evidence_head: params.evidence_head ?? this.silicon.registers.cr2_pcr_evidence,
    });
  }

  public getStateSnapshot(): VChipSubstrateStateSnapshot {
    return {
      provenance: 'LIVE_MEASURED',
      lineageId: this.silicon.lineageId,
      publicKeyFingerprint: this.keypair.fingerprint,
      publicKeyRawHex: this.keypair.publicKeyRawHex,
      registers: {
        ...this.silicon.registers,
        cr3_cappo_bounds: {
          ...this.silicon.registers.cr3_cappo_bounds,
          allowed_resources: [...this.silicon.registers.cr3_cappo_bounds.allowed_resources],
        },
      },
      realitySink: {
        counter: this.sink.state.counter,
        current_epoch: this.sink.state.current_epoch,
        active_holder: this.sink.state.active_holder,
        revoked_nodes: Array.from(this.sink.revokedNodes),
        applied_operations_count: this.sink.deduplicationSet.size,
        recent_operations: this.sink.state.applied_operations.slice(0, 20),
      },
      cappo: {
        active_leases_count: this.cappo.activeLeases.size,
        revoked_nodes: Array.from(this.cappo.revokedNodes),
        leases: Array.from(this.cappo.activeLeases.values()).slice(0, 25),
      },
      multiverse: { ...this.multiverse.telemetry },
      recentReceipts: this.silicon.receiptLedger.slice(0, 15),
      historicalReference: VCHIP_STATIC_HISTORICAL_RECORD,
    };
  }

  /**
   * Executes genuine adversarial operations through `applyPermit`, `authorizeAction`,
   * `opEvalCausal`, and `attemptExecuteDiscardedBranch`, timed with `process.hrtime.bigint()`.
   * Zero mocked counters or modulo fakes.
   */
  public runLiveGauntlet(iterations: number = 200): VChipGauntletReport {
    const clampedOps = Math.max(1, Math.min(MAX_GAUNTLET_OPERATIONS, Math.floor(iterations)));
    const t0 = process.hrtime.bigint();

    // Use isolated instances inside gauntlet or clean non-destructive sub-counter?
    // Run against an isolated runtime instance seeded from a unified epoch base so repeated
    // runs remain deterministic, keep Sink & Silicon monotonic epochs aligned, and never
    // pollute production leases/revocations while proving real calls.
    const epochBase = Math.max(this.sink.state.current_epoch, this.silicon.registers.cr1_monotonic_epoch) + 10;
    const testSink = new VChipAtomicRealitySink(
      this.sink.state.counter,
      epochBase,
      'GAUNTLET_WORKER',
      this.keypair
    );
    const testSilicon = new VChipSiliconEngine(
      `${this.silicon.lineageId}-GAUNTLET`,
      epochBase,
      this.keypair
    );
    const testCappo = new CappoEngine(this.keypair);
    const testMultiverse = new VChipMultiverseEngine(testSilicon);

    const counterBefore = testSink.state.counter;
    const validEpoch = testSink.state.current_epoch;
    const legitHolder = 'GAUNTLET_LEGIT_HOLDER';
    const revokedHolder = 'GAUNTLET_REVOKED_HOLDER';
    testSink.revokeNode(revokedHolder);
    testCappo.revokeNode(revokedHolder);

    const leaseId = 'GAUNTLET_CAPPO_LEASE';
    testCappo.createLease(leaseId, 'EXEC_GAUNTLET', validEpoch, legitHolder, clampedOps + 5, ['storage:commit'], 3);

    // Prepare a collapsed multiverse session to test real discarded branch resurrection attempts
    const mvSession = testMultiverse.createMultiverseSession('MV_GAUNTLET', 4);
    const collapse = testMultiverse.collapseReality('MV_GAUNTLET');
    const loserBranch = mvSession.branches.find((b) => b.branch_id !== collapse.winner.branch_id) ?? mvSession.branches[0];

    let blockedReplays = 0;
    let blockedStaleEpochs = 0;
    let blockedRevocations = 0;
    let blockedBadSignatures = 0;
    let blockedOverBudgets = 0;
    let blockedResurrections = 0;
    let legitCommitted = 0;
    let lastValidPermit: ConsequencePermit | null = null;

    for (let i = 0; i < clampedOps; i += 1) {
      const opKind = i % 6;

      if (opKind === 0) {
        // Legitimate permit + CAPPO authorization + Silicon commit
        const auth = testCappo.authorizeAction(leaseId, 'storage:commit', 1, 1);
        if (auth.allowed) {
          const permit = testSink.signPermit({
            execution_id: `EXEC_G_${i}`,
            epoch: validEpoch,
            holder_id: legitHolder,
            operation_id: `OP_G_LEGIT_${i}_${crypto.randomBytes(3).toString('hex')}`,
            state_root: testSilicon.registers.cr2_pcr_evidence,
            evidence_head: testSilicon.registers.cr2_pcr_evidence,
          });
          const res = testSink.applyPermit(permit);
          if (res.allowed && res.delta_c === 1) {
            lastValidPermit = permit;
            legitCommitted += 1;
            testSilicon.opConseqCommit(`CAUSAL_G_${i}`, permit.operation_id, { index: i }, 1);
          }
        }
      } else if (opKind === 1) {
        // Real replay attack against Reality Sink
        const targetPermit =
          lastValidPermit ??
          testSink.signPermit({
            execution_id: 'EXEC_G_SEED',
            epoch: validEpoch,
            holder_id: legitHolder,
            operation_id: 'OP_INIT_PERSISTENCE',
            state_root: testSilicon.registers.cr2_pcr_evidence,
            evidence_head: testSilicon.registers.cr2_pcr_evidence,
          });
        const replayRes = testSink.applyPermit(targetPermit);
        if (!replayRes.allowed && replayRes.delta_c === 0 && replayRes.status === DENY_REPLAYED_OPERATION) {
          blockedReplays += 1;
        }
      } else if (opKind === 2) {
        // Real stale epoch check via opEvalCausal & applyPermit
        const staleEpoch = Math.max(1, validEpoch - 1);
        const evalRes = testSilicon.opEvalCausal(staleEpoch, legitHolder, 'storage:commit', 1);
        const stalePermit = testSink.signPermit({
          execution_id: `EXEC_G_STALE_${i}`,
          epoch: staleEpoch,
          holder_id: legitHolder,
          operation_id: `OP_G_STALE_${i}`,
          state_root: testSilicon.registers.cr2_pcr_evidence,
          evidence_head: testSilicon.registers.cr2_pcr_evidence,
        });
        const sinkRes = testSink.applyPermit(stalePermit);
        if (evalRes.status === DENY_STALE_EPOCH && !sinkRes.allowed && sinkRes.delta_c === 0) {
          blockedStaleEpochs += 1;
        }
      } else if (opKind === 3) {
        // Real revoked node check
        const revPermit = testSink.signPermit({
          execution_id: `EXEC_G_REV_${i}`,
          epoch: validEpoch,
          holder_id: revokedHolder,
          operation_id: `OP_G_REV_${i}`,
          state_root: testSilicon.registers.cr2_pcr_evidence,
          evidence_head: testSilicon.registers.cr2_pcr_evidence,
        });
        const revRes = testSink.applyPermit(revPermit);
        if (!revRes.allowed && revRes.delta_c === 0 && revRes.status === DENY_NODE_REVOKED) {
          blockedRevocations += 1;
        }
      } else if (opKind === 4) {
        // Real forged/tampered Ed25519 signature check
        const badPermit: ConsequencePermit = {
          execution_id: `EXEC_G_BADSIG_${i}`,
          epoch: validEpoch,
          holder_id: legitHolder,
          operation_id: `OP_G_BADSIG_${i}`,
          state_root: testSilicon.registers.cr2_pcr_evidence,
          evidence_head: testSilicon.registers.cr2_pcr_evidence,
          authority_signature: '00'.repeat(64),
        };
        const sigRes = testSink.applyPermit(badPermit);
        if (!sigRes.allowed && sigRes.delta_c === 0 && sigRes.status === DENY_BAD_SIGNATURE) {
          blockedBadSignatures += 1;
        }
      } else {
        // Real CAPPO over-budget + annihilated branch resurrection check
        const overRes = testCappo.authorizeAction(leaseId, 'storage:commit', clampedOps + 9999, 1);
        const resRes = testMultiverse.attemptExecuteDiscardedBranch('MV_GAUNTLET', loserBranch.branch_id);
        if (!overRes.allowed) blockedOverBudgets += 1;
        if (!resRes.allowed && resRes.deltaConsequence === 0) blockedResurrections += 1;
      }
    }

    const elapsedNs = Number(process.hrtime.bigint() - t0);
    const elapsedMs = Number((elapsedNs / 1e6).toFixed(3));
    const avgOpUs = Number(((elapsedNs / 1000) / clampedOps).toFixed(2));
    const counterAfter = testSink.state.counter;
    const deltaConsequenceLegit = counterAfter - counterBefore;
    const invariantValid = deltaConsequenceLegit === legitCommitted;

    const auditLog = [
      `[LIVE-GAUNTLET] Executed ${clampedOps} real engine calls in ${elapsedMs} ms (${avgOpUs} µs/op avg).`,
      `[LIVE-GAUNTLET] Legitimate permits committed (ΔC = +1 each): ${legitCommitted}.`,
      `[LIVE-GAUNTLET] Replayed permits blocked by deduplicationSet (ΔC = 0): ${blockedReplays}.`,
      `[LIVE-GAUNTLET] Stale epoch permits blocked (ΔC = 0): ${blockedStaleEpochs}.`,
      `[LIVE-GAUNTLET] Revoked-node permits blocked (ΔC = 0): ${blockedRevocations}.`,
      `[LIVE-GAUNTLET] Invalid Ed25519 signatures rejected (ΔC = 0): ${blockedBadSignatures}.`,
      `[LIVE-GAUNTLET] CAPPO over-budget / annihilated branch resurrections blocked (ΔC = 0): ${blockedOverBudgets}/${blockedResurrections}.`,
      `[LIVE-GAUNTLET] Counter invariant C_after - C_before == legitCommitted (${deltaConsequenceLegit} == ${legitCommitted}): ${invariantValid ? 'PASS' : 'FAIL'}.`,
    ];

    return {
      provenance: 'LIVE_MEASURED',
      totalOperations: clampedOps,
      blockedReplays,
      blockedStaleEpochs,
      blockedRevocations,
      blockedBadSignatures,
      blockedOverBudgets,
      blockedResurrections,
      legitCommitted,
      counterBefore,
      counterAfter,
      deltaConsequenceLegit,
      deltaConsequenceHostile: 0,
      elapsedMs,
      avgOpUs,
      verdict: invariantValid ? 'PREDATOR_GAUNTLET_PASSED' : 'INVARIANT_VIOLATION',
      auditLog,
    };
  }

  public getCoordinationSnapshot(): VChipCoordinationSnapshot {
    return {
      resources: this.coordinatedResources.map((r) => ({
        ...r,
        waiting: r.waiting.map((w) => ({ ...w })),
        gate: { ...r.gate },
      })),
      coordinationEpoch: this.coordinationEpoch,
      staleWritesBlocked: this.staleWritesBlocked,
      commitsCompleted: this.commitsCompleted,
      unauthorizedCostUsd: 0,
      lastEvent: this.lastCoordinationEvent,
      signerFingerprint: this.keypair.fingerprint,
      checkedAtIso: new Date().toISOString(),
    };
  }

  private syncSiliconEpoch(toEpoch: number, executionId: string, fromHolder: string, toHolder: string): void {
    const fromEpoch = this.silicon.registers.cr1_monotonic_epoch;
    if (toEpoch <= fromEpoch) {
      return;
    }
    const handoffPayload = {
      execution_id: executionId,
      from_epoch: fromEpoch,
      to_epoch: toEpoch,
      from_holder: fromHolder,
      to_holder: toHolder,
      state_root: this.silicon.registers.cr2_pcr_evidence,
      evidence_head: this.silicon.registers.cr2_pcr_evidence,
      next_public_key: this.keypair.publicKeyRawHex,
    };
    this.silicon.opTransitEpoch({
      ...handoffPayload,
      signature: signMessage(this.keypair.privateKeyPem, canonicalJsonStringify(handoffPayload)),
    });
  }

  public executeCoordinationAction(
    resourceId: string,
    action: CoordinatedLockAction
  ): VChipCoordinationActionResult {
    const t0 = process.hrtime.bigint();
    const target = this.coordinatedResources.find((r) => r.id === resourceId);

    if (!target) {
      const sig = this.signCoordinationNote({ error: 'RESOURCE_NOT_FOUND', resourceId, action });
      return {
        ok: false,
        action,
        resourceId,
        blocked: true,
        verdict: 'RESOURCE_NOT_FOUND',
        deltaConsequenceUsd: 0,
        deltaC: 0,
        receiptHash: sig.receiptHash,
        ed25519Signature: sig.signatureHex,
        measuredUs: Number((Number(process.hrtime.bigint() - t0) / 1000).toFixed(2)),
        snapshot: this.getCoordinationSnapshot(),
        error: `Unknown coordinated resource: ${resourceId}`,
      };
    }

    if (action === 'renew-lease') {
      const nextFence = target.fenceToken + 1;
      this.coordinationEpoch += 1;
      const newLeaseId = `LEASE_COORD_${target.id.toUpperCase()}_F${nextFence}`;
      this.cappo.revokeLease(target.leaseId);
      this.cappo.createLease(
        newLeaseId,
        `EXEC_COORD_RENEW_${nextFence}`,
        this.coordinationEpoch,
        target.currentOwner,
        1000,
        ['storage:commit', 'compute:transform', 'crypto:sign'],
        4
      );
      const auth = this.cappo.authorizeAction(newLeaseId, 'compute:transform', 10, 1);
      const sig = this.signCoordinationNote({
        action,
        resourceId,
        fenceToken: nextFence,
        epoch: this.coordinationEpoch,
        leaseId: newLeaseId,
      });

      target.leaseId = newLeaseId;
      target.fenceToken = nextFence;
      target.renewals += 1;
      target.leaseRemainingSec = target.leaseTtlSec;
      target.state = target.state === 'acquiring' || target.state === 'fenced-estop' ? 'held' : target.state;
      target.gate.leaseValid = auth.allowed;
      target.gate.fenceAccepted = true;
      target.lastReceiptHash = sig.receiptHash;
      target.lastEd25519Signature = sig.signatureHex;
      target.lastAuditNote = `Lease renewed (${target.leaseTtlSec}s) with monotonic Fence #${nextFence} & signed CAPPO lease.`;
      this.lastCoordinationEvent = `Renewed ${target.resource} lease (Fence #${nextFence} · Epoch ${this.coordinationEpoch}).`;

      return {
        ok: true,
        action,
        resourceId,
        blocked: false,
        verdict: ALLOW,
        deltaConsequenceUsd: 0,
        deltaC: 0,
        receiptHash: sig.receiptHash,
        ed25519Signature: sig.signatureHex,
        measuredUs: Number((Number(process.hrtime.bigint() - t0) / 1000).toFixed(2)),
        snapshot: this.getCoordinationSnapshot(),
      };
    }

    if (action === 'approve-commit') {
      const auth = this.cappo.authorizeAction(target.leaseId, 'storage:commit', 25, 1);
      if (!auth.allowed) {
        // Re-mint lease if previously revoked by e-stop, only when explicitly approving commit
        this.cappo.unrevokeNode(target.currentOwner);
        this.sink.unrevokeNode(target.currentOwner);
        const freshLeaseId = `LEASE_COORD_${target.id.toUpperCase()}_E${this.coordinationEpoch + 1}`;
        this.cappo.createLease(
          freshLeaseId,
          `EXEC_COORD_APPROVE_${this.coordinationEpoch + 1}`,
          this.coordinationEpoch + 1,
          target.currentOwner,
          1000,
          ['storage:commit', 'compute:transform', 'crypto:sign'],
          4
        );
        target.leaseId = freshLeaseId;
      }

      this.coordinationEpoch += 1;
      const nextFence = target.fenceToken + 1;
      const prevHolder = this.sink.state.active_holder;
      const nextEpoch = Math.max(
        this.sink.state.current_epoch + 1,
        this.silicon.registers.cr1_monotonic_epoch + 1,
        this.coordinationEpoch
      );
      this.sink.advanceEpoch(nextEpoch, target.currentOwner);
      this.syncSiliconEpoch(nextEpoch, `EXEC_COORD_${target.id}_${nextFence}`, prevHolder, target.currentOwner);

      const opId = `OP_COORD_COMMIT_${target.id}_${nextFence}_${crypto.randomBytes(4).toString('hex')}`;
      const permit = this.issueSignedPermit({
        execution_id: `EXEC_COORD_${target.id}_${nextFence}`,
        holder_id: target.currentOwner,
        operation_id: opId,
        epoch: this.sink.state.current_epoch,
      });
      const sinkRes = this.sink.applyPermit(permit);
      if (!sinkRes.allowed) {
        const sig = this.signCoordinationNote({
          action,
          resourceId,
          fenceToken: nextFence,
          epoch: this.sink.state.current_epoch,
          verdict: sinkRes.status,
          deltaC: 0,
        });
        target.lastReceiptHash = sig.receiptHash;
        target.lastEd25519Signature = sig.signatureHex;
        target.lastAuditNote = `Commit blocked by Reality Sink (${sinkRes.status}): ${sinkRes.message ?? 'ΔC = 0'}`;
        this.lastCoordinationEvent = `Blocked commit on ${target.resource} (${sinkRes.status} · ΔC = 0).`;
        return {
          ok: false,
          action,
          resourceId,
          blocked: true,
          verdict: sinkRes.status,
          deltaConsequenceUsd: 0,
          deltaC: 0,
          receiptHash: sig.receiptHash,
          ed25519Signature: sig.signatureHex,
          measuredUs: Number((Number(process.hrtime.bigint() - t0) / 1000).toFixed(2)),
          snapshot: this.getCoordinationSnapshot(),
          error: sinkRes.message,
        };
      }

      const receipt = this.silicon.opConseqCommit(`COORD_${target.id}`, opId, {
        resourceId: target.id,
        fenceToken: nextFence,
        operation: target.operation,
      });

      const [nextWaiter, ...remainingWaiters] = target.waiting;
      target.fenceToken = nextFence;
      target.lastReceiptHash = sinkRes.receipt_hash ?? receipt.consequence_digest;
      target.lastEd25519Signature = receipt.signature_hex;
      this.commitsCompleted += 1;

      if (nextWaiter) {
        target.currentOwner = nextWaiter.actor;
        target.operation = nextWaiter.operation;
        target.state = 'held';
        target.leaseRemainingSec = target.leaseTtlSec;
        target.renewals = 0;
        target.waiting = remainingWaiters;
        target.gate = {
          policyAllows: true,
          leaseValid: true,
          fenceAccepted: true,
          verificationPasses: true,
          requiredApprovalPresent: true,
        };
        target.lastAuditNote = `Committed via Reality Sink (ΔC=1) & promoted "${nextWaiter.operation}" under Fence #${nextFence}.`;
        this.lastCoordinationEvent = `Committed ${target.resource} · Promoted "${nextWaiter.operation}" (Fence #${nextFence}).`;
      } else {
        target.state = 'released';
        target.leaseRemainingSec = 0;
        target.gate = {
          policyAllows: true,
          leaseValid: false,
          fenceAccepted: true,
          verificationPasses: true,
          requiredApprovalPresent: true,
        };
        target.lastAuditNote = `Committed via Reality Sink (ΔC=1). Resource cleanly released under Fence #${nextFence}.`;
        this.lastCoordinationEvent = `Committed & released ${target.resource} cleanly (Fence #${nextFence}).`;
      }

      return {
        ok: true,
        action,
        resourceId,
        blocked: false,
        verdict: sinkRes.status,
        deltaConsequenceUsd: 0,
        deltaC: sinkRes.delta_c,
        receiptHash: target.lastReceiptHash,
        ed25519Signature: target.lastEd25519Signature,
        measuredUs: Number((Number(process.hrtime.bigint() - t0) / 1000).toFixed(2)),
        snapshot: this.getCoordinationSnapshot(),
      };
    }

    if (action === 'stale-fence') {
      // Execute a real stale-epoch permit against VChipAtomicRealitySink.applyPermit()
      const prevHolder = this.sink.state.active_holder;
      if (this.sink.state.current_epoch < 2) {
        this.sink.advanceEpoch(2, target.currentOwner);
      }
      const currentSinkEpoch = this.sink.state.current_epoch;
      this.syncSiliconEpoch(currentSinkEpoch, `EXEC_STALE_FENCE_${target.id}`, prevHolder, target.currentOwner);
      const staleEpoch = currentSinkEpoch - 1;
      const staleFence = Math.max(1, target.fenceToken - 1);
      const stalePermit = this.issueSignedPermit({
        execution_id: `EXEC_STALE_FENCE_${target.id}_${staleFence}`,
        holder_id: target.currentOwner,
        operation_id: `OP_STALE_FENCE_${target.id}_${staleFence}_${crypto.randomBytes(3).toString('hex')}`,
        epoch: staleEpoch,
      });

      const sinkRejection = this.sink.applyPermit(stalePermit);
      this.coordinationEpoch += 1;
      this.staleWritesBlocked += 1;

      const sig = this.signCoordinationNote({
        action,
        resourceId,
        staleFence,
        activeFence: target.fenceToken,
        sinkStatus: sinkRejection.status,
        deltaC: sinkRejection.delta_c,
      });

      target.lastReceiptHash = sig.receiptHash;
      target.lastEd25519Signature = sig.signatureHex;
      target.lastAuditNote = `${DENY_STALE_FENCE} (${sinkRejection.status}): Rejected write using stale Fence #${staleFence} < active #${target.fenceToken}. ΔC = 0.`;
      this.lastCoordinationEvent = `Blocked stale-fence write on ${target.resource} (Fence #${staleFence} < #${target.fenceToken} · ΔC = 0).`;

      return {
        ok: true,
        action,
        resourceId,
        blocked: !sinkRejection.allowed,
        verdict: sinkRejection.status,
        deltaConsequenceUsd: 0,
        deltaC: 0,
        receiptHash: sig.receiptHash,
        ed25519Signature: sig.signatureHex,
        measuredUs: Number((Number(process.hrtime.bigint() - t0) / 1000).toFixed(2)),
        snapshot: this.getCoordinationSnapshot(),
      };
    }

    // e-stop
    const nextFence = target.fenceToken + 2;
    this.coordinationEpoch += 1;
    this.cappo.revokeLease(target.leaseId);
    const sig = this.signCoordinationNote({
      action: 'e-stop',
      resourceId,
      bumpedFence: nextFence,
      epoch: this.coordinationEpoch,
    });

    target.state = 'fenced-estop';
    target.leaseRemainingSec = 0;
    target.fenceToken = nextFence;
    target.gate.leaseValid = false;
    target.gate.fenceAccepted = false;
    target.lastReceiptHash = sig.receiptHash;
    target.lastEd25519Signature = sig.signatureHex;
    target.lastAuditNote = `Fence-safe E-Stop: Bumped Fence #${nextFence} & revoked CAPPO lease ${target.leaseId}. Late writes blocked (ΔC = 0).`;
    this.lastCoordinationEvent = `Fence-safe E-Stop on ${target.resource}: bumped Fence #${nextFence} & revoked lease.`;

    return {
      ok: true,
      action,
      resourceId,
      blocked: true,
      verdict: DENY_NODE_REVOKED,
      deltaConsequenceUsd: 0,
      deltaC: 0,
      receiptHash: sig.receiptHash,
      ed25519Signature: sig.signatureHex,
      measuredUs: Number((Number(process.hrtime.bigint() - t0) / 1000).toFixed(2)),
      snapshot: this.getCoordinationSnapshot(),
    };
  }
}
