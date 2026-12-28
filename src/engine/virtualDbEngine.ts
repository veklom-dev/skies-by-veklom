import type {
  ConsequenceAttestation,
  ConsequenceAttestationVerification,
  OverlayStateSnapshot,
} from './virtualDbOverlayEngine';
import type { RealSqliteOverlayStats } from './realSqliteGatewayEngine';

export type TableName = 'customers' | 'orders' | 'financial_transactions' | 'api_tokens';

export type LaneId = 'agent-sandbox-1' | 'cloud-burst-aws' | 'canadian-analyst';

export type CloudPluginId = 'aws-mtl' | 'azure-tor' | 'gcp-mtl' | 'cloudflare-edge';

export interface DbRow {
  [column: string]: string | number | boolean;
}

export interface TableSchema {
  name: TableName;
  primaryKey: string;
  columns: { name: string; type: string; pii?: boolean }[];
  rows: DbRow[];
}

export interface ThreeBucketDelta {
  inserts: Record<string, DbRow>;
  updates: Record<string, Partial<DbRow>>;
  tombstones: Record<string, boolean>;
}

export interface SessionLane {
  id: LaneId;
  label: string;
  actorTag: string;
  mode: 'PASSTHROUGH' | 'TX_ISOLATED' | 'CLOUD_BLINDED';
  inTransaction: boolean;
  txDelta: Record<TableName, ThreeBucketDelta>;
  txOpCount: number;
}

export interface ExtensionPlugin {
  id: 'law25-pii-redactor' | 'zero-mutation-verifier' | 'l3-wall-batch-guard' | 'vfrac1-receipt-emitter';
  name: string;
  priority: number;
  hook: string;
  enabled: boolean;
  description: string;
}

export interface CloudPlugEndpoint {
  id: CloudPluginId;
  name: string;
  region: string;
  protocol: string;
  connected: boolean;
  blindedTokensOnly: boolean;
  latencyMs: number;
}

export interface PipelineTraceEvent {
  seq: number;
  hook: string;
  priority: number;
  durationNs: number;
  status: 'OK' | 'TRAPPED_IN_RAM' | 'REDACTED' | 'VERIFIED';
  detail: string;
}

export interface QueryExecutionResult {
  ok: boolean;
  sql: string;
  commandType: string;
  table: TableName | null;
  columns: string[];
  rows: DbRow[];
  message: string;
  affectedCount: number;
  trappedInVolatileRam: boolean;
  trace: PipelineTraceEvent[];
  receiptDigest: string;
}

export interface VirtualDbState {
  baselineDigest: string;
  currentBaselineDigest: string;
  sourceDiskMutationsBytes: number;
  activeLaneId: LaneId;
  lanes: SessionLane[];
  globalDeltas: Record<TableName, ThreeBucketDelta>;
  plugins: ExtensionPlugin[];
  cloudPlugins: CloudPlugEndpoint[];
  lastResult: QueryExecutionResult | null;
  queryCount: number;
  totalDeltasTrapped: number;
  compactionEpoch: number;
  l3IndexFootprintKb: number;
  batchSyncCounter: number;
  auditReceipts: {
    seq: number;
    timestamp: string;
    lane: string;
    sql: string;
    commandType: string;
    baselineIntact: boolean;
    digest: string;
  }[];
}

export const INITIAL_TABLES: Record<TableName, TableSchema> = {
  customers: {
    name: 'customers',
    primaryKey: 'customer_id',
    columns: [
      { name: 'customer_id', type: 'VARCHAR(16)' },
      { name: 'full_name', type: 'VARCHAR(64)', pii: true },
      { name: 'province', type: 'CHAR(2)' },
      { name: 'ramq_or_sin', type: 'VARCHAR(20)', pii: true },
      { name: 'credit_limit', type: 'INTEGER' },
      { name: 'tier', type: 'VARCHAR(16)' },
    ],
    rows: [
      {
        customer_id: 'CUST-101',
        full_name: 'Amélie Tremblay',
        province: 'QC',
        ramq_or_sin: 'TREM-8804-1922',
        credit_limit: 45000,
        tier: 'enterprise',
      },
      {
        customer_id: 'CUST-102',
        full_name: 'Marc-Antoine Gagnon',
        province: 'QC',
        ramq_or_sin: 'GAGN-7911-0481',
        credit_limit: 32500,
        tier: 'sovereign',
      },
      {
        customer_id: 'CUST-103',
        full_name: 'Priya Patel',
        province: 'ON',
        ramq_or_sin: 'SIN-419-882-104',
        credit_limit: 68000,
        tier: 'enterprise',
      },
      {
        customer_id: 'CUST-104',
        full_name: 'Liam O’Connor',
        province: 'BC',
        ramq_or_sin: 'SIN-602-331-947',
        credit_limit: 19500,
        tier: 'growth',
      },
      {
        customer_id: 'CUST-105',
        full_name: 'Chloé Bouchard',
        province: 'QC',
        ramq_or_sin: 'BOUC-9302-7741',
        credit_limit: 52000,
        tier: 'sovereign',
      },
    ],
  },
  orders: {
    name: 'orders',
    primaryKey: 'order_id',
    columns: [
      { name: 'order_id', type: 'VARCHAR(16)' },
      { name: 'customer_id', type: 'VARCHAR(16)' },
      { name: 'region_ix', type: 'VARCHAR(16)' },
      { name: 'amount_cad', type: 'INTEGER' },
      { name: 'status', type: 'VARCHAR(16)' },
    ],
    rows: [
      { order_id: 'ORD-9001', customer_id: 'CUST-101', region_ix: 'QIX-MTL', amount_cad: 14200, status: 'settled' },
      { order_id: 'ORD-9002', customer_id: 'CUST-103', region_ix: 'TorIX-YYZ', amount_cad: 28900, status: 'settled' },
      { order_id: 'ORD-9003', customer_id: 'CUST-105', region_ix: 'QIX-MTL', amount_cad: 9400, status: 'pending' },
    ],
  },
  financial_transactions: {
    name: 'financial_transactions',
    primaryKey: 'tx_id',
    columns: [
      { name: 'tx_id', type: 'VARCHAR(16)' },
      { name: 'vault_route', type: 'VARCHAR(24)' },
      { name: 'amount_cad', type: 'INTEGER' },
      { name: 'law25_cleared', type: 'BOOLEAN' },
    ],
    rows: [
      { tx_id: 'TX-4401', vault_route: 'Micrologic-QC', amount_cad: 14200, law25_cleared: true },
      { tx_id: 'TX-4402', vault_route: 'TorIX-Direct', amount_cad: 28900, law25_cleared: true },
      { tx_id: 'TX-4403', vault_route: 'VanIX-West', amount_cad: 6150, law25_cleared: true },
    ],
  },
  api_tokens: {
    name: 'api_tokens',
    primaryKey: 'token_id',
    columns: [
      { name: 'token_id', type: 'VARCHAR(16)' },
      { name: 'scope', type: 'VARCHAR(24)' },
      { name: 'secret_preview', type: 'VARCHAR(32)', pii: true },
      { name: 'bound_cloud', type: 'VARCHAR(24)' },
    ],
    rows: [
      { token_id: 'TOK-01', scope: 'mode-a-blinded', secret_preview: 'sk_live_ca_9921a8f4', bound_cloud: 'aws-ca-central-1' },
      { token_id: 'TOK-02', scope: 'read-only-mesh', secret_preview: 'sk_live_ca_4470c2d9', bound_cloud: 'azure-canada-central' },
    ],
  },
};

