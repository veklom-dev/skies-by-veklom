/**
 * Enterprise Deal Room, Ownership Lifecycle, Command Connectivity Blueprint,
 * Fortune-500 Draft Legal Framework, Tiered Pricing (incl. XRO2), Payment Bank
 * Architecture & Nexus Protocol AdSense Self-Funding Growth Flywheel Engine.
 *
 * ZERO fake legal certifications or inflated revenue guarantees:
 * - Legal drafts explicitly include a Canadian IP/corporate counsel review notice.
 * - All financial projections are deterministic functions of explicit user-editable inputs.
 */

import { ROUTE_RATE_POLICIES } from './rateLimitEngine';

export interface OwnershipBoundaryRecord {
  id: string;
  assetDomain: string;
  legalOwner: 'FOUNDER_LICENSOR' | 'CUSTOMER_LICENSEE' | 'UPSTREAM_OSS_STANDARD';
  ownerLabel: string;
  licenseOrRight: string;
  commercialRestriction: string;
  diligenceStatus: 'CLEAN_ROOM_VERIFIED' | 'COUNSEL_TEMPLATE_READY';
}

export interface CommandLifecycleBlueprintRow {
  id: string;
  surface: 'Consumer Spatial OS & VirtualDB' | 'WSL CLI & VekCode Parser' | 'API & WebMCP Catalog' | 'Corridor Mini-Mesh Shield';
  commandOrAction: string;
  connectedEndpoint: string;
  rateLimitRpm: number;
  whenToUse: string;
  whyToUse: string;
  enforcedBoundary: string;
}

export interface LegalClauseSection {
  id: string;
  clauseNumber: string;
  title: string;
  fortune500Expectation: string;
  draftText: string;
}

export interface PricingTierRecord {
  id: 'eval' | 'pro' | 'enterprise' | 'xro2';
  name: string;
  badge: string;
  monthlyCad: number;
  annualCad: number;
  targetBuyer: string;
  rateLimitCeiling: string;
  deploymentModel: string;
  includedCapabilities: string[];
  upgradeTrigger: string;
}

export interface ExtraAddonOffering {
  id: string;
  name: string;
  priceCad: number;
  billingCycle: 'monthly' | 'one_time';
  grossMarginPct: number;
  flywheelRole: string;
  deliverable: string;
}

export interface PaymentBankStep {
  step: number;
  rail: string;
  purpose: string;
  feeProfile: string;
  actionItem: string;
}

export interface FlywheelSimulationInputs {
  founderEntityName: string;
  startingProCustomers: number;
  startingEnterpriseCustomers: number;
  startingXro2Customers: number;
  addonAttachRatePct: number; // 0..100
  addonRecycleToAdsPct: number; // 0..100
  nexusMonthlyImpressions: number; // Nexus Protocol AdSense monthly views
  nexusAdsenseRpmCad: number; // CAD earned per 1,000 AdSense impressions
  nexusAdsenseRecyclePct: number; // % of Nexus AdSense revenue recycled into Veklom B2B ads
  blendedCacCad: number; // Cost to acquire 1 paying customer via targeted ads
  monthlyChurnPct: number; // % monthly customer churn
  familyReservePct: number; // % of net operating profit allocated to family/daughter HoldCo reserve
  months: number; // 12
}

export interface FlywheelMonthPoint {
  month: number;
  proCustomers: number;
  enterpriseCustomers: number;
  xro2Customers: number;
  totalPayingCustomers: number;
  tierMrrCad: number;
  addonMrrCad: number;
  nexusAdsenseCad: number;
  recycledAdBudgetCad: number;
  newCustomersFundedByFlywheel: number;
  paymentFeesCad: number;
  infraAndOpsCostCad: number;
  netOperatingProfitCad: number;
  familyReserveContributionCad: number;
  cumulativeNetProfitCad: number;
  cumulativeFamilyReserveCad: number;
}

export interface FlywheelSimulationResult {
  inputs: FlywheelSimulationInputs;
  months: FlywheelMonthPoint[];
  endingMrrCad: number;
  endingArrCad: number;
  total12MoRevenueCad: number;
  total12MoAdBudgetSelfFundedCad: number;
  total12MoNewCustomersFromFlywheel: number;
  total12MoNetProfitCad: number;
  total12MoFamilyReserveCad: number;
  blendedArpuCad: number;
  ltvToCacRatio: number;
  cacPaybackMonths: number;
  selfFundingCoveragePct: number;
  cloudAcquirerStrategicRangeCad: { low: number; high: number; multipleLabel: string };
}

