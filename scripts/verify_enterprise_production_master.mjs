#!/usr/bin/env node
/**
 * DOSSIER.1 & SPEC.1 — Skies by Veklom Enterprise Production Master Verification Runner
 *
 * Executes:
 *   - HERMETIC.1    (Nix/Bazel cleanroom descriptor integrity + zero secret/internal leak scan)
 *   - FALS-MATRIX.1 (26 adversarial falsification passes -> evidence/falsification_limits_matrix_report.json)
 *   - DOSSIER.1     (Law 25 / AMF / OSFI E-23 & B-13 dossier -> evidence/ENTERPRISE_PRODUCTION_CERTIFICATION_DOSSIER.md)
 *   - SPEC.1        (Operational limits synced to UI caps -> evidence/USER_OPERATIONAL_LIMITS_SPEC.md)
 *
 * Usage:
 *   node scripts/verify_enterprise_production_master.mjs
 */

import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const tsxCliPath = path.resolve(rootDir, 'node_modules', 'tsx', 'dist', 'cli.mjs');
const inlineRunner = `
import { runMasterCertificationSuite } from './src/engine/certificationEvidenceEngine';

const bundle = runMasterCertificationSuite({ rootDir: process.cwd(), writeToDisk: true });
console.log('=== SKIES BY VEKLOM — ENTERPRISE PRODUCTION MASTER VERIFICATION ===');
for (const row of bundle.registry) {
  console.log(\`[\${row.verified ? 'PASS' : 'FAIL'}] \${row.id.padEnd(14)} | onDisk=\${row.onDisk} | \${row.artifactPath} | sha256=\${row.sha256.slice(0, 16)}…\`);
}
console.log(\`FALS-MATRIX.1: \${bundle.falsificationReport.passedCount}/\${bundle.falsificationReport.totalPasses} passed | O(1) key-shred: 1KB=\${bundle.falsificationReport.o1KeyShredSmallUs}us, 1MB=\${bundle.falsificationReport.o1KeyShredLargeUs}us\`);
console.log(\`HERMETIC.1:    \${bundle.hermeticAudit.status} (\${bundle.hermeticAudit.filesScanned} files scanned, \${bundle.hermeticAudit.leaksFound.length} leaks)\`);
if (!bundle.falsificationReport.allPassed || bundle.hermeticAudit.status !== 'CLEANROOM_VERIFIED_ZERO_LEAKS') {
  process.exit(1);
}
`;

execFileSync(process.execPath, [tsxCliPath, '-e', inlineRunner], {
  cwd: rootDir,
  stdio: 'inherit',
});
