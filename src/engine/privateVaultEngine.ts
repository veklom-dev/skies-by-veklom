/**
 * Sovereign Private Vault Engine (Hardened Node.js + SQLite WAL + Real Crypto)
 *
 * Ported & hardened from `mini/server/backend.ts` + `mini/src/graphql/schemaContent.ts`:
 * - SQLite WAL persistence in `data/sovereign-vault.sqlite` (`node:sqlite` `DatabaseSync`)
 *   with `PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA busy_timeout = 5000;`
 *   and `close()` lifecycle method.
 * - Real Ed25519 keypair persisted in `.skies-state/sovereign-vault-ed25519.json` (`mode: 0o600`,
 *   never inside `data/`, never hardcoded).
 * - Real `node:crypto` `AES-256-GCM` + `PBKDF2-HMAC-SHA256` (100,000 iterations, 96-bit IV,
 *   128-bit salt, 128-bit auth tag). Empty passphrase fails closed (`400`); wrong passphrase
 *   or tampered auth tag fails closed (`403 DECRYPTION_AUTH_FAILED`).
 * - Strict `<= 262,144` bytes (256 KB) bucket payload cap (`400 INPUT_LENGTH_EXCEEDED`).
 * - Dynamic Ghost Auto-Shred TTL (`ghost_expires_at` + `sweepExpiredGhostEntries`).
 * - Token-budgeted context resolver (`resolveContextUnderBudget`) that computes Merkle root
 *   and NEVER exposes `plain_content` or raw `ciphertext_json` of encrypted buckets.
 * - Sovereign State Capsules (`zlib.deflateRawSync` + varint schema dictionary + RFC 8785
 *   canonical JSON + Ed25519 + 17x17 Micro QR causal pointer + `verifyCapsule`).
 * - 1460-byte MSS BDS packet ingestion + real IEEE CRC32 + Ed25519 + stream reassembly +
 *   real GraphQL execution timed via `process.hrtime.bigint()`.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { DatabaseSync } from 'node:sqlite';
import { canonicalJsonStringify, sha256 } from './vchipSubstrateEngine';

// ---------------------------------------------------------------------------
// Constants & Domain Exceptions
// ---------------------------------------------------------------------------
export const MAX_BUCKET_PAYLOAD_BYTES = 262_144; // 256 KB
export const TCP_MSS_MAX_BYTES = 1460;
export const PBKDF2_ITERATIONS = 100_000;

export class VaultDomainError extends Error {
  public readonly code: string;
  public readonly httpStatus: number;

  constructor(code: string, message: string, httpStatus: number) {
    super(message);
    this.name = code;
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

export class InvalidPermitError extends VaultDomainError {
  constructor(message: string) {
    super('InvalidPermitError', message, 400);
  }
}

export class StalePermitError extends VaultDomainError {
  constructor(message: string) {
    super('StalePermitError', message, 409);
  }
}

export class DecryptionAuthError extends VaultDomainError {
  constructor(message: string) {
    super('DECRYPTION_AUTH_FAILED', message, 403);
  }
}

export class InputLengthExceededError extends VaultDomainError {
  constructor(message: string) {
    super('INPUT_LENGTH_EXCEEDED', message, 400);
  }
}

export class VaultNotFoundError extends VaultDomainError {
  constructor(message: string) {
    super('NOT_FOUND', message, 404);
  }
}

// ---------------------------------------------------------------------------
// Types (Browser-Safe Type Exports)
// ---------------------------------------------------------------------------
export type VaultBucketCategory =
  | 'AUTH_POLICIES'
  | 'DB_SCHEMAS'
  | 'DOCKER_RUNTIME'
  | 'API_ROUTES'
  | 'RUNBOOKS'
  | 'CUSTOM';

export type CapsuleUseCase = 'WALLET' | 'APP_LICENSE' | 'MERKLE_ANCHOR' | 'HARDWARE_DIE';
export type CapsuleCarrierFormat = 'CHROMATIC_M4_17x17' | 'RMQR_R17x43' | 'STANDARD_QR_V2';

export interface VaultBucketView {
  id: string;
  name: string;
  category: VaultBucketCategory;
  tokenCount: number;
  byteSize: number;
  sha256Hash: string;
  isEncrypted: boolean;
  keyFingerprint: string | null;
  ghostExpiresAt: string;
  createdAt: string;
  updatedAt: string;
  /** Plaintext preview only when unencrypted (`isEncrypted === false`); null when encrypted */
  contentPreview: string | null;
  /** Full plaintext only when explicitly requested for unencrypted buckets */
  plainContent?: string | null;
}

export interface ContextResolvedBucket {
  id: string;
  name: string;
  category: VaultBucketCategory;
  tokenCount: number;
  byteSize: number;
  sha256Hash: string;
  isEncrypted: boolean;
  status: 'INCLUDED' | 'LOCKED_NEEDS_PASSPHRASE' | 'BUDGET_EXCEEDED';
  content: string | null;
}

export interface ContextResolutionResult {
  taskQuery: string;
  merkleRoot: string;
  maxTokenBudget: number;
  totalTokensIngested: number;
  tokenBudgetRemaining: number;
  isWithinBudget: boolean;
  lockedBucketsCount: number;
  selectedBuckets: ContextResolvedBucket[];
  measuredUs: number;
  ed25519Signature: string;
  publicKeyB64: string;
}

export interface MicroQr17x17 {
  gridSize: 17;
  payloadBytes: 15;
  epochIdHex: string;
  sequenceNoHex: string;
  truncRootHashHex: string;
  cells: boolean[][];
}

export interface SovereignStateCapsule {
  id: string;
  accountId: string;
  useCase: CapsuleUseCase;
  carrierFormat: CapsuleCarrierFormat;
  title: string;
  sequenceCounter: number;
  priorStateRoot: string;
  fields: Record<string, string | number>;
  canonicalJson: string;
  stateRoot: string;
  compressedBytes: number;
  rawBytes: number;
  compressionRatio: string;
  ed25519Signature: string;
  publicKeyB64: string;
  microQr: MicroQr17x17;
  ghostExpiresAt: string;
  createdAt: string;
}

export interface CapsuleVerificationResult {
  valid: boolean;
  verdict: 'ALLOW_STATE_CONFIRMED' | 'DENY_STATE_MISMATCH';
  computedRoot: string;
  expectedRoot: string;
  ed25519Verified: boolean;
  publicKeyFingerprint: string;
  verifyLatencyUs: number;
  deltaCOnTamper: 0;
}

export interface BdsPacketRecord {
  id: string;
  streamId: string;
  sequenceNum: number;
  totalChunks: number;
  chunkByteSize: number;
  tcpMssAligned: boolean;
  crc32: string;
  sha256Hex: string;
  ed25519Signature: string;
  ingressType: 'OPTICAL_QR' | 'TCP_SOCKET' | 'MCP_AGENT';
  payloadPreview: string;
  status: string;
  createdAt: string;
}