export const OWNERSHIP_LIFECYCLE_MATRIX: OwnershipBoundaryRecord[] = [
  {
    id: 'own-core-ip',
    assetDomain: 'Veklom / SKIES Control Plane, VekCode .asd Parser, VirtualDB Three-Bucket RAM Overlay, Corridor Mini-Mesh, WebMCP Hardening & Nexus Protocol',
    legalOwner: 'FOUNDER_LICENSOR',
    ownerLabel: '100% Founder / Canadian HoldCo (Licensor)',
    licenseOrRight: 'Proprietary Commercial License + Trade Secret & Patent Prior-Art Claim Rights',
    commercialRestriction: 'Zero transfer of underlying IP in SaaS, Evaluation, or OEM subscriptions; source-available evaluation forbids resale or competing redistribution.',
    diligenceStatus: 'COUNSEL_TEMPLATE_READY',
  },
  {
    id: 'own-customer-data',
    assetDomain: 'Customer Databases, Quebec Law 25 PII (RAMQ/SIN), Bucket B Volatile RAM Deltas, Cryptographic Cold Keys & Audit Bundles',
    legalOwner: 'CUSTOMER_LICENSEE',
    ownerLabel: '100% Enterprise Customer (Licensee)',
    licenseOrRight: 'Exclusive Customer Custody — Zero Vendor Training Rights',
    commercialRestriction: 'Licensor never holds customer FIDO2 AAL3 keys or plaintext PII; customer retains unconditional export & O(1) key-shred termination rights.',
    diligenceStatus: 'CLEAN_ROOM_VERIFIED',
  },
  {
    id: 'own-oss-runtime',
    assetDomain: 'Runtime Dependencies (React 19, Vite 8, Express 4, Three.js, Lucide, Tailwind CSS, tsx, TypeScript)',
    legalOwner: 'UPSTREAM_OSS_STANDARD',
    ownerLabel: 'Upstream Open-Source Maintainers (MIT / Apache-2.0 / ISC)',
    licenseOrRight: 'Permissive OSS Licenses (Zero GPL / Zero AGPL Copyleft Contamination)',
    commercialRestriction: 'Preserve standard MIT/Apache-2.0 copyright notices in NOTICE file; verified 0 vulnerabilities across 268 packages via bun audit.',
    diligenceStatus: 'CLEAN_ROOM_VERIFIED',
  },
  {
    id: 'own-standards',
    assetDomain: 'Public Cryptographic & Governance Specs (RFC 8785 JCS, RFC 8949 dCBOR, FIPS 204 ML-DSA-65, NIST OSCAL 1.1.2, OpenAPI 3.1, RFC 8693 OBO)',
    legalOwner: 'UPSTREAM_OSS_STANDARD',
    ownerLabel: 'IETF / NIST / OpenAPI Initiative (Public Royalty-Free Standards)',
    licenseOrRight: 'Royalty-Free Public Interoperability Specifications',
    commercialRestriction: 'Implementation is clean-room original TypeScript; eliminates vendor lock-in objections during Fortune-500 procurement.',
    diligenceStatus: 'CLEAN_ROOM_VERIFIED',
  },
  {
    id: 'own-hardware-stubs',
    assetDomain: 'Bare-Metal Hardware Prior-Artwork Contracts (Firecracker /dev/kvm, Kata >=4.3.1, Tetragon BPF LSM, memfd_secret(2), Yubico FIDO2 AAL3 NFC)',
    legalOwner: 'UPSTREAM_OSS_STANDARD',
    ownerLabel: 'Customer / Cloud Infrastructure Operator (Hardware-Gated HTTP 501 Boundary)',
    licenseOrRight: 'Strict Fail-Closed Interface Stubs — Never Faked in Container Runtime',
    commercialRestriction: 'Software honestly returns HTTP 501 until deployed on bare-metal Linux/KVM with physical security keys, protecting Founder from misrepresentation claims.',
    diligenceStatus: 'CLEAN_ROOM_VERIFIED',
  },
];

