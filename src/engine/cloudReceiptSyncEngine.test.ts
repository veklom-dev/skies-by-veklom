import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { buildValidatedCloudReceipt, pushReceiptToSupabase } from './cloudReceiptSyncEngine';

describe('Zero-PII Cloud Receipt Sync Engine (Supabase ca-central-1)', () => {
  const validHash = crypto.createHash('sha256').update('skies-live-proof').digest('hex');

  it('builds a strict public-safe receipt with 0 bytes mutated and pii_scrubbed=true', () => {
    const rec = buildValidatedCloudReceipt({
      appName: 'skies.veklom.com',
      routeTier: 'ollama-local',
      vgpuOpsPerSec: 426548,
      latencyMs: 23.444,
      merkleRootSha256: validHash,
    });
    assert.equal(rec.pii_scrubbed, true);
    assert.equal(rec.source_disk_mutated_bytes, 0);
    assert.equal(rec.vgpu_ops_per_sec, 426548);
    assert.equal(rec.merkle_root_sha256, validHash);
  });

  it('rejects fail-closed if raw SIN PII or invalid hash is passed', () => {
    assert.throws(() =>
      buildValidatedCloudReceipt({
        appName: 'patient-123-456-789',
        routeTier: 'ollama-local',
        vgpuOpsPerSec: 1000,
        latencyMs: 5,
        merkleRootSha256: validHash,
      })
    );
    assert.throws(() =>
      buildValidatedCloudReceipt({
        appName: 'skies.veklom.com',
        routeTier: 'ollama-local',
        vgpuOpsPerSec: 1000,
        latencyMs: 5,
        merkleRootSha256: 'not-a-sha256',
      })
    );
  });

  it('honestly reports AWAITING_SUPABASE_KEY when credentials are not configured', async () => {
    const rec = buildValidatedCloudReceipt({
      appName: 'skies.veklom.com',
      routeTier: 'ollama-local',
      vgpuOpsPerSec: 426548,
      latencyMs: 23.4,
      merkleRootSha256: validHash,
    });
    const res = await pushReceiptToSupabase(rec, { supabaseUrl: '', supabaseKey: '' });
    assert.equal(res.ok, false);
    assert.equal(res.status, 'AWAITING_SUPABASE_KEY');
  });
});
