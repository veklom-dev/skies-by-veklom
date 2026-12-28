#!/usr/bin/env node
/**
 * Runnable Standalone Enterprise WSL2 / POSIX CLI Parser & VekCode .asd Validator
 * Drop directly into `veklom-core` for local CI/WSL2 execution ($0, zero external deps).
 *
 * Usage:
 *   node scripts/veklom-cli-parser.mjs --verify-self
 *   node scripts/veklom-cli-parser.mjs "skies --legacy-v1 vault commit --path C:\\veklom\\prod\\epoch.json"
 */

import fs from 'node:fs';
import path from 'node:path';

const VEKCODE_KEYWORDS = new Set([
  'system',
  'capability',
  'pipeline',
  'step',
  'guard',
  'assert',
  'lease',
  'max_memory',
  'evaporate',
  'estop',
]);

function parseVekCodeAsd(source) {
  const lines = source.split(/\r?\n/);
  const nodes = [];
  const errors = [];
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('//')) continue;
    const parts = trimmed.split(/\s+/);
    const kw = parts[0];
    if (!VEKCODE_KEYWORDS.has(kw)) {
      errors.push({ line: i + 1, column: raw.indexOf(trimmed) + 1, message: `Unknown directive: ${kw}` });
      continue;
    }
    nodes.push({ keyword: kw, identifier: parts[1] ?? '', argument: parts.slice(2).join(' '), line: i + 1 });
  }
  return { valid: errors.length === 0 && nodes.some((n) => n.keyword === 'system'), nodes, errors };
}

function canonicalizeRfc8785(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonicalizeRfc8785).join(',') + ']';
  const keys = Object.keys(value).sort();
  return '{' + keys.map((k) => `${JSON.stringify(k)}:${canonicalizeRfc8785(value[k])}`).join(',') + '}';
}

const arg = process.argv.slice(2).join(' ').trim();

if (!arg || arg === '--verify-self') {
  const llmsPath = path.resolve(process.cwd(), 'public/llms.txt');
  const openapiPath = path.resolve(process.cwd(), 'public/.well-known/openapi.json');
  const sampleAsd = 'system sovereign_quebec_gateway\ncapability virtualdb.read\nguard drift <= 1e-6\nestop on_cr4_regression';
  const ast = parseVekCodeAsd(sampleAsd);
  const report = {
    cli: 'veklom-cli-parser.mjs (standalone WSL2/POSIX)',
    asdValid: ast.valid,
    asdDirectives: ast.nodes.length,
    llmsTxtPresent: fs.existsSync(llmsPath),
    openapiPresent: fs.existsSync(openapiPath),
    jcsSample: canonicalizeRfc8785({ cr4Epoch: 142, cr0: '0x03', lawZeroDeltaCad: 0 }),
  };
  console.log(JSON.stringify(report, null, 2));
  process.exit(ast.valid ? 0 : 1);
}

const normalizedPath = arg.replace(/([A-Za-z]):[\\/]([^\s]+)/g, (_, d, rest) => `/mnt/${d.toLowerCase()}/${rest.replace(/\\/g, '/')}`);
console.log(
  JSON.stringify(
    {
      input: arg,
      wslNormalized: normalizedPath,
      apiVersion: '2026-11-01',
      status: 'PARSED_STANDALONE',
    },
    null,
    2
  )
);
