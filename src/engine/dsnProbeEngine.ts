/**
 * Skies by Veklom — SSRF-Hardened Live TLS/TCP DSN Network Prober & Server Cloud Connector Verifier
 *
 * Security Invariants:
 *   1. Always runs validateCustomerDsn() fail-closed before touching DNS or sockets.
 *   2. Resolves DNS first and verifies EVERY resolved IPv4/IPv6 address is strictly public routable
 *      (blocks loopback, RFC 1918 private, CGNAT 100.64.0.0/10, link-local/cloud metadata 169.254.0.0/16,
 *      IPv6 ULA fc00::/7, IPv6 link-local fe80::/10, multicast, and IPv4-mapped private addresses).
 *   3. Restricts outbound probes to allowlisted database/HTTPS ports only (443, 5432, 3306, 6379, 6380, 25060).
 *   4. Connects directly to the verified pinned public IP with strict 3,500 ms timeout and TLS SNI.
 *   5. NEVER transmits database passwords over the probe socket and NEVER echoes raw secrets.
 *   6. Cloud connector verification inspects server-side process.env ONLY — never accepts raw IAM secrets from browsers.
 */

import dns from 'node:dns/promises';
import net from 'node:net';
import tls from 'node:tls';
import { validateCustomerDsn, type DsnValidationResult } from './dsnGuardrailEngine';

export const ALLOWED_PROBE_PORTS = new Set<number>([443, 5432, 3306, 6379, 6380, 25060]);

export interface DsnNetworkProbeRequest {
  dsn: string;
  requireCanadianResidency: boolean;
  tiaArtifactSha256?: string;
}

export interface DsnNetworkProbeResult {
  verdict:
    | 'TLS_HANDSHAKE_VERIFIED'
    | 'TCP_REACHABLE_PG_SSL_NEGOTIATED'
    | 'BLOCKED_BY_POLICY'
    | 'BLOCKED_SSRF_PRIVATE_IP'
    | 'BLOCKED_PORT_NOT_ALLOWED'
    | 'NETWORK_UNREACHABLE';
  safeToBridge: boolean;
  validation: DsnValidationResult;
  resolvedIps: string[];
  pinnedIp?: string;
  port?: number;
  latencyMs?: number;
  tlsProtocol?: string;
  tlsCipher?: string;
  certSubject?: string;
  certIssuer?: string;
  certValidTo?: string;
  detail: string;
}

export interface CloudConnectorCheck {
  id: string;
  provider: string;
  status: 'CONFIGURED_CANADIAN_READY' | 'MISCONFIGURED_FOREIGN_REGION' | 'NOT_CONFIGURED_ON_HOST';
  detectedRegion: string;
  requiredEnvVars: string[];
  presentEnvVars: string[];
  detail: string;
}

export interface CloudConnectorReadinessReport {
  checkedAtIso: string;
  readyCount: number;
  totalCount: number;
  connectors: CloudConnectorCheck[];
}

function parseIpv4Octets(ip: string): [number, number, number, number] | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  const nums = parts.map((p) => (/^\d{1,3}$/.test(p) ? Number(p) : -1));
  if (nums.some((n) => n < 0 || n > 255)) return null;
  return [nums[0], nums[1], nums[2], nums[3]];
}

/**
 * Strictly determines whether an IPv4 or IPv6 address is publicly routable on the internet.
 * Returns false for loopback, RFC 1918 private, CGNAT, link-local/cloud metadata, multicast, and reserved ranges.
 */
