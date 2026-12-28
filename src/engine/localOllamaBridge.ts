/**
 * Real Local Ollama Private AI Bridge (`http://127.0.0.1:11434`)
 *
 * Connects directly to the user's own local Ollama daemon (e.g., `qwen2.5:14b`)
 * with strict loopback-only host validation so prompts never leave the operator's
 * machine unless they explicitly use an approved cloud route.
 */

import { sanitizeLaw25BilingualPii } from './wslCliParserEngine';

export const DEFAULT_OLLAMA_BASE_URL = 'http://127.0.0.1:11434';
export const PREFERRED_LOCAL_MODEL = 'qwen2.5:14b';

export interface OllamaModelInfo {
  name: string;
  sizeBytes: number;
  sizeGb: string;
  modifiedAt: string;
  parameterSize?: string;
  quantizationLevel?: string;
  family?: string;
}

export interface OllamaProbeResult {
  ok: boolean;
  baseUrl: string;
  latencyMs: number;
  models: OllamaModelInfo[];
  recommendedModel: string | null;
  hasPreferredQwen14b: boolean;
  checkedAtIso: string;
  error?: string;
  fixHint?: string;
}

export interface OllamaChatRequest {
  baseUrl?: string;
  model: string;
  prompt: string;
  systemPrompt?: string;
  redactLaw25Pii?: boolean;
  timeoutMs?: number;
}

export interface OllamaChatResult {
  ok: boolean;
  baseUrl: string;
  model: string;
  reply: string;
  effectivePrompt: string;
  piiRedactedCount: number;
  latencyMs: number;
  promptTokens: number;
  completionTokens: number;
  tokensPerSecond: number;
  completedAtIso: string;
  error?: string;
  fixHint?: string;
}

/**
 * Strictly validates that an Ollama endpoint is loopback-only (`127.0.0.1` or `localhost`)
 * over HTTP/HTTPS so the browser never accidentally forwards private data to a remote server.
 */
export function validateLocalOllamaUrl(rawUrl: string): {
  valid: boolean;
  normalizedUrl: string;
  error?: string;
} {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  if (!trimmed) {
    return { valid: true, normalizedUrl: DEFAULT_OLLAMA_BASE_URL };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      normalizedUrl: DEFAULT_OLLAMA_BASE_URL,
      error: 'Invalid URL. Use http://127.0.0.1:11434 or http://localhost:11434.',
    };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      valid: false,
      normalizedUrl: DEFAULT_OLLAMA_BASE_URL,
      error: 'Only http:// or https:// loopback URLs are allowed for local Ollama.',
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== '127.0.0.1' && host !== 'localhost' && host !== '[::1]') {
    return {
      valid: false,
      normalizedUrl: DEFAULT_OLLAMA_BASE_URL,
      error: `Blocked non-local host "${parsed.hostname}". Local Ollama bridge only talks to 127.0.0.1 or localhost.`,
    };
  }

  return {
    valid: true,
    normalizedUrl: `${parsed.protocol}//${parsed.host}`,
  };
}

function classifyOllamaError(err: unknown, baseUrl: string): { error: string; fixHint: string } {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();

  if (lower.includes('abort') || lower.includes('timeout')) {
    return {
      error: `Timed out waiting for local Ollama at ${baseUrl}.`,
      fixHint:
        'Make sure Ollama is running and the model is loaded (`ollama list` and `Invoke-RestMethod http://127.0.0.1:11434/api/tags`). Larger 14B models can take 10–30s on first warm-up.',
    };
  }

  return {
    error: `Could not reach local Ollama at ${baseUrl} (${msg}).`,
    fixHint:
      'Confirm Ollama is running locally, set OLLAMA_ORIGINS="*" (Windows PowerShell: [Environment]::SetEnvironmentVariable("OLLAMA_ORIGINS","*","User") or macOS: launchctl setenv OLLAMA_ORIGINS "*"), quit Ollama from the tray/menu bar, restart it, and click Test Connection again.',
  };
}

