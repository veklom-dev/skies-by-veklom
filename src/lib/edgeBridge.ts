import { EDGE_API_BASE, getOrCreateMeterKey } from '../kit/veklom-ecosystem-kit';

export function isLocalSkiesBackend(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host === '127.0.0.1' || host === 'localhost';
}

export { EDGE_API_BASE, getOrCreateMeterKey };