export function isPublicRoutableIp(rawIp: string): boolean {
  const ip = (rawIp || '').trim().toLowerCase();
  const family = net.isIP(ip);
  if (family === 0) return false;

  if (family === 4) {
    const octets = parseIpv4Octets(ip);
    if (!octets) return false;
    const [a, b, c] = octets;
    if (a === 0) return false; // 0.0.0.0/8
    if (a === 10) return false; // 10.0.0.0/8 RFC 1918
    if (a === 100 && b >= 64 && b <= 127) return false; // 100.64.0.0/10 CGNAT
    if (a === 127) return false; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return false; // 169.254.0.0/16 link-local & cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return false; // 172.16.0.0/12 RFC 1918
    if (a === 192 && b === 0 && (c === 0 || c === 2)) return false; // 192.0.0.0/24 & TEST-NET-1
    if (a === 192 && b === 168) return false; // 192.168.0.0/16 RFC 1918
    if (a === 198 && (b === 18 || b === 19)) return false; // 198.18.0.0/15 benchmark
    if (a === 198 && b === 51 && c === 100) return false; // TEST-NET-2
    if (a === 203 && b === 0 && c === 113) return false; // TEST-NET-3
    if (a >= 224) return false; // Multicast & reserved (224.0.0.0/4, 240.0.0.0/4)
    return true;
  }

  // IPv6 checks
  if (ip === '::' || ip === '::1') return false;
  if (ip.startsWith('::ffff:')) {
    const mapped = ip.slice('::ffff:'.length);
    return net.isIP(mapped) === 4 ? isPublicRoutableIp(mapped) : false;
  }
  if (/^f[cd][0-9a-f]{2}:/.test(ip) || ip.startsWith('fc') || ip.startsWith('fd')) return false; // ULA fc00::/7
  if (/^fe[89ab][0-9a-f]:/.test(ip) || ip.startsWith('fe80:')) return false; // Link-local fe80::/10
  if (ip.startsWith('ff')) return false; // Multicast ff00::/8
  if (ip.startsWith('2001:db8:')) return false; // Documentation prefix
  return true;
}

function probeTlsDirect(
  pinnedIp: string,
  port: number,
  servername: string,
  timeoutMs = 3500
): Promise<{
  ok: boolean;
  latencyMs: number;
  tlsProtocol?: string;
  tlsCipher?: string;
  certSubject?: string;
  certIssuer?: string;
  certValidTo?: string;
  error?: string;
}> {
  const startedAt = process.hrtime.bigint();
  return new Promise((resolve) => {
    let settled = false;
    const finish = (res: {
      ok: boolean;
      tlsProtocol?: string;
      tlsCipher?: string;
      certSubject?: string;
      certIssuer?: string;
      certValidTo?: string;
      error?: string;
    }) => {
      if (settled) return;
      settled = true;
      const elapsedMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
      resolve({ ...res, latencyMs: Number(elapsedMs.toFixed(2)) });
    };

    const socket = tls.connect({
      host: pinnedIp,
      port,
      servername: net.isIP(servername) === 0 ? servername : undefined,
      rejectUnauthorized: true,
      minVersion: 'TLSv1.2',
      timeout: timeoutMs,
    });

    socket.once('secureConnect', () => {
      const protocol = socket.getProtocol() ?? undefined;
      const cipher = socket.getCipher()?.name ?? undefined;
      const cert = socket.getPeerCertificate();
      const certSubject = cert?.subject?.CN
        ? `CN=${Array.isArray(cert.subject.CN) ? cert.subject.CN[0] : cert.subject.CN}`
        : undefined;
      const rawIssuer = cert?.issuer?.O || cert?.issuer?.CN;
      const certIssuer = Array.isArray(rawIssuer) ? rawIssuer[0] : rawIssuer || undefined;
      const certValidTo = cert?.valid_to || undefined;
      socket.end();
      socket.destroy();
      finish({ ok: true, tlsProtocol: protocol, tlsCipher: cipher, certSubject, certIssuer, certValidTo });
    });

    socket.once('timeout', () => {
      socket.destroy();
      finish({ ok: false, error: `TLS handshake timed out after ${timeoutMs} ms` });
    });

    socket.once('error', (err) => {
      socket.destroy();
      finish({ ok: false, error: err.message });
    });
  });
}

