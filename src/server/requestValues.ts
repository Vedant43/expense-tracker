import { z } from 'zod';
import { ENTRY_TYPES } from '../shared/api.ts';
import { notFound } from './errors.ts';

export const monthSchema = z.string().regex(/^(19|20|21)\d{2}-(0[1-9]|1[0-2])$/);
export const entryTypeSchema = z.enum(ENTRY_TYPES);
export const idSchema = z.uuid();
export const versionSchema = z.coerce.number<string | undefined>().int().min(1);

/** Reads a value from the address. A bad address is reported as "not found". */
export function readValue<Value>(schema: z.ZodType<Value>, value: unknown): Value {
  const result = schema.safeParse(value);
  if (!result.success) throw notFound();
  return result.data;
}
