/**
 * src/engine/skiesHolidayGiftPack.ts
 *
 * Permanent December 25 (Christmas Day) Community Pledge & Sovereign Starter Blueprints
 * for Skies by Veklom — zero-strings-attached engineering artifacts that Free and Paid
 * users alike can download and keep forever.
 */

export interface SkiesHolidayBlueprint {
  id: string;
  title: string;
  subtitle: string;
  filename: string;
  mimeType: string;
  badge: string;
  content: string;
}

export const SKIES_COMMUNITY_PLEDGE = {
  headline: 'Thank You for Trusting Skies by Veklom',
  subheadline:
    'We value your support. Here is what we pledge to every builder, operator, and team in our community—free or paid—and a permanent gift on us.',
  pledges: [
    {
      title: 'Your Trust Is Sacred',
      body: 'Zero trackers, zero selling your data, and ACSC ISM 2026-12 security baselines for everyone—never locked behind an enterprise paywall.',
    },
    {
      title: 'A Level Playing Field',
      body: 'Solo builders, students, and independent teams get real, deterministic sovereign sandboxes and policy engines—not crippled demos.',
    },
    {
      title: 'Proof Over Hype',
      body: 'We will always show the real tests, real hashes, and honest fail-closed verification—never fake passes or shortcuts.',
    },
    {
      title: 'Built for the Long Term',
      body: 'Treat people how you want to be treated. We put users ahead of easy profits and are building to last decades with our community.',
    },
    {
      title: 'Never Leave Anyone Behind',
      body: 'Our founder grew up in foster care. As Veklom grows, we pledge to dedicate real resources to youth in foster care and forgotten kids—so they never feel left behind.',
    },
  ],
  closingNote:
    'We value your support and thank you for trusting us. Here is something on us—no strings attached, nothing expected back—just our way of saying thank you for being part of this community.',
};

export const SKIES_HOLIDAY_BLUEPRINTS: SkiesHolidayBlueprint[] = [
  {
    id: 'acsc-ism-zero-tracker-policy',
    title: 'ACSC ISM 2026-12 Zero-Tracker Policy Pack',
    subtitle: 'Default-deny outbound allowlist + strict Electron/browser session hardening JSON',
    filename: 'skies-acsc-ism-2026-12-zero-tracker-policy.json',
    mimeType: 'application/json',
    badge: 'Security · ACSC ISM',
    content: JSON.stringify(
      {
        schema: 'skies.veklom.policy/v1',
        profile: 'ACSC-ISM-2026-12-Zero-Tracker',
        mode: 'default-deny',
        allowedOutboundHosts: [
          '127.0.0.1',
          'localhost',
          'generativelanguage.googleapis.com',
          'api.stripe.com',
        ],
        electronSessionHardening: {
          sandbox: true,
          contextIsolation: true,
          nodeIntegration: false,
          webviewTag: false,
          allowRunningInsecureContent: false,
          permissionRequestHandler: 'default-deny',
          willNavigatePolicy: 'loopback-only',
          externalLinks: 'https-only',
        },
        aiTrainingConsentHeader: 'X-Skies-AI-Training-Consent: opt-out',
        license: 'MIT — Gift from Skies by Veklom Community',
      },
      null,
      2
    ),
  },
  {
    id: 'mode-a-bilingual-pii-guardrail',
    title: 'Mode A Bilingual RAMQ / SIN PII Guardrail',
    subtitle: 'Ready-to-drop TypeScript tokenizer pattern for Canadian/Quebec zero-leakage AI prompts',
    filename: 'skies-mode-a-pii-guardrail.ts',
    mimeType: 'text/typescript',
    badge: 'Privacy · Law 25 / PIPEDA',
    content: `/**
 * Skies by Veklom — Mode A Bilingual PII Tokenizer (Community Gift Edition)
 * Strips Canadian SIN & Quebec RAMQ identifiers before any prompt leaves your boundary.
 */
const SIN_REGEX = /\\b\\d{3}[-\\s]?\\d{3}[-\\s]?\\d{3}\\b/g;
const RAMQ_REGEX = /\\b[A-Z]{4}\\s?\\d{4}\\s?\\d{4}\\b/gi;

export function tokenizeSovereignPrompt(input: string): {
  sanitized: string;
  redactedCount: number;
} {
  let redactedCount = 0;
  const sanitized = input
    .replace(SIN_REGEX, () => {
      redactedCount += 1;
      return '[SKIES_TOKEN_SIN]';
    })
    .replace(RAMQ_REGEX, () => {
      redactedCount += 1;
      return '[SKIES_TOKEN_RAMQ]';
    });
  return { sanitized, redactedCount };
}
`,
  },
  {
    id: 'firecracker-cow-cell-manifest',
    title: 'Firecracker + CoW VirtualDB Cell Manifest',
    subtitle: 'Drop-in MicroVM isolation + 0-byte baseline disk mutation manifest for sovereign agents',
    filename: 'skies-firecracker-cow-cell.json',
    mimeType: 'application/json',
    badge: 'Runtime · MicroVM',
    content: JSON.stringify(
      {
        schema: 'skies.veklom.cell/v1',
        runtime: 'firecracker-deltabox',
        isolation: {
          hardwareKvmRequired: true,
          rootfsReadOnly: true,
          expectedWriteErrno: 'EROFS',
          networkNamespace: 'loopback-only',
          egressPolicy: 'zero-external-packets',
        },
        virtualDb: {
          engine: 'cow-sqlite-postgres-valkey',
          baselineDiskMutationBytes: 0,
          inTransactionEcaGuard: true,
        },
        vlinkTransport: {
          protocol: 'QUIC',
          port: 443,
          logicalChannel: 100000,
        },
        license: 'MIT — Gift from Skies by Veklom Community',
      },
      null,
      2
    ),
  },
];

const CLAIM_STORAGE_KEY = 'skies_veklom_founding_community_claim_v1';

export interface HolidayClaimRecord {
  claimed: boolean;
  claimedAtIso: string | null;
  badge: string;
}

export function getHolidayClaimRecord(): HolidayClaimRecord {
  try {
    const raw = window.localStorage.getItem(CLAIM_STORAGE_KEY);
    if (!raw) return { claimed: false, claimedAtIso: null, badge: 'Founding Community Supporter' };
    const parsed = JSON.parse(raw) as Partial<HolidayClaimRecord>;
    return {
      claimed: Boolean(parsed.claimed),
      claimedAtIso: typeof parsed.claimedAtIso === 'string' ? parsed.claimedAtIso : null,
      badge: parsed.badge || 'Founding Community Supporter',
    };
  } catch {
    return { claimed: false, claimedAtIso: null, badge: 'Founding Community Supporter' };
  }
}

export function saveHolidayClaimRecord(): HolidayClaimRecord {
  const rec: HolidayClaimRecord = {
    claimed: true,
    claimedAtIso: new Date().toISOString(),
    badge: 'Founding Community Supporter',
  };
  try {
    window.localStorage.setItem(CLAIM_STORAGE_KEY, JSON.stringify(rec));
  } catch {
    // ignore storage errors in private mode
  }
  return rec;
}