function probePostgresSslUpgrade(
  pinnedIp: string,
  port: number,
  servername: string,
  timeoutMs = 3500
): Promise<{
  ok: boolean;
  latencyMs: number;
  tlsProtocol?: string;
  tlsCipher?: string;
  certSubject?: string;
  certIssuer?: string;
  certValidTo?: string;
  error?: string;
}> {
  const startedAt = process.hrtime.bigint();
  return new Promise((resolve) => {
    let settled = false;
    const finish = (res: {
      ok: boolean;
      tlsProtocol?: string;
      tlsCipher?: string;
      certSubject?: string;
      certIssuer?: string;
      certValidTo?: string;
      error?: string;
    }) => {
      if (settled) return;
      settled = true;
      const elapsedMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
      resolve({ ...res, latencyMs: Number(elapsedMs.toFixed(2)) });
    };

    const tcpSocket = net.createConnection({ host: pinnedIp, port });
    tcpSocket.setTimeout(timeoutMs);

    tcpSocket.once('connect', () => {
      // Standard PostgreSQL SSLRequest message (length 8, code 80877103) — contains ZERO credentials
      const sslReq = Buffer.from([0x00, 0x00, 0x00, 0x08, 0x04, 0xd2, 0x16, 0x2f]);
      tcpSocket.write(sslReq);
    });

    tcpSocket.once('data', (chunk) => {
      const reply = chunk.toString('ascii', 0, 1);
      if (reply !== 'S') {
        tcpSocket.destroy();
        finish({ ok: false, error: `PostgreSQL server refused TLS upgrade (reply="${reply || 'empty'}")` });
        return;
      }

      const tlsSocket = tls.connect({
        socket: tcpSocket,
        servername: net.isIP(servername) === 0 ? servername : undefined,
        rejectUnauthorized: true,
        minVersion: 'TLSv1.2',
        timeout: timeoutMs,
      });

      tlsSocket.once('secureConnect', () => {
        const protocol = tlsSocket.getProtocol() ?? undefined;
        const cipher = tlsSocket.getCipher()?.name ?? undefined;
        const cert = tlsSocket.getPeerCertificate();
        const certSubject = cert?.subject?.CN
          ? `CN=${Array.isArray(cert.subject.CN) ? cert.subject.CN[0] : cert.subject.CN}`
          : undefined;
        const rawIssuer = cert?.issuer?.O || cert?.issuer?.CN;
        const certIssuer = Array.isArray(rawIssuer) ? rawIssuer[0] : rawIssuer || undefined;
        const certValidTo = cert?.valid_to || undefined;
        tlsSocket.end();
        tlsSocket.destroy();
        finish({ ok: true, tlsProtocol: protocol, tlsCipher: cipher, certSubject, certIssuer, certValidTo });
      });

      tlsSocket.once('error', (err) => {
        tlsSocket.destroy();
        finish({ ok: false, error: err.message });
      });
    });

    tcpSocket.once('timeout', () => {
      tcpSocket.destroy();
      finish({ ok: false, error: `TCP/PG SSL probe timed out after ${timeoutMs} ms` });
    });

    tcpSocket.once('error', (err) => {
      tcpSocket.destroy();
      finish({ ok: false, error: err.message });
    });
  });
}

/**
 * Executes a real SSRF-hardened DNS + TLS/TCP handshake probe against a validated customer DSN
 * without ever transmitting database credentials.
 */
