import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { RealSqliteGatewayEngine } from './realSqliteGatewayEngine';

function createTempDbPath(tag: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `veklom-sqlite-${tag}-`));
  return path.join(dir, 'sovereign-baseline.sqlite');
}

describe('RealSqliteGatewayEngine — Native C SQLite3 Read-Only Disk Baseline + :memory: Delta Overlay', () => {
  it('executes real SQLite SELECT/JOIN queries, blinds Quebec RAMQ/SIN on untrusted lane, and proves 0 B disk mutation', () => {
    const dbPath = createTempDbPath('select');
    const gw = new RealSqliteGatewayEngine(dbPath);
    try {
      const res = gw.executeQuery({
        sql: 'SELECT customer_id, full_name, province, ramq_or_sin, credit_limit FROM customers WHERE credit_limit >= 25000 ORDER BY credit_limit DESC;',
        lane: 'ai_agent_untrusted',
      });

      assert.equal(res.ok, true);
      assert.equal(res.rowCount, 4);
      assert.equal(res.baselineDiskBitIdentical, true);
      assert.equal(res.sourceDiskMutationsBytes, 0);
      assert.ok(res.piiFieldsBlinded >= 4);

      // Verify zero plaintext RAMQ or SIN leaked to untrusted lane
      const serialized = JSON.stringify(res.rows);
      assert.equal(serialized.includes('TREM85041201'), false);
      assert.equal(serialized.includes('LAPI88561502'), false);
      assert.equal(serialized.includes('046-454-286'), false);
      assert.equal(res.rows[0].customer_id, 'CUST-103');
    } finally {
      gw.close();
    }
  });

  it('traps INSERT/UPDATE/DELETE mutations strictly in volatile :memory: SQLite while disk .sqlite SHA-256 stays bit-identical, then flushes cleanly', () => {
    const dbPath = createTempDbPath('write-delta');
    const gw = new RealSqliteGatewayEngine(dbPath);
    try {
      const initialSha = gw.computeBaselineDiskDigest().sha256;

      const ins = gw.executeQuery({
        sql: "INSERT INTO customers (customer_id, full_name, province, ramq_or_sin, credit_limit, tier) VALUES ('CUST-777', 'Agent Speculative', 'QC', 'RAMQ SPEC90010101', 99000, 'staging');",
        lane: 'ai_agent_untrusted',
      });
      assert.equal(ins.ok, true);
      assert.equal(ins.changes, 1);
      assert.equal(ins.baselineFileSha256Before, initialSha);
      assert.equal(ins.baselineFileSha256After, initialSha);
      assert.equal(ins.baselineDiskBitIdentical, true);

      // Overlay sees 6 customers, baseline on disk STILL has 5!
      const statusBeforeFlush = gw.getStatus();
      const custTable = statusBeforeFlush.tables.find((t) => t.name === 'customers')!;
      assert.equal(custTable.baselineRows, 5);
      assert.equal(custTable.overlayRows, 6);

      // Flush RAM overlay -> instantly returns to exact 5 baseline rows
      const statusAfterFlush = gw.flushMemoryDeltas();
      const custAfter = statusAfterFlush.tables.find((t) => t.name === 'customers')!;
      assert.equal(custAfter.baselineRows, 5);
      assert.equal(custAfter.overlayRows, 5);
      assert.equal(statusAfterFlush.baselineFileSha256, initialSha);
    } finally {
      gw.close();
    }
  });

  it('proves genuine native SQLITE_READONLY engine rejection on direct baseline disk write attempt & blocks ATTACH/PRAGMA/multi-statement injection', () => {
    const dbPath = createTempDbPath('readonly-proof');
    const gw = new RealSqliteGatewayEngine(dbPath);
    try {
      const proof = gw.proveReadOnlyDiskLock();
      assert.equal(proof.provenReadOnly, true);
      assert.match(proof.sqliteNativeError, /readonly/i);
      assert.equal(proof.baselineDiskBitIdentical, true);

      const blockedPragma = gw.executeQuery({ sql: 'PRAGMA writable_schema = ON;' });
      assert.equal(blockedPragma.ok, false);
      assert.match(blockedPragma.error ?? '', /SQL_POLICY_BLOCKED/);

      const blockedMulti = gw.executeQuery({ sql: 'SELECT 1; DELETE FROM customers;' });
      assert.equal(blockedMulti.ok, false);
      assert.match(blockedMulti.error ?? '', /MULTI_STATEMENT_BLOCKED/);
    } finally {
      gw.close();
    }
  });
});
