# Skies by Veklom — Production Launch Runbook (RC → GA)

This runbook takes **Skies by Veklom** from its verified local Release Candidate (`v1.0.0-rc1+`) into full enterprise General Availability (`v1.0.0`) with zero fake passes and full ACSC ISM December 2026 + Law 25 / PIPEDA compliance.

---

## 1. Pre-Flight Verification (Already Passing Locally)

Run these commands from `c:\Users\veklom\skiesbyveklom\skies-by-veklom`:

```powershell
npm run lint
npm run build
npx tsx --test src/components/spatial/seasonalHolidayEffects.test.ts
npm run verify:fabric
node tools/verify-evidence-bundle.mjs --scope=userspace
```

Expected:
- `tsc --noEmit`: 0 errors
- `vite build`: clean production bundle
- `verify:fabric`: 6/6 multi-port integration checks passed (`:3000`, `:3001`, `:8092`, `:8081`)
- `verify-evidence-bundle.mjs --scope=userspace`: 4/4 userspace assertions passed (`SEC-CLEANROOM.1`, `FALS-MATRIX.1`, `DOSSIER.1`, `SPEC.1`)
- `GET /api/ready`: HTTP `200` with `ready: true`

---

## 2. Lock In the 5 Linux / Kernel / Hardware Proofs (9/9 Strict Gate)

### Option A — Local HP ProBook G8 (WSL2 Ubuntu 24.04)
1. Enable Intel VT-x in Admin PowerShell (or BIOS `F10` → *Intel Virtualization Technology*):
   ```powershell
   Install-Module -Name HPCMSL -AcceptLicense -Force
   Set-HPBIOSSettingValue -Name "Virtualization Technology (VTx)" -Value "Enable"
   ```
2. Reboot once, then install Ubuntu 24.04:
   ```powershell
   wsl --install -d Ubuntu-24.04
   ```
3. Inside Ubuntu 24.04:
   ```bash
   cd /mnt/c/Users/veklom/skiesbyveklom/skies-by-veklom
   bash scripts/run-all-kernel-proofs.sh
   ```

### Option B — Canadian Bare-Metal Linux Host (Production Evidence)
Deploy on a Canadian bare-metal host (e.g., OVHcloud Beauharnois or AWS `ca-central-1` metal) with `/dev/kvm`, `firecracker`, `tcpdump`, `libfido2` + physical YubiKey, and ALSA/PipeWire, then run:
```bash
bash scripts/run-all-kernel-proofs.sh
```

This executes all 5 kernel/hardware verifiers (`SEC-SANDBOX.1`, `SEC-SANDBOX.5`, `SEC-PCAP.1`, `SEC-WEB3.1`, `SEC-AUDIO.1`), regenerates `evidence/assertion_records_16pt.json`, and enforces the strict 9/9 release gate (`node tools/verify-evidence-bundle.mjs`).

---

## 3. Production Cutover Checklist (GA `v1.0.0`)

1. **Secrets & Environment:** Set production `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `GEMINI_API_KEY`, and `SKIES_CLAIM_SECRET` in your host secret manager (never commit `.env`).
2. **TLS & Reverse Proxy:** Terminate TLS 1.3 in front of `:3000` (Control Plane) and `:3001` (MCP Proxy); keep `:8092` (`skiesd`) and `:8081` (Telemetry) bound to loopback (`127.0.0.1`) or private VPC only.
3. **Health & Readiness Probes:** Point your load balancer / uptime monitor at `GET /api/ready` (returns `200` when ready, `503` if degraded).
4. **Release Tag:**
   ```bash
   git tag -a v1.0.0 -m "Skies by Veklom v1.0.0 GA"
   git push origin v1.0.0
   ```
5. **Rollback Plan:** Keep the previous container/release artifact tagged `v1.0.0-rc1`; if `/api/ready` returns `503` after cutover, immediately route traffic back to the prior release and inspect `.skies-state/alerts.json`.
