# Decentralized Post-Quantum 3-Door Control Plane & Firecracker `vChip` / `vGPU` / `vDB` Technical Specification

**Specification Version:** `veklom-pqc-3door-firecracker-v1.0.0`  
**Core Invariant:** Consequence Law Zero ($\Delta C_{\text{unauthorized}} \equiv \$0.00$) · Zero Listening Host TCP Sockets · Cryptographically Host-Bound Virtual Hardware

---

## Part 1: Architectural Design — Decentralized Post-Quantum Cryptographic (PQC) Control Plane

### 1.1 Decentralized Topology & Post-Quantum Cryptographic Stack

The control plane eliminates single-host root compromise and harvest-now-decrypt-later exposure by splitting root custody across a 3-node Canadian IXP sovereign quorum (`ca-yyz-01` TorIX, `ca-yul-02` QIX, `ca-yvr-03` VanIX) running Raft/BFT metadata consensus with threshold multi-party computation (MPC) root shares:

| Control Plane Layer | Post-Quantum / Cryptographic Primitive | Placement & Wire Contract | Physics & Diligence Rationale |
|---|---|---|---|
| **Transport Key Exchange** | Hybrid `X25519` + **FIPS 203 `ML-KEM-768` / `ML-KEM-1024`** | QUIC v1/v2 TLS 1.3 over `UDP/443` (`vlink-qc-01`) | Protects every control session against quantum decryption; **0-RTT is strictly disabled** to prevent replay of state-mutating commands. |
| **Two-Tier Integrity & Commit Seals** | **In-Memory SHA-256 Merkle Ratchet** + **FIPS 204 `ML-DSA-65` (3,309 B) / `ML-DSA-87`** | SHA-256 on intra-epoch micro-steps; `ML-DSA` strictly at Epoch Commit Gates & Door Approvals | Respects CPU signing physics (120–500 µs per ML-DSA signature) so high-frequency state transitions never bottleneck while every commit boundary is PQC-sealed. |
| **Decentralized Root Authority** | **2-of-3 MPC-Split Root Keys** + Raft/BFT Metadata Quorum | Independent chassis across TorIX / QIX / VanIX | No single bare-metal host holds the complete root signing key, neutralizing single-chassis DDR5 physical bus interposer attacks (`TEE.fail` / `DDRop`). |
| **Guest ↔ Host IPC Framing** | **`virtio-vsock` (`AF_VSOCK`)** + **RFC 8949 §4.2.1 Deterministic CBOR** | Firecracker host ↔ microVM boundary (zero guest TCP/IP stack) | Host decrypts & verifies QUIC frames in userspace before forwarding minimal dCBOR over `AF_VSOCK` (never `mmap`ing raw encrypted packets into guest RAM). |

---

### 1.2 Three-Door Cold-Key Access Model

All privileged operations enter through one of three mutually isolated cryptographic doors. Every door is fail-closed: missing hardware presence, insufficient quorum, unverified PQC transport, or TCP fallback produces an immediate denial with $\Delta C_{\text{unauthorized}} \equiv \$0.00$.

```
                     ┌────────────────────────────────────────────────────────┐
                     │    Decentralized PQC Control Plane (QUIC UDP/443)      │
                     │    Hybrid X25519 + ML-KEM-768/1024 · 2-of-3 Quorum     │
                     └───────────┬──────────────────┬──────────────────┬──────┘
                                 │                  │                  │
                 ┌───────────────▼──┐    ┌──────────▼────────┐   ┌────▼────────────────┐
                 │  DOOR 1: USER    │    │ DOOR 2: EMERGENCY │   │ DOOR 3: AGENT       │
                 │  Human Operator  │    │ Break-Glass / E-St│   │ Autonomous MicroVM  │
                 │  FIDO2 Cold Key  │    │ 2-of-3 Air-Gapped │   │ ZERO Cold-Key Access│
                 │  (UV=required)   │    │ ML-DSA-87 Quorum  │   │ Ephemeral <=300s    │
                 │  + ML-DSA-65 Seal│    │ + Dead-Man E-Stop │   │ ML-KEM + Cedar <=25 │
                 └───────┬──────────┘    └─────────┬─────────┘   └────┬────────────────┘
                         │                         │                  │
            Approve Bucket B -> C      O(1) 32B/64B Key Shred    Read Bucket A / Stage B
            Inspect & Sign Commits     Tetragon SIGKILL (<1ms)   vChip/vGPU/vDB Handles
                                       Root PQC Epoch Rotation   HARD DENY: Bucket C / Export
```

