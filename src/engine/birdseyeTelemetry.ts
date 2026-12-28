import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface BirdseyeEvent {
  ts: string;
  utcDay: string;
  method: string;
  path: string;
  status: number;
  latencyMs: number;
  country: string;
  refHost: string;
  device: 'mobile' | 'desktop' | 'bot' | 'api';
}

export interface BirdseyeSummary {
  utcDay: string;
  totalEvents: number;
  byPath: Record<string, number>;
  byDevice: Record<string, number>;
  byCountry: Record<string, number>;
  byRefHost: Record<string, number>;
  errorCount: number;
  avgLatencyMs: number;
}

const BOT_RE = /bot|crawl|spider|slurp|curl|wget|powershell|monitor|health|uptime/i;
const MOBILE_RE = /iphone|android|ipad|mobile/i;
const COUNTRY_RE = /^[A-Z0-9]{2,8}$/;

export function classifyDevice(userAgent: string | undefined, reqPath: string): BirdseyeEvent['device'] {
  if (reqPath.startsWith('/api/') || reqPath.startsWith('/v1/')) return 'api';
  const ua = userAgent || '';
  if (!ua || BOT_RE.test(ua)) return 'bot';
  if (MOBILE_RE.test(ua)) return 'mobile';
  return 'desktop';
}

export function extractRefHost(referer: string | undefined): string {
  if (!referer) return 'direct';
  try {
    return new URL(referer).hostname.replace(/^www\./, '').toLowerCase() || 'direct';
  } catch {
    return 'direct';
  }
}

export function shouldRecordBirdseyePath(reqPath: string): boolean {
  if (!reqPath) return true;
  const raw = reqPath.split(/[?#]/, 1)[0].toLowerCase();
  const normalized = raw.length > 1 ? raw.replace(/\/+$/, '') || '/' : raw || '/';
  if (
    normalized === '/v1/analytics/birdseye' ||
    normalized.startsWith('/v1/analytics/birdseye/')
  ) {
    return false;
  }
  if (
    normalized === '/v1/corridor/stream' ||
    normalized === '/v1/substrate/metrics/stream' ||
    normalized.endsWith('/stream')
  ) {
    return false;
  }
  if (
    normalized === '/assets' ||
    normalized.startsWith('/assets/') ||
    normalized.startsWith('/@') ||
    normalized === '/node_modules' ||
    normalized.startsWith('/node_modules/') ||
    normalized === '/src' ||
    normalized.startsWith('/src/') ||
    normalized === '/favicon.ico'
  ) {
    return false;
  }
  return true;
}

export function buildZeroPiiBirdseyeEvent(input: {
  method: string;
  path: string;
  status: number;
  latencyMs: number;
  cfIpCountry?: string;
  userAgent?: string;
  referer?: string;
}): Omit<BirdseyeEvent, 'ts' | 'utcDay'> {
  const method = (input.method || 'GET').trim().toUpperCase().slice(0, 12) || 'GET';
  const rawPath = (input.path || '/').split('?')[0] || '/';
  const cleanPath = rawPath.slice(0, 160) || '/';
  const status = Number.isFinite(input.status) ? Math.trunc(input.status) : 0;
  const latencyMs =
    Number.isFinite(input.latencyMs) && input.latencyMs >= 0
      ? Math.round(input.latencyMs * 100) / 100
      : 0;
  const normalizedCountry = (input.cfIpCountry ?? '').trim().toUpperCase();
  const country = COUNTRY_RE.test(normalizedCountry) ? normalizedCountry : 'UNKNOWN';

  return {
    method,
    path: cleanPath,
    status,
    latencyMs,
    country,
    refHost: extractRefHost(input.referer),
    device: classifyDevice(input.userAgent, cleanPath),
  };
}

export function verifyBirdseyeApiKey(
  authHeader: string | undefined,
  apiKeyHeader: string | undefined,
  expectedKeys: readonly string[],
): { authorized: boolean; reason: 'ok' | 'not_configured' | 'missing_token' | 'invalid_token' } {
  const validExpected = expectedKeys
    .map((k) => (typeof k === 'string' ? k.trim() : ''))
    .filter((k) => k.length > 0);

  if (validExpected.length === 0) {
    return { authorized: false, reason: 'not_configured' };
  }

  let candidate = '';
  if (typeof authHeader === 'string' && authHeader.trim().length > 0) {
    const bearerMatch = /^bearer\s+(.+)$/i.exec(authHeader.trim());
    if (bearerMatch) {
      candidate = bearerMatch[1].trim();
    }
  }
  if (!candidate && typeof apiKeyHeader === 'string' && apiKeyHeader.trim().length > 0) {
    candidate = apiKeyHeader.trim();
  }

  if (!candidate) {
    return { authorized: false, reason: 'missing_token' };
  }

  const candidateDigest = crypto.createHash('sha256').update(candidate, 'utf8').digest();
  let matched = false;
  for (const expected of validExpected) {
    const expectedDigest = crypto.createHash('sha256').update(expected, 'utf8').digest();
    if (crypto.timingSafeEqual(candidateDigest, expectedDigest)) {
      matched = true;
    }
  }

  return matched
    ? { authorized: true, reason: 'ok' }
    : { authorized: false, reason: 'invalid_token' };
}

function incrementBucket(bucket: Record<string, number>, key: string): void {
  const prev = Object.hasOwn(bucket, key) ? bucket[key] : 0;
  Object.defineProperty(bucket, key, {
    value: prev + 1,
    enumerable: true,
    writable: true,
    configurable: true,
  });
}

export class BirdseyeTelemetry {
  private readonly logPath: string;

  constructor(logPath: string) {
    this.logPath = logPath;
    fs.mkdirSync(path.dirname(logPath), { recursive: true });
  }

  public record(event: Omit<BirdseyeEvent, 'ts' | 'utcDay'>, now = new Date()): void {
    const entry: BirdseyeEvent = {
      ts: now.toISOString(),
      utcDay: now.toISOString().slice(0, 10),
      ...event,
    };
    fs.mkdirSync(path.dirname(this.logPath), { recursive: true });
    fs.appendFileSync(this.logPath, `${JSON.stringify(entry)}\n`, 'utf8');
  }

  public summarize(utcDay = new Date().toISOString().slice(0, 10)): BirdseyeSummary {
    const summary: BirdseyeSummary = {
      utcDay,
      totalEvents: 0,
      byPath: {},
      byDevice: {},
      byCountry: {},
      byRefHost: {},
      errorCount: 0,
      avgLatencyMs: 0,
    };
    if (!fs.existsSync(this.logPath)) return summary;

    let latencySum = 0;
    const lines = fs.readFileSync(this.logPath, 'utf8').split('\n');
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const ev = JSON.parse(line) as BirdseyeEvent;
        if (ev.utcDay !== utcDay) continue;
        summary.totalEvents++;
        incrementBucket(summary.byPath, ev.path);
        incrementBucket(summary.byDevice, ev.device);
        incrementBucket(summary.byCountry, ev.country);
        incrementBucket(summary.byRefHost, ev.refHost);
        if (ev.status >= 400) summary.errorCount++;
        latencySum += ev.latencyMs;
      } catch {
        // skip malformed line
      }
    }
    summary.avgLatencyMs =
      summary.totalEvents > 0 ? Math.round((latencySum / summary.totalEvents) * 100) / 100 : 0;
    return summary;
  }
}
