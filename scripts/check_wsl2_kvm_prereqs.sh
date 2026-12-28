#!/usr/bin/env bash
set -euo pipefail

echo "=== Veklom / Skies WSL2 & Linux Kernel Prerequisites Check ==="

ARCH=$(uname -m)
KERNEL=$(uname -r)
echo "[INFO] Architecture: $ARCH | Kernel: $KERNEL"
if [[ "$ARCH" != "x86_64" ]]; then
  echo "[WARN] Non-x86_64 host ($ARCH). Standard x86_64 Firecracker/KVM runners require x86_64."
fi

if lsmod | grep -qE 'kvm_intel|kvm_amd|kvm'; then
  echo "[OK] KVM kernel module loaded."
else
  echo "[FAIL] KVM module not loaded. On Windows 11 WSL2, add 'nestedVirtualization=true' under [wsl2] in %USERPROFILE%\\.wslconfig and run 'wsl --shutdown'."
fi

if [[ -e /dev/kvm ]]; then
  if [[ -r /dev/kvm && -w /dev/kvm ]]; then
    echo "[OK] /dev/kvm is readable and writable by $(whoami)."
  else
    echo "[FAIL] /dev/kvm exists but lacks RW permissions. Run: sudo setfacl -m u:${USER}:rw /dev/kvm"
  fi
else
  echo "[FAIL] /dev/kvm not found."
fi

for bin in node ip tcpdump mount umount; do
  if command -v "$bin" >/dev/null 2>&1; then
    echo "[OK] Found $bin -> $(command -v "$bin")"
  else
    echo "[MISSING] $bin is required."
  fi
done

for opt_bin in firecracker mkfs.erofs tetra; do
  if command -v "$opt_bin" >/dev/null 2>&1; then
    echo "[OK] Found optional $opt_bin -> $(command -v "$opt_bin")"
  else
    echo "[INFO] Optional $opt_bin not installed (will use fallback or skip)."
  fi
done
