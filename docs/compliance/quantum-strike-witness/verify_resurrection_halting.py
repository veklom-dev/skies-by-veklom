"""
Empirical Verification of Resurrection Halting on Tampering
Ensures that if V-Chip denies, the database remains dead / unresurrected.
"""

import os
import sys
import json
import sqlite3
import copy
from cryptography.hazmat.primitives.asymmetric import ed25519
from cryptography.exceptions import InvalidSignature

# Import test_catastrophic_restore helpers
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_catastrophic_restore import (
    get_canonical_db_hash,
    init_database_schema
)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
TEST_DB_PATH = os.path.join(BASE_DIR, "adversarial_test.db")
WITNESS_ROOT_PATH = os.path.join(BASE_DIR, "Witness_Root.json")
RECEIPT_CACHE_PATH = os.path.join(BASE_DIR, ".cache", "receipts", "latest_quantum_receipt.json")

def cleanup():
    for p in [TEST_DB_PATH, TEST_DB_PATH + "-wal", TEST_DB_PATH + "-shm", TEST_DB_PATH + "-journal"]:
        if os.path.exists(p):
            try: os.remove(p)
            except Exception: pass

def simulate_resurrection(witness_root: dict, cached_receipt: dict, target_db: str):
    """Executes step 7 V-Chip and resurrection into target_db."""
    # V-Chip Cryptographic Verification
    # Invariant 1: Epoch Fencing
    lease_rec = witness_root["ghost_lease"]
    if not (lease_rec["epoch_start"] <= cached_receipt["epoch"] <= lease_rec["epoch_end"]):
        raise ValueError("V-Chip REJECT: Epoch outside lease boundaries")
    if cached_receipt["epoch"] != witness_root["state_frontier"]["epoch"]:
        raise ValueError("V-Chip REJECT: Epoch mismatch between receipt and witness root")

    # Invariant 2: Identity Continuity
    if cached_receipt["lease_id"] != lease_rec["lease_id"]:
        raise ValueError("V-Chip REJECT: Lease ID mismatch")
    if cached_receipt["receipt_id"] != witness_root["receipt_id"]:
        raise ValueError("V-Chip REJECT: Receipt ID mismatch")
    if cached_receipt["signer_pubkey"] != witness_root["signer_pubkey"]:
        raise ValueError("V-Chip REJECT: Signer public key mismatch")

    # Invariant 3: Payload SHA-256 Digest
    import hashlib
    recomputed_payload_digest = hashlib.sha256(cached_receipt["quantum_payload"].encode("utf-8")).hexdigest()
    if recomputed_payload_digest != cached_receipt["payload_digest"]:
        raise ValueError("V-Chip REJECT: Recomputed payload digest does not match receipt digest")
    if recomputed_payload_digest != witness_root["payload_digest"]:
        raise ValueError("V-Chip REJECT: Recomputed payload digest does not match witness root digest")

    # Invariant 4: Ed25519 Signature Verification
    verify_key = ed25519.Ed25519PublicKey.from_public_bytes(bytes.fromhex(cached_receipt["signer_pubkey"]))
    signable_subset = {
        "receipt_id": cached_receipt["receipt_id"],
        "epoch": cached_receipt["epoch"],
        "lease_id": cached_receipt["lease_id"],
        "provider": cached_receipt["provider"],
        "quantum_backend": cached_receipt["quantum_backend"],
        "job_id": cached_receipt["job_id"],
        "entropy_type": cached_receipt["entropy_type"],
        "quantum_payload": cached_receipt["quantum_payload"],
        "payload_digest": cached_receipt["payload_digest"],
        "created_at": cached_receipt["created_at"]
    }
    verify_bytes = json.dumps(signable_subset, sort_keys=True, separators=(',', ':')).encode("utf-8")
    verify_key.verify(bytes.fromhex(cached_receipt["signature"]), verify_bytes)

    # Database Reconstruction
    conn = sqlite3.connect(target_db)
    init_database_schema(conn)
    cur = conn.cursor()
    cur.execute("""
    INSERT INTO ghost_leases VALUES (
        :lease_id, :epoch_start, :epoch_end, :current_epoch,
        :authority_public_key, :issued_at, :expires_at, :status, :lease_policy_digest
    )""", witness_root["ghost_lease"])
    cur.execute("""
    INSERT INTO quantum_receipts VALUES (
        :receipt_id, :epoch, :lease_id, :provider, :quantum_backend,
        :job_id, :entropy_type, :quantum_payload, :payload_digest,
        :signer_pubkey, :signature, :created_at
    )""", cached_receipt)
    cur.execute("""
    INSERT INTO state_frontier VALUES (
        :frontier_id, :epoch, :lease_id, :prev_root_hash,
        :receipt_root_hash, :state_root_hash, :receipt_count,
        :committed_at, :vchip_status
    )""", witness_root["state_frontier"])
    conn.commit()
    conn.close()