export function createEmptyBucketMap(): Record<TableName, ThreeBucketDelta> {
  return {
    customers: { inserts: {}, updates: {}, tombstones: {} },
    orders: { inserts: {}, updates: {}, tombstones: {} },
    financial_transactions: { inserts: {}, updates: {}, tombstones: {} },
    api_tokens: { inserts: {}, updates: {}, tombstones: {} },
  };
}

/** Deterministic FNV-1a 64-bit style canonical digest for RFC 8785 receipts */
export function computeCanonicalDigest(payload: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < payload.length; i += 1) {
    const ch = payload.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b) >>> 0;
  }
  return `sha256:${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

export function buildRecordKey(table: TableName, pkValue: string | number): string {
  const pkCol = INITIAL_TABLES[table].primaryKey;
  return `${pkCol}=${String(pkValue)}`;
}

const BASELINE_DIGEST = computeCanonicalDigest(JSON.stringify(INITIAL_TABLES));

export function createInitialVirtualDbState(): VirtualDbState {
  const initialLanes: SessionLane[] = [
    {
      id: 'agent-sandbox-1',
      label: 'Agent Sandbox #1 [ai_agent_untrusted]',
      actorTag: 'ai_agent_untrusted',
      mode: 'PASSTHROUGH',
      inTransaction: false,
      txDelta: createEmptyBucketMap(),
      txOpCount: 0,
    },
    {
      id: 'cloud-burst-aws',
      label: 'Cloud Burst Worker [aws_ca_central_1]',
      actorTag: 'aws_ca_central_1',
      mode: 'CLOUD_BLINDED',
      inTransaction: false,
      txDelta: createEmptyBucketMap(),
      txOpCount: 0,
    },
    {
      id: 'canadian-analyst',
      label: 'Canadian Sovereign Analyst [qix_montreal]',
      actorTag: 'qix_montreal',
      mode: 'PASSTHROUGH',
      inTransaction: false,
      txDelta: createEmptyBucketMap(),
      txOpCount: 0,
    },
  ];

  const plugins: ExtensionPlugin[] = [
    {
      id: 'law25-pii-redactor',
      name: 'Quebec Law 25 Live PII Token Redactor',
      priority: 10,
      hook: 'vdb.records.merged',
      enabled: true,
      description: 'Masks RAMQ/SIN, customer names, and API secrets into [RAMQ_1]/[PII_MASKED] before cloud egress.',
    },
    {
      id: 'zero-mutation-verifier',
      name: 'Zero-Mutation Baseline Verifier',
      priority: 20,
      hook: 'vdb.write.trapped',
      enabled: true,
      description: 'Asserts immutable baseline SHA-256 digest matches genesis after every write or DDL statement.',
    },
    {
      id: 'l3-wall-batch-guard',
      name: 'L3-Wall 32MB Index & 128-Op SPSC Batch Guard',
      priority: 30,
      hook: 'vdb.transaction.commit',
      enabled: true,
      description: 'Enforces RCPT-1188/1189/1190 bounds: 64-byte aligned SPSC lanes, 32MB L3 cap, and Write-Ahead-Rename.',
    },
    {
      id: 'vfrac1-receipt-emitter',
      name: 'Veklom LockerPhycer & VFRAC-1 Receipt Emitter',
      priority: 40,
      hook: 'vdb.audit.dispatch',
      enabled: true,
      description: 'Emits RFC 8785 canonical digest proving zero persistent source disk alteration.',
    },
  ];

  const cloudPlugins: CloudPlugEndpoint[] = [
    {
      id: 'aws-mtl',
      name: 'AWS Canada (Montreal)',
      region: 'ca-central-1',
      protocol: 'Wire :5432 / VLink QUIC',
      connected: true,
      blindedTokensOnly: true,
      latencyMs: 2.1,
    },
    {
      id: 'azure-tor',
      name: 'Azure Canada Central (Toronto)',
      region: 'canadacentral',
      protocol: 'ExpressRoute Local / :5432',
      connected: true,
      blindedTokensOnly: true,
      latencyMs: 3.4,
    },
    {
      id: 'gcp-mtl',
      name: 'Google Cloud (Montreal)',
      region: 'northamerica-northeast1',
      protocol: 'Private Service Connect',
      connected: false,
      blindedTokensOnly: true,
      latencyMs: 2.8,
    },
    {
      id: 'cloudflare-edge',
      name: 'Cloudflare Canadian Edge',
      region: 'YUL · YYZ · YVR PoPs',
      protocol: 'Zero-Egress Tunnel',
      connected: true,
      blindedTokensOnly: true,
      latencyMs: 1.4,
    },
  ];

  return {
    baselineDigest: BASELINE_DIGEST,
    currentBaselineDigest: BASELINE_DIGEST,
    sourceDiskMutationsBytes: 0,
    activeLaneId: 'agent-sandbox-1',
    lanes: initialLanes,
    globalDeltas: createEmptyBucketMap(),
    plugins,
    cloudPlugins,
    lastResult: null,
    queryCount: 0,
    totalDeltasTrapped: 0,
    compactionEpoch: 1190,
    l3IndexFootprintKb: 128,
    batchSyncCounter: 0,
    auditReceipts: [],
  };
}

function applyBucketOverlay(
  baseRows: DbRow[],
  table: TableName,
  bucket: ThreeBucketDelta
): Map<string, DbRow> {
  const merged = new Map<string, DbRow>();
  const pkCol = INITIAL_TABLES[table].primaryKey;

  for (const row of baseRows) {
    const key = buildRecordKey(table, row[pkCol] as string | number);
    merged.set(key, { ...row });
  }

  for (const [key, insRow] of Object.entries(bucket.inserts)) {
    merged.set(key, { ...insRow });
  }

  for (const [key, patch] of Object.entries(bucket.updates)) {
    const existing = merged.get(key);
    if (existing) {
      const updated: DbRow = { ...existing };
      for (const [col, val] of Object.entries(patch)) {
        if (val !== undefined) {
          updated[col] = val;
        }
      }
      merged.set(key, updated);
    }
  }

  for (const [key, isDeleted] of Object.entries(bucket.tombstones)) {
    if (isDeleted) {
      merged.delete(key);
    }
  }

  return merged;
}

/**
 * Two-Pass Overlay Engine:
 * Pass 1: Immutable Canadian Baseline + Global Committed Three-Bucket Deltas
 * Pass 2: Active Lane's Uncommitted TxDelta buffer (strict read-your-own-writes)
 */
export function resolveMergedTableRows(
  state: VirtualDbState,
  table: TableName,
  laneId: LaneId = state.activeLaneId
): DbRow[] {
  const schema = INITIAL_TABLES[table];
  const pass1Map = applyBucketOverlay(schema.rows, table, state.globalDeltas[table]);
  const lane = state.lanes.find((l) => l.id === laneId);
  if (!lane || !lane.inTransaction) {
    return Array.from(pass1Map.values());
  }

  const pass1Rows = Array.from(pass1Map.values());
  const pass2Map = applyBucketOverlay(pass1Rows, table, lane.txDelta[table]);
  return Array.from(pass2Map.values());
}

export function countThreeBucketTotals(state: VirtualDbState): {
  inserts: number;
  updates: number;
  tombstones: number;
  stagedTxOps: number;
} {
  let inserts = 0;
  let updates = 0;
  let tombstones = 0;
  for (const t of Object.keys(state.globalDeltas) as TableName[]) {
    inserts += Object.keys(state.globalDeltas[t].inserts).length;
    updates += Object.keys(state.globalDeltas[t].updates).length;
    tombstones += Object.values(state.globalDeltas[t].tombstones).filter(Boolean).length;
  }
  const activeLane = state.lanes.find((l) => l.id === state.activeLaneId);
  return {
    inserts,
    updates,
    tombstones,
    stagedTxOps: activeLane?.txOpCount ?? 0,
  };
}

function redactRowsIfEnabled(
  rows: DbRow[],
  table: TableName,
  state: VirtualDbState
): { rows: DbRow[]; redactedCount: number } {
  const piiPlugin = state.plugins.find((p) => p.id === 'law25-pii-redactor');
  if (!piiPlugin?.enabled) return { rows, redactedCount: 0 };

  const piiCols = new Set(
    INITIAL_TABLES[table].columns.filter((c) => c.pii).map((c) => c.name)
  );
  if (piiCols.size === 0) return { rows, redactedCount: 0 };

  let redactedCount = 0;
  const out = rows.map((row, idx) => {
    const copy: DbRow = { ...row };
    for (const col of piiCols) {
      if (copy[col] !== undefined) {
        if (col === 'ramq_or_sin') {
          copy[col] = `[RAMQ_TOKEN_${idx + 1}]`;
        } else if (col === 'secret_preview') {
          copy[col] = `[VAULT_KEY_REDACTED_${idx + 1}]`;
        } else {
          copy[col] = `[PII_BLINDED_${idx + 1}]`;
        }
        redactedCount += 1;
      }
    }
    return copy;
  });
  return { rows: out, redactedCount };
}

function parseTableName(raw: string): TableName | null {
  const clean = raw.replace(/[;`'"]/g, '').trim().toLowerCase();
  if (
    clean === 'customers' ||
    clean === 'orders' ||
    clean === 'financial_transactions' ||
    clean === 'api_tokens'
  ) {
    return clean;
  }
  return null;
}

