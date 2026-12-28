export interface KeyBypassMethod {
  id: string;
  method: string;
  emulates: string;
  worksFor: string;
  hardLimits: string;
}

export interface HardwareKeyFeatureRow {
  feature: string;
  securityKeyCNfc: string;
  yubiKey5CNfc: string;
}

export interface CanadianRetailCheck {
  seller: string;
  skuOrModel: string;
  price: string;
  verdict: 'safe' | 'caution' | 'trap';
  note: string;
}

export interface StartupCreditProgram {
  id: string;
  program: string;
  bootstrappedTier: string;
  maxUsd: number;
  coveredAndExclusions: string;
  requirementsAndBlockers: string;
  requiresCard: boolean;
  requiresDomainAndSite: boolean;
  requiresLegalEntityForMax: boolean;
  finePrintWarning: string;
}

export interface WeekOneSnippet {
  id: 'wsl2-kvm' | 'playwright-cdp' | 'virtual-fido' | 'ts-fetch-tee';
  label: string;
  filename: string;
  summary: string;
  code: string;
}

export interface WeekOneTask {
  id: string;
  window: 'Days 1–2' | 'Days 3–5' | 'Days 6–7';
  category: string;
  title: string;
  detail: string;
  costUsd: 0 | 29;
}

export interface CreditPrereqs {
  cardOnFile: boolean;
  registeredDomain: boolean;
  livePublicSite: boolean;
  legalEntity: boolean;
}

export interface CreditReadinessSummary {
  selectedMaxUsd: number;
  readyNowUsd: number;
  blockedProgramsCount: number;
  missingPrereqs: string[];
}

export const HARD_WALLS: { title: string; detail: string }[] = [
  {
    title: 'Hard Wall 1: Software Bypasses Are Strictly Dev/Test Only',
    detail:
      'Virtual authenticators and USB/IP emulators live in host RAM or browser storage — not a hardware secure element. They fail NIST SP 800-63-4 AAL3 hardware-attestation checks and must never protect real production accounts.',
  },
  {
    title: 'Hard Wall 2: Cloud Credits Require Card + Domain + Live Site',
    detail:
      'Bootstrapped programs offer $1,000–$10,000 each ($19,000 combined), but nearly all require a valid payment card on file, a registered domain email, and a live public site before releasing credits.',
  },
];

export const KEY_BYPASS_METHODS: KeyBypassMethod[] = [
  {
    id: 'cdp-playwright',
    method: 'Browser CDP / Playwright Virtual Authenticator',
    emulates: 'Software CTAP2 or U2F authenticator inside the browser',
    worksFor: 'WebAuthn passkey registration, login, conditional autofill, failure testing (Playwright 1.61.0 cross-browser API)',
    hardLimits: 'Browser-only; does not cover native OS/SSH prompts or real hardware attestation',
  },
  {
    id: 'virtual-fido',
    method: 'virtual-fido (Go USB/IP Emulator)',
    emulates: 'Virtual USB HID FIDO2/U2F token attached over local TCP',
    worksFor: 'Windows & Linux desktop browsers/apps needing a USB FIDO2/U2F token (passphrase-encrypted local file)',
    hardLimits: 'Beta software; invalidates hardware security; Windows 1903+ gates raw HID behind Admin elevation',
  },
  {
    id: 'windows-hello',
    method: 'Windows Hello (Built-in TPM)',
    emulates: "Platform authenticator bound to your PC's TPM (Win 10 1803+)",
    worksFor: 'Live WebAuthn userVerification: "required" flows for temporary real-account security at $0',
    hardLimits: 'Synced passkeys qualify for AAL2 only (fails NIST SP 800-63-4 AAL3); keys do not roam via USB-C/NFC',
  },
];