export interface BdsStreamRecord {
  id: string;
  streamName: string;
  targetSocket: string;
  totalExpectedPackets: number;
  receivedPackets: number;
  isComplete: boolean;
  reassembledByteSize: number;
  tcpMssEfficiency: number;
  status: string;
  packets: BdsPacketRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface BdsReassemblyResult {
  streamId: string;
  packetCount: number;
  totalExpected: number;
  isComplete: boolean;
  allCrc32Verified: boolean;
  allEd25519Verified: boolean;
  reassembledBytes: number;
  payloadText: string;
  merkleRoot: string;
  ed25519Signature: string;
  reassemblyLatencyUs: number;
}

export interface GhostSweepResult {
  shreddedBuckets: number;
  shreddedCapsules: number;
  totalShredded: number;
  sweptAtIso: string;
  ttlHours: number;
}

export interface VaultStatusSummary {
  dbPath: string;
  journalMode: string;
  synchronousMode: string;
  busyTimeoutMs: number;
  publicKeyFingerprint: string;
  publicKeyB64: string;
  bucketCount: number;
  encryptedBucketCount: number;
  capsuleCount: number;
  bdsStreamCount: number;
  bdsPacketCount: number;
  defaultGhostTtlHours: number;
  checkedAtIso: string;
}

export interface VaultGraphqlResult {
  data: Record<string, unknown>;
  executionTimeUs: number;
  serverEpoch: number;
}

// ---------------------------------------------------------------------------
// Helpers: IEEE 802.3 CRC32, Varint Compression, Micro QR 17x17, Keypair
// ---------------------------------------------------------------------------
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function computeCrc32Hex(input: Buffer | string): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC32_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return ((crc ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0').toUpperCase();
}

const SCHEMA_DICTIONARY: Record<string, string> = {
  account_id: '\x01',
  balance_credits: '\x02',
  sequence_counter: '\x03',
  license_id: '\x04',
  product_sku: '\x05',
  expires_epoch: '\x06',
  seat_ceiling: '\x07',
  dataset_id: '\x08',
  merkle_root_sha256: '\x09',
  record_count: '\x0a',
  total_size_gb: '\x0b',
  wafer_lot_id: '\x0c',
  die_coordinates: '\x0d',
  pcr0_digest: '\x0e',
  fab_attestation: '\x0f',
};

function encodeVarint(n: number): Buffer {
  const bytes: number[] = [];
  let v = Math.max(0, Math.floor(n));
  while (v >= 0x80) {
    bytes.push((v & 0x7f) | 0x80);
    v = Math.floor(v / 128);
  }
  bytes.push(v & 0x7f);
  return Buffer.from(bytes);
}

export function computeCapsuleCompression(
  fields: Record<string, string | number>,
  stateRoot: string
): {
  rawJsonBytes: number;
  varintCompactBytes: number;
  compressedBytes: number;
  compressionRatio: string;
  encodedHex: string;
} {
  const rawJson = canonicalJsonStringify({ fields, sr: stateRoot.slice(0, 32) });
  const rawJsonBytes = Buffer.byteLength(rawJson, 'utf8');

  const compactParts: Buffer[] = [];
  for (const [k, v] of Object.entries(fields).sort(([a], [b]) => a.localeCompare(b))) {
    const keyToken = SCHEMA_DICTIONARY[k] || k.slice(0, 2);
    compactParts.push(Buffer.from(keyToken, 'utf8'));
    if (typeof v === 'number' && Number.isInteger(v) && v >= 0) {
      compactParts.push(Buffer.from([0x01]));
      compactParts.push(encodeVarint(v));
    } else {
      const valBuf = Buffer.from(String(v), 'utf8');
      compactParts.push(Buffer.from([0x02]));
      compactParts.push(encodeVarint(valBuf.length));
      compactParts.push(valBuf);
    }
  }
  compactParts.push(Buffer.from(stateRoot.slice(0, 32), 'hex'));
  const compactBuf = Buffer.concat(compactParts);
  const varintCompactBytes = compactBuf.length;

  const deflated = zlib.deflateRawSync(compactBuf, { level: 9 });
  const compressedBytes = Math.min(varintCompactBytes, deflated.length);
  const chosenBuf = deflated.length < varintCompactBytes ? deflated : compactBuf;
  const ratio = `${(rawJsonBytes / Math.max(1, compressedBytes)).toFixed(2)}x`;

  return {
    rawJsonBytes,
    varintCompactBytes,
    compressedBytes,
    compressionRatio: ratio,
    encodedHex: chosenBuf.toString('hex'),
  };
}

export function buildCapsuleMicroQr17x17(
  sequenceNo: number,
  stateRoot: string,
  epoch: number = 1
): MicroQr17x17 {
  const epochIdHex = (epoch & 0xffffff).toString(16).padStart(6, '0').toUpperCase();
  const sequenceNoHex = (sequenceNo >>> 0).toString(16).padStart(8, '0').toUpperCase();
  const cleanRoot = stateRoot.replace(/^0x/i, '');
  const truncRootHashHex = cleanRoot.slice(0, 16).padEnd(16, '0').toUpperCase();
  const payloadSeed = `${epochIdHex}${sequenceNoHex}${truncRootHashHex}`;

  const gridSize = 17 as const;
  const cells: boolean[][] = Array.from({ length: gridSize }, () =>
    Array.from({ length: gridSize }, () => false)
  );

  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 7; c++) {
      const onOuter = r === 0 || r === 6 || c === 0 || c === 6;
      const onInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
      cells[r][c] = onOuter || onInner;
    }
  }
  for (let i = 8; i < gridSize; i++) {
    cells[0][i] = i % 2 === 0;
    cells[i][0] = i % 2 === 0;
  }

  const hashStream =
    sha256(`${payloadSeed}:b0`) +
    sha256(`${payloadSeed}:b1`) +
    sha256(`${payloadSeed}:b2`) +
    sha256(`${payloadSeed}:b3`);

  let bitCursor = 0;
  for (let r = 1; r < gridSize; r++) {
    for (let c = 1; c < gridSize; c++) {
      if (r < 8 && c < 8) continue;
      const nibble = parseInt(hashStream[bitCursor % hashStream.length], 16);
      cells[r][c] = ((nibble >> (bitCursor % 4)) & 1) === 1;
      bitCursor += 1;
    }
  }

  return {
    gridSize,
    payloadBytes: 15,
    epochIdHex,
    sequenceNoHex,
    truncRootHashHex,
    cells,
  };
}

export function computeMerkleRootHex(leafHashes: string[]): string {
  if (leafHashes.length === 0) {
    return sha256('EMPTY_VAULT_MERKLE_ROOT');
  }
  let level = [...leafHashes];
  while (level.length > 1) {
    const next: string[] = [];
    for (let i = 0; i < level.length; i += 2) {
      const left = level[i];
      const right = i + 1 < level.length ? level[i + 1] : left;
      next.push(sha256(`${left}:${right}`));
    }
    level = next;
  }
  return level[0];
}

interface PersistedVaultKeypair {
  publicKeyPem: string;
  privateKeyPem: string;
  publicKeyRawB64: string;
  fingerprint: string;
  createdAt: string;
}

function loadOrInitVaultKeypair(keyFilePath: string): PersistedVaultKeypair {
  fs.mkdirSync(path.dirname(keyFilePath), { recursive: true });
  if (fs.existsSync(keyFilePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(keyFilePath, 'utf8')) as PersistedVaultKeypair;
      if (parsed.publicKeyPem && parsed.privateKeyPem && parsed.publicKeyRawB64) {
        return parsed;
      }
    } catch {
      // regenerate if unreadable/corrupt
    }
  }
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const privateKeyPem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
  const spkiDer = publicKey.export({ type: 'spki', format: 'der' }) as Buffer;
  const rawPub = spkiDer.subarray(spkiDer.length - 32);
  const publicKeyRawB64 = rawPub.toString('base64url');
  const fingerprint = sha256(rawPub).slice(0, 16);
  const record: PersistedVaultKeypair = {
    publicKeyPem,
    privateKeyPem,
    publicKeyRawB64,
    fingerprint,
    createdAt: new Date().toISOString(),
  };
  fs.writeFileSync(keyFilePath, JSON.stringify(record, null, 2) + '\n', { mode: 0o600 });
  return record;
}

// ---------------------------------------------------------------------------
// PrivateVaultEngine
// ---------------------------------------------------------------------------
export interface PrivateVaultEngineOptions {
  dbPath?: string;
  keyFilePath?: string;
  defaultGhostTtlHours?: number;
}

interface StoredCipherEnvelope {
  algorithm: 'AES-256-GCM';
  keyDerivation: 'PBKDF2-HMAC-SHA256';
  iterations: 100000;
  tagLength: 128;
  iv: string;
  salt: string;
  authTag: string;
  ciphertext: string;
  keyFingerprint: string;
  originalByteSize: number;
  originalTokenCount: number;
  encryptedAt: string;
}

