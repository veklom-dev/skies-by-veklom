-- Skies by Veklom — Zero-PII Cloud Receipt Ledger (Supabase ca-central-1 Montreal)
-- Run once in the Supabase SQL Editor for project zynwzrnsmqeikspjywbu.
-- Enforces DB-level invariants matching src/engine/cloudReceiptSyncEngine.ts:
--   * pii_scrubbed MUST be true
--   * source_disk_mutated_bytes MUST be 0
--   * merkle_root_sha256 MUST be a 64-character lowercase SHA-256 hex digest
--   * Row Level Security (RLS) enabled with default-deny for public/anon roles

create table if not exists public.skies_live_receipts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  app_name text not null check (char_length(app_name) between 1 and 64),
  route_tier text not null check (char_length(route_tier) between 1 and 48),
  vgpu_ops_per_sec integer not null check (vgpu_ops_per_sec >= 0),
  latency_ms numeric(10, 2) not null check (latency_ms >= 0),
  pii_scrubbed boolean not null check (pii_scrubbed = true),
  source_disk_mutated_bytes integer not null check (source_disk_mutated_bytes = 0),
  merkle_root_sha256 text not null check (merkle_root_sha256 ~ '^[0-9a-f]{64}$')
);

create index if not exists idx_skies_live_receipts_created_at
  on public.skies_live_receipts (created_at desc);

create index if not exists idx_skies_live_receipts_app_name
  on public.skies_live_receipts (app_name);

-- Fail-closed Row Level Security:
-- anon/authenticated roles cannot read, insert, update, or delete directly.
-- Verified Skies nodes write via SUPABASE_SERVICE_ROLE_KEY (which bypasses RLS).
alter table public.skies_live_receipts enable row level security;

revoke all on table public.skies_live_receipts from anon;
revoke all on table public.skies_live_receipts from authenticated;
grant select, insert on table public.skies_live_receipts to service_role;
