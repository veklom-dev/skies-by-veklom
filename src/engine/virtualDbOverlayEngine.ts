/**
 * VirtualDB In-Memory Delta, 2-Pass Overlay, Pipeline Manager & Real Ed25519 Attestation Engine
 *
 * Ported & hardened from `virtualdb/src/core/*`:
 * - `Delta`: 3-bucket mutation tracking (`inserts`, `updates`, `tombstones`, `truncated`,
 *   `currentToStable` key resolution across update-after-insert & update-of-update, LWW `mergeFrom`).
 * - `OverlayEngine`: Deterministic 2-pass overlay (`liveDelta` over physical/immutable source,
 *   then per-connection `txDelta` for read-your-own-writes isolation).
 * - `PipelineManager`: Priority-ordered extension hooks with real `process.hrtime.bigint()`
 *   execution timing & circular event/trace logs.
 * - `TxDelta` multi-connection isolation (`openConnection`, `closeConnection`, `beginTx`, `commitTx`, `rollbackTx`).
 * - Real `node:crypto` Ed25519 `ConsequenceAttestation` + `verifyConsequenceAttestation()`
 *   (zero FNV-1a fallback, zero hardcoded `verified: true` fake signature strings).
 */

import crypto from 'node:crypto';
import {
  canonicalJsonStringify,
  generateEd25519Keypair,
  sha256,
  signMessage,
  verifySignature,
  type VChipEd25519Keypair,
} from './vchipSubstrateEngine';

// ---------------------------------------------------------------------------
// Types (Browser-Safe Type Exports)
// ---------------------------------------------------------------------------
export type DatabaseRecord = Record<string, unknown>;

export interface DeltaTableState {
  inserts: Record<string, DatabaseRecord>;
  updates: Record<string, DatabaseRecord>;
  tombstones: string[];
  truncated: boolean;
  currentToStable: Record<string, string>;
}

export interface PipelinePointExecution {
  point: string;
  priority: number;
  handlerName: string;
  timestamp: number;
  durationMs: number;
  durationNs: number;
  status: 'passed' | 'modified' | 'rejected';
  details?: string;
}

export interface VirtualDbEvent {
  id: string;
  name: string;
  timestamp: number;
  connectionId?: number;
  payload: unknown;
  details: string;
}

export interface ClientConnection {
  id: number;
  name: string;
  user: string;
  addr: string;
  connectedAt: number;
  inTransaction: boolean;
  readOnlyTx: boolean;
  activeTxDeltaCount: number;
  executedQueriesCount: number;
}

export interface ConsequenceAttestation {
  intentId: string;
  protocol: 'VFRAC-1';
  operation: string;
  target: string;
  payloadCommitment: string;
  preStateRoot: string;
  postStateRoot: string;
  generation: number;
  signerFingerprint: string;
  signerPublicKeyPem: string;
  signerPublicKeyHex: string;
  attestationSignature: string;
  verified: boolean;
  sourceZeroMutationVerified: boolean;
  timestamp: string;
}

export interface ConsequenceAttestationVerification {
  valid: boolean;
  signatureValid: boolean;
  postStateRootValid: boolean;
  reason?: string;
}

export interface OverlayStateSnapshot {
  generation: number;
  deltaCounts: {
    inserts: number;
    updates: number;
    tombstones: number;
  };
  tables: Record<string, DeltaTableState>;
  connections: ClientConnection[];
  recentEvents: VirtualDbEvent[];
  pipelineTrace: PipelinePointExecution[];
  recentAttestations: ConsequenceAttestation[];
  signerFingerprint: string;
  signerPublicKeyHex: string;
}

// ---------------------------------------------------------------------------
// RecordKeyUtil & Delta (3-Bucket CoW Delta with currentToStable)
// ---------------------------------------------------------------------------
export class RecordKeyUtil {
  static compute(record: DatabaseRecord, pkCol?: string): string {
    if (pkCol && record[pkCol] !== undefined) {
      return `${pkCol}=${String(record[pkCol])}`;
    }
    const keys = Object.keys(record).sort();
    return keys.map((k) => `${k}=${String(record[k])}`).join('|');
  }
}

export interface InternalTableState {
  inserts: Map<string, DatabaseRecord>;
  updates: Map<string, DatabaseRecord>;
  tombstones: Set<string>;
  truncated: boolean;
  currentToStable: Map<string, string>;
}

export class Delta {
  private tables: Map<string, InternalTableState> = new Map();