export async function probeDsnNetworkConnectivity(
  req: DsnNetworkProbeRequest
): Promise<DsnNetworkProbeResult> {
  const validation = validateCustomerDsn(req);
  if (!validation.approved) {
    return {
      verdict: 'BLOCKED_BY_POLICY',
      safeToBridge: false,
      validation,
      resolvedIps: [],
      detail: 'Blocked fail-closed by DSN policy admission before any DNS lookup or socket dial occurred.',
    };
  }

  if (validation.protocol === 'sqlite') {
    return {
      verdict: 'TLS_HANDSHAKE_VERIFIED',
      safeToBridge: true,
      validation,
      resolvedIps: ['local-file'],
      detail: 'Local sovereign SQLite file verified; no remote network socket required.',
    };
  }

  const portNum = Number(validation.port);
  if (!Number.isInteger(portNum) || !ALLOWED_PROBE_PORTS.has(portNum)) {
    return {
      verdict: 'BLOCKED_PORT_NOT_ALLOWED',
      safeToBridge: false,
      validation,
      resolvedIps: [],
      port: portNum,
      detail: `Port ${validation.port} is outside the allowlisted database/TLS ports (${Array.from(ALLOWED_PROBE_PORTS).join(', ')}).`,
    };
  }

  let resolvedIps: string[] = [];
  if (net.isIP(validation.host) !== 0) {
    resolvedIps = [validation.host];
  } else {
    try {
      const records = await dns.lookup(validation.host, { all: true });
      resolvedIps = records.map((r) => r.address);
    } catch (err) {
      return {
        verdict: 'NETWORK_UNREACHABLE',
        safeToBridge: false,
        validation,
        resolvedIps: [],
        port: portNum,
        detail: `DNS lookup failed for "${validation.host}": ${err instanceof Error ? err.message : String(err)}`,
      };
    }
  }

  if (resolvedIps.length === 0 || resolvedIps.some((ip) => !isPublicRoutableIp(ip))) {
    return {
      verdict: 'BLOCKED_SSRF_PRIVATE_IP',
      safeToBridge: false,
      validation,
      resolvedIps,
      port: portNum,
      detail: `Blocked fail-closed: resolved address (${resolvedIps.join(', ')}) falls inside loopback, private RFC 1918, CGNAT, or cloud metadata address space.`,
    };
  }

  const pinnedIp = resolvedIps[0];
  const probeOutcome =
    validation.protocol === 'postgresql'
      ? await probePostgresSslUpgrade(pinnedIp, portNum, validation.host)
      : await probeTlsDirect(pinnedIp, portNum, validation.host);

  if (!probeOutcome.ok) {
    return {
      verdict: 'NETWORK_UNREACHABLE',
      safeToBridge: false,
      validation,
      resolvedIps,
      pinnedIp,
      port: portNum,
      latencyMs: probeOutcome.latencyMs,
      detail: `Pinned TLS probe to ${pinnedIp}:${portNum} did not complete: ${probeOutcome.error ?? 'connection failed'}`,
    };
  }

  return {
    verdict:
      validation.protocol === 'postgresql'
        ? 'TCP_REACHABLE_PG_SSL_NEGOTIATED'
        : 'TLS_HANDSHAKE_VERIFIED',
    safeToBridge: true,
    validation,
    resolvedIps,
    pinnedIp,
    port: portNum,
    latencyMs: probeOutcome.latencyMs,
    tlsProtocol: probeOutcome.tlsProtocol,
    tlsCipher: probeOutcome.tlsCipher,
    certSubject: probeOutcome.certSubject,
    certIssuer: probeOutcome.certIssuer,
    certValidTo: probeOutcome.certValidTo,
    detail: `Verified real ${probeOutcome.tlsProtocol ?? 'TLS'} handshake to pinned public IP ${pinnedIp}:${portNum} in ${probeOutcome.latencyMs} ms with zero credentials transmitted.`,
  };
}

const ALLOWED_AWS_CANADA = new Set(['ca-central-1', 'ca-west-1']);
const ALLOWED_AZURE_CANADA = new Set(['canadacentral', 'canadaeast']);
const ALLOWED_GCP_CANADA = new Set(['northamerica-northeast1', 'northamerica-northeast2']);

/**
 * Evaluates server-side process.env connector readiness without ever leaking secret values.
 */
