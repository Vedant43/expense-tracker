import { z } from 'zod';
import { ENTRY_TYPES } from '../shared/api.ts';
import { notFound, RequestError } from './errors.ts';

export const monthSchema = z.string().regex(/^(19|20|21)\d{2}-(0[1-9]|1[0-2])$/);
export const entryTypeSchema = z.enum(ENTRY_TYPES);
export const historyTypeSchema = z.enum([...ENTRY_TYPES, 'payment']);
export const idSchema = z.uuid();
export const versionSchema = z.coerce.number<string | undefined>().int().min(1);

export const MAX_AMOUNT = 1_000_000_000_000;
export const amountSchema = z
  .int('Enter whole rupees.')
  .min(1, 'Enter an amount of at least ₹1.')
  .max(MAX_AMOUNT, 'This amount is too large.');

/** Local clock time, "YYYY-MM-DDTHH:MM:SS". */
export const happenedAtSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/, 'Enter a valid date and time.')
  .refine(isRealTime, 'Enter a valid date and time.');

function isRealTime(value: string): boolean {
  const parsed = new Date(`${value}Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

/** Device clocks are never perfectly in step with the server. */
const CLOCK_TOLERANCE_MINUTES = 5;

/** `localNow` is the user's own clock time. */
export function refuseFuture(happenedAt: string, localNow: string): void {
  const latest = new Date(`${localNow}Z`).getTime() + CLOCK_TOLERANCE_MINUTES * 60_000;
  if (new Date(`${happenedAt}Z`).getTime() <= latest) return;
  throw new RequestError(400, 'FUTURE_DATE', 'The date cannot be in the future.', 'happenedAt');
}

/** Reads what a form sent. The first problem names its field. */
export function readBody<Value>(schema: z.ZodType<Value>, input: unknown): Value {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const issue = result.error.issues[0]!;
  throw new RequestError(400, 'INVALID', issue.message, String(issue.path[0] ?? ''));
}

/** Reads a value from the address. A bad address is reported as "not found". */
export function readValue<Value>(schema: z.ZodType<Value>, value: unknown): Value {
  const result = schema.safeParse(value);
  if (!result.success) throw notFound();
  return result.data;
}
