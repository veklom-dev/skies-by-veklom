/**
 * Skies by Veklom — Electron Session-Layer Zero-Tracker Firewall & Hardening
 *
 * Drop-in module for Electron main process:
 *   - Default-deny outbound allowlist (127.0.0.1, localhost, ::1,
 *     generativelanguage.googleapis.com, api.stripe.com)
 *   - Renderer sandbox: true, webviewTag: false, allowRunningInsecureContent: false
 *   - Default-deny setPermissionRequestHandler
 *   - Loopback-locked will-navigate & https:-only external links
 */

const DEFAULT_ALLOWED_HOSTS = new Set([
  '127.0.0.1',
  'localhost',
  '::1',
  'generativelanguage.googleapis.com',
  'api.stripe.com',
]);

export const HARDENED_BROWSER_WINDOW_PREFERENCES = {
  sandbox: true,
  contextIsolation: true,
  nodeIntegration: false,
  webviewTag: false,
  allowRunningInsecureContent: false,
};

function isLoopback(host) {
  return host === '127.0.0.1' || host === 'localhost' || host === '::1' || host === '[::1]';
}

export function installZeroTrackerNetworkFirewall(electronSession, { allowedHosts } = {}) {
  const allowSet = allowedHosts
    ? new Set(allowedHosts.map((h) => String(h).toLowerCase()))
    : DEFAULT_ALLOWED_HOSTS;

  electronSession.webRequest.onBeforeRequest((details, callback) => {
    try {
      const parsed = new URL(details.url);
      const proto = parsed.protocol.toLowerCase();
      const host = parsed.hostname.toLowerCase();

      if (proto === 'devtools:' || proto === 'data:' || proto === 'blob:') {
        callback({ cancel: false });
        return;
      }

      if (!allowSet.has(host)) {
        callback({ cancel: true });
        return;
      }

      if (!isLoopback(host) && proto !== 'https:') {
        callback({ cancel: true });
        return;
      }

      callback({ cancel: false });
    } catch {
      callback({ cancel: true });
    }
  });

  // Default-deny all browser permission requests (camera, mic, geolocation, notifications, etc.)
  electronSession.setPermissionRequestHandler((_webContents, _permission, callback) => {
    callback(false);
  });
}

export function hardenWebContents(webContents, openExternalFn) {
  // Loopback-locked navigation
  webContents.on('will-navigate', (event, navigationUrl) => {
    try {
      const parsed = new URL(navigationUrl);
      if (!isLoopback(parsed.hostname.toLowerCase())) {
        event.preventDefault();
      }
    } catch {
      event.preventDefault();
    }
  });

  // https:-only external links
  webContents.setWindowOpenHandler(({ url }) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol.toLowerCase() === 'https:' && typeof openExternalFn === 'function') {
        void openExternalFn(url);
      }
    } catch {
      // deny invalid URLs
    }
    return { action: 'deny' };
  });
}
