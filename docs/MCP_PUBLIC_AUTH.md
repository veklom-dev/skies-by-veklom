# Skies MCP public mode

The default service remains loopback-only at `127.0.0.1:5001`. It has no OAuth requirement and is intended for local evaluation.

Set these values only on a remote deployment that has an approved OAuth 2.1 authorization server:

```text
SKIES_MCP_PUBLIC_ORIGIN=https://mcp.example.com
SKIES_MCP_OAUTH_ISSUER=https://identity.example.com/
SKIES_MCP_OAUTH_JWKS_URL=https://identity.example.com/.well-known/jwks.json
SKIES_MCP_OAUTH_AUDIENCE=https://mcp.example.com/mcp
```

All values are required when `SKIES_MCP_PUBLIC_ORIGIN` is set. The public origin and issuer must use HTTPS. The service verifies JWT signatures against the configured JWKS, issuer, audience, accepted signature algorithms, and required expiry. It does not implement an authorization server, login, consent, PKCE, dynamic client registration, or token issuance; those remain the identity provider's responsibility.

The public resource advertises RFC 9728 metadata at `/.well-known/oauth-protected-resource`. Tokens need one scope matching the requested operation:

| Operation | Scope |
| --- | --- |
| MCP initialize, discovery, or tool listing | `skies:compliance:discover` |
| `mask_and_validate_zone` | `skies:compliance:mask` |
| `dry_run_sql_sandbox` | `skies:compliance:dry-run` |
| `verify_execution_receipt` | `skies:compliance:verify` |
| `issue_policy_attestation` | `skies:compliance:attest` |

Public mode keeps `/health` and discovery metadata readable, protects `/mcp`, and returns 404 for the older `/v1/*` control-plane routes. It must only be routed from the approved public hostname after DNS, TLS, privacy and terms URLs, and provider registration have been independently verified. Do not place client secrets in this service or browser extension.
