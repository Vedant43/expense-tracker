import type { MiddlewareHandler } from 'hono';
import { RequestError } from './errors.ts';

/** What later request handlers can read with `c.get('localNow')`. */
export interface LocalTimeEnv {
  Variables: { localNow: string };
}

/** The user's own clock time, so "today" and "this month" are theirs, not the server's. */
export const readLocalTime: MiddlewareHandler<LocalTimeEnv> = async (c, next) => {
  c.set('localNow', getLocalTime(c.req.header('X-Time-Zone')));
  await next();
};

/** Returns "YYYY-MM-DDTHH:MM:SS". */
function getLocalTime(timeZone: string | undefined): string {
  if (timeZone) {
    try {
      // Swedish dates are already written as "YYYY-MM-DD HH:MM:SS".
      return new Date().toLocaleString('sv-SE', { timeZone }).replace(' ', 'T');
    } catch {
      // An unknown time zone is reported below.
    }
  }
  throw new RequestError(400, 'BAD_TIME_ZONE', "The device's time zone is missing or unknown.");
}