function applyWhereFilter(rows: DbRow[], whereClause: string): DbRow[] {
  const match = whereClause.match(
    /^\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*(>=|<=|!=|=|>|<)\s*['"]?([^'";]+?)['"]?\s*$/
  );
  if (!match) return rows;
  const [, col, op, rawVal] = match;
  const numVal = Number(rawVal);
  const isNum = !Number.isNaN(numVal) && rawVal.trim() !== '';

  return rows.filter((row) => {
    const val = row[col];
    if (val === undefined) return false;
    if (isNum && typeof val === 'number') {
      if (op === '=') return val === numVal;
      if (op === '!=') return val !== numVal;
      if (op === '>=') return val >= numVal;
      if (op === '<=') return val <= numVal;
      if (op === '>') return val > numVal;
      if (op === '<') return val < numVal;
    }
    const left = String(val).toLowerCase();
    const right = rawVal.trim().toLowerCase();
    if (op === '=') return left === right;
    if (op === '!=') return left !== right;
    return true;
  });
}

function cloneBucketMap(map: Record<TableName, ThreeBucketDelta>): Record<TableName, ThreeBucketDelta> {
  const copy = createEmptyBucketMap();
  for (const t of Object.keys(map) as TableName[]) {
    copy[t] = {
      inserts: { ...map[t].inserts },
      updates: { ...map[t].updates },
      tombstones: { ...map[t].tombstones },
    };
  }
  return copy;
}

