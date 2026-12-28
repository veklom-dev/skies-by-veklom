# Security Summary

- **Reviewed Files**: 42 source files across `server.ts`, `src/engine/`, `src/components/`, and `scripts/` plus 268 locked dependency packages via `bun audit` (0 vulnerabilities reported).
- **Issues Resolved**: 3

### Issues Resolved

| Risk Area | File(s) | What Was Hardened |
|---|---|---|
| Per-Route Request Rate Limiting | `server.ts`, `src/engine/rateLimitEngine.ts` | Added a bounded sliding-window rate limiter (`SlidingWindowRateLimiter`, max 5,000 tracked client keys) across all 13 `/v1/*` routes (20–600 RPM), emitting `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`, `Retry-After`, and fail-closed `HTTP 429` responses to block compute exhaustion against CPU-heavy endpoints like `/v1/falsification/run`. |
| Sovereign Data-Residency Zone Validation | `server.ts`, `src/engine/rateLimitEngine.ts` | Enforced an explicit Canadian sovereign zone allowlist (`ca-yul-02`, `ca-yyz-01`, `ca-yvr-03`, `ca-central-1`, `canadaeast`, `canadacentral`) on `POST /v1/governance/pia/validate` and `PATCH /v1/switchboard/registers`, rejecting foreign regions such as `us-east-1` fail-closed with `HTTP 403`. |
| Oversized Field Inputs & Defensive Response Headers | `server.ts`, `src/engine/rateLimitEngine.ts` | Enforced strict per-field UTF-8 string length ceilings (`source` <= 16,384 chars, `payloadText`/`prompt`/`upstreamToolResponse` <= 8,192 chars, `sql` <= 2,048 chars, `toolName` <= 96 chars, `runtime` <= 48 chars) returning `HTTP 400`, plus `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, `Cache-Control: no-store`, and `app.disable('x-powered-by')` (keeping iframe embedding intact). |

### Safeguards Verified

| Check | Status |
|---|---|
| Dependency Supply-Chain Audit (`bun audit`) | Verified — 0 vulnerabilities across 268 locked packages. |
| Client-Side XSS & Dangerous DOM Sinks | Verified — 0 occurrences of `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `document.write`, `eval`, or `new Function`. |
| Server-Side Shell & File-Path Isolation | Verified — 0 occurrences of `child_process` execution; malformed JSON handled cleanly without stack-trace disclosure; `cellId` restricted to `^[a-zA-Z0-9._-]{1,64}$`. |
| Policy & Injection Fail-Closed Gates | Verified — VekCode `.asd` parser blocks Cedar/shell injection syntax; WebMCP enforces <= 25 tools, <= 34/38 trampolines, blocks `:3000`/`:8000` and NGINX `<1.30.7`, and blocks hidden BCC exfiltration with `HTTP 403`. |
| Cryptographic Response Integrity | Verified — Every `/v1/*` response emits a real Node `crypto.createHash('sha256')` digest (`X-Response-Sha256`) and real `process.hrtime.bigint()` latency (`X-Measured-Server-Ms`). |
| Honest Hardware Isolation Boundary | Verified — Endpoints requiring bare-metal `/dev/kvm`, `memfd_secret(2)`, or physical FIDO2 AAL3 NFC hardware enforce policy first (`HTTP 403`) and honestly return `HTTP 501` instead of faking success. |

---

## PoC Verification

### 1. Compute-Exhaustion Flood Against `POST /v1/falsification/run`
- **Entry Point**: `POST /v1/falsification/run` (`server.ts`, lines 636–647), which executes the 9-gate, 3,200+ case falsification and Monte Carlo stress suite synchronously on Node.js.
- **Unpatched Behavior**: Repeated automated POST requests from a single client were processed without throttling, allowing CPU saturation.
- **Hardened Control**: `rateLimitRoute('POST /v1/falsification/run', 20)` (`server.ts`, lines 129–151 & 636) delegates to `SlidingWindowRateLimiter.check()` (`src/engine/rateLimitEngine.ts`, lines 155–197).
- **Verification**:
  - Unit test `src/engine/rateLimitEngine.test.ts` sends 20 allowed requests (`remaining` decrements cleanly to `0`), confirms request #21 returns `allowed: false` with `retryAfterSec >= 1`, and verifies window recovery after 60 seconds.
  - Live HTTP verification (`scripts/falsify-and-stress-verify.mjs`) confirms `POST /v1/falsification/run` emits `X-RateLimit-Limit: 20` and real `X-RateLimit-Remaining` headers.

### 2. Cross-Border Data-Residency Bypass (`sovereignZone: "us-east-1"`)
- **Entry Point**: `POST /v1/governance/pia/validate` (`server.ts`, lines 255–266) and `PATCH /v1/switchboard/registers` (`server.ts`, lines 370–384).
- **Unpatched Behavior**: Arbitrary region strings such as `us-east-1` were accepted and reflected into PIA digests and switchboard register responses.
- **Hardened Control**: `isSovereignCanadianZone(rawZone)` (`src/engine/rateLimitEngine.ts`, lines 23–30 & 123–128) validates incoming regions against the 6-zone Canadian allowlist before any PII tokenization or CR0 register update runs.
- **Verification**:
  - Sending `POST /v1/governance/pia/validate` with `{"sovereignZone":"us-east-1","payloadText":"test"}` returns `HTTP 403` with `verdict: "SOVEREIGN_ZONE_VIOLATION"` and `consequenceDeltaCad: 0`.
  - Valid Canadian zones (`ca-yul-02`, `ca-yyz-01`, `ca-yvr-03`, `ca-central-1`, `canadaeast`, `canadacentral`) continue to succeed with `HTTP 200`.

### 3. Oversized Field Payload & Missing Defensive HTTP Headers
- **Entry Point**: `POST /v1/policies/compile` (`server.ts`, lines 217–232), `POST /v1/governance/pia/validate` (lines 269–280), `POST /v1/virtualdb/deltas/query` (lines 428–439), and `POST /v1/webmcp/tools/invoke` (lines 486–503), plus global response middleware (lines 155–163).
- **Unpatched Behavior**: A single valid JSON request under the 256 KB Express body limit could still supply a 200,000-character `.asd` source or SQL string directly into recursive-descent parsing, and responses lacked MIME-sniffing and referrer-policy headers.
- **Hardened Control**: `validateStringLength()` (`src/engine/rateLimitEngine.ts`, lines 130–145) rejects oversized strings with `HTTP 400` (`INPUT_LENGTH_EXCEEDED`), and Express middleware attaches `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and `Permissions-Policy: geolocation=(), microphone=(), camera=()`.
- **Verification**:
  - Sending `POST /v1/policies/compile` with a 20,000-character `source` field returns `HTTP 400` with `error: "INPUT_LENGTH_EXCEEDED"`.
  - Live HTTP responses include `X-Content-Type-Options: nosniff` and `Referrer-Policy: no-referrer`, verified by `scripts/falsify-and-stress-verify.mjs` and the Deal Room's live `/v1/enterprise/audit-status` probe.
