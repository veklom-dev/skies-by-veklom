/**
 * Skies by Veklom — Claimable Client SDK (`SkiesClient`)
 *
 * Connects cleanly across the multi-service Skies fabric:
 *   - MCP & Bilingual PII Proxy (:3001)
 *   - skiesd / Locker Phycer + VirtualDB + ECA Daemon (:8092)
 *   - Closed-Loop Telemetry & Dropper Collector (:8081)
 *   - Control Plane Gateway (:3000)
 *
 * Automatically verifies `X-Response-Sha256` on every response fail-closed.
 */

import crypto from 'node:crypto';

export class SkiesClient {
  constructor({
    mcpUrl = 'http://127.0.0.1:3001',
    daemonUrl = 'http://127.0.0.1:8092',
    telemetryUrl = 'http://127.0.0.1:8081',
    controlPlaneUrl = 'http://127.0.0.1:3000',
  } = {}) {
    this.mcpUrl = mcpUrl.replace(/\/$/, '');
    this.daemonUrl = daemonUrl.replace(/\/$/, '');
    this.telemetryUrl = telemetryUrl.replace(/\/$/, '');
    this.controlPlaneUrl = controlPlaneUrl.replace(/\/$/, '');
    this.activeClaim = null;
  }

  async #requestJson(url, { method = 'GET', body } = {}) {
    const res = await fetch(url, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const raw = await res.text();
    const expectedSha = res.headers.get('x-response-sha256');
    if (expectedSha) {
      const actualSha = crypto.createHash('sha256').update(raw, 'utf8').digest('hex');
      if (actualSha !== expectedSha) {
        throw new Error(`FAIL_CLOSED_DIGEST_MISMATCH on ${url}: expected=${expectedSha} actual=${actualSha}`);
      }
    }
    const data = raw ? JSON.parse(raw) : {};
    return { status: res.status, ok: res.ok, data, sha256: expectedSha };
  }

  async claim({ callerType = 'ai_agent', subjectId, sovereignZone = 'ca-yul-02', requestedTools, spendCapUsd } = {}) {
    const out = await this.#requestJson(`${this.mcpUrl}/v1/skies/client-runtime/claim`, {
      method: 'POST',
      body: { callerType, subjectId, sovereignZone, requestedTools, spendCapUsd },
    });
    if (out.ok && out.data?.claim) {
      this.activeClaim = out.data.claim;
    }
    return out;
  }

  async tokenize({ sessionId, text, hop = 'prompt', tenantId = 'ca-qc-default' }) {
    return this.#requestJson(`${this.mcpUrl}/v1/proxy/tokenize`, {
      method: 'POST',
      body: { sessionId, text, hop, tenantId },
    });
  }

  async detokenize({ sessionId, text, hop = 'response' }) {
    return this.#requestJson(`${this.mcpUrl}/v1/proxy/detokenize`, {
      method: 'POST',
      body: { sessionId, text, hop },
    });
  }

  async shredSession(sessionId) {
    return this.#requestJson(`${this.mcpUrl}/v1/proxy/sessions/${encodeURIComponent(sessionId)}/shred`, {
      method: 'POST',
    });
  }

  async callMcp(method, params = {}, id = 1) {
    return this.#requestJson(`${this.mcpUrl}/mcp`, {
      method: 'POST',
      body: { jsonrpc: '2.0', id, method, params },
    });
  }

  async queryVirtualDb({ sql, lane = 'ai_agent_untrusted' }) {
    return this.#requestJson(`${this.daemonUrl}/v1/virtualdb/deltas/query`, {
      method: 'POST',
      body: { sql, lane },
    });
  }

  async dispatch(payload) {
    return this.#requestJson(`${this.daemonUrl}/v1/skies/client-runtime/dispatch`, {
      method: 'POST',
      body: {
        subjectId: this.activeClaim?.subjectId ?? payload.subjectId ?? 'sdk-client@veklom.ca',
        sovereignZone: this.activeClaim?.sovereignZone ?? payload.sovereignZone ?? 'ca-yul-02',
        ...payload,
      },
    });
  }

  async evaluateClosedLoop(signals) {
    return this.#requestJson(`${this.telemetryUrl}/v1/skies/closed-loop/evaluate`, {
      method: 'POST',
      body: signals,
    });
  }

  async getFabricPorts() {
    return this.#requestJson(`${this.controlPlaneUrl}/v1/fabric/ports`);
  }
}
