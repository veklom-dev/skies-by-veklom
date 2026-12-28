import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateServerCloudConnectors,
  isPublicRoutableIp,
  probeDsnNetworkConnectivity,
} from './dsnProbeEngine';

test('isPublicRoutableIp blocks loopback, RFC 1918, CGNAT, cloud metadata, and IPv6 private ranges', () => {
  const blocked = [
    '127.0.0.1',
    '10.0.0.1',
    '172.16.5.10',
    '172.31.255.254',
    '192.168.1.100',
    '169.254.169.254',
    '100.64.0.1',
    '224.0.0.1',
    '0.0.0.0',
    '::1',
    'fe80::1',
    'fc00::1',
    'fd12:3456::1',
    '::ffff:127.0.0.1',
    '::ffff:169.254.169.254',
    'not-an-ip',
  ];
  for (const ip of blocked) {
    assert.equal(isPublicRoutableIp(ip), false, `Expected ${ip} to be blocked`);
  }

  const allowed = ['1.1.1.1', '8.8.8.8', '142.250.65.174', '2606:4700:4700::1111'];
  for (const ip of allowed) {
    assert.equal(isPublicRoutableIp(ip), true, `Expected ${ip} to be allowed`);
  }
});

test('probeDsnNetworkConnectivity enforces policy, port allowlist, and private-IP SSRF blocking', async () => {
  // 1. Policy block before DNS/socket (unencrypted remote Postgres)
  const noTls = await probeDsnNetworkConnectivity({
    dsn: 'postgresql://svc:TopSecret123!@pg.ca-central-1.veklom.ca:5432/prod',
    requireCanadianResidency: true,
  });
  assert.equal(noTls.verdict, 'BLOCKED_BY_POLICY');
  assert.equal(noTls.safeToBridge, false);
  assert.equal(noTls.validation.redactedDsn.includes('TopSecret123!'), false);

  // 2. Private IP SSRF block even if TLS is requested
  const privateIp = await probeDsnNetworkConnectivity({
    dsn: 'postgresql://svc:TopSecret123!@10.0.0.25:5432/prod?sslmode=verify-full',
    requireCanadianResidency: false,
  });
  assert.equal(privateIp.verdict, 'BLOCKED_SSRF_PRIVATE_IP');
  assert.equal(privateIp.safeToBridge, false);

  // 3. Disallowed port block (e.g. SSH port 22)
  const badPort = await probeDsnNetworkConnectivity({
    dsn: 'postgresql://svc:TopSecret123!@pg.ca-central-1.veklom.ca:22/prod?sslmode=verify-full',
    requireCanadianResidency: true,
  });
  assert.equal(badPort.verdict, 'BLOCKED_PORT_NOT_ALLOWED');
  assert.equal(badPort.safeToBridge, false);

  // 4. Local SQLite safe path passes cleanly without dialing remote sockets
  const localSqlite = await probeDsnNetworkConnectivity({
    dsn: 'sqlite://data/sovereign.db',
    requireCanadianResidency: true,
  });
  assert.equal(localSqlite.safeToBridge, true);
  assert.equal(localSqlite.verdict, 'TLS_HANDSHAKE_VERIFIED');
});

test('evaluateServerCloudConnectors approves Canadian OIDC regions and rejects foreign regions fail-closed', () => {
  const report = evaluateServerCloudConnectors({
    AWS_REGION: 'ca-central-1',
    AWS_ROLE_ARN: 'arn:aws:iam::123456789012:role/skies-sovereign-oidc',
    AZURE_REGION: 'eastus',
    AZURE_TENANT_ID: 'tenant-1',
    AZURE_CLIENT_ID: 'client-1',
    GCP_REGION: '',
    REDIS_URL: 'rediss://redis.internal:6379/0',
  });

  const aws = report.connectors.find((c) => c.id === 'aws-ca-oidc');
  const azure = report.connectors.find((c) => c.id === 'azure-ca-oidc');
  const gcp = report.connectors.find((c) => c.id === 'gcp-ca-oidc');
  const redis = report.connectors.find((c) => c.id === 'redis-distributed-rl');

  assert.equal(aws?.status, 'CONFIGURED_CANADIAN_READY');
  assert.equal(azure?.status, 'MISCONFIGURED_FOREIGN_REGION');
  assert.equal(gcp?.status, 'NOT_CONFIGURED_ON_HOST');
  assert.equal(redis?.status, 'CONFIGURED_CANADIAN_READY');
  assert.equal(report.readyCount, 2);
});
