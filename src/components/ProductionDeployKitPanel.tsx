import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  KeyRound,
  Network,
  RefreshCw,
  Server,
  ShieldAlert,
} from 'lucide-react';
import type {
  CanadianPopId,
  DeployKitResult,
} from '../engine/productionDeployKitEngine';
import type {
  CloudConnectorReadinessReport,
  DsnNetworkProbeResult,
} from '../engine/dsnProbeEngine';
import type {
  ChallengeVerificationResult,
} from '../engine/fido2ChallengeEngine';
import { ExportPreviewModal } from './ExportPreviewModal';
import { ExportPayload, triggerReliableExport } from '../utils/exportFile';

function uint8ToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUint8(b64u: string): Uint8Array {
  const normalized = b64u.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  const binary = atob(normalized + pad);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

const PROBE_PRESETS = [
  {
    label: 'Private RFC 1918 IP (Expect HTTP 403 Block)',
    dsn: 'postgresql://svc:DoNotSendMe!@10.0.0.25:5432/prod?sslmode=verify-full',
    requireCanadian: false,
  },
  {
    label: 'Disallowed SSH Port 22 (Expect HTTP 403 Block)',
    dsn: 'postgresql://svc:DoNotSendMe!@pg.ca-central-1.veklom.ca:22/prod?sslmode=verify-full',
    requireCanadian: true,
  },
  {
    label: 'Missing TLS Remote Postgres (Expect HTTP 422 Block)',
    dsn: 'postgresql://svc:DoNotSendMe!@pg.ca-central-1.veklom.ca:5432/prod',
    requireCanadian: true,
  },
  {
    label: 'Local Sovereign SQLite (Safe Pass)',
    dsn: 'sqlite://data/sovereign-ledger.db',
    requireCanadian: true,
  },
];

export function ProductionDeployKitPanel() {
  // 1. Deploy Kit state
  const [popId, setPopId] = useState<CanadianPopId>('ca-qix-montreal');
  const [domain, setDomain] = useState<string>('api.veklom.ca');
  const [tlsEmail, setTlsEmail] = useState<string>('ops@veklom.ca');
  const [wireguardCidr, setWireguardCidr] = useState<string>('10.42.10.0/24');
  const [pgReplicaHost, setPgReplicaHost] = useState<string>('pg-ro.ca-yul.veklom.internal');
  const [enableRedisRateLimiter, setEnableRedisRateLimiter] = useState<boolean>(true);
  const [kitResult, setKitResult] = useState<DeployKitResult | null>(null);
  const [selectedArtifactIdx, setSelectedArtifactIdx] = useState<number>(0);
  const [generatingKit, setGeneratingKit] = useState<boolean>(false);
  const [copiedFilename, setCopiedFilename] = useState<string | null>(null);
  const [exportPayload, setExportPayload] = useState<ExportPayload | null>(null);

  // 2. Cloud Connector & FIDO2 Challenge state
  const [connectorReport, setConnectorReport] = useState<CloudConnectorReadinessReport | null>(null);
  const [fidoStatus, setFidoStatus] = useState<{
    monotonicCommitCounter: number;
    burnedChallengeCount: number;
    witnessPublicKeyFingerprint: string;
  } | null>(null);
  const [fidoVerifyLog, setFidoVerifyLog] = useState<{
    initial: ChallengeVerificationResult;
    replay?: ChallengeVerificationResult;
    replayHttpStatus?: number;
  } | null>(null);
  const [runningFido, setRunningFido] = useState<boolean>(false);

  // 3. Live Network DSN Probe state
  const [probeDsn, setProbeDsn] = useState<string>(PROBE_PRESETS[0].dsn);
  const [probeRequireCanadian, setProbeRequireCanadian] = useState<boolean>(false);
  const [probeResult, setProbeResult] = useState<{
    httpStatus: number;
    measuredMs: string;
    probe: DsnNetworkProbeResult;
  } | null>(null);
  const [probingNetwork, setProbingNetwork] = useState<boolean>(false);

  const generateKit = async () => {
    setGeneratingKit(true);
    try {
      const resp = await fetch('/v1/trust/deploy-kit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          popId,
          domain,
          tlsEmail,
          wireguardCidr,
          pgReplicaHost,
          enableRedisRateLimiter,
        }),
      });
      const data = await resp.json();
      setKitResult(data.kit as DeployKitResult);
      setSelectedArtifactIdx(0);
    } finally {
      setGeneratingKit(false);
    }
  };

  const loadCloudConnectors = async () => {
    try {
      const resp = await fetch('/v1/trust/cloud-connectors');
      if (resp.ok) {
        const data = await resp.json();
        setConnectorReport(data.report as CloudConnectorReadinessReport);
        setFidoStatus(data.fido2Status);
      }
    } catch {
      // Ignore network load failure
    }
  };

  useEffect(() => {
    void generateKit();
    void loadCloudConnectors();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCopyArtifact = async (filename: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedFilename(filename);
      setTimeout(() => setCopiedFilename(null), 1800);
    } catch {
      // Clipboard blocked in headless mode
    }
  };

  const handleExportKit = () => {
    if (!kitResult?.ok) return;
    const payload = triggerReliableExport(
      `skies-canadian-deploy-kit-${popId}.md`,
      kitResult.combinedMarkdown,
      'text/markdown;charset=utf-8'
    );
    setExportPayload(payload);
  };

  const runEd25519ChallengeAndReplayTest = async () => {
    setRunningFido(true);
    try {
      const chResp = await fetch('/v1/trust/fido2/challenge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actionScope: 'SEAL_SOVEREIGN_PRODUCTION_EPOCH' }),
      });
      const chData = await chResp.json();
      const challengeId = chData.challenge.challengeId as string;

      const verifyResp = await fetch('/v1/trust/fido2/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'software_witness',
          challengeId,
          useServerWitnessSelfTest: true,
        }),
      });
      const verifyData = await verifyResp.json();

      // Immediately replay the exact same burned challenge to prove HTTP 409 replay protection
      const replayResp = await fetch('/v1/trust/fido2/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'software_witness',
          challengeId,
          useServerWitnessSelfTest: true,
        }),
      });
      const replayData = await replayResp.json();

      setFidoVerifyLog({
        initial: verifyData.result as ChallengeVerificationResult,
        replay: replayData.result as ChallengeVerificationResult,
        replayHttpStatus: replayResp.status,
      });
      if (replayData.fido2Status) {
        setFidoStatus(replayData.fido2Status);
      }
    } finally {
      setRunningFido(false);
    }
  };

  const runLiveWebAuthnHardwarePrompt = async () => {
    setRunningFido(true);
    try {
      const chResp = await fetch('/v1/trust/fido2/challenge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actionScope: 'HARDWARE_WEBAUTHN_OPERATOR_SEAL' }),
      });
      const chData = await chResp.json();
      const challengeId = chData.challenge.challengeId as string;
      const challengeB64 = chData.challenge.challengeBase64Url as string;

      if (!window.PublicKeyCredential || !navigator.credentials?.create) {
        setFidoVerifyLog({
          initial: {
            verified: false,
            status: 'INVALID_SIGNATURE_OR_BINDING',
            attestationLevel: 'NONE',
            challengeId,
            actionScope: 'HARDWARE_WEBAUTHN_OPERATOR_SEAL',
            monotonicCommitCounter: fidoStatus?.monotonicCommitCounter ?? 1,
            receiptSha256: '',
            detail:
              'This browser context does not expose WebAuthn (requires HTTPS or localhost with Touch ID / YubiKey). Use the Ed25519 Cryptographic Witness button beside it to verify the server challenge-response flow.',
          },
        });
        return;
      }

      const challengeBytes = base64UrlToUint8(challengeB64);
      const userIdBytes = new Uint8Array(16);
      crypto.getRandomValues(userIdBytes);

      const cred = (await navigator.credentials.create({
        publicKey: {
          challenge: challengeBytes.buffer as ArrayBuffer,
          rp: { name: 'Skies by Veklom' },
          user: {
            id: userIdBytes.buffer as ArrayBuffer,
            name: 'operator@veklom.ca',
            displayName: 'Skies Sovereign Operator',
          },
          pubKeyCredParams: [
            { type: 'public-key', alg: -7 },
            { type: 'public-key', alg: -257 },
          ],
          authenticatorSelection: { userVerification: 'preferred' },
          timeout: 45_000,
        },
      })) as PublicKeyCredential | null;

      if (!cred) {
        throw new Error('Hardware key prompt was cancelled.');
      }

      const resp = cred.response as AuthenticatorAttestationResponse;
      const authDataBytes =
        typeof resp.getAuthenticatorData === 'function'
          ? new Uint8Array(resp.getAuthenticatorData())
          : new Uint8Array(37);
      const clientDataB64 = uint8ToBase64Url(new Uint8Array(resp.clientDataJSON));
      const authDataB64 = uint8ToBase64Url(authDataBytes);

      const verifyResp = await fetch('/v1/trust/fido2/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'webauthn',
          challengeId,
          clientDataJSONBase64Url: clientDataB64,
          authenticatorDataBase64Url: authDataB64,
          credentialId: cred.id,
        }),
      });
      const verifyData = await verifyResp.json();
      setFidoVerifyLog({ initial: verifyData.result as ChallengeVerificationResult });
      if (verifyData.fido2Status) setFidoStatus(verifyData.fido2Status);
    } catch (err) {
      setFidoVerifyLog({
        initial: {
          verified: false,
          status: 'INVALID_SIGNATURE_OR_BINDING',
          attestationLevel: 'NONE',
          challengeId: 'cancelled',
          actionScope: 'HARDWARE_WEBAUTHN_OPERATOR_SEAL',
          monotonicCommitCounter: fidoStatus?.monotonicCommitCounter ?? 1,
          receiptSha256: '',
          detail: `Hardware authenticator prompt did not complete: ${err instanceof Error ? err.message : String(err)}`,
        },
      });
    } finally {
      setRunningFido(false);
    }
  };

  const runLiveNetworkProbe = async (overrideDsn?: string, overrideCanadian?: boolean) => {
    setProbingNetwork(true);
    try {
      const resp = await fetch('/v1/trust/probe-dsn-network', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dsn: overrideDsn ?? probeDsn,
          requireCanadianResidency: overrideCanadian ?? probeRequireCanadian,
        }),
      });
      const measuredMs = resp.headers.get('x-measured-server-ms') ?? 'n/a';
      const data = await resp.json();
      setProbeResult({
        httpStatus: resp.status,
        measuredMs,
        probe: data.probe as DsnNetworkProbeResult,
      });
    } finally {
      setProbingNetwork(false);
    }
  };

  const activeArtifact = kitResult?.artifacts?.[selectedArtifactIdx];

  return (
    <div className="space-y-6">
      {/* 1. Canadian Bare-Metal Anchor & Edge Production Deployment Kit */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 max-w-3xl">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Server className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              1. Canadian Bare-Metal &amp; Edge Production Deployment Kit
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Generates ready-to-deploy Caddy TLS 1.3 edge config, outbound-only WireGuard <code className="font-mono text-[11px]">vlink0</code> corridor config, hardened Docker Compose (control plane + Redis rate-limit store + read-only PostgreSQL TLS mirror), and a bare-metal preflight verification script with SHA-256 digests.
            </p>
          </div>
          <button
            type="button"
            disabled={!kitResult?.ok}
            onClick={handleExportKit}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-slate-900 dark:bg-sky-600 text-white hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export Deployment Kit (.md)
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
          <label className="space-y-1">
            <span className="font-medium text-slate-700 dark:text-slate-300">Canadian Colocation PoP</span>
            <select
              value={popId}
              onChange={(e) => setPopId(e.target.value as CanadianPopId)}
              className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs text-slate-900 dark:text-white"
            >
              <option value="ca-qix-montreal">QIX Montreal (Law 25 QC)</option>
              <option value="ca-torix-toronto">TorIX Toronto (ON)</option>
              <option value="ca-vanix-vancouver">VanIX Vancouver (BC)</option>
              <option value="ca-quinte-west">Quinte West Vault (ON HQ)</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-700 dark:text-slate-300">Public API Domain</span>
            <input
              type="text"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 font-mono text-xs text-slate-900 dark:text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-700 dark:text-slate-300">ACME TLS Email</span>
            <input
              type="email"
              value={tlsEmail}
              onChange={(e) => setTlsEmail(e.target.value)}
              className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 font-mono text-xs text-slate-900 dark:text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-700 dark:text-slate-300">WireGuard vlink /24 CIDR</span>
            <input
              type="text"
              value={wireguardCidr}
              onChange={(e) => setWireguardCidr(e.target.value)}
              className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 font-mono text-xs text-slate-900 dark:text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-700 dark:text-slate-300">Read-Only PG Mirror Host</span>
            <input
              type="text"
              value={pgReplicaHost}
              onChange={(e) => setPgReplicaHost(e.target.value)}
              className="w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 font-mono text-xs text-slate-900 dark:text-white"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={enableRedisRateLimiter}
              onChange={(e) => setEnableRedisRateLimiter(e.target.checked)}
              className="rounded accent-sky-600"
            />
            <span>Include Redis 7 distributed sliding-window rate-limit store</span>
          </label>
          <button
            type="button"
            disabled={generatingKit}
            onClick={() => void generateKit()}
            data-testid="generate-deploy-kit-btn"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-slate-900 dark:bg-sky-600 text-white hover:bg-slate-800 dark:hover:bg-sky-500 cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            {generatingKit ? 'Generating…' : 'Generate Hardened Kit'}
          </button>
        </div>

        {kitResult && !kitResult.ok && (
          <div className="rounded-md border border-red-300 dark:border-red-800 bg-red-50/70 dark:bg-red-950/30 p-3 text-xs text-red-800 dark:text-red-300 space-y-1">
            <div className="font-semibold">Fail-Closed Input Validation Rejected Unsafe Parameters:</div>
            <ul className="list-disc pl-5 space-y-0.5">
              {kitResult.errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {kitResult?.ok && activeArtifact && (
          <div className="space-y-3" data-testid="deploy-kit-output">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
              <div className="flex flex-wrap gap-1">
                {kitResult.artifacts.map((art, idx) => (
                  <button
                    key={art.filename}
                    type="button"
                    onClick={() => setSelectedArtifactIdx(idx)}
                    className={`px-3 py-1.5 text-xs font-mono rounded transition-colors cursor-pointer ${
                      idx === selectedArtifactIdx
                        ? 'bg-slate-900 dark:bg-sky-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {art.filename}
                  </button>
                ))}
              </div>
              <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                Manifest SHA-256: {kitResult.manifestSha256.slice(0, 16)}…
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="font-semibold text-slate-900 dark:text-white">{activeArtifact.title}</span>
                <span className="text-slate-500 dark:text-slate-400"> — {activeArtifact.purpose}</span>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyArtifact(activeArtifact.filename, activeArtifact.content)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Copy className="w-3 h-3" aria-hidden="true" />
                {copiedFilename === activeArtifact.filename ? 'Copied' : `Copy ${activeArtifact.filename}`}
              </button>
            </div>

            <pre className="rounded-md bg-slate-950 text-sky-100 p-4 font-mono text-[11px] leading-relaxed overflow-x-auto max-h-80">
              {activeArtifact.content}
            </pre>
          </div>
        )}
      </section>

      {/* 2. Live Server Cloud Connectors & FIDO2 Single-Use Challenge Verifier */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="space-y-0.5">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                2. Server Cloud OIDC, Redis &amp; HSM Readiness
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Live server-side <code className="font-mono text-[11px]">process.env</code> audit. Enforces Canadian-only regions and never accepts raw IAM secrets from browsers.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadCloudConnectors()}
              className="px-2.5 py-1.5 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Refresh
            </button>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
            {(connectorReport?.connectors ?? []).map((conn) => (
              <div key={conn.id} className="py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="font-semibold text-slate-900 dark:text-white">{conn.provider}</div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400">{conn.detail}</div>
                  <div className="font-mono text-[10px] text-slate-500">
                    Env: {conn.requiredEnvVars.join(', ')} · Region: {conn.detectedRegion}
                  </div>
                </div>
                <span
                  className={`font-mono text-[11px] font-bold whitespace-nowrap ${
                    conn.status === 'CONFIGURED_CANADIAN_READY'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : conn.status === 'MISCONFIGURED_FOREIGN_REGION'
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {conn.status === 'CONFIGURED_CANADIAN_READY'
                    ? 'CANADIAN READY'
                    : conn.status === 'MISCONFIGURED_FOREIGN_REGION'
                      ? 'FOREIGN BLOCKED'
                      : 'UNCONFIGURED ON HOST'}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              3. Single-Use FIDO2 / Cryptographic Witness
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Issues a real 32-byte server challenge, verifies the signature, increments the monotonic commit counter, and blocks replay attempts with HTTP 409.
            </p>
          </div>

          {fidoStatus && (
            <div className="grid grid-cols-2 gap-2 rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 font-mono text-[11px] tabular-nums">
              <div>
                <div className="text-slate-500">Monotonic Counter</div>
                <div className="font-bold text-slate-900 dark:text-white" data-testid="fido-counter">
                  #{fidoStatus.monotonicCommitCounter}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Burned Challenges</div>
                <div className="font-bold text-slate-900 dark:text-white">{fidoStatus.burnedChallengeCount}</div>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={runningFido}
              onClick={() => void runEd25519ChallengeAndReplayTest()}
              data-testid="run-fido-witness-btn"
              className="px-3.5 py-2 text-xs font-semibold rounded-md bg-slate-900 dark:bg-sky-600 text-white hover:bg-slate-800 dark:hover:bg-sky-500 cursor-pointer disabled:opacity-50"
            >
              {runningFido ? 'Verifying…' : 'Verify Ed25519 Witness + Prove HTTP 409 Replay Block'}
            </button>
            <button
              type="button"
              disabled={runningFido}
              onClick={() => void runLiveWebAuthnHardwarePrompt()}
              className="px-3.5 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
            >
              Prompt Browser Hardware Key (Touch ID / YubiKey WebAuthn)
            </button>
          </div>

          {fidoVerifyLog && (
            <div className="space-y-2 text-xs font-mono" data-testid="fido-verify-result">
              <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 space-y-1">
                <div className={fidoVerifyLog.initial.verified ? 'text-emerald-700 dark:text-emerald-400 font-bold' : 'text-amber-700 dark:text-amber-400 font-bold'}>
                  {fidoVerifyLog.initial.status}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400">
                  Attestation: {fidoVerifyLog.initial.attestationLevel}
                </div>
                <div className="font-sans text-[11px] text-slate-700 dark:text-slate-300">
                  {fidoVerifyLog.initial.detail}
                </div>
              </div>

              {fidoVerifyLog.replay && (
                <div className="rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/30 p-3 space-y-1">
                  <div className="text-amber-800 dark:text-amber-300 font-bold">
                    Replay Check (HTTP {fidoVerifyLog.replayHttpStatus}): {fidoVerifyLog.replay.status}
                  </div>
                  <div className="font-sans text-[11px] text-slate-700 dark:text-slate-300">
                    {fidoVerifyLog.replay.detail}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* 4. Live Hardened DSN Network & TLS Handshake Prober */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="space-y-1">
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Network className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            4. Live Network DSN Handshake Prober (Pinned Public IP · Zero Credentials Sent)
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Resolves DNS, blocks loopback/private/cloud-metadata IP ranges and non-database ports fail-closed, and runs a real TLS or PostgreSQL SSLRequest negotiation against public endpoints without ever sending database passwords.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {PROBE_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setProbeDsn(preset.dsn);
                setProbeRequireCanadian(preset.requireCanadian);
                void runLiveNetworkProbe(preset.dsn, preset.requireCanadian);
              }}
              className="px-2.5 py-1 text-[11px] font-medium rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={probeDsn}
            onChange={(e) => setProbeDsn(e.target.value)}
            aria-label="DSN to probe over network"
            className="flex-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 font-mono text-xs text-slate-900 dark:text-white"
          />
          <button
            type="button"
            disabled={probingNetwork}
            onClick={() => void runLiveNetworkProbe()}
            data-testid="run-dsn-network-probe-btn"
            className="px-4 py-2 text-xs font-semibold rounded-md bg-slate-900 dark:bg-sky-600 text-white hover:bg-slate-800 dark:hover:bg-sky-500 cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            {probingNetwork ? 'Probing…' : 'Run Live TLS/DNS Probe'}
          </button>
        </div>

        {probeResult && (
          <div
            data-testid="dsn-network-probe-result"
            className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-2 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-mono font-bold">
                {probeResult.probe.safeToBridge ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                ) : (
                  <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                )}
                <span className={probeResult.probe.safeToBridge ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}>
                  {probeResult.probe.verdict} (HTTP {probeResult.httpStatus})
                </span>
              </div>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                Server: {probeResult.measuredMs} ms
              </span>
            </div>
            <div className="font-mono text-[11px] text-slate-700 dark:text-slate-300 break-all">
              Redacted DSN: {probeResult.probe.validation.redactedDsn}
            </div>
            <div className="text-slate-700 dark:text-slate-300">{probeResult.probe.detail}</div>
          </div>
        )}
      </section>

      <ExportPreviewModal
        payload={exportPayload}
        onClose={() => setExportPayload(null)}
      />
    </div>
  );
}
