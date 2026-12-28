#!/usr/bin/env node
/**
 * scripts/package-skies-releases.mjs
 *
 * Reproducible, zero-secret release packager for Skies by Veklom (v1.0.0-rc1):
 *   1. release/skies-by-veklom-cloud-v1.0.0-rc1.zip          (Clean Skies Cloud runtime + branding + manual)
 *   2. release/skies-by-veklom-developer-pack-v1.0.0-rc1.zip (SDK, MCP, OpenAPI, CLI, C11 core, manuals)
 *   3. release/SHA256SUMS.txt                                (Real SHA-256 digests)
 *
 * Security invariant: NEVER includes .env, .skies-state/, data/, or private keys.
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const RELEASE_DIR = path.join(ROOT, 'release');
const STAGE_ROOT = path.join(RELEASE_DIR, '.stage');

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function copyIfExists(relPath, destRoot) {
  const src = path.join(ROOT, relPath);
  if (!fs.existsSync(src)) return false;
  const dst = path.join(destRoot, relPath);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.cpSync(src, dst, { recursive: true });
  } else {
    fs.copyFileSync(src, dst);
  }
  return true;
}

function assertNoSecretsInDir(dir) {
  const forbidden = ['.env', 'sovereign-vault-ed25519.json', 'provider-settings.json'];
  function walk(d) {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      if (forbidden.includes(entry.name)) {
        throw new Error(`SECURITY ABORT: Forbidden secret file staged in release: ${path.join(d, entry.name)}`);
      }
      if (entry.isDirectory()) walk(path.join(d, entry.name));
    }
  }
  walk(dir);
}

function zipStageDir(stageDir, outZip) {
  if (fs.existsSync(outZip)) fs.unlinkSync(outZip);
  // Use Windows built-in bsdtar (-a -c -f) so ZIP entries use POSIX forward slashes ('/')
  // and extract cleanly on Linux, macOS, and Windows (unlike PowerShell Compress-Archive).
  execFileSync('tar.exe', ['-a', '-c', '-f', outZip, '-C', stageDir, '.'], { stdio: 'inherit' });
}

fs.rmSync(STAGE_ROOT, { recursive: true, force: true });
fs.mkdirSync(RELEASE_DIR, { recursive: true });

// 1. Skies Cloud Runtime Package
const cloudStage = path.join(STAGE_ROOT, 'skies-cloud');
fs.mkdirSync(cloudStage, { recursive: true });
for (const item of [
  'dist',
  'public',
  'build',
  'electron',
  'policies',
  'server.ts',
  'src',
  'services',
  'tools',
  'evidence',
  'tsconfig.json',
  'package.json',
  'package-lock.json',
  '.env.example',
  'SKIES_EDITION_MANUAL.md',
  'PRODUCTION_LAUNCH_RUNBOOK.md',
]) {
  copyIfExists(item, cloudStage);
}
assertNoSecretsInDir(cloudStage);
const cloudZip = path.join(RELEASE_DIR, 'skies-by-veklom-cloud-v1.0.0-rc1.zip');
zipStageDir(cloudStage, cloudZip);

// 2. Skies Developer Package (SDK + MCP + OpenAPI + CLI + Native C11 Core)
const devStage = path.join(STAGE_ROOT, 'skies-developer-pack');
fs.mkdirSync(devStage, { recursive: true });
for (const item of [
  'sdk/skies-client-sdk.mjs',
  'public/.well-known/mcp.json',
  'public/.well-known/agent.json',
  'public/llms.txt',
  'api/openapi-v1.yaml',
  'bin/veklom.ts',
  'native/skies_native_core.c',
  'scripts/run-all-kernel-proofs.sh',
  '.env.example',
  'SKIES_EDITION_MANUAL.md',
  'PRODUCTION_LAUNCH_RUNBOOK.md',
]) {
  copyIfExists(item, devStage);
}
assertNoSecretsInDir(devStage);
const devZip = path.join(RELEASE_DIR, 'skies-by-veklom-developer-pack-v1.0.0-rc1.zip');
zipStageDir(devStage, devZip);

// Clean temporary staging folder
fs.rmSync(STAGE_ROOT, { recursive: true, force: true });

// 3. Generate SHA256SUMS.txt
const artifacts = [cloudZip, devZip];
const lines = artifacts.map((f) => `${sha256File(f)}  ${path.basename(f)}`);
const sumsPath = path.join(RELEASE_DIR, 'SHA256SUMS.txt');
fs.writeFileSync(sumsPath, lines.join('\n') + '\n', 'utf8');

console.log('=== SKIES BY VEKLOM RELEASE PACKAGES SEALED ===');
for (const f of artifacts) {
  const sizeKb = (fs.statSync(f).size / 1024).toFixed(1);
  console.log(`  - ${path.basename(f)} (${sizeKb} KB)`);
}
console.log(`  - SHA256SUMS.txt written (${artifacts.length} digests)`);
