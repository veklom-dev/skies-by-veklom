---
name: skies-compliance-preflight
description: Use the Veklom Skies Compliance Gate MCP tools to preflight Canadian identifier handling, evaluate proposed SQL mutations in an isolated SQLite memory overlay, verify execution receipts, and create a signed policy decision artifact.
---

# Skies compliance preflight

Use this workflow when a task includes Canadian regulated identifiers, database reads or writes, or a request for execution evidence.

1. Before sending text containing personal information to a model or external service, call `mask_and_validate_zone` with the text and the intended Canadian sovereign zone. Continue with the returned `redactedText`, not the original text. If the tool denies the zone or fails, stop the external transfer and explain the refusal.
2. Before applying proposed SQL to a production system, call `dry_run_sql_sandbox` with the exact statement. Review the returned statement kind, results, errors, and baseline hashes. Require `baselineDiskBitIdentical: true` and matching before and after hashes before describing the dry-run as disk-parity verified. The tool uses an isolated in-memory overlay; its output does not apply the change to production.
3. When presented with a VFRAC-1 receipt or ledger event, call `verify_execution_receipt`. If a trusted signer key is available, pass it as `expectedPublicKeyHex`. Do not treat a self-asserted key as identity proof. For `ledgerEvent` receipts, require exact ledger membership and `ledgerHealthy: true`; the current MCP process ledger is in memory and resets on restart. Stop if signature, digest, or ledger verification fails.
4. When an auditable preflight decision is requested, call `issue_policy_attestation` with the zone and policy profile. Describe the result as a locally signed policy-decision artifact. It is not regulator approval, legal advice, or proof of complete Law 25 or OSFI E-23 compliance.

Do not infer production reachability from local tool success. Do not claim provider residency, zero data retention, legal compliance, or production disk isolation unless the relevant deployment has independently verified evidence. Never include raw identifiers in logs, posts, or examples.

For a remote MCP connection, require the server's OAuth 2.1 bearer authentication and the specific `skies:compliance:*` scope for the requested tool. A local `127.0.0.1` server is for local evaluation and does not prove public availability.