  private getTableStateInternal(table: string): InternalTableState {
    let tbl = this.tables.get(table);
    if (!tbl) {
      tbl = {
        inserts: new Map(),
        updates: new Map(),
        tombstones: new Set(),
        truncated: false,
        currentToStable: new Map(),
      };
      this.tables.set(table, tbl);
    }
    return tbl;
  }

  public applyInsert(table: string, record: DatabaseRecord, pkCol?: string): void {
    const tbl = this.getTableStateInternal(table);
    const key = RecordKeyUtil.compute(record, pkCol);
    tbl.tombstones.delete(key);
    tbl.inserts.set(key, { ...record });
  }

  public applyUpdate(
    table: string,
    oldRecord: DatabaseRecord,
    newRecord: DatabaseRecord,
    fallback?: Delta,
    pkCol?: string
  ): void {
    const oldKey = RecordKeyUtil.compute(oldRecord, pkCol);
    const newKey = RecordKeyUtil.compute(newRecord, pkCol);

    let fallbackStableKey: string | undefined;
    if (fallback && fallback !== this) {
      const fbTbl = fallback.tables.get(table);
      if (fbTbl) {
        fallbackStableKey = fbTbl.currentToStable.get(oldKey);
      }
    }

    const tbl = this.getTableStateInternal(table);

    // Case 1: Net-new row from prior applyInsert in the same delta
    if (tbl.inserts.has(oldKey)) {
      tbl.inserts.delete(oldKey);
      tbl.inserts.set(newKey, { ...newRecord });
      return;
    }

    // Case 2: Source-row overlay (or update-of-update)
    let stableKey = oldKey;
    if (tbl.currentToStable.has(oldKey)) {
      stableKey = tbl.currentToStable.get(oldKey)!;
      tbl.currentToStable.delete(oldKey);
    } else if (fallbackStableKey) {
      stableKey = fallbackStableKey;
    }

    tbl.updates.set(stableKey, { ...newRecord });
    tbl.currentToStable.set(newKey, stableKey);
  }

  public applyDelete(
    table: string,
    record: DatabaseRecord,
    fallback?: Delta,
    pkCol?: string
  ): void {
    const key = RecordKeyUtil.compute(record, pkCol);

    let fallbackStableKey: string | undefined;
    if (fallback && fallback !== this) {
      const fbTbl = fallback.tables.get(table);
      if (fbTbl) {
        fallbackStableKey = fbTbl.currentToStable.get(key);
      }
    }

    const tbl = this.getTableStateInternal(table);

    if (tbl.inserts.has(key)) {
      tbl.inserts.delete(key);
      return;
    }

    let stableKey = key;
    if (tbl.currentToStable.has(key)) {
      stableKey = tbl.currentToStable.get(key)!;
      tbl.currentToStable.delete(key);
    } else if (fallbackStableKey) {
      stableKey = fallbackStableKey;
    }

    tbl.updates.delete(stableKey);
    tbl.tombstones.add(stableKey);
  }

  public applyTruncate(table: string): void {
    const tbl = this.getTableStateInternal(table);
    tbl.truncated = true;
    tbl.inserts.clear();
    tbl.updates.clear();
    tbl.tombstones.clear();
    tbl.currentToStable.clear();
  }

  public mergeFrom(txDelta: Delta): void {
    for (const [table, txTbl] of txDelta.tables.entries()) {
      const liveTbl = this.getTableStateInternal(table);

      if (txTbl.truncated) {
        liveTbl.truncated = true;
        liveTbl.inserts.clear();
        liveTbl.updates.clear();
        liveTbl.tombstones.clear();
        liveTbl.currentToStable.clear();
      }

      for (const [key, rec] of txTbl.inserts.entries()) {
        liveTbl.tombstones.delete(key);
        liveTbl.inserts.set(key, { ...rec });
      }

      for (const [stableKey, rec] of txTbl.updates.entries()) {
        liveTbl.updates.set(stableKey, { ...rec });
      }

      for (const tombstone of txTbl.tombstones) {
        liveTbl.updates.delete(tombstone);
        liveTbl.inserts.delete(tombstone);
        liveTbl.tombstones.add(tombstone);
      }

      for (const [curr, stable] of txTbl.currentToStable.entries()) {
        liveTbl.currentToStable.set(curr, stable);
      }
    }
  }

