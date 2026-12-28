import test from 'node:test';
import assert from 'node:assert/strict';
import {
  autocompleteWslInput,
  createInitialWslBanner,
  LivePlatformSnapshot,
  runWslShellCommand,
} from './wslShellSessionEngine';

const SAMPLE_SNAPSHOT: LivePlatformSnapshot = {
  cloudCoupling: 'intertwined',
  activeCells: [
    { id: 'slot-1', name: 'qc-billing-cell', runtime: 'Firecracker KVM', status: 'running' },
  ],
  virtualDbQueries: 2,
  virtualDbBaselineDigest: 'sha256:baseline-001',
  sourceMutationsBytes: 0,
};

test('WSL shell prints authentic SKIES WSL2 ASCII banner and handles familiar Linux/WSL builtins', () => {
  const banner = createInitialWslBanner(SAMPLE_SNAPSHOT);
  assert.ok(banner.some((l) => l.kind === 'banner' && l.text.includes('██')));

  const ls = runWslShellCommand('ls -la', '/mnt/c/veklom', SAMPLE_SNAPSHOT);
  assert.equal(ls.exitCode, 0);
  assert.ok(ls.lines.some((l) => l.text.includes('sovereign.asd')));

  const ps = runWslShellCommand('docker ps', '/mnt/c/veklom', SAMPLE_SNAPSHOT);
  assert.equal(ps.exitCode, 0);
  assert.ok(ps.lines.some((l) => l.text.includes('qc-billing-cell')));

  const forbiddenCurl = runWslShellCommand('curl http://localhost:3000/health', '/mnt/c/veklom', SAMPLE_SNAPSHOT);
  assert.equal(forbiddenCurl.exitCode, 22);
  assert.ok(forbiddenCurl.lines.some((l) => l.text.includes('FORBIDDEN_PORT_REJECTED')));

  assert.ok(autocompleteWslInput('skies air').includes('skies airgap'));
});

test('WSL shell commands emit real live side effects for Spatial OS airgap, cell spawn, estop, and VirtualDB SQL', () => {
  const airgap = runWslShellCommand('skies airgap', '/mnt/c/veklom', SAMPLE_SNAPSHOT);
  assert.equal(airgap.exitCode, 0);
  assert.deepEqual(airgap.sideEffect, { type: 'SET_CLOUD_COUPLING', mode: 'separated' });

  const spawn = runWslShellCommand(
    'veklom cell run --name qc-agent-09 --runtime kata-4.3.1 --listen-port 8092',
    '/mnt/c/veklom',
    SAMPLE_SNAPSHOT
  );
  assert.equal(spawn.exitCode, 0);
  assert.deepEqual(spawn.sideEffect, {
    type: 'SPIN_UP_CELL',
    name: 'qc-agent-09',
    runtime: 'Kata + Tetragon',
  });

  const vdb = runWslShellCommand(
    'veklom virtualdb query --sql "SELECT * FROM customers LIMIT 3"',
    '/mnt/c/veklom',
    SAMPLE_SNAPSHOT
  );
  assert.equal(vdb.exitCode, 0);
  assert.deepEqual(vdb.sideEffect, {
    type: 'RUN_VIRTUALDB_SQL',
    sql: 'SELECT * FROM customers LIMIT 3',
  });

  const blocked = runWslShellCommand(
    'vek-asd dry-run --runtime kata-4.2.0 --port 3000',
    '/mnt/c/veklom',
    SAMPLE_SNAPSHOT
  );
  assert.equal(blocked.exitCode, 126);
  assert.deepEqual(blocked.sideEffect, { type: 'NONE' });
});
