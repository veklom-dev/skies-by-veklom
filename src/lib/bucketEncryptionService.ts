/**
 * Browser-Safe Sovereign Private Vault Bucket Encryption Service (Web Crypto AES-256-GCM Only)
 *
 * Security Hardening:
 * - Zero Node-only imports (pure Web Cryptography API: `crypto.subtle` + `crypto.getRandomValues`).
 * - Zero `FALLBACK_DEFAULT_KEY`, zero XOR stream fallback, zero `Math.random()` fallback.
 * - Fails closed if passphrase is empty/missing or if Web Crypto (`SubtleCrypto` / `getRandomValues`) is unavailable.
 * - Uses `PBKDF2-HMAC-SHA256` (100,000 iterations) + `AES-256-GCM` (96-bit random IV, 128-bit random salt, 128-bit auth tag).
 * - Uses Web Crypto `crypto.subtle.digest('SHA-256', ...)` for bucket leaf hashes and key fingerprints.
 */

export interface EncryptedBucketPayload {
  ciphertext: string; // Base64 encoded ciphertext + 128-bit auth tag
  iv: string; // Base64 encoded 96-bit IV
  salt: string; // Base64 encoded 128-bit salt
  algorithm: 'AES-256-GCM';
  tagLength: 128;
  iterations: 100000;
  encryptedAt: string;
  originalByteSize: number;
  originalTokenCount: number;
  keyDerivation: 'PBKDF2-HMAC-SHA256';
  keyFingerprint: string; // First 8 hex chars of SHA-256('skies_vault_fp_' + passphrase)
  hint?: string;
}

export interface EncryptedStorageBucket {
  id: string;
  name: string;
  category: 'AUTH_POLICIES' | 'DB_SCHEMAS' | 'DOCKER_RUNTIME' | 'API_ROUTES' | 'RUNBOOKS' | 'CUSTOM';
  tokenCount: number;
  byteSize: number;
  hash: string;
  snippet: string;
  content: string;
  selected: boolean;
  isAttested: boolean;
  createdAt: string;
  isEncrypted?: boolean;
  encryptedPayload?: EncryptedBucketPayload;
}

const PBKDF2_ITERATIONS = 100_000;
const AES_GCM_TAG_BITS = 128;

export function toArrayBuffer(data: Uint8Array | ArrayBuffer): ArrayBuffer {
  if (data instanceof ArrayBuffer) {
    return data;
  }
  return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
}

export function getSubtleCrypto(): SubtleCrypto | null {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    return window.crypto.subtle;
  }
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
    return globalThis.crypto.subtle;
  }
  return null;
}

function getCryptoRoot(): Crypto | null {
  if (typeof window !== 'undefined' && window.crypto) {
    return window.crypto;
  }
  if (typeof globalThis !== 'undefined' && globalThis.crypto) {
    return globalThis.crypto;
  }
  return null;
}

export function isWebCryptoSupported(): boolean {
  const root = getCryptoRoot();
  return Boolean(root?.subtle && typeof root.getRandomValues === 'function');
}

function requireWebCrypto(): { crypto: Crypto; subtle: SubtleCrypto } {
  const root = getCryptoRoot();
  if (!root || !root.subtle || typeof root.getRandomValues !== 'function') {
    throw new Error(
      'WEB_CRYPTO_UNAVAILABLE: AES-256-GCM requires Web Cryptography API (SubtleCrypto & getRandomValues); fail-closed with zero insecure fallback.'
    );
  }
  return { crypto: root, subtle: root.subtle };
}

function requirePassphrase(passphrase?: string): string {
  const trimmed = typeof passphrase === 'string' ? passphrase.trim() : '';
  if (!trimmed) {
    throw new Error(
      'PASSPHRASE_REQUIRED: Non-empty sovereign passphrase is required for AES-256-GCM encryption/decryption.'
    );
  }
  return trimmed;
}

export function getRandomBytes(length: number): Uint8Array {
  if (!Number.isInteger(length) || length < 1) {
    throw new Error('INVALID_RANDOM_LENGTH: length must be a positive integer.');
  }
  const { crypto: webCrypto } = requireWebCrypto();
  const bytes = new Uint8Array(length);
  webCrypto.getRandomValues(bytes);
  return bytes;
}

