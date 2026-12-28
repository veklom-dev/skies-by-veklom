import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const cliPath = path.resolve(process.cwd(), 'cli', 'veklom-cli.mjs');

// 1. --help returns 1:1 OpenAPI map and API version 2026-11-01
{
  const out = JSON.parse(execFileSync('node', [cliPath, '--help'], { encoding: 'utf8' }));
  assert.equal(out.cli, 'veklom');
  assert.equal(out.apiVersion, '2026-11-01');
  assert.equal(out.maxScopedMcpTools, 25);
  assert.equal(out.commands['proxy tokenize'], 'POST /v1/proxy/tokenize');
  assert.equal(out.commands['mcp scope'], 'POST /v1/mcp/tools/scope');
  assert.equal(out.commands['audit verify-bundle'], 'POST /v1/audit/verify-bundle');
}

// 2. Legacy alias: skies auth bind -> node attest
{
  const out = JSON.parse(execFileSync('node', [cliPath, 'skies', 'auth', 'bind'], { encoding: 'utf8' }));
  assert.equal(out.status, 'DISPATCH_READY');
  assert.equal(out.command, 'node attest');
  assert.equal(out.endpoint, 'GET /.well-known/veklom-attestation.json');
  assert.equal(out.usedLegacyAlias, true);
}

// 3. Legacy alias: vek-asd verify --scope=userspace -> audit verify-bundle (exit 0)
{
  const out = execFileSync('node', [cliPath, 'vek-asd', 'verify', '--scope=userspace'], {
    encoding: 'utf8',
  });
  assert.match(out, /Local verifier passed \(exit 0, scope=userspace\)/);
}

// 4. mcp scope enforces Cedar allowlist and <= 25 cap
{
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'veklom-cli-test-'));
  try {
    const toolsFile = path.join(tmpDir, 'tools.json');
    const allowFile = path.join(tmpDir, 'allow.json');
    const tools = Array.from({ length: 40 }, (_, i) => ({ name: `tool_${i}` }));
    const allow = tools.map((t) => t.name);
    fs.writeFileSync(toolsFile, JSON.stringify(tools));
    fs.writeFileSync(allowFile, JSON.stringify(allow));

    const out = JSON.parse(
      execFileSync(
        'node',
        [cliPath, 'mcp', 'scope', '--tools', toolsFile, '--allow', allowFile, '--max-tools', '40'],
        { encoding: 'utf8' }
      )
    );
    assert.equal(out.scopedTools.length, 25);
    assert.equal(out.droppedCount, 15);
    assert.equal(out.maxToolsEnforced, 25);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

// 5. proxy tokenize redacts Quebec RAMQ & Canadian SIN with 0 plaintext leakage
{
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'veklom-cli-tok-'));
  try {
    const promptFile = path.join(tmpDir, 'prompt.txt');
    fs.writeFileSync(
      promptFile,
      'Dossier RAMQ TREM 8456 1209 et NAS 046-454-286 pour consultation.',
      'utf8'
    );
    const out = JSON.parse(
      execFileSync(
        'node',
        [cliPath, 'proxy', 'tokenize', '--session', 'cli-s1', '--hop', 'prompt', '--file', promptFile],
        { encoding: 'utf8' }
      )
    );
    assert.equal(out.policyVersion, 'ca-qc-bilingual-mcp-v1.0.0');
    assert.ok(!out.redactedText.includes('TREM 8456 1209'));
    assert.ok(!out.redactedText.includes('046-454-286'));
    assert.ok(out.redactedText.includes('[RAMQ_1]'));
    assert.ok(out.redactedText.includes('[SIN_1]'));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

console.log('ALL_5_VEKLOM_CLI_TESTS_PASSED');
