/**
 * Standalone Skies MCP Server (HTTP JSON-RPC 2.0 + stdio) & Bilingual PII Proxy
 * Default Port: 5001 (VEKLOM Skies 5000-block; override with SKIES_MCP_PORT or --stdio)
 */

import readline from 'node:readline';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { Request, Response } from 'express';
import {
  SessionTokenVault,
  scopeMcpTools,
  POLICY_VERSION,
  MAX_SCOPED_MCP_TOOLS,
} from '../proxy/pii_tokenization_proxy.mjs';
import {
  SKIES_ZTA_ACS_RIG_CROSSWALK,
  claimClientIdentity,
  dispatchThreeLayerClientRequest,
  evaluateClosedLoopTelemetryRail,
  evaluateZtaAcsGovernanceGate,
  type ClaimedClientIdentity,
} from '../src/engine/skiesClientRuntimeEngine';
import { canonicalizeRfc8785Json } from '../src/engine/wslCliParserEngine';
import {
  VirtualDbOverlayRuntime,
  verifyConsequenceAttestation,
  type ConsequenceAttestation,
} from '../src/engine/virtualDbOverlayEngine';
import { generateEd25519Keypair } from '../src/engine/vchipSubstrateEngine';
import { RealSqliteGatewayEngine } from '../src/engine/realSqliteGatewayEngine';
import { isSovereignCanadianZone } from '../src/engine/rateLimitEngine';
import { VLinkMerkleDagLedger } from '../src/engine/vlinkMerkleDagEngine';
import {
  createHardenedServiceApp,
  readJsonState,
  sendServiceJson,
  writeJsonState,
} from './shared/serviceRuntime';

const PORT = Number(process.env.SKIES_MCP_PORT) || 5001;
const MCP_PROTOCOL_VERSION = '2026-07-28';
const MCP_PUBLIC_ORIGIN = process.env.SKIES_MCP_PUBLIC_ORIGIN?.replace(/\/$/, '');
const MCP_OAUTH_ISSUER = process.env.SKIES_MCP_OAUTH_ISSUER;
const MCP_OAUTH_JWKS_URL = process.env.SKIES_MCP_OAUTH_JWKS_URL;
const MCP_OAUTH_AUDIENCE = process.env.SKIES_MCP_OAUTH_AUDIENCE;
const MCP_OAUTH_SUPPORTED_SCOPES = ['skies:compliance:discover', 'skies:compliance:mask', 'skies:compliance:dry-run', 'skies:compliance:verify', 'skies:compliance:attest'];
if (MCP_PUBLIC_ORIGIN && (!MCP_OAUTH_ISSUER || !MCP_OAUTH_JWKS_URL || !MCP_OAUTH_AUDIENCE)) {
  throw new Error('Public MCP mode requires SKIES_MCP_OAUTH_ISSUER, SKIES_MCP_OAUTH_JWKS_URL, and SKIES_MCP_OAUTH_AUDIENCE.');
}
if (MCP_PUBLIC_ORIGIN && new URL(MCP_PUBLIC_ORIGIN).protocol !== 'https:') {
  throw new Error('SKIES_MCP_PUBLIC_ORIGIN must use HTTPS.');
}
if (MCP_PUBLIC_ORIGIN && new URL(MCP_OAUTH_ISSUER!).protocol !== 'https:') {
  throw new Error('SKIES_MCP_OAUTH_ISSUER must use HTTPS.');
}
if (MCP_PUBLIC_ORIGIN && MCP_OAUTH_JWKS_URL) {
  const jwksUrl = new URL(MCP_OAUTH_JWKS_URL);
  const isLoopback = ['localhost', '127.0.0.1', '[::1]'].includes(jwksUrl.hostname);
  if (jwksUrl.protocol !== 'https:' && !isLoopback) {
    throw new Error('SKIES_MCP_OAUTH_JWKS_URL must use HTTPS except for loopback-only tests.');
  }
}
const MCP_JWKS = MCP_PUBLIC_ORIGIN && MCP_OAUTH_JWKS_URL ? createRemoteJWKSet(new URL(MCP_OAUTH_JWKS_URL)) : null;
const vaults = new Map<string, SessionTokenVault>();
const claimsStore = new Map<string, ClaimedClientIdentity>();
const policyAttestationRuntime = new VirtualDbOverlayRuntime(generateEd25519Keypair());
const complianceEventLedger = new VLinkMerkleDagLedger(250);

const MCP_BASELINE_PATH = path.resolve(process.env.SKIES_SQLITE_BASELINE_PATH || path.join(process.cwd(), 'data', 'sovereign-baseline.sqlite'));

function mcpTextResult(value: unknown, isError = false): Record<string, unknown> {
  const serialized = JSON.stringify(value, null, 2);
  return { content: [{ type: 'text', text: serialized }], structuredContent: value, isError };
}

function validCanadianZone(zone: unknown): zone is string {
  return isSovereignCanadianZone(typeof zone === 'string' ? zone.trim().toLowerCase() : zone);
}

