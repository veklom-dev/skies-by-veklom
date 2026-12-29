/**
 * W3C WebMCP (`navigator.modelContext`) registration helper for Skies by Veklom.
 * Adapted from `raftslab/src/lib/webmcp.ts` with zero mock/seed data.
 * All status tools query live same-origin `/status` & `/v1/*` endpoints.
 */
import { evaluateGovernor, PILLARS } from '../engine/raftslabRuntimeEngine';
import { EDGE_API_BASE, isLocalSkiesBackend } from './edgeBridge';

export interface WebMcpToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  execute: (args: Record<string, unknown>) => Promise<unknown> | unknown;
}

interface NavigatorModelContext {
  registerTool?: (tool: WebMcpToolDefinition) => void;
  provideContext?: (ctx: { tools: WebMcpToolDefinition[] }) => void;
}

declare global {
  interface Navigator {
    modelContext?: NavigatorModelContext;
  }
  interface Window {
    __SKIES_WEBMCP__?: {
      vendor: string;
      mcpEndpoint: string;
      tools: string[];
      nativeRegistered: boolean;
    };
  }
}

export type SkiesWebMcpTab =
  | 'overview'
  | 'spatial'
  | 'deploy'
  | 'virtualdb'
  | 'private-cloud'
  | 'wsl-cli'
  | 'settings'
  | 'api-catalog'
  | 'docs-legal';

export function registerSkiesWebMcp(handlers: {
  onSelectTab: (tab: SkiesWebMcpTab) => void;
  onOpenShowcaseModal: () => void;
}): void {
  if (typeof window === 'undefined') return;

  const tools: WebMcpToolDefinition[] = [
    {
      name: 'skies_navigate',
      description:
        'Switch the active Skies by Veklom workspace view (overview, spatial, deploy, virtualdb, private-cloud, wsl-cli, settings, api-catalog, docs-legal).',
      inputSchema: {
        type: 'object',
        properties: {
          tab: {
            type: 'string',
            enum: [
              'overview',
              'spatial',
              'deploy',
              'virtualdb',
              'private-cloud',
              'wsl-cli',
              'settings',
              'api-catalog',
              'docs-legal',
            ],
          },
        },
        required: ['tab'],
        additionalProperties: false,
      },
      execute: (args) => {
        const tab = String(args.tab || 'overview') as SkiesWebMcpTab;
        handlers.onSelectTab(tab);
        return { ok: true, activeTab: tab };
      },
    },
    {
      name: 'skies_open_addon_showcase',
      description:
        'Open the Private Vault & Governed Execution Add-On modal for live proof execution, AES-256 vault locking, and 48h Ghost Auto-Shred.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      execute: () => {
        handlers.onOpenShowcaseModal();
        return { ok: true, modal: 'private-vault-showcase', opened: true };
      },
    },
    {
      name: 'skies_get_live_status',
      description:
        'Query live runtime status from Skies by Veklom (/status, /v1/settings/providers, and /v1/vault/status) without mock data.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      execute: async () => {
        if (!isLocalSkiesBackend()) {
          const [telRes, chainRes] = await Promise.allSettled([
            fetch(`${EDGE_API_BASE}/api/telemetry`).then((r) => (r.ok ? r.json() : null)),
            fetch(`${EDGE_API_BASE}/api/chain/status`).then((r) => (r.ok ? r.json() : null)),
          ]);
          return {
            origin: window.location.origin,
            mode: 'CLOUD_EDGE',
            telemetry: telRes.status === 'fulfilled' ? telRes.value : null,
            chain: chainRes.status === 'fulfilled' ? chainRes.value : null,
            checkedAtIso: new Date().toISOString(),
          };
        }
        const [statusRes, providersRes, vaultRes] = await Promise.allSettled([
          fetch('/status').then((r) => (r.ok ? r.json() : null)),
          fetch('/v1/settings/providers').then((r) => (r.ok ? r.json() : null)),
          fetch('/v1/vault/status').then((r) => (r.ok ? r.json() : null)),
        ]);
        return {
          origin: window.location.origin,
          status: statusRes.status === 'fulfilled' ? statusRes.value : null,
          providers: providersRes.status === 'fulfilled' ? providersRes.value : null,
          vault: vaultRes.status === 'fulfilled' ? vaultRes.value : null,
          checkedAtIso: new Date().toISOString(),
        };
      },
    },
    {
      name: 'skies_list_pillars',
      description: 'List the 8 deterministic capability pillars (P1-P8) and compliance gate rules.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      execute: () =>
        PILLARS.map((p) => ({
          id: p.id,
          name: p.name,
          shortName: p.shortName,
          gateRule: p.gateRule,
        })),
    },
    {
      name: 'skies_evaluate_governor',
      description:
        'Evaluate the bounded 5-primitive Skies/RaftSlab Governor for (V, F, Q, D, S) in 0..9.',
      inputSchema: {
        type: 'object',
        properties: {
          V: { type: 'integer', minimum: 0, maximum: 9 },
          F: { type: 'integer', minimum: 0, maximum: 9 },
          Q: { type: 'integer', minimum: 0, maximum: 9 },
          D: { type: 'integer', minimum: 0, maximum: 9 },
          S: { type: 'integer', minimum: 0, maximum: 9 },
        },
        required: ['V', 'F', 'Q', 'D', 'S'],
        additionalProperties: false,
      },
      execute: (args) =>
        evaluateGovernor({
          V: Number(args.V ?? 6),
          F: Number(args.F ?? 2),
          Q: Number(args.Q ?? 7),
          D: Number(args.D ?? 6),
          S: Number(args.S ?? 7),
        }),
    },
  ];

  let nativeRegistered = false;
  const mc = window.navigator?.modelContext;
  try {
    if (mc?.provideContext) {
      mc.provideContext({ tools });
      nativeRegistered = true;
    } else if (mc?.registerTool) {
      for (const tool of tools) {
        mc.registerTool(tool);
      }
      nativeRegistered = true;
    }
  } catch {
    nativeRegistered = false;
  }

  window.__SKIES_WEBMCP__ = {
    vendor: 'Veklom',
    mcpEndpoint: `${window.location.origin}/mcp`,
    tools: tools.map((t) => t.name),
    nativeRegistered,
  };
}
