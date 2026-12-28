#!/usr/bin/env node
/**
 * FALS-MATRIX.1 — Skies by Veklom 26-Pass Adversarial Falsification Matrix Runner
 *
 * Executes all 26 real adversarial falsification passes (including O(1) key-shred wipe,
 * CAPPO single-use lease replay, Abort Gates A/B, Law 25 s. 17 province routing, RAMQ/SIN
 * bilingual redaction, DSN TLS & SSRF private-IP blocking, FIDO2 replay burn, and hermetic
 * zero-leak audit) and writes evidence/falsification_limits_matrix_report.json.
 *
 * Usage:
 *   node scripts/test_falsification_limits_matrix.mjs
 *   node scripts/test_falsification_limits_matrix.mjs --out evidence/falsification_limits_matrix_report.json
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const args = process.argv.slice(2);
const outIdx = args.indexOf('--out');
const requestedOut = outIdx >= 0 && args[outIdx + 1]
  ? path.resolve(rootDir, args[outIdx + 1])
  : path.resolve(rootDir, 'evidence', 'falsification_limits_matrix_report.json');

// Confine output strictly inside workspace root
if (!requestedOut.startsWith(rootDir + path.sep)) {
  console.error(`[FAIL] Output path escapes workspace root: ${requestedOut}`);
  process.exit(1);
}

const tsxCliPath = path.resolve(rootDir, 'node_modules', 'tsx', 'dist', 'cli.mjs');
const inlineRunner = `
import fs from 'node:fs';
import path from 'node:path';
import { runFalsificationLimitsMatrix26 } from './src/engine/certificationEvidenceEngine';

const outPath = process.env.SKIES_FALS_OUT;
const report = runFalsificationLimitsMatrix26(process.cwd());
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(report, null, 2) + '\\n', 'utf8');
console.log(JSON.stringify({
  artifactId: report.artifactId,
  passedCount: report.passedCount,
  totalPasses: report.totalPasses,
  allPassed: report.allPassed,
  o1KeyShredSmallUs: report.o1KeyShredSmallUs,
  o1KeyShredLargeUs: report.o1KeyShredLargeUs,
  reportSha256: report.reportSha256,
  outputPath: path.relative(process.cwd(), outPath),
}, null, 2));
if (!report.allPassed) {
  process.exit(1);
}
`;

execFileSync(process.execPath, [tsxCliPath, '-e', inlineRunner], {
  cwd: rootDir,
  stdio: 'inherit',
  env: { ...process.env, SKIES_FALS_OUT: requestedOut },
});
