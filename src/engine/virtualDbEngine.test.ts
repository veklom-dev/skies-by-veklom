import test from 'node:test';
import assert from 'node:assert/strict';
import {
  countThreeBucketTotals,
  createInitialVirtualDbState,
  executeVirtualDbSql,
  flushVirtualDbDeltaPool,
  resolveMergedTableRows,
  toggleCloudPlugEndpoint,
  toggleVirtualDbPlugin,
} from './virtualDbEngine';

test('VirtualDB executes SELECT with Quebec Law 25 PII redaction and preserves 0 B source disk mutations', () => {
  const s0 = createInitialVirtualDbState();
  const s1 = executeVirtualDbSql(
    s0,
    'SELECT * FROM customers WHERE credit_limit >= 25000 ORDER BY credit_limit DESC;'
  );
  assert.equal(s1.lastResult?.ok, true);
  assert.equal(s1.lastResult?.rows.length, 4);
  assert.equal(s1.sourceDiskMutationsBytes, 0);
  assert.equal(s1.currentBaselineDigest, s1.baselineDigest);
  assert.match(String(s1.lastResult?.rows[0].ramq_or_sin), /^\[RAMQ_TOKEN_/);
});

test('Three-bucket INSERT, UPDATE, DELETE, and TRUNCATE trap all writes in RAM while leaving baseline intact', () => {
  let state = createInitialVirtualDbState();
  state = executeVirtualDbSql(
    state,
    "INSERT INTO customers (customer_id, full_name, province, ramq_or_sin, credit_limit, tier) VALUES ('CUST-999', 'Sovereign Test', 'QC', 'TEST-001', 90000, 'enterprise');"
  );
  state = executeVirtualDbSql(
    state,
    "UPDATE customers SET credit_limit = 77000 WHERE customer_id = 'CUST-101';"
  );
  state = executeVirtualDbSql(
    state,
    "DELETE FROM customers WHERE customer_id = 'CUST-104';"
  );

  const counts = countThreeBucketTotals(state);
  assert.equal(counts.inserts, 1);
  assert.equal(counts.updates, 1);
  assert.equal(counts.tombstones, 1);
  assert.equal(state.sourceDiskMutationsBytes, 0);

  const merged = resolveMergedTableRows(state, 'customers');
  assert.equal(merged.length, 5); // 5 baseline + 1 insert - 1 tombstone
  assert.equal(merged.find((r) => r.customer_id === 'CUST-101')?.credit_limit, 77000);
  assert.equal(merged.find((r) => r.customer_id === 'CUST-104'), undefined);

  // Flush Delta Pool resets everything in O(1)
  const flushed = flushVirtualDbDeltaPool(state);
  const flushedCounts = countThreeBucketTotals(flushed);
  assert.equal(flushedCounts.inserts, 0);
  assert.equal(flushedCounts.updates, 0);
  assert.equal(flushedCounts.tombstones, 0);
  assert.equal(resolveMergedTableRows(flushed, 'customers').length, 5);
});

test('Multi-lane TxDelta isolation hides uncommitted writes from parallel lanes until COMMIT or ROLLBACK', () => {
  let state = createInitialVirtualDbState();
  state = executeVirtualDbSql(state, 'BEGIN;');
  state = executeVirtualDbSql(
    state,
    "INSERT INTO customers (customer_id, full_name, province, ramq_or_sin, credit_limit, tier) VALUES ('CUST-TX1', 'Tx Isolated', 'QC', 'TX-1', 55000, 'sovereign');"
  );

  // Lane 1 sees its own uncommitted write
  assert.equal(resolveMergedTableRows(state, 'customers', 'agent-sandbox-1').length, 6);
  // Lane 2 (Cloud Burst AWS) does NOT see uncommitted write
  assert.equal(resolveMergedTableRows(state, 'customers', 'cloud-burst-aws').length, 5);

  // COMMIT promotes to global Continuity Store visible to all lanes
  state = executeVirtualDbSql(state, 'COMMIT;');
  assert.equal(resolveMergedTableRows(state, 'customers', 'cloud-burst-aws').length, 6);

  // Test ROLLBACK O(1) discard
  state = executeVirtualDbSql(state, 'BEGIN;');
  state = executeVirtualDbSql(state, 'TRUNCATE TABLE customers;');
  assert.equal(resolveMergedTableRows(state, 'customers', 'agent-sandbox-1').length, 0);
  state = executeVirtualDbSql(state, 'ROLLBACK;');
  assert.equal(resolveMergedTableRows(state, 'customers', 'agent-sandbox-1').length, 6);
});

test('Cloud plug-in and Law 25 PII redactor toggles work cleanly', () => {
  let state = createInitialVirtualDbState();
  state = toggleCloudPlugEndpoint(state, 'gcp-mtl');
  assert.equal(state.cloudPlugins.find((c) => c.id === 'gcp-mtl')?.connected, true);

  state = toggleVirtualDbPlugin(state, 'law25-pii-redactor');
  state = executeVirtualDbSql(state, "SELECT * FROM customers WHERE customer_id = 'CUST-101';");
  assert.equal(state.lastResult?.rows[0].ramq_or_sin, 'TREM-8804-1922');
});
