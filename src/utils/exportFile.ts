import { deterministicDigestHex } from '../engine/spatialFabricEngine';

export interface ExportPayload {
  filename: string;
  content: string;
  mimeType: string;
  byteLength: number;
  sha256Preview: string;
  downloadTriggered: boolean;
}

export function computeExportMetadata(
  filename: string,
  content: string,
  mimeType: string
): Omit<ExportPayload, 'downloadTriggered'> {
  const byteLength =
    typeof TextEncoder !== 'undefined'
      ? new TextEncoder().encode(content).byteLength
      : content.length;
  const sha256Preview =
    deterministicDigestHex(`export:${filename}:${byteLength}:${content.slice(0, 256)}`) +
    deterministicDigestHex(`export-tail:${content.slice(-256)}:${content.length}`);
  return {
    filename,
    content,
    mimeType,
    byteLength,
    sha256Preview,
  };
}

/**
 * Initiates a browser file download safely (deferring URL.revokeObjectURL so Chromium/Safari
 * and sandboxed iframes finish reading the Blob) and returns full payload metadata so callers
 * can also surface an inline preview/copy drawer as a guaranteed fallback inside restricted iframes.
 */
export function triggerReliableExport(
  filename: string,
  content: string,
  mimeType: string
): ExportPayload {
  const meta = computeExportMetadata(filename, content, mimeType);
  let downloadTriggered = false;

  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    try {
      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.rel = 'noopener noreferrer';
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      downloadTriggered = true;
      // Delay revocation so the browser download manager can consume the Blob URL cleanly.
      window.setTimeout(() => {
        try {
          URL.revokeObjectURL(url);
        } catch {
          // Ignore cleanup errors on already-revoked URLs
        }
      }, 15000);
    } catch {
      downloadTriggered = false;
    }
  }

  return {
    ...meta,
    downloadTriggered,
  };
}

export async function copyTextReliably(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to textarea copy fallback inside sandboxed iframes
    }
  }

  if (typeof document !== 'undefined') {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      ta.style.top = '0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }

  return false;
}
