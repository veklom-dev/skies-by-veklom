# VEKLOM Domain Email & Transactional SMTP Setup Runbook (`veklom.com`)

> **Zero Vendor Lock-In Policy:** VEKLOM does **not** depend on Resend. All outbound app email uses standard **STARTTLS SMTP (Port 587)** so you can swap relays in 10 seconds by changing 4 environment variables (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`).

Domain email has **two separate jobs** — keep them clean and independent:

1. **Real Working Human Inbox** (`hello@veklom.com`, `founder@veklom.com`, `support@veklom.com`, `security@veklom.com`) — sending/receiving real business mail with clients, banks, CCPC, and OpenAI partners.
2. **Automated App Transactional Email** (`auth@veklom.com` / `noreply@auth.veklom.com`) — login codes, password resets, license delivery, and security alerts.

---

## Part 1 — Real Working Domain Inbox (`@veklom.com`)

### Recommended Now ($0/mo): **Zoho Mail Forever Free** (or **Zoho Mail Lite** at $1/user/mo)
- **Why:** Up to **5 real custom-domain mailboxes** on `veklom.com` for **$0/mo** (webmail + mobile app), or **$1/user/month** ($12/year) for **Zoho Mail Lite** with full IMAP/SMTP/ActiveSync (Outlook, Apple Mail, Thunderbird).
- **Bonus:** Zero conflict with your existing Zoho ecosystem.
- **Setup Steps (once `veklom.com` DNS is active in Cloudflare):**
  1. Sign up at Zoho Mail Workplace (`zoho.com/mail`) and add `veklom.com`.
  2. Add Zoho's domain verification `TXT` record in Cloudflare DNS.
  3. Add Zoho's `MX` records (Priority `10`, `20`, `50` as provided in Zoho Admin Console).
  4. Enable **DKIM** in Zoho Admin Console and add the `zmail._domainkey.veklom.com` `TXT` record in Cloudflare.
  5. Create your core mailboxes/aliases:
     - `founder@veklom.com` (primary inbox)
     - `hello@veklom.com` (alias → `founder@veklom.com`)
     - `support@veklom.com` (alias → `founder@veklom.com`)
     - `security@veklom.com` (alias → `founder@veklom.com`, required for `/.well-known/security.txt` & ISM hygiene)

### Alternatives (If You Prefer Another Inbox Host)
- **Cloudflare Email Routing ($0):** Free inbound forwarding (`*@veklom.com` → your private inbox), but forwarding-only (no native mailbox/sent folder).
- **Porkbun Email Hosting (~$24/yr/mailbox):** Native to your registrar, full IMAP/SMTP/webmail.
- **Fastmail / Proton Mail ($3–$5/mo/user):** Privacy-first full custom-domain mailboxes with IMAP/SMTP (Fastmail native; Proton via Bridge).

---

## Part 2 — Transactional App Email (Resend-Free Standard SMTP)

Use a dedicated transactional subdomain (`auth.veklom.com` or `mail.veklom.com`) so automated auth/license emails **never** risk the sender reputation of your human `veklom.com` business inbox.

### Option A — **SMTP2GO** (Best Free Drop-In Right Now)
- **Free Tier:** **1,000 emails/month FREE forever** (200/day cap; hourly cap removed immediately after domain SPF/DKIM verification).
- **SMTP Settings:**
  ```env
  EMAIL_BACKEND=smtp
  EMAIL_FROM="Veklom <auth@veklom.com>"
  SMTP_HOST=mail.smtp2go.com
  SMTP_PORT=587
  SMTP_TLS=1
  SMTP_SSL=0
  SMTP_USER=<smtp2go-username>
  SMTP_PASSWORD=<smtp2go-password>
  ```

### Option B — **Amazon SES (`ca-central-1` Montreal)** (Best for Canadian Sovereignty & Scale)
- **Pricing:** **$0.10 per 1,000 emails** (pay-as-you-go, $0 monthly fee). Keeps 100% of transactional email inside **Canada Central (Montreal)** alongside your Supabase `ca-central-1` instance.
- **SMTP Settings:**
  ```env
  EMAIL_BACKEND=smtp
  EMAIL_FROM="Veklom <auth@veklom.com>"
  SMTP_HOST=email-smtp.ca-central-1.amazonaws.com
  SMTP_PORT=587
  SMTP_TLS=1
  SMTP_SSL=0
  SMTP_USER=<aws-ses-smtp-user>
  SMTP_PASSWORD=<aws-ses-smtp-password>
  ```

### Option C — **Cloudflare Email Sending** (Native to Cloudflare DNS)
- Onboard `veklom.com` directly in Cloudflare (`npx wrangler email sending enable veklom.com`) for Workers-native transactional sending with zero external API keys.

---

## Part 3 — Mandatory DNS Security Records (ACSC ISM & Deliverability)

Add these in Cloudflare DNS for `veklom.com` (never create two separate `v=spf1` records on the same hostname — combine them into one):

1. **SPF (`TXT` on `veklom.com`):**
   - Zoho Mail + SMTP2GO example:
     `v=spf1 include:zoho.com include:spf.smtp2go.com ~all`
   - Zoho Mail + Amazon SES example:
     `v=spf1 include:zoho.com include:amazonses.com ~all`
   - Tighten `~all` to `-all` once verified.
2. **DKIM (`TXT` / `CNAME`):**
   - Publish the exact DKIM selector records given by your inbox host (e.g. Zoho) **and** your transactional relay (SMTP2GO / SES).
3. **DMARC (`TXT` on `_dmarc.veklom.com`):**
   - Initial rollout (verify reports first):
     `v=DMARC1; p=quarantine; rua=mailto:security@veklom.com; pct=100; adkim=s; aspf=s`
   - Production hardened (ACSC ISM baseline, once DKIM + SPF pass 100%):
     `v=DMARC1; p=reject; rua=mailto:security@veklom.com; pct=100; adkim=s; aspf=s`
4. **TLS Enforcement:**
   - Always use `SMTP_PORT=587` with `SMTP_TLS=1` (STARTTLS) or `SMTP_PORT=465` with `SMTP_SSL=1`. Never transmit credentials over plaintext port 25.