export const HARDWARE_KEY_COMPARISON: HardwareKeyFeatureRow[] = [
  {
    feature: 'FIDO2 / WebAuthn / CTAP2.1 / U2F',
    securityKeyCNfc: 'Yes (100 passkeys on FW 5.8)',
    yubiKey5CNfc: 'Yes (100 passkeys on FW 5.8)',
  },
  {
    feature: 'Cryptographic Curves (FIDO2)',
    securityKeyCNfc: 'P-256, P-384, Ed25519',
    yubiKey5CNfc: 'P-256, P-384, Ed25519',
  },
  {
    feature: 'OpenSSH ed25519-sk & Linux pam_u2f',
    securityKeyCNfc: 'Yes (identical behavior)',
    yubiKey5CNfc: 'Yes',
  },
  {
    feature: 'NIST AAL3 (non-FIPS environments)',
    securityKeyCNfc: 'Yes',
    yubiKey5CNfc: 'Yes',
  },
  {
    feature: 'Yubico Authenticator (OATH-TOTP/HOTP)',
    securityKeyCNfc: 'No (incompatible)',
    yubiKey5CNfc: 'Yes (64 OATH slots)',
  },
  {
    feature: 'Smart Card (PIV) & OpenPGP',
    securityKeyCNfc: 'No',
    yubiKey5CNfc: 'Yes (24 PIV certs, OpenPGP)',
  },
  {
    feature: 'HMAC-SHA1 Challenge-Response / OTP',
    securityKeyCNfc: 'No (no KeePassXC / Win local login)',
    yubiKey5CNfc: 'Yes (2 OTP slots)',
  },
  {
    feature: 'Hardware Serial Number',
    securityKeyCNfc: 'Unserialized',
    yubiKey5CNfc: 'Serialized',
  },
];

export const CANADIAN_RETAIL_CHECKS: CanadianRetailCheck[] = [
  {
    seller: 'Sentinel Identity / Best Buy Canada',
    skuOrModel: 'AN #100957 (Single Security Key C NFC)',
    price: '~$40 CAD (~$29 USD)',
    verdict: 'safe',
    note: 'Verify Firmware 5.7+ or 5.8 stock (cannot upgrade firmware post-purchase). Check Cloudflare SSH AAGUID caveat if using CF Zero Trust.',
  },
  {
    seller: 'Yubico.com Direct / Visions Electronics',
    skuOrModel: 'AN #100957 (USB-C) / USB-A $41 CAD',
    price: '$29 USD / $41 CAD',
    verdict: 'caution',
    note: 'Yubico.com free shipping to Canada requires $100+ USD order; Visions USB-A gets free shipping over $35 CAD.',
  },
  {
    seller: 'CDW.ca Mislabeled Tray Listing',
    skuOrModel: 'Mfg #100958 ("Packaged Quantity: 50")',
    price: '$46.99 CAD (Backordered)',
    verdict: 'trap',
    note: 'TRAP: #100958 is Yubico’s 50-key enterprise tray SKU ($1,450 USD). Single retail USB-C key is AN #100957.',
  },
  {
    seller: 'Newegg.ca Third-Party Marketplace',
    skuOrModel: 'Security Key C NFC (Reseller Markup)',
    price: '$85.20 CAD',
    verdict: 'trap',
    note: 'TRAP: Priced higher than a full multi-protocol YubiKey 5C NFC at Staples.ca ($82.99 CAD).',
  },
];