function toolError(message: string, details?: unknown): Record<string, unknown> {
  return mcpTextResult({ ok: false, error: message, ...(details === undefined ? {} : { details }) }, true);
}

async function dryRunSql(sql: string): Promise<Record<string, unknown>> {
  if (!fs.existsSync(MCP_BASELINE_PATH)) {
    return { ok: false, error: 'SQLITE_BASELINE_MISSING', baselinePath: MCP_BASELINE_PATH, note: 'Refusing to seed a different database implicitly.' };
  }
  const sandbox = new RealSqliteGatewayEngine(MCP_BASELINE_PATH);
  try {
    const result = sandbox.executeQuery({ sql, lane: 'ai_agent_untrusted' });
    return {
      ok: result.ok,
      engine: 'REAL_NODE_SQLITE3_ISOLATED_MEMORY_OVERLAY',
      statementKind: result.statementKind,
      rowsPreview: result.rows.slice(0, 10),
      rowCount: result.rowCount,
      changes: result.changes,
      piiFieldsBlinded: result.piiFieldsBlinded,
      baselineDiskBitIdentical: result.baselineDiskBitIdentical,
      baselineSha256Before: result.baselineFileSha256Before,
      baselineSha256After: result.baselineFileSha256After,
      sourceDiskMutationsBytes: result.sourceDiskMutationsBytes,
      measuredSqliteMs: result.measuredSqliteMs,
      ...(result.error ? { error: result.error } : {}),
    };
  } finally {
    sandbox.close();
  }
}

async function verifyVfracReceipt(receipt: Record<string, unknown>, expectedPublicKeyHex?: string): Promise<Record<string, unknown>> {
  const suppliedEvent = receipt.ledgerEvent && typeof receipt.ledgerEvent === 'object' && !Array.isArray(receipt.ledgerEvent)
    ? receipt.ledgerEvent as Record<string, unknown>
    : null;
  if (suppliedEvent && typeof suppliedEvent.cid === 'string') {
    const storedEvent = complianceEventLedger.getNodes().find((node) => node.cid === suppliedEvent.cid);
    const exactLedgerMatch = Boolean(storedEvent && canonicalizeRfc8785Json(storedEvent) === canonicalizeRfc8785Json(suppliedEvent));
    const ledgerDiagnostics = await complianceEventLedger.diagnose();
    let attestationVerification: Record<string, unknown> | null = null;
    const attestation = receipt.attestation && typeof receipt.attestation === 'object' && !Array.isArray(receipt.attestation)
      ? receipt.attestation as Record<string, unknown>
      : null;
    if (attestation && attestation.protocol === 'VFRAC-1') {
      attestationVerification = await verifyVfracReceipt(attestation, expectedPublicKeyHex);
    }
    const valid = exactLedgerMatch && ledgerDiagnostics.healthy && (!attestationVerification || attestationVerification.valid === true);
    return {
      ok: valid,
      valid,
      exactLedgerMatch,
      ledgerHealthy: ledgerDiagnostics.healthy,
      ledgerEventCid: suppliedEvent.cid,
      ledgerRootSha256: ledgerDiagnostics.merkleDagRootSha256,
      ledgerStorage: 'in-memory for this MCP process; not durable across restart',
      ...(attestationVerification ? { attestationVerification } : {}),
    };
  }
  if (receipt.protocol === 'VFRAC-1' && typeof receipt.attestationSignature === 'string') {
    const expected = expectedPublicKeyHex || (typeof receipt.signerPublicKeyPem === 'string' ? receipt.signerPublicKeyPem : undefined);
    const verification = verifyConsequenceAttestation(receipt as unknown as ConsequenceAttestation, expected);
    const trustedKeyMatch = expectedPublicKeyHex
      ? String(receipt.signerPublicKeyHex ?? '').toLowerCase() === expectedPublicKeyHex.toLowerCase()
      : null;
    return {
      ...verification,
      ok: verification.valid && trustedKeyMatch !== false,
      valid: verification.valid && trustedKeyMatch !== false,
      trustedKeyMatch,
      signerTrust: expectedPublicKeyHex ? (trustedKeyMatch ? 'caller-pinned' : 'mismatch') : 'self-asserted-key-only',
      receiptType: 'VFRAC-1 ConsequenceAttestation',
      intentId: receipt.intentId,
    };
  }
  const certificate = receipt.certificate as Record<string, unknown> | undefined;
  const lineage = receipt.lineage as Record<string, unknown> | undefined;
  if (receipt.schema !== 'VFRAC-1' || certificate?.algorithm !== 'Ed25519' || !lineage) {
    return { ok: false, valid: false, reason: 'UNSUPPORTED_OR_MALFORMED_RECEIPT' };
  }
  const signerKeyHex = typeof certificate.publicKeyHex === 'string' ? certificate.publicKeyHex : '';
  const signatureHex = typeof certificate.signatureHex === 'string' ? certificate.signatureHex : '';
  if (!/^(?:[0-9a-f]{2})+$/i.test(signerKeyHex) || !/^(?:[0-9a-f]{2})+$/i.test(signatureHex)) {
    return { ok: false, valid: false, reason: 'MALFORMED_ED25519_MATERIAL' };
  }
  const body = {
    schema: receipt.schema,
    issuer: receipt.issuer,
    receiptId: receipt.receiptId,
    epoch: receipt.epoch,
    timestamp: receipt.timestamp,
    operation: receipt.operation,
    commitments: receipt.commitments,
    lineage: { parentHash: lineage.parentHash },
  };
  const canonical = canonicalizeRfc8785Json(body);
  const digest = crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');
  let signatureValid = false;
  try {
    const key = crypto.createPublicKey({ key: Buffer.from(signerKeyHex, 'hex'), format: 'der', type: 'spki' });
    signatureValid = crypto.verify(null, Buffer.from(canonical, 'utf8'), key, Buffer.from(signatureHex, 'hex'));
  } catch {
    signatureValid = false;
  }
  const digestValid = digest === lineage.rfc8785Digest;
  const trustedKeyMatch = expectedPublicKeyHex ? signerKeyHex.toLowerCase() === expectedPublicKeyHex.toLowerCase() : null;
  return {
    ok: signatureValid && digestValid && trustedKeyMatch !== false,
    valid: signatureValid && digestValid && trustedKeyMatch !== false,
    signatureValid,
    digestValid,
    trustedKeyMatch,
    signerTrust: expectedPublicKeyHex ? (trustedKeyMatch ? 'caller-pinned' : 'mismatch') : 'self-asserted-key-only',
    receiptId: receipt.receiptId,
    digest,
  };
}

