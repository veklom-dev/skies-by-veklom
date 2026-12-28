import crypto from 'node:crypto';

export type SkiesTier = 'free' | 'pro' | 'enterprise';

export interface FairUsageQuotaDecision {
  allowed: boolean;
  tier: SkiesTier;
  utcDay: string;
  used: number;
  limit: number;
  remaining: number;
}

export interface SkiesLicensePayload {
  sub: string;
  tier: SkiesTier;
  issuedAt: number;
  expiresAt: number;
  stripeSessionId?: string;
}

export interface BillingStatusSnapshot {
  provider: 'stripe';
  stripeConfigured: boolean;
  webhookConfigured: boolean;
  x402Enabled: boolean;
  freeDailyQuota: number;
  tiers: Array<{
    id: SkiesTier;
    name: string;
    dailyMeteredLimit: number;
    priceConfigured: boolean;
  }>;
}

function getSigningSecret(): string {
  return (
    process.env.SKIES_LICENSE_SECRET?.trim() ||
    process.env.STRIPE_WEBHOOK_SECRET?.trim() ||
    'veklom-skies-local-dev-ephemeral-secret'
  );
}

export function getUtcDayKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function mintSkiesLicenseKey(payload: SkiesLicensePayload): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(body)
    .digest('base64url');
  return `vk_skies_${payload.tier}_${body}.${sig}`;
}

export function verifySkiesLicenseKey(
  token: string | undefined | null,
  nowMs = Date.now(),
): { valid: boolean; payload?: SkiesLicensePayload; reason?: string } {
  if (!token || typeof token !== 'string') {
    return { valid: false, reason: 'MISSING_TOKEN' };
  }
  const match = token.trim().match(/^vk_skies_(?:free|pro|enterprise)_([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/);
  if (!match) {
    return { valid: false, reason: 'MALFORMED_TOKEN' };
  }
  const [, body, sig] = match;
  const expected = crypto
    .createHmac('sha256', getSigningSecret())
    .update(body)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { valid: false, reason: 'INVALID_SIGNATURE' };
  }
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SkiesLicensePayload;
    if (!parsed.tier || typeof parsed.expiresAt !== 'number') {
      return { valid: false, reason: 'INVALID_PAYLOAD' };
    }
    if (nowMs > parsed.expiresAt) {
      return { valid: false, reason: 'TOKEN_EXPIRED' };
    }
    return { valid: true, payload: parsed };
  } catch {
    return { valid: false, reason: 'CORRUPT_PAYLOAD' };
  }
}

export function verifyStripeWebhookSignature(
  rawBody: string,
  signatureHeader: string | undefined,
  webhookSecret: string,
  nowSec = Math.floor(Date.now() / 1000),
  toleranceSec = 300,
): { valid: boolean; reason?: string } {
  if (!signatureHeader || !webhookSecret) {
    return { valid: false, reason: 'MISSING_SIGNATURE_OR_SECRET' };
  }
  const parts = signatureHeader.split(',').map((p) => p.trim());
  const timestampPart = parts.find((p) => p.startsWith('t='));
  const v1Parts = parts.filter((p) => p.startsWith('v1=')).map((p) => p.slice(3));
  if (!timestampPart || v1Parts.length === 0) {
    return { valid: false, reason: 'MALFORMED_STRIPE_SIGNATURE' };
  }
  const ts = Number(timestampPart.slice(2));
  if (!Number.isFinite(ts) || Math.abs(nowSec - ts) > toleranceSec) {
    return { valid: false, reason: 'TIMESTAMP_OUT_OF_TOLERANCE' };
  }
  const signedPayload = `${ts}.${rawBody}`;
  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(signedPayload, 'utf8')
    .digest('hex');
  const expBuf = Buffer.from(expected, 'hex');
  for (const candidate of v1Parts) {
    if (!/^[0-9a-fA-F]+$/.test(candidate)) continue;
    const candBuf = Buffer.from(candidate, 'hex');
    if (candBuf.length === expBuf.length && crypto.timingSafeEqual(candBuf, expBuf)) {
      return { valid: true };
    }
  }
  return { valid: false, reason: 'SIGNATURE_MISMATCH' };
}

export class FairUsageQuotaMeter {
  private readonly usage = new Map<string, number>();
  private readonly freeDailyLimit: number;
  private readonly proDailyLimit: number;
  private readonly enterpriseDailyLimit: number;

  constructor(freeDailyLimit = 25, proDailyLimit = 5_000, enterpriseDailyLimit = 100_000) {
    this.freeDailyLimit = freeDailyLimit;
    this.proDailyLimit = proDailyLimit;
    this.enterpriseDailyLimit = enterpriseDailyLimit;
  }

  public getLimitForTier(tier: SkiesTier): number {
    if (tier === 'enterprise') return this.enterpriseDailyLimit;
    if (tier === 'pro') return this.proDailyLimit;
    return this.freeDailyLimit;
  }

  public consume(clientKey: string, tier: SkiesTier, now = new Date()): FairUsageQuotaDecision {
    const utcDay = getUtcDayKey(now);
    const limit = this.getLimitForTier(tier);
    const mapKey = `${utcDay}:${tier}:${clientKey}`;
    const current = this.usage.get(mapKey) ?? 0;

    if (current >= limit) {
      return {
        allowed: false,
        tier,
        utcDay,
        used: current,
        limit,
        remaining: 0,
      };
    }

    const next = current + 1;
    this.usage.set(mapKey, next);
    return {
      allowed: true,
      tier,
      utcDay,
      used: next,
      limit,
      remaining: Math.max(0, limit - next),
    };
  }
}

export function getBillingStatusSnapshot(): BillingStatusSnapshot {
  const stripeKey = process.env.STRIPE_SECRET_KEY?.trim() || '';
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim() || '';
  const proPrice = process.env.STRIPE_PRICE_SKIES_PRO?.trim() || '';
  const entPrice = process.env.STRIPE_PRICE_SKIES_ENTERPRISE?.trim() || '';

  return {
    provider: 'stripe',
    stripeConfigured: stripeKey.length >= 12,
    webhookConfigured: webhookSecret.length >= 12,
    x402Enabled: true,
    freeDailyQuota: Number(process.env.SKIES_FREE_DAILY_QUOTA || 25),
    tiers: [
      {
        id: 'free',
        name: 'Evaluator (Free)',
        dailyMeteredLimit: Number(process.env.SKIES_FREE_DAILY_QUOTA || 25),
        priceConfigured: true,
      },
      {
        id: 'pro',
        name: 'Skies Pro',
        dailyMeteredLimit: 5_000,
        priceConfigured: proPrice.length > 0,
      },
      {
        id: 'enterprise',
        name: 'Skies Sovereign Enterprise',
        dailyMeteredLimit: 100_000,
        priceConfigured: entPrice.length > 0,
      },
    ],
  };
}