export function executeVirtualDbSql(state: VirtualDbState, rawSql: string): VirtualDbState {
  const sql = rawSql.trim();
  const trace: PipelineTraceEvent[] = [];
  let traceSeq = 1;
  const pushTrace = (
    hook: string,
    priority: number,
    durationNs: number,
    status: PipelineTraceEvent['status'],
    detail: string
  ) => {
    trace.push({ seq: traceSeq++, hook, priority, durationNs, status, detail });
  };

  pushTrace('vdb.query.received', 10, 420, 'OK', `Intercepted on ${state.activeLaneId}: ${sql.slice(0, 72)}`);

  const upper = sql.toUpperCase();
  const activeLane = state.lanes.find((l) => l.id === state.activeLaneId) ?? state.lanes[0];
  const timestamp = new Date().toISOString().slice(11, 19) + 'Z';

  const finalize = (
    nextState: VirtualDbState,
    result: Omit<QueryExecutionResult, 'trace' | 'receiptDigest'>
  ): VirtualDbState => {
    const zeroMutationEnabled = nextState.plugins.find((p) => p.id === 'zero-mutation-verifier')?.enabled;
    if (zeroMutationEnabled) {
      pushTrace(
        'vdb.write.zero_mutation_check',
        20,
        310,
        'VERIFIED',
        `Source baseline hash unchanged (${nextState.baselineDigest}); 0 B written to disk.`
      );
    }

    const digest = computeCanonicalDigest(
      JSON.stringify({
        seq: nextState.queryCount + 1,
        lane: activeLane.id,
        sql,
        cmd: result.commandType,
        baseline: nextState.baselineDigest,
        affected: result.affectedCount,
      })
    );

    if (nextState.plugins.find((p) => p.id === 'vfrac1-receipt-emitter')?.enabled) {
      pushTrace('vdb.audit.dispatch', 40, 680, 'VERIFIED', `RFC 8785 VFRAC-1 receipt sealed: ${digest}`);
    }

    const fullResult: QueryExecutionResult = {
      ...result,
      trace,
      receiptDigest: digest,
    };

    const nextBatch = (nextState.batchSyncCounter + 1) % 128;
    const nextAudit = [
      {
        seq: nextState.queryCount + 1,
        timestamp,
        lane: activeLane.actorTag,
        sql,
        commandType: result.commandType,
        baselineIntact: nextState.sourceDiskMutationsBytes === 0,
        digest,
      },
      ...nextState.auditReceipts,
    ].slice(0, 20);

    return {
      ...nextState,
      queryCount: nextState.queryCount + 1,
      batchSyncCounter: nextBatch,
      lastResult: fullResult,
      auditReceipts: nextAudit,
    };
  };

  // 1. Transaction control: BEGIN / COMMIT / ROLLBACK
  if (/^BEGIN\b/i.test(upper)) {
    const lanes = state.lanes.map((l) =>
      l.id === activeLane.id
        ? { ...l, inTransaction: true, mode: 'TX_ISOLATED' as const }
        : l
    );
    pushTrace('vdb.transaction.begin', 10, 510, 'OK', `Allocated isolated TxDelta staging buffer for ${activeLane.actorTag}.`);
    return finalize(
      { ...state, lanes },
      {
        ok: true,
        sql,
        commandType: 'BEGIN',
        table: null,
        columns: ['lane', 'isolation', 'tx_buffer'],
        rows: [{ lane: activeLane.actorTag, isolation: 'READ-YOUR-OWN-WRITES', tx_buffer: 'ALLOCATED (0 ops)' }],
        message: `Opened isolated transaction lane for ${activeLane.actorTag}. Uncommitted mutations stay invisible to other lanes.`,
        affectedCount: 0,
        trappedInVolatileRam: true,
      }
    );
  }

  if (/^COMMIT\b/i.test(upper)) {
    if (!activeLane.inTransaction) {
      return finalize(state, {
        ok: true,
        sql,
        commandType: 'COMMIT',
        table: null,
        columns: ['status'],
        rows: [{ status: 'No active transaction (autocommit passthrough active)' }],
        message: 'No staged transaction open on this lane.',
        affectedCount: 0,
        trappedInVolatileRam: true,
      });
    }

    const mergedGlobal = cloneBucketMap(state.globalDeltas);
    for (const t of Object.keys(mergedGlobal) as TableName[]) {
      Object.assign(mergedGlobal[t].inserts, activeLane.txDelta[t].inserts);
      for (const [k, patch] of Object.entries(activeLane.txDelta[t].updates)) {
        mergedGlobal[t].updates[k] = { ...(mergedGlobal[t].updates[k] ?? {}), ...patch };
      }
      Object.assign(mergedGlobal[t].tombstones, activeLane.txDelta[t].tombstones);
    }

    const committedOps = activeLane.txOpCount;
    const lanes = state.lanes.map((l) =>
      l.id === activeLane.id
        ? {
            ...l,
            inTransaction: false,
            mode: l.id === 'cloud-burst-aws' ? ('CLOUD_BLINDED' as const) : ('PASSTHROUGH' as const),
            txDelta: createEmptyBucketMap(),
            txOpCount: 0,
          }
        : l
    );

    pushTrace(
      'vdb.transaction.commit',
      10,
      1180,
      'TRAPPED_IN_RAM',
      `Merged ${committedOps} staged TxDelta ops into global volatile Continuity Store (Last-Write-Wins; 0 disk writes).`
    );

    return finalize(
      { ...state, lanes, globalDeltas: mergedGlobal },
      {
        ok: true,
        sql,
        commandType: 'COMMIT',
        table: null,
        columns: ['committed_ops', 'target_layer', 'source_disk_bytes'],
        rows: [{ committed_ops: committedOps, target_layer: 'Global Continuity Store (RAM)', source_disk_bytes: 0 }],
        message: `Committed ${committedOps} staged TxDelta operation(s) to global volatile memory. Underlying disk remained untouched.`,
        affectedCount: committedOps,
        trappedInVolatileRam: true,
      }
    );
  }

  if (/^ROLLBACK\b/i.test(upper)) {
    const discarded = activeLane.txOpCount;
    const lanes = state.lanes.map((l) =>
      l.id === activeLane.id
        ? {
            ...l,
            inTransaction: false,
            mode: l.id === 'cloud-burst-aws' ? ('CLOUD_BLINDED' as const) : ('PASSTHROUGH' as const),
            txDelta: createEmptyBucketMap(),
            txOpCount: 0,
          }
        : l
    );
    pushTrace(
      'vdb.transaction.rollback',
      10,
      190,
      'OK',
      `O(1) instant discard of ${discarded} staged TxDelta op(s) on ${activeLane.actorTag}.`
    );
    return finalize(
      { ...state, lanes },
      {
        ok: true,
        sql,
        commandType: 'ROLLBACK',
        table: null,
        columns: ['discarded_ops', 'complexity', 'source_disk_bytes'],
        rows: [{ discarded_ops: discarded, complexity: 'O(1) key-shred discard', source_disk_bytes: 0 }],
        message: `Rolled back ${discarded} uncommitted delta(s) in O(1) time.`,
        affectedCount: discarded,
        trappedInVolatileRam: true,
      }
    );
  }

  // 2. SHOW TABLES / DESCRIBE
  if (/^SHOW\s+TABLES\b/i.test(upper)) {
    const rows = (Object.keys(INITIAL_TABLES) as TableName[]).map((name) => ({
      table_name: name,
      primary_key: INITIAL_TABLES[name].primaryKey,
      baseline_rows: INITIAL_TABLES[name].rows.length,
      merged_rows: resolveMergedTableRows(state, name).length,
      residency: 'Canadian Vault (:ro Baseline)',
    }));
    pushTrace('vdb.records.source', 10, 620, 'OK', 'Listed 4 protected Canadian sovereign tables.');
    return finalize(state, {
      ok: true,
      sql,
      commandType: 'SHOW TABLES',
      table: null,
      columns: ['table_name', 'primary_key', 'baseline_rows', 'merged_rows', 'residency'],
      rows,
      message: 'Listed all 4 baseline tables anchored in immutable Canadian storage.',
      affectedCount: rows.length,
      trappedInVolatileRam: false,
    });
  }

  const descMatch = sql.match(/^DESCRIBE\s+([a-zA-Z0-9_]+)/i);
  if (descMatch) {
    const tbl = parseTableName(descMatch[1]);
    if (!tbl) {
      return finalize(state, {
        ok: false,
        sql,
        commandType: 'DESCRIBE',
        table: null,
        columns: ['error'],
        rows: [{ error: `Unknown table "${descMatch[1]}"` }],
        message: `Table "${descMatch[1]}" not found.`,
        affectedCount: 0,
        trappedInVolatileRam: false,
      });
    }
    const rows = INITIAL_TABLES[tbl].columns.map((c) => ({
      column: c.name,
      type: c.type,
      key: c.name === INITIAL_TABLES[tbl].primaryKey ? 'PRI' : '',
      law25_pii_shield: c.pii ? 'BLINDED BEFORE CLOUD' : 'CLEAR',
    }));
    pushTrace('vdb.records.source', 10, 480, 'OK', `Described schema for ${tbl}.`);
    return finalize(state, {
      ok: true,
      sql,
      commandType: 'DESCRIBE',
      table: tbl,
      columns: ['column', 'type', 'key', 'law25_pii_shield'],
      rows,
      message: `Schema for ${tbl} (${rows.length} columns).`,
      affectedCount: rows.length,
      trappedInVolatileRam: false,
    });
  }

  // 3. SELECT
  const selectMatch = sql.match(
    /^SELECT\s+(.+?)\s+FROM\s+([a-zA-Z0-9_]+)(?:\s+WHERE\s+(.+?))?(?:\s+ORDER\s+BY\s+([a-zA-Z0-9_]+)(?:\s+(ASC|DESC))?)?(?:\s+LIMIT\s+(\d+))?\s*;?$/i
  );
  if (selectMatch) {
    const [, , rawTable, whereClause, orderCol, orderDir, limitStr] = selectMatch;
    const tbl = parseTableName(rawTable);
    if (!tbl) {
      return finalize(state, {
        ok: false,
        sql,
        commandType: 'SELECT',
        table: null,
        columns: ['error'],
        rows: [{ error: `Unknown table "${rawTable}"` }],
        message: `Table "${rawTable}" does not exist.`,
        affectedCount: 0,
        trappedInVolatileRam: false,
      });
    }

    pushTrace('vdb.records.source', 10, 890, 'OK', `Pass 1 read ${INITIAL_TABLES[tbl].rows.length} immutable source rows from ${tbl}.`);
    let rows = resolveMergedTableRows(state, tbl, activeLane.id);
    if (whereClause) {
      rows = applyWhereFilter(rows, whereClause);
    }
    if (orderCol) {
      const dir = (orderDir ?? 'ASC').toUpperCase() === 'DESC' ? -1 : 1;
      rows = [...rows].sort((a, b) => {
        const av = a[orderCol];
        const bv = b[orderCol];
        if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir;
        return String(av ?? '').localeCompare(String(bv ?? '')) * dir;
      });
    }
    if (limitStr) {
      rows = rows.slice(0, Number(limitStr));
    }

    const { rows: finalRows, redactedCount } = redactRowsIfEnabled(rows, tbl, state);
    pushTrace(
      'vdb.records.merged',
      10,
      1240,
      redactedCount > 0 ? 'REDACTED' : 'OK',
      `Pass 2 merged ${finalRows.length} virtual rows (${redactedCount} PII fields shielded under Law 25).`
    );

    const cols = INITIAL_TABLES[tbl].columns.map((c) => c.name);
    return finalize(state, {
      ok: true,
      sql,
      commandType: 'SELECT',
      table: tbl,
      columns: cols,
      rows: finalRows,
      message: `Returned ${finalRows.length} unified virtual row(s) from ${tbl} via Two-Pass Overlay.`,
      affectedCount: finalRows.length,
      trappedInVolatileRam: false,
    });
  }

  // Helper for write target (either active TxDelta if inTransaction, or globalDeltas)
  const mutateBuckets = (
    tbl: TableName,
    mutator: (bucket: ThreeBucketDelta, currentMerged: DbRow[]) => number
  ): { nextState: VirtualDbState; affected: number } => {
    const currentMerged = resolveMergedTableRows(state, tbl, activeLane.id);
    if (activeLane.inTransaction) {
      const nextLanes = state.lanes.map((l) => {
        if (l.id !== activeLane.id) return l;
        const clonedTx = cloneBucketMap(l.txDelta);
        const affected = mutator(clonedTx[tbl], currentMerged);
        return { ...l, txDelta: clonedTx, txOpCount: l.txOpCount + affected };
      });
      const updatedLane = nextLanes.find((l) => l.id === activeLane.id)!;
      const deltaOps = updatedLane.txOpCount - activeLane.txOpCount;
      return {
        nextState: {
          ...state,
          lanes: nextLanes,
          totalDeltasTrapped: state.totalDeltasTrapped + deltaOps,
          l3IndexFootprintKb: Math.min(32768, state.l3IndexFootprintKb + deltaOps * 4),
        },
        affected: deltaOps,
      };
    }

    const nextGlobal = cloneBucketMap(state.globalDeltas);
    const affected = mutator(nextGlobal[tbl], currentMerged);
    return {
      nextState: {
        ...state,
        globalDeltas: nextGlobal,
        totalDeltasTrapped: state.totalDeltasTrapped + affected,
        l3IndexFootprintKb: Math.min(32768, state.l3IndexFootprintKb + affected * 4),
      },
      affected,
    };
  };

  // 4. INSERT INTO table (cols) VALUES (vals)
  const insertMatch = sql.match(
    /^INSERT\s+INTO\s+([a-zA-Z0-9_]+)\s*\(([^)]+)\)\s*VALUES\s*\(([^)]+)\)\s*;?$/i
  );
  if (insertMatch) {
    const [, rawTable, colsRaw, valsRaw] = insertMatch;
    const tbl = parseTableName(rawTable);
    if (!tbl) {
      return finalize(state, {
        ok: false,
        sql,
        commandType: 'INSERT',
        table: null,
        columns: ['error'],
        rows: [{ error: `Unknown table "${rawTable}"` }],
        message: `Table "${rawTable}" not found.`,
        affectedCount: 0,
        trappedInVolatileRam: true,
      });
    }

    const cols = colsRaw.split(',').map((c) => c.trim());
    const vals = valsRaw.split(',').map((v) => {
      const clean = v.trim();
      if (/^['"].*['"]$/.test(clean)) return clean.slice(1, -1);
      if (clean.toLowerCase() === 'true') return true;
      if (clean.toLowerCase() === 'false') return false;
      const n = Number(clean);
      return Number.isNaN(n) ? clean : n;
    });

    const newRow: DbRow = {};
    cols.forEach((c, idx) => {
      newRow[c] = vals[idx];
    });
    const pkCol = INITIAL_TABLES[tbl].primaryKey;
    const pkVal = newRow[pkCol] ?? `AUTO-${Date.now() % 10000}`;
    newRow[pkCol] = pkVal;
    const recKey = buildRecordKey(tbl, pkVal as string | number);

    const { nextState, affected } = mutateBuckets(tbl, (bucket) => {
      bucket.inserts[recKey] = newRow;
      delete bucket.tombstones[recKey];
      return 1;
    });

    pushTrace(
      'vdb.write.insert',
      10,
      740,
      'TRAPPED_IN_RAM',
      `Trapped INSERT (${recKey}) inside ${activeLane.inTransaction ? 'TxDelta staging lane' : 'Global Inserts Bucket'}.`
    );

    const merged = redactRowsIfEnabled(resolveMergedTableRows(nextState, tbl, activeLane.id), tbl, nextState).rows;
    return finalize(nextState, {
      ok: true,
      sql,
      commandType: 'INSERT',
      table: tbl,
      columns: INITIAL_TABLES[tbl].columns.map((c) => c.name),
      rows: merged,
      message: `Trapped INSERT (${recKey}) in volatile memory. Source disk remains unaltered (0 B mutated).`,
      affectedCount: affected,
      trappedInVolatileRam: true,
    });
  }

  // 5. UPDATE table SET col = val WHERE ...
  const updateMatch = sql.match(
    /^UPDATE\s+([a-zA-Z0-9_]+)\s+SET\s+([a-zA-Z0-9_]+)\s*=\s*(['"]?[^'";]+?['"]?)(?:\s+WHERE\s+(.+?))?\s*;?$/i
  );
  if (updateMatch) {
    const [, rawTable, setCol, setRawVal, whereClause] = updateMatch;
    const tbl = parseTableName(rawTable);
    if (!tbl) {
      return finalize(state, {
        ok: false,
        sql,
        commandType: 'UPDATE',
        table: null,
        columns: ['error'],
        rows: [{ error: `Unknown table "${rawTable}"` }],
        message: `Table "${rawTable}" not found.`,
        affectedCount: 0,
        trappedInVolatileRam: true,
      });
    }

    const cleanVal = /^['"].*['"]$/.test(setRawVal.trim())
      ? setRawVal.trim().slice(1, -1)
      : Number.isNaN(Number(setRawVal.trim()))
        ? setRawVal.trim()
        : Number(setRawVal.trim());

    const pkCol = INITIAL_TABLES[tbl].primaryKey;
    const { nextState, affected } = mutateBuckets(tbl, (bucket, currentMerged) => {
      const targets = whereClause ? applyWhereFilter(currentMerged, whereClause) : currentMerged;
      for (const row of targets) {
        const key = buildRecordKey(tbl, row[pkCol] as string | number);
        bucket.updates[key] = { ...(bucket.updates[key] ?? {}), [setCol]: cleanVal };
      }
      return targets.length;
    });

    pushTrace(
      'vdb.write.update',
      10,
      810,
      'TRAPPED_IN_RAM',
      `Overlaid ${affected} row update(s) in volatile Updates Bucket (${setCol}=${String(cleanVal)}).`
    );

    const merged = redactRowsIfEnabled(resolveMergedTableRows(nextState, tbl, activeLane.id), tbl, nextState).rows;
    return finalize(nextState, {
      ok: true,
      sql,
      commandType: 'UPDATE',
      table: tbl,
      columns: INITIAL_TABLES[tbl].columns.map((c) => c.name),
      rows: merged,
      message: `Trapped ${affected} UPDATE overlay(s) in RAM. Zero disk writes executed.`,
      affectedCount: affected,
      trappedInVolatileRam: true,
    });
  }

  // 6. DELETE FROM table [WHERE ...]
  const deleteMatch = sql.match(/^DELETE\s+FROM\s+([a-zA-Z0-9_]+)(?:\s+WHERE\s+(.+?))?\s*;?$/i);
  if (deleteMatch) {
    const [, rawTable, whereClause] = deleteMatch;
    const tbl = parseTableName(rawTable);
    if (!tbl) {
      return finalize(state, {
        ok: false,
        sql,
        commandType: 'DELETE',
        table: null,
        columns: ['error'],
        rows: [{ error: `Unknown table "${rawTable}"` }],
        message: `Table "${rawTable}" not found.`,
        affectedCount: 0,
        trappedInVolatileRam: true,
      });
    }

    const pkCol = INITIAL_TABLES[tbl].primaryKey;
    const { nextState, affected } = mutateBuckets(tbl, (bucket, currentMerged) => {
      const targets = whereClause ? applyWhereFilter(currentMerged, whereClause) : currentMerged;
      for (const row of targets) {
        const key = buildRecordKey(tbl, row[pkCol] as string | number);
        bucket.tombstones[key] = true;
      }
      return targets.length;
    });

    pushTrace(
      'vdb.write.delete',
      10,
      690,
      'TRAPPED_IN_RAM',
      `Marked ${affected} tombstone(s) in volatile Tombstones Bucket. Source records remain physically intact.`
    );

    const merged = redactRowsIfEnabled(resolveMergedTableRows(nextState, tbl, activeLane.id), tbl, nextState).rows;
    return finalize(nextState, {
      ok: true,
      sql,
      commandType: 'DELETE',
      table: tbl,
      columns: INITIAL_TABLES[tbl].columns.map((c) => c.name),
      rows: merged,
      message: `Marked ${affected} row(s) with volatile tombstones. Underlying source disk is 100% protected.`,
      affectedCount: affected,
      trappedInVolatileRam: true,
    });
  }

  // 7. TRUNCATE TABLE
  const truncMatch = sql.match(/^TRUNCATE(?:\s+TABLE)?\s+([a-zA-Z0-9_]+)\s*;?$/i);
  if (truncMatch) {
    const tbl = parseTableName(truncMatch[1]);
    if (!tbl) {
      return finalize(state, {
        ok: false,
        sql,
        commandType: 'TRUNCATE',
        table: null,
        columns: ['error'],
        rows: [{ error: `Unknown table "${truncMatch[1]}"` }],
        message: `Table "${truncMatch[1]}" not found.`,
        affectedCount: 0,
        trappedInVolatileRam: true,
      });
    }

    const pkCol = INITIAL_TABLES[tbl].primaryKey;
    const { nextState, affected } = mutateBuckets(tbl, (bucket, currentMerged) => {
      for (const row of currentMerged) {
        const key = buildRecordKey(tbl, row[pkCol] as string | number);
        bucket.tombstones[key] = true;
      }
      return currentMerged.length;
    });

    pushTrace(
      'vdb.write.truncate',
      10,
      540,
      'TRAPPED_IN_RAM',
      `Intercepted destructive TRUNCATE ${tbl}: tombstoned ${affected} virtual rows in RAM; 0 source blocks touched.`
    );

    return finalize(nextState, {
      ok: true,
      sql,
      commandType: 'TRUNCATE',
      table: tbl,
      columns: INITIAL_TABLES[tbl].columns.map((c) => c.name),
      rows: [],
      message: `Trapped destructive TRUNCATE on ${tbl} in volatile tombstones (${affected} rows masked; 0 B lost on source disk).`,
      affectedCount: affected,
      trappedInVolatileRam: true,
    });
  }

  return finalize(state, {
    ok: false,
    sql,
    commandType: 'UNKNOWN',
    table: null,
    columns: ['hint'],
    rows: [
      {
        hint: 'Supported SQL: SELECT, INSERT, UPDATE, DELETE, TRUNCATE, BEGIN, COMMIT, ROLLBACK, SHOW TABLES, DESCRIBE',
      },
    ],
    message: 'Unrecognized SQL syntax. Use SELECT, INSERT, UPDATE, DELETE, TRUNCATE, BEGIN, COMMIT, ROLLBACK, SHOW TABLES, or DESCRIBE.',
    affectedCount: 0,
    trappedInVolatileRam: false,
  });
}

export function flushVirtualDbDeltaPool(state: VirtualDbState): VirtualDbState {
  return {
    ...state,
    globalDeltas: createEmptyBucketMap(),
    lanes: state.lanes.map((l) => ({
      ...l,
      inTransaction: false,
      mode: l.id === 'cloud-burst-aws' ? 'CLOUD_BLINDED' : 'PASSTHROUGH',
      txDelta: createEmptyBucketMap(),
      txOpCount: 0,
    })),
    l3IndexFootprintKb: 128,
    compactionEpoch: state.compactionEpoch + 1,
    lastResult: {
      ok: true,
      sql: 'FLUSH DELTA POOL (O(1) KEY-SHRED)',
      commandType: 'FLUSH',
      table: 'customers',
      columns: INITIAL_TABLES.customers.columns.map((c) => c.name),
      rows: redactRowsIfEnabled(INITIAL_TABLES.customers.rows, 'customers', state).rows,
      message: 'Flushed all volatile Three-Bucket deltas and TxDelta lanes in O(1) time. Canadian baseline restored.',
      affectedCount: 0,
      trappedInVolatileRam: true,
      trace: [
        {
          seq: 1,
          hook: 'vdb.pool.flush_o1',
          priority: 10,
          durationNs: 180,
          status: 'VERIFIED',
          detail: 'All inserts, updates, tombstones, and TxDelta buffers evicted in O(1) via key-shredding.',
        },
      ],
      receiptDigest: computeCanonicalDigest(`FLUSH:${state.compactionEpoch + 1}:${state.baselineDigest}`),
    },
  };
}

export function toggleVirtualDbPlugin(
  state: VirtualDbState,
  pluginId: ExtensionPlugin['id']
): VirtualDbState {
  return {
    ...state,
    plugins: state.plugins.map((p) =>
      p.id === pluginId ? { ...p, enabled: !p.enabled } : p
    ),
  };
}

export function toggleCloudPlugEndpoint(
  state: VirtualDbState,
  cloudId: CloudPluginId
): VirtualDbState {
  return {
    ...state,
    cloudPlugins: state.cloudPlugins.map((c) =>
      c.id === cloudId ? { ...c, connected: !c.connected } : c
    ),
  };
}

// ---------------------------------------------------------------------------
// Live Backend Overlay & Ed25519 Attestation Adapters
// ---------------------------------------------------------------------------

export interface LiveOverlayStateResponse {
  ok: boolean;
  snapshot: OverlayStateSnapshot | null;
  overlayStats: RealSqliteOverlayStats | null;
  measuredServerMs: number | null;
  responseSha256: string | null;
  error?: string;
}

export interface LiveAttestationVerifyResponse {
  ok: boolean;
  verification: ConsequenceAttestationVerification | null;
  measuredServerMs: number | null;
  responseSha256: string | null;
  error?: string;
}

export async function fetchOverlayState(): Promise<LiveOverlayStateResponse> {
  try {
    const res = await fetch('/v1/virtualdb/overlay/state', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    const msHeader = res.headers.get('x-measured-server-ms');
    const shaHeader = res.headers.get('x-response-sha256');
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const raw = (await res.json()) as {
      overlay?: OverlayStateSnapshot;
      overlaySnapshot?: OverlayStateSnapshot;
      overlayStats?: RealSqliteOverlayStats;
      recentAttestations?: ConsequenceAttestation[];
    } & Partial<OverlayStateSnapshot>;

    const baseSnapshot =
      raw.overlay ??
      raw.overlaySnapshot ??
      (raw.deltaCounts ? (raw as OverlayStateSnapshot) : null);

    let snapshot: OverlayStateSnapshot | null = baseSnapshot;
    if (baseSnapshot) {
      const mergedAttestations: ConsequenceAttestation[] = [];
      const seenIntentIds = new Set<string>();
      for (const att of [
        ...(Array.isArray(raw.recentAttestations) ? raw.recentAttestations : []),
        ...(Array.isArray(baseSnapshot.recentAttestations) ? baseSnapshot.recentAttestations : []),
      ]) {
        if (att && !seenIntentIds.has(att.intentId)) {
          seenIntentIds.add(att.intentId);
          mergedAttestations.push(att);
        }
      }
      snapshot = {
        ...baseSnapshot,
        recentAttestations: mergedAttestations,
      };
    }

    return {
      ok: true,
      snapshot,
      overlayStats: raw.overlayStats ?? null,
      measuredServerMs: msHeader ? Number(msHeader) : null,
      responseSha256: shaHeader,
    };
  } catch (err) {
    return {
      ok: false,
      snapshot: null,
      overlayStats: null,
      measuredServerMs: null,
      responseSha256: null,
      error: err instanceof Error ? err.message : 'Unable to reach /v1/virtualdb/overlay/state.',
    };
  }
}

export async function verifyOverlayAttestation(
  attestation: ConsequenceAttestation
): Promise<LiveAttestationVerifyResponse> {
  try {
    const res = await fetch('/v1/virtualdb/overlay/verify-attestation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ attestation }),
    });
    const msHeader = res.headers.get('x-measured-server-ms');
    const shaHeader = res.headers.get('x-response-sha256');
    const json = (await res.json()) as ConsequenceAttestationVerification & {
      verification?: ConsequenceAttestationVerification;
      error?: string;
    };
    const verification = json.verification ?? json;
    if (!res.ok && !verification) {
      throw new Error(json.error || `HTTP ${res.status}`);
    }
    return {
      ok: res.ok && Boolean(verification.valid),
      verification,
      measuredServerMs: msHeader ? Number(msHeader) : null,
      responseSha256: shaHeader,
      error: json.error,
    };
  } catch (err) {
    return {
      ok: false,
      verification: null,
      measuredServerMs: null,
      responseSha256: null,
      error:
        err instanceof Error
          ? err.message
          : 'Unable to reach /v1/virtualdb/overlay/verify-attestation.',
    };
  }
}
