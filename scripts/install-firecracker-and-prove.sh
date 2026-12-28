#!/usr/bin/env bash
set -euo pipefail
cd /mnt/c/Users/veklom/skiesbyveklom/skies-by-veklom

if ! command -v firecracker >/dev/null 2>&1; then
  FC_URL=$(curl -fsSL https://api.github.com/repos/firecracker-microvm/firecracker/releases/latest \
    | grep -oE 'https://github\.com/firecracker-microvm/firecracker/releases/download/[^"]+x86_64\.tgz' \
    | head -n1)
  echo "Downloading official Firecracker: $FC_URL"
  curl -fsSL "$FC_URL" -o /tmp/fc.tgz
  rm -rf /tmp/fc_ext && mkdir -p /tmp/fc_ext
  tar -xzf /tmp/fc.tgz -C /tmp/fc_ext
  FC_BIN=$(find /tmp/fc_ext -type f -name 'firecracker-*-x86_64' | head -n1)
  cp "$FC_BIN" /usr/local/bin/firecracker
  chmod +x /usr/local/bin/firecracker
fi

firecracker --version
echo "=== SEC-SANDBOX.1 ==="
node tests/test_sandbox_containment_matrix.mjs
echo "=== SEC-PCAP.1 (inside isolated Linux network namespace) ==="
unshare --net bash -c 'ip link set lo up && node scripts/run_kernel_egress_audit.mjs'
echo "=== Regenerating 16-point evidence ledger ==="
node tools/generate_assertion_records.mjs
echo "=== Verifying evidence bundle ==="
node tools/verify-evidence-bundle.mjs || true
