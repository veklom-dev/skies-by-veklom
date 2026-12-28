import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runEnterpriseCli, tokenizeCliLine } from './veklomCliRuntime';

describe('Real Enterprise CLI Runtime (`veklom`, `skies`, `vek-asd`)', () => {
  it('tokenizes POSIX quotes safely without shell expansion', () => {
    const tokens = tokenizeCliLine(
      'veklom governance pia-check --sovereign-zone ca-yul-02 --input "RAMQ TREM85041201; rm -rf /"'
    );
    assert.deepEqual(tokens, [
      'veklom',
      'governance',
      'pia-check',
      '--sovereign-zone',
      'ca-yul-02',
      '--input',
      'RAMQ TREM85041201; rm -rf /',
    ]);
  });

  it('runs `veklom doctor` with real Node.js host probe & NIST SHA-256 self-test', async () => {
    const res = await runEnterpriseCli(['doctor', '--json'], {
      cwd: process.cwd(),
      allowFileWrite: false,
      allowArbitraryServerUrl: false,
      env: process.env,
    });
    assert.equal(res.exitCode, 0);
    assert.ok(res.hostProbe);
    assert.equal(res.jsonPayload?.webCryptoSha256SelfTest, 'PASS (NIST FIPS 180-4)');
  });

  it('reads real examples/sovereign-prod.asd from disk, parses Cedar, verifies SHA-256, and blocks path traversal in confined mode', async () => {
    const examplesDir = path.resolve(process.cwd(), 'examples');
    const okRes = await runEnterpriseCli('veklom policy verify examples/sovereign-prod.asd --json', {
      cwd: process.cwd(),
      confinedRootDir: examplesDir,
      allowFileWrite: false,
      allowArbitraryServerUrl: false,
      env: process.env,
    });
    assert.equal(okRes.exitCode, 0);
    assert.equal(okRes.jsonPayload?.valid, true);
    assert.match(String(okRes.jsonPayload?.sourceSha256), /^[0-9a-f]{64}$/);

    // Path traversal outside confinedRootDir MUST fail closed!
    const traversalRes = await runEnterpriseCli('veklom policy verify ../package.json', {
      cwd: process.cwd(),
      confinedRootDir: examplesDir,
      allowFileWrite: false,
      allowArbitraryServerUrl: false,
      env: process.env,
    });
    assert.equal(traversalRes.exitCode, 1);
    assert.match(traversalRes.stderr, /PATH_CONFINEMENT_DENIED/);
  });

  it('runs full 9-point signed audit to disk, verifies signature from disk, and rejects 1-byte tampered audit file', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'veklom-cli-audit-'));
    const auditOut = path.join(tmpDir, 'signed-audit.json');

    const runRes = await runEnterpriseCli(
      ['audit', 'run', '--sign', 'ecdsa', '--zone', 'ca-yul-02', '--out', auditOut],
      {
        cwd: tmpDir,
        allowFileWrite: true,
        allowArbitraryServerUrl: false,
        env: process.env,
      }
    );
    assert.equal(runRes.exitCode, 0);
    assert.equal(fs.existsSync(auditOut), true);

    const verifyClean = await runEnterpriseCli(['audit', 'verify', auditOut, '--json'], {
      cwd: tmpDir,
      allowFileWrite: false,
      allowArbitraryServerUrl: false,
      env: process.env,
    });
    assert.equal(verifyClean.exitCode, 0);
    assert.equal(verifyClean.jsonPayload?.valid, true);

    // Tamper 1 byte inside the JSON file on disk and verify fail-closed rejection
    const parsed = JSON.parse(fs.readFileSync(auditOut, 'utf8'));
    parsed.payload.ninePointPassedCount = 8;
    fs.writeFileSync(auditOut, JSON.stringify(parsed, null, 2), 'utf8');

    const verifyTampered = await runEnterpriseCli(['audit', 'verify', auditOut], {
      cwd: tmpDir,
      allowFileWrite: false,
      allowArbitraryServerUrl: false,
      env: process.env,
    });
    assert.equal(verifyTampered.exitCode, 1);
    assert.match(verifyTampered.stderr, /FAIL_CLOSED_TAMPER/);
  });

  it('executes `veklom vlink webmcp` and `veklom vlink dag verify` + `tamper-test` cleanly', async () => {
    const webmcpRes = await runEnterpriseCli(
      'veklom vlink webmcp --tool virtualdb.read --role readonly_analyst --input "RAMQ TREM85041201"',
      {
        cwd: process.cwd(),
        allowFileWrite: false,
        allowArbitraryServerUrl: false,
        env: process.env,
      }
    );
    assert.equal(webmcpRes.exitCode, 0);
    assert.match(webmcpRes.stdout, /2-parent DAG merge/);

    const dagClean = await runEnterpriseCli('veklom vlink dag verify', {
      cwd: process.cwd(),
      allowFileWrite: false,
      allowArbitraryServerUrl: false,
      env: process.env,
    });
    assert.equal(dagClean.exitCode, 0);
    assert.match(dagClean.stdout, /MERKLE_DAG_VERIFIED/);

    const dagTamper = await runEnterpriseCli('veklom vlink dag tamper-test', {
      cwd: process.cwd(),
      allowFileWrite: false,
      allowArbitraryServerUrl: false,
      env: process.env,
    });
    assert.equal(dagTamper.exitCode, 1);
    assert.match(dagTamper.stdout, /FAIL_CLOSED_INTEGRITY_BREACH/);
  });

  it('executes ALL 11 canonical CLI commands AND ALL 11 legacy v1/v2 aliases with real verification & honest exit codes', async () => {
    const matrix: { canonical: string; legacy: string; expectedExit: number; expectedApi: string }[] = [
      {
        canonical: 'veklom policy verify examples/sovereign-prod.asd',
        legacy: 'vek-asd verify examples/sovereign-prod.asd',
        expectedExit: 0,
        expectedApi: 'policy.verify',
      },
      {
        canonical: 'veklom cell run --runtime firecracker-1.10 --port 8092',
        legacy: 'vek-asd run --runtime firecracker-1.10 --port 8092',
        expectedExit: 78,
        expectedApi: 'POST /v1/cells/execute',
      },
      {
        canonical: 'veklom cell estop cell-ca-yul-02',
        legacy: 'vek-asd estop cell-ca-yul-02',
        expectedExit: 78,
        expectedApi: 'POST /v1/cells/cell-ca-yul-02/evaporate',
      },
      {
        canonical: 'veklom switchboard set --cr0 0x03 --burst 45 --sovereign-zone ca-yul-02',
        legacy: 'skies auth bind --cr0 0x03 --burst 45 --sovereign-zone ca-yul-02',
        expectedExit: 0,
        expectedApi: 'PATCH /v1/switchboard/registers',
      },
      {
        canonical: 'veklom coldkey commit --bucket-b active --epoch 143',
        legacy: 'vault commit --bucket-b active --epoch 143',
        expectedExit: 78,
        expectedApi: 'POST /v1/ledger/commit',
      },
      {
        canonical: 'veklom audit verify-bundle',
        legacy: 'oscal dump',
        expectedExit: 0,
        expectedApi: 'GET /v1/audit/bundle',
      },
      {
        canonical: 'veklom governance pia-check --sovereign-zone ca-yul-02 --input "RAMQ TREM85041201 NAS 046-454-286"',
        legacy: 'law25 check --sovereign-zone ca-yul-02 --input "RAMQ TREM85041201 NAS 046-454-286"',
        expectedExit: 0,
        expectedApi: 'OK',
      },
      {
        canonical: 'veklom virtualdb query --sql "SELECT * FROM vault_records;"',
        legacy: 'vdb exec --sql "SELECT * FROM vault_records;"',
        expectedExit: 0,
        expectedApi: 'POST /v1/virtualdb/deltas/query',
      },
      {
        canonical: 'veklom webmcp invoke --tool virtualdb.read --role readonly_analyst --input "RAMQ TREM85041201"',
        legacy: 'mcp call --tool virtualdb.read --role readonly_analyst --input "RAMQ TREM85041201"',
        expectedExit: 0,
        expectedApi: 'POST /v1/webmcp/tools/invoke',
      },
      {
        canonical: 'veklom mesh inspect',
        legacy: 'corridor ping',
        expectedExit: 0,
        expectedApi: 'GET /v1/mesh/corridor/nodes',
      },
      {
        canonical: 'veklom mesh heal --quorum-witnesses 2',
        legacy: 'corridor recover --quorum-witnesses 2',
        expectedExit: 0,
        expectedApi: 'POST /v1/mesh/corridor/heal',
      },
    ];

    const examplesRoot = path.resolve(process.cwd(), 'examples');
    for (const row of matrix) {
      const canRes = await runEnterpriseCli(row.canonical, {
        cwd: process.cwd(),
        confinedRootDir: examplesRoot,
        allowFileWrite: false,
        allowArbitraryServerUrl: false,
        env: process.env,
      });
      assert.equal(canRes.exitCode, row.expectedExit, `Canonical failed: ${row.canonical} -> ${canRes.stderr}`);

      const legRes = await runEnterpriseCli(row.legacy, {
        cwd: process.cwd(),
        confinedRootDir: examplesRoot,
        allowFileWrite: false,
        allowArbitraryServerUrl: false,
        env: process.env,
      });
      assert.equal(legRes.exitCode, row.expectedExit, `Legacy failed: ${row.legacy} -> ${legRes.stderr}`);
    }

    // Negative policy gate on cell run (Kata 4.2.0 + port 3000) MUST fail closed with exit 1!
    const blockedCell = await runEnterpriseCli('veklom cell run --runtime kata-4.2.0 --port 3000', {
      cwd: process.cwd(),
      allowFileWrite: false,
      allowArbitraryServerUrl: false,
      env: process.env,
    });
    assert.equal(blockedCell.exitCode, 1);
    assert.match(blockedCell.stderr, /CVE-2026-27739/);
  });
});