| Door | Principal Class | Cold-Key Custody | PQC Auth Stack | Permitted Scope | Explicit Fail-Closed Denials | Session TTL |
|---|---|---|---|---|---|---|
| **Door 1 · User** | Verified human operator / release approver | Hardware FIDO2/WebAuthn Cold Key (e.g., Yubico Security Key C NFC, `UV=required`; private key never leaves secure element) | Hardware WebAuthn assertion + RFC 8693 OIDC token + Host `ML-DSA-65` Epoch Commit Seal | Inspect Bucket B diffs, invoke scoped `vChip`/`vGPU`/`vDB` calls, promote approved Bucket B deltas to Bucket C | Cannot bypass Door 2 2-of-3 quorum for root PQC rotation; cannot export raw host/container files or disable WORM logging | Per-commit physical tap ($\le 15\text{ min}$ lease) |
| **Door 2 · Emergency** | Incident commanders & offline custodial officers | **2-of-3 air-gapped hardware Cold Keys** across separate jurisdictional vaults + physical Dead-Man E-Stop | 2-of-3 threshold `ML-DSA-87` / FIDO2 offline signatures verified by corridor Raft quorum | Instant $O(1)$ 32B/64B `memfd_secret(2)` key-slot shred, Tetragon BPF LSM `SIGKILL` ($<1\text{ ms}$), CR1 write-fence freeze, root PQC epoch rotation | Never callable by agents or cloud APIs; single break-glass key alone cannot rotate root authority | Single-use break-glass token (auto-expires on completion) |
| **Door 3 · Automated-Agent** | Autonomous AI agents & CI workers inside Firecracker cells | **ZERO cold-key access**; receives only host-minted ephemeral capability tokens bound to `VM_ID || CR4_EPOCH` | `ML-KEM-768` session binding + Cedar partial-eval policy filter ($\le 25$ active MCP tools) | Read-only Bucket A snapshots (PII-tokenized), volatile Bucket B staging (`/dev/zram` + `dm-crypt`), handle-based `vChip`/`vGPU`/`vDB` RPC | Hard denial on Bucket C commits, raw container file export, root key rotation, cold-key signing, and direct outbound internet egress | Ephemeral $\le 300\text{ s}$ (shredded on cell teardown) |

---

### 1.3 QUIC/UDP-Exclusive Firecracker MicroVM Orchestration (Bypassing TCP)

Host `nftables` + Cilium Tetragon enforce **zero listening TCP sockets** on the bare-metal control plane. All orchestrator-to-host traffic rides over **QUIC v1/v2 (`UDP/443`, logical channel `vlink-qc-01`)**, while host-to-guest traffic rides strictly over paravirtualized **`virtio-vsock` (`AF_VSOCK`)** so Firecracker guests boot with **zero TCP/IP stack** and zero `virtio-net` egress:

