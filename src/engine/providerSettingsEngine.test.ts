import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultProviderSettings,
  resolveActiveProvider,
  maskSecretKey,
  signWebhookPayload,
  verifyWebhookSignature,
  PROVIDER_CATALOG,
} from './providerSettingsEngine';

describe('Ollama-Default + BYOK + Webhook Provider Settings Engine', () => {
  it('defaults seamlessly to local Ollama with zero setup', () => {
    const state = createDefaultProviderSettings();
    const resolved = resolveActiveProvider(state);
    assert.equal(resolved.provider, 'ollama');
    assert.equal(resolved.mode, 'local-ollama-zero-config');
    assert.equal(resolved.baseUrl, 'http://127.0.0.1:11434');
  });

  it('auto-falls back to Ollama if BYOK provider is selected without a key', () => {
    const state = createDefaultProviderSettings();
    state.preferredProvider = 'anthropic';
    const resolved = resolveActiveProvider(state);
    assert.equal(resolved.provider, 'ollama');
    assert.equal(resolved.mode, 'local-ollama-zero-config');
    assert.ok(resolved.fallbackReason?.includes('Anthropic'));
  });

  it('activates BYOK immediately when user supplies an Anthropic or OpenAI key', () => {
    const state = createDefaultProviderSettings();
    state.preferredProvider = 'anthropic';
    state.byokKeys.anthropic = 'sk-ant-api03-test-key-123456';
    const resolved = resolveActiveProvider(state);
    assert.equal(resolved.provider, 'anthropic');
    assert.equal(resolved.mode, 'byok');
    assert.equal(maskSecretKey(state.byokKeys.anthropic), 'sk-a••••3456');
  });

  it('includes all popular BYOK providers + Ollama', () => {
    const ids = PROVIDER_CATALOG.map((p) => p.id);
    for (const req of ['ollama', 'anthropic', 'openai', 'gemini', 'xai', 'groq', 'openrouter', 'mistral', 'deepseek']) {
      assert.ok(ids.includes(req as never), `Missing provider ${req}`);
    }
  });

  it('signs and verifies HMAC-SHA256 webhooks fail-closed', () => {
    const payload = JSON.stringify({ event: 'billing.checkout.completed', tier: 'engineer-vault' });
    const secret = 'skies_whsec_test_999';
    const sig = signWebhookPayload(payload, secret);
    assert.equal(verifyWebhookSignature(payload, secret, sig), true);
    assert.equal(verifyWebhookSignature(payload + 'x', secret, sig), false);
  });
});
