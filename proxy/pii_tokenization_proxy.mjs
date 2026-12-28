import crypto from 'node:crypto';

export const POLICY_VERSION = 'ca-qc-bilingual-mcp-v1.0.0';
export const MAX_SCOPED_MCP_TOOLS = 25;

const RAMQ_CUES =
  /\b(?:ramq|nam|assurance[\s-]maladie|carte[\s-]soleil|health[\s-]card|num[eé]ro\s+d['’]assurance[\s-]maladie)\b/i;
const SIN_CUES = /\b(?:sin|nas|assurance[\s-]sociale|social[\s-]insurance)\b/i;

// Matches official 12-char Quebec RAMQ format: AAAA 0000 0000 (YYMM in group 2/3, DD+admin in group 4/5)
const RAMQ_CANDIDATE_RE = /\b([A-Z]{4})[\s-]?(\d{2})(\d{2})[\s-]?(\d{2})(\d{2})\b/g;
// Matches 9-digit Canadian SIN/NAS with optional spaces or hyphens (e.g. 046 454 286 or 046-454-286)
const SIN_CANDIDATE_RE = /\b(\d{3})[\s-]?(\d{3})[\s-]?(\d{3})\b/g;

export function isValidLuhn(digits) {
  if (!/^\d{9}$/.test(digits)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    let n = digits.charCodeAt(i) - 48;
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  }
  return sum % 10 === 0;
}

export function isValidRamqStructure(letters, yyStr, mmStr, ddStr, adminStr) {
  if (!/^[A-Z]{4}$/.test(letters)) return false;
  if (!/^\d{2}$/.test(adminStr)) return false;

  const yy = Number.parseInt(yyStr, 10);
  const mmRaw = Number.parseInt(mmStr, 10);
  const dd = Number.parseInt(ddStr, 10);

  // Quebec RAMQ encodes male birth month 01-12 and biological female birth month 51-62 (+50)
  let month = mmRaw;
  if (mmRaw >= 51 && mmRaw <= 62) {
    month = mmRaw - 50;
  } else if (mmRaw < 1 || mmRaw > 12) {
    return false;
  }

  if (dd < 1 || dd > 31) return false;
  const maxDays = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  if (dd > maxDays) return false;

  if (month === 2 && dd === 29 && yy % 4 !== 0) {
    return false;
  }
  return true;
}

function hasProximityCue(text, startIdx, endIdx, cueRegex, windowChars = 64) {
  const left = Math.max(0, startIdx - windowChars);
  const right = Math.min(text.length, endIdx + windowChars);
  return cueRegex.test(text.slice(left, right));
}

export function detectCanadianPiiSpans(text, nerProvider = null) {
  const spans = [];

  for (const match of text.matchAll(RAMQ_CANDIDATE_RE)) {
    const [raw, letters, yy, mm, dd, admin] = match;
    const start = match.index;
    const end = start + raw.length;
    if (
      isValidRamqStructure(letters, yy, mm, dd, admin) &&
      hasProximityCue(text, start, end, RAMQ_CUES)
    ) {
      spans.push({
        type: 'RAMQ',
        start,
        end,
        raw,
        canonical: `${letters}${yy}${mm}${dd}${admin}`,
        validator: 'deterministic_ramq_v1',
      });
    }
  }

  for (const match of text.matchAll(SIN_CANDIDATE_RE)) {
    const [raw, g1, g2, g3] = match;
    const digits = `${g1}${g2}${g3}`;
    const start = match.index;
    const end = start + raw.length;
    if (isValidLuhn(digits) && hasProximityCue(text, start, end, SIN_CUES)) {
      spans.push({
        type: 'SIN',
        start,
        end,
        raw,
        canonical: digits,
        validator: 'deterministic_sin_luhn_v1',
      });
    }
  }

  if (typeof nerProvider === 'function') {
    const nerSpans = nerProvider(text) || [];
    for (const s of nerSpans) {
      if (s && typeof s.start === 'number' && typeof s.end === 'number' && s.type) {
        spans.push({
          type: s.type.toUpperCase(),
          start: s.start,
          end: s.end,
          raw: text.slice(s.start, s.end),
          canonical: text.slice(s.start, s.end).trim(),
          validator: s.validator || 'bilingual_ner_v1',
        });
      }
    }
  }

  spans.sort((a, b) => a.start - b.start || b.end - a.end);
  const nonOverlapping = [];
  let cursor = -1;
  for (const s of spans) {
    if (s.start >= cursor) {
      nonOverlapping.push(s);
      cursor = s.end;
    }
  }
  return nonOverlapping;
}

export class SessionTokenVault {
  constructor({ tenantId, sessionId, policyVersion = POLICY_VERSION }) {
    this.tenantId = tenantId;
    this.sessionId = sessionId;
    this.policyVersion = policyVersion;
    this.sessionKey = crypto.randomBytes(32);
    this.shredded = false;
    this.counters = new Map();
    this.canonicalToToken = new Map();
    this.tokenToCiphertext = new Map();
    this.auditLog = [];
  }

  #assertActive() {
    if (this.shredded || !this.sessionKey) {
      throw new Error('VAULT_SHREDDED: Session key has been zeroized; rehydration denied.');
    }
  }

  #encryptValue(plaintext) {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.sessionKey, iv);
    const enc = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return { iv, enc, tag };
  }

  #decryptValue({ iv, enc, tag }) {
    const decipher = crypto.createDecipheriv('aes-256-gcm', this.sessionKey, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(enc), decipher.final()]).toString('utf8');
  }

  tokenize(text, { hop = 'prompt', nerProvider = null } = {}) {
    this.#assertActive();
    const spans = detectCanadianPiiSpans(text, nerProvider);
    if (spans.length === 0) {
      return { redactedText: text, tokensIssued: [], policyVersion: this.policyVersion };
    }

    let out = '';
    let lastIdx = 0;
    const tokensIssued = [];

    for (const span of spans) {
      out += text.slice(lastIdx, span.start);
      const mapKey = `${span.type}:${span.canonical}`;
      let token = this.canonicalToToken.get(mapKey);

      if (!token) {
        const nextNum = (this.counters.get(span.type) ?? 0) + 1;
        this.counters.set(span.type, nextNum);
        token = `[${span.type}_${nextNum}]`;
        this.canonicalToToken.set(mapKey, token);
        this.tokenToCiphertext.set(token, this.#encryptValue(span.raw));
      }

      out += token;
      lastIdx = span.end;
      tokensIssued.push({ token, type: span.type, validator: span.validator });
    }
    out += text.slice(lastIdx);

    this.auditLog.push({
      ts: new Date().toISOString(),
      hop,
      policyVersion: this.policyVersion,
      tokenCount: tokensIssued.length,
      types: [...new Set(tokensIssued.map((t) => t.type))],
    });

    return { redactedText: out, tokensIssued, policyVersion: this.policyVersion };
  }

  detokenizeAndVerify(text, { hop = 'llm_response', nerProvider = null } = {}) {
    this.#assertActive();
    const leakedSpans = detectCanadianPiiSpans(text, nerProvider);
    if (leakedSpans.length > 0) {
      this.auditLog.push({
        ts: new Date().toISOString(),
        hop,
        policyVersion: this.policyVersion,
        event: 'UNMAPPED_PII_REFUSED',
        leakedTypes: leakedSpans.map((s) => s.type),
      });
      const err = new Error(
        `FAIL_CLOSED_UNMAPPED_PII: Upstream ${hop} contained unmapped PII (${leakedSpans.map((s) => s.type).join(', ')}).`
      );
      err.code = 'UNMAPPED_PII_REFUSED';
      throw err;
    }

    const rehydrated = text.replace(/\[([A-Z0-9_]+_\d+)\]/g, (full) => {
      const entry = this.tokenToCiphertext.get(full);
      if (!entry) return full;
      return this.#decryptValue(entry);
    });

    return { rehydratedText: rehydrated, policyVersion: this.policyVersion };
  }

  shred() {
    if (this.sessionKey) {
      this.sessionKey.fill(0);
      this.sessionKey = null;
    }
    this.canonicalToToken.clear();
    this.tokenToCiphertext.clear();
    this.shredded = true;
  }
}

export function scopeMcpTools(allTools, cedarAllowSet, maxTools = MAX_SCOPED_MCP_TOOLS) {
  const permitted = allTools.filter((tool) => cedarAllowSet.has(tool.name));
  return permitted.slice(0, maxTools);
}