function loadPersistedClaims(): void {
  const saved = readJsonState<ClaimedClientIdentity[]>('claims.json', []);
  for (const c of saved) {
    if (c?.claimId) claimsStore.set(c.claimId, c);
  }
}

function persistClaims(): void {
  writeJsonState('claims.json', Array.from(claimsStore.values()).slice(-200));
}

const MCP_TOOLS = [
  {
    name: 'mask_and_validate_zone',
    description: 'Mask detected Canadian RAMQ/SIN identifiers and reject non-Canadian sovereign zones before cloud-bound processing. This is an operational policy check, not a legal compliance certification.',
    inputSchema: { type: 'object', properties: { text: { type: 'string', description: 'Text to inspect and tokenize.' }, sovereignZone: { type: 'string', description: 'Canadian zone identifier, for example ca-yul-02.' }, tenantId: { type: 'string', description: 'Optional tenant label for this ephemeral in-memory tokenization.' } }, required: ['text', 'sovereignZone'], additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
  },
  {
    name: 'dry_run_sql_sandbox',
    description: 'Execute a SQL statement against Skies real node:sqlite read-only disk baseline plus volatile in-memory overlay; return row/change preview and before/after SHA-256 disk parity.',
    inputSchema: { type: 'object', properties: { sql: { type: 'string', description: 'One SQL statement to evaluate in the volatile overlay. Results always use the untrusted-agent lane with PII blinding.' } }, required: ['sql'], additionalProperties: false },
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
  },
  {
    name: 'verify_execution_receipt',
    description: 'Validate a VFRAC-1 Ed25519 receipt signature and canonical digest. Supply expectedPublicKeyHex to pin the signer; otherwise the receipt key is self-asserted.',
    inputSchema: { type: 'object', properties: { receipt: { type: 'object', description: 'VFRAC-1 receipt JSON.' }, expectedPublicKeyHex: { type: 'string', description: 'Optional trusted signer public key pin in hex.' } }, required: ['receipt'], additionalProperties: false },
    annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false },
  },
  {
    name: 'issue_policy_attestation',
    description: 'Issue a locally Ed25519-signed VFRAC-1 policy decision artifact for a Canadian zone. This is a system-generated policy attestation, not regulator approval or legal advice.',
    inputSchema: { type: 'object', properties: { sovereignZone: { type: 'string' }, policyProfile: { type: 'string', enum: ['law25', 'osfi-e23', 'combined'] }, subjectId: { type: 'string' }, purpose: { type: 'string' } }, required: ['sovereignZone', 'policyProfile'], additionalProperties: false },
    annotations: { readOnlyHint: false, openWorldHint: false, destructiveHint: false },
  },
  {
    name: 'skies.dispatch_3layer',
    description:
      'Execute a Skies 3-layer drop-in client request (Firecracker+DeltaBox, VLink/DAMON, Roofline CPU/MIG/CSD) with ZTA/ACS/ECA gating.',
  },
  {
    name: 'skies.closed_loop_rail',
    description:
      'Evaluate Closed-Loop Telemetry Rail across CoW Page Faults, Write-Back Saturation, and DCGM SM Active.',
  },
  {
    name: 'skies.zta_evaluate',
    description:
      'Run NIST SP 800-207 ZTA + ACS + Five Pillars RIG evaluation across Policy Engine, Ledger, Identity, Gating, and Telemetry.',
  },
  {
    name: 'skies.pii_tokenize',
    description:
      'Tokenize Quebec RAMQ / Canadian SIN PII into deterministic session tokens before any cloud burst.',
  },
];
const ACTIVE_MCP_TOOLS = process.env.SKIES_MCP_INCLUDE_LEGACY_TOOLS === '1'
  ? MCP_TOOLS
  : MCP_TOOLS.filter((tool) => !tool.name.startsWith('skies.'));