function bufferToBase64(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBuffer(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function generateRandomPassphrase(length: number = 24): string {
  const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*()-_=+';
  const array = getRandomBytes(length);
  return Array.from(array)
    .map((x) => charset[x % charset.length])
    .join('');
}

export async function computeSha256Hex(input: string): Promise<string> {
  const { subtle } = requireWebCrypto();
  const data = new TextEncoder().encode(input);
  const digest = await subtle.digest('SHA-256', toArrayBuffer(data));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function computeKeyFingerprint(passphrase: string): Promise<string> {
  const validPass = requirePassphrase(passphrase);
  const hex = await computeSha256Hex(`skies_vault_fp_${validPass}`);
  return hex.slice(0, 8).toUpperCase();
}

async function deriveWebCryptoKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const { subtle } = requireWebCrypto();
  const rawKeyData = new TextEncoder().encode(passphrase);

  const keyMaterial = await subtle.importKey(
    'raw',
    toArrayBuffer(rawKeyData),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(salt),
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    {
      name: 'AES-GCM',
      length: 256,
    },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptTextAES256(
  plainText: string,
  passphrase: string
): Promise<EncryptedBucketPayload> {
  const validPass = requirePassphrase(passphrase);
  const { subtle } = requireWebCrypto();

  const encodedData = new TextEncoder().encode(plainText);
  const originalByteSize = encodedData.length;
  const originalTokenCount = Math.max(1, Math.round(plainText.length / 4));
  const keyFingerprint = await computeKeyFingerprint(validPass);

  const salt = getRandomBytes(16); // 128-bit random salt
  const iv = getRandomBytes(12); // 96-bit random IV
  const aesKey = await deriveWebCryptoKey(validPass, salt);

  const cipherBuffer = await subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: toArrayBuffer(iv),
      tagLength: AES_GCM_TAG_BITS,
    },
    aesKey,
    toArrayBuffer(encodedData)
  );

  return {
    ciphertext: bufferToBase64(cipherBuffer),
    iv: bufferToBase64(iv),
    salt: bufferToBase64(salt),
    algorithm: 'AES-256-GCM',
    tagLength: AES_GCM_TAG_BITS,
    iterations: PBKDF2_ITERATIONS,
    encryptedAt: new Date().toISOString(),
    originalByteSize,
    originalTokenCount,
    keyDerivation: 'PBKDF2-HMAC-SHA256',
    keyFingerprint,
  };
}

export async function decryptTextAES256(
  payload: EncryptedBucketPayload,
  passphrase: string
): Promise<string> {
  const validPass = requirePassphrase(passphrase);
  const { subtle } = requireWebCrypto();

  const suppliedFingerprint = await computeKeyFingerprint(validPass);
  if (payload.keyFingerprint && payload.keyFingerprint !== suppliedFingerprint) {
    throw new Error(
      `DECRYPTION_AUTH_FAILED: Passphrase fingerprint [${suppliedFingerprint}] does not match bucket anchor [${payload.keyFingerprint}].`
    );
  }

  try {
    const salt = base64ToBuffer(payload.salt);
    const iv = base64ToBuffer(payload.iv);
    const cipherBuffer = base64ToBuffer(payload.ciphertext);
    const aesKey = await deriveWebCryptoKey(validPass, salt);

    const decryptedBuffer = await subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: toArrayBuffer(iv),
        tagLength: AES_GCM_TAG_BITS,
      },
      aesKey,
      toArrayBuffer(cipherBuffer)
    );

    return new TextDecoder().decode(decryptedBuffer);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(
      `DECRYPTION_AUTH_FAILED: AES-256-GCM integrity authentication failed or invalid passphrase (${msg || 'Auth Tag Mismatch'}).`
    );
  }
}

export async function encryptBucket<T extends EncryptedStorageBucket>(
  bucket: T,
  passphrase: string
): Promise<T> {
  if (bucket.isEncrypted && bucket.encryptedPayload) {
    return bucket;
  }
  const payload = await encryptTextAES256(bucket.content, passphrase);
  const cipherByteSize = base64ToBuffer(payload.ciphertext).length;
  const encryptedHash = await computeSha256Hex(`AES256GCM:${payload.ciphertext}:${payload.iv}`);

  return {
    ...bucket,
    isEncrypted: true,
    encryptedPayload: payload,
    content: `[AES-256-GCM CIPHERTEXT]\nKey Fingerprint: ${payload.keyFingerprint}\nIV: ${payload.iv}\nData: ${payload.ciphertext}`,
    snippet: `[AES-256-GCM ENCRYPTED] Fingerprint: ${payload.keyFingerprint} • IV: ${payload.iv.slice(0, 10)}... • Payload: ${cipherByteSize} B`,
    byteSize: cipherByteSize,
    tokenCount: payload.originalTokenCount,
    hash: encryptedHash,
  };
}

export async function decryptBucket<T extends EncryptedStorageBucket>(
  bucket: T,
  passphrase: string
): Promise<T> {
  if (!bucket.isEncrypted || !bucket.encryptedPayload) {
    return bucket;
  }
  const plainText = await decryptTextAES256(bucket.encryptedPayload, passphrase);
  const restoredByteSize = new TextEncoder().encode(plainText).length;
  const restoredTokenCount = Math.max(1, Math.round(plainText.length / 4));
  const restoredHash = await computeSha256Hex(plainText);

  return {
    ...bucket,
    isEncrypted: false,
    encryptedPayload: undefined,
    content: plainText,
    snippet: plainText.slice(0, 120) + (plainText.length > 120 ? '...' : ''),
    byteSize: restoredByteSize,
    tokenCount: restoredTokenCount,
    hash: restoredHash,
  };
}

export async function toggleBucketEncryption<T extends EncryptedStorageBucket>(
  bucket: T,
  passphrase: string
): Promise<T> {
  if (bucket.isEncrypted) {
    return decryptBucket(bucket, passphrase);
  }
  return encryptBucket(bucket, passphrase);
}

export async function batchEncryptBuckets<T extends EncryptedStorageBucket>(
  buckets: T[],
  bucketIds: string[],
  passphrase: string
): Promise<T[]> {
  requirePassphrase(passphrase);
  const updated: T[] = [];
  for (const b of buckets) {
    if (bucketIds.includes(b.id) && !b.isEncrypted) {
      updated.push(await encryptBucket(b, passphrase));
    } else {
      updated.push(b);
    }
  }
  return updated;
}

export async function batchDecryptBuckets<T extends EncryptedStorageBucket>(
  buckets: T[],
  bucketIds: string[],
  passphrase: string
): Promise<T[]> {
  requirePassphrase(passphrase);
  const updated: T[] = [];
  for (const b of buckets) {
    if (bucketIds.includes(b.id) && b.isEncrypted) {
      updated.push(await decryptBucket(b, passphrase));
    } else {
      updated.push(b);
    }
  }
  return updated;
}