| QUIC Stream Class | Transport Primitive | Wire Encoding | Why Bypassing TCP Eliminates Overhead & Improves Speed | Replay & Loss Semantics |
|---|---|---|---|---|
| **Stream 0 · MicroVM Lifecycle Control** | Bidirectional reliable QUIC stream (`UDP/443`) | RFC 8949 §4.2.1 dCBOR + `ML-DSA-65` lease | Collapses TCP 3-way + separate TLS 1.3 handshakes into a single 1-RTT PQC handshake, keeping control dispatch well inside the ~150 ms Firecracker boot budget. | **0-RTT disabled**; monotonic CR4 sequence numbers + sliding nonce replay table. |
| **Stream 1 · Emergency E-Stop & CR1 Fence** | High-priority unidirectional QUIC stream + WireGuard overlay | Compact 23–64 B dCBOR kill/fence frame | **Eliminates TCP head-of-line (HoL) blocking**: emergency kill signals and Tetragon `SIGKILL` directives never stall behind dropped telemetry or snapshot transfers. | Immediate host execution: $O(1)$ `memfd_secret` key-slot zeroing + `mprotect(PROT_NONE)`. |
| **Stream 2 · `vChip` / `vGPU` / `vDB` Control RPC** | Multiplexed per-cell QUIC streams bridged to host `AF_VSOCK` | dCBOR capability frame + 58 B SHA-256 CID lineage pointer | **QUIC Connection Migration** preserves live agent leases across dual-homed IXP failover (`TorIX ↔ QIX`) without TCP `RST` session drops. | Host decrypts & verifies QUIC frames in host userspace first, then dispatches minimal dCBOR over `AF_VSOCK`. |
| **Stream 3 · Heartbeats & Posture Telemetry** | **QUIC DATAGRAM** (RFC 9221 unreliable frames) | Zero-PII packed INT16/dCBOR metrics | Stale telemetry frames drop cleanly under congestion without TCP retransmission storms or bufferbloat. | Periodic signed epoch anchors; strict `UDP/443` allowlist enforced in host `nftables`. |

#### End-to-End Orchestrator Dispatch Sequence
1. **Lease Issuance (Control Quorum):** Quorum verifies Door 1/2/3 credentials and issues a short-lived `ML-DSA-65` signed dCBOR execution lease specifying `VM_ID`, `CR4_EPOCH`, allowed MCP tool subset ($\le 25$), and Bucket A read-only EROFS digest.
2. **QUIC/UDP Dispatch (`Stream 0`):** Host `skiesd` receives the lease over `UDP/443` (`vlink-qc-01`), verifies the `ML-DSA-65` signature in host userspace, and allocates a 32-byte Bucket B `dm-crypt` key inside `memfd_secret(2)` (unmapped from kernel direct map).
3. **Firecracker MicroVM Spawn:** `skiesd` boots Firecracker over `/dev/kvm` with a read-only `EROFS` rootfs, a volatile plain-mode `dm-crypt` over `/dev/zram` Bucket B block device, `virtio-rng`, and `AF_VSOCK` (zero `virtio-net` interfaces).
4. **Teardown & $O(1)$ Evaporation:** Upon completion or Door 2 E-Stop (`Stream 1`), the host zeroes the 32B/64B key slot in a single 64-byte cache line (`O(1)`), calls `mprotect(PROT_NONE)`, issues Tetragon `SIGKILL` ($<1\text{ ms}$), and seals the session receipt to the Merkle log.

---

## Part 2: Technical Specification — Integrating `vChip`, `vGPU`, and `vDB` Into the Firecracker Sandbox

Firecracker deliberately minimizes its VMM attack surface (no PCIe passthrough, no complex device emulation, no shared host filesystem mounts). Rather than weakening Firecracker with host filesystem mounts or guest GPU drivers, `vChip`, `vGPU`, and `vDB` are exposed strictly as **narrow, capability-scoped `AF_VSOCK` paravirtualized brokers** whose cryptographic keys and backing stores remain exclusively in host memory (`memfd_secret(2)`).

