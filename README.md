# Veklom Core & Skies

**Where the cloud meets its private side.**

`veklom-core` houses the fail-closed verification harness, kernel containment probes, eBPF LSM policies, Canadian control-plane cutover blueprints, bilingual MCP PII tokenization proxy, and CI evidence gates for the Veklom / Skies Sovereign AI Execution fabric.

---

## Core Architectural Invariants

1. **Consequence Law Zero (`ΔC ≡ $0.00`):** Speculative agent actions run in volatile Copy-on-Write isolation. Unauthorized writes or egress attempts are blocked synchronously and shredded before persistent state is modified.
2. **Decoupled Custody & Compute:** Persistent data, encryption keys, and policy governance remain under sovereign custody on Canadian-owned infrastructure, treating external cloud GPUs as untrusted arithmetic engines.
3. **Fail-Closed Evidence Verification:** Artifact presence is strictly separated from security pass/fail outcomes. Missing files, SHA-256 mismatches, placeholder commit strings, or unexpected kernel errnos/packets immediately exit non-zero (`exit 1`).

---

## Repository Structure

```text
veklom-core/
├── .github/
│   └── workflows/
│       └── evidence-gate.yml                   # CI gate: EROFS, tcpdump, SHA-256 & outcome verification
├── deploy/
│   └── canadian-cutover/
│       ├── cnpg-postgres-ha.yaml               # Canadian PostgreSQL 17 HA (QIX <-> TorIX, zero US egress)
│       └── keycloak-webauthn-aal3-realm.json   # Self-hosted OIDC enforcing hardware WebAuthn
├── evidence/
│   └── assertion_records_16pt.json             # Generated 9-assertion / 5-scope manifest
├── policies/
│   └── tetragon-zero-egress-lsm.yaml           # Consolidated Cilium Tetragon eBPF LSM policy
├── scripts/
│   ├── check_wsl2_kvm_prereqs.sh               # WSL2 nested virtualization & /dev/kvm check
│   └── run_kernel_egress_audit.mjs             # SEC-PCAP.1: isolated netns + tcpdump zero-egress audit
├── tests/
│   └── test_microvm_governed_cli.mjs           # SEC-SANDBOX.5: read-only EROFS write-denial probe
├── tools/
│   ├── generate_assertion_records.mjs          # Binds evidence to git rev-parse HEAD + SHA-256
│   └── verify-evidence-bundle.mjs              # Standalone fail-closed black-box verifier
├── .gitignore
└── README.md
```

---

## Quickstart (WSL2 / Ubuntu 24.04)

### 1. Check Kernel & Virtualization Prerequisites
```bash
bash scripts/check_wsl2_kvm_prereqs.sh
```

### 2. Run Live Kernel Containment & Egress Proofs
```bash
# SEC-SANDBOX.5: Verify unauthorized write returns EROFS
sudo node tests/test_microvm_governed_cli.mjs

# SEC-PCAP.1: Verify 0 external packets and 0 established TCP sockets in isolated netns
sudo node scripts/run_kernel_egress_audit.mjs
```

### 3. Generate & Verify the Evidence Bundle
```bash
node tools/generate_assertion_records.mjs
node tools/verify-evidence-bundle.mjs
```

---

## Scope & Assurance Boundaries

- **Local Verification Scope:** `verify-evidence-bundle.mjs` validates schema integrity, SHA-256 artifact digests, and measured test outcomes bound to an immutable `git rev-parse HEAD` commit SHA. Independent third-party operator reproduction and formal external assessments are tracked separately in `verification_scopes`.
- **Hardware & Regulatory Framing:** WebAuthn/FIDO2 gating is framed as hardware-backed approval pending formal NIST SP 800-63-4 AAL3 conformance assessment. Policy mappings to NIST AI 600-1, Quebec Law 25, Bill C-8, and OSFI E-23 support audit readiness and do not constitute a standalone statutory certification.
- **Subsystem Maturity:** Control-plane verification, bilingual RAMQ/SIN MCP PII tokenization, and local kernel probes are active in this repository; distributed bare-metal subsystems (`vlink`, `VIRTUALBD`, `VGPU VEKLOM`) are tracked as preview/planned components until dedicated specifications and benchmarks are published.

---

## Pre-Push Security Hygiene Checklist

- [ ] Ensure `.env` and any service-account JSONs are excluded by `.gitignore`.
- [ ] Rotate any credentials previously exposed in local terminals or chat logs before pushing.
- [ ] Confirm `git status` shows no raw `.pcap` captures or private keys staged for commit.