def main():
    with open(WITNESS_ROOT_PATH, "r", encoding="utf-8") as f:
        witness_root = json.load(f)
    with open(RECEIPT_CACHE_PATH, "r", encoding="utf-8") as f:
        cached_receipt = json.load(f)

    print("Checking that tampering halts resurrection before DB creation:")

    # Case 1: Tampered Payload
    cleanup()
    bad_payload = copy.deepcopy(cached_receipt)
    bad_payload["quantum_payload"] += "x"
    try:
        simulate_resurrection(witness_root, bad_payload, TEST_DB_PATH)
        assert False, "Should have failed"
    except ValueError as e:
        assert not os.path.exists(TEST_DB_PATH), "DB was created despite failed V-Chip payload check!"
        print("  [PASS] Tampered payload aborted resurrection; DB remains uncreated.")

    # Case 2: Tampered Signature
    cleanup()
    bad_sig = copy.deepcopy(cached_receipt)
    bad_sig["signature"] = ("0" if bad_sig["signature"][0] != "0" else "1") + bad_sig["signature"][1:]
    try:
        simulate_resurrection(witness_root, bad_sig, TEST_DB_PATH)
        assert False, "Should have failed"
    except InvalidSignature as e:
        assert not os.path.exists(TEST_DB_PATH), "DB was created despite failed V-Chip signature check!"
        print("  [PASS] Tampered signature aborted resurrection; DB remains uncreated.")

    # Case 3: Stale Epoch (< 100)
    cleanup()
    stale = copy.deepcopy(cached_receipt)
    stale["epoch"] = 99
    try:
        simulate_resurrection(witness_root, stale, TEST_DB_PATH)
        assert False, "Should have failed"
    except ValueError as e:
        assert not os.path.exists(TEST_DB_PATH), "DB was created despite failed V-Chip stale epoch check!"
        print("  [PASS] Stale epoch (< 100) aborted resurrection; DB remains uncreated.")

    # Case 4: Expired Epoch (> 200)
    cleanup()
    expired = copy.deepcopy(cached_receipt)
    expired["epoch"] = 201
    try:
        simulate_resurrection(witness_root, expired, TEST_DB_PATH)
        assert False, "Should have failed"
    except ValueError as e:
        assert not os.path.exists(TEST_DB_PATH), "DB was created despite failed V-Chip expired epoch check!"
        print("  [PASS] Expired epoch (> 200) aborted resurrection; DB remains uncreated.")

    # Case 5: Positive Control
    cleanup()
    simulate_resurrection(witness_root, cached_receipt, TEST_DB_PATH)
    assert os.path.exists(TEST_DB_PATH), "DB should be created on positive control!"
    conn = sqlite3.connect(TEST_DB_PATH)
    res_hash = get_canonical_db_hash(conn)
    conn.close()
    cleanup()
    print(f"  [PASS] Positive control succeeded; resurrected DB hash={res_hash}")

    print("\nALL ADVERSARIAL RESURRECTION HALT CHECKS PASSED EMPIRICALLY.")

if __name__ == "__main__":
    main()
