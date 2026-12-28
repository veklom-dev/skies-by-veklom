/**
 * Skies by Veklom — Default-Deny Zero-Tracker Outbound Network Firewall
 *
 * Instead of maintaining a brittle blocklist of 3,574+ ad/tracker/C2 domains,
 * enforces a strict default-deny outbound allowlist (loopback + explicit
 * approved HTTPS APIs), automatically blocking all ad networks, telemetry
 * beacons, and C2 hosts at both the Node.js control plane and Electron session layer.
 */

export const DEFAULT_ALLOWED_OUTBOUND_HOSTS = [
  '127.0.0.1',
  'localhost',
  '::1',
  'generativelanguage.googleapis.com',
  'api.stripe.com',
] as const;

export const ELECTRON_HARDENING_BASELINE = {
  sandbox: true,
  contextIsolation: true,
  nodeIntegration: false,
  webviewTag: false,
  allowRunningInsecureContent: false,
  permissionRequestPolicy: 'DEFAULT_DENY' as const,
  navigationPolicy: 'LOOPBACK_LOCKED' as const,
  externalLinkProtocol: 'https:' as const,
};

export interface OutboundFirewallDecision {
  allowed: boolean;
  url: string;
  hostname: string | null;
  protocol: string | null;
  reason: string;
  consequenceDeltaCad: 0;
}

export function isLoopbackHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return h === '127.0.0.1' || h === 'localhost' || h === '::1' || h === '[::1]';
}

export function evaluateOutboundUrl(
  rawUrl: string,
  allowedHosts: readonly string[] = DEFAULT_ALLOWED_OUTBOUND_HOSTS
): OutboundFirewallDecision {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return {
      allowed: false,
      url: rawUrl,
      hostname: null,
      protocol: null,
      reason: 'DENY_INVALID_URL',
      consequenceDeltaCad: 0,
    };
  }

  const host = parsed.hostname.toLowerCase();
  const proto = parsed.protocol.toLowerCase();

  // Internal browser/electron schemes for local UI bundles
  if (proto === 'devtools:' || proto === 'data:' || proto === 'blob:') {
    return {
      allowed: true,
      url: rawUrl,
      hostname: host,
      protocol: proto,
      reason: 'ALLOW_LOCAL_RENDERER_SCHEME',
      consequenceDeltaCad: 0,
    };
  }

  const allowSet = new Set(allowedHosts.map((h) => h.toLowerCase()));
  if (!allowSet.has(host)) {
    return {
      allowed: false,
      url: rawUrl,
      hostname: host,
      protocol: proto,
      reason: `DENY_DEFAULT_OUTBOUND_FIREWALL: Host "${host}" is not on the sovereign allowlist.`,
      consequenceDeltaCad: 0,
    };
  }

  if (!isLoopbackHost(host) && proto !== 'https:') {
    return {
      allowed: false,
      url: rawUrl,
      hostname: host,
      protocol: proto,
      reason: `DENY_INSECURE_PROTOCOL: Non-loopback host "${host}" requires https: (got ${proto}).`,
      consequenceDeltaCad: 0,
    };
  }

  if (isLoopbackHost(host) && proto !== 'http:' && proto !== 'https:' && proto !== 'ws:' && proto !== 'wss:') {
    return {
      allowed: false,
      url: rawUrl,
      hostname: host,
      protocol: proto,
      reason: `DENY_UNSUPPORTED_LOOPBACK_PROTOCOL: ${proto}`,
      consequenceDeltaCad: 0,
    };
  }

  return {
    allowed: true,
    url: rawUrl,
    hostname: host,
    protocol: proto,
    reason: isLoopbackHost(host) ? 'ALLOW_LOOPBACK_FABRIC' : 'ALLOW_EXPLICIT_HTTPS_ALLOWLIST',
    consequenceDeltaCad: 0,
  };
}

export function evaluateNavigationUrl(rawUrl: string): OutboundFirewallDecision {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    const proto = parsed.protocol.toLowerCase();
    if (isLoopbackHost(host) && (proto === 'http:' || proto === 'https:')) {
      return {
        allowed: true,
        url: rawUrl,
        hostname: host,
        protocol: proto,
        reason: 'ALLOW_LOOPBACK_NAVIGATION',
        consequenceDeltaCad: 0,
      };
    }
    return {
      allowed: false,
      url: rawUrl,
      hostname: host,
      protocol: proto,
      reason: `DENY_WILL_NAVIGATE_NON_LOOPBACK: Navigation locked to loopback (blocked "${host}").`,
      consequenceDeltaCad: 0,
    };
  } catch {
    return {
      allowed: false,
      url: rawUrl,
      hostname: null,
      protocol: null,
      reason: 'DENY_INVALID_NAVIGATION_URL',
      consequenceDeltaCad: 0,
    };
  }
}

export function evaluateExternalLinkUrl(rawUrl: string): OutboundFirewallDecision {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol.toLowerCase() !== 'https:') {
      return {
        allowed: false,
        url: rawUrl,
        hostname: parsed.hostname.toLowerCase(),
        protocol: parsed.protocol.toLowerCase(),
        reason: `DENY_EXTERNAL_LINK_NON_HTTPS: External links require https: (got ${parsed.protocol}).`,
        consequenceDeltaCad: 0,
      };
    }
    return {
      allowed: true,
      url: rawUrl,
      hostname: parsed.hostname.toLowerCase(),
      protocol: 'https:',
      reason: 'ALLOW_HTTPS_EXTERNAL_LINK',
      consequenceDeltaCad: 0,
    };
  } catch {
    return {
      allowed: false,
      url: rawUrl,
      hostname: null,
      protocol: null,
      reason: 'DENY_INVALID_EXTERNAL_URL',
      consequenceDeltaCad: 0,
    };
  }
}