export const STARTUP_CREDIT_PROGRAMS: StartupCreditProgram[] = [
  {
    id: 'cloudflare',
    program: 'Cloudflare for Startups',
    bootstrappedTier: '$10,000 / 1 yr (Tier 3, <$1M raised)',
    maxUsd: 10000,
    coveredAndExclusions:
      'Workers, Durable Objects, Pages, R2 (zero egress, $10k cap). Workers AI excluded Dec 1; AI Gateway temporarily excluded.',
    requirementsAndBlockers: 'Live public site, domain-matched email, LinkedIn/X/GitHub, valid payment method (~48h review).',
    requiresCard: true,
    requiresDomainAndSite: true,
    requiresLegalEntityForMax: false,
    finePrintWarning:
      'Do not rely on Cloudflare credits for LLM inference (Workers AI excluded for incoming startups); route inference to AWS Bedrock, Foundry, or Anthropic.',
  },
  {
    id: 'microsoft',
    program: 'Microsoft for Startups',
    bootstrappedTier: '$200 instant (90d) → $5,000 verified',
    maxUsd: 5000,
    coveredAndExclusions:
      'Azure VMs, containers, Microsoft Foundry AI models; scales up to $150k via multi-workload milestones.',
    requirementsAndBlockers: 'Personal Microsoft account (no prior Azure), LinkedIn, legal business docs, physical credit/debit card.',
    requiresCard: true,
    requiresDomainAndSite: false,
    requiresLegalEntityForMax: true,
    finePrintWarning:
      'Late-2026 Learn docs set non-investor starter balance at $200 until legal entity verification unlocks the $5,000 tier.',
  },
  {
    id: 'google-cloud',
    program: 'Google Cloud Start',
    bootstrappedTier: 'Up to $2,000 / 1 yr',
    maxUsd: 2000,
    coveredAndExclusions: 'GCP compute/data and Gemini models; third-party models excluded.',
    requirementsAndBlockers: 'Working MVP, plans to seek funding, 18-char billing ID, domain-matched email.',
    requiresCard: true,
    requiresDomainAndSite: true,
    requiresLegalEntityForMax: false,
    finePrintWarning: 'Requires active GCP billing ID and working MVP before approval.',
  },
  {
    id: 'aws-activate',
    program: 'AWS Activate Founders',
    bootstrappedTier: '$1,000 (12–24 mo; up to $5k select)',
    maxUsd: 1000,
    coveredAndExclusions: 'EC2, ECS, SageMaker, and Claude on Amazon Bedrock.',
    requirementsAndBlockers: 'Active AWS account (card billed after credits), website or LinkedIn (2–7 business days).',
    requiresCard: true,
    requiresDomainAndSite: true,
    requiresLegalEntityForMax: false,
    finePrintWarning:
      'New post-July 2025 AWS accounts get up to $200 free credits. Skip the one-time $1,000 Founders claim if incorporating soon to get a Brex/Mercury Portfolio Org ID ($5K–$25K+).',
  },
  {
    id: 'claude-startups',
    program: 'Claude for Startups',
    bootstrappedTier: '$1,000 API (6 mo) + 1 yr Claude Team (5 seats)',
    maxUsd: 1000,
    coveredAndExclusions: 'First-party Anthropic API only (opened to bootstrapped founders Oct 6, 2026); no Bedrock/Vertex.',
    requirementsAndBlockers: 'Console account, company domain email, live product website, founded ≤5 years.',
    requiresCard: true,
    requiresDomainAndSite: true,
    requiresLegalEntityForMax: false,
    finePrintWarning: 'API credits expire in 6 months — time application right before heavy agent evaluation sprints.',
  },
];

export const ZERO_DOLLAR_CODE_SNIPPETS: WeekOneSnippet[] = [
  {
    id: 'wsl2-kvm',
    label: 'WSL2 KVM + CI',
    filename: '.wslconfig + kvm-setup.sh',
    summary:
      'Enable nested virtualization on Windows 11 WSL2 (avoid VMware Workstation concurrently) and avoid ARM GitHub runners (#14062) & Oracle A1 for Firecracker.',
    code: `# 1) Windows: C:\\Users\\<you>\\.wslconfig
[wsl2]
nestedVirtualization=true

# 2) Inside WSL2 or native Ubuntu 24.04:
lsmod | grep kvm
sudo setfacl -m u:\${USER}:rw /dev/kvm
# Verify Firecracker / Cilium Tetragon locally at $0

# 3) Free CI Rule (x86_64 ONLY — do NOT use ubuntu-24.04-arm, issue #14062):
# Add udev rule MODE="0666" for /dev/kvm on public x86_64 Ubuntu runners
# Fallback if public runner lacks KVM: WarpBuild ($10 free credits, nested-virtualization.enabled=true)
# Skip Oracle Cloud Always Free A1 ARM64 (no /dev/kvm, idle reclamation)`,
  },
  {
    id: 'playwright-cdp',
    label: 'Playwright CDP Auth',
    filename: 'virtual-webauthn.spec.ts',
    summary:
      'Emulate a CTAP2 USB Security Key C NFC in Playwright before page navigation, persist credentials, and test bogus signature / bad UV rejection paths at $0.',
    code: `import { test, expect } from '@playwright/test';

test('WebAuthn CTAP2 passkey & rejection paths ($0 hardware bypass)', async ({ page }) => {
  // Enable virtual authenticator BEFORE navigating so early navigator.credentials calls work
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('WebAuthn.enable');

  const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'usb', // emulates Security Key C NFC ("internal" for platform passkey)
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });

  await page.goto('http://localhost:3000');
  // Test server rejection path by flipping response override bits:
  await cdp.send('WebAuthn.setResponseOverrideBits', {
    authenticatorId,
    isBogusSignature: true,
    isBadUP: false,
    isBadUV: true,
  });
  // Capture credentials across runs with WebAuthn.getCredentials / WebAuthn.addCredential
  // (Or Playwright 1.61.0+ cross-browser browserContext.credentials API)
});`,
  },
  {
    id: 'virtual-fido',
    label: 'virtual-fido USB/IP',
    filename: 'virtual-fido-setup.sh',
    summary:
      'Attach a virtual USB HID FIDO2/U2F token to Windows or Linux desktop browsers via bulwarkid/virtual-fido (dev/test only — never use for production accounts).',
    code: `# bulwarkid/virtual-fido (MIT) — Local USB/IP FIDO2/U2F Software Token ($0)
git clone https://github.com/bulwarkid/virtual-fido.git
cd virtual-fido

# Linux: load kernel virtual host controller first
sudo modprobe vhci-hcd
sudo go run ./cmd/demo start

# Windows (requires Administrator elevation on Win 10 1903+ for HID):
# go run ./cmd/demo start
# Presence prompts are approved in your terminal; credentials encrypted locally.
# Alternatives: webauthn-authenticator-rs (v0.6.2 softpasskey/win10), adessoSE/softauthn`,
  },
  {
    id: 'ts-fetch-tee',
    label: 'TS fetch + Stream tee()',
    filename: 'skies-sse-proxy.mts',
    summary:
      'Intercept Anthropic/OpenAI TypeScript SDK native fetch calls and fork ReadableStream via response.body.tee() for non-blocking SSE telemetry & mock testing at $0.',
    code: `// Node 22.6+ (--experimental-strip-types) · Zero API spend with mock SSE streams
export function createSkiesTelemetryFetch(
  baseFetch: typeof fetch = globalThis.fetch,
  onSseChunk: (chunk: string) => void
): typeof fetch {
  return async (input, init) => {
    const response = await baseFetch(input, init);
    if (!response.body) return response;

    // Fork Web ReadableStream: branch 1 returns immediately to UI, branch 2 audits SSE
    const [clientStream, auditStream] = response.body.tee();

    void (async () => {
      const decoder = new TextDecoder();
      const reader = auditStream.getReader();
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        onSseChunk(decoder.decode(value, { stream: true }));
      }
    })();

    return new Response(clientStream, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    });
  };
}
// Usage: new Anthropic({ fetch: createSkiesTelemetryFetch(globalThis.fetch, logUsage) })`,
  },
];

