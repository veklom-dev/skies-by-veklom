import test from 'node:test';
import assert from 'node:assert/strict';
import { generateProductionDeployKit } from './productionDeployKitEngine';

test('generateProductionDeployKit creates 4 hardened Canadian PoP artifacts with SHA-256 manifest', () => {
  const res = generateProductionDeployKit({
    domain: 'api.veklom.ca',
    tlsEmail: 'ops@veklom.ca',
    popId: 'ca-qix-montreal',
    wireguardCidr: '10.42.10.0/24',
    pgReplicaHost: 'pg-ro.ca-yul.veklom.internal',
    enableRedisRateLimiter: true,
  });

  assert.equal(res.ok, true);
  assert.equal(res.errors.length, 0);
  assert.equal(res.provinceCode, 'CA-QC');
  assert.equal(res.artifacts.length, 4);
  assert.match(res.manifestSha256, /^[a-f0-9]{64}$/);

  const caddy = res.artifacts.find((a) => a.filename === 'Caddyfile');
  assert.ok(caddy);
  assert.ok(caddy.content.includes('protocols tls1.3'));
  assert.ok(caddy.content.includes('Strict-Transport-Security'));
  assert.ok(caddy.content.includes('api.veklom.ca'));

  const wg = res.artifacts.find((a) => a.filename === 'vlink0.conf');
  assert.ok(wg);
  assert.ok(wg.content.includes('<REPLACE_WITH_HOST_WG_PRIVATE_KEY>'));
  assert.ok(wg.content.includes('AllowedIPs = 10.42.10.0/24'));

  const compose = res.artifacts.find((a) => a.filename === 'docker-compose.sovereign.yml');
  assert.ok(compose);
  assert.ok(compose.content.includes('read_only: true'));
  assert.ok(compose.content.includes('no-new-privileges:true'));
  assert.ok(compose.content.includes('redis-ratelimit'));
  assert.ok(compose.content.includes('sslmode=verify-full'));

  const script = res.artifacts.find((a) => a.filename === 'verify-canadian-host.sh');
  assert.ok(script);
  assert.ok(script.content.includes('/dev/kvm'));
  assert.ok(script.content.includes('HTTP_403'));
  assert.ok(script.content.includes('HTTP_422'));
});

test('generateProductionDeployKit blocks shell/config injection in domain, email, and CIDR fail-closed', () => {
  const res = generateProductionDeployKit({
    domain: 'api.veklom.ca; rm -rf /',
    tlsEmail: 'ops@veklom.ca\ninjected',
    popId: 'ca-torix-toronto',
    wireguardCidr: '8.8.8.0/24',
    pgReplicaHost: 'bad host name',
    enableRedisRateLimiter: false,
  });

  assert.equal(res.ok, false);
  assert.ok(res.errors.length >= 4);
  assert.equal(res.artifacts.length, 0);
});
