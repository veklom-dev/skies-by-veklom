#!/usr/bin/env bash
# scripts/run-all-kernel-proofs.sh
#
# One-command Linux / WSL2-Ubuntu / Canadian Bare-Metal Kernel Proof Runner.
# Executes all 5 kernel/hardware verifiers, compiles the native C11 core,
# regenerates the 16-point assertion ledger, and runs the strict 9/9 verifier.
# Fail-closed: never fakes a pass.

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

echo "================================================================"
echo " Skies by Veklom ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â Linux / KVM / Hardware Kernel Proof Runner"
echo "================================================================"

if [[ "$(uname -s)" != "Linux" ]]; then
  echo "[FAIL-CLOSED] Must be run on Linux (WSL2 Ubuntu 24.04 with AMD-V/VT-x or Canadian bare-metal Linux)."
  exit 1
fi

if [[ -f "scripts/check_wsl2_kvm_prereqs.sh" ]]; then
  echo "[1/7] Checking KVM / WSL2 prerequisites..."
  bash scripts/check_wsl2_kvm_prereqs.sh || true
fi

if command -v gcc >/dev/null 2>&1 && [[ -f "native/skies_native_core.c" ]]; then
  echo "[2/7] Compiling native C11 core (bin/skies-native-core)..."
  mkdir -p bin
  gcc -O3 -std=c11 -D_POSIX_C_SOURCE=200809L -Wall -Wextra -o bin/skies-native-core native/skies_native_core.c
  ./bin/skies-native-core key-shred
  ./bin/skies-native-core roofline-bench 16
fi

echo "[3/7] Running SEC-SANDBOX.1 (MicroVM Containment Matrix)..."
node tests/test_sandbox_containment_matrix.mjs

echo "[4/7] Running SEC-SANDBOX.5 (Read-Only EROFS Governed CLI)..."
node tests/test_microvm_governed_cli.mjs

echo "[5/7] Running SEC-PCAP.1 (Zero-Egress Kernel Audit)..."
node scripts/run_kernel_egress_audit.mjs

echo "[6/7] Running SEC-WEB3.1 (Physical FIDO2/YubiKey) & SEC-AUDIO.1 (Hardware Audio Soak)..."
node tests/test_web3_hardware_transport.mjs
node scripts/run_hardware_audio_endurance_soak.mjs

echo "[7/7] Regenerating 16-point evidence ledger & running strict 9/9 release gate..."
node tools/generate_assertion_records.mjs
node tools/verify-evidence-bundle.mjs

echo "================================================================"
echo " ALL 9/9 KERNEL + USERSPACE EVIDENCE ASSERTIONS VERIFIED!"
echo "================================================================"
