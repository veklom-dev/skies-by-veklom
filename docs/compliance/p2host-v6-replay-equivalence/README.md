# P2HOST Closeout Evidence — V6 Strict Replay Equivalence & Collision Battery

**Node Identity:** Host B (`BigCappo`, `192.168.2.11`)  
**Peer Identity:** Host A (`192.168.2.28`)  
**Target Ledger:** PostgreSQL 16 Alpine (`lockerphycer-canary-lockerphycer-postgres-1` / `lockerphycer_production`)  
**Executed At:** `2026-09-18T09:43:14Z`  
**Verdict:** `V6_STRICT_REPLAY_EQUIVALENCE_PASS_A_TO_F; LEDGER_ROWS_UNCHANGED`

---

## 1. Battery Specification & Enforced Invariants
The V6 idempotency hardening guarantees that an incoming request with an already-observed `request_id` must match all bound fields exactly. Any mutation is treated as an invalid replay collision and rejected fail-closed with `IDEMPOTENCY_CONFLICT`:

1. **A) Exact Replay:** Matches `effect_id`, `request_id`, `scope_id`, `epoch`, `holder`, `receipt_id`, and `effect_payload`. Returns prior receipt with `idempotent_replay: true` and `effect_performed: false`.
2. **B) Payload Collision:** Re-uses `request_id` with mutated payload. Rejected with `IDEMPOTENCY_CONFLICT`.
3. **C) Effect Collision:** Re-uses `request_id` with mutated `effect_id`. Rejected with `IDEMPOTENCY_CONFLICT`.
4. **D) Receipt Collision:** Re-uses `request_id` with mutated `receipt_id`. Rejected with `IDEMPOTENCY_CONFLICT`.
5. **E) Authority/Epoch Collision:** Re-uses `request_id` with mutated `epoch` or `holder`. Rejected with `IDEMPOTENCY_CONFLICT`.
6. **F) Scope Collision:** Re-uses `request_id` with mutated `scope_id`. Rejected with `IDEMPOTENCY_CONFLICT`.

---

## 2. Included Artifacts
* `collision_v6_rollback.sql`: Transactional test script executing the full A–F battery inside a `BEGIN ... ROLLBACK` block.
* `commit_consequence_idempotent_v6_collision_only.sql`: Authoritative stored procedure establishing V6 collision-equivalence logic in PostgreSQL.
* `DATABASE_STATE_AT_CLOSEOUT.json`: Complete dump of PostgreSQL authority scope, sink highwater, sink ledger, authority transitions, and audit logs.
* `V6_BATTERY_EVIDENCE.json`: Machine-readable structured verification test results for tests A through F.
* `SHA256SUMS.csv`: Authoritative SHA-256 digests for all files in this closeout package.
* `FINAL_SEAL.txt`: Master SHA-256 seal across all package contents.
