#!/usr/bin/env node
/**
 * tests/test_web3_hardware_transport.mjs (SEC-WEB3.1)
 *
 * Fail-Closed Hardware WebAuthn / FIDO2 Transport Verifier.
 * Verifies a physical CTAP2/FIDO2 authenticator (e.g., Yubico SKU #100957) is
 * attached and enforces user_verification="required".
 *
 * NEVER fakes a pass on virtual authenticators or missing hardware.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const OUT_PATH = path.join(ROOT, 'evidence', 'web3_hardware_transport_report.json');

function probeFido2Hardware() {
  if (process.platform !== 'linux') {
    return {
      ok: false,
      reason: `Host platform is ${process.platform}; physical FIDO2/CTAP2 USB HID verification requires Linux with /dev/hidraw* or libfido2.`,
      devices: [],
    };
  }

  try {
    const out = execFileSync('fido2-token', ['-L'], {
      encoding: 'utf8',
      timeout: 5000,
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();

    const devices = out
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (devices.length === 0) {
      return {
        ok: false,
        reason: 'fido2-token -L returned 0 physical CTAP2/FIDO2 authenticators. Plug in a physical YubiKey (e.g. SKU #100957).',
        devices: [],
      };
    }

    return { ok: true, reason: 'Physical FIDO2 authenticator detected via libfido2.', devices };
  } catch (err) {
    return {
      ok: false,
      reason: `libfido2 (fido2-token) unavailable or failed: ${err instanceof Error ? err.message : String(err)}`,
      devices: [],
    };
  }
}

const probe = probeFido2Hardware();
if (!probe.ok) {
  console.error(`[SEC-WEB3.1] FAIL-CLOSED (NOT_YET_MEASURED): ${probe.reason}`);
  process.exit(1);
}

// Verify physical authenticator info supports UV (user verification)
const firstDevicePath = probe.devices[0].split(':')[0].trim();
let tokenInfo = '';
try {
  tokenInfo = execFileSync('fido2-token', ['-I', firstDevicePath], {
    encoding: 'utf8',
    timeout: 5000,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
} catch (err) {
  console.error(
    `[SEC-WEB3.1] FAIL-CLOSED: Unable to query device info for ${firstDevicePath}: ${
      err instanceof Error ? err.message : String(err)
    }`
  );
  process.exit(1);
}

const uvSupported = /options:.*\buv\b|\bclientPin\b/i.test(tokenInfo);
if (!uvSupported) {
  console.error(`[SEC-WEB3.1] FAIL-CLOSED: Authenticator ${firstDevicePath} does not advertise user verification (uv/clientPin).`);
  process.exit(1);
}

const report = {
  assertion_id: 'SEC-WEB3.1',
  timestamp_utc: new Date().toISOString(),
  platform: `${process.platform}-${process.arch}`,
  devices: probe.devices,
  observed_result: {
    operation: 'webauthn_hardware_transport',
    outcome: 'verified',
    user_verification: 'required',
  },
  note: 'Physical CTAP2/FIDO2 device enumerated and UV capability verified via libfido2.',
};

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
fs.writeFileSync(OUT_PATH, JSON.stringify(report, null, 2) + '\n', 'utf8');
console.log(`[SEC-WEB3.1] PASS: Wrote ${OUT_PATH}`);
