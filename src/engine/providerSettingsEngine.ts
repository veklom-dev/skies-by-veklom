import crypto from 'node:crypto';

export type ProviderId =
  | 'ollama'
  | 'openai'
  | 'anthropic'
  | 'gemini'
  | 'xai'
  | 'groq'
  | 'openrouter'
  | 'mistral'
  | 'deepseek';

export interface ProviderCatalogEntry {
  id: ProviderId;
  label: string;
  requiresKey: boolean;
  defaultBaseUrl: string;
  defaultModel: string;
  keyPrefixHint?: string;
}

export const PROVIDER_CATALOG: ProviderCatalogEntry[] = [
  {
    id: 'ollama',
    label: 'Ollama (Local Zero-Config Default)',
    requiresKey: false,
    defaultBaseUrl: 'http://127.0.0.1:11434',
    defaultModel: 'llama3.2',
  },
  {
    id: 'anthropic',
    label: 'Anthropic (Claude BYOK)',
    requiresKey: true,
    defaultBaseUrl: 'https://api.anthropic.com/v1',
    defaultModel: 'claude-sonnet-4-20250514',
    keyPrefixHint: 'sk-ant-',
  },
  {
    id: 'openai',
    label: 'OpenAI (BYOK)',
    requiresKey: true,
    defaultBaseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4.1',
    keyPrefixHint: 'sk-',
  },
  {
    id: 'gemini',
    label: 'Google Gemini (BYOK)',
    requiresKey: true,
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-2.5-flash',
    keyPrefixHint: 'AIza',
  },
  {
    id: 'xai',
    label: 'xAI Grok (BYOK)',
    requiresKey: true,
    defaultBaseUrl: 'https://api.x.ai/v1',
    defaultModel: 'grok-3-mini',
    keyPrefixHint: 'xai-',
  },
  {
    id: 'groq',
    label: 'Groq (BYOK)',
    requiresKey: true,
    defaultBaseUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'llama-3.3-70b-versatile',
    keyPrefixHint: 'gsk_',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter (BYOK)',
    requiresKey: true,
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'anthropic/claude-sonnet-4',
    keyPrefixHint: 'sk-or-',
  },
  {
    id: 'mistral',
    label: 'Mistral AI (BYOK)',
    requiresKey: true,
    defaultBaseUrl: 'https://api.mistral.ai/v1',
    defaultModel: 'mistral-large-latest',
  },
  {
    id: 'deepseek',
    label: 'DeepSeek (BYOK)',
    requiresKey: true,
    defaultBaseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
    keyPrefixHint: 'sk-',
  },
];

export interface WebhookConfig {
  enabled: boolean;
  url: string;
  signingSecret: string;
  events: string[];
}

export interface ProviderSettingsState {
  preferredProvider: ProviderId;
  ollamaBaseUrl: string;
  ollamaModel: string;
  ghostTtlHours: number;
  byokKeys: Partial<Record<ProviderId, string>>;
  webhook: WebhookConfig;
  updatedAtIso: string;
}

export function createDefaultProviderSettings(): ProviderSettingsState {
  return {
    preferredProvider: 'ollama',
    ollamaBaseUrl: 'http://127.0.0.1:11434',
    ollamaModel: 'llama3.2',
    ghostTtlHours: 48,
    byokKeys: {},
    webhook: {
      enabled: false,
      url: '',
      signingSecret: '',
      events: ['claim.created', 'billing.checkout.completed', 'policy.alert'],
    },
    updatedAtIso: new Date().toISOString(),
  };
}

/**
 * Frictionless provider resolution:
 * - If preferredProvider is a BYOK provider AND its key is present, use it.
 * - Otherwise, automatically fall back to local Ollama with zero user friction.
 */
export function resolveActiveProvider(state: ProviderSettingsState): {
  provider: ProviderId;
  mode: 'local-ollama-zero-config' | 'byok';
  baseUrl: string;
  model: string;
  fallbackReason?: string;
} {
  const entry = PROVIDER_CATALOG.find((p) => p.id === state.preferredProvider) ?? PROVIDER_CATALOG[0];

  if (entry.id === 'ollama') {
    return {
      provider: 'ollama',
      mode: 'local-ollama-zero-config',
      baseUrl: state.ollamaBaseUrl || entry.defaultBaseUrl,
      model: state.ollamaModel || entry.defaultModel,
    };
  }

  const key = state.byokKeys[entry.id]?.trim();
  if (key && key.length >= 8) {
    return {
      provider: entry.id,
      mode: 'byok',
      baseUrl: entry.defaultBaseUrl,
      model: entry.defaultModel,
    };
  }

  return {
    provider: 'ollama',
    mode: 'local-ollama-zero-config',
    baseUrl: state.ollamaBaseUrl || 'http://127.0.0.1:11434',
    model: state.ollamaModel || 'llama3.2',
    fallbackReason: `No BYOK key configured for ${entry.label}; automatically using local Ollama.`,
  };
}

export function maskSecretKey(raw: string | undefined): string | null {
  if (!raw || raw.trim().length === 0) return null;
  const s = raw.trim();
  if (s.length <= 8) return '••••••••';
  return `${s.slice(0, 4)}••••${s.slice(-4)}`;
}

export function signWebhookPayload(payload: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payload, 'utf8').digest('hex');
}

export function verifyWebhookSignature(payload: string, secret: string, signatureHex: string): boolean {
  const expected = signWebhookPayload(payload, secret);
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(signatureHex, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