async function handleJsonRpc(body: Record<string, unknown>): Promise<{ status: number; payload: Record<string, unknown> }> {
  const rpcId = typeof body.id === 'string' || typeof body.id === 'number' ? body.id : 1;
  const method = typeof body.method === 'string' ? body.method : 'tools/list';

  if (method === 'initialize') {
    return {
      status: 200,
      payload: {
        jsonrpc: '2.0',
        id: rpcId,
        result: {
          protocolVersion: MCP_PROTOCOL_VERSION,
          serverInfo: { name: 'skies-by-veklom-mcp', version: '1.0.0' },
          capabilities: { tools: { listChanged: false } },
        },
      },
    };
  }

  if (method === 'tools/list') {
    return {
      status: 200,
      payload: {
        jsonrpc: '2.0',
        id: rpcId,
        result: { tools: ACTIVE_MCP_TOOLS },
      },
    };
  }

  if (method === 'tools/call') {
    const params = (body.params && typeof body.params === 'object' ? body.params : {}) as Record<string, unknown>;
    const toolName = typeof params.name === 'string' ? params.name : '';
    const args = (params.arguments && typeof params.arguments === 'object' ? params.arguments : {}) as Record<string, unknown>;
    if (!ACTIVE_MCP_TOOLS.some((tool) => tool.name === toolName)) {
      return { status: 200, payload: { jsonrpc: '2.0', id: rpcId, result: toolError('TOOL_NOT_EXPOSED', { toolName }) } };
    }

    if (toolName === 'mask_and_validate_zone') {
      const zone = typeof args.sovereignZone === 'string' ? args.sovereignZone.trim() : '';
      if (!validCanadianZone(zone)) {
        return { status: 200, payload: { jsonrpc: '2.0', id: rpcId, result: toolError('SOVEREIGN_ZONE_DENIED', { policy: 'Canadian zones only', suppliedZone: zone || null }) } };
      }
      const text = typeof args.text === 'string' ? args.text : '';
      if (text.length > 100_000) return { status: 200, payload: { jsonrpc: '2.0', id: rpcId, result: toolError('INPUT_TOO_LARGE', { maxChars: 100000 }) } };
      const sessionId = crypto.randomUUID();
      const tenantId = typeof args.tenantId === 'string' && args.tenantId.trim() ? args.tenantId.trim().slice(0, 128) : 'ca-qc-default';
      const vault = new SessionTokenVault({ tenantId, sessionId });
      try {
        const masked = vault.tokenize(text, { hop: 'mcp_mask_and_validate_zone' });
        const value = { ok: true, sovereignZone: zone, policyVersion: masked.policyVersion, redactedText: masked.redactedText, tokensIssued: masked.tokensIssued, piiDetected: masked.tokensIssued.length > 0, legalCertification: false };
        return { status: 200, payload: { jsonrpc: '2.0', id: rpcId, result: mcpTextResult(value) } };
      } catch (err) { return { status: 200, payload: { jsonrpc: '2.0', id: rpcId, result: toolError(err instanceof Error ? err.message : 'PII_MASKING_FAILED') } }; }
    }

    if (toolName === 'dry_run_sql_sandbox') {
      const sql = typeof args.sql === 'string' ? args.sql.trim() : '';
      if (!sql) return { status: 200, payload: { jsonrpc: '2.0', id: rpcId, result: toolError('SQL_REQUIRED') } };
      if (sql.length > 32_768) return { status: 200, payload: { jsonrpc: '2.0', id: rpcId, result: toolError('SQL_TOO_LARGE', { maxChars: 32768 }) } };
      try {
        const result = await dryRunSql(sql);
        return { status: 200, payload: { jsonrpc: '2.0', id: rpcId, result: mcpTextResult(result, result.ok !== true) } };
      } catch (err) {
        return { status: 200, payload: { jsonrpc: '2.0', id: rpcId, result: toolError('SQL_SANDBOX_UNAVAILABLE', { message: err instanceof Error ? err.message : String(err), baselinePath: MCP_BASELINE_PATH }) } };
      }
    }

    if (toolName === 'verify_execution_receipt') {
      const receipt = args.receipt && typeof args.receipt === 'object' && !Array.isArray(args.receipt) ? args.receipt as Record<string, unknown> : null;
      if (!receipt) return { status: 200, payload: { jsonrpc: '2.0', id: rpcId, result: toolError('RECEIPT_REQUIRED') } };
      const verification = await verifyVfracReceipt(receipt, typeof args.expectedPublicKeyHex === 'string' ? args.expectedPublicKeyHex : undefined);
      return { status: 200, payload: { jsonrpc: '2.0', id: rpcId, result: mcpTextResult(verification, !verification.valid) } };
    }

    if (toolName === 'issue_policy_attestation') {
      const zone = typeof args.sovereignZone === 'string' ? args.sovereignZone.trim() : '';
      const profile = typeof args.policyProfile === 'string' ? args.policyProfile : '';
      if (!validCanadianZone(zone)) return { status: 200, payload: { jsonrpc: '2.0', id: rpcId, result: toolError('SOVEREIGN_ZONE_DENIED', { suppliedZone: zone || null }) } };
      if (!['law25', 'osfi-e23', 'combined'].includes(profile)) return { status: 200, payload: { jsonrpc: '2.0', id: rpcId, result: toolError('UNSUPPORTED_POLICY_PROFILE') } };
      const policyDecision = { preflightPass: true, scope: 'zone-allowlist-and-profile-recognition-only', sovereignZone: zone, policyProfile: profile, subjectId: String(args.subjectId ?? 'mcp-agent').slice(0, 128), purpose: String(args.purpose ?? 'preflight-policy-check').slice(0, 500), checks: { zoneAllowedBySkiesAllowlist: true, policyProfileRecognized: true }, legalCertification: false, sourceZeroMutationVerified: false };
      const attestation = policyAttestationRuntime.attestOperation('POLICY_PREFLIGHT', 'skies.compliance-gate', policyDecision, false);
      const ledgerEvent = await complianceEventLedger.appendFrame({
        kind: 'AUDIT_HARNESS',
        operation: 'skies.compliance.policy_preflight',
        sovereignZone: zone,
        payload: {
          intentId: attestation.intentId,
          policyProfile: profile,
          sovereignZone: zone,
          payloadCommitment: attestation.payloadCommitment,
          postStateRoot: attestation.postStateRoot,
          attestationSignatureSha256: crypto.createHash('sha256').update(attestation.attestationSignature).digest('hex'),
        },
        summary: `Signed ${profile} zone preflight attestation ${attestation.intentId}`,
        verdict: 'ALLOW',
      });
      const ledgerDiagnostics = await complianceEventLedger.diagnose();
      return { status: 200, payload: { jsonrpc: '2.0', id: rpcId, result: mcpTextResult({ ok: attestation.verified && ledgerDiagnostics.healthy, policyDecision, attestation, verification: policyAttestationRuntime.verifyAttestation(attestation), ledgerEvent, ledgerDiagnostics, legalCertification: false, ledgerDurability: 'in-memory for this MCP process; not durable across restart' }) } };
    }

    if (toolName === 'skies.dispatch_3layer') {
      const res = dispatchThreeLayerClientRequest({
        surface: 'mcp_server',
        sovereignZone: typeof args.sovereignZone === 'string' ? args.sovereignZone : 'ca-yul-02',
        subjectId: typeof args.subjectId === 'string' ? args.subjectId : 'mcp-agent@veklom.com',
        operation: (args.operation as 'sql_query' | 'agent_tool_call' | 'tensor_inference' | 'cold_scan') ?? 'sql_query',
        requestedEngine: (args.requestedEngine as 'Auto' | 'PantheonSim' | 'GPEmu') ?? 'Auto',
        containsUnmaskedPii: Boolean(args.containsUnmaskedPii),
      });
      return { status: res.httpStatus, payload: { jsonrpc: '2.0', id: rpcId, result: res } };
    }

    if (toolName === 'skies.closed_loop_rail') {
      const loop = evaluateClosedLoopTelemetryRail({
        cowPageFaultsPerSec: Number(args.cowPageFaultsPerSec ?? 950),
        writeBackSaturationPct: Number(args.writeBackSaturationPct ?? 24),
        dcgmSmActivePct: Number(args.dcgmSmActivePct ?? 42),
        arithmeticIntensityFlopsPerByte: Number(args.arithmeticIntensityFlopsPerByte ?? 6),
        branchDivergencePct: Number(args.branchDivergencePct ?? 18),
        datasetMb: Number(args.datasetMb ?? 128),
      });
      return { status: 200, payload: { jsonrpc: '2.0', id: rpcId, result: loop } };
    }

    if (toolName === 'skies.zta_evaluate') {
      const zta = evaluateZtaAcsGovernanceGate({
        subjectId: typeof args.subjectId === 'string' ? args.subjectId : 'mcp-agent@veklom.com',
        sovereignZone: typeof args.sovereignZone === 'string' ? args.sovereignZone : 'ca-yul-02',
        containsUnmaskedPii: Boolean(args.containsUnmaskedPii),
        estimatedSpendUsd: Number(args.estimatedSpendUsd ?? 2),
        spendCapUsd: Number(args.spendCapUsd ?? 50),
        simulationRequestedInLivePath: Boolean(args.simulationRequestedInLivePath),
        telemetryLoopLatencyUs: 185,
      });
      return {
        status: zta.overallDecision === 'PERMIT_SCOPED_EXECUTION' ? 200 : 403,
        payload: {
          jsonrpc: '2.0',
          id: rpcId,
          result: { crosswalk: SKIES_ZTA_ACS_RIG_CROSSWALK, evaluation: zta },
        },
      };
    }

    if (toolName === 'skies.pii_tokenize') {
      const sessionId = typeof args.sessionId === 'string' ? args.sessionId : 'mcp-stdio-session';
      let vault = vaults.get(sessionId);
      if (!vault) {
        vault = new SessionTokenVault({ tenantId: 'ca-qc-default', sessionId });
        vaults.set(sessionId, vault);
      }
      const out = vault.tokenize(String(args.text ?? ''), { hop: 'mcp_tool' });
      return { status: 200, payload: { jsonrpc: '2.0', id: rpcId, result: out } };
    }

    return {
      status: 404,
      payload: { jsonrpc: '2.0', id: rpcId, error: { code: -32601, message: `Unknown MCP tool: ${toolName}` } },
    };
  }

  return {
    status: 404,
    payload: { jsonrpc: '2.0', id: rpcId, error: { code: -32601, message: `Unsupported method: ${method}` } },
  };
}