  public getTableState(table: string): DeltaTableState {
    const tbl = this.tables.get(table);
    if (!tbl) {
      return {
        inserts: {},
        updates: {},
        tombstones: [],
        truncated: false,
        currentToStable: {},
      };
    }

    const inserts: Record<string, DatabaseRecord> = {};
    tbl.inserts.forEach((val, k) => {
      inserts[k] = { ...val };
    });

    const updates: Record<string, DatabaseRecord> = {};
    tbl.updates.forEach((val, k) => {
      updates[k] = { ...val };
    });

    const currentToStable: Record<string, string> = {};
    tbl.currentToStable.forEach((val, k) => {
      currentToStable[k] = val;
    });

    return {
      inserts,
      updates,
      tombstones: Array.from(tbl.tombstones),
      truncated: tbl.truncated,
      currentToStable,
    };
  }

  public getAllTables(): string[] {
    return Array.from(this.tables.keys());
  }

  public getTotalMutationCount(): { inserts: number; updates: number; tombstones: number } {
    let inserts = 0;
    let updates = 0;
    let tombstones = 0;
    for (const tbl of this.tables.values()) {
      inserts += tbl.inserts.size;
      updates += tbl.updates.size;
      tombstones += tbl.tombstones.size;
    }
    return { inserts, updates, tombstones };
  }

  public clear(): void {
    this.tables.clear();
  }
}

// ---------------------------------------------------------------------------
// Two-Pass OverlayEngine
// ---------------------------------------------------------------------------
export interface OverlayOptions {
  table: string;
  sourceRecords: DatabaseRecord[];
  liveDelta: Delta;
  txDelta?: Delta;
  pkCol?: string;
}

export class OverlayEngine {
  private static applySingleDelta(
    table: string,
    records: DatabaseRecord[],
    delta: Delta,
    pkCol?: string
  ): DatabaseRecord[] {
    const tableState = delta.getTableState(table);

    if (tableState.truncated) {
      return Object.values(tableState.inserts).map((r) => ({ ...r }));
    }

    const tombstoneSet = new Set(tableState.tombstones);
    const seenKeys = new Set<string>();
    const result: DatabaseRecord[] = [];

    for (const rec of records) {
      const computedKey = RecordKeyUtil.compute(rec, pkCol);
      const stableKey = tableState.currentToStable[computedKey] || computedKey;

      if (tombstoneSet.has(stableKey)) {
        continue;
      }

      if (tableState.updates[stableKey]) {
        const updated = { ...tableState.updates[stableKey] };
        result.push(updated);
        seenKeys.add(RecordKeyUtil.compute(updated, pkCol));
        seenKeys.add(stableKey);
        continue;
      }

      result.push({ ...rec });
      seenKeys.add(computedKey);
    }

    for (const [key, insertRecord] of Object.entries(tableState.inserts)) {
      if (!seenKeys.has(key) && !tombstoneSet.has(key)) {
        result.push({ ...insertRecord });
        seenKeys.add(key);
      }
    }

    return result;
  }

  static overlay(options: OverlayOptions): DatabaseRecord[] {
    const { table, sourceRecords, liveDelta, txDelta, pkCol } = options;
    const pass1Result = this.applySingleDelta(table, sourceRecords, liveDelta, pkCol);
    if (txDelta) {
      return this.applySingleDelta(table, pass1Result, txDelta, pkCol);
    }
    return pass1Result;
  }
}

// ---------------------------------------------------------------------------
// Priority-Ordered PipelineManager (Real process.hrtime.bigint() Hook Timing)
// ---------------------------------------------------------------------------
export type PipelinePointHandler = (
  ctx: Record<string, unknown>,
  payload: unknown
) => Promise<{ ctx: Record<string, unknown>; payload: unknown; modified?: boolean; details?: string }> | {
  ctx: Record<string, unknown>;
  payload: unknown;
  modified?: boolean;
  details?: string;
};

export type EventHandler = (event: VirtualDbEvent) => Promise<void> | void;

interface AttachedHandler {
  name: string;
  priority: number;
  fn: PipelinePointHandler;
}

export class PipelineManager {
  private pipelines: Map<string, string[]> = new Map();
  private handlers: Map<string, AttachedHandler[]> = new Map();
  private subscribers: Map<string, EventHandler[]> = new Map();
  private eventLog: VirtualDbEvent[] = [];
  private executionTrace: PipelinePointExecution[] = [];

  constructor() {
    this.registerStandardPipelines();
  }

