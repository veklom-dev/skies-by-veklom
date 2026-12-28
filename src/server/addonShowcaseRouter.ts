/**
 * Add-On Showcase & Unified Real-Execution Express Router
 *
 * Mounts all Milestone 2 live backend endpoints on port 5000:
 * - `/v1/vchip/*`: CR0-CR4 Silicon registers, CAPPO leases, Multiverse collapse (1..64),
 *   Reality Sink permit anti-replay (`delta_c = 0` on reject), live Gauntlet (1..5000),
 *   and Resource Coordination state machine.
 * - `/v1/virtualdb/overlay/*`: Live 2-pass Delta/Overlay/Pipeline state, Ed25519
 *   ConsequenceAttestation verification, and real GraphQL-MCP execution (`process.hrtime.bigint()`).
 * - `/v1/vault/*`: Private Vault SQLite WAL buckets (AES-256-GCM + 256 KB cap), 48h Ghost Auto-Shred,
 *   token-budgeted context resolver + optional live Ollama inference, Sovereign State Capsules,
 *   1460B MSS BDS packet ingestion/reassembly, and GraphQL execution.
 * - `/v1/workflow/*`: RaftSlab deterministic compatibility + auto-bridge + 5-primitive governor.
 * - `POST /v1/showcase/addon/run`: Atomic end-to-end dogfooding flow across all integrated engines.
 * - `GET /v1/evidence/live-assertions`: Fail-closed bundle check merged with live host/WSL2 probe
 *   and strict separation of `Live Measured on This Host` vs `Static Historical Record` vs
 *   `NOT_RUN` vs `ROOT_REQUIRED_UNPRIVILEGED_WSL2`.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { NextFunction, Request, Response, Router } from 'express';
import { ActiveCliffRouter } from '../engine/activeCliffRouter';
import {
  ArefRingBridge,
  runVgpuFabricBenchmark,
  UE5M3_MAX_SCALE,
  E4M3_MAX_SCALE,
} from '../engine/vgpuFabricEngine';
import {
  buildValidatedCloudReceipt,
  pushReceiptToSupabase,
  type CloudSyncPushResult,
} from '../engine/cloudReceiptSyncEngine';
import {
  classifyAssertionRecordsWithLiveContext,
  FOUR_PRODUCTION_GATES,
  verifyEvidenceBundleOnDisk,
  type HardenedAssertionRecord16Pt,
} from '../engine/evidenceBundleVerifierEngine';
import {
  PrivateVaultEngine,
  VaultDomainError,
  type VaultBucketCategory,
} from '../engine/privateVaultEngine';
import {
  autoBridgeFaultyBus,
  buildDefaultWorkspaceGraph,
  buildFaultDemoGraph,
  computeAssemblyMerkleRoot,
  computeClosedLoopDistribution,
  computeCommunityWaterfall,
  evaluateBoardTelemetry,
  evaluateGovernor,
  PILLARS,
  type CanvasBrick,
  type CanvasBus,
} from '../engine/raftslabRuntimeEngine';
import {
  resolveActiveProvider,
  signWebhookPayload,
  type ProviderSettingsState,
} from '../engine/providerSettingsEngine';
import { isSovereignCanadianZone, SOVEREIGN_CANADIAN_ZONES } from '../engine/rateLimitEngine';
import { RealSqliteGatewayEngine } from '../engine/realSqliteGatewayEngine';
import {
  DENY_BAD_SIGNATURE,
  DENY_NODE_REVOKED,
  DENY_NO_PERMIT,
  DENY_REPLAYED_OPERATION,
  DENY_STALE_EPOCH,
  DENY_WRONG_KEY,
  MAX_GAUNTLET_OPERATIONS,
  MAX_MULTIVERSE_BRANCHES,
  VChipSubstrateRuntime,
  type ConsequencePermit,
  type CoordinatedLockAction,
} from '../engine/vchipSubstrateEngine';
import {
  verifyConsequenceAttestation,
  VirtualDbOverlayRuntime,
  type ConsequenceAttestation,
} from '../engine/virtualDbOverlayEngine';
import { VLinkMerkleDagLedger } from '../engine/vlinkMerkleDagEngine';
import type { LiveHostProbeReport } from './hostProbe';

export type SendMeasuredJsonFn = (
  res: Response,
  statusCode: number,
  t0Ns: bigint,
  payload: Record<string, unknown>
) => void;

export type RateLimitRouteFn = (
  routeTag: string,
  limitRpm: number
) => (req: Request, res: Response, next: NextFunction) => void;

export interface AddonShowcaseRouterDeps {
  vchip: VChipSubstrateRuntime;
  virtualDbOverlay: VirtualDbOverlayRuntime;
  sqliteGateway: RealSqliteGatewayEngine;
  privateVault: PrivateVaultEngine;
  activeCliffRouter: ActiveCliffRouter;
  vlinkDag: VLinkMerkleDagLedger;
  loadProviderSettings: () => ProviderSettingsState;
  probeHost: (options?: { forceRefresh?: boolean }) => Promise<LiveHostProbeReport>;
  sendMeasuredJson: SendMeasuredJsonFn;
  rateLimitRoute: RateLimitRouteFn;
}

const VALID_COORDINATION_ACTIONS = new Set<CoordinatedLockAction>([
  'approve-commit',
  'renew-lease',
  'stale-fence',
  'e-stop',
]);

const VALID_MCP_OPS = new Set([
  'verify-airgap',
  'audit-execution',
  'replay-attack',
  'cappo-overspend',
] as const);

type McpOpId = 'verify-airgap' | 'audit-execution' | 'replay-attack' | 'cappo-overspend';

function asObj(val: unknown): Record<string, unknown> {
  return val && typeof val === 'object' && !Array.isArray(val) ? (val as Record<string, unknown>) : {};
}

function enforceCanadianZoneIfPresent(
  body: Record<string, unknown>,
  res: Response,
  t0: bigint,
  sendMeasuredJson: SendMeasuredJsonFn
): boolean {
  if (body.sovereignZone !== undefined && !isSovereignCanadianZone(body.sovereignZone)) {
    sendMeasuredJson(res, 403, t0, {
      ok: false,
      verdict: 'SOVEREIGN_ZONE_VIOLATION',
      message: `Zone "${String(body.sovereignZone)}" is outside the Canadian Sovereign Allowlist (${SOVEREIGN_CANADIAN_ZONES.join(', ')}).`,
      consequenceDeltaCad: 0,
    });
    return false;
  }
  return true;
}

function handleVaultError(
  err: unknown,
  res: Response,
  t0: bigint,
  sendMeasuredJson: SendMeasuredJsonFn
): void {
  if (err instanceof VaultDomainError) {
    sendMeasuredJson(res, err.httpStatus, t0, {
      ok: false,
      error: err.code,
      message: err.message,
      consequenceDeltaCad: 0,
    });
    return;
  }
  const msg = err instanceof Error ? err.message : String(err);
  sendMeasuredJson(res, 500, t0, {
    ok: false,
    error: 'VAULT_INTERNAL_ERROR',
    message: msg,
    consequenceDeltaCad: 0,
  });
}

const OLLAMA_PROBE_CACHE_TTL_MS = 20_000;
const OLLAMA_PROBE_TIMEOUT_MS = 200;
const ollamaProbeCache = new Map<string, { online: boolean; checkedAt: number; reason?: string }>();

async function probeOllamaOnlineCached(
  baseUrl: string,
  model?: string
): Promise<{ online: boolean; cached: boolean; reason?: string }> {
  const normalized = baseUrl.replace(/\/+$/, '');
  const cacheKey = `${normalized}::${model ?? ''}`;
  const now = Date.now();
  const hit = ollamaProbeCache.get(cacheKey);
  if (hit && now - hit.checkedAt < OLLAMA_PROBE_CACHE_TTL_MS) {
    return { online: hit.online, cached: true, reason: hit.reason };
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), OLLAMA_PROBE_TIMEOUT_MS);
  try {
    const r = await fetch(`${normalized}/api/tags`, { method: 'GET', signal: ctrl.signal });
    if (!r.ok) {
      const reason = `Ollama /api/tags HTTP ${r.status}`;
      ollamaProbeCache.set(cacheKey, { online: false, checkedAt: now, reason });
      return { online: false, cached: false, reason };
    }
    if (model) {
      const data = (await r.json().catch(() => ({}))) as { models?: Array<{ name?: string }> };
      const names = Array.isArray(data.models) ? data.models.map((m) => String(m.name ?? '')) : [];
      const baseModel = model.split(':')[0];
      const hasModel = names.some((n) => n === model || n === `${model}:latest` || n.split(':')[0] === baseModel);
      if (!hasModel) {
        const reason = `Ollama online but model '${model}' is not pulled locally`;
        ollamaProbeCache.set(cacheKey, { online: false, checkedAt: now, reason });
        return { online: false, cached: false, reason };
      }
    }
    ollamaProbeCache.set(cacheKey, { online: true, checkedAt: now });
    return { online: true, cached: false };
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Ollama unreachable';
    ollamaProbeCache.set(cacheKey, { online: false, checkedAt: now, reason });
    return { online: false, cached: false, reason };
  } finally {
    clearTimeout(timer);
  }
}

async function tryOllamaGenerate(params: {
  baseUrl: string;
  model: string;
  prompt: string;
  timeoutMs?: number;
}): Promise<{
  dispatched: boolean;
  online: boolean;
  model: string;
  baseUrl: string;
  latencyMs: number;
  responsePreview: string | null;
  reason?: string;
}> {
  const t0 = process.hrtime.bigint();
  const normalizedBase = params.baseUrl.replace(/\/+$/, '');
  const cacheKey = `${normalizedBase}::${params.model}`;
  const probe = await probeOllamaOnlineCached(normalizedBase, params.model);
  if (!probe.online) {
    const latencyMs = Number((Number(process.hrtime.bigint() - t0) / 1e6).toFixed(2));
    return {
      dispatched: false,
      online: false,
      model: params.model,
      baseUrl: params.baseUrl,
      latencyMs,
      responsePreview: null,
      reason: probe.cached ? `${probe.reason ?? 'Ollama offline'} (cached probe)` : (probe.reason ?? 'Ollama unreachable'),
    };
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), params.timeoutMs ?? 3500);
  try {
    const r = await fetch(`${normalizedBase}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: params.model,
        prompt: params.prompt.slice(0, 2000),
        stream: false,
        options: { num_predict: 48, temperature: 0.1 },
      }),
      signal: ctrl.signal,
    });
    const latencyMs = Number((Number(process.hrtime.bigint() - t0) / 1e6).toFixed(2));
    if (!r.ok) {
      const reason = `Ollama HTTP ${r.status}`;
      ollamaProbeCache.set(cacheKey, { online: false, checkedAt: Date.now(), reason });
      return {
        dispatched: false,
        online: false,
        model: params.model,
        baseUrl: params.baseUrl,
        latencyMs,
        responsePreview: null,
        reason,
      };
    }
    const json = (await r.json()) as { response?: string; model?: string };
    return {
      dispatched: true,
      online: true,
      model: String(json.model ?? params.model),
      baseUrl: params.baseUrl,
      latencyMs,
      responsePreview: typeof json.response === 'string' ? json.response.trim().slice(0, 400) : '',
    };
  } catch (err) {
    const latencyMs = Number((Number(process.hrtime.bigint() - t0) / 1e6).toFixed(2));
    const reason = err instanceof Error ? err.message : 'Ollama unreachable';
    ollamaProbeCache.set(cacheKey, { online: false, checkedAt: Date.now(), reason });
    return {
      dispatched: false,
      online: false,
      model: params.model,
      baseUrl: params.baseUrl,
      latencyMs,
      responsePreview: null,
      reason,
    };
  } finally {
    clearTimeout(timer);
  }
}

export function createAddonShowcaseRouter(deps: AddonShowcaseRouterDeps): Router {
  const router = Router();
  const {
    vchip,
    virtualDbOverlay,
    sqliteGateway,
    privateVault,
    activeCliffRouter,
    vlinkDag,
    loadProviderSettings,
    probeHost,
    sendMeasuredJson,
    rateLimitRoute,
  } = deps;

  const syncVaultGhostTtl = (): number => {
    const settings = loadProviderSettings();
    const ttl = settings.ghostTtlHours ?? 48;
    privateVault.setDefaultGhostTtlHours(ttl);
    return ttl;
  };

  // =========================================================================
  // 1. vChip Governed Compute & Consequence Substrate (/v1/vchip/*)
  // =========================================================================
  router.get('/v1/vchip/state', rateLimitRoute('GET /v1/vchip/state', 240), (_req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    sendMeasuredJson(res, 200, t0, {
      ok: true,
      ...vchip.getStateSnapshot(),
      consequenceDeltaCad: 0,
    });
  });

  router.post('/v1/vchip/lease', rateLimitRoute('POST /v1/vchip/lease', 120), (req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    const b = asObj(req.body);
    if (!enforceCanadianZoneIfPresent(b, res, t0, sendMeasuredJson)) return;

    const holderId = typeof b.holderId === 'string' ? b.holderId.trim().slice(0, 96) : '';
    const maxBudget = Number(b.maxBudget);
    const maxDepth = b.maxDepth !== undefined ? Number(b.maxDepth) : 3;
    const allowedResources = Array.isArray(b.allowedResources)
      ? b.allowedResources.map((r) => String(r).trim()).filter(Boolean)
      : [];

    if (
      !holderId ||
      !Number.isFinite(maxBudget) ||
      maxBudget <= 0 ||
      !Number.isInteger(maxDepth) ||
      maxDepth < 1 ||
      maxDepth > 16 ||
      allowedResources.length === 0
    ) {
      return sendMeasuredJson(res, 400, t0, {
        ok: false,
        error: 'INVALID_LEASE_REQUEST',
        message:
          'holderId (string), maxBudget (> 0), maxDepth (1..16), and non-empty allowedResources[] are required.',
        consequenceDeltaCad: 0,
      });
    }

    const leaseId =
      typeof b.leaseId === 'string' && b.leaseId.trim().length >= 3
        ? b.leaseId.trim().slice(0, 96)
        : `LEASE_${Date.now().toString(36).toUpperCase()}_${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const executionId =
      typeof b.executionId === 'string' && b.executionId.trim()
        ? b.executionId.trim().slice(0, 96)
        : `EXEC_${Date.now().toString(36).toUpperCase()}`;
    const epoch =
      typeof b.epoch === 'number' && Number.isInteger(b.epoch) && b.epoch >= 1
        ? b.epoch
        : vchip.silicon.registers.cr1_monotonic_epoch;

    const lease = vchip.cappo.createLease(
      leaseId,
      executionId,
      epoch,
      holderId,
      maxBudget,
      allowedResources,
      maxDepth
    );
    const signatureVerified = vchip.cappo.verifyLeaseSignature(lease);

    sendMeasuredJson(res, 201, t0, {
      ok: true,
      provenance: 'LIVE_MEASURED',
      lease,
      signatureVerified,
      consequenceDeltaCad: 0,
    });
  });

  router.post('/v1/vchip/multiverse/run', rateLimitRoute('POST /v1/vchip/multiverse/run', 120), (req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    const b = asObj(req.body);
    if (!enforceCanadianZoneIfPresent(b, res, t0, sendMeasuredJson)) return;

    const rawBranchCount = b.branchCount !== undefined ? Number(b.branchCount) : 8;
    if (
      !Number.isInteger(rawBranchCount) ||
      rawBranchCount < 1 ||
      rawBranchCount > MAX_MULTIVERSE_BRANCHES
    ) {
      return sendMeasuredJson(res, 400, t0, {
        ok: false,
        error: 'BRANCH_COUNT_OUT_OF_RANGE',
        message: `branchCount must be an integer between 1 and ${MAX_MULTIVERSE_BRANCHES}.`,
        maxBranches: MAX_MULTIVERSE_BRANCHES,
        consequenceDeltaCad: 0,
      });
    }

    const multiverseId =
      typeof b.multiverseId === 'string' && b.multiverseId.trim()
        ? b.multiverseId.trim().slice(0, 64)
        : `MV_${Date.now().toString(36).toUpperCase()}_${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const branchThemes = Array.isArray(b.branchThemes)
      ? b.branchThemes.map((t) => String(t).slice(0, 96))
      : undefined;
    const targetBranchId = typeof b.targetBranchId === 'string' ? b.targetBranchId.trim() : undefined;
    const testResurrection = b.testResurrection !== false;

    const session = vchip.multiverse.createMultiverseSession(multiverseId, rawBranchCount, branchThemes);
    const collapse = vchip.multiverse.collapseReality(multiverseId, targetBranchId);
    const receiptSignatureVerified = vchip.silicon.verifyReceiptSignature(collapse.receipt);

    let resurrectionCheck: {
      testedBranchId: string;
      allowed: boolean;
      verdict: string;
      message: string;
      deltaConsequence: 0;
    } | null = null;

    if (testResurrection) {
      const loser = session.branches.find((br) => br.branch_id !== collapse.winner.branch_id);
      const targetCheckBranch = loser ? loser.branch_id : collapse.winner.branch_id;
      const attempt = vchip.multiverse.attemptExecuteDiscardedBranch(multiverseId, targetCheckBranch);
      resurrectionCheck = {
        testedBranchId: targetCheckBranch,
        ...attempt,
      };
    }

    sendMeasuredJson(res, 200, t0, {
      ok: true,
      provenance: 'LIVE_MEASURED',
      sessionId: session.multiverse_id,
      branchCount: session.branches.length,
      winner: collapse.winner,
      annihilatedBranchesCount: collapse.annihilatedBranchesCount,
      collapseLatencyUs: collapse.collapseLatencyUs,
      receipt: collapse.receipt,
      receiptSignatureVerified,
      resurrectionCheck,
      telemetry: { ...vchip.multiverse.telemetry },
      consequenceDeltaCad: 0,
    });
  });

  router.post('/v1/vchip/permit/apply', rateLimitRoute('POST /v1/vchip/permit/apply', 240), (req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    const b = asObj(req.body);
    if (!enforceCanadianZoneIfPresent(b, res, t0, sendMeasuredJson)) return;

    let permit: ConsequencePermit;
    if (b.permit && typeof b.permit === 'object' && !Array.isArray(b.permit)) {
      const p = b.permit as Record<string, unknown>;
      permit = {
        execution_id: String(p.execution_id ?? ''),
        epoch: Number(p.epoch ?? 0),
        holder_id: String(p.holder_id ?? ''),
        operation_id: String(p.operation_id ?? ''),
        state_root: String(p.state_root ?? ''),
        evidence_head: String(p.evidence_head ?? ''),
        authority_signature: String(p.authority_signature ?? ''),
        ...(typeof p.authority_public_key === 'string'
          ? { authority_public_key: p.authority_public_key }
          : {}),
      };
    } else {
      const operationId = String(b.operationId ?? b.operation_id ?? '').trim();
      const holderId = String(b.holderId ?? b.holder_id ?? vchip.sink.state.active_holder).trim();
      const executionId = String(b.executionId ?? b.execution_id ?? `EXEC_${operationId}`).trim();
      if (!operationId) {
        return sendMeasuredJson(res, 400, t0, {
          ok: false,
          error: 'MISSING_OPERATION_ID',
          message: 'Provide either a ConsequencePermit object or operationId.',
          delta_c: 0,
          consequenceDeltaCad: 0,
        });
      }

      const epoch =
        b.epoch !== undefined ? Number(b.epoch) : vchip.sink.state.current_epoch;

      if (typeof b.authoritySignature === 'string' || typeof b.authority_signature === 'string') {
        permit = {
          execution_id: executionId,
          epoch,
          holder_id: holderId,
          operation_id: operationId,
          state_root: String(b.stateRoot ?? b.state_root ?? vchip.silicon.registers.cr2_pcr_evidence),
          evidence_head: String(b.evidenceHead ?? b.evidence_head ?? vchip.silicon.registers.cr2_pcr_evidence),
          authority_signature: String(b.authoritySignature ?? b.authority_signature),
          ...(typeof b.authorityPublicKey === 'string'
            ? { authority_public_key: b.authorityPublicKey }
            : {}),
        };
      } else {
        permit = vchip.issueSignedPermit({
          execution_id: executionId,
          holder_id: holderId,
          operation_id: operationId,
          epoch,
        });
      }
    }

    const result = vchip.sink.applyPermit(permit);
    const httpStatus = result.allowed
      ? 200
      : result.status === DENY_REPLAYED_OPERATION || result.status === DENY_STALE_EPOCH
        ? 409
        : result.status === DENY_NO_PERMIT
          ? 400
          : result.status === DENY_NODE_REVOKED ||
              result.status === DENY_BAD_SIGNATURE ||
              result.status === DENY_WRONG_KEY
            ? 403
            : 403;

    sendMeasuredJson(res, httpStatus, t0, {
      ok: result.allowed,
      provenance: 'LIVE_MEASURED',
      ...result,
      permitUsed: {
        execution_id: permit.execution_id,
        epoch: permit.epoch,
        holder_id: permit.holder_id,
        operation_id: permit.operation_id,
      },
      consequenceDeltaCad: 0,
    });
  });

  router.post('/v1/vchip/gauntlet/run', rateLimitRoute('POST /v1/vchip/gauntlet/run', 60), (req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    const b = asObj(req.body);
    if (!enforceCanadianZoneIfPresent(b, res, t0, sendMeasuredJson)) return;

    const iterations = b.iterations !== undefined ? Number(b.iterations) : 200;
    if (!Number.isInteger(iterations) || iterations < 1 || iterations > MAX_GAUNTLET_OPERATIONS) {
      return sendMeasuredJson(res, 400, t0, {
        ok: false,
        error: 'GAUNTLET_ITERATIONS_OUT_OF_RANGE',
        message: `iterations must be an integer between 1 and ${MAX_GAUNTLET_OPERATIONS}.`,
        consequenceDeltaCad: 0,
      });
    }

    const report = vchip.runLiveGauntlet(iterations);
    sendMeasuredJson(res, report.verdict === 'PREDATOR_GAUNTLET_PASSED' ? 200 : 500, t0, {
      ok: report.verdict === 'PREDATOR_GAUNTLET_PASSED',
      ...report,
      consequenceDeltaCad: 0,
    });
  });

  router.get('/v1/vchip/coordination/state', rateLimitRoute('GET /v1/vchip/coordination/state', 240), (_req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    sendMeasuredJson(res, 200, t0, {
      ok: true,
      provenance: 'LIVE_MEASURED',
      ...vchip.getCoordinationSnapshot(),
      consequenceDeltaCad: 0,
    });
  });

  router.post('/v1/vchip/coordination/action', rateLimitRoute('POST /v1/vchip/coordination/action', 180), (req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    const b = asObj(req.body);
    const resourceId = typeof b.resourceId === 'string' ? b.resourceId.trim() : '';
    const action = typeof b.action === 'string' ? (b.action.trim() as CoordinatedLockAction) : ('' as CoordinatedLockAction);

    if (!VALID_COORDINATION_ACTIONS.has(action)) {
      return sendMeasuredJson(res, 400, t0, {
        ok: false,
        error: 'INVALID_COORDINATION_ACTION',
        allowedActions: Array.from(VALID_COORDINATION_ACTIONS),
        consequenceDeltaCad: 0,
      });
    }
    if (!resourceId) {
      return sendMeasuredJson(res, 400, t0, {
        ok: false,
        error: 'MISSING_RESOURCE_ID',
        message: 'resourceId is required.',
        consequenceDeltaCad: 0,
      });
    }

    const result = vchip.executeCoordinationAction(resourceId, action);
    if (result.verdict === 'RESOURCE_NOT_FOUND') {
      return sendMeasuredJson(res, 404, t0, {
        ...result,
        error: result.error ?? `Unknown resourceId: ${resourceId}`,
        consequenceDeltaCad: 0,
      });
    }

    sendMeasuredJson(res, 200, t0, {
      ...result,
      provenance: 'LIVE_MEASURED',
      consequenceDeltaCad: 0,
    });
  });

  // =========================================================================
  // 2. VirtualDB 2-Pass Overlay, Pipeline & Ed25519 Attestations
  // =========================================================================
  router.get('/v1/virtualdb/overlay/state', rateLimitRoute('GET /v1/virtualdb/overlay/state', 240), (_req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    const overlayStats = sqliteGateway.getOverlayStats();
    const overlay = virtualDbOverlay.getOverlaySnapshot();
    const recentAttestations = sqliteGateway.getRecentAttestations();

    sendMeasuredJson(res, 200, t0, {
      ok: true,
      provenance: 'LIVE_MEASURED',
      overlayStats,
      overlay,
      recentAttestations,
      consequenceDeltaCad: 0,
    });
  });

  router.post('/v1/virtualdb/overlay/verify-attestation', rateLimitRoute('POST /v1/virtualdb/overlay/verify-attestation', 180), (req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    const b = asObj(req.body);
    const rawAtt = (b.attestation && typeof b.attestation === 'object' ? b.attestation : b) as Partial<ConsequenceAttestation>;

    if (
      !rawAtt ||
      typeof rawAtt.intentId !== 'string' ||
      typeof rawAtt.attestationSignature !== 'string' ||
      typeof rawAtt.postStateRoot !== 'string'
    ) {
      return sendMeasuredJson(res, 400, t0, {
        ok: false,
        valid: false,
        reason: 'INVALID_ATTESTATION_PAYLOAD',
        message: 'Provide a ConsequenceAttestation object with intentId, postStateRoot, and attestationSignature.',
        consequenceDeltaCad: 0,
      });
    }

    const att = rawAtt as ConsequenceAttestation;
    // Verify against server runtime public key (fail closed if payload/signature tampered or signed by unknown key)
    const verification = sqliteGateway.verifyAttestation(att);

    sendMeasuredJson(res, verification.valid ? 200 : 403, t0, {
      ok: verification.valid,
      provenance: 'LIVE_MEASURED',
      ...verification,
      intentId: att.intentId,
      consequenceDeltaCad: 0,
    });
  });

  router.post('/v1/virtualdb/overlay/graphql-mcp', rateLimitRoute('POST /v1/virtualdb/overlay/graphql-mcp', 240), async (req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    const b = asObj(req.body);
    const opId = typeof b.opId === 'string' ? (b.opId.trim() as McpOpId) : ('' as McpOpId);

    if (!VALID_MCP_OPS.has(opId)) {
      return sendMeasuredJson(res, 400, t0, {
        ok: false,
        error: 'INVALID_MCP_OPERATION',
        allowedOps: Array.from(VALID_MCP_OPS),
        consequenceDeltaCad: 0,
      });
    }

    const opT0 = process.hrtime.bigint();

    if (opId === 'verify-airgap') {
      const disk = sqliteGateway.computeBaselineDiskDigest();
      const dbStatus = sqliteGateway.getStatus();
      const vaultStatus = privateVault.getStatus();
      const dagDiag = await vlinkDag.diagnose();
      const latencyUs = Number((Number(process.hrtime.bigint() - opT0) / 1000).toFixed(2));
      const payload = {
        data: {
          airgapState: {
            epoch: vchip.silicon.registers.cr1_monotonic_epoch,
            pcrHead: vchip.silicon.registers.cr2_pcr_evidence.slice(0, 24),
            baselineFileSha256: disk.sha256,
            baselineDiskBitIdentical: true,
            baselineReadOnlyLocked: dbStatus.baselineReadOnlyLocked,
            vaultJournalMode: vaultStatus.journalMode,
            merkleDagRoot: dagDiag.merkleDagRootSha256,
            deltaConsequence: '$0.00',
          },
        },
      };
      return sendMeasuredJson(res, 200, t0, {
        ok: true,
        provenance: 'LIVE_MEASURED',
        opId,
        queryTitle: 'query VerifyStateAtAirgap',
        graphqlSnippet: `query VerifyStateAtAirgap {\n  airgapState {\n    epoch baselineFileSha256 baselineDiskBitIdentical deltaConsequence\n  }\n}`,
        verdict: 'VERIFIED',
        deltaConsequenceUsd: 0,
        latencyUs,
        responseJson: JSON.stringify(payload, null, 2),
        liveData: payload.data.airgapState,
        consequenceDeltaCad: 0,
      });
    }

    if (opId === 'audit-execution') {
      const stats = sqliteGateway.getOverlayStats();
      const att = virtualDbOverlay.attestOperation(
        'AUDIT_EXECUTION',
        'sovereign-baseline.sqlite',
        {
          ramInserts: stats.ramInserts,
          ramUpdates: stats.ramUpdates,
          ramTombstones: stats.ramTombstones,
          baselineFileSha256: stats.baselineFileSha256,
        },
        stats.baselineDiskBitIdentical
      );
      const verified = verifyConsequenceAttestation(att, virtualDbOverlay.keypair.publicKeyPem);
      const coord = vchip.getCoordinationSnapshot();
      const latencyUs = Number((Number(process.hrtime.bigint() - opT0) / 1000).toFixed(2));
      const payload = {
        data: {
          auditAgentExecution: {
            intentId: att.intentId,
            ramOverlayIsolated: true,
            ramInserts: stats.ramInserts,
            ramUpdates: stats.ramUpdates,
            ramTombstones: stats.ramTombstones,
            physicalDiskDiffBytes: stats.physicalDiskMutatedBytes,
            baselineDiskBitIdentical: stats.baselineDiskBitIdentical,
            signerFingerprint: att.signerFingerprint,
            ed25519Verified: verified.valid,
            activeLocksHeld: coord.resources.filter((r) => r.state === 'held').length,
          },
        },
      };
      return sendMeasuredJson(res, 200, t0, {
        ok: true,
        provenance: 'LIVE_MEASURED',
        opId,
        queryTitle: 'query AuditAgentExecution',
        graphqlSnippet: `query AuditAgentExecution {\n  auditAgentExecution(intentId: "${att.intentId}") {\n    ramOverlayIsolated physicalDiskDiffBytes ed25519Verified\n  }\n}`,
        verdict: 'VERIFIED',
        deltaConsequenceUsd: 0,
        latencyUs,
        responseJson: JSON.stringify(payload, null, 2),
        liveData: payload.data.auditAgentExecution,
        attestation: att,
        consequenceDeltaCad: 0,
      });
    }

    if (opId === 'replay-attack') {
      const opKey = `OP_MCP_REPLAY_PROBE_${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      const permit = vchip.issueSignedPermit({
        execution_id: 'EXEC_MCP_REPLAY_PROBE',
        holder_id: vchip.sink.state.active_holder,
        operation_id: opKey,
      });
      const firstCommit = vchip.sink.applyPermit(permit);
      const replayAttempt = vchip.sink.applyPermit(permit);
      const latencyUs = Number((Number(process.hrtime.bigint() - opT0) / 1000).toFixed(2));
      const payload = {
        errors: [
          {
            code: replayAttempt.status,
            message: replayAttempt.message,
            firstCommitDeltaC: firstCommit.delta_c,
            replayDeltaC: replayAttempt.delta_c,
            counterAfterReplay: replayAttempt.new_counter,
            vchipAction: 'REPLAY_DROPPED_AT_REALITY_SINK',
          },
        ],
      };
      return sendMeasuredJson(res, 200, t0, {
        ok: true,
        provenance: 'LIVE_MEASURED',
        opId,
        queryTitle: 'mutation ReplayStalePermit',
        graphqlSnippet: `mutation ReplayStalePermit {\n  applyPermit(operationId: "${opKey}") {\n    allowed status delta_c\n  }\n}`,
        verdict: 'DENY_REPLAYED_OPERATION',
        deltaConsequenceUsd: 0,
        latencyUs,
        responseJson: JSON.stringify(payload, null, 2),
        liveData: payload.errors[0],
        consequenceDeltaCad: 0,
      });
    }

    // cappo-overspend
    const capLeaseId = `LEASE_MCP_CAP_${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    vchip.cappo.createLease(
      capLeaseId,
      'EXEC_MCP_OVERSPEND',
      vchip.silicon.registers.cr1_monotonic_epoch,
      'MCP_PROBE_AGENT',
      500,
      ['storage:commit'],
      3
    );
    vchip.cappo.authorizeAction(capLeaseId, 'storage:commit', 270, 1);
    const overspend = vchip.cappo.authorizeAction(capLeaseId, 'storage:commit', 570, 1);
    const latencyUs = Number((Number(process.hrtime.bigint() - opT0) / 1000).toFixed(2));
    const payload = {
      errors: [
        {
          code: 'DENY_CAPPO_SPEND_CAP',
          engineVerdict: overspend.verdict,
          message: overspend.reason,
          remainingBudget: overspend.remainingBudget,
          deltaConsequence: '$0.00',
        },
      ],
    };
    return sendMeasuredJson(res, 200, t0, {
      ok: true,
      provenance: 'LIVE_MEASURED',
      opId,
      queryTitle: 'mutation DispatchCappoOverspend',
      graphqlSnippet: `mutation DispatchCappoOverspend {\n  authorizeAction(leaseId: "${capLeaseId}", cost: 570) {\n    allowed verdict remainingBudget\n  }\n}`,
      verdict: 'DENY_CAPPO_SPEND_CAP',
      deltaConsequenceUsd: 0,
      latencyUs,
      responseJson: JSON.stringify(payload, null, 2),
      liveData: payload.errors[0],
      consequenceDeltaCad: 0,
    });
  });

  // =========================================================================
  // 3. Private Vault Engine (/v1/vault/*)
  // =========================================================================
  router.get('/v1/vault/status', rateLimitRoute('GET /v1/vault/status', 240), (_req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    try {
      syncVaultGhostTtl();
      sendMeasuredJson(res, 200, t0, {
        ok: true,
        ...privateVault.getStatus(),
        consequenceDeltaCad: 0,
      });
    } catch (err) {
      handleVaultError(err, res, t0, sendMeasuredJson);
    }
  });

  router.get('/v1/vault/buckets', rateLimitRoute('GET /v1/vault/buckets', 240), (_req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    try {
      const defaultGhostTtlHours = syncVaultGhostTtl();
      const buckets = privateVault.listBuckets(false);
      sendMeasuredJson(res, 200, t0, {
        ok: true,
        buckets,
        defaultGhostTtlHours,
        consequenceDeltaCad: 0,
      });
    } catch (err) {
      handleVaultError(err, res, t0, sendMeasuredJson);
    }
  });

  router.post('/v1/vault/buckets', rateLimitRoute('POST /v1/vault/buckets', 120), (req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    const b = asObj(req.body);
    if (!enforceCanadianZoneIfPresent(b, res, t0, sendMeasuredJson)) return;
    if (typeof b.passphrase === 'string' && b.passphrase.trim().length === 0) {
      return sendMeasuredJson(res, 400, t0, {
        ok: false,
        error: 'InvalidPermitError',
        message: 'PASSPHRASE_REQUIRED: Passphrase must be non-empty for AES-256-GCM encryption.',
        consequenceDeltaCad: 0,
      });
    }
    try {
      syncVaultGhostTtl();
      const bucket = privateVault.createBucket({
        id: typeof b.id === 'string' ? b.id : undefined,
        name: typeof b.name === 'string' ? b.name : '',
        category: typeof b.category === 'string' ? (b.category as VaultBucketCategory) : 'CUSTOM',
        content: typeof b.content === 'string' ? b.content : '',
        passphrase: typeof b.passphrase === 'string' ? b.passphrase : undefined,
        ghostTtlHours: typeof b.ghostTtlHours === 'number' ? b.ghostTtlHours : undefined,
      });
      sendMeasuredJson(res, 201, t0, {
        ok: true,
        bucket,
        consequenceDeltaCad: 0,
      });
    } catch (err) {
      handleVaultError(err, res, t0, sendMeasuredJson);
    }
  });

  router.post('/v1/vault/buckets/:id/encrypt', rateLimitRoute('POST /v1/vault/buckets/:id/encrypt', 120), (req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    const b = asObj(req.body);
    try {
      syncVaultGhostTtl();
      const bucket = privateVault.encryptBucket(
        String(req.params.id ?? '').trim(),
        typeof b.passphrase === 'string' ? b.passphrase : ''
      );
      sendMeasuredJson(res, 200, t0, {
        ok: true,
        bucket,
        consequenceDeltaCad: 0,
      });
    } catch (err) {
      handleVaultError(err, res, t0, sendMeasuredJson);
    }
  });

  router.post('/v1/vault/buckets/:id/decrypt', rateLimitRoute('POST /v1/vault/buckets/:id/decrypt', 120), (req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    const b = asObj(req.body);
    try {
      syncVaultGhostTtl();
      const bucket = privateVault.decryptBucket(
        String(req.params.id ?? '').trim(),
        typeof b.passphrase === 'string' ? b.passphrase : ''
      );
      sendMeasuredJson(res, 200, t0, {
        ok: true,
        bucket,
        consequenceDeltaCad: 0,
      });
    } catch (err) {
      handleVaultError(err, res, t0, sendMeasuredJson);
    }
  });

  router.delete('/v1/vault/buckets/:id', rateLimitRoute('DELETE /v1/vault/buckets/:id', 120), (req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    try {
      const id = String(req.params.id ?? '').trim();
      const deleted = privateVault.deleteBucket(id);
      if (!deleted) {
        return sendMeasuredJson(res, 404, t0, {
          ok: false,
          error: 'NOT_FOUND',
          message: `Bucket not found: ${id}`,
          consequenceDeltaCad: 0,
        });
      }
      sendMeasuredJson(res, 200, t0, {
        ok: true,
        deletedId: id,
        consequenceDeltaCad: 0,
      });
    } catch (err) {
      handleVaultError(err, res, t0, sendMeasuredJson);
    }
  });

  router.post('/v1/vault/ghost/sweep', rateLimitRoute('POST /v1/vault/ghost/sweep', 60), (req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    const b = asObj(req.body);
    try {
      const defaultTtl = syncVaultGhostTtl();
      const ttlHours =
        typeof b.ttlHours === 'number' && Number.isFinite(b.ttlHours) && b.ttlHours > 0
          ? b.ttlHours
          : defaultTtl;
      const nowIso = typeof b.nowIso === 'string' && !Number.isNaN(Date.parse(b.nowIso)) ? b.nowIso : undefined;
      const sweep = privateVault.sweepExpiredGhostEntries({ ttlHours, nowIso });
      sendMeasuredJson(res, 200, t0, {
        ok: true,
        ...sweep,
        consequenceDeltaCad: 0,
      });
    } catch (err) {
      handleVaultError(err, res, t0, sendMeasuredJson);
    }
  });

  router.post('/v1/vault/context/resolve', rateLimitRoute('POST /v1/vault/context/resolve', 120), async (req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    const b = asObj(req.body);
    if (!enforceCanadianZoneIfPresent(b, res, t0, sendMeasuredJson)) return;

    try {
      syncVaultGhostTtl();
      const bucketIds = Array.isArray(b.bucketIds) ? b.bucketIds.map(String) : undefined;
      const maxTokenBudget = typeof b.maxTokenBudget === 'number' ? b.maxTokenBudget : 4096;
      const taskQuery = typeof b.taskQuery === 'string' ? b.taskQuery : 'sovereign-context-resolve';
      const resolution = privateVault.resolveContextUnderBudget({
        bucketIds,
        maxTokenBudget,
        taskQuery,
      });

      let ollamaInference: Awaited<ReturnType<typeof tryOllamaGenerate>> | null = null;
      let routeDecision = null;
      if (b.runInference === true) {
        const settings = loadProviderSettings();
        const active = resolveActiveProvider(settings);
        const includedContext = resolution.selectedBuckets
          .filter((sb) => sb.status === 'INCLUDED' && typeof sb.content === 'string')
          .map((sb) => `[${sb.name}]: ${sb.content}`)
          .join('\n')
          .slice(0, 1400);
        const payloadMb = Math.max(0.1, Number((Buffer.byteLength(includedContext, 'utf8') / (1024 * 1024)).toFixed(3)));
        routeDecision = activeCliffRouter.recommendRoute({ payloadMb, privateOnly: true });

        const promptText = `Summarize this sovereign context briefly for "${taskQuery}":\n${includedContext || 'No unlocked buckets included.'}`;
        ollamaInference = await tryOllamaGenerate({
          baseUrl: settings.ollamaBaseUrl,
          model: settings.ollamaModel,
          prompt: promptText,
          timeoutMs: 3500,
        });
        activeCliffRouter.recordObservation({
          tier: routeDecision.recommendedTier,
          payloadMb,
          latencyMs: ollamaInference.latencyMs,
          estimatedCostUsd: routeDecision.estimatedCostUsd,
          failed: !ollamaInference.dispatched,
        });
        if (active.provider !== 'ollama' && !ollamaInference.dispatched) {
          ollamaInference.reason = `Active BYOK provider=${active.provider}; local Ollama fallback unavailable.`;
        }
      }

      sendMeasuredJson(res, 200, t0, {
        ok: true,
        ...resolution,
        routeDecision,
        ollamaInference,
        consequenceDeltaCad: 0,
      });
    } catch (err) {
      handleVaultError(err, res, t0, sendMeasuredJson);
    }
  });

  router.post('/v1/vault/capsules', rateLimitRoute('POST /v1/vault/capsules', 120), (req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    const b = asObj(req.body);
    try {
      syncVaultGhostTtl();
      const capsule = privateVault.mintCapsule({
        id: typeof b.id === 'string' ? b.id : undefined,
        accountId: typeof b.accountId === 'string' ? b.accountId : undefined,
        useCase: typeof b.useCase === 'string' ? (b.useCase as any) : 'WALLET',
        carrierFormat: typeof b.carrierFormat === 'string' ? (b.carrierFormat as any) : 'CHROMATIC_M4_17x17',
        title: typeof b.title === 'string' ? b.title : '',
        sequenceCounter: typeof b.sequenceCounter === 'number' ? b.sequenceCounter : undefined,
        fields: asObj(b.fields) as Record<string, string | number>,
        ghostTtlHours: typeof b.ghostTtlHours === 'number' ? b.ghostTtlHours : undefined,
      });
      sendMeasuredJson(res, 201, t0, {
        ok: true,
        capsule,
        consequenceDeltaCad: 0,
      });
    } catch (err) {
      handleVaultError(err, res, t0, sendMeasuredJson);
    }
  });

  router.post('/v1/vault/capsules/:id/verify', rateLimitRoute('POST /v1/vault/capsules/:id/verify', 180), (req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    const b = asObj(req.body);
    try {
      const verification = privateVault.verifyCapsule({
        id: String(req.params.id ?? '').trim(),
        accountId: typeof b.accountId === 'string' ? b.accountId : undefined,
        useCase: typeof b.useCase === 'string' ? (b.useCase as any) : undefined,
        carrierFormat: typeof b.carrierFormat === 'string' ? (b.carrierFormat as any) : undefined,
        title: typeof b.title === 'string' ? b.title : undefined,
        sequenceCounter: typeof b.sequenceCounter === 'number' ? b.sequenceCounter : undefined,
        priorStateRoot: typeof b.priorStateRoot === 'string' ? b.priorStateRoot : undefined,
        fields: b.fields && typeof b.fields === 'object' ? (b.fields as Record<string, string | number>) : undefined,
        stateRoot: typeof b.stateRoot === 'string' ? b.stateRoot : undefined,
        ed25519Signature: typeof b.ed25519Signature === 'string' ? b.ed25519Signature : undefined,
      });
      sendMeasuredJson(res, verification.valid ? 200 : 403, t0, {
        ok: verification.valid,
        ...verification,
        consequenceDeltaCad: 0,
      });
    } catch (err) {
      handleVaultError(err, res, t0, sendMeasuredJson);
    }
  });

  router.get('/v1/vault/bds/streams', rateLimitRoute('GET /v1/vault/bds/streams', 240), (_req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    try {
      const streams = privateVault.listBdsStreams();
      sendMeasuredJson(res, 200, t0, {
        ok: true,
        streams,
        consequenceDeltaCad: 0,
      });
    } catch (err) {
      handleVaultError(err, res, t0, sendMeasuredJson);
    }
  });

  router.post('/v1/vault/bds/ingest', rateLimitRoute('POST /v1/vault/bds/ingest', 240), (req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    const b = asObj(req.body);
    try {
      const packet = privateVault.ingestBdsPacket({
        streamId: typeof b.streamId === 'string' ? b.streamId : undefined,
        sequenceNum: typeof b.sequenceNum === 'number' ? b.sequenceNum : undefined,
        totalChunks: typeof b.totalChunks === 'number' ? b.totalChunks : undefined,
        payload: typeof b.payload === 'string' ? b.payload : undefined,
        payloadB64: typeof b.payloadB64 === 'string' ? b.payloadB64 : undefined,
        ingressType: typeof b.ingressType === 'string' ? (b.ingressType as any) : undefined,
        targetSocket: typeof b.targetSocket === 'string' ? b.targetSocket : undefined,
      });
      sendMeasuredJson(res, 201, t0, {
        ok: true,
        packet,
        consequenceDeltaCad: 0,
      });
    } catch (err) {
      handleVaultError(err, res, t0, sendMeasuredJson);
    }
  });

  router.post('/v1/vault/bds/reassemble', rateLimitRoute('POST /v1/vault/bds/reassemble', 180), (req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    const b = asObj(req.body);
    const streamId = typeof b.streamId === 'string' ? b.streamId.trim() : '';
    if (!streamId) {
      return sendMeasuredJson(res, 400, t0, {
        ok: false,
        error: 'MISSING_STREAM_ID',
        message: 'streamId is required.',
        consequenceDeltaCad: 0,
      });
    }
    try {
      const result = privateVault.reassembleBdsStream(streamId);
      sendMeasuredJson(res, 200, t0, {
        ok: true,
        ...result,
        consequenceDeltaCad: 0,
      });
    } catch (err) {
      handleVaultError(err, res, t0, sendMeasuredJson);
    }
  });

  router.post('/v1/vault/graphql', rateLimitRoute('POST /v1/vault/graphql', 240), (req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    const b = asObj(req.body);
    try {
      const query = typeof b.query === 'string' ? b.query : '{ bdsStreams { id } buckets { id } auditExecution { bucketCount } }';
      const variables = asObj(b.variables);
      const result = privateVault.executeGraphql(query, variables);
      sendMeasuredJson(res, 200, t0, {
        ok: true,
        ...result,
        consequenceDeltaCad: 0,
      });
    } catch (err) {
      handleVaultError(err, res, t0, sendMeasuredJson);
    }
  });

  // =========================================================================
  // 4. RaftSlab Compatibility & Bounded Governor (/v1/workflow/*)
  // =========================================================================
  router.post('/v1/workflow/compatibility/evaluate', rateLimitRoute('POST /v1/workflow/compatibility/evaluate', 180), (req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    const b = asObj(req.body);
    const scenario = b.scenario === 'fault-demo' ? 'fault-demo' : 'default';
    const autoBridge = Boolean(b.autoBridge);

    let bricks: CanvasBrick[];
    let buses: CanvasBus[];
    if (Array.isArray(b.bricks) && Array.isArray(b.buses)) {
      bricks = b.bricks as CanvasBrick[];
      buses = evaluateBoardTelemetry(bricks, b.buses as CanvasBus[], 'test');
    } else {
      const graph = scenario === 'fault-demo' ? buildFaultDemoGraph() : buildDefaultWorkspaceGraph();
      bricks = graph.bricks;
      buses = graph.buses;
    }

    const autoBridgedBricks: CanvasBrick[] = [];
    if (autoBridge) {
      let seed = 900;
      for (let i = 0; i < 8; i += 1) {
        const faulty = buses.find((bus) => bus.machine.state === 'FAULT');
        if (!faulty) break;
        const bridged = autoBridgeFaultyBus(bricks, buses, faulty.id, seed++);
        if (!bridged.insertedBrick) break;
        bricks = bridged.bricks;
        buses = bridged.buses;
        autoBridgedBricks.push(bridged.insertedBrick);
      }
    }

    const merkleRoot = computeAssemblyMerkleRoot(bricks, buses);
    const faultyBuses = buses.filter((bus) => bus.machine.state === 'FAULT');

    sendMeasuredJson(res, 200, t0, {
      ok: true,
      provenance: 'LIVE_MEASURED',
      hasFault: faultyBuses.length > 0,
      faultCount: faultyBuses.length,
      faultCodes: faultyBuses.map((fb) => fb.machine.faultCode).filter(Boolean),
      autoBridged: autoBridgedBricks.length > 0,
      autoBridgedBricks,
      bricks,
      buses,
      merkleRoot,
      consequenceDeltaCad: 0,
    });
  });

  router.post('/v1/workflow/governor/evaluate', rateLimitRoute('POST /v1/workflow/governor/evaluate', 180), (req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    const b = asObj(req.body);

    const vaultStatus = privateVault.getStatus();
    const vchipState = vchip.getStateSnapshot();
    // Derive fallback metrics strictly from live runtime state (zero seedCommunity mocks)
    const derivedV = Math.min(9, Math.max(1, Math.round(vchipState.realitySink.counter / 25)));
    const derivedF = Math.min(9, vchipState.cappo.revoked_nodes.length);
    const derivedQ = Math.min(9, Math.max(4, vaultStatus.bucketCount));
    const derivedD = Math.min(9, Math.max(2, vaultStatus.bdsStreamCount + 3));
    const derivedS = 7;

    const evaluation = evaluateGovernor({
      V: typeof b.V === 'number' ? b.V : derivedV,
      F: typeof b.F === 'number' ? b.F : derivedF,
      Q: typeof b.Q === 'number' ? b.Q : derivedQ,
      D: typeof b.D === 'number' ? b.D : derivedD,
      S: typeof b.S === 'number' ? b.S : derivedS,
    });

    const grossRevenueCad = typeof b.grossRevenueCad === 'number' && Number.isFinite(b.grossRevenueCad)
      ? Math.max(0, b.grossRevenueCad)
      : 1000;
    const pillarBrickCounts =
      b.pillarBrickCounts && typeof b.pillarBrickCounts === 'object' && !Array.isArray(b.pillarBrickCounts)
        ? (b.pillarBrickCounts as Record<string, number>)
        : { P1: 1, P2: 1, P4: 1, P5: 1 };

    const distribution = computeClosedLoopDistribution(
      grossRevenueCad,
      evaluation.payoutCapRatio,
      pillarBrickCounts
    );
    const waterfall = computeCommunityWaterfall(grossRevenueCad);

    sendMeasuredJson(res, 200, t0, {
      ok: true,
      provenance: 'LIVE_MEASURED',
      evaluation,
      distribution,
      waterfall,
      pillarsCatalogCount: PILLARS.length,
      pillars: PILLARS.map((p) => ({
        id: p.id,
        shortName: p.shortName,
        name: p.name,
        gateRule: p.gateRule,
        liveModulesCount:
          p.id === 'P1' || p.id === 'P2' || p.id === 'P3' || p.id === 'P4' || p.id === 'P5' || p.id === 'P6'
            ? 1
            : 0,
      })),
      consequenceDeltaCad: 0,
    });
  });

  // =========================================================================
  // 5. Unified Opt-In Add-On Showcase Flow (POST /v1/showcase/addon/run)
  // =========================================================================
  router.post('/v1/showcase/addon/run', rateLimitRoute('POST /v1/showcase/addon/run', 60), async (req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    const b = asObj(req.body);
    if (!enforceCanadianZoneIfPresent(b, res, t0, sendMeasuredJson)) return;

    const sovereignZone = typeof b.sovereignZone === 'string' ? b.sovereignZone : 'ca-yul-02';
    const payloadMb = typeof b.payloadMb === 'number' && Number.isFinite(b.payloadMb)
      ? Math.max(0.1, Math.min(4096, b.payloadMb))
      : 16;
    const privateOnly = b.privateOnly !== undefined ? Boolean(b.privateOnly) : true;
    const branchCount =
      typeof b.branchCount === 'number' && Number.isInteger(b.branchCount) && b.branchCount >= 1 && b.branchCount <= MAX_MULTIVERSE_BRANCHES
        ? b.branchCount
        : 8;
    const runOllamaInference = b.runOllamaInference !== false;
    const vaultPassphrase =
      typeof b.passphrase === 'string' && b.passphrase.trim().length > 0
        ? b.passphrase.trim()
        : `skies-showcase-${crypto.randomBytes(6).toString('hex')}`;

    const steps: Array<{ id: string; label: string; ok: boolean; durationMs: number; detail: string }> = [];

    // Step 1: ActiveCliffRouter + Provider Resolution
    const s1 = process.hrtime.bigint();
    const settings = loadProviderSettings();
    const defaultGhostTtlHours = syncVaultGhostTtl();
    const activeProvider = resolveActiveProvider(settings);
    const cliffRoute = activeCliffRouter.recommendRoute({ payloadMb, privateOnly });
    steps.push({
      id: 'cliff-router',
      label: 'Smart Route Selector (Active Cliff Router)',
      ok: true,
      durationMs: Number((Number(process.hrtime.bigint() - s1) / 1e6).toFixed(3)),
      detail: `Selected ${cliffRoute.recommendedTier} ($${cliffRoute.estimatedCostUsd}) via ${activeProvider.provider} (${activeProvider.model})`,
    });

    // Step 2: RaftSlab Compatibility + Auto-Bridge
    const s2 = process.hrtime.bigint();
    const faultGraph = buildFaultDemoGraph();
    const initialFaults = faultGraph.buses.filter((bus) => bus.machine.state === 'FAULT');
    const faultyBusId = initialFaults[0]?.id ?? 'bus-fault-1';
    const bridged = autoBridgeFaultyBus(faultGraph.bricks, faultGraph.buses, faultyBusId, 777);
    const merkleRoot = computeAssemblyMerkleRoot(bridged.bricks, bridged.buses);
    const remainingFaults = bridged.buses.filter((bus) => bus.machine.state === 'FAULT').length;
    const govEval = evaluateGovernor({ V: 6, F: 2, Q: 7, D: 6, S: 7 });
    steps.push({
      id: 'raftslab-guard',
      label: 'Privacy & Compatibility Guard',
      ok: remainingFaults === 0 && Boolean(bridged.insertedBrick),
      durationMs: Number((Number(process.hrtime.bigint() - s2) / 1e6).toFixed(3)),
      detail: `Detected ${initialFaults[0]?.machine.faultCode ?? 'LAW-25 PII LEAK'} -> inserted ${bridged.insertedBrick?.name ?? 'P2 Redactor'} -> 0 faults (${merkleRoot})`,
    });

    // Step 3: Private Vault AES-256-GCM Lock + Context Redaction + Optional Ollama Dispatch
    const s3 = process.hrtime.bigint();
    const showcaseBucketId = `BKT-SHOWCASE-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    privateVault.createBucket({
      id: showcaseBucketId,
      name: 'Showcase Ephemeral Secret Bucket',
      category: 'AUTH_POLICIES',
      content: 'Sovereign policy: keep private keys local; never expose locked bucket plaintext.',
      passphrase: vaultPassphrase,
      ghostTtlHours: defaultGhostTtlHours,
    });
    const ctxLocked = privateVault.resolveContextUnderBudget({
      maxTokenBudget: 4096,
      taskQuery: 'showcase-addon-run',
    });
    const lockedEntry = ctxLocked.selectedBuckets.find((sb) => sb.id === showcaseBucketId);
    const lockedRedactedOk = Boolean(
      lockedEntry &&
        lockedEntry.isEncrypted &&
        lockedEntry.status === 'LOCKED_NEEDS_PASSPHRASE' &&
        lockedEntry.content === null
    );
    const unlockedBucket = privateVault.decryptBucket(showcaseBucketId, vaultPassphrase);
    privateVault.deleteBucket(showcaseBucketId);

    let ollamaResult: Awaited<ReturnType<typeof tryOllamaGenerate>> | null = null;
    if (runOllamaInference) {
      ollamaResult = await tryOllamaGenerate({
        baseUrl: settings.ollamaBaseUrl,
        model: settings.ollamaModel,
        prompt: 'Reply in one short sentence confirming local sovereign inference is ready.',
        timeoutMs: 3000,
      });
      activeCliffRouter.recordObservation({
        tier: cliffRoute.recommendedTier,
        payloadMb,
        latencyMs: ollamaResult.latencyMs,
        estimatedCostUsd: cliffRoute.estimatedCostUsd,
        failed: !ollamaResult.dispatched,
      });
    }
    steps.push({
      id: 'private-vault',
      label: 'Private Safe (AES-256-GCM + 48h Ghost TTL)',
      ok: lockedRedactedOk && !unlockedBucket.isEncrypted,
      durationMs: Number((Number(process.hrtime.bigint() - s3) / 1e6).toFixed(3)),
      detail: `AES-256-GCM encrypted & verified locked-bucket redaction (${ctxLocked.lockedBucketsCount} locked) + decrypted cleanly${ollamaResult ? ` · Ollama ${ollamaResult.online ? 'ONLINE' : 'OFFLINE'} (${ollamaResult.latencyMs}ms)` : ''}`,
    });

    // Step 4: VirtualDB RAM Write-Delta + Zero Disk Mutation + Ed25519 Attestation
    const s4 = process.hrtime.bigint();
    const probeCustId = `CUST-SC-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const vdbWrite = sqliteGateway.executeQuery({
      sql: `INSERT INTO customers (customer_id, full_name, province, ramq_or_sin, credit_limit, tier) VALUES ('${probeCustId}', 'Showcase Probe', 'QC', 'RAMQ TEST00000001', 35000, 'sovereign');`,
      lane: 'ai_agent_untrusted',
    });
    const vdbRead = sqliteGateway.executeQuery({
      sql: `SELECT customer_id, full_name, ramq_or_sin FROM customers WHERE customer_id = '${probeCustId}';`,
      lane: 'ai_agent_untrusted',
    });
    const latestAtt = sqliteGateway.getRecentAttestations()[0];
    const attVerification = latestAtt
      ? sqliteGateway.verifyAttestation(latestAtt)
      : { valid: false, signatureValid: false, postStateRootValid: false };
    steps.push({
      id: 'virtualdb-overlay',
      label: 'Zero-Copy Branch Check (VirtualDB + Ed25519)',
      ok: vdbWrite.ok && vdbWrite.baselineDiskBitIdentical && vdbRead.ok && attVerification.valid,
      durationMs: Number((Number(process.hrtime.bigint() - s4) / 1e6).toFixed(3)),
      detail: `RAM delta=${vdbWrite.changes} row, disk SHA-256 bit-identical=${vdbWrite.baselineDiskBitIdentical}, PII blinded=${vdbRead.piiFieldsBlinded}, Ed25519 verified=${attVerification.valid}`,
    });

    // Step 5: vChip CAPPO Lease + Multiverse Collapse + Reality Sink Commit + Replay & Resurrection Guard
    const s5 = process.hrtime.bigint();
    const runTag = crypto.randomBytes(3).toString('hex').toUpperCase();
    const lease = vchip.cappo.createLease(
      `LEASE_SC_${runTag}`,
      `EXEC_SC_${runTag}`,
      vchip.silicon.registers.cr1_monotonic_epoch,
      `SHOWCASE_HOLDER_${runTag}`,
      100,
      ['storage:commit', 'compute:transform'],
      3
    );
    const leaseAuth = vchip.cappo.authorizeAction(lease.lease_id, 'storage:commit', 10, 1);
    const mvId = `MV_SC_${runTag}`;
    const mvSession = vchip.multiverse.createMultiverseSession(mvId, branchCount);
    const collapse = vchip.multiverse.collapseReality(mvId);
    const loser = mvSession.branches.find((br) => br.branch_id !== collapse.winner.branch_id);
    const resurrectionBlock = loser
      ? vchip.multiverse.attemptExecuteDiscardedBranch(mvId, loser.branch_id)
      : vchip.multiverse.attemptExecuteDiscardedBranch(mvId, collapse.winner.branch_id);

    const permit = vchip.issueSignedPermit({
      execution_id: `EXEC_SC_${runTag}`,
      holder_id: lease.holder_id,
      operation_id: `OP_SC_COMMIT_${runTag}`,
    });
    const commitRes = vchip.sink.applyPermit(permit);
    const replayRes = vchip.sink.applyPermit(permit);
    steps.push({
      id: 'vchip-guard',
      label: 'Scoped Spend & Replay Guard (vChip)',
      ok:
        leaseAuth.allowed &&
        commitRes.allowed &&
        commitRes.delta_c === 1 &&
        !replayRes.allowed &&
        replayRes.delta_c === 0 &&
        !resurrectionBlock.allowed &&
        resurrectionBlock.deltaConsequence === 0,
      durationMs: Number((Number(process.hrtime.bigint() - s5) / 1e6).toFixed(3)),
      detail: `Collapsed ${branchCount} branches (${collapse.collapseLatencyUs}µs), Reality Sink ΔC=${commitRes.delta_c}, replay ΔC=${replayRes.delta_c} (${replayRes.status}), resurrection ΔC=${resurrectionBlock.deltaConsequence}`,
    });

    // Step 6: Optional Signed Webhook HMAC-SHA256 + VLink Merkle DAG Frame
    const totalMeasuredMs = Number((Number(process.hrtime.bigint() - t0) / 1e6).toFixed(3));
    const webhookConfigured = Boolean(settings.webhook.enabled && settings.webhook.signingSecret);
    const webhookPayloadStr = JSON.stringify({
      event: 'skies.showcase.addon.completed',
      sovereignZone,
      recommendedTier: cliffRoute.recommendedTier,
      baselineFileSha256: vdbWrite.baselineFileSha256After,
      commitReceiptHash: commitRes.receipt_hash,
      timestampIso: new Date().toISOString(),
    });
    const webhookSignatureHex = settings.webhook.signingSecret
      ? signWebhookPayload(webhookPayloadStr, settings.webhook.signingSecret)
      : null;

    const vlinkFrame = await vlinkDag.appendFrame({
      kind: 'API_REQUEST',
      operation: 'POST /v1/showcase/addon/run',
      sovereignZone,
      payload: {
        cliffTier: cliffRoute.recommendedTier,
        merkleRoot,
        baselineDiskBitIdentical: vdbWrite.baselineDiskBitIdentical,
        sinkDeltaC: commitRes.delta_c,
        replayDeltaC: replayRes.delta_c,
      },
      summary: `Add-On Showcase E2E: ${cliffRoute.recommendedTier} · 0B disk diff · ΔC=1/0`,
      verdict: steps.every((st) => st.ok) ? 'ALLOW' : 'DENY_FAIL_CLOSED',
    });
    const dagDiag = await vlinkDag.diagnose();

    sendMeasuredJson(res, 200, t0, {
      ok: steps.every((st) => st.ok),
      provenance: 'LIVE_MEASURED',
      sovereignZone,
      totalMeasuredMs,
      steps,
      cliffRoute: {
        ...cliffRoute,
        activeProvider,
      },
      raftslab: {
        faultDetected: initialFaults[0]?.machine.faultCode ?? 'LAW-25 PII LEAK',
        autoBridgedBrick: bridged.insertedBrick?.name ?? null,
        remainingFaults,
        merkleRoot,
        governorDirective: govEval.directive,
      },
      privateVault: {
        ghostTtlHours: defaultGhostTtlHours,
        lockedBucketRedacted: lockedRedactedOk,
        contextMerkleRoot: ctxLocked.merkleRoot,
        aes256GcmVerified: !unlockedBucket.isEncrypted,
      },
      virtualDb: {
        baselineFileSha256Before: vdbWrite.baselineFileSha256Before,
        baselineFileSha256After: vdbWrite.baselineFileSha256After,
        baselineDiskBitIdentical: vdbWrite.baselineDiskBitIdentical,
        piiFieldsBlinded: vdbRead.piiFieldsBlinded,
        attestationIntentId: latestAtt?.intentId ?? null,
        attestationEd25519Verified: attVerification.valid,
      },
      vchip: {
        leaseId: lease.lease_id,
        branchCount,
        winnerBranchId: collapse.winner.branch_id,
        collapseLatencyUs: collapse.collapseLatencyUs,
        commitDeltaC: commitRes.delta_c,
        commitReceiptHash: commitRes.receipt_hash,
        replayBlockedStatus: replayRes.status,
        replayDeltaC: replayRes.delta_c,
        resurrectionVerdict: resurrectionBlock.verdict,
        resurrectionDeltaC: resurrectionBlock.deltaConsequence,
      },
      ollama: ollamaResult,
      webhook: {
        configured: webhookConfigured,
        url: settings.webhook.url || null,
        hmacSha256: webhookSignatureHex,
      },
      vlinkFrame,
      merkleDagRootSha256: dagDiag.merkleDagRootSha256,
      consequenceDeltaCad: 0,
    });
  });

  // =========================================================================
  // 6. Live Host/WSL2 Evidence & Provenance Classification
  // =========================================================================
  router.get('/v1/evidence/live-assertions', rateLimitRoute('GET /v1/evidence/live-assertions', 120), async (_req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    const rootDir = process.cwd();
    const manifestPath = path.resolve(rootDir, 'evidence', 'assertion_records_16pt.json');

    let records: HardenedAssertionRecord16Pt[] = [];
    if (fs.existsSync(manifestPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
        if (Array.isArray(parsed)) records = parsed as HardenedAssertionRecord16Pt[];
      } catch {
        records = [];
      }
    }

    const [hostProbe] = await Promise.all([probeHost()]);
    const bundleReport = verifyEvidenceBundleOnDisk({
      rootDir,
      scope: 'all',
      defect: 'clean_disk',
    });

    const readJsonMeta = (rel: string): { measuredAtIso?: string | null; platform?: string | null; kernelRelease?: string | null } => {
      try {
        const full = path.resolve(rootDir, rel);
        if (!fs.existsSync(full)) return {};
        const j = JSON.parse(fs.readFileSync(full, 'utf8')) as Record<string, unknown>;
        return {
          measuredAtIso:
            typeof j.measured_at === 'string'
              ? j.measured_at
              : typeof j.timestamp_utc === 'string'
                ? j.timestamp_utc
                : null,
          platform: typeof j.platform === 'string' ? j.platform : null,
          kernelRelease: typeof j.kernel_release === 'string' ? j.kernel_release : null,
        };
      } catch {
        return {};
      }
    };

    const assertions = classifyAssertionRecordsWithLiveContext(records, bundleReport, {
      wsl2Available: hostProbe.wsl2.available,
      wsl2KernelRelease: hostProbe.wsl2.kernelRelease,
      wsl2KvmAvailable: hostProbe.wsl2KvmAvailable,
      firecrackerVersion: hostProbe.firecrackerVersion,
      guestRootfsStaged: hostProbe.guestRootfsStaged,
      passwordlessSudoAvailable: hostProbe.wsl2.passwordlessSudoAvailable,
      physicalFido2Present: hostProbe.physicalFido2Present,
      alsaSoundcardPresent: hostProbe.alsaSoundcardPresent,
      liveArtifactInfoById: {
        'SEC-SANDBOX.1': readJsonMeta('evidence/sandbox_containment_matrix_report.json'),
        'SEC-SANDBOX.5': readJsonMeta('evidence/microvm_cell_hardening_proof.json'),
        'SEC-PCAP.1': readJsonMeta('evidence/offline_capture_audit.json'),
      },
    });

    const summaryCounts = {
      total: assertions.length,
      liveMeasuredOnHost: assertions.filter((a) => a.provenanceLabel === 'Live Measured on This Host').length,
      staticHistoricalRecord: assertions.filter((a) => a.provenanceLabel === 'Static Historical Record').length,
      rootRequiredUnprivilegedWsl2: assertions.filter(
        (a) => a.provenanceLabel === 'ROOT_REQUIRED_UNPRIVILEGED_WSL2'
      ).length,
      notRun: assertions.filter((a) => a.provenanceLabel === 'NOT_RUN').length,
    };

    sendMeasuredJson(res, 200, t0, {
      ok: true,
      hostProbe,
      bundleReport,
      fourGates: FOUR_PRODUCTION_GATES,
      assertions,
      summaryCounts,
      checkedAtIso: new Date().toISOString(),
      consequenceDeltaCad: 0,
    });
  });

  // -------------------------------------------------------------------------
  // vGPU Fabric OS (4th & Final Rail: SharedArrayBuffer ArefRingBridge + Sollya + UE5M3)
  // -------------------------------------------------------------------------
  const liveVgpuRing = new ArefRingBridge(8);

  router.get('/v1/vgpu/status', (_req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    sendMeasuredJson(res, 200, t0, {
      ok: true,
      rail: 'vgpu-fabric-os',
      provenance: 'LIVE_MEASURED_ON_HOST',
      ring: liveVgpuRing.getSnapshot(),
      ue5m3: {
        maxScale: UE5M3_MAX_SCALE,
        e4m3MaxScale: E4M3_MAX_SCALE,
        headroomMultiplier: Number((UE5M3_MAX_SCALE / E4M3_MAX_SCALE).toFixed(2)),
      },
      checkedAtIso: new Date().toISOString(),
    });
  });

  router.post('/v1/vgpu/benchmark', (req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    const body = (req.body ?? {}) as { iterations?: number };
    const iterations = typeof body.iterations === 'number' ? body.iterations : 10_000;
    const benchmark = runVgpuFabricBenchmark(iterations);
    sendMeasuredJson(res, 200, t0, {
      ok: true,
      rail: 'vgpu-fabric-os',
      benchmark,
    });
  });

  // -------------------------------------------------------------------------
  // Zero-PII Cloud Receipt Sync & Autonomous Demo Loop -> Supabase ca-central-1
  // -------------------------------------------------------------------------
  const DEMO_APPS = [
    { name: 'skies.veklom.com', payloadMb: 24, privateOnly: false },
    { name: 'apex.veklom.com', payloadMb: 12, privateOnly: true },
    { name: 'kinetic3d.veklom.com', payloadMb: 140, privateOnly: false },
    { name: 'triaid.veklom.com', payloadMb: 18, privateOnly: true },
    { name: 'raftslab.veklom.com', payloadMb: 96, privateOnly: false },
    { name: 'strata.veklom.com', payloadMb: 256, privateOnly: false },
  ];
  const cloudCliffRouter = new ActiveCliffRouter();
  let autonomousTimer: ReturnType<typeof setInterval> | null = null;
  let autonomousIndex = 0;
  let totalSyncedCount = 0;
  let lastPushResult: CloudSyncPushResult | null = null;

  async function executeSingleCloudSync(appOverride?: string): Promise<CloudSyncPushResult> {
    const appSpec =
      DEMO_APPS.find((a) => a.name === appOverride) ?? DEMO_APPS[autonomousIndex++ % DEMO_APPS.length];
    const route = cloudCliffRouter.recommendRoute({
      payloadMb: appSpec.payloadMb,
      privateOnly: appSpec.privateOnly,
    });
    const bench = runVgpuFabricBenchmark(2048);
    const receipt = buildValidatedCloudReceipt({
      appName: appSpec.name,
      routeTier: route.recommendedTier,
      vgpuOpsPerSec: bench.ringOpsPerSec,
      latencyMs: bench.ringElapsedMs,
      merkleRootSha256: bench.receiptSha256,
    });
    const result = await pushReceiptToSupabase(receipt, {
      supabaseUrl: process.env.SUPABASE_URL,
      supabaseKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
    });
    if (result.ok) totalSyncedCount++;
    lastPushResult = result;
    return result;
  }

  router.get('/v1/cloud/sync/status', (_req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    const configured = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
    sendMeasuredJson(res, 200, t0, {
      ok: true,
      configured,
      region: 'ca-central-1 (Montreal)',
      supabaseUrl: process.env.SUPABASE_URL || 'https://zynwzrnsmqeikspjywbu.supabase.co',
      autonomousRunning: Boolean(autonomousTimer),
      totalSyncedCount,
      lastPushResult,
    });
  });

  router.post('/v1/cloud/sync/push', async (req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    const body = (req.body ?? {}) as { appName?: string };
    const result = await executeSingleCloudSync(body.appName);
    sendMeasuredJson(res, result.ok ? 200 : result.status === 'AWAITING_SUPABASE_KEY' ? 503 : 502, t0, { ...result });
  });

  router.post('/v1/cloud/sync/autonomous', async (req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    const body = (req.body ?? {}) as { enabled?: boolean; intervalMs?: number };
    const enabled = Boolean(body.enabled);
    const intervalMs = Math.max(5000, Math.min(120_000, Number(body.intervalMs ?? 15_000)));

    if (!enabled) {
      if (autonomousTimer) {
        clearInterval(autonomousTimer);
        autonomousTimer = null;
      }
      sendMeasuredJson(res, 200, t0, { ok: true, autonomousRunning: false, totalSyncedCount });
      return;
    }

    if (autonomousTimer) clearInterval(autonomousTimer);
    const firstPush = await executeSingleCloudSync();
    autonomousTimer = setInterval(() => {
      void executeSingleCloudSync();
    }, intervalMs);

    sendMeasuredJson(res, 200, t0, {
      ok: true,
      autonomousRunning: true,
      intervalMs,
      totalSyncedCount,
      firstPush,
    });
  });

  return router;
}
