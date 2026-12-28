/**
 * Shared hardened HTTP/Express boilerplate for standalone Skies services
 * (:3001 MCP & PII Proxy, :8092 skiesd / Locker Phycer, :8081 Telemetry Collector).
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';

export function createHardenedServiceApp(serviceName: string): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '256kb' }));

  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.parse.failed') {
      res.status(400).json({ error: 'MALFORMED_JSON', service: serviceName, consequenceDeltaCad: 0 });
      return;
    }
    next(err);
  });

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    res.setHeader('X-Skies-AI-Training-Consent', 'opt-out');
    res.setHeader('X-Skies-Service', serviceName);
    next();
  });

  return app;
}

export function sendServiceJson(
  res: Response,
  status: number,
  t0: bigint,
  payload: Record<string, unknown>
): void {
  const body = JSON.stringify(payload);
  const sha256 = crypto.createHash('sha256').update(body, 'utf8').digest('hex');
  const elapsedNs = Number(process.hrtime.bigint() - t0);
  const measuredMs = (elapsedNs / 1_000_000).toFixed(3);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Response-Sha256', sha256);
  res.setHeader('X-Measured-Server-Ms', measuredMs);
  res.status(status).send(body);
}

export function readJsonState<T>(relPath: string, fallback: T): T {
  const abs = path.resolve(process.cwd(), '.skies-state', relPath);
  try {
    if (fs.existsSync(abs)) {
      return JSON.parse(fs.readFileSync(abs, 'utf8')) as T;
    }
  } catch {
    // ignore corrupt state and return fallback
  }
  return fallback;
}

export function writeJsonState<T>(relPath: string, data: T): void {
  const abs = path.resolve(process.cwd(), '.skies-state', relPath);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, JSON.stringify(data, null, 2) + '\n', 'utf8');
}
