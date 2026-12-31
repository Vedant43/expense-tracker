import { isIP } from 'node:net';
import { getConnInfo } from '@hono/node-server/conninfo';
import type { Context } from 'hono';

export function getClientAddress(c: Context, trustedProxy?: string): string {
  const peer = getConnInfo(c).remote.address ?? '';
  if (!trustedProxy || peer !== trustedProxy) return peer;

  // A single proxy appends the address it saw after any values supplied by the visitor.
  const forwarded = c.req.header('X-Forwarded-For')?.split(',').at(-1)?.trim();
  return forwarded && isIP(forwarded) ? forwarded : peer;
}