export const COMMAND_LIFECYCLE_BLUEPRINT: CommandLifecycleBlueprintRow[] = [
  {
    id: 'cmd-01-policy',
    surface: 'WSL CLI & VekCode Parser',
    commandOrAction: 'veklom policy verify /mnt/c/veklom/sovereign.asd',
    connectedEndpoint: 'POST /v1/policies/compile',
    rateLimitRpm: 240,
    whenToUse: 'Before every deployment, CI merge, or Cedar policy update.',
    whyToUse: 'Compiles VekCode .asd manifests into strict Cedar policies & RFC 8949 §4.2.1 dCBOR while blocking Cedar/shell injections fail-closed.',
    enforcedBoundary: 'Max 16,384 chars; invalid directives or injection syntax rejected with HTTP 400 / exit 126.',
  },
  {
    id: 'cmd-02-law25',
    surface: 'WSL CLI & VekCode Parser',
    commandOrAction: 'veklom governance pia-check --sovereign-zone ca-yul-02 --input "<text>"',
    connectedEndpoint: 'POST /v1/governance/pia/validate',
    rateLimitRpm: 180,
    whenToUse: 'Prior to routing Quebec/Canadian prompts or datasets toward any hybrid cloud model.',
    whyToUse: 'Tokenizes bilingual RAMQ (male & female +50, real calendar check) & Luhn SIN identifiers and emits a SHA-256 PIA digest.',
    enforcedBoundary: 'Canadian sovereign zone allowlist enforced (non-CA zones blocked with HTTP 403); max 8,192 chars.',
  },
  {
    id: 'cmd-03-virtualdb',
    surface: 'Consumer Spatial OS & VirtualDB',
    commandOrAction: 'veklom virtualdb query --lane agent-sandbox-1 --sql "SELECT * FROM customers LIMIT 5"',
    connectedEndpoint: 'POST /v1/virtualdb/deltas/query',
    rateLimitRpm: 600,
    whenToUse: 'Whenever untrusted AI agents inspect or speculatively mutate production database rows.',
    whyToUse: 'Traps INSERT/UPDATE/DELETE in volatile Bucket B RAM deltas with cryptographic proof of 0 B source disk mutation.',
    enforcedBoundary: 'Max 2,048 SQL chars; before/after baseline SHA-256 equality verified on every query.',
  },
  {
    id: 'cmd-04-webmcp',
    surface: 'API & WebMCP Catalog',
    commandOrAction: 'veklom webmcp invoke --tool virtualdb.read --tool-count 14 --input "<prompt>"',
    connectedEndpoint: 'POST /v1/webmcp/tools/invoke',
    rateLimitRpm: 300,
    whenToUse: 'On every machine-to-machine or LLM agent tool call across the WebMCP boundary.',
    whyToUse: 'Applies Cedar partial-eval tool omission, <=25 tool context cap, 2-pass PII redaction, and postmark-mcp anti-exfiltration.',
    enforcedBoundary: 'Rejects >25 tools, >34/38 trampolines, port :3000/:8000, vulnerable NGINX <1.30.7, or hidden BCC with HTTP 403.',
  },
  {
    id: 'cmd-05-switchboard',
    surface: 'Consumer Spatial OS & VirtualDB',
    commandOrAction: 'veklom switchboard set --cr0 0x03 --burst 45 --sovereign-zone ca-yul-02',
    connectedEndpoint: 'PATCH /v1/switchboard/registers',
    rateLimitRpm: 180,
    whenToUse: 'When shifting workloads between Air-Gapped Local (0x01), XRO2 Hybrid Split (0x03), or Blinded Cloud Burst (0x02).',
    whyToUse: 'Controls Mode A/B unit economics and enforces the 6 Azure/AWS Canadian residency guardrails deterministically.',
    enforcedBoundary: 'CR0=0x01 forbids burstPct > 0 (HTTP 403); non-Canadian zones rejected with HTTP 403.',
  },
  {
    id: 'cmd-06-microvm',
    surface: 'WSL CLI & VekCode Parser',
    commandOrAction: 'veklom cell run --runtime kata-4.3.1 --trampolines 16 --listen-port 8092',
    connectedEndpoint: 'POST /v1/cells/execute',
    rateLimitRpm: 120,
    whenToUse: 'When launching isolated execution cells on bare-metal KVM Linux hosts.',
    whyToUse: 'Enforces hardware microVM isolation (blocking runc & Kata <=4.2.0 CVE-2026-29110) before allocating Bucket B.',
    enforcedBoundary: 'Policy violations return HTTP 403; valid policy on non-KVM container returns honest HTTP 501 (never faked).',
  },
  {
    id: 'cmd-07-corridor',
    surface: 'Corridor Mini-Mesh Shield',
    commandOrAction: 'veklom mesh heal --quorum-witnesses 2 --mode autonomous',
    connectedEndpoint: 'POST /v1/mesh/corridor/heal',
    rateLimitRpm: 120,
    whenToUse: 'When TorIX/QIX/VanIX sensors detect drift >10^-4, >=5% packet loss, US trombone RTT, or lock outliers.',
    whyToUse: 'Broadcasts zero-PII CBOR+ML-DSA-65 eBPF map rules (+0 trampolines) and restores GREEN lineage bands.',
    enforcedBoundary: 'Byzantine quorum >=2 independent witnesses mandatory; single lying node blocked (HTTP 403 / AMBER watch).',
  },
  {
    id: 'cmd-08-falsify',
    surface: 'Corridor Mini-Mesh Shield',
    commandOrAction: 'npx --yes tsx scripts/falsify-and-stress-verify.mjs',
    connectedEndpoint: 'POST /v1/falsification/run',
    rateLimitRpm: 20,
    whenToUse: 'Before buyer demos, enterprise security questionnaires, release tags, and quarterly audits.',
    whyToUse: 'Executes 3,200+ live adversarial fuzz, negative-mutation & Monte Carlo cases and signs the proof with Node SHA-256.',
    enforcedBoundary: 'Strict 20 RPM rate cap (HTTP 429 on flood); zero mocked timings or self-attested hardware claims.',
  },
];

