import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { DATA_DIR, ENV } from '../config/env.ts';

export function hashPassword(password: string, existingSalt?: string): { salt: string; hash: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

export function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  try {
    const candidate = crypto.scryptSync(password, salt, 64);
    const stored = Buffer.from(storedHash, 'hex');
    if (candidate.length !== stored.length) return false;
    return crypto.timingSafeEqual(candidate, stored);
  } catch {
    return false;
  }
}

export function resolveJwtSecret(): string {
  if (ENV.SAMS_AUTH_SECRET) {
    return ENV.SAMS_AUTH_SECRET;
  }
  const secretFile = path.join(DATA_DIR, '.sams_auth_secret');
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (fs.existsSync(secretFile)) {
      const existing = fs.readFileSync(secretFile, 'utf-8').trim();
      if (existing.length >= 32) return existing;
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(secretFile, generated, { encoding: 'utf-8', mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

const OAUTH_STATE_SECRET = ENV.SAMS_AUTH_SECRET || crypto.randomBytes(32).toString('hex');

export function signOAuthState(): string {
  const payload = Buffer.from(
    JSON.stringify({ nonce: crypto.randomBytes(12).toString('hex'), exp: Date.now() + 1000 * 60 * 10 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', OAUTH_STATE_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyOAuthState(state: string): boolean {
  try {
    const [payload, sig] = state.split('.');
    if (!payload || !sig) return false;
    const expected = crypto.createHmac('sha256', OAUTH_STATE_SECRET).update(payload).digest('base64url');
    if (sig.length !== expected.length) return false;
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return false;
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as { exp: number };
    return Boolean(decoded.exp && decoded.exp >= Date.now());
  } catch {
    return false;
  }
}

export function getClientIp(req: express.Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}