```
┌──────────────────────────────────────────────────────────────────────────────┐
│  FIRECRACKER MICROVM (Untrusted Agent Guest · Read-Only EROFS · 0 TCP/IP)    │
│                                                                              │
│   [Agent Runtime] ──dCBOR──▶ /dev/vsock (Host CID 2)                         │
│     • Port 4096: vChip (CR0–CR4 registers, opaque crypto handles, 58B CID)   │
│     • Port 4097: vGPU  (Scoped tensor/inference RPC · Zero PCIe BAR access)  │
│     • Port 4098: vDB   (Logical SQL/KV overlay · Zero TCP :5432 / no creds)  │
└───────────────────────────────────────┬──────────────────────────────────────┘
                                        │ virtio-vsock (AF_VSOCK) + dCBOR
┌───────────────────────────────────────▼──────────────────────────────────────┐
│  SOVEREIGN HOST BROKER (`skiesd` · Host Kernel + memfd_secret(2) Key Vault)  │
│                                                                              │
│  1. Verify VM_ID + Door 3 Ephemeral Lease + Cedar Policy Filter (<=25 tools) │
│  2. Derive per-VM handles: HKDF-SHA256(host_master, VM_ID||CR4||ML-KEM)      │
│  3. Enforce Container File Wall: Guest EROFS, /run/secrets/* & Bucket A      │
│     repos NEVER cross out of host custody to guest RAM or external clouds.   │
└──────────────┬──────────────────────────┬───────────────────────────┬────────┘
               │                          │                           │
      ┌────────▼────────┐        ┌────────▼─────────────┐    ┌────────▼────────┐
      │  vChip Engine   │        │    vGPU Broker       │    │   vDB Gateway   │
      │  CR0–CR4 + KDF  │        │  • Local Separate    │    │  • Bucket A RO  │
      │  memfd_secret   │        │    GPU Chassis OR    │    │  • Bucket B     │
      │  58B CID Proofs │        │  • Mode A Bilingual  │    │    dm-crypt/zram│
      │  (0 raw keys)   │        │    PII-Tokenized     │    │  • Law 25 Scrub │
      └─────────────────┘        │  • Mode B Attested   │    └─────────────────┘
                                 │    H100/B200 CC      │
                                 └──────────────────────┘
```

### 2.1 `vChip` — Virtual Cryptographic & Policy Register Co-Processor

- **Guest Exposure inside Firecracker:** Exposed at `/dev/vsock` (`CID 2`, port `4096`) alongside `virtio-rng`. Guests send RFC 8949 dCBOR frames to read policy state registers (`CR0` residency mode, `CR1` write-fence bit, `CR2` active drift/budget ceiling, `CR3` Bucket B Merkle root, `CR4` monotonic epoch) and invoke handle-based cryptographic operations (`sign_receipt`, `verify_cid`, `derive_ephemeral_nonce`).
- **Host Cryptographic Binding:** Every opaque handle is bound to the exact Firecracker process via:
  $$\text{Key}_{\text{handle}} = \text{HKDF-SHA256}\big(\text{HostMasterKey},\; \text{VM\_ID} \parallel \text{CR4\_EPOCH} \parallel \text{ML-KEM\_SessionSecret}\big)$$
  stored exclusively in host `memfd_secret(2)` memory. Raw private keys, Door 1/2 cold-key handles, and host sealing keys **never** enter guest physical RAM.
- **Cloud Isolation & Container File Protection:** Cloud control integrations can verify the 58-byte SHA-256 CID lineage proof emitted by `vChip` without seeing host secrets, `/run/secrets/*`, or EROFS container layers.
- **Failure & $O(1)$ Shred Semantics:** On Door 2 E-Stop or Cedar denial, the host zeroes the 32B/64B session key slot in a single cache line ($O(1)$) and closes the `AF_VSOCK` listener immediately.

### 2.2 `vGPU` — Cryptographically Bound Compute & Confidential Burst Broker

