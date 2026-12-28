#!/usr/bin/env -S npx tsx
/**
 * Veklom / SKIES Real Enterprise CLI Binary Entrypoint (`veklom`, `skies`, `vek-asd`)
 *
 * Run directly from Linux, macOS, or Windows WSL2:
 *   npm run cli -- doctor
 *   npm run cli -- policy verify examples/sovereign-prod.asd
 *   npm run cli -- hash verify examples/sovereign-prod.asd
 *   npm run cli -- audit run --sign ecdsa --out /tmp/veklom-signed-audit.json
 *   npm run cli -- audit verify /tmp/veklom-signed-audit.json
 *   npm run cli -- law25 export --org "Veklom QC" --officer dpo@veklom.com --zone ca-yul-02 --out-json /tmp/law25.json
 *   npm run cli -- api call GET /v1/enterprise/audit-status --server http://127.0.0.1:3000
 */

import { runEnterpriseCli } from '../src/cli/veklomCliRuntime';

async function readStdinIfRequested(argv: string[]): Promise<string | undefined> {
  const wantsStdin = argv.includes('-') || argv.includes('--stdin');
  if (!wantsStdin || process.stdin.isTTY) {
    return undefined;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
  }
  const combined = Buffer.concat(chunks).toString('utf8');
  return combined.length > 0 ? combined : undefined;
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const stdinText = await readStdinIfRequested(argv);
  const result = await runEnterpriseCli(argv, {
    cwd: process.cwd(),
    allowFileWrite: true,
    allowArbitraryServerUrl: true,
    defaultApiBaseUrl: process.env.VEKLOM_API_URL ?? 'http://127.0.0.1:5000',
    env: process.env,
    stdinText,
  });

  if (result.stdout) {
    process.stdout.write(`${result.stdout}\n`);
  }
  if (result.stderr) {
    process.stderr.write(`${result.stderr}\n`);
  }
  process.exit(result.exitCode);
}

main().catch((err) => {
  const message = err instanceof Error ? err.message : String(err);
  process.stderr.write(`FATAL CLI ERROR: ${message}\n`);
  process.exit(1);
});