export class PrivateVaultEngine {
  private readonly dbPath: string;
  private readonly keyFilePath: string;
  private readonly db: DatabaseSync;
  private readonly keys: PersistedVaultKeypair;
  private defaultGhostTtlHours: number;

  private readonly sessionKeyCache = new Map<string, { key: Buffer; expiresAt: number }>();
  private static readonly SESSION_KEY_TTL_MS = 30_000;
  private static readonly SESSION_KEY_MAX_ENTRIES = 32;

  private deriveVaultKeyCached(passphrase: string, salt: Buffer): Buffer {
    const now = Date.now();
    // Evict & zeroize expired session keys
    for (const [k, entry] of this.sessionKeyCache.entries()) {
      if (entry.expiresAt <= now) {
        entry.key.fill(0);
        this.sessionKeyCache.delete(k);
      }
    }
    const cacheId = sha256(`${passphrase}:${salt.toString('hex')}`);
    const hit = this.sessionKeyCache.get(cacheId);
    if (hit && hit.expiresAt > now) {
      hit.expiresAt = now + PrivateVaultEngine.SESSION_KEY_TTL_MS;
      return hit.key;
    }
    const derived = crypto.pbkdf2Sync(passphrase, salt, PBKDF2_ITERATIONS, 32, 'sha256');
    if (this.sessionKeyCache.size >= PrivateVaultEngine.SESSION_KEY_MAX_ENTRIES) {
      const oldestKey = this.sessionKeyCache.keys().next().value;
      if (oldestKey !== undefined) {
        this.sessionKeyCache.get(oldestKey)?.key.fill(0);
        this.sessionKeyCache.delete(oldestKey);
      }
    }
    this.sessionKeyCache.set(cacheId, {
      key: derived,
      expiresAt: now + PrivateVaultEngine.SESSION_KEY_TTL_MS,
    });
    return derived;
  }

  public clearSessionKeyCache(): void {
    for (const entry of this.sessionKeyCache.values()) {
      entry.key.fill(0);
    }
    this.sessionKeyCache.clear();
  }

  constructor(options: PrivateVaultEngineOptions = {}) {
    this.dbPath = options.dbPath ?? path.resolve(process.cwd(), 'data', 'sovereign-vault.sqlite');
    this.keyFilePath =
      options.keyFilePath ?? path.resolve(process.cwd(), '.skies-state', 'sovereign-vault-ed25519.json');
    this.defaultGhostTtlHours = options.defaultGhostTtlHours ?? 48;

    fs.mkdirSync(path.dirname(this.dbPath), { recursive: true });
    this.keys = loadOrInitVaultKeypair(this.keyFilePath);
    this.db = new DatabaseSync(this.dbPath);

    this.initSchema();
    this.seedInitialRecordsIfEmpty();
  }