export const SEVEN_DAY_TASKS: WeekOneTask[] = [
  {
    id: 'd1-wsl-kvm',
    window: 'Days 1–2',
    category: 'Local Kernel',
    title: 'Enable nestedVirtualization=true in .wslconfig & verify /dev/kvm',
    detail: 'Confirm kvm_intel/kvm_amd loaded and grant user RW via setfacl without VMware running.',
    costUsd: 0,
  },
  {
    id: 'd1-firecracker-ebpf',
    window: 'Days 1–2',
    category: 'Local Runtime',
    title: 'Boot local Firecracker microVM & wire Cilium Tetragon eBPF tests',
    detail: 'Run on local x86_64 WSL2/Ubuntu 24.04 and public x86_64 GitHub Actions (avoid ARM #14062 & Oracle A1).',
    costUsd: 0,
  },
  {
    id: 'd2-virtual-auth',
    window: 'Days 1–2',
    category: 'Zero-Dollar Auth',
    title: 'Wire Playwright CDP WebAuthn.addVirtualAuthenticator & virtual-fido',
    detail: 'Test CTAP2 registration, login, and isBogusSignature/isBadUV server rejection paths.',
    costUsd: 0,
  },
  {
    id: 'd3-ts-proxy',
    window: 'Days 3–5',
    category: 'Proxy Middleware',
    title: 'Build TypeScript custom fetch wrapper + ReadableStream.tee() SSE parser',
    detail: 'Unit-test streaming telemetry & policy inspection locally using mock SSE streams ($0 API spend).',
    costUsd: 0,
  },
  {
    id: 'd4-yc-profile',
    window: 'Days 3–5',
    category: 'YC Queue',
    title: 'Submit YC Startup School Co-Founder Matching profile ($0, 0% equity)',
    detail: 'Include GitHub repo + live prototype/demo links (~5x more matches) to start the 1-week approval clock.',
    costUsd: 0,
  },
  {
    id: 'd6-domain-site',
    window: 'Days 6–7',
    category: 'Credit Prep',
    title: 'Polish live public SKIES website & domain-matched email',
    detail: 'Eliminates the main application gatekeeper for Cloudflare, AWS Activate, Claude, and Google Cloud Start.',
    costUsd: 0,
  },
  {
    id: 'd7-order-yubikey',
    window: 'Days 6–7',
    category: 'Hardware Key',
    title: 'Order Security Key C NFC — Single SKU AN #100957 (~$29 USD / ~$40 CAD)',
    detail: 'Confirm FW 5.7+/5.8; avoid CDW #100958 50-key tray trap and Newegg $85.20 CAD markup.',
    costUsd: 29,
  },
  {
    id: 'd7-submit-credits',
    window: 'Days 6–7',
    category: 'Cloud Credits',
    title: 'Submit Cloud & AI Startup Credit Applications (up to $19,000)',
    detail: 'Queue Cloudflare ($10k), Microsoft ($200→$5k), Google ($2k), Claude ($1k), and evaluate AWS Founders vs Portfolio.',
    costUsd: 0,
  },
];