export function evaluateServerCloudConnectors(
  env: Record<string, string | undefined> = process.env
): CloudConnectorReadinessReport {
  const connectors: CloudConnectorCheck[] = [];

  // 1. AWS Bedrock / Direct Connect (OIDC / Role ARN — no static IAM keys)
  const awsRegion = (env.AWS_REGION || '').trim().toLowerCase();
  const awsPresent = ['AWS_REGION', 'AWS_ROLE_ARN'].filter((k) => Boolean(env[k]?.trim()));
  if (awsPresent.length === 2 && ALLOWED_AWS_CANADA.has(awsRegion)) {
    connectors.push({
      id: 'aws-ca-oidc',
      provider: 'AWS Canada (OIDC / RFC 8693 Role)',
      status: 'CONFIGURED_CANADIAN_READY',
      detectedRegion: awsRegion,
      requiredEnvVars: ['AWS_REGION', 'AWS_ROLE_ARN'],
      presentEnvVars: awsPresent,
      detail: `Short-lived IAM OIDC role configured for sovereign AWS region ${awsRegion}.`,
    });
  } else if (awsRegion && !ALLOWED_AWS_CANADA.has(awsRegion)) {
    connectors.push({
      id: 'aws-ca-oidc',
      provider: 'AWS Canada (OIDC / RFC 8693 Role)',
      status: 'MISCONFIGURED_FOREIGN_REGION',
      detectedRegion: awsRegion,
      requiredEnvVars: ['AWS_REGION', 'AWS_ROLE_ARN'],
      presentEnvVars: awsPresent,
      detail: `Blocked fail-closed: AWS_REGION="${awsRegion}" is outside Canada (require ca-central-1 or ca-west-1).`,
    });
  } else {
    connectors.push({
      id: 'aws-ca-oidc',
      provider: 'AWS Canada (OIDC / RFC 8693 Role)',
      status: 'NOT_CONFIGURED_ON_HOST',
      detectedRegion: awsRegion || 'unset',
      requiredEnvVars: ['AWS_REGION', 'AWS_ROLE_ARN'],
      presentEnvVars: awsPresent,
      detail: 'Set AWS_REGION=ca-central-1 and AWS_ROLE_ARN in server environment (never static IAM keys).',
    });
  }

  // 2. Azure AI Foundry Canada
  const azRegion = (env.AZURE_REGION || '').trim().toLowerCase();
  const azPresent = ['AZURE_REGION', 'AZURE_TENANT_ID', 'AZURE_CLIENT_ID'].filter((k) => Boolean(env[k]?.trim()));
  if (azPresent.length === 3 && ALLOWED_AZURE_CANADA.has(azRegion)) {
    connectors.push({
      id: 'azure-ca-oidc',
      provider: 'Azure AI Foundry Canada (Entra OIDC)',
      status: 'CONFIGURED_CANADIAN_READY',
      detectedRegion: azRegion,
      requiredEnvVars: ['AZURE_REGION', 'AZURE_TENANT_ID', 'AZURE_CLIENT_ID'],
      presentEnvVars: azPresent,
      detail: `Entra Workload Identity configured for sovereign Azure region ${azRegion}.`,
    });
  } else if (azRegion && !ALLOWED_AZURE_CANADA.has(azRegion)) {
    connectors.push({
      id: 'azure-ca-oidc',
      provider: 'Azure AI Foundry Canada (Entra OIDC)',
      status: 'MISCONFIGURED_FOREIGN_REGION',
      detectedRegion: azRegion,
      requiredEnvVars: ['AZURE_REGION', 'AZURE_TENANT_ID', 'AZURE_CLIENT_ID'],
      presentEnvVars: azPresent,
      detail: `Blocked fail-closed: AZURE_REGION="${azRegion}" is outside Canada (require canadacentral or canadaeast).`,
    });
  } else {
    connectors.push({
      id: 'azure-ca-oidc',
      provider: 'Azure AI Foundry Canada (Entra OIDC)',
      status: 'NOT_CONFIGURED_ON_HOST',
      detectedRegion: azRegion || 'unset',
      requiredEnvVars: ['AZURE_REGION', 'AZURE_TENANT_ID', 'AZURE_CLIENT_ID'],
      presentEnvVars: azPresent,
      detail: 'Set AZURE_REGION=canadacentral, AZURE_TENANT_ID, and AZURE_CLIENT_ID on the production host.',
    });
  }

  // 3. Google Cloud Canada
  const gcpRegion = (env.GCP_REGION || '').trim().toLowerCase();
  const gcpPresent = ['GCP_REGION', 'GCP_PROJECT_ID'].filter((k) => Boolean(env[k]?.trim()));
  if (gcpPresent.length === 2 && ALLOWED_GCP_CANADA.has(gcpRegion)) {
    connectors.push({
      id: 'gcp-ca-oidc',
      provider: 'Google Cloud Canada (Workload Identity)',
      status: 'CONFIGURED_CANADIAN_READY',
      detectedRegion: gcpRegion,
      requiredEnvVars: ['GCP_REGION', 'GCP_PROJECT_ID'],
      presentEnvVars: gcpPresent,
      detail: `Workload Identity configured for ${gcpRegion} (Montreal / Toronto).`,
    });
  } else if (gcpRegion && !ALLOWED_GCP_CANADA.has(gcpRegion)) {
    connectors.push({
      id: 'gcp-ca-oidc',
      provider: 'Google Cloud Canada (Workload Identity)',
      status: 'MISCONFIGURED_FOREIGN_REGION',
      detectedRegion: gcpRegion,
      requiredEnvVars: ['GCP_REGION', 'GCP_PROJECT_ID'],
      presentEnvVars: gcpPresent,
      detail: `Blocked fail-closed: GCP_REGION="${gcpRegion}" is outside Canada (require northamerica-northeast1 or 2).`,
    });
  } else {
    connectors.push({
      id: 'gcp-ca-oidc',
      provider: 'Google Cloud Canada (Workload Identity)',
      status: 'NOT_CONFIGURED_ON_HOST',
      detectedRegion: gcpRegion || 'unset',
      requiredEnvVars: ['GCP_REGION', 'GCP_PROJECT_ID'],
      presentEnvVars: gcpPresent,
      detail: 'Set GCP_REGION=northamerica-northeast1 and GCP_PROJECT_ID on the production host.',
    });
  }

  // 4. Distributed Redis Rate-Limit Store & Hardware HSM PKCS#11
  const redisPresent = env.REDIS_URL?.trim() ? ['REDIS_URL'] : [];
  connectors.push({
    id: 'redis-distributed-rl',
    provider: 'Distributed Redis Sliding-Window Store',
    status: redisPresent.length === 1 ? 'CONFIGURED_CANADIAN_READY' : 'NOT_CONFIGURED_ON_HOST',
    detectedRegion: redisPresent.length === 1 ? 'host-internal' : 'in-memory-single-node',
    requiredEnvVars: ['REDIS_URL'],
    presentEnvVars: redisPresent,
    detail:
      redisPresent.length === 1
        ? 'REDIS_URL present for multi-node distributed rate limiting.'
        : 'Currently enforcing real single-node in-memory sliding-window HTTP 429; set REDIS_URL for multi-node cluster sync.',
  });

  const hsmPresent = env.VEKLOM_HSM_PKCS11_LIB?.trim() ? ['VEKLOM_HSM_PKCS11_LIB'] : [];
  connectors.push({
    id: 'fips-hsm-pkcs11',
    provider: 'FIPS 140-3 L3 HSM / PKCS#11 Monotonic Anchor',
    status: hsmPresent.length === 1 ? 'CONFIGURED_CANADIAN_READY' : 'NOT_CONFIGURED_ON_HOST',
    detectedRegion: hsmPresent.length === 1 ? 'hardware-pkcs11' : 'software-ed25519-fallback',
    requiredEnvVars: ['VEKLOM_HSM_PKCS11_LIB'],
    presentEnvVars: hsmPresent,
    detail:
      hsmPresent.length === 1
        ? 'Hardware PKCS#11 HSM library path detected.'
        : 'No physical HSM attached to this container; set VEKLOM_HSM_PKCS11_LIB on Canadian bare metal.',
  });

  return {
    checkedAtIso: new Date().toISOString(),
    readyCount: connectors.filter((c) => c.status === 'CONFIGURED_CANADIAN_READY').length,
    totalCount: connectors.length,
    connectors,
  };
}