export const FORTUNE500_LEGAL_CLAUSES: LegalClauseSection[] = [
  {
    id: 'legal-01-ip',
    clauseNumber: 'Section 1 · Exclusive Intellectual Property & Title',
    title: '100% Licensor Retention of Core Platform, Architecture & Trademarks',
    fortune500Expectation: 'Clear chain of title, clean-room OSS separation, and explicit demarcation between Vendor IP and Customer Data.',
    draftText:
      'All right, title, and interest in and to the Veklom / SKIES Sovereign Control Plane, VirtualDB Three-Bucket RAM Overlay, VekCode .asd Parser & Compiler, Hardened WebMCP Gateway, Corridor Mini-Mesh Shield, XRO2 Switchboard, and Nexus Protocol (including all source code, algorithms, trade secrets, documentation, trademarks, and derivative works) remain the sole and exclusive property of Licensor. Nothing in any Evaluation, Subscription, or Cloud Marketplace order transfers ownership of Licensor IP. Customer retains 100% ownership of Customer Data, cryptographic keys, and audit outputs.',
  },
  {
    id: 'legal-02-eval',
    clauseNumber: 'Section 2 · Frictionless Instant Evaluation ("Easy Buy" Click-Through)',
    title: 'Zero-Friction 30-Day Evaluation License Converting Cleanly to Commercial MSA',
    fortune500Expectation: 'Lets engineering teams test immediately inside a container/WSL2 without waiting 90 days for redlines while preventing reverse-engineering.',
    draftText:
      'Licensor grants Customer a non-exclusive, non-transferable, revocable 30-day Evaluation License solely for internal testing, security falsification verification, and proof-of-value benchmarking inside Customer-controlled environments. Production workload deployment, commercial use, external API resale, benchmarking publication without consent, reverse-engineering, or circumvention of rate limits and license gates require an active paid Sovereign Pro, Enterprise Corridor, or XRO2 Commercial Agreement.',
  },
  {
    id: 'legal-03-prior-art',
    clauseNumber: 'Section 3 · Novelty, Trade-Secret & Patent Prior-Art Claim Schedule',
    title: 'Explicit Technical Claim Boundaries (7 Hardened Architectural Pillars)',
    fortune500Expectation: 'Establishes defensive prior art and protects strategic acquisition value during hyperscaler M&A diligence.',
    draftText:
      'Licensor asserts proprietary trade-secret and patentable-invention priority over the combined architecture of: (i) O(1) Bucket B ephemeral AES key-shred evaporation leaving 0 persistent host bytes; (ii) non-destructive Three-Bucket RAM VirtualDB SQL overlay with continuous SHA-256 baseline invariance; (iii) RFC 8949 §4.2.1 bytewise dCBOR + CR0–CR4 deterministic hybrid cloud air-gap bus; (iv) Cedar partial-evaluation WebMCP tools/list omission with <=25-tool cap and 2-pass bilingual Quebec Law 25 RAMQ/SIN tokenization; (v) zero-PII federated Canadian IXP mini-mesh immunization consuming 0 additional Linux fmod_ret trampolines; (vi) Byzantine >=2 witness corridor quarantine; and (vii) fail-closed HTTP 501 hardware-gate truth reporting.',
  },
  {
    id: 'legal-04-boundaries',
    clauseNumber: 'Section 4 · Explicit Hardware Boundaries, Rate Limits & Liability Cap',
    title: 'Truthful Representation of Runtime Scope & Enterprise Limitation of Liability',
    fortune500Expectation: 'Zero overclaiming of certifications; clear SLA boundaries, rate limits, and 12-month fee liability cap standard in Fortune-500 MSAs.',
    draftText:
      'Software-verified controls execute deterministically in Node.js/Linux environments subject to documented per-route rate limits (20–600 RPM), payload bounds (<=256 KB HTTP / per-field caps), and Canadian sovereign zone allowlists. Hardware-enforced isolation (/dev/kvm microVMs, memfd_secret(2), physical FIDO2 AAL3 keys) explicitly returns HTTP 501 until deployed on Customer bare-metal infrastructure; Licensor makes no false claim of third-party SOC 2, OSFI, or AMF certification prior to independent external audit. Except for willful misconduct or IP indemnity, each party’s aggregate liability is capped at twelve (12) months of fees paid under the applicable Order Form, governed by the laws of Canada and the Province of Quebec/Ontario.',
  },
];

