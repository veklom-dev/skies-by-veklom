import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PREFERRED_LOCAL_MODEL,
  probeLocalOllama,
  sendLocalOllamaChat,
  validateLocalOllamaUrl,
} from './localOllamaBridge';

describe('LocalOllamaBridge — Loopback Validation, Model Discovery & Law 25 PII Guard', () => {
  it('allows 127.0.0.1 and localhost, and blocks remote or non-HTTP URLs fail-closed', () => {
    assert.equal(validateLocalOllamaUrl('http://127.0.0.1:11434').valid, true);
    assert.equal(validateLocalOllamaUrl('http://localhost:11434/').normalizedUrl, 'http://localhost:11434');
    assert.equal(validateLocalOllamaUrl('https://evil.example.com:11434').valid, false);
    assert.equal(validateLocalOllamaUrl('http://10.0.0.5:11434').valid, false);
    assert.equal(validateLocalOllamaUrl('file:///etc/passwd').valid, false);
  });

  it('discovers installed local models from /api/tags and recommends qwen2.5:14b', async () => {
    const mockFetch = (async (input: string | URL | Request) => {
      assert.equal(String(input), 'http://127.0.0.1:11434/api/tags');
      return new Response(
        JSON.stringify({
          models: [
            {
              name: 'llama3.2:latest',
              size: 2_000_000_000,
              modified_at: '2026-11-25T00:00:00Z',
            },
            {
              name: 'qwen2.5:14b',
              size: 9_000_000_000,
              modified_at: '2026-11-25T01:00:00Z',
              details: { parameter_size: '14.8B', quantization_level: 'Q4_K_M', family: 'qwen2' },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch;

    const result = await probeLocalOllama('http://127.0.0.1:11434', mockFetch);
    assert.equal(result.ok, true);
    assert.equal(result.models.length, 2);
    assert.equal(result.hasPreferredQwen14b, true);
    assert.equal(result.recommendedModel, PREFERRED_LOCAL_MODEL);
  });

  it('redacts Quebec RAMQ and SIN before sending to /api/chat and computes real tok/s', async () => {
    let sentBody = '';
    const mockFetch = (async (input: string | URL | Request, init?: RequestInit) => {
      assert.equal(String(input), 'http://127.0.0.1:11434/api/chat');
      sentBody = String(init?.body ?? '');
      return new Response(
        JSON.stringify({
          model: 'qwen2.5:14b',
          message: { role: 'assistant', content: 'Local sovereign summary complete.' },
          prompt_eval_count: 24,
          eval_count: 40,
          eval_duration: 2_000_000_000,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch;

    const chat = await sendLocalOllamaChat(
      {
        baseUrl: 'http://127.0.0.1:11434',
        model: 'qwen2.5:14b',
        prompt: 'Audit RAMQ TREM85041201 and NAS 046-454-286 for compliance.',
        redactLaw25Pii: true,
      },
      mockFetch
    );

    assert.equal(chat.ok, true);
    assert.equal(chat.piiRedactedCount >= 2, true);
    assert.equal(sentBody.includes('TREM85041201'), false);
    assert.equal(sentBody.includes('046-454-286'), false);
    assert.equal(chat.tokensPerSecond, 20);
    assert.equal(chat.reply, 'Local sovereign summary complete.');
  });
});