export function calculateCreditReadiness(
  selectedProgramIds: string[],
  prereqs: CreditPrereqs
): CreditReadinessSummary {
  const selected = STARTUP_CREDIT_PROGRAMS.filter((p) => selectedProgramIds.includes(p.id));
  let selectedMaxUsd = 0;
  let readyNowUsd = 0;
  let blockedProgramsCount = 0;

  for (const p of selected) {
    selectedMaxUsd += p.maxUsd;
    const cardOk = !p.requiresCard || prereqs.cardOnFile;
    const webOk = !p.requiresDomainAndSite || (prereqs.registeredDomain && prereqs.livePublicSite);

    if (cardOk && webOk) {
      if (p.id === 'microsoft' && !prereqs.legalEntity) {
        readyNowUsd += 200; // $200 instant starter tier prior to legal entity verification
      } else {
        readyNowUsd += p.maxUsd;
      }
    } else {
      blockedProgramsCount += 1;
    }
  }

  const missingPrereqs: string[] = [];
  if (!prereqs.cardOnFile) missingPrereqs.push('Valid payment card on file');
  if (!prereqs.registeredDomain) missingPrereqs.push('Registered custom domain & email');
  if (!prereqs.livePublicSite) missingPrereqs.push('Live public product website');
  if (!prereqs.legalEntity && selected.some((p) => p.requiresLegalEntityForMax)) {
    missingPrereqs.push('Legal business entity (unlocks Microsoft $5,000 tier)');
  }

  return {
    selectedMaxUsd,
    readyNowUsd,
    blockedProgramsCount,
    missingPrereqs,
  };
}

export function computeWeekOneProgress(completedTaskIds: string[]): {
  completedCount: number;
  totalCount: number;
  percent: number;
} {
  const validSet = new Set(SEVEN_DAY_TASKS.map((t) => t.id));
  const completedCount = completedTaskIds.filter((id) => validSet.has(id)).length;
  const totalCount = SEVEN_DAY_TASKS.length;
  const percent = totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);
  return { completedCount, totalCount, percent };
}

export function buildWeekOnePlaybookMarkdown(
  completedTaskIds: string[],
  creditSummary: CreditReadinessSummary
): string {
  const progress = computeWeekOneProgress(completedTaskIds);
  const taskLines = SEVEN_DAY_TASKS.map((t) => {
    const done = completedTaskIds.includes(t.id) ? 'x' : ' ';
    return `- [${done}] **${t.window} (${t.category})**: ${t.title} — ${t.detail}`;
  }).join('\n');

  const creditRows = STARTUP_CREDIT_PROGRAMS.map(
    (c) => `| ${c.program} | ${c.bootstrappedTier} | ${c.coveredAndExclusions} |`
  ).join('\n');

  return [
    '# SKIES — Zero-Dollar Week-One Playbook',
    '## Key Bypasses, Local KVM/Firecracker Dev, TypeScript Proxy & Cloud Credit Prep',
    '',
    `- **Checklist Progress**: ${progress.completedCount}/${progress.totalCount} (${progress.percent}%)`,
    `- **Selected Non-Dilutive Credits**: $${creditSummary.selectedMaxUsd.toLocaleString()} max ($${creditSummary.readyNowUsd.toLocaleString()} ready under current prerequisites)`,
    `- **Next Week Hardware Target**: Yubico Security Key C NFC — Single Retail SKU \`AN #100957\` (~$29 USD / ~$40 CAD, FW 5.7+/5.8)`,
    '',
    '## 7-Day Action Sequence',
    taskLines,
    '',
    '## Bootstrapped Startup Cloud & AI Credits (2026)',
    '| Program | Bootstrapped Tier | Coverage & Exclusions |',
    '| :--- | :--- | :--- |',
    creditRows,
    '',
  ].join('\n');
}
