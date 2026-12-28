import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { generateKeyPair, exportJWK, SignJWT } from 'jose';

const servicePort = 5012;
const authIssuer = 'https://auth.example.test/';
const publicOrigin = 'https://mcp.example.test';
const audience = `${publicOrigin}/mcp`;
const { publicKey, privateKey } = await generateKeyPair('RS256');
const jwk = await exportJWK(publicKey);
jwk.kid = 'oauth-test-key';
jwk.alg = 'RS256';
jwk.use = 'sig';

const jwksServer = createServer((req, res) => {
  if (req.url !== '/jwks') { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'public, max-age=60' });
  res.end(JSON.stringify({ keys: [jwk] }));
});
jwksServer.listen(0, '127.0.0.1');
await once(jwksServer, 'listening');
const jwksPort = jwksServer.address().port;
const child = spawn(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'services/mcp-proxy-server.ts'], {
  cwd: process.cwd(),
  env: {
    ...process.env,
    SKIES_MCP_PORT: String(servicePort),
    SKIES_MCP_PUBLIC_ORIGIN: publicOrigin,
    SKIES_MCP_OAUTH_ISSUER: authIssuer,
    SKIES_MCP_OAUTH_JWKS_URL: `http://127.0.0.1:${jwksPort}/jwks`,
    SKIES_MCP_OAUTH_AUDIENCE: audience,
  },
  stdio: 'ignore',
});

try {
  const base = `http://127.0.0.1:${servicePort}`;
  for (let i = 0; i < 80; i++) {
    try { if ((await fetch(`${base}/health`)).ok) break; } catch { /* wait for server */ }
    if (child.exitCode !== null) throw new Error(`OAuth-mode MCP exited early (${child.exitCode}).`);
    await new Promise((resolve) => setTimeout(resolve, 150));
    if (i === 79) throw new Error('OAuth-mode MCP did not start.');
  }

  const metadata = await fetch(`${base}/.well-known/oauth-protected-resource`).then((res) => res.json());
  assert.equal(metadata.resource, audience);
  assert.deepEqual(metadata.authorization_servers, [authIssuer]);
  const pathMetadata = await fetch(`${base}/.well-known/oauth-protected-resource/mcp`).then((res) => res.json());
  assert.equal(pathMetadata.resource, audience, 'resource-path metadata alias');

  const requiredHeaders = (method, name) => ({
    accept: 'application/json, text/event-stream',
    'content-type': 'application/json',
    'mcp-protocol-version': '2026-07-28',
    'mcp-method': method,
    ...(name ? { 'mcp-name': name } : {}),
  });
  const request = async (token, method, params = {}) => fetch(`${base}/mcp`, {
    method: 'POST',
    headers: { ...requiredHeaders(method, params.name), ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params: {
      ...params,
      _meta: {
        'io.modelcontextprotocol/protocolVersion': '2026-07-28',
        'io.modelcontextprotocol/clientInfo': { name: 'oauth-check', version: '1' },
        'io.modelcontextprotocol/clientCapabilities': {},
      },
    } }),
  });
  const token = async (scope, opts = {}) => new SignJWT({ scope })
    .setProtectedHeader({ alg: 'RS256', kid: jwk.kid })
    .setIssuer(opts.issuer ?? authIssuer)
    .setAudience(opts.audience ?? audience)
    .setIssuedAt()
    .setExpirationTime('2m')
    .sign(privateKey);

  const missing = await request(null, 'tools/list');
  assert.equal(missing.status, 401, 'missing token denied');
  assert.match(missing.headers.get('www-authenticate') || '', /oauth-protected-resource/);
  const noScope = await request(await token(''), 'tools/list');
  assert.equal(noScope.status, 403, 'missing scope denied');
  const list = await request(await token('skies:compliance:discover'), 'tools/list');
  assert.equal(list.status, 200, 'discovery scope accepted');
  const mask = await request(await token('skies:compliance:mask'), 'tools/call', {
    name: 'mask_and_validate_zone',
    arguments: { text: 'test', sovereignZone: 'ca-yul-02' },
  });
  assert.equal(mask.status, 200, 'tool-specific scope accepted');
  const wrongScope = await request(await token('skies:compliance:verify'), 'tools/call', {
    name: 'mask_and_validate_zone',
    arguments: { text: 'test', sovereignZone: 'ca-yul-02' },
  });
  assert.equal(wrongScope.status, 403, 'wrong tool scope denied');
  const wrongAudience = await request(await token('skies:compliance:discover', { audience: 'another-service' }), 'tools/list');
  assert.equal(wrongAudience.status, 401, 'wrong audience denied');
  const legacyRoute = await fetch(`${base}/v1/proxy/tokenize`, { method: 'POST' });
  assert.equal(legacyRoute.status, 404, 'legacy API routes hidden in public mode');
  console.log(JSON.stringify({ status: 'PASS', checks: ['RFC 9728 metadata and resource-path alias', 'missing token denial', 'missing scope denial', 'discovery scope', 'tool-specific scope', 'wrong tool scope denial', 'wrong audience denial', 'legacy route hidden'] }, null, 2));
} finally {
  child.kill();
  jwksServer.close();
}