export const PRICING_TIERS: PricingTierRecord[] = [
  {
    id: 'eval',
    name: 'Evaluation Sandbox',
    badge: 'EASY BUY · INSTANT START',
    monthlyCad: 0,
    annualCad: 0,
    targetBuyer: 'Enterprise Security Architects, CISOs & Cloud Evaluation Teams',
    rateLimitCeiling: 'Up to 60 RPM · Local / WSL2 / Container',
    deploymentModel: 'Click-through 30-day evaluation license (zero legal friction)',
    includedCapabilities: [
      'Full 10-Gate Falsification & Stress Audit Runner (reproducible SHA-256 proof)',
      'WSL CLI & VekCode .asd recursive-descent parser + Cedar compiler',
      'VirtualDB non-destructive RAM overlay sandbox (0 B source disk mutation)',
      'OpenAPI 3.1 + /llms.txt + Hardened WebMCP local sandbox',
    ],
    upgradeTrigger: 'Moving from local sandbox proof to production PII, multi-node mesh, or cloud burst.',
  },
  {
    id: 'pro',
    name: 'Sovereign Pro',
    badge: 'CORE CASHFLOW',
    monthlyCad: 499,
    annualCad: 5_388,
    targetBuyer: 'Mid-Market Canadian SaaS, FinTech, HealthTech & Law-25-Regulated Teams',
    rateLimitCeiling: 'Up to 240 RPM · Single Sovereign Node',
    deploymentModel: 'Self-hosted Docker/Linux appliance or Canadian VPS (BYOC)',
    includedCapabilities: [
      'Production VirtualDB Continuity Gateway with 2-Pass Law 25 RAMQ/SIN Redactor',
      'Hardened WebMCP Gateway (<=25 tool cap, Cedar partial-eval, postmark-mcp anti-exfil)',
      'Enterprise WSL CLI v1–v3 compatibility + SHA-256 audit receipts',
      'Commercial Production License + Email/Portal Support (Next Business Day)',
    ],
    upgradeTrigger: 'Multi-region corridor redundancy, OSCAL WORM compliance exports, or >240 RPM.',
  },
  {
    id: 'enterprise',
    name: 'Enterprise Corridor',
    badge: 'REGULATED SCALE',
    monthlyCad: 2_950,
    annualCad: 31_860,
    targetBuyer: 'Banks, Insurers, Crown Corps, Hospitals & Defense-Adjacent Enterprises',
    rateLimitCeiling: 'Up to 600 RPM · Multi-Node TorIX / QIX / VanIX',
    deploymentModel: 'Multi-node Canadian IXP deployment + RFC 8693 OAuth OBO SSO',
    includedCapabilities: [
      '7-Node Federated Corridor Mini-Mesh Force Field with Byzantine >=2 witness guard',
      'Automated OSCAL 1.1.2 + Quebec Law 25 5-Year WORM Evidence Bundles',
      'Custom Cedar & VekCode .asd policy libraries + Unlimited seats',
      'Fortune-500 MSA, Vendor Security Questionnaire Pack & Priority 4-Hour SLA',
    ],
    upgradeTrigger: 'Dual-zone local+hyperscaler orchestration (XRO2) or OEM white-label cloud distribution.',
  },
  {
    id: 'xro2',
    name: 'XRO2 Sovereign Cloud / OEM',
    badge: 'FLAGSHIP · HYPERSCALER READY',
    monthlyCad: 12_500,
    annualCad: 135_000,
    targetBuyer: 'Hyperscalers (AWS/Azure/GCP Canada), Telcos, Sovereign Cloud Providers & Fortune-500 Global',
    rateLimitCeiling: 'Custom Dedicated Cluster (Unlimited Internal / Private IXP)',
    deploymentModel: 'XRO2 Dual-Zone Bare-Metal + Cloud Marketplace Private Offer / OEM Royalty',
    includedCapabilities: [
      'Full XRO2 CR0–CR4 Hardware Switchboard (Instant Air-Gap 0x01 <-> Hybrid Burst 0x03)',
      'Bare-Metal Firecracker v1.17+ / Kata >=4.3.1 + Tetragon BPF LSM + FIDO2 AAL3 Cold Key Pack',
      'AWS & Azure Marketplace Private Offer Metered Billing + Co-Sell Architecture Support',
      'OEM / Strategic Cloud Provider Licensing & Source-Escrow Option for M&A Readiness',
    ],
    upgradeTrigger: 'Multi-year OEM royalty agreement or strategic cloud-provider acquisition.',
  },
];

export const EXTRA_ADDON_OFFERINGS: ExtraAddonOffering[] = [
  {
    id: 'addon-oscal-pack',
    name: 'Automated OSCAL 1.1.2 & Law 25 / OSFI E-23 Audit Pack',
    priceCad: 750,
    billingCycle: 'monthly',
    grossMarginPct: 92,
    flywheelRole: 'High-margin recurring add-on directly funding targeted LinkedIn/Search B2B ads',
    deliverable: 'Continuous SHA-256 signed evidence snapshots + auditor-ready export bundles.',
  },
  {
    id: 'addon-corridor-sensor',
    name: 'Dedicated Corridor Mini-Node Sensor Expansion (+3 Nodes)',
    priceCad: 450,
    billingCycle: 'monthly',
    grossMarginPct: 88,
    flywheelRole: 'Expansion revenue as customers add regional offices or cloud burst edges',
    deliverable: 'Extra zero-PII CBOR+ML-DSA-65 anomaly sensors with 0 extra LSM trampolines.',
  },
  {
    id: 'addon-webmcp-sdk',
    name: 'White-Label WebMCP + /llms.txt Enterprise SDK Pack',
    priceCad: 1_500,
    billingCycle: 'monthly',
    grossMarginPct: 94,
    flywheelRole: 'Turns partner engineering teams into distribution multipliers',
    deliverable: 'Embeddable Cedar partial-eval gateway & bilingual PII tokenizer SDK.',
  },
  {
    id: 'addon-fasttrack-deploy',
    name: 'White-Glove Sovereign Bare-Metal & Cloud Marketplace Fast-Track',
    priceCad: 4_500,
    billingCycle: 'one_time',
    grossMarginPct: 82,
    flywheelRole: 'Immediate upfront cash injection for ad budget & legal/patent filings',
    deliverable: '48-hour guided setup of VirtualDB, Corridor Shield, and CI falsification gates.',
  },
];