if (process.argv.includes('--stdio')) {
  loadPersistedClaims();
  const rl = readline.createInterface({ input: process.stdin, terminal: false });
  rl.on('line', (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const req = JSON.parse(trimmed) as Record<string, unknown>;
      void handleJsonRpc(req).then(({ payload }) => process.stdout.write(JSON.stringify(payload) + '\n')).catch((err) => {
        const msg = err instanceof Error ? err.message : 'Internal error';
        process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: req.id ?? null, error: { code: -32603, message: msg } }) + '\n');
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid JSON';
      process.stdout.write(
        JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: msg } }) + '\n'
      );
    }
  });
} else {
  loadPersistedClaims();
  const app = createHardenedServiceApp('skies-mcp-proxy');

  app.get('/health', (_req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    sendServiceJson(res, 200, t0, {
      status: 'ok',
      service: 'skies-mcp-proxy',
      port: PORT,
      pid: process.pid,
      uptimeSec: Math.round(process.uptime()),
      policyVersion: POLICY_VERSION,
      activeVaults: vaults.size,
      claimedIdentities: claimsStore.size,
    });
  });

  app.get('/.well-known/mcp.json', (_req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    sendServiceJson(res, 200, t0, {
      name: 'skies-by-veklom-mcp',
      protocolVersion: MCP_PROTOCOL_VERSION,
      transport: ['streamable-http', 'stdio'],
      endpoint: MCP_PUBLIC_ORIGIN ? `${MCP_PUBLIC_ORIGIN}/mcp` : '/mcp',
      ...(MCP_PUBLIC_ORIGIN ? { authentication: 'OAuth 2.1 bearer tokens; see RFC 9728 protected-resource metadata.' } : { authentication: 'loopback only; no public authentication configured' }),
      maxScopedTools: MAX_SCOPED_MCP_TOOLS,
      tools: ACTIVE_MCP_TOOLS,
    });
  });

  app.get(['/.well-known/oauth-protected-resource', '/.well-known/oauth-protected-resource/mcp'], (_req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    if (!MCP_PUBLIC_ORIGIN || !MCP_OAUTH_ISSUER) {
      sendServiceJson(res, 404, t0, { error: 'PUBLIC_OAUTH_NOT_CONFIGURED' });
      return;
    }
    sendServiceJson(res, 200, t0, {
      resource: `${MCP_PUBLIC_ORIGIN}/mcp`,
      authorization_servers: [MCP_OAUTH_ISSUER],
      bearer_methods_supported: ['header'],
      scopes_supported: MCP_OAUTH_SUPPORTED_SCOPES,
    });
  });

  app.post('/mcp', (req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    if (MCP_PUBLIC_ORIGIN) {
      const authorization = req.header('authorization') || '';
      const bearer = /^Bearer\s+(.+)$/i.exec(authorization)?.[1];
      if (!bearer || !MCP_JWKS || !MCP_OAUTH_ISSUER || !MCP_OAUTH_AUDIENCE) {
        res.set('WWW-Authenticate', `Bearer resource_metadata="${MCP_PUBLIC_ORIGIN}/.well-known/oauth-protected-resource"`);
        sendServiceJson(res, 401, t0, { error: 'BEARER_TOKEN_REQUIRED' });
        return;
      }
      void jwtVerify(bearer, MCP_JWKS, { issuer: MCP_OAUTH_ISSUER, audience: MCP_OAUTH_AUDIENCE, algorithms: ['RS256', 'PS256', 'ES256', 'EdDSA'] }).then(({ payload }) => {
        if (typeof payload.exp !== 'number') {
          res.set('WWW-Authenticate', `Bearer error="invalid_token", resource_metadata="${MCP_PUBLIC_ORIGIN}/.well-known/oauth-protected-resource"`);
          sendServiceJson(res, 401, t0, { error: 'TOKEN_EXPIRY_REQUIRED' });
          return;
        }
        const scopes = typeof payload.scope === 'string' ? payload.scope.split(/\s+/) : Array.isArray(payload.scp) ? payload.scp.map(String) : [];
        const body = req.body && typeof req.body === 'object' ? req.body as Record<string, unknown> : {};
        const params = body.params && typeof body.params === 'object' ? body.params as Record<string, unknown> : {};
        const requestedTool = typeof params.name === 'string' ? params.name : '';
        const toolScopes: Record<string, string> = {
          mask_and_validate_zone: 'skies:compliance:mask',
          dry_run_sql_sandbox: 'skies:compliance:dry-run',
          verify_execution_receipt: 'skies:compliance:verify',
          issue_policy_attestation: 'skies:compliance:attest',
        };
        const requiredScope = body.method === 'tools/call' ? toolScopes[requestedTool] : 'skies:compliance:discover';
        if (!requiredScope || !scopes.includes(requiredScope)) {
          res.set('WWW-Authenticate', `Bearer error="insufficient_scope", scope="${requiredScope || 'skies:compliance:discover'}"`);
          sendServiceJson(res, 403, t0, { error: 'INSUFFICIENT_SCOPE', requiredScope: requiredScope || null });
          return;
        }
        return continueMcpRequest(req, res, t0);
      }).catch(() => {
        res.set('WWW-Authenticate', `Bearer error="invalid_token", resource_metadata="${MCP_PUBLIC_ORIGIN}/.well-known/oauth-protected-resource"`);
        sendServiceJson(res, 401, t0, { error: 'INVALID_BEARER_TOKEN' });
      });
      return;
    }
    continueMcpRequest(req, res, t0);
  });

  function continueMcpRequest(req: Request, res: Response, t0: bigint): void {
    const origin = req.header('origin');
    if (origin) {
      let originAllowed = false;
      try {
        const parsed = new URL(origin);
        const configured = (process.env.SKIES_MCP_ALLOWED_ORIGINS || '')
          .split(',').map((value) => value.trim()).filter(Boolean);
        originAllowed = configured.includes(origin) || ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname);
      } catch { originAllowed = false; }
      if (!originAllowed) {
        sendServiceJson(res, 403, t0, { jsonrpc: '2.0', id: null, error: { code: -32000, message: 'Origin is not allowed.' } });
        return;
      }
    }
    const accept = String(req.header('accept') || 'application/json');
    if ((!accept.includes('application/json') || !accept.includes('text/event-stream')) && !accept.includes('*/*')) {
      sendServiceJson(res, 406, t0, { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Streamable HTTP clients must accept both application/json and text/event-stream.' } });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    if (typeof body.method === 'string' && body.method.startsWith('notifications/')) {
      res.status(202).end();
      return;
    }
    const protocolHeader = req.header('mcp-protocol-version');
    if (protocolHeader) {
      const params = body.params && typeof body.params === 'object' ? body.params as Record<string, unknown> : {};
      const meta = params._meta && typeof params._meta === 'object' ? params._meta as Record<string, unknown> : {};
      const bodyProtocol = meta['io.modelcontextprotocol/protocolVersion'];
      const clientInfo = meta['io.modelcontextprotocol/clientInfo'];
      const clientCapabilities = meta['io.modelcontextprotocol/clientCapabilities'];
      const bodyMethod = typeof body.method === 'string' ? body.method : '';
      const bodyToolName = typeof params.name === 'string' ? params.name : '';
      const headerMethod = req.header('mcp-method');
      const headerName = req.header('mcp-name');
      const headerMismatch = protocolHeader !== bodyProtocol || headerMethod !== bodyMethod ||
        !clientInfo || typeof clientInfo !== 'object' || !clientCapabilities || typeof clientCapabilities !== 'object' ||
        (bodyMethod === 'tools/call' && headerName !== bodyToolName) ||
        (bodyMethod !== 'tools/call' && Boolean(headerName));
      if (protocolHeader !== MCP_PROTOCOL_VERSION) {
        sendServiceJson(res, 400, t0, { jsonrpc: '2.0', id: body.id ?? null, error: { code: -32021, message: `Unsupported protocol version. Supported: ${MCP_PROTOCOL_VERSION}.` } });
        return;
      }
      if (headerMismatch) {
        sendServiceJson(res, 400, t0, { jsonrpc: '2.0', id: body.id ?? null, error: { code: -32020, message: 'MCP request headers do not match request metadata/body.' } });
        return;
      }
    }
    void handleJsonRpc(body).then(({ status, payload }) => sendServiceJson(res, status, t0, payload)).catch((err) => {
      sendServiceJson(res, 500, t0, { jsonrpc: '2.0', id: body.id ?? null, error: { code: -32603, message: err instanceof Error ? err.message : 'Internal error' } });
    });
  }

  if (MCP_PUBLIC_ORIGIN) {
    // The remote public surface is deliberately just the OAuth-protected MCP endpoint.
    // Keep older control-plane/tokenization routes local until each has its own scope model.
    app.use('/v1', (_req: Request, res: Response) => res.status(404).json({ error: 'ROUTE_NOT_AVAILABLE_IN_PUBLIC_MCP_MODE' }));
  }

  app.get('/mcp', (_req: Request, res: Response) => res.status(405).set('Allow', 'POST').end());
  app.delete('/mcp', (_req: Request, res: Response) => res.status(405).set('Allow', 'POST').end());

  app.post('/v1/skies/client-runtime/claim', (req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    const b = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const callerType =
      b.callerType === 'human_operator' || b.callerType === 'oci_workload' ? b.callerType : 'ai_agent';
    const result = claimClientIdentity({
      callerType,
      subjectId: typeof b.subjectId === 'string' ? b.subjectId : '',
      sovereignZone: typeof b.sovereignZone === 'string' ? b.sovereignZone : 'ca-yul-02',
      requestedTools: Array.isArray(b.requestedTools) ? b.requestedTools.map(String) : undefined,
      spendCapUsd: typeof b.spendCapUsd === 'number' ? b.spendCapUsd : undefined,
    });
    if (result.ok && result.claim) {
      claimsStore.set(result.claim.claimId, result.claim);
      persistClaims();
    }
    sendServiceJson(
      res,
      result.ok ? 200 : result.errorCode === 'SOVEREIGN_ZONE_VIOLATION' ? 403 : 400,
      t0,
      { ...result, consequenceDeltaCad: 0 }
    );
  });

  app.get('/v1/skies/client-runtime/claims', (_req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    sendServiceJson(res, 200, t0, {
      count: claimsStore.size,
      claims: Array.from(claimsStore.values()).slice(-50),
    });
  });

  app.post('/v1/proxy/tokenize', (req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    const b = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const sessionId = typeof b.sessionId === 'string' && b.sessionId.trim() ? b.sessionId.trim() : 'default';
    let vault = vaults.get(sessionId);
    if (!vault) {
      vault = new SessionTokenVault({
        tenantId: typeof b.tenantId === 'string' ? b.tenantId : 'ca-qc-default',
        sessionId,
      });
      vaults.set(sessionId, vault);
    }
    try {
      const result = vault.tokenize(String(b.text ?? ''), { hop: String(b.hop ?? 'prompt') });
      sendServiceJson(res, 200, t0, { ...result, sessionId });
    } catch (err) {
      sendServiceJson(res, 409, t0, { error: err instanceof Error ? err.message : 'VAULT_SHREDDED' });
    }
  });

  app.post('/v1/proxy/detokenize', (req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    const b = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const sessionId = typeof b.sessionId === 'string' ? b.sessionId.trim() : '';
    const vault = vaults.get(sessionId);
    if (!vault) {
      sendServiceJson(res, 404, t0, { error: 'SESSION_NOT_FOUND' });
      return;
    }
    try {
      const out = vault.detokenizeAndVerify(String(b.text ?? ''), { hop: String(b.hop ?? 'response') });
      sendServiceJson(res, 200, t0, { ok: true, ...out });
    } catch (err) {
      const code = err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
      if (code === 'UNMAPPED_PII_REFUSED') {
        sendServiceJson(res, 422, t0, {
          ok: false,
          error: 'UNMAPPED_PII_REFUSED',
          message: err instanceof Error ? err.message : 'Unmapped PII detected',
          consequenceDeltaCad: 0,
        });
        return;
      }
      sendServiceJson(res, 409, t0, { error: err instanceof Error ? err.message : 'VAULT_SHREDDED' });
    }
  });

  app.post('/v1/proxy/sessions/:sessionId/shred', (req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    const vault = vaults.get(req.params.sessionId);
    if (!vault) {
      sendServiceJson(res, 404, t0, { error: 'SESSION_NOT_FOUND' });
      return;
    }
    vault.shred();
    sendServiceJson(res, 200, t0, { ok: true, shredded: true, sessionId: req.params.sessionId, consequenceDeltaCad: 0 });
  });

  app.post('/v1/mcp/tools/scope', (req: Request, res: Response) => {
    const t0 = process.hrtime.bigint();
    const b = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const tools = Array.isArray(b.tools) ? b.tools : [];
    const allow = new Set(Array.isArray(b.allowList) ? b.allowList.map(String) : []);
    const scoped = scopeMcpTools(tools, allow, MAX_SCOPED_MCP_TOOLS);
    sendServiceJson(res, 200, t0, {
      scopedTools: scoped,
      maxToolsEnforced: MAX_SCOPED_MCP_TOOLS,
      droppedCount: Math.max(0, tools.length - scoped.length),
    });
  });

  app.listen(PORT, '127.0.0.1', () => {
    console.log(`[skies-mcp-proxy] listening on http://127.0.0.1:${PORT}`);
  });
}
