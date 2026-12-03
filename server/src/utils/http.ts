import type { Request } from 'express';
import { Types } from 'mongoose';

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export const badRequest = (message: string, details?: unknown) => new HttpError(400, message, details);
export const unauthorized = (message = 'Authentication required') => new HttpError(401, message);
export const notFound = (entity = 'Resource') => new HttpError(404, `${entity} not found`);
export const conflict = (message: string) => new HttpError(409, message);

/** Returns the authenticated user's id. Only call behind requireAuth. */
export function uid(req: Request): string {
  if (!req.userId) throw unauthorized();
  return req.userId;
}

export function assertObjectId(id: unknown, entity = 'Resource'): string {
  if (typeof id !== 'string' || !Types.ObjectId.isValid(id)) throw notFound(entity);
  return id;
}

export function qStr(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined;
}

export function qInt(value: unknown, fallback: number, max = 500): number {
  const n = typeof value === 'string' ? Number.parseInt(value, 10) : Number.NaN;
  if (Number.isNaN(n) || n < 1) return fallback;
  return Math.min(n, max);
}

export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function toCsv(headers: string[], rows: (string | number | null | undefined)[][]): string {
  const esc = (v: string | number | null | undefined) => {
    const s = v === null || v === undefined ? '' : String(v);
    // Guard against CSV formula injection when opened in spreadsheet apps
    const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
    return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  return [headers, ...rows].map((r) => r.map(esc).join(',')).join('\r\n');
}