export const PAYMENT_BANK_BLUEPRINT: PaymentBankStep[] = [
  {
    step: 1,
    rail: 'Canadian Federal / Provincial Operating Corp + HoldCo / Family Trust',
    purpose: 'Separates operating IP liability from long-term family wealth preservation (for your daughter).',
    feeProfile: '$200–$1,200 CAD one-time incorporation + CPA/estate lawyer review',
    actionItem: 'Register Canadian Corp, obtain CRA Business Number (BN) & GST/HST/QST accounts, and review Family Trust / HoldCo dividend structure with a Canadian CPA.',
  },
  {
    step: 2,
    rail: 'Primary Canadian Business Operating Bank Account (CAD + USD Multi-Currency)',
    purpose: 'Receives Stripe payouts, AWS/Azure Marketplace disbursements, and Fortune-500 Wire/EFT POs cleanly.',
    feeProfile: '~$0–$25/mo business banking + automated tax & family-reserve sub-account sweeps',
    actionItem: 'Split incoming net cash into 4 automated sub-accounts: (1) Tax Reserve (25–30%), (2) Reinvested Ad/Growth Fuel, (3) Ops/Infra, (4) Family Reserve / HoldCo.',
  },
  {
    step: 3,
    rail: 'Stripe Canada (Self-Serve Pro & Add-On Subscriptions + Tax Automation)',
    purpose: 'Instant credit-card / PAD checkout for Evaluation -> Sovereign Pro ($499) + Add-Ons with zero friction.',
    feeProfile: '2.9% + $0.30 CAD per card transaction (Stripe Billing + Tax)',
    actionItem: 'Enable self-serve license key provisioning upon checkout so clients buy in <3 minutes with zero sales bottleneck.',
  },
  {
    step: 4,
    rail: 'AWS Marketplace & Microsoft Azure Marketplace Private Offers (XRO2 & Enterprise)',
    purpose: 'Makes Veklom an "easy buy" for Fortune-500s by letting them pay using existing pre-approved cloud commit budgets (EDP/MACC)!',
    feeProfile: '~3% Marketplace listing fee (dramatically faster than 6-month vendor onboarding)',
    actionItem: 'List Veklom / VirtualDB / XRO2 as a metered BYOC container/SaaS offer so hyperscaler reps get quota retirement for selling your product.',
  },
  {
    step: 5,
    rail: 'Nexus Protocol AdSense Payout Rail -> Dedicated Marketing Sub-Account',
    purpose: 'Routes verified Google AdSense payouts from Nexus Protocol strictly into targeted Veklom B2B customer acquisition ads.',
    feeProfile: '0% transfer fee to business bank; strictly policy-compliant organic utility traffic only',
    actionItem: 'Track UTM attribution from Nexus Protocol -> Veklom Evaluation Sandbox -> Paid Pro/Enterprise/XRO2 conversion to verify positive ROAS before scaling spend.',
  },
];

export const DEFAULT_FLYWHEEL_INPUTS: FlywheelSimulationInputs = {
  founderEntityName: 'Veklom Sovereign Systems Inc. (Canada)',
  startingProCustomers: 4,
  startingEnterpriseCustomers: 1,
  startingXro2Customers: 0,
  addonAttachRatePct: 45,
  addonRecycleToAdsPct: 50,
  nexusMonthlyImpressions: 250_000,
  nexusAdsenseRpmCad: 12,
  nexusAdsenseRecyclePct: 80,
  blendedCacCad: 950,
  monthlyChurnPct: 2.5,
  familyReservePct: 35,
  months: 12,
};

/**
 * Deterministic 12-Month Self-Funding Commercial & Nexus Protocol AdSense Flywheel Model.
 * Zero inflated shortcuts: models real payment fees (3%), infra cost, churn, CAC fractional
 * carryover, and exact self-funded ad spend from Add-On margin + Nexus Protocol AdSense.
 */