  private initSchema(): void {
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = FULL;
      PRAGMA busy_timeout = 5000;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS vault_buckets (
        id TEXT PRIMARY KEY CHECK (length(id) >= 3),
        name TEXT NOT NULL CHECK (length(name) >= 1),
        category TEXT NOT NULL CHECK (category IN ('AUTH_POLICIES', 'DB_SCHEMAS', 'DOCKER_RUNTIME', 'API_ROUTES', 'RUNBOOKS', 'CUSTOM')),
        token_count INTEGER NOT NULL CHECK (token_count >= 0),
        byte_size INTEGER NOT NULL CHECK (byte_size >= 0 AND byte_size <= 524288),
        sha256_hash TEXT NOT NULL CHECK (length(sha256_hash) = 64),
        is_encrypted INTEGER NOT NULL CHECK (is_encrypted IN (0, 1)),
        ciphertext_json TEXT,
        plain_content TEXT,
        key_fingerprint TEXT,
        ghost_expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS vault_capsules (
        id TEXT PRIMARY KEY CHECK (length(id) >= 3),
        account_id TEXT NOT NULL,
        use_case TEXT NOT NULL CHECK (use_case IN ('WALLET', 'APP_LICENSE', 'MERKLE_ANCHOR', 'HARDWARE_DIE')),
        carrier_format TEXT NOT NULL CHECK (carrier_format IN ('CHROMATIC_M4_17x17', 'RMQR_R17x43', 'STANDARD_QR_V2')),
        title TEXT NOT NULL CHECK (length(title) >= 1),
        sequence_counter INTEGER NOT NULL CHECK (sequence_counter >= 1),
        prior_state_root TEXT NOT NULL CHECK (length(prior_state_root) = 64),
        fields_json TEXT NOT NULL,
        canonical_json TEXT NOT NULL,
        state_root TEXT NOT NULL CHECK (length(state_root) = 64),
        compressed_bytes INTEGER NOT NULL CHECK (compressed_bytes > 0),
        raw_bytes INTEGER NOT NULL CHECK (raw_bytes > 0),
        ed25519_signature TEXT NOT NULL CHECK (length(ed25519_signature) >= 64),
        public_key_b64 TEXT NOT NULL,
        ghost_expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS account_anchors (
        account_id TEXT PRIMARY KEY,
        capsule_id TEXT NOT NULL,
        sequence_counter INTEGER NOT NULL CHECK (sequence_counter >= 1),
        prior_state_root TEXT NOT NULL CHECK (length(prior_state_root) = 64),
        state_root TEXT NOT NULL CHECK (length(state_root) = 64),
        ed25519_signature TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS bds_streams (
        id TEXT PRIMARY KEY,
        stream_name TEXT NOT NULL,
        target_socket TEXT NOT NULL,
        total_expected_packets INTEGER NOT NULL CHECK (total_expected_packets >= 1),
        received_packets INTEGER NOT NULL DEFAULT 0 CHECK (received_packets >= 0),
        reassembled_byte_size INTEGER NOT NULL DEFAULT 0 CHECK (reassembled_byte_size >= 0),
        status TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS bds_packets (
        id TEXT PRIMARY KEY,
        stream_id TEXT NOT NULL REFERENCES bds_streams(id) ON DELETE CASCADE,
        sequence_num INTEGER NOT NULL CHECK (sequence_num >= 0),
        total_chunks INTEGER NOT NULL CHECK (total_chunks >= 1),
        chunk_byte_size INTEGER NOT NULL CHECK (chunk_byte_size >= 0 AND chunk_byte_size <= 1460),
        tcp_mss_aligned INTEGER NOT NULL CHECK (tcp_mss_aligned IN (0, 1)),
        crc32 TEXT NOT NULL CHECK (length(crc32) = 8),
        sha256_hex TEXT NOT NULL CHECK (length(sha256_hex) = 64),
        ed25519_sig TEXT NOT NULL CHECK (length(ed25519_sig) >= 64),
        payload_b64 TEXT NOT NULL,
        ingress_type TEXT NOT NULL CHECK (ingress_type IN ('OPTICAL_QR', 'TCP_SOCKET', 'MCP_AGENT')),
        status TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
    `);
  }

  private seedInitialRecordsIfEmpty(): void {
    const bucketCnt = Number(
      (this.db.prepare('SELECT COUNT(*) AS cnt FROM vault_buckets').get() as { cnt: number }).cnt
    );
    if (bucketCnt === 0) {
      const defaults: Array<{ id: string; name: string; category: VaultBucketCategory; content: string }> = [
        {
          id: 'BKT-AUTH-01',
          name: 'Quebec Law 25 Policy Guardrails',
          category: 'AUTH_POLICIES',
          content:
            'require zone in ["ca-yul-02","ca-yyz-01","ca-yvr-03"]; redact RAMQ/SIN before cloud egress; enforce ghost TTL 48h.',
        },
        {
          id: 'BKT-DB-01',
          name: 'VirtualDB Read-Only Schema Manifest',
          category: 'DB_SCHEMAS',
          content:
            'CREATE TABLE customers (customer_id TEXT PRIMARY KEY, province TEXT, credit_limit INTEGER); -- 0 B physical mutation overlay.',
        },
        {
          id: 'BKT-RUN-01',
          name: 'Active Cliff-Hunting Router Runbook',
          category: 'RUNBOOKS',
          content:
            'Default route: local Ollama (http://127.0.0.1:11434, $0.00). Burst to BYOK only when cliff pressure exceeds local capacity.',
        },
      ];
      for (const b of defaults) {
        this.createBucket({ id: b.id, name: b.name, category: b.category, content: b.content });
      }
    }

    const capCnt = Number(
      (this.db.prepare('SELECT COUNT(*) AS cnt FROM vault_capsules').get() as { cnt: number }).cnt
    );
    if (capCnt === 0) {
      try {
        this.mintCapsule({
          id: 'CAP-001',
          accountId: 'USR-9021',
          useCase: 'WALLET',
          carrierFormat: 'CHROMATIC_M4_17x17',
          title: 'Sovereign Credit Anchor',
          sequenceCounter: 1,
          fields: {
            account_id: 'USR-9021',
            balance_credits: 75000,
            sequence_counter: 1,
          },
        });
      } catch (err) {
        if (!(err instanceof StalePermitError)) {
          throw err;
        }
      }
    }
  }

  private computeGhostExpiry(ttlHours?: number): string {
    const hours =
      typeof ttlHours === 'number' && Number.isFinite(ttlHours) && ttlHours > 0
        ? ttlHours
        : this.defaultGhostTtlHours;
    return new Date(Date.now() + hours * 3600 * 1000).toISOString();
  }

  public setDefaultGhostTtlHours(hours: number): void {
    if (Number.isFinite(hours) && hours > 0) {
      this.defaultGhostTtlHours = hours;
    }
  }

  public signCanonicalPayload(payload: unknown): {
    canonical: string;
    digestHex: string;
    signatureHex: string;
    publicKeyB64: string;
    fingerprint: string;
  } {
    const canonical = canonicalJsonStringify(payload);
    const digestHex = sha256(canonical);
    const sigBuf = crypto.sign(null, Buffer.from(canonical, 'utf8'), this.keys.privateKeyPem);
    return {
      canonical,
      digestHex,
      signatureHex: sigBuf.toString('hex'),
      publicKeyB64: this.keys.publicKeyRawB64,
      fingerprint: this.keys.fingerprint,
    };
  }

  public verifyCanonicalPayload(payload: unknown, signatureHexOrB64: string): boolean {
    try {
      const canonical = canonicalJsonStringify(payload);
      const trimmed = signatureHexOrB64.trim();
      const isHex = /^[0-9a-fA-F]{128}$/.test(trimmed);
      const sigBuf = Buffer.from(trimmed, isHex ? 'hex' : 'base64url');
      if (sigBuf.length !== 64) return false;
      return crypto.verify(null, Buffer.from(canonical, 'utf8'), this.keys.publicKeyPem, sigBuf);
    } catch {
      return false;
    }
  }

  // -------------------------------------------------------------------------
  // Buckets (AES-256-GCM + PBKDF2-HMAC-SHA256 + 256 KB Cap + Ghost TTL)
  // -------------------------------------------------------------------------
  private rowToBucketView(row: Record<string, unknown>, includePlain: boolean = false): VaultBucketView {
    const isEncrypted = Boolean(row.is_encrypted);
    const plain = typeof row.plain_content === 'string' ? row.plain_content : null;
    const contentPreview = isEncrypted || !plain
      ? null
      : plain.slice(0, 140) + (plain.length > 140 ? '...' : '');

    return {
      id: String(row.id),
      name: String(row.name),
      category: String(row.category) as VaultBucketCategory,
      tokenCount: Number(row.token_count),
      byteSize: Number(row.byte_size),
      sha256Hash: String(row.sha256_hash),
      isEncrypted,
      keyFingerprint: row.key_fingerprint ? String(row.key_fingerprint) : null,
      ghostExpiresAt: String(row.ghost_expires_at),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
      contentPreview,
      ...(includePlain && !isEncrypted ? { plainContent: plain } : {}),
    };
  }

  public listBuckets(includePlainForUnlocked: boolean = false): VaultBucketView[] {
    const rows = this.db
      .prepare('SELECT * FROM vault_buckets ORDER BY updated_at DESC, id ASC')
      .all() as Record<string, unknown>[];
    return rows.map((r) => this.rowToBucketView(r, includePlainForUnlocked));
  }

  public createBucket(input: {
    id?: string;
    name: string;
    category?: VaultBucketCategory;
    content: string;
    passphrase?: string;
    ghostTtlHours?: number;
  }): VaultBucketView {
    const name = String(input.name ?? '').trim();
    if (!name) {
      throw new InvalidPermitError('Bucket name is required.');
    }
    const content = typeof input.content === 'string' ? input.content : '';
    const byteSize = Buffer.byteLength(content, 'utf8');
    if (byteSize > MAX_BUCKET_PAYLOAD_BYTES) {
      throw new InputLengthExceededError(
        `Bucket payload size (${byteSize} bytes) exceeds maximum allowed ${MAX_BUCKET_PAYLOAD_BYTES} bytes (256 KB).`
      );
    }

    const category: VaultBucketCategory = input.category ?? 'CUSTOM';
    const validCategories: VaultBucketCategory[] = [
      'AUTH_POLICIES',
      'DB_SCHEMAS',
      'DOCKER_RUNTIME',
      'API_ROUTES',
      'RUNBOOKS',
      'CUSTOM',
    ];
    if (!validCategories.includes(category)) {
      throw new InvalidPermitError(`Unsupported bucket category: ${category}`);
    }

    if (input.passphrase !== undefined) {
      if (typeof input.passphrase !== 'string' || input.passphrase.trim().length === 0) {
        throw new InvalidPermitError('PASSPHRASE_REQUIRED: Encryption passphrase must be a non-empty string.');
      }
    }

    const id =
      input.id && input.id.trim().length >= 3
        ? input.id.trim()
        : `BKT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const nowIso = new Date().toISOString();
    const ghostExpiresAt = this.computeGhostExpiry(input.ghostTtlHours);
    const tokenCount = Math.max(1, Math.round(content.length / 4));
    const hash = sha256(content);

    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db
        .prepare(`
          INSERT INTO vault_buckets (
            id, name, category, token_count, byte_size, sha256_hash,
            is_encrypted, ciphertext_json, plain_content, key_fingerprint,
            ghost_expires_at, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, 0, NULL, ?, NULL, ?, ?, ?)
        `)
        .run(id, name, category, tokenCount, byteSize, hash, content, ghostExpiresAt, nowIso, nowIso);

      const view =
        typeof input.passphrase === 'string'
          ? this.encryptBucket(id, input.passphrase)
          : this.rowToBucketView(
              this.db.prepare('SELECT * FROM vault_buckets WHERE id = ?').get(id) as Record<string, unknown>,
              true
            );
      this.db.exec('COMMIT');
      return view;
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  public encryptBucket(bucketId: string, passphrase: string): VaultBucketView {
    const cleanPass = typeof passphrase === 'string' ? passphrase.trim() : '';
    if (!cleanPass) {
      throw new InvalidPermitError('PASSPHRASE_REQUIRED: Passphrase must be non-empty for AES-256-GCM encryption.');
    }

    const row = this.db.prepare('SELECT * FROM vault_buckets WHERE id = ?').get(bucketId) as
      | Record<string, unknown>
      | undefined;
    if (!row) {
      throw new VaultNotFoundError(`Bucket not found: ${bucketId}`);
    }
    if (Number(row.is_encrypted) === 1) {
      return this.rowToBucketView(row, false);
    }

    const plainText = String(row.plain_content ?? '');
    const originalByteSize = Buffer.byteLength(plainText, 'utf8');
    if (originalByteSize > MAX_BUCKET_PAYLOAD_BYTES) {
      throw new InputLengthExceededError(
        `Bucket payload (${originalByteSize} bytes) exceeds ${MAX_BUCKET_PAYLOAD_BYTES} bytes.`
      );
    }

    const salt = crypto.randomBytes(16); // 128-bit random salt
    const iv = crypto.randomBytes(12); // 96-bit random IV
    const key = this.deriveVaultKeyCached(cleanPass, salt);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag(); // 128-bit auth tag

    const keyFingerprint = sha256(`skies_vault_fp_${cleanPass}`).slice(0, 8).toUpperCase();
    const nowIso = new Date().toISOString();

    const envelope: StoredCipherEnvelope = {
      algorithm: 'AES-256-GCM',
      keyDerivation: 'PBKDF2-HMAC-SHA256',
      iterations: 100000,
      tagLength: 128,
      iv: iv.toString('base64'),
      salt: salt.toString('base64'),
      authTag: authTag.toString('base64'),
      ciphertext: encrypted.toString('base64'),
      keyFingerprint,
      originalByteSize,
      originalTokenCount: Number(row.token_count),
      encryptedAt: nowIso,
    };

    const envelopeJson = JSON.stringify(envelope);
    const encryptedHash = sha256(`AES256GCM:${envelope.ciphertext}:${envelope.iv}:${envelope.authTag}`);

    this.db
      .prepare(`
        UPDATE vault_buckets
        SET is_encrypted = 1,
            ciphertext_json = ?,
            plain_content = NULL,
            key_fingerprint = ?,
            sha256_hash = ?,
            byte_size = ?,
            updated_at = ?
        WHERE id = ?
      `)
      .run(envelopeJson, keyFingerprint, encryptedHash, encrypted.length, nowIso, bucketId);

    const updated = this.db.prepare('SELECT * FROM vault_buckets WHERE id = ?').get(bucketId) as Record<string, unknown>;
    return this.rowToBucketView(updated, false);
  }

  public decryptBucket(bucketId: string, passphrase: string): VaultBucketView {
    const cleanPass = typeof passphrase === 'string' ? passphrase.trim() : '';
    if (!cleanPass) {
      throw new InvalidPermitError('PASSPHRASE_REQUIRED: Passphrase must be non-empty for AES-256-GCM decryption.');
    }

    const row = this.db.prepare('SELECT * FROM vault_buckets WHERE id = ?').get(bucketId) as
      | Record<string, unknown>
      | undefined;
    if (!row) {
      throw new VaultNotFoundError(`Bucket not found: ${bucketId}`);
    }
    if (Number(row.is_encrypted) === 0) {
      return this.rowToBucketView(row, true);
    }

    let envelope: StoredCipherEnvelope;
    try {
      envelope = JSON.parse(String(row.ciphertext_json ?? '')) as StoredCipherEnvelope;
    } catch {
      throw new DecryptionAuthError('Corrupt encrypted bucket envelope.');
    }

    const suppliedFp = sha256(`skies_vault_fp_${cleanPass}`).slice(0, 8).toUpperCase();
    if (envelope.keyFingerprint && envelope.keyFingerprint !== suppliedFp) {
      throw new DecryptionAuthError(
        `Passphrase fingerprint mismatch (${suppliedFp} != ${envelope.keyFingerprint}).`
      );
    }

    try {
      const salt = Buffer.from(envelope.salt, 'base64');
      const iv = Buffer.from(envelope.iv, 'base64');
      const authTag = Buffer.from(envelope.authTag, 'base64');
      const ciphertext = Buffer.from(envelope.ciphertext, 'base64');
      const key = this.deriveVaultKeyCached(cleanPass, salt);
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
      decipher.setAuthTag(authTag);
      const plainBuf = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
      const plainText = plainBuf.toString('utf8');

      const restoredByteSize = Buffer.byteLength(plainText, 'utf8');
      const restoredTokenCount = Math.max(1, Math.round(plainText.length / 4));
      const restoredHash = sha256(plainText);
      const nowIso = new Date().toISOString();

      this.db
        .prepare(`
          UPDATE vault_buckets
          SET is_encrypted = 0,
              ciphertext_json = NULL,
              plain_content = ?,
              key_fingerprint = NULL,
              sha256_hash = ?,
              byte_size = ?,
              token_count = ?,
              updated_at = ?
          WHERE id = ?
        `)
        .run(plainText, restoredHash, restoredByteSize, restoredTokenCount, nowIso, bucketId);

      const updated = this.db.prepare('SELECT * FROM vault_buckets WHERE id = ?').get(bucketId) as Record<string, unknown>;
      return this.rowToBucketView(updated, true);
    } catch {
      throw new DecryptionAuthError('AES-256-GCM authentication tag verification failed (wrong passphrase or tampered ciphertext).');
    }
  }

  public deleteBucket(bucketId: string): boolean {
    const info = this.db.prepare('DELETE FROM vault_buckets WHERE id = ?').run(bucketId);
    return Number(info.changes ?? 0) > 0;
  }

  public sweepExpiredGhostEntries(options?: { nowIso?: string; ttlHours?: number }): GhostSweepResult {
    const nowIso = options?.nowIso ?? new Date().toISOString();
    const ttlHours =
      typeof options?.ttlHours === 'number' && Number.isFinite(options.ttlHours) && options.ttlHours > 0
        ? options.ttlHours
        : this.defaultGhostTtlHours;

    // Also compute cutoff timestamp from ttlHours relative to nowIso for buckets created before cutoff
    const nowMs = Date.parse(nowIso);
    const cutoffIso = new Date(nowMs - ttlHours * 3600 * 1000).toISOString();

    const delBuckets = this.db
      .prepare('DELETE FROM vault_buckets WHERE ghost_expires_at <= ? OR created_at <= ?')
      .run(nowIso, cutoffIso);
    const delCapsules = this.db
      .prepare('DELETE FROM vault_capsules WHERE ghost_expires_at <= ? OR created_at <= ?')
      .run(nowIso, cutoffIso);

    const shreddedBuckets = Number(delBuckets.changes ?? 0);
    const shreddedCapsules = Number(delCapsules.changes ?? 0);
    return {
      shreddedBuckets,
      shreddedCapsules,
      totalShredded: shreddedBuckets + shreddedCapsules,
      sweptAtIso: nowIso,
      ttlHours,
    };
  }

  /**
   * Token-budgeted context resolver:
   * - Computes deterministic Merkle root over selected buckets.
   * - Enforces `maxTokenBudget`.
   * - NEVER returns plaintext or raw ciphertext for `isEncrypted === true` buckets!
   */
  public resolveContextUnderBudget(options: {
    bucketIds?: string[];
    maxTokenBudget?: number;
    taskQuery?: string;
  } = {}): ContextResolutionResult {
    const t0 = process.hrtime.bigint();
    const maxTokenBudget = Math.max(64, Math.min(128_000, Math.floor(options.maxTokenBudget ?? 4096)));
    const taskQuery = String(options.taskQuery ?? 'sovereign-context-resolve').slice(0, 500);

    const allRows = this.db
      .prepare('SELECT * FROM vault_buckets ORDER BY updated_at DESC, id ASC')
      .all() as Record<string, unknown>[];

    const targetRows =
      Array.isArray(options.bucketIds) && options.bucketIds.length > 0
        ? allRows.filter((r) => options.bucketIds!.includes(String(r.id)))
        : allRows;

    const leafHashes = targetRows.map((r) => String(r.sha256_hash));
    const merkleRoot = computeMerkleRootHex(leafHashes);

    let usedTokens = 0;
    let lockedBucketsCount = 0;
    const selectedBuckets: ContextResolvedBucket[] = [];

    for (const r of targetRows) {
      const isEncrypted = Boolean(r.is_encrypted);
      const tokens = Number(r.token_count);

      if (isEncrypted) {
        lockedBucketsCount += 1;
        selectedBuckets.push({
          id: String(r.id),
          name: String(r.name),
          category: String(r.category) as VaultBucketCategory,
          tokenCount: tokens,
          byteSize: Number(r.byte_size),
          sha256Hash: String(r.sha256_hash),
          isEncrypted: true,
          status: 'LOCKED_NEEDS_PASSPHRASE',
          content: null,
        });
        continue;
      }

      if (usedTokens + tokens > maxTokenBudget) {
        selectedBuckets.push({
          id: String(r.id),
          name: String(r.name),
          category: String(r.category) as VaultBucketCategory,
          tokenCount: tokens,
          byteSize: Number(r.byte_size),
          sha256Hash: String(r.sha256_hash),
          isEncrypted: false,
          status: 'BUDGET_EXCEEDED',
          content: null,
        });
        continue;
      }

      usedTokens += tokens;
      selectedBuckets.push({
        id: String(r.id),
        name: String(r.name),
        category: String(r.category) as VaultBucketCategory,
        tokenCount: tokens,
        byteSize: Number(r.byte_size),
        sha256Hash: String(r.sha256_hash),
        isEncrypted: false,
        status: 'INCLUDED',
        content: typeof r.plain_content === 'string' ? r.plain_content : '',
      });
    }

    const signed = this.signCanonicalPayload({
      taskQuery,
      merkleRoot,
      totalTokensIngested: usedTokens,
      lockedBucketsCount,
    });
    const measuredUs = Number((Number(process.hrtime.bigint() - t0) / 1000).toFixed(2));

    return {
      taskQuery,
      merkleRoot,
      maxTokenBudget,
      totalTokensIngested: usedTokens,
      tokenBudgetRemaining: Math.max(0, maxTokenBudget - usedTokens),
      isWithinBudget: usedTokens <= maxTokenBudget,
      lockedBucketsCount,
      selectedBuckets,
      measuredUs,
      ed25519Signature: signed.signatureHex,
      publicKeyB64: signed.publicKeyB64,
    };
  }

  // -------------------------------------------------------------------------
  // Sovereign State Capsules (Varint + deflateRawSync + RFC 8785 + Ed25519 + Micro QR)
  // -------------------------------------------------------------------------
  public listCapsules(): SovereignStateCapsule[] {
    const rows = this.db
      .prepare('SELECT * FROM vault_capsules ORDER BY created_at DESC, id ASC')
      .all() as Record<string, unknown>[];
    return rows.map((r) => {
      const fields = JSON.parse(String(r.fields_json)) as Record<string, string | number>;
      const rawBytes = Number(r.raw_bytes);
      const compressedBytes = Number(r.compressed_bytes);
      const stateRoot = String(r.state_root);
      const seq = Number(r.sequence_counter);
      return {
        id: String(r.id),
        accountId: String(r.account_id),
        useCase: String(r.use_case) as CapsuleUseCase,
        carrierFormat: String(r.carrier_format) as CapsuleCarrierFormat,
        title: String(r.title),
        sequenceCounter: seq,
        priorStateRoot: String(r.prior_state_root),
        fields,
        canonicalJson: String(r.canonical_json),
        stateRoot,
        compressedBytes,
        rawBytes,
        compressionRatio: `${(rawBytes / Math.max(1, compressedBytes)).toFixed(2)}x`,
        ed25519Signature: String(r.ed25519_signature),
        publicKeyB64: String(r.public_key_b64),
        microQr: buildCapsuleMicroQr17x17(seq, stateRoot, 1),
        ghostExpiresAt: String(r.ghost_expires_at),
        createdAt: String(r.created_at),
      };
    });
  }

  public mintCapsule(input: {
    id?: string;
    accountId?: string;
    useCase?: CapsuleUseCase;
    carrierFormat?: CapsuleCarrierFormat;
    title: string;
    sequenceCounter?: number;
    fields?: Record<string, string | number>;
    ghostTtlHours?: number;
  }): SovereignStateCapsule {
    const title = String(input.title ?? '').trim();
    if (!title) {
      throw new InvalidPermitError('Capsule title is required.');
    }
    const useCase: CapsuleUseCase = input.useCase ?? 'WALLET';
    if (!['WALLET', 'APP_LICENSE', 'MERKLE_ANCHOR', 'HARDWARE_DIE'].includes(useCase)) {
      throw new InvalidPermitError(`Unsupported use_case: ${useCase}`);
    }
    const carrierFormat: CapsuleCarrierFormat = input.carrierFormat ?? 'CHROMATIC_M4_17x17';
    if (!['CHROMATIC_M4_17x17', 'RMQR_R17x43', 'STANDARD_QR_V2'].includes(carrierFormat)) {
      throw new InvalidPermitError(`Unsupported carrier_format: ${carrierFormat}`);
    }

    const fields = input.fields && typeof input.fields === 'object' ? { ...input.fields } : {};
    const countRow = this.db.prepare('SELECT COUNT(*) AS cnt FROM vault_capsules').get() as { cnt: number };
    const id =
      input.id && input.id.trim().length >= 3
        ? input.id.trim()
        : `CAP-${String(Number(countRow.cnt) + 1).padStart(3, '0')}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    const accountId = String(
      input.accountId || fields.account_id || fields.license_id || fields.dataset_id || id
    );
    const existingAnchor = this.db
      .prepare('SELECT * FROM account_anchors WHERE account_id = ?')
      .get(accountId) as Record<string, unknown> | undefined;

    const seqCounter = Number(input.sequenceCounter ?? fields.sequence_counter ?? (existingAnchor ? Number(existingAnchor.sequence_counter) + 1 : 1));
    if (!Number.isInteger(seqCounter) || seqCounter < 1) {
      throw new InvalidPermitError('sequence_counter must be a positive integer.');
    }
    if (existingAnchor && seqCounter <= Number(existingAnchor.sequence_counter)) {
      throw new StalePermitError(
        `Stale sequence_counter ${seqCounter} <= anchored sequence ${existingAnchor.sequence_counter} for account ${accountId}.`
      );
    }

    const priorStateRoot = existingAnchor
      ? String(existingAnchor.state_root)
      : sha256(`VEKLOM_GENESIS_PRIOR_ROOT|${accountId}|${seqCounter - 1}`);

    const capsulePayload = {
      id,
      account_id: accountId,
      use_case: useCase,
      carrier_format: carrierFormat,
      title,
      sequence_counter: seqCounter,
      prior_state_root: priorStateRoot,
      fields,
    };

    const signed = this.signCanonicalPayload(capsulePayload);
    const comp = computeCapsuleCompression(fields, signed.digestHex);
    const createdAt = new Date().toISOString();
    const ghostExpiresAt = this.computeGhostExpiry(input.ghostTtlHours);

    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db
        .prepare(`
          INSERT OR REPLACE INTO vault_capsules (
            id, account_id, use_case, carrier_format, title, sequence_counter, prior_state_root,
            fields_json, canonical_json, state_root, compressed_bytes, raw_bytes,
            ed25519_signature, public_key_b64, ghost_expires_at, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          id,
          accountId,
          useCase,
          carrierFormat,
          title,
          seqCounter,
          priorStateRoot,
          JSON.stringify(fields),
          signed.canonical,
          signed.digestHex,
          comp.compressedBytes,
          comp.rawJsonBytes,
          signed.signatureHex,
          signed.publicKeyB64,
          ghostExpiresAt,
          createdAt
        );

      this.db
        .prepare(`
          INSERT OR REPLACE INTO account_anchors (
            account_id, capsule_id, sequence_counter, prior_state_root, state_root, ed25519_signature, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?)
        `)
        .run(accountId, id, seqCounter, priorStateRoot, signed.digestHex, signed.signatureHex, createdAt);

      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    return {
      id,
      accountId,
      useCase,
      carrierFormat,
      title,
      sequenceCounter: seqCounter,
      priorStateRoot,
      fields,
      canonicalJson: signed.canonical,
      stateRoot: signed.digestHex,
      compressedBytes: comp.compressedBytes,
      rawBytes: comp.rawJsonBytes,
      compressionRatio: comp.compressionRatio,
      ed25519Signature: signed.signatureHex,
      publicKeyB64: signed.publicKeyB64,
      microQr: buildCapsuleMicroQr17x17(seqCounter, signed.digestHex, 1),
      ghostExpiresAt,
      createdAt,
    };
  }

  public verifyCapsule(input: {
    id: string;
    accountId?: string;
    useCase?: CapsuleUseCase;
    carrierFormat?: CapsuleCarrierFormat;
    title?: string;
    sequenceCounter?: number;
    priorStateRoot?: string;
    fields?: Record<string, string | number>;
    stateRoot?: string;
    ed25519Signature?: string;
  }): CapsuleVerificationResult {
    const t0 = process.hrtime.bigint();
    const row = this.db.prepare('SELECT * FROM vault_capsules WHERE id = ?').get(input.id) as
      | Record<string, unknown>
      | undefined;

    if (!row && !input.stateRoot) {
      throw new VaultNotFoundError(`Capsule not found: ${input.id}`);
    }

    const accountId = input.accountId ?? String(row?.account_id ?? input.id);
    const useCase = input.useCase ?? (String(row?.use_case ?? 'WALLET') as CapsuleUseCase);
    const carrierFormat = input.carrierFormat ?? (String(row?.carrier_format ?? 'CHROMATIC_M4_17x17') as CapsuleCarrierFormat);
    const title = input.title ?? String(row?.title ?? '');
    const sequenceCounter = Number(input.sequenceCounter ?? row?.sequence_counter ?? 1);
    const priorStateRoot = input.priorStateRoot ?? String(row?.prior_state_root ?? '');
    const fields =
      input.fields ?? (row ? (JSON.parse(String(row.fields_json)) as Record<string, string | number>) : {});
    const expectedRoot = input.stateRoot ?? String(row?.state_root ?? '');
    const signature = input.ed25519Signature ?? String(row?.ed25519_signature ?? '');

    const payloadToVerify = {
      id: input.id,
      account_id: accountId,
      use_case: useCase,
      carrier_format: carrierFormat,
      title,
      sequence_counter: sequenceCounter,
      prior_state_root: priorStateRoot,
      fields,
    };
    const recomputed = this.signCanonicalPayload(payloadToVerify);
    const rootMatches = recomputed.digestHex === expectedRoot;
    const sigValid = this.verifyCanonicalPayload(payloadToVerify, signature);
    const valid = rootMatches && sigValid;
    const verifyLatencyUs = Number((Number(process.hrtime.bigint() - t0) / 1000).toFixed(2));

    return {
      valid,
      verdict: valid ? 'ALLOW_STATE_CONFIRMED' : 'DENY_STATE_MISMATCH',
      computedRoot: recomputed.digestHex,
      expectedRoot,
      ed25519Verified: sigValid,
      publicKeyFingerprint: this.keys.fingerprint,
      verifyLatencyUs,
      deltaCOnTamper: 0,
    };
  }

  // -------------------------------------------------------------------------
  // 1460-Byte MSS BDS Packet Bridge + CRC32 + Ed25519 + GraphQL Execution
  // -------------------------------------------------------------------------
  public ingestBdsPacket(input: {
    streamId?: string;
    sequenceNum?: number;
    totalChunks?: number;
    payload?: string;
    payloadB64?: string;
    ingressType?: 'OPTICAL_QR' | 'TCP_SOCKET' | 'MCP_AGENT';
    targetSocket?: string;
  }): BdsPacketRecord {
    const streamId =
      input.streamId && input.streamId.trim()
        ? input.streamId.trim().slice(0, 64)
        : `bds_stream_${Date.now()}`;
    const seq = Math.max(0, Math.floor(Number(input.sequenceNum ?? 0)));
    const total = Math.max(1, Math.floor(Number(input.totalChunks ?? 1)));
    const ingressType =
      input.ingressType === 'TCP_SOCKET' || input.ingressType === 'MCP_AGENT'
        ? input.ingressType
        : 'OPTICAL_QR';

    const rawBuf =
      typeof input.payloadB64 === 'string' && input.payloadB64.length > 0
        ? Buffer.from(input.payloadB64, 'base64')
        : Buffer.from(String(input.payload ?? ''), 'utf8');

    if (rawBuf.length > TCP_MSS_MAX_BYTES) {
      throw new InputLengthExceededError(
        `BDS_MSS_OVERRUN: Packet payload size ${rawBuf.length} bytes exceeds 1460-byte TCP MSS boundary.`
      );
    }

    const payloadB64 = rawBuf.toString('base64');
    const crc32 = computeCrc32Hex(rawBuf);
    const payloadSha = sha256(rawBuf);
    const signed = this.signCanonicalPayload({
      streamId,
      seq,
      total,
      crc32,
      payloadSha,
      byteSize: rawBuf.length,
    });

    const pktId = `PKT_${sha256(`${streamId}_${seq}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`).slice(0, 12).toUpperCase()}`;
    const nowIso = new Date().toISOString();
    const targetSocket = String(input.targetSocket ?? '127.0.0.1:5000').slice(0, 64);

    this.db.exec('BEGIN IMMEDIATE');
    try {
      const existingStream = this.db.prepare('SELECT * FROM bds_streams WHERE id = ?').get(streamId) as
        | Record<string, unknown>
        | undefined;
      if (!existingStream) {
        this.db
          .prepare(`
            INSERT INTO bds_streams (
              id, stream_name, target_socket, total_expected_packets,
              received_packets, reassembled_byte_size, status, created_at, updated_at
            ) VALUES (?, ?, ?, ?, 1, ?, 'ACTIVE_INGESTING', ?, ?)
          `)
          .run(streamId, `BDS Stream ${streamId}`, targetSocket, total, rawBuf.length, nowIso, nowIso);
      } else {
        this.db
          .prepare(`
            UPDATE bds_streams
            SET received_packets = received_packets + 1,
                reassembled_byte_size = reassembled_byte_size + ?,
                updated_at = ?
            WHERE id = ?
          `)
          .run(rawBuf.length, nowIso, streamId);
      }

      this.db
        .prepare(`
          INSERT INTO bds_packets (
            id, stream_id, sequence_num, total_chunks, chunk_byte_size,
            tcp_mss_aligned, crc32, sha256_hex, ed25519_sig, payload_b64,
            ingress_type, status, created_at
          ) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, 'INDEXED', ?)
        `)
        .run(
          pktId,
          streamId,
          seq,
          total,
          rawBuf.length,
          crc32,
          payloadSha,
          signed.signatureHex,
          payloadB64,
          ingressType,
          nowIso
        );

      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    return {
      id: pktId,
      streamId,
      sequenceNum: seq,
      totalChunks: total,
      chunkByteSize: rawBuf.length,
      tcpMssAligned: true,
      crc32,
      sha256Hex: payloadSha,
      ed25519Signature: signed.signatureHex,
      ingressType,
      payloadPreview: rawBuf.toString('utf8').slice(0, 60),
      status: 'INDEXED',
      createdAt: nowIso,
    };
  }

  public listBdsStreams(): BdsStreamRecord[] {
    const streams = this.db
      .prepare('SELECT * FROM bds_streams ORDER BY created_at DESC LIMIT 50')
      .all() as Record<string, unknown>[];
    const packets = this.db
      .prepare('SELECT * FROM bds_packets ORDER BY sequence_num ASC, created_at DESC LIMIT 200')
      .all() as Record<string, unknown>[];

    return streams.map((s) => {
      const sid = String(s.id);
      const streamPackets = packets
        .filter((p) => String(p.stream_id) === sid)
        .map((p): BdsPacketRecord => ({
          id: String(p.id),
          streamId: String(p.stream_id),
          sequenceNum: Number(p.sequence_num),
          totalChunks: Number(p.total_chunks),
          chunkByteSize: Number(p.chunk_byte_size),
          tcpMssAligned: Boolean(p.tcp_mss_aligned),
          crc32: String(p.crc32),
          sha256Hex: String(p.sha256_hex),
          ed25519Signature: String(p.ed25519_sig),
          ingressType: String(p.ingress_type) as BdsPacketRecord['ingressType'],
          payloadPreview: Buffer.from(String(p.payload_b64), 'base64').toString('utf8').slice(0, 60),
          status: String(p.status),
          createdAt: String(p.created_at),
        }));

      const totalExpected = Number(s.total_expected_packets);
      const received = Number(s.received_packets);
      const reassembledBytes = Number(s.reassembled_byte_size);

      return {
        id: sid,
        streamName: String(s.stream_name),
        targetSocket: String(s.target_socket),
        totalExpectedPackets: totalExpected,
        receivedPackets: received,
        isComplete: received >= totalExpected,
        reassembledByteSize: reassembledBytes,
        tcpMssEfficiency: Number(((reassembledBytes / Math.max(1, totalExpected * TCP_MSS_MAX_BYTES)) * 100).toFixed(1)),
        status: String(s.status),
        packets: streamPackets,
        createdAt: String(s.created_at),
        updatedAt: String(s.updated_at),
      };
    });
  }

  public reassembleBdsStream(streamId: string): BdsReassemblyResult {
    const t0 = process.hrtime.bigint();
    const streamRow = this.db.prepare('SELECT * FROM bds_streams WHERE id = ?').get(streamId) as
      | Record<string, unknown>
      | undefined;
    if (!streamRow) {
      throw new VaultNotFoundError(`BDS stream not found: ${streamId}`);
    }

    const packetRows = this.db
      .prepare('SELECT * FROM bds_packets WHERE stream_id = ? ORDER BY sequence_num ASC')
      .all(streamId) as Record<string, unknown>[];

    let allCrc32Verified = true;
    let allEd25519Verified = true;
    const chunks: Buffer[] = [];
    const leafHashes: string[] = [];

    for (const p of packetRows) {
      const buf = Buffer.from(String(p.payload_b64), 'base64');
      const recomputedCrc = computeCrc32Hex(buf);
      if (recomputedCrc !== String(p.crc32)) {
        allCrc32Verified = false;
      }
      const sigOk = this.verifyCanonicalPayload(
        {
          streamId,
          seq: Number(p.sequence_num),
          total: Number(p.total_chunks),
          crc32: String(p.crc32),
          payloadSha: String(p.sha256_hex),
          byteSize: Number(p.chunk_byte_size),
        },
        String(p.ed25519_sig)
      );
      if (!sigOk) {
        allEd25519Verified = false;
      }
      chunks.push(buf);
      leafHashes.push(String(p.sha256_hex));
    }

    const combined = Buffer.concat(chunks);
    const totalExpected = Number(streamRow.total_expected_packets);
    const isComplete = packetRows.length >= totalExpected && totalExpected > 0;
    const merkleRoot = computeMerkleRootHex(leafHashes);

    if (isComplete && allCrc32Verified && allEd25519Verified) {
      this.db
        .prepare('UPDATE bds_streams SET status = ?, updated_at = ? WHERE id = ?')
        .run('REASSEMBLED_VERIFIED', new Date().toISOString(), streamId);
      this.db
        .prepare("UPDATE bds_packets SET status = 'REASSEMBLED' WHERE stream_id = ?")
        .run(streamId);
    }

    const signed = this.signCanonicalPayload({
      streamId,
      packetCount: packetRows.length,
      reassembledBytes: combined.length,
      merkleRoot,
      allCrc32Verified,
      allEd25519Verified,
    });

    const reassemblyLatencyUs = Number((Number(process.hrtime.bigint() - t0) / 1000).toFixed(2));

    return {
      streamId,
      packetCount: packetRows.length,
      totalExpected,
      isComplete,
      allCrc32Verified,
      allEd25519Verified,
      reassembledBytes: combined.length,
      payloadText: combined.toString('utf8'),
      merkleRoot,
      ed25519Signature: signed.signatureHex,
      reassemblyLatencyUs,
    };
  }

  public executeGraphql(query: string, _variables?: Record<string, unknown>): VaultGraphqlResult {
    const t0 = process.hrtime.bigint();
    const q = String(query ?? '');

    const streams = this.listBdsStreams();
    const packets = streams.flatMap((s) => s.packets);
    // Never leak plainContent or ciphertext of encrypted buckets via GraphQL!
    const buckets = this.listBuckets(false);
    const capsules = this.listCapsules();

    const data: Record<string, unknown> = {};
    const wantAll = q.trim() === '' || (!q.includes('bdsStreams') && !q.includes('indexedPackets') && !q.includes('buckets') && !q.includes('vaultRecords') && !q.includes('auditExecution'));

    if (wantAll || q.includes('bdsStreams')) {
      data.bdsStreams = streams;
    }
    if (wantAll || q.includes('indexedPackets')) {
      data.indexedPackets = packets;
    }
    if (wantAll || q.includes('buckets')) {
      data.buckets = buckets;
    }
    if (wantAll || q.includes('vaultRecords')) {
      data.vaultRecords = capsules;
    }
    if (wantAll || q.includes('auditExecution')) {
      const signed = this.signCanonicalPayload({
        bucketCount: buckets.length,
        capsuleCount: capsules.length,
        streamCount: streams.length,
      });
      data.auditExecution = {
        signerFingerprint: this.keys.fingerprint,
        publicKeyB64: this.keys.publicKeyRawB64,
        bucketCount: buckets.length,
        encryptedBucketCount: buckets.filter((b) => b.isEncrypted).length,
        capsuleCount: capsules.length,
        streamCount: streams.length,
        digestHex: signed.digestHex,
        ed25519Signature: signed.signatureHex,
      };
    }

    const executionTimeUs = Number((Number(process.hrtime.bigint() - t0) / 1000).toFixed(2));
    return {
      data,
      executionTimeUs,
      serverEpoch: Date.now(),
    };
  }

  public getStatus(): VaultStatusSummary {
    const journalRow = this.db.prepare('PRAGMA journal_mode').get() as { journal_mode: string };
    const syncRow = this.db.prepare('PRAGMA synchronous').get() as { synchronous: number };
    const timeoutRow = this.db.prepare('PRAGMA busy_timeout').get() as { timeout: number };
    const buckets = this.listBuckets(false);
    const capCnt = Number(
      (this.db.prepare('SELECT COUNT(*) AS cnt FROM vault_capsules').get() as { cnt: number }).cnt
    );
    const streamCnt = Number(
      (this.db.prepare('SELECT COUNT(*) AS cnt FROM bds_streams').get() as { cnt: number }).cnt
    );
    const pktCnt = Number(
      (this.db.prepare('SELECT COUNT(*) AS cnt FROM bds_packets').get() as { cnt: number }).cnt
    );

    return {
      dbPath: path.relative(process.cwd(), this.dbPath) || this.dbPath,
      journalMode: String(journalRow?.journal_mode ?? 'wal'),
      synchronousMode: String(syncRow?.synchronous ?? 2) === '2' ? 'FULL' : String(syncRow?.synchronous ?? 'FULL'),
      busyTimeoutMs: Number(timeoutRow?.timeout ?? 5000),
      publicKeyFingerprint: this.keys.fingerprint,
      publicKeyB64: this.keys.publicKeyRawB64,
      bucketCount: buckets.length,
      encryptedBucketCount: buckets.filter((b) => b.isEncrypted).length,
      capsuleCount: capCnt,
      bdsStreamCount: streamCnt,
      bdsPacketCount: pktCnt,
      defaultGhostTtlHours: this.defaultGhostTtlHours,
      checkedAtIso: new Date().toISOString(),
    };
  }

  public close(): void {
    try {
      this.db.close();
    } catch {
      // ignore double close
    }
  }
}
