================================================================
 Skies by Veklom ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â Linux / KVM / Hardware Kernel Proof Runner
================================================================
[1/7] Checking KVM / WSL2 prerequisites...
=== Veklom / Skies WSL2 & Linux Kernel Prerequisites Check ===
[INFO] Architecture: x86_64 | Kernel: 6.18.58.1-microsoft-standard-WSL2
[OK] KVM kernel module loaded.
[OK] /dev/kvm is readable and writable by veklom.
[OK] Found node -> /usr/bin/node
[OK] Found ip -> /usr/sbin/ip
[OK] Found tcpdump -> /usr/bin/tcpdump
[OK] Found mount -> /usr/bin/mount
[OK] Found umount -> /usr/bin/umount
[OK] Found optional firecracker -> /usr/local/bin/firecracker
[INFO] Optional mkfs.erofs not installed (will use fallback or skip).
[INFO] Optional tetra not installed (will use fallback or skip).
[2/7] Compiling native C11 core (bin/skies-native-core)...
{"ok":true,"primitive":"mlock+MADV_DONTDUMP+volatile_zeroize_O1","lockedPages":true,"keyBytesShredded":32,"shred1KbUs":0.080,"shred1MbUs":0.055,"residualNonZeroBytes":0}
{"ok":true,"datasetMb":16,"elements":4194304,"scalarMs":2.775,"vectorizedMs":1.379,"vectorizedGbPerSec":11.33,"vectorizedFasterThanScalar":true,"hitsMatch":true,"hits":1618944}
[3/7] Running SEC-SANDBOX.1 (MicroVM Containment Matrix)...
[SEC-SANDBOX.1] PASS: Wrote /mnt/c/Users/veklom/skiesbyveklom/skies-by-veklom/evidence/sandbox_containment_matrix_report.json
[4/7] Running SEC-SANDBOX.5 (Read-Only EROFS Governed CLI)...
Wrote /mnt/c/Users/veklom/skiesbyveklom/skies-by-veklom/evidence/microvm_cell_hardening_proof.json
{"operation":"write_to_protected_path","outcome":"denied","errno":"EROFS"}
[5/7] Running SEC-PCAP.1 (Zero-Egress Kernel Audit)...
Wrote /mnt/c/Users/veklom/skiesbyveklom/skies-by-veklom/evidence/offline_capture_audit.json
{"operation":"outbound_egress_capture","outcome":"CAPTURE_FAILED","external_packets":null,"tcp_sockets":null}