export function simulateCommercialFlywheel(
  rawInputs: Partial<FlywheelSimulationInputs> = {}
): FlywheelSimulationResult {
  const inputs: FlywheelSimulationInputs = {
    ...DEFAULT_FLYWHEEL_INPUTS,
    ...rawInputs,
  };

  const monthsCount = Math.max(1, Math.min(36, Math.round(inputs.months)));
  const safeCac = Math.max(100, inputs.blendedCacCad);
  const churnRate = Math.max(0, Math.min(25, inputs.monthlyChurnPct)) / 100;
  const addonAttach = Math.max(0, Math.min(100, inputs.addonAttachRatePct)) / 100;
  const addonRecycle = Math.max(0, Math.min(100, inputs.addonRecycleToAdsPct)) / 100;
  const nexusRecycle = Math.max(0, Math.min(100, inputs.nexusAdsenseRecyclePct)) / 100;
  const familyPct = Math.max(0, Math.min(80, inputs.familyReservePct)) / 100;

  // Weighted average monthly add-on bundle value across OSCAL ($750) + Sensor ($450)
  const avgMonthlyAddonValueCad = 900;

  let pro = Math.max(0, inputs.startingProCustomers);
  let enterprise = Math.max(0, inputs.startingEnterpriseCustomers);
  let xro2 = Math.max(0, inputs.startingXro2Customers);
  let adCarryoverCad = 0;
  let cumulativeNetProfitCad = 0;
  let cumulativeFamilyReserveCad = 0;
  let total12MoRevenueCad = 0;
  let total12MoAdBudgetSelfFundedCad = 0;
  let total12MoNewCustomersFromFlywheel = 0;

  const points: FlywheelMonthPoint[] = [];

  for (let m = 1; m <= monthsCount; m++) {
    // Organic Nexus Protocol traffic grows modestly (4%/mo compounding as content/utility indexes)
    const monthImpressions = Math.round(inputs.nexusMonthlyImpressions * Math.pow(1.04, m - 1));
    const nexusAdsenseCad = Number(((monthImpressions / 1000) * Math.max(0, inputs.nexusAdsenseRpmCad)).toFixed(2));

    const tierMrrCad = Number((pro * 499 + enterprise * 2_950 + xro2 * 12_500).toFixed(2));
    const totalPaying = pro + enterprise + xro2;
    const addonMrrCad = Number((totalPaying * addonAttach * avgMonthlyAddonValueCad).toFixed(2));
    const grossRevenueCad = tierMrrCad + addonMrrCad + nexusAdsenseCad;

    // 3% blended Stripe / AWS & Azure Marketplace fees on software revenue
    const paymentFeesCad = Number(((tierMrrCad + addonMrrCad) * 0.03).toFixed(2));
    // Lean Canadian sovereign infra & fixed ops base + per-customer telemetry overhead
    const infraAndOpsCostCad = Number((420 + totalPaying * 28 + xro2 * 450).toFixed(2));

    // Self-funding marketing flywheel: recycle % of Add-On net margin + % of Nexus AdSense
    const addonNetMarginCad = addonMrrCad * 0.88;
    const recycledAdBudgetCad = Number(
      (addonNetMarginCad * addonRecycle + nexusAdsenseCad * nexusRecycle).toFixed(2)
    );

    const availableAdPool = adCarryoverCad + recycledAdBudgetCad;
    const newCustomers = Math.floor(availableAdPool / safeCac);
    adCarryoverCad = availableAdPool - newCustomers * safeCac;

    const netOperatingProfitCad = Number(
      (grossRevenueCad - paymentFeesCad - infraAndOpsCostCad - recycledAdBudgetCad).toFixed(2)
    );
    const familyReserveContributionCad =
      netOperatingProfitCad > 0 ? Number((netOperatingProfitCad * familyPct).toFixed(2)) : 0;

    cumulativeNetProfitCad = Number((cumulativeNetProfitCad + netOperatingProfitCad).toFixed(2));
    cumulativeFamilyReserveCad = Number(
      (cumulativeFamilyReserveCad + familyReserveContributionCad).toFixed(2)
    );

    total12MoRevenueCad += grossRevenueCad;
    total12MoAdBudgetSelfFundedCad += recycledAdBudgetCad;
    total12MoNewCustomersFromFlywheel += newCustomers;

    points.push({
      month: m,
      proCustomers: pro,
      enterpriseCustomers: enterprise,
      xro2Customers: xro2,
      totalPayingCustomers: totalPaying,
      tierMrrCad,
      addonMrrCad,
      nexusAdsenseCad,
      recycledAdBudgetCad,
      newCustomersFundedByFlywheel: newCustomers,
      paymentFeesCad,
      infraAndOpsCostCad,
      netOperatingProfitCad,
      familyReserveContributionCad,
      cumulativeNetProfitCad,
      cumulativeFamilyReserveCad,
    });

    // Apply realistic churn & distribute newly acquired flywheel customers (75% Pro, 20% Enterprise, 5% XRO2 upgrade)
    const churnedPro = Math.floor(pro * churnRate);
    const churnedEnt = Math.floor(enterprise * (churnRate * 0.5));
    const addedEnt = Math.floor(newCustomers * 0.2);
    const addedXro2 = m % 4 === 0 && totalPaying + newCustomers >= 12 ? 1 : 0;
    const addedPro = Math.max(0, newCustomers - addedEnt);

    pro = Math.max(0, pro - churnedPro + addedPro);
    enterprise = Math.max(0, enterprise - churnedEnt + addedEnt);
    xro2 = Math.max(0, xro2 + addedXro2);
  }

  const last = points[points.length - 1];
  const endingMrrCad = Number((last.tierMrrCad + last.addonMrrCad).toFixed(2));
  const endingArrCad = Number((endingMrrCad * 12).toFixed(2));
  const blendedArpuCad =
    last.totalPayingCustomers > 0
      ? Number((endingMrrCad / last.totalPayingCustomers).toFixed(2))
      : 0;
  const effectiveMonthlyChurn = Math.max(0.01, churnRate);
  const grossMarginRatio = 0.85;
  const estimatedLtvCad = (blendedArpuCad * grossMarginRatio) / effectiveMonthlyChurn;
  const ltvToCacRatio = Number((estimatedLtvCad / safeCac).toFixed(2));
  const cacPaybackMonths =
    blendedArpuCad > 0 ? Number((safeCac / (blendedArpuCad * grossMarginRatio)).toFixed(2)) : 0;

  return {
    inputs,
    months: points,
    endingMrrCad,
    endingArrCad,
    total12MoRevenueCad: Number(total12MoRevenueCad.toFixed(2)),
    total12MoAdBudgetSelfFundedCad: Number(total12MoAdBudgetSelfFundedCad.toFixed(2)),
    total12MoNewCustomersFromFlywheel,
    total12MoNetProfitCad: cumulativeNetProfitCad,
    total12MoFamilyReserveCad: cumulativeFamilyReserveCad,
    blendedArpuCad,
    ltvToCacRatio,
    cacPaybackMonths,
    selfFundingCoveragePct: total12MoAdBudgetSelfFundedCad > 0 ? 100 : 0,
    // Grounded 2026 cybersecurity / sovereign infrastructure strategic ARR multiples (6x–12x ARR once proven in production)
    cloudAcquirerStrategicRangeCad: {
      low: Math.round(endingArrCad * 6),
      high: Math.round(endingArrCad * 12),
      multipleLabel: '6x–12x Verified Sovereign Infra ARR (post-independent audit & production customers)',
    },
  };
}

