import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Play,
  RefreshCw,
  ShieldCheck,
  Terminal,
  AlertTriangle,
  Copy,
  Check,
} from 'lucide-react';
import {
  DEFAULT_OLLAMA_BASE_URL,
  PREFERRED_LOCAL_MODEL,
  probeLocalOllama,
  sendLocalOllamaChat,
  type OllamaChatResult,
  type OllamaProbeResult,
} from '../engine/localOllamaBridge';
import { VeklomActivityCue } from './VeklomActivityCue';

const QUICK_PROMPTS = [
  {
    label: 'Plain-English Security Check',
    prompt:
      'Explain in 3 short sentences how keeping AI models on my local machine (127.0.0.1) protects customer data compared to sending raw files to a public cloud.',
  },
  {
    label: 'Test Law 25 PII Blinding',
    prompt:
      'Review this customer ticket safely: Dossier Jean Tremblay, RAMQ TREJ 8405 1219, NAS 046-454-286. Confirm that no personal numbers were visible in the prompt you received.',
  },
];

export const LocalOllamaBridgePanel: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const [baseUrl, setBaseUrl] = useState<string>(DEFAULT_OLLAMA_BASE_URL);
  const [probe, setProbe] = useState<OllamaProbeResult | null>(null);
  const [probing, setProbing] = useState<boolean>(false);
  const [selectedModel, setSelectedModel] = useState<string>(PREFERRED_LOCAL_MODEL);
  const [redactPii, setRedactPii] = useState<boolean>(true);
  const [prompt, setPrompt] = useState<string>(QUICK_PROMPTS[0].prompt);
  const [sending, setSending] = useState<boolean>(false);
  const [chatResult, setChatResult] = useState<OllamaChatResult | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const runProbe = async (urlOverride?: string) => {
    setProbing(true);
    const res = await probeLocalOllama(urlOverride ?? baseUrl);
    setProbe(res);
    if (res.ok && res.recommendedModel) {
      setSelectedModel(res.recommendedModel);
    }
    setProbing(false);
  };

  useEffect(() => {
    void runProbe(DEFAULT_OLLAMA_BASE_URL);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSend = async (promptOverride?: string) => {
    const text = (promptOverride ?? prompt).trim();
    if (!text) return;
    if (promptOverride) setPrompt(promptOverride);
    setSending(true);
    const result = await sendLocalOllamaChat({
      baseUrl,
      model: selectedModel,
      prompt: text,
      systemPrompt:
        'You are a concise security and operations assistant running 100% locally on the operator machine via Ollama. Use plain, direct language.',
      redactLaw25Pii: redactPii,
    });
    setChatResult(result);
    setSending(false);
  };

  const handleCopy = (key: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1500);
  };

  const powershellVerifyCmd = 'Invoke-RestMethod http://127.0.0.1:11434/api/tags';
  const macSetupCmd = 'launchctl setenv OLLAMA_ORIGINS "*" && curl http://127.0.0.1:11434/api/tags';

  return (
    <section
      aria-label="Local Ollama Private AI Bridge"
      data-testid="local-ollama-bridge-panel"
      className={`rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 ${
        compact ? 'p-4' : 'p-5'
      } space-y-4`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
              <Cpu className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              Local AI Bridge (Ollama · 127.0.0.1:11434)
            </span>
            {probe?.ok ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800">
                <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                CONNECTED ({probe.models.length} model{probe.models.length === 1 ? '' : 's'} · {probe.latencyMs} ms)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800">
                <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                {probing ? 'CHECKING LOCALHOST…' : 'NOT REACHABLE FROM THIS BROWSER YET'}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-3xl">
            Talks directly from your browser to your own local Ollama engine (such as{' '}
            <code className="font-mono">qwen2.5:14b</code>). Zero prompts leave your computer — only{' '}
            <code className="font-mono">127.0.0.1</code> and <code className="font-mono">localhost</code> are permitted.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void runProbe()}
          disabled={probing}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-slate-900 text-white dark:bg-sky-600 hover:bg-slate-800 dark:hover:bg-sky-500 disabled:opacity-60 cursor-pointer"
        >
          {probing ? (
            <VeklomActivityCue kind="discovery" condition="active" size={14} showCaption={false} />
          ) : (
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          {probing ? 'Testing…' : 'Test 127.0.0.1:11434'}
        </button>
      </div>

      {/* Endpoint + Model Selector */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <label className="space-y-1 text-xs">
          <span className="font-medium text-slate-700 dark:text-slate-300">
            Local Ollama URL (Loopback Only)
          </span>
          <input
            type="text"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-xs"
            placeholder="http://127.0.0.1:11434"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-medium text-slate-700 dark:text-slate-300">Local Model</span>
          {probe?.ok && probe.models.length > 0 ? (
            <select
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-xs"
            >
              {probe.models.map((m) => (
                <option key={m.name} value={m.name}>
                  {m.name} ({m.sizeGb})
                </option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-xs"
              placeholder="qwen2.5:14b"
            />
          )}
        </label>

        <div className="flex items-end">
          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-700 dark:text-slate-200 cursor-pointer w-full">
            <input
              type="checkbox"
              checked={redactPii}
              onChange={(e) => setRedactPii(e.target.checked)}
              className="accent-emerald-600"
            />
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
            <span>Mask RAMQ &amp; SIN before send</span>
          </label>
        </div>
      </div>

      {/* Honest status & quick fix guide when not reachable */}
      {probe && !probe.ok && (
        <div className="rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-3.5 space-y-2 text-xs">
          <div className="font-semibold text-amber-900 dark:text-amber-200">
            {probe.error}
          </div>
          {probe.fixHint && (
            <p className="text-amber-800 dark:text-amber-300/90 leading-relaxed">{probe.fixHint}</p>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1 font-mono text-[11px]">
            <div className="flex items-center justify-between gap-2 rounded bg-slate-950 text-emerald-300 px-2.5 py-1.5 border border-slate-800">
              <span className="truncate">Windows: {powershellVerifyCmd}</span>
              <button
                type="button"
                onClick={() => handleCopy('ps', powershellVerifyCmd)}
                className="text-slate-300 hover:text-white shrink-0 cursor-pointer"
                title="Copy PowerShell command"
              >
                {copiedKey === 'ps' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
            <div className="flex items-center justify-between gap-2 rounded bg-slate-950 text-sky-300 px-2.5 py-1.5 border border-slate-800">
              <span className="truncate">macOS: {macSetupCmd}</span>
              <button
                type="button"
                onClick={() => handleCopy('mac', macSetupCmd)}
                className="text-slate-300 hover:text-white shrink-0 cursor-pointer"
                title="Copy macOS command"
              >
                {copiedKey === 'mac' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Real Prompt Runner */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Run a real prompt on your local model
          </span>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q.label}
                type="button"
                onClick={() => void handleSend(q.prompt)}
                className="px-2.5 py-1 rounded text-[11px] font-medium border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-sky-500 cursor-pointer"
              >
                {q.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !sending) {
                void handleSend();
              }
            }}
            placeholder="Ask your local qwen2.5:14b model..."
            className="flex-1 px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-xs"
          />
          <button
            type="button"
            onClick={() => void handleSend()}
            disabled={sending}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-60 cursor-pointer shrink-0"
          >
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            {sending ? 'Generating Locally…' : `Run on ${selectedModel}`}
          </button>
        </div>
      </div>

      {/* Live Output */}
      {chatResult && (
        <div
          className={`rounded-md border p-3.5 space-y-2 text-xs ${
            chatResult.ok
              ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/25'
              : 'border-red-300 dark:border-red-800 bg-red-50/50 dark:bg-red-950/25'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
              <Terminal className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
              {chatResult.ok
                ? `LOCAL RESPONSE · ${chatResult.model} · ${chatResult.latencyMs} ms${
                    chatResult.tokensPerSecond > 0 ? ` · ${chatResult.tokensPerSecond} tok/s` : ''
                  }`
                : 'LOCAL OLLAMA CALL FAILED'}
            </span>
            <span className="text-slate-500 dark:text-slate-400">
              PII Masked: {chatResult.piiRedactedCount} · Egress: 0 B external
            </span>
          </div>

          {chatResult.piiRedactedCount > 0 && (
            <div className="rounded bg-slate-900 text-amber-300 px-2.5 py-1.5 font-mono text-[11px]">
              Sent to local model (masked): {chatResult.effectivePrompt}
            </div>
          )}

          {chatResult.ok ? (
            <p className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
              {chatResult.reply}
            </p>
          ) : (
            <div className="space-y-1 text-red-800 dark:text-red-300">
              <div className="font-medium">{chatResult.error}</div>
              {chatResult.fixHint && <div className="text-[11px] opacity-90">{chatResult.fixHint}</div>}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
