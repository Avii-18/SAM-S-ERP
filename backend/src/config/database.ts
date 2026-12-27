import fs from 'fs';
import { DATA_DIR } from './env.ts';
import { db, pool, withDbErrorHandling } from '../../../src/db/index.ts';
import {
  ensureDatabaseReady,
  mapLegacyRoleToRoleRecord,
  sanitizeFk,
} from '../../../src/db/bootstrap.ts';

fs.mkdirSync(DATA_DIR, { recursive: true });

export { db, pool, withDbErrorHandling, ensureDatabaseReady, mapLegacyRoleToRoleRecord, sanitizeFk };

export function nowIso(): string {
  return new Date().toISOString();
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function toSnakeCaseKey(key: string): string {
  return key.replace(/([A-Z])/g, (m) => `_${m.toLowerCase()}`);
}

export function toSnakeRow<T extends Record<string, any>>(row: T): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(row)) {
    out[toSnakeCaseKey(k)] = v;
  }
  return out;
}

export function rowsToSnake<T extends Record<string, any>>(rows: T[]): Array<Record<string, any>> {
  return rows.map((r) => toSnakeRow(r));
}
