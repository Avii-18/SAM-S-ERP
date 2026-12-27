import express from 'express';
import { ENV } from '../config/env.ts';

function parseAllowedOrigins(): string[] {
  const raw = [ENV.CORS_ORIGIN, ENV.APP_URL]
    .filter((v) => v && v !== 'MY_APP_URL')
    .join(',');
  return raw
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

export const corsMiddleware: express.RequestHandler = (req, res, next) => {
  const origin = req.headers.origin;
  const allowedOrigins = parseAllowedOrigins();

  if (origin) {
    const normalizedOrigin = origin.replace(/\/+$/, '');
    const isWildcard = allowedOrigins.includes('*');
    const isAllowed =
      isWildcard ||
      allowedOrigins.includes(normalizedOrigin) ||
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(normalizedOrigin);

    if (isAllowed) {
      res.setHeader('Access-Control-Allow-Origin', isWildcard ? '*' : origin);
      res.setHeader('Vary', 'Origin');
      if (!isWildcard) {
        res.setHeader('Access-Control-Allow-Credentials', 'true');
      }
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
    }
  }

  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  return next();
};