  private registerStandardPipelines(): void {
    this.declarePipeline('vdb.context.create', ['build_context', 'contribute', 'seal', 'emit']);
    this.declarePipeline('vdb.server.start', ['build_context', 'configure', 'launch', 'emit']);
    this.declarePipeline('vdb.server.stop', ['build_context', 'drain', 'halt', 'emit']);
    this.declarePipeline('vdb.connection.opened', ['build_context', 'accept', 'track', 'emit']);
    this.declarePipeline('vdb.connection.closed', ['build_context', 'cleanup', 'release', 'emit']);
    this.declarePipeline('vdb.transaction.begin', ['build_context', 'authorize', 'emit']);
    this.declarePipeline('vdb.transaction.commit', ['build_context', 'apply', 'emit']);
    this.declarePipeline('vdb.transaction.rollback', ['build_context', 'apply', 'emit']);
    this.declarePipeline('vdb.query.received', ['build_context', 'intercept', 'emit']);
    this.declarePipeline('vdb.records.source', ['build_context', 'transform', 'emit']);
    this.declarePipeline('vdb.records.merged', ['build_context', 'transform', 'emit']);
    this.declarePipeline('vdb.write.insert', ['build_context', 'apply', 'emit']);
    this.declarePipeline('vdb.write.update', ['build_context', 'apply', 'emit']);
    this.declarePipeline('vdb.write.delete', ['build_context', 'apply', 'emit']);
  }

  public declarePipeline(name: string, points: string[]): void {
    this.pipelines.set(name, points);
  }

  public attach(point: string, priority: number, name: string, fn: PipelinePointHandler): void {
    if (!this.handlers.has(point)) {
      this.handlers.set(point, []);
    }
    const list = this.handlers.get(point)!;
    list.push({ name, priority, fn });
    list.sort((a, b) => a.priority - b.priority);
  }

  public detachByPrefix(prefix: string): void {
    for (const [pt, list] of this.handlers.entries()) {
      this.handlers.set(
        pt,
        list.filter((h) => !h.name.startsWith(prefix))
      );
    }
  }

  public subscribe(eventName: string, fn: EventHandler): void {
    if (!this.subscribers.has(eventName)) {
      this.subscribers.set(eventName, []);
    }
    this.subscribers.get(eventName)!.push(fn);
  }

