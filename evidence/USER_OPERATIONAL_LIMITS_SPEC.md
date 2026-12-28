# Skies by Veklom — Formal User Operational Limits Specification (`SPEC.1`)

- **Artifact ID**: `SPEC.1`
- **Generator**: `scripts/verify_enterprise_production_master.mjs`
- **Generated**: 2026-12-04T14:09:40.343Z
- **Jurisdiction**: Quinte West, Ontario, Canada (Canadian Sovereign Hybrid Cloud Fabric)

## 1. Purpose & UI Safety-Cap Synchronization
This specification formally defines every hard operational invariant enforced by the Skies by Veklom control plane and synchronized 1:1 with the UI safety caps across Spatial OS, Hybrid Fabric, VirtualDB, and Docs & Legal. Any change to `ROUTE_RATE_POLICIES`, `INPUT_FIELD_LIMITS`, `SOVEREIGN_CANADIAN_ZONES`, or `ALLOWED_PROBE_PORTS` updates both the live server middleware and this specification deterministically.

## 2. Formal Operational Boundary Invariants

| ID | Category | Parameter | Enforced Limit | Enforcement Layer | UI Sync Target |
| --- | --- | --- | --- | --- | --- |
| `INV-01` | Cryptographic Wire Framing | VFRAC-1 Hot-Path Ethernet MSS Ceiling | <= 1,460 bytes (Single TCP/MTU frame, Ed25519) | NexusSwitchPipelineEngine (node:crypto Ed25519) | Hybrid Fabric -> 6-Tier Nexus Switch & Optical MCP Panel |
| `INV-02` | Financial Consequence Law Zero | Abort Gate A Autonomous Spend Ceiling | <= $50.00 CAD/USD per lease ($0.00 on Bucket B abort) | NexusSwitchPipelineEngine Abort Gate A & Gate B | Hybrid Fabric -> Hardened Switch Abort Gates |
| `INV-03` | Volatile Memory & Zero-Diff Disk | Bucket A Baseline Disk Mutation Ceiling | 0 bytes baseline disk mutation until signed commit | VirtualDB 3-Bucket Overlay & RealSqliteGatewayEngine (SQLITE_READONLY) | VirtualDB Workspace & Spatial OS Write Fence |
| `INV-04` | O(1) Key-Shred Evaporation | Volatile Session Key Wipe Time Complexity | O(1) fixed 32-byte key zeroization (independent of payload size) | Buffer.fill(0) AES-256-GCM key shred + memfd_secret(2) contract | Spatial OS -> O(1) Key-Shred Wipe & Emergency Stop |
| `INV-05` | Canadian Data Residency | Allowed Sovereign Compute & API Zones | ca-yul-02, ca-yyz-01, ca-yvr-03, ca-central-1, canadaeast, canadacentral | Express /v1/* isSovereignCanadianZone() -> HTTP 403 | Docs & Legal -> Guardrails & Rate Limits |
| `INV-06` | Quebec Law 25 Section 17 | Interprovincial / Cross-Border Personal Data Gate | 64-hex SHA-256 TIA artifact mandatory outside CA-QC | evaluateVlinkProvinceRoute() & validateCustomerDsn() | Hybrid Fabric -> vlink Lab & Docs & Legal -> DSN Validator |
| `INV-07` | Quebec Law 25 s. 12.1 / AMF / OSFI E-23 | Anti-Rubber-Stamp Human Review Gate | >= 10 seconds logged human review + 1-year decision lineage | Write Fence Human Sign-off & Cold Key Commit Flow | Docs & Legal -> Privacy & Law 25 DPA & Spatial OS Cold Key |
| `INV-08` | Kernel Isolation & eBPF Budget | Cilium Tetragon Trampoline & Runtime Contract | <= 34/38 trampolines · Kata >= 4.3.1 · runc barred · canonical port :8092 | POST /v1/cells/execute -> HTTP 403 policy / HTTP 501 without /dev/kvm | Proof & Buyers -> OSCAL Audit & Spatial OS Cell Controls |
| `INV-09` | API Abuse & Rate-Limit Envelope | Per-Route Sliding-Window Request Cap | 20–600 req/min across 41 hardened routes (HTTP 429) | SlidingWindowRateLimiter (bounded 5,000 tracked keys) | Docs & Legal -> Guardrails & Rate Limits Table |
| `INV-10` | Input Anti-DoS Bounds | Maximum UTF-8 Field Lengths | ASD <= 16,384 · PII <= 8,192 · SQL <= 2,048 chars | validateStringLength() -> HTTP 400 on overflow | Docs & Legal -> Input Field Length Guardrails |
| `INV-11` | Outbound Network & DSN Safety | Allowlisted Probe Ports & Public-IP Pinning | Ports {443, 5432, 3306, 6379, 6380, 25060} · 3,500 ms timeout · 0 credentials sent | probeDsnNetworkConnectivity() -> HTTP 403 private/metadata block | Docs & Legal -> Production Kit & Live Probes |
| `INV-12` | Single-Use Challenge & Spatial WebXR Contract | FIDO2 Challenge TTL & W3C WebXR Block-Up Stub | 32-byte nonce · 120 s TTL · HTTP 409 replay burn · WebXR fail-closed desktop fallback | Fido2ChallengeVerifier & Spatial OS Three.js WebXR stub contract | Spatial OS Status Bar & Production Kit -> FIDO2 Witness |

## 3. Live Per-Route Sliding-Window Rate Limits (`HTTP 429`)

| Route Pattern | Limit (req/min) | Window | Security Purpose |
| --- | ---: | ---: | --- |
| `POST /v1/falsification/run` | 20 | 60s | CPU-intensive 3,200+ case falsification suite; protected against compute exhaustion. |
| `POST /v1/ledger/commit` | 60 | 60s | FIDO2 AAL3 Cold Key epoch sealing; prevents hardware tap flooding. |
| `POST /v1/cells/execute` | 120 | 60s | MicroVM Bucket B staging boundary; guards hypervisor slot allocation. |
| `POST /v1/cells/:id/evaporate` | 240 | 60s | High-priority emergency O(1) key-shred stop channel. |
| `POST /v1/policies/compile` | 240 | 60s | VekCode .asd recursive-descent AST + Cedar compiler. |
| `POST /v1/governance/pia/validate` | 180 | 60s | Quebec Law 25 bilingual RAMQ/SIN validation & PIA digesting. |
| `PATCH /v1/switchboard/registers` | 180 | 60s | CR0–CR4 mode switching and hybrid cloud burst control. |
| `POST /v1/webmcp/tools/invoke` | 300 | 60s | Hardened WebMCP Cedar partial-eval + 2-pass PII gateway. |
| `POST /v1/virtualdb/deltas/query` | 600 | 60s | Two-Pass RAM overlay SQL throughput lane. |
| `GET /v1/mesh/corridor/nodes` | 600 | 60s | Federated Canadian IXP corridor status inspection. |
| `POST /v1/mesh/corridor/heal` | 120 | 60s | Byzantine quorum (>=2 witnesses) autonomous corridor self-heal. |
| `GET /v1/audit/bundle` | 120 | 60s | OSCAL 1.1.2 verification & live host attestation bundle. |
| `GET /v1/enterprise/audit-status` | 120 | 60s | Live server audit, rate-limit policy & boundary disclosure endpoint. |
| `POST /v1/trust/validate-dsn` | 180 | 60s | Customer DSN TLS, password-redaction, metadata SSRF & Law 25 admission check. |
| `POST /v1/trust/probe-dsn-network` | 30 | 60s | SSRF-hardened outbound DNS + pinned-IP TLS/PG-SSL handshake probe (strict 30 RPM cap). |
| `POST /v1/trust/deploy-kit` | 60 | 60s | Canadian bare-metal Caddy/WireGuard/Docker/preflight deployment bundle generator. |
| `POST /v1/trust/fido2/challenge` | 60 | 60s | Single-use 32-byte cryptographic challenge issuance with 120s TTL. |
| `POST /v1/trust/fido2/verify` | 60 | 60s | Single-use WebAuthn / Ed25519 signature verification & replay-burn monotonic counter. |
| `GET /v1/trust/certification-evidence` | 120 | 60s | Reads verified HERMETIC.1, FALS-MATRIX.1, DOSSIER.1, and SPEC.1 evidence artifacts. |
| `POST /v1/trust/certification-evidence/run` | 20 | 60s | Executes 26-pass adversarial falsification suite & regenerates disk evidence reports. |
| `GET /v1/substrate/host-specs` | 120 | 60s | Live physical host CPU/RAM/OS introspection via real Node.js os.* APIs. |
| `POST /v1/substrate/placement-evaluate` | 120 | 60s | Owned-hardware vs. Canadian cloud overflow placement strategy & locality proof evaluation. |
| `GET /v1/substrate/stamp-probes` | 120 | 60s | RFC 8762 STAMP + MAD (50% breakdown point) outlier rejection metrology. |
| `POST /v1/substrate/trial-calendar-check` | 120 | 60s | Mon–Fri 09:00–17:00 graceful-restriction calendar guard evaluation. |
| `GET /v1/substrate/credit-flywheel` | 120 | 60s | Asymptotic credit regeneration curve & idle-freeze SHA-256 invariant anchor. |
| `POST /v1/substrate/sabotage-demo` | 60 | 60s | Live 60-second sabotage simulation with real O(1) 32-byte key-shred microsecond timing. |
| `GET /v1/substrate/metrics/stream` | 30 | 60s | Live SSE hardware CPU/RAM/latency telemetry stream (max 16 concurrent clients). |
| `POST /v1/substrate/test-replay` | 120 | 60s | Single-use permit commit + immediate replay rejection (DENY_REPLAYED_OPERATION, Delta C = 0). |
| `POST /v1/substrate/arbitrage-evaluate` | 120 | 60s | Late-2026 stranded GPU egress physics, marginal power margin, 3-year TCO & Ontario IESO grid-flex evaluator. |
| `GET /.well-known/mcp.json` | 240 | 60s | Machine-readable MCP & x402 Discovery manifest. |
| `GET /status` | 240 | 60s | Live Veklom Nexus & Skies control-plane runtime status. |
| `GET /openapi.json` | 240 | 60s | OpenAPI 3.1 contract for Agent Discovery & x402 endpoints. |
| `GET /v1/nexus/state` | 240 | 60s | Veklom Nexus Discovery markets, Lock VNP config, P0 cell traces & 6-link Locker Phycer chain. |
| `POST /v1/nexus/config` | 120 | 60s | Updates Lock VNP spend cap, Vault Frozen kill switch, network, or registers a validated mini-market. |
| `POST /v1/nexus/x402-precheck` | 180 | 60s | Live HTTP 402 Payment Required challenge, anti-replay verification & Ed25519 VFRAC-1 receipt issuance. |
| `POST /v1/nexus/locker-canary` | 120 | 60s | Records operator agreements or executes durable outbox canary without falsifying external :8092 state. |
| `GET /.well-known/smartbridge.json` | 240 | 60s | Auto-discovery manifest for Veklom SmartBridge Hub (OpenAI + Veklom V-Link) ports & health. |
| `POST /v1/chat/completions` | 180 | 60s | OpenAI-compatible SmartBridge chat completions router with PII/secret blinding & Kill Switch. |
| `POST /api/bridge/vlink/invoke` | 180 | 60s | Veklom V-Link bidirectional bus for cross-app state sync, x402 safety checks & Merkle receipts. |
| `POST /mcp` | 180 | 60s | JSON-RPC 2.0 MCP endpoint for Veklom V-Link tools and health discovery. |
| `POST /v1/smartbridge/sync` | 60 | 60s | SSRF-hardened outbound bidirectional heartbeat & Veklom V-Link sync to paired Veklom Nexus hub. |

## 4. Spatial Rendering & W3C WebXR Block-Up Stubbing Contract
- **WebGPURenderer & TSL Restraint**: Spatial OS enforces bounded cell geometry, deterministic telemetry cues, and clean Light/Dark contrast without decorative latency inflation.
- **W3C WebXR Block-Up Stubbing Contract**: Desktop 3D remains the canonical operator instrument; WebXR sessions fail closed to desktop fallback whenever XR hardware or secure contexts are absent.
- **Fail-Closed Hardware Boundary**: Endpoints requiring `/dev/kvm`, `memfd_secret(2)`, Cilium Tetragon eBPF LSM, or physical FIDO2 AAL3 hardware keys return honest `HTTP 501` rather than faking hardware passes.