- **Guest Exposure inside Firecracker:** Exposed strictly as a narrow `AF_VSOCK` inference/vector RPC queue (`CID 2`, port `4097`). **Zero PCIe passthrough** is exposed to Firecracker, keeping the microVM attack surface minimal and eliminating guest GPU driver kernel vulnerabilities.
- **Host Cryptographic Binding:** The host `vGPU` broker validates the calling microVM's `AF_VSOCK` peer `CID`, Cedar budget lease, and active tool cap ($\le 25$), then binds an ephemeral per-job envelope key before dispatching compute to one of three sovereign targets:
  1. **Local Sovereign GPU Silicon (0% Cloud):** Dedicated local AMD MxGPU SR-IOV / IOMMU passthrough or a separate-chassis Kata v4.3.1+ NVIDIA MIG/Confidential Compute node (respecting Firecracker's intentional lack of PCIe passthrough and NVIDIA's separate-chassis CC rules).
  2. **Mode A Regional Cloud Burst (Zero-PII Arithmetic):** Passes prompts through the 4-stage bilingual French/English PII tokenization proxy (`[RAMQ_1]`, `[SIN_1]`, `[PERSON_1]`) before dispatching strictly sanitized tokens over QUIC/TLS to a regional GPU pool; upstream responses containing unmapped PII fail closed with `HTTP 422 UNMAPPED_PII_REFUSED`.
  3. **Mode B Confidential GPU Burst:** Releases encrypted job keys strictly after CNCF Trustee verifies the remote H100/B200 Confidential GPU hardware attestation quote.
- **Zero Cloud Access to Sensitive Container Files:** Remote cloud GPUs **never** mount the Firecracker rootfs, EROFS container layers, source repositories, or host `/var/lib/veklom/` volumes—they receive only tokenized arithmetic prompts (Mode A) or attested ciphertext payloads (Mode B).

### 2.3 `vDB` — Zero-Mutation Three-Bucket VirtualDB Continuity Gateway

- **Guest Exposure inside Firecracker:** Exposed via `AF_VSOCK` logical query proxy (`CID 2`, port `4098`) with **zero guest TCP `:5432` socket exposure**. Agents submit Cedar-scoped SQL/KV operations accompanied by their Door 3 ephemeral lease token.
- **Host Cryptographic Binding:** The host `vDB` engine enforces Cedar row/column policies, serves reads from immutable **Bucket A** snapshots, and redirects all speculative writes (`INSERT`/`UPDATE`/`DELETE`) into a per-VM **Bucket B** volatile overlay backed by plain-mode `dm-crypt` over `/dev/zram` keyed by a 32-byte host `memfd_secret(2)` key. Production **Bucket C** tables experience **0 bytes of mutation** until Door 1 human Cold-Key sign-off.
- **Cloud Isolation & Container File Protection:** Database credentials stay locked in host `/run/secrets/db_url` (never mounted into the microVM or leaked into container environment variables). When external cloud models request structured context via `vDB`, two-pass Quebec Law 25 bilingual PII scrubbing removes RAMQ, SIN, and NER spans before any projection crosses the host boundary.
- **Failure & $O(1)$ Shred Semantics:** Failed agent verification or Door 2 E-Stop shreds the Bucket B `dm-crypt` key slot in $O(1)$ + `mprotect(PROT_NONE)`, instantly evaporating all speculative mutations while leaving Bucket A and Bucket C bit-identical.

---

## Part 3: Honest Maturity & Verification Boundary

| Component | Current Live Verification Scope (Userspace / Node.js) | Bare-Metal Kernel / Hardware Target (`skiesd`) |
|---|---|---|
| **3-Door Cold-Key Policy Evaluator & Fail-Closed API** | **HARDENED_LIVE** (`GET /v1/architecture/pqc-control-plane-spec`, `POST /v1/architecture/pqc-door-evaluate`, `src/engine/pqcControlPlaneSpecEngine.ts`) | Enforced identically at host `skiesd` ingress with physical FIDO2 NFC + 2-of-3 Raft quorum |
| **Mode A Bilingual PII Proxy & Zero-Mutation SQL Overlay** | **HARDENED_LIVE** (Express + `node:sqlite` `:memory:` overlay + Quebec RAMQ / Canadian SIN proxy) | Paired with plain-mode `dm-crypt` over `/dev/zram` & host PostgreSQL 17/18 HA |
| **Firecracker `/dev/kvm`, `AF_VSOCK`, `memfd_secret(2)`, Tetragon LSM** | **SPECIFIED / HONEST `HTTP 501` ON NON-KVM HOSTS** (never faked as `200 OK`) | Compiled bare-metal Linux 6.12+ LTS host runtime (`skiesd`) |
