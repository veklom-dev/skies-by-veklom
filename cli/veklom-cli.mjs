#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  SessionTokenVault,
  scopeMcpTools,
  POLICY_VERSION,
  MAX_SCOPED_MCP_TOOLS,
} from '../proxy/pii_tokenization_proxy.mjs';

export const API_VERSION = '2026-11-01';

export const CLI_TO_OPENAPI_MAP = {
  'catalog show': 'GET /.well-known/openapi.json',
  'node attest': 'GET /.well-known/veklom-attestation.json',
  'proxy tokenize': 'POST /v1/proxy/tokenize',
  'proxy detokenize': 'POST /v1/proxy/detokenize',
  'proxy shred': 'POST /v1/proxy/sessions/{sessionId}/shred',
  'mcp scope': 'POST /v1/mcp/tools/scope',
  'audit verify-bundle': 'POST /v1/audit/verify-bundle',
};

export const LEGACY_ALIASES = {
  'vek-asd verify': ['audit', 'verify-bundle'],
  'skies auth bind': ['node', 'attest'],
};

export function parseArgs(argv) {
  const args = argv.slice(2);
  const firstThree = args.slice(0, 3).join(' ');
  const firstTwo = args.slice(0, 2).join(' ');
  let normalized = args;
  let usedLegacyAlias = false;
  if (LEGACY_ALIASES[firstThree]) {
    normalized = [...LEGACY_ALIASES[firstThree], ...args.slice(3)];
    usedLegacyAlias = true;
  } else if (LEGACY_ALIASES[firstTwo]) {
    normalized = [...LEGACY_ALIASES[firstTwo], ...args.slice(2)];
    usedLegacyAlias = true;
  }

  const [resource, verb, ...rest] = normalized;
  const flags = {};
  for (let i = 0; i < rest.length; i++) {
    if (rest[i].startsWith('--')) {
      const eqIdx = rest[i].indexOf('=');
      if (eqIdx !== -1) {
        flags[rest[i].slice(2, eqIdx)] = rest[i].slice(eqIdx + 1);
      } else {
        const key = rest[i].slice(2);
        const val = rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[++i] : 'true';
        flags[key] = val;
      }
    }
  }
  return { resource, verb, flags, usedLegacyAlias };
}

function readInputFileOrStdin(filePath) {
  if (!filePath || filePath === '/dev/stdin' || filePath === '-') {
    return fs.readFileSync(0, 'utf8');
  }
  const resolved = path.resolve(process.cwd(), filePath);
  return fs.readFileSync(resolved, 'utf8');
}

function main() {
  const { resource, verb, flags, usedLegacyAlias } = parseArgs(process.argv);
  const cmdKey = `${resource ?? ''} ${verb ?? ''}`.trim();

  if (!resource || resource === '--help' || resource === '-h' || flags.help === 'true') {
    console.log(
      JSON.stringify(
        {
          cli: 'veklom',
          apiVersion: flags['api-version'] || API_VERSION,
          policyVersion: POLICY_VERSION,
          maxScopedMcpTools: MAX_SCOPED_MCP_TOOLS,
          commands: CLI_TO_OPENAPI_MAP,
          legacyAliases: LEGACY_ALIASES,
        },
        null,
        2
      )
    );
    process.exit(0);
  }

  if (cmdKey === 'audit verify-bundle') {
    const verifierPath = path.resolve(process.cwd(), 'tools', 'verify-evidence-bundle.mjs');
    const verifierArgs = [verifierPath];
    if (flags.scope === 'userspace') {
      verifierArgs.push('--scope=userspace');
    }
    try {
      const out = execFileSync('node', verifierArgs, { encoding: 'utf8' });
      console.log(out.trim());
      process.exit(0);
    } catch (err) {
      console.error(err.stdout || err.stderr || err.message);
      process.exit(1);
    }
  }

  if (cmdKey === 'mcp scope') {
    const allTools = JSON.parse(readInputFileOrStdin(flags.tools));
    if (!flags.allow) {
      console.error('Missing required --allow <allow.json> flag for Cedar MCP tool scoping.');
      process.exit(2);
    }
    const allowList = JSON.parse(readInputFileOrStdin(flags.allow));
    const parsedMax = Number(flags['max-tools'] || MAX_SCOPED_MCP_TOOLS);
    const maxTools = Number.isFinite(parsedMax)
      ? Math.max(1, Math.min(Math.floor(parsedMax), MAX_SCOPED_MCP_TOOLS))
      : MAX_SCOPED_MCP_TOOLS;
    const scoped = scopeMcpTools(allTools, new Set(allowList), maxTools);
    console.log(
      JSON.stringify(
        {
          scopedTools: scoped,
          droppedCount: Math.max(0, allTools.length - scoped.length),
          maxToolsEnforced: maxTools,
        },
        null,
        2
      )
    );
    process.exit(0);
  }

  if (cmdKey === 'proxy tokenize') {
    const input = readInputFileOrStdin(flags.file);
    const vault = new SessionTokenVault({
      tenantId: flags.tenant || 'ca-qc-default',
      sessionId: flags.session || 'cli-ephemeral',
    });
    const res = vault.tokenize(input, { hop: flags.hop || 'prompt' });
    console.log(JSON.stringify(res, null, 2));
    vault.shred();
    process.exit(0);
  }

  if (cmdKey === 'catalog show') {
    const specPath = path.resolve(process.cwd(), 'api', 'openapi-v1.yaml');
    console.log(
      JSON.stringify(
        {
          status: 'CATALOG_READY',
          apiVersion: flags['api-version'] || API_VERSION,
          openApiSpecPath: 'api/openapi-v1.yaml',
          openApiSpecPresent: fs.existsSync(specPath),
          discoveryEndpoint: CLI_TO_OPENAPI_MAP['catalog show'],
          commands: CLI_TO_OPENAPI_MAP,
        },
        null,
        2
      )
    );
    process.exit(0);
  }

  if (!CLI_TO_OPENAPI_MAP[cmdKey]) {
    console.error(`Unknown command '${cmdKey}'. Run 'veklom --help' for 1:1 OpenAPI mappings.`);
    process.exit(2);
  }

  console.log(
    JSON.stringify(
      {
        status: 'DISPATCH_READY',
        command: cmdKey,
        endpoint: CLI_TO_OPENAPI_MAP[cmdKey],
        apiVersion: flags['api-version'] || API_VERSION,
        usedLegacyAlias,
      },
      null,
      2
    )
  );
}

const isEntrypoint =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isEntrypoint) {
  main();
}