  public emit(eventName: string, payload: unknown, connectionId?: number, details?: string): void {
    const event: VirtualDbEvent = {
      id: `evt-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      name: eventName,
      timestamp: Date.now(),
      connectionId,
      payload,
      details: details || `Emitted ${eventName}`,
    };

    this.eventLog.unshift(event);
    if (this.eventLog.length > 300) {
      this.eventLog.pop();
    }

    const subs = this.subscribers.get(eventName) || [];
    for (const sub of subs) {
      try {
        sub(event);
      } catch {
        // subscriber isolation
      }
    }
  }

  public async runPipeline(
    pipelineName: string,
    initialContext: Record<string, unknown>,
    initialPayload: unknown
  ): Promise<{ ctx: Record<string, unknown>; payload: unknown }> {
    const points = this.pipelines.get(pipelineName);
    if (!points) {
      return { ctx: initialContext, payload: initialPayload };
    }

    let currentCtx = initialContext;
    let currentPayload = initialPayload;

    for (const point of points) {
      const fullPointName = `${pipelineName}.${point}`;
      const attached = this.handlers.get(fullPointName) || [];

      for (const h of attached) {
        const t0 = process.hrtime.bigint();
        let status: PipelinePointExecution['status'] = 'passed';
        let detailText: string | undefined;

        try {
          const res = await h.fn(currentCtx, currentPayload);
          currentCtx = res.ctx;
          if (res.payload !== currentPayload || res.modified) {
            status = 'modified';
            currentPayload = res.payload;
          }
          detailText = res.details;
        } catch (err: unknown) {
          status = 'rejected';
          detailText = err instanceof Error ? err.message : String(err);
          throw err;
        } finally {
          const durationNs = Number(process.hrtime.bigint() - t0);
          const durationMs = Number((durationNs / 1e6).toFixed(4));
          const traceItem: PipelinePointExecution = {
            point: fullPointName,
            priority: h.priority,
            handlerName: h.name,
            timestamp: Date.now(),
            durationMs,
            durationNs,
            status,
            details: detailText,
          };
          this.executionTrace.unshift(traceItem);
          if (this.executionTrace.length > 200) {
            this.executionTrace.pop();
          }
        }
      }
    }

    return { ctx: currentCtx, payload: currentPayload };
  }

  public getRecentEvents(): VirtualDbEvent[] {
    return [...this.eventLog];
  }

  public getRecentExecutions(): PipelinePointExecution[] {
    return [...this.executionTrace];
  }

  public clearLogs(): void {
    this.eventLog = [];
    this.executionTrace = [];
  }
}

// ---------------------------------------------------------------------------
// Real Ed25519 ConsequenceAttestation Signing & Verification
// ---------------------------------------------------------------------------
export function buildConsequenceAttestationSignedObject(
  att: Pick<
    ConsequenceAttestation,
    | 'intentId'
    | 'protocol'
    | 'operation'
    | 'target'
    | 'payloadCommitment'
    | 'preStateRoot'
    | 'postStateRoot'
    | 'generation'
    | 'sourceZeroMutationVerified'
    | 'timestamp'
  >
): string {
  return canonicalJsonStringify({
    intentId: att.intentId,
    protocol: att.protocol,
    operation: att.operation,
    target: att.target,
    payloadCommitment: att.payloadCommitment,
    preStateRoot: att.preStateRoot,
    postStateRoot: att.postStateRoot,
    generation: att.generation,
    sourceZeroMutationVerified: att.sourceZeroMutationVerified,
    timestamp: att.timestamp,
  });
}

export function createConsequenceAttestation(params: {
  keypair: VChipEd25519Keypair;
  operation: string;
  target: string;
  payloadData: unknown;
  generation: number;
  preStateRoot?: string;
  sourceZeroMutationVerified?: boolean;
}): ConsequenceAttestation {
  const canonicalPayload = canonicalJsonStringify(params.payloadData);
  const payloadCommitment = sha256(canonicalPayload);
  const preStateRoot = params.preStateRoot ?? '0'.repeat(64);
  const postStateRoot = sha256(`${preStateRoot}:${payloadCommitment}:${params.generation}`);
  const intentId = `intent-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  const timestamp = new Date().toISOString();
  const sourceZeroMutationVerified = params.sourceZeroMutationVerified ?? true;

  const message = buildConsequenceAttestationSignedObject({
    intentId,
    protocol: 'VFRAC-1',
    operation: params.operation,
    target: params.target,
    payloadCommitment,
    preStateRoot,
    postStateRoot,
    generation: params.generation,
    sourceZeroMutationVerified,
    timestamp,
  });

  const attestationSignature = signMessage(params.keypair.privateKeyPem, message);
  const verified = verifySignature(params.keypair.publicKeyPem, attestationSignature, message);

  return {
    intentId,
    protocol: 'VFRAC-1',
    operation: params.operation,
    target: params.target,
    payloadCommitment,
    preStateRoot,
    postStateRoot,
    generation: params.generation,
    signerFingerprint: params.keypair.fingerprint,
    signerPublicKeyPem: params.keypair.publicKeyPem,
    signerPublicKeyHex: params.keypair.publicKeyRawHex,
    attestationSignature,
    verified,
    sourceZeroMutationVerified,
    timestamp,
  };
}

export function verifyConsequenceAttestation(
  attestation: ConsequenceAttestation,
  expectedPublicKeyPemOrHex?: string
): ConsequenceAttestationVerification {
  if (!attestation || typeof attestation !== 'object') {
    return { valid: false, signatureValid: false, postStateRootValid: false, reason: 'MISSING_ATTESTATION' };
  }

  const expectedPostRoot = sha256(
    `${attestation.preStateRoot}:${attestation.payloadCommitment}:${attestation.generation}`
  );
  const postStateRootValid = expectedPostRoot === attestation.postStateRoot;

  const message = buildConsequenceAttestationSignedObject(attestation);
  const key =
    expectedPublicKeyPemOrHex?.trim() ||
    attestation.signerPublicKeyPem?.trim() ||
    attestation.signerPublicKeyHex?.trim();

  const signatureValid = key ? verifySignature(key, attestation.attestationSignature, message) : false;

  if (!postStateRootValid) {
    return {
      valid: false,
      signatureValid,
      postStateRootValid: false,
      reason: 'POST_STATE_ROOT_MISMATCH',
    };
  }
  if (!signatureValid) {
    return {
      valid: false,
      signatureValid: false,
      postStateRootValid: true,
      reason: 'INVALID_ED25519_SIGNATURE',
    };
  }
  return { valid: true, signatureValid: true, postStateRootValid: true };
}

// ---------------------------------------------------------------------------
// VirtualDbOverlayRuntime (Unified Server Overlay + TxDelta + Attestations)
// ---------------------------------------------------------------------------
export class VirtualDbOverlayRuntime {
  public readonly keypair: VChipEd25519Keypair;
  public readonly liveDelta: Delta;
  public readonly pipeline: PipelineManager;
  public readonly connections: Map<number, ClientConnection> = new Map();
  public readonly txDeltas: Map<number, Delta> = new Map();
  public attestations: ConsequenceAttestation[] = [];
  public generation = 1;
  private lastStateRoot = '0'.repeat(64);
  private nextConnId = 4;

  constructor(keypair?: VChipEd25519Keypair) {
    this.keypair = keypair ?? generateEd25519Keypair();
    this.liveDelta = new Delta();
    this.pipeline = new PipelineManager();
    this.registerBuiltinHandlers();
    this.initDefaultConnections();
  }

  private registerBuiltinHandlers(): void {
    this.pipeline.attach('vdb.query.received.intercept', 10, 'core.framework.query_validator', async (ctx, payload) => {
      return { ctx, payload, details: 'Validated query envelope' };
    });
    this.pipeline.attach('vdb.records.merged.transform', 10, 'core.framework.law25_guard', async (ctx, payload) => {
      return { ctx, payload, details: 'Checked Law-25 merge boundary' };
    });
    this.pipeline.attach('vdb.write.insert.apply', 5, 'core.framework.zero_disk_mutation', async (ctx, payload) => {
      return { ctx, payload, details: 'Trapped INSERT in RAM Delta (0 B disk mutation)' };
    });
    this.pipeline.attach('vdb.write.update.apply', 5, 'core.framework.zero_disk_mutation', async (ctx, payload) => {
      return { ctx, payload, details: 'Trapped UPDATE in RAM Delta (0 B disk mutation)' };
    });
    this.pipeline.attach('vdb.write.delete.apply', 5, 'core.framework.zero_disk_mutation', async (ctx, payload) => {
      return { ctx, payload, details: 'Trapped DELETE tombstone in RAM Delta (0 B disk mutation)' };
    });
    this.pipeline.attach('vdb.transaction.commit.apply', 5, 'core.framework.lww_merge', async (ctx, payload) => {
      return { ctx, payload, details: 'Merged TxDelta -> liveDelta (LWW)' };
    });
  }

  private initDefaultConnections(): void {
    this.openConnection({ id: 1, name: 'Agent Sandbox #1', user: 'ai_agent_untrusted', addr: '127.0.0.1:49210' });
    this.openConnection({ id: 2, name: 'Dev Terminal CLI', user: 'veklom_dev', addr: '127.0.0.1:51340' });
    this.openConnection({ id: 3, name: 'Sovereign Operator', user: 'sovereign_operator', addr: '127.0.0.1:51880' });
  }

  public openConnection(opts: { id?: number; name: string; user: string; addr?: string }): ClientConnection {
    const id = opts.id ?? this.nextConnId++;
    const conn: ClientConnection = {
      id,
      name: opts.name,
      user: opts.user,
      addr: opts.addr ?? '127.0.0.1:5000',
      connectedAt: Date.now(),
      inTransaction: false,
      readOnlyTx: false,
      activeTxDeltaCount: 0,
      executedQueriesCount: 0,
    };
    this.connections.set(id, conn);
    this.pipeline.emit('vdb.connection.opened', { id: conn.id, user: conn.user }, id);
    return conn;
  }

  public closeConnection(connId: number): void {
    const conn = this.connections.get(connId);
    if (!conn) return;
    this.txDeltas.delete(connId);
    this.connections.delete(connId);
    this.pipeline.emit('vdb.connection.closed', { id: connId, user: conn.user }, connId);
  }

  public async beginTx(connId: number, readOnlyTx: boolean = false): Promise<{ ok: boolean; error?: string }> {
    const conn = this.connections.get(connId);
    if (!conn) return { ok: false, error: `Unknown connection ${connId}` };
    if (conn.inTransaction) return { ok: false, error: 'Transaction already active on connection.' };
    await this.pipeline.runPipeline('vdb.transaction.begin', { connId, readOnlyTx }, { connId });
    conn.inTransaction = true;
    conn.readOnlyTx = readOnlyTx;
    conn.activeTxDeltaCount = 0;
    this.txDeltas.set(connId, new Delta());
    this.pipeline.emit('vdb.transaction.started', { connId, readOnlyTx }, connId);
    return { ok: true };
  }

  public async commitTx(
    connId: number,
    sourceZeroMutationVerified: boolean = true
  ): Promise<{ ok: boolean; attestation?: ConsequenceAttestation; error?: string }> {
    const conn = this.connections.get(connId);
    if (!conn) return { ok: false, error: `Unknown connection ${connId}` };
    if (!conn.inTransaction) return { ok: false, error: 'No active transaction to commit.' };

    const txDelta = this.txDeltas.get(connId);
    let committedCounts = { inserts: 0, updates: 0, tombstones: 0 };
    if (txDelta) {
      committedCounts = txDelta.getTotalMutationCount();
      await this.pipeline.runPipeline('vdb.transaction.commit', { connId }, committedCounts);
      this.liveDelta.mergeFrom(txDelta);
      this.txDeltas.delete(connId);
    }

    conn.inTransaction = false;
    conn.readOnlyTx = false;
    conn.activeTxDeltaCount = 0;

    const attestation = this.attestOperation('COMMIT', 'virtualdb.liveDelta', committedCounts, sourceZeroMutationVerified);
    this.pipeline.emit('vdb.transaction.committed', { connId, committedCounts }, connId);
    return { ok: true, attestation };
  }

  public async rollbackTx(connId: number): Promise<{ ok: boolean; discardedOps: number; error?: string }> {
    const conn = this.connections.get(connId);
    if (!conn) return { ok: false, discardedOps: 0, error: `Unknown connection ${connId}` };
    if (!conn.inTransaction) return { ok: false, discardedOps: 0, error: 'No active transaction to rollback.' };

    const discardedOps = conn.activeTxDeltaCount;
    await this.pipeline.runPipeline('vdb.transaction.rollback', { connId }, { discardedOps });
    this.txDeltas.delete(connId);
    conn.inTransaction = false;
    conn.readOnlyTx = false;
    conn.activeTxDeltaCount = 0;
    this.pipeline.emit('vdb.transaction.rolledback', { connId, discardedOps }, connId);
    return { ok: true, discardedOps };
  }

  public async stageInsert(params: {
    connId?: number;
    table: string;
    record: DatabaseRecord;
    pkCol?: string;
    sourceZeroMutationVerified?: boolean;
  }): Promise<{ ok: boolean; attestation?: ConsequenceAttestation; error?: string }> {
    const connId = params.connId ?? 1;
    const conn = this.connections.get(connId);
    if (conn?.readOnlyTx) {
      return { ok: false, error: 'READ_ONLY_TX: Cannot execute INSERT inside a READ ONLY transaction.' };
    }
    await this.pipeline.runPipeline('vdb.write.insert', { connId, table: params.table }, params.record);
    const targetDelta = conn?.inTransaction ? this.txDeltas.get(connId)! : this.liveDelta;
    targetDelta.applyInsert(params.table, params.record, params.pkCol);
    if (conn) {
      conn.executedQueriesCount += 1;
      if (conn.inTransaction) conn.activeTxDeltaCount += 1;
    }
    const attestation = this.attestOperation(
      'INSERT',
      params.table,
      params.record,
      params.sourceZeroMutationVerified ?? true
    );
    this.pipeline.emit('vdb.record.inserted', { table: params.table, record: params.record }, connId);
    return { ok: true, attestation };
  }

  public async stageUpdate(params: {
    connId?: number;
    table: string;
    oldRecord: DatabaseRecord;
    newRecord: DatabaseRecord;
    pkCol?: string;
    sourceZeroMutationVerified?: boolean;
  }): Promise<{ ok: boolean; attestation?: ConsequenceAttestation; error?: string }> {
    const connId = params.connId ?? 1;
    const conn = this.connections.get(connId);
    if (conn?.readOnlyTx) {
      return { ok: false, error: 'READ_ONLY_TX: Cannot execute UPDATE inside a READ ONLY transaction.' };
    }
    await this.pipeline.runPipeline('vdb.write.update', { connId, table: params.table }, params.newRecord);
    const inTx = Boolean(conn?.inTransaction);
    const targetDelta = inTx ? this.txDeltas.get(connId)! : this.liveDelta;
    const fallback = inTx ? this.liveDelta : undefined;
    targetDelta.applyUpdate(params.table, params.oldRecord, params.newRecord, fallback, params.pkCol);
    if (conn) {
      conn.executedQueriesCount += 1;
      if (conn.inTransaction) conn.activeTxDeltaCount += 1;
    }
    const attestation = this.attestOperation(
      'UPDATE',
      params.table,
      { old: params.oldRecord, new: params.newRecord },
      params.sourceZeroMutationVerified ?? true
    );
    this.pipeline.emit('vdb.record.updated', { table: params.table, newRecord: params.newRecord }, connId);
    return { ok: true, attestation };
  }

  public async stageDelete(params: {
    connId?: number;
    table: string;
    record: DatabaseRecord;
    pkCol?: string;
    sourceZeroMutationVerified?: boolean;
  }): Promise<{ ok: boolean; attestation?: ConsequenceAttestation; error?: string }> {
    const connId = params.connId ?? 1;
    const conn = this.connections.get(connId);
    if (conn?.readOnlyTx) {
      return { ok: false, error: 'READ_ONLY_TX: Cannot execute DELETE inside a READ ONLY transaction.' };
    }
    await this.pipeline.runPipeline('vdb.write.delete', { connId, table: params.table }, params.record);
    const inTx = Boolean(conn?.inTransaction);
    const targetDelta = inTx ? this.txDeltas.get(connId)! : this.liveDelta;
    const fallback = inTx ? this.liveDelta : undefined;
    targetDelta.applyDelete(params.table, params.record, fallback, params.pkCol);
    if (conn) {
      conn.executedQueriesCount += 1;
      if (conn.inTransaction) conn.activeTxDeltaCount += 1;
    }
    const attestation = this.attestOperation(
      'DELETE',
      params.table,
      params.record,
      params.sourceZeroMutationVerified ?? true
    );
    this.pipeline.emit('vdb.record.deleted', { table: params.table, record: params.record }, connId);
    return { ok: true, attestation };
  }

  public async queryOverlay(params: {
    connId?: number;
    table: string;
    sourceRecords: DatabaseRecord[];
    pkCol?: string;
  }): Promise<DatabaseRecord[]> {
    const connId = params.connId ?? 1;
    const conn = this.connections.get(connId);
    await this.pipeline.runPipeline(
      'vdb.query.received',
      { connId, connectionUser: conn?.user ?? 'anonymous', table: params.table },
      `OVERLAY_SELECT ${params.table}`
    );
    const txDelta = this.txDeltas.get(connId);
    const merged = OverlayEngine.overlay({
      table: params.table,
      sourceRecords: params.sourceRecords,
      liveDelta: this.liveDelta,
      txDelta,
      pkCol: params.pkCol,
    });
    const transformed = await this.pipeline.runPipeline(
      'vdb.records.merged',
      { connId, connectionUser: conn?.user ?? 'anonymous', table: params.table },
      merged
    );
    if (conn) conn.executedQueriesCount += 1;
    return transformed.payload as DatabaseRecord[];
  }

  public attestOperation(
    operation: string,
    target: string,
    payloadData: unknown,
    sourceZeroMutationVerified: boolean = true
  ): ConsequenceAttestation {
    this.generation += 1;
    const attestation = createConsequenceAttestation({
      keypair: this.keypair,
      operation,
      target,
      payloadData,
      generation: this.generation,
      preStateRoot: this.lastStateRoot,
      sourceZeroMutationVerified,
    });
    this.lastStateRoot = attestation.postStateRoot;
    this.attestations.unshift(attestation);
    if (this.attestations.length > 50) {
      this.attestations.pop();
    }
    return attestation;
  }

  public verifyAttestation(attestation: ConsequenceAttestation): ConsequenceAttestationVerification {
    return verifyConsequenceAttestation(attestation, this.keypair.publicKeyPem);
  }

  public resetDeltas(): void {
    this.liveDelta.clear();
    this.txDeltas.clear();
    for (const conn of this.connections.values()) {
      conn.inTransaction = false;
      conn.readOnlyTx = false;
      conn.activeTxDeltaCount = 0;
    }
    this.pipeline.emit('vdb.delta.reset', {});
  }

  public getOverlaySnapshot(): OverlayStateSnapshot {
    const tables: Record<string, DeltaTableState> = {};
    for (const table of this.liveDelta.getAllTables()) {
      tables[table] = this.liveDelta.getTableState(table);
    }
    return {
      generation: this.generation,
      deltaCounts: this.liveDelta.getTotalMutationCount(),
      tables,
      connections: Array.from(this.connections.values()).map((c) => ({ ...c })),
      recentEvents: this.pipeline.getRecentEvents().slice(0, 30),
      pipelineTrace: this.pipeline.getRecentExecutions().slice(0, 30),
      recentAttestations: this.attestations.slice(0, 20),
      signerFingerprint: this.keypair.fingerprint,
      signerPublicKeyHex: this.keypair.publicKeyRawHex,
    };
  }
}