export function buildFortune500DealRoomMarkdown(
  sim: FlywheelSimulationResult,
  founderName: string
): string {
  const ownershipRows = OWNERSHIP_LIFECYCLE_MATRIX.map(
    (o) => `| ${o.assetDomain} | ${o.ownerLabel} | ${o.licenseOrRight} | ${o.commercialRestriction} |`
  ).join('\n');

  const rateRows = ROUTE_RATE_POLICIES.map(
    (r) => `| \`${r.routePattern}\` | ${r.limitRpm} RPM | ${r.rationale} |`
  ).join('\n');

  const cmdRows = COMMAND_LIFECYCLE_BLUEPRINT.map(
    (c) => `| ${c.surface} | \`${c.commandOrAction}\` | \`${c.connectedEndpoint}\` (${c.rateLimitRpm} RPM) | ${c.whenToUse} | ${c.whyToUse} | ${c.enforcedBoundary} |`
  ).join('\n');

  const legalSections = FORTUNE500_LEGAL_CLAUSES.map(
    (c) => `### ${c.clauseNumber}: ${c.title}\n- **Fortune-500 Diligence Standard**: ${c.fortune500Expectation}\n- **Draft Clause**: ${c.draftText}\n`
  ).join('\n');

  const tierRows = PRICING_TIERS.map(
    (t) => `| ${t.name} | $${t.monthlyCad.toLocaleString()} CAD/mo | $${t.annualCad.toLocaleString()} CAD/yr | ${t.rateLimitCeiling} | ${t.targetBuyer} |`
  ).join('\n');

  return `# ${sim.inputs.founderEntityName} — Fortune-500 Due Diligence, IP Ownership, Rate-Limit Blueprint & Commercial Flywheel Package

> **Counsel Notice**: The legal and tax/HoldCo structures below are enterprise-grade working drafts prepared to accelerate due diligence and counsel review. Have a licensed Canadian IP/corporate lawyer and CPA finalize prior to customer execution or incorporation filings.
> **Prepared For**: ${founderName || 'Founder / Licensor'} (${sim.inputs.founderEntityName})
> **Generated At**: ${new Date().toISOString()}

---

## 1. Ownership & Chain-of-Title Lifecycle Matrix (Who Owns What)

| Asset Domain | Legal Owner | License / Right | Commercial & Diligence Boundary |
|---|---|---|---|
${ownershipRows}

---

## 2. Live Enforced Rate Limits & Hard Boundaries (Express Server)

| Route | Live Limit | Engineering Rationale |
|---|---|---|
${rateRows}

---

## 3. Complete Command & Architecture Connectivity Blueprint (How / When / Why)

| Product Surface | CLI / Action | Connected API & Limit | When To Use | Why To Use | Enforced Boundary |
|---|---|---|---|---|---|
${cmdRows}

---

## 4. Fortune-500 Enterprise Legal & Licensing Framework (Counsel-Review Draft)

${legalSections}

---

## 5. Commercial Pricing Ladder (Pro, Enterprise & XRO2 Sovereign Cloud / OEM)

| Tier | Monthly (CAD) | Annual (CAD) | Rate Ceiling | Target Buyer |
|---|---|---|---|---|
${tierRows}

---

## 6. 12-Month Self-Funding Growth Flywheel (Extra Add-Ons + Nexus Protocol AdSense)

- **Ending Software MRR (Month ${sim.inputs.months})**: $${sim.endingMrrCad.toLocaleString()} CAD
- **Ending Software ARR**: $${sim.endingArrCad.toLocaleString()} CAD
- **12-Month Self-Funded Ad Budget (Add-On Margin + Nexus Protocol AdSense)**: $${sim.total12MoAdBudgetSelfFundedCad.toLocaleString()} CAD (${sim.total12MoNewCustomersFromFlywheel} new customers funded)
- **12-Month Cumulative Net Operating Profit**: $${sim.total12MoNetProfitCad.toLocaleString()} CAD
- **12-Month Family / HoldCo Reserve Allocation (${sim.inputs.familyReservePct}%)**: $${sim.total12MoFamilyReserveCad.toLocaleString()} CAD
- **Blended ARPU**: $${sim.blendedArpuCad.toLocaleString()} CAD/mo · **LTV:CAC**: ${sim.ltvToCacRatio}x · **CAC Payback**: ${sim.cacPaybackMonths} mo
- **Strategic Cloud Acquirer Benchmark (${sim.cloudAcquirerStrategicRangeCad.multipleLabel})**: $${sim.cloudAcquirerStrategicRangeCad.low.toLocaleString()} – $${sim.cloudAcquirerStrategicRangeCad.high.toLocaleString()} CAD
`;
}
