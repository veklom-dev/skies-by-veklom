<div align="center">
  <img src="./assets/veklom-mark-dark.svg" alt="VEKLOM" width="88" />
  <h1>Skies by Veklom</h1>
  <h3>Where Cloud Meets Its Private Side.</h3>
  <p>A <strong>Veklom Inc.</strong> Technology Product</p>
  <p>
    <a href="https://veklom.com/">Live Site</a> &middot;
    <a href="https://api.veklom.com/api/ready">API Readiness</a> &middot;
    <a href="https://veklom-legal.jh85m8vjq2.workers.dev/security.html">Security</a> &middot;
    <a href="https://veklom-legal.jh85m8vjq2.workers.dev/privacy.html">Privacy</a> &middot;
    <a href="https://veklom-legal.jh85m8vjq2.workers.dev/legal.html">Legal</a>
  </p>
</div>

---

## 01. Corporate & Product Identity

| Field | Value |
|---|---|
| Legal Entity | Veklom Inc. |
| Jurisdiction | Canada (Federal — CBCA) |
| Incorporation Number | `CBCA #1846466-9` |
| Product | Skies by Veklom |
| Product ID | `VKLM-SKIES-001` |
| Division | Sovereign Cloud Boundary |
| Repository Type | Source & Distribution |
| Development Status | `PREVIEW` |
| Verification Status | `USERSPACE-VERIFIED` |
| Ownership Status | `PENDING_VERIFICATION` |
| Maintainer | `security@veklom.com` |
| Last Reviewed | `2026-12-28` |

> Corporate identity does not by itself establish legal ownership of every asset contained in this repository.

## Verification Status & Open Gates

| Surface | Status | Scope |
|---|---|---|
| TypeScript check & production build | `VERIFIED_LOCAL` | Reproducible via `npm run lint` and `npm run build` |
| Hosted CI workflows | `CI_CONFIGURED` | `.github/workflows/` (check Actions tab for live run state) |
| Hardware / HSM / kernel proofs | `OPEN_HARDWARE_GATE` | Bare-metal / TPM / optical attestation pending independent hardware verification |
| Legal IP & commercial license review | `OPEN_LEGAL_GATE` | `approved_for_publication: false` in `veklom.yaml` pending counsel sign-off |
| Historical key rotation | `OPEN_HUMAN_GATE` | Local runtime state directory (`.skies-state/`) untracked; key rotation and git-history cleanup tracked privately |

## 02. Executive Overview

**Skies by Veklom** provides a sovereign cloud boundary and API gateway (`veklom.com` / `api.veklom.com`) designed for organizations that require privacy-preserving routing, fail-closed API error handling, and verifiable audit trails before AI agents or cloud workloads interact with real systems.

### Who is it for?
- Engineering and security teams operating hybrid local-to-cloud AI workflows.
- Canadian enterprises designing for PIPEDA and Québec Law 25 (*Loi 25*) data minimization.

### Who is it not for?
- Teams seeking certified bare-metal / HSM isolation without supplying their own hardware attestation.

## 03. Capabilities & Maturity

| ID | Capability | Status | Evidence |
|---|---|---|---|
| `VKLM-CAP-001` | Public API gateway & readiness probe (`/api/ready`) | `VERIFIED` | [`https://api.veklom.com/api/ready`](https://api.veklom.com/api/ready) |
| `VKLM-CAP-002` | Fail-closed JSON `404` on unknown `/api/*` and `/v1/*` routes | `VERIFIED` | `server.ts` catch-all |
| `VKLM-CAP-003` | Bare-metal / hardware attestation enforcement | `PLANNED` | `EXTERNAL_GATE` (TPM/SEV-SNP/TDX required) |

## 04. Architecture & Trust Boundaries

- **Public entry:** `https://veklom.com/` and `https://api.veklom.com/` routed via Cloudflare Tunnel (`:5000`).
- **Fail-closed API boundary:** Unknown `/api/*` and `/v1/*` paths return structured JSON `404` (never SPA HTML `200`).
- **Security edge:** Sensitive scanner paths (e.g., `/.env`, `/.git/config`) return `HTTP 403`.
- **Assurance boundary:** Current runtime checks are **userspace-verified** on `win32-x64`, not bare-metal or HSM certified.

## 05. Verification

```bash
curl -fsS https://api.veklom.com/api/ready
```

## 06. Security, Privacy & Legal

- Vulnerability reporting: `security@veklom.com`
- Legal / privacy inquiries (PIPEDA, Québec Law 25, GDPR): `legal@veklom.com`
- Trust & Legal Hub: [`https://veklom-legal.jh85m8vjq2.workers.dev/`](https://veklom-legal.jh85m8vjq2.workers.dev/)

## 07. Machine Discovery

- Manifest: [`./veklom.yaml`](./veklom.yaml)
- Discovery does not grant execution authority, private source access, or licensing rights.

## 08. Federal Incorporation Disclaimer

Veklom Inc. is incorporated federally under the *Canada Business Corporations Act* (CBCA `#1846466-9`). Federal incorporation does not constitute Government of Canada endorsement, regulatory certification, patent protection, trademark registration, automatic IP assignment, or a guarantee of commercial or technical performance.

---

<div align="center">
  <strong>VEKLOM</strong> &middot; <em>Where Cloud Meets Its Private Side.</em><br/>
  &copy; 2026 Veklom Inc. &middot; <a href="https://veklom.com">https://veklom.com</a> &middot; Standard: <code>VGS-004 v1.0.0-draft</code>
</div>