/**
 * Probes `GET /api/tags` on the user's local Ollama instance to list real installed models.
 */
export async function probeLocalOllama(
  rawBaseUrl: string = DEFAULT_OLLAMA_BASE_URL,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 6000
): Promise<OllamaProbeResult> {
  const checkedAtIso = new Date().toISOString();
  const check = validateLocalOllamaUrl(rawBaseUrl);
  if (!check.valid) {
    return {
      ok: false,
      baseUrl: rawBaseUrl,
      latencyMs: 0,
      models: [],
      recommendedModel: null,
      hasPreferredQwen14b: false,
      checkedAtIso,
      error: check.error,
      fixHint: 'Use http://127.0.0.1:11434 so prompts stay strictly on your own machine.',
    };
  }

  const baseUrl = check.normalizedUrl;
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const resp = await fetchImpl(`${baseUrl}/api/tags`, {
      method: 'GET',
      signal: controller.signal,
    });
    const latencyMs = Math.max(1, Date.now() - started);

    if (!resp.ok) {
      return {
        ok: false,
        baseUrl,
        latencyMs,
        models: [],
        recommendedModel: null,
        hasPreferredQwen14b: false,
        checkedAtIso,
        error: `Ollama returned HTTP ${resp.status}.`,
        fixHint: 'Verify Ollama is healthy with `Invoke-RestMethod http://127.0.0.1:11434/api/tags`.',
      };
    }

    const json = (await resp.json()) as {
      models?: Array<{
        name?: string;
        size?: number;
        modified_at?: string;
        details?: {
          parameter_size?: string;
          quantization_level?: string;
          family?: string;
        };
      }>;
    };

    const models: OllamaModelInfo[] = (json.models ?? [])
      .filter((m) => typeof m.name === 'string' && m.name.length > 0)
      .map((m) => {
        const sizeBytes = typeof m.size === 'number' ? m.size : 0;
        return {
          name: m.name as string,
          sizeBytes,
          sizeGb: `${(sizeBytes / (1024 * 1024 * 1024)).toFixed(2)} GB`,
          modifiedAt: m.modified_at ?? '',
          parameterSize: m.details?.parameter_size,
          quantizationLevel: m.details?.quantization_level,
          family: m.details?.family,
        };
      });

    const exactQwen = models.find((m) => m.name.toLowerCase() === PREFERRED_LOCAL_MODEL);
    const anyQwen = models.find((m) => m.name.toLowerCase().startsWith('qwen2.5'));
    const recommendedModel = exactQwen?.name ?? anyQwen?.name ?? models[0]?.name ?? null;

    return {
      ok: true,
      baseUrl,
      latencyMs,
      models,
      recommendedModel,
      hasPreferredQwen14b: Boolean(exactQwen),
      checkedAtIso,
      fixHint:
        models.length === 0
          ? 'Ollama is running, but no models are installed yet. Run `ollama pull qwen2.5:14b`.'
          : undefined,
    };
  } catch (err) {
    const latencyMs = Math.max(1, Date.now() - started);
    const { error, fixHint } = classifyOllamaError(err, baseUrl);
    return {
      ok: false,
      baseUrl,
      latencyMs,
      models: [],
      recommendedModel: null,
      hasPreferredQwen14b: false,
      checkedAtIso,
      error,
      fixHint,
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Sends a real chat request to `POST /api/chat` on the user's local Ollama daemon.
 */
export async function sendLocalOllamaChat(
  req: OllamaChatRequest,
  fetchImpl: typeof fetch = fetch
): Promise<OllamaChatResult> {
  const completedAtIso = new Date().toISOString();
  const check = validateLocalOllamaUrl(req.baseUrl ?? DEFAULT_OLLAMA_BASE_URL);
  if (!check.valid) {
    return {
      ok: false,
      baseUrl: req.baseUrl ?? DEFAULT_OLLAMA_BASE_URL,
      model: req.model,
      reply: '',
      effectivePrompt: req.prompt,
      piiRedactedCount: 0,
      latencyMs: 0,
      promptTokens: 0,
      completionTokens: 0,
      tokensPerSecond: 0,
      completedAtIso,
      error: check.error,
      fixHint: 'Use http://127.0.0.1:11434 so prompts stay strictly on your local machine.',
    };
  }

  const trimmedPrompt = req.prompt.trim();
  if (!trimmedPrompt) {
    return {
      ok: false,
      baseUrl: check.normalizedUrl,
      model: req.model,
      reply: '',
      effectivePrompt: '',
      piiRedactedCount: 0,
      latencyMs: 0,
      promptTokens: 0,
      completionTokens: 0,
      tokensPerSecond: 0,
      completedAtIso,
      error: 'Prompt cannot be empty.',
    };
  }

  const sanitized =
    req.redactLaw25Pii !== false
      ? sanitizeLaw25BilingualPii(trimmedPrompt)
      : null;
  const effectivePrompt = sanitized ? sanitized.tokenized : trimmedPrompt;
  const piiRedactedCount = sanitized ? sanitized.findings.length : 0;

  const messages: Array<{ role: 'system' | 'user'; content: string }> = [];
  if (req.systemPrompt?.trim()) {
    messages.push({ role: 'system', content: req.systemPrompt.trim() });
  }
  messages.push({ role: 'user', content: effectivePrompt });

  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), req.timeoutMs ?? 90_000);

  try {
    const resp = await fetchImpl(`${check.normalizedUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: req.model,
        messages,
        stream: false,
      }),
      signal: controller.signal,
    });
    const latencyMs = Math.max(1, Date.now() - started);

    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      return {
        ok: false,
        baseUrl: check.normalizedUrl,
        model: req.model,
        reply: '',
        effectivePrompt,
        piiRedactedCount,
        latencyMs,
        promptTokens: 0,
        completionTokens: 0,
        tokensPerSecond: 0,
        completedAtIso: new Date().toISOString(),
        error: `Ollama HTTP ${resp.status}: ${errText.slice(0, 220) || 'Model request failed.'}`,
        fixHint: `Confirm "${req.model}" is installed via \`ollama list\` (or run \`ollama pull ${req.model}\`).`,
      };
    }

    const data = (await resp.json()) as {
      model?: string;
      message?: { content?: string };
      prompt_eval_count?: number;
      eval_count?: number;
      eval_duration?: number;
    };

    const reply = data.message?.content ?? '';
    const promptTokens = typeof data.prompt_eval_count === 'number' ? data.prompt_eval_count : 0;
    const completionTokens = typeof data.eval_count === 'number' ? data.eval_count : 0;
    const evalDurationNs = typeof data.eval_duration === 'number' ? data.eval_duration : 0;
    const tokensPerSecond =
      evalDurationNs > 0 && completionTokens > 0
        ? Number((completionTokens / (evalDurationNs / 1e9)).toFixed(1))
        : 0;

    return {
      ok: true,
      baseUrl: check.normalizedUrl,
      model: data.model ?? req.model,
      reply,
      effectivePrompt,
      piiRedactedCount,
      latencyMs,
      promptTokens,
      completionTokens,
      tokensPerSecond,
      completedAtIso: new Date().toISOString(),
    };
  } catch (err) {
    const latencyMs = Math.max(1, Date.now() - started);
    const { error, fixHint } = classifyOllamaError(err, check.normalizedUrl);
    return {
      ok: false,
      baseUrl: check.normalizedUrl,
      model: req.model,
      reply: '',
      effectivePrompt,
      piiRedactedCount,
      latencyMs,
      promptTokens: 0,
      completionTokens: 0,
      tokensPerSecond: 0,
      completedAtIso: new Date().toISOString(),
      error,
      fixHint,
    };
  } finally {
    clearTimeout(timer);
  }
}
