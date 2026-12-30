import { Hono, type Context, type MiddlewareHandler } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { z } from 'zod';
import type { Database } from '../database/connection.ts';
import { RequestError } from '../errors.ts';
import { RateLimiter } from './rateLimiter.ts';
import { createSession, deleteSession, findSessionUser, SESSION_DAYS } from './sessions.ts';
import { findUserByPassword, normalizeUsername, type User } from './users.ts';

export type GetClientAddress = (c: Context) => string;

/** What later request handlers can read with `c.get('user')`. */
export interface SignedInEnv {
  Variables: { user: User };
}

const SESSION_COOKIE = 'session';
const MAX_ATTEMPTS = 10;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;

const signInSchema = z.object({
  username: z.string().trim().min(1).max(100),
  password: z.string().min(1).max(500),
});

export function createAuthRoutes(database: Database, getClientAddress: GetClientAddress) {
  const routes = new Hono();
  const limiter = new RateLimiter(MAX_ATTEMPTS, ATTEMPT_WINDOW_MS);

  routes.post('/sign-in', async (c) => {
    const input = signInSchema.safeParse(await c.req.json());
    if (!input.success) {
      throw new RequestError(400, 'INVALID', 'Enter your name and password.');
    }
    const { username, password } = input.data;

    const attemptKey = `${getClientAddress(c)} ${normalizeUsername(username)}`;
    if (!limiter.allow(attemptKey)) {
      const message = 'Too many attempts. Try again in 15 minutes.';
      throw new RequestError(429, 'TOO_MANY_ATTEMPTS', message);
    }

    const user = await findUserByPassword(database, username, password);
    if (!user) {
      throw new RequestError(401, 'WRONG_PASSWORD', 'That name or password is not right.');
    }
    limiter.reset(attemptKey);

    setCookie(c, SESSION_COOKIE, await createSession(database, user.id), {
      httpOnly: true,
      sameSite: 'Strict',
      secure: requiresHttps(c),
      path: '/',
      maxAge: SESSION_DAYS * 24 * 60 * 60,
    });
    return c.body(null, 204);
  });

  routes.post('/sign-out', async (c) => {
    const token = getCookie(c, SESSION_COOKIE);
    if (token) await deleteSession(database, token);
    deleteCookie(c, SESSION_COOKIE, { path: '/' });
    return c.body(null, 204);
  });

  return routes;
}

/** Stops requests without a valid session, and makes the user available to the rest. */
export function requireSignIn(database: Database): MiddlewareHandler<SignedInEnv> {
  return async (c, next) => {
    const token = getCookie(c, SESSION_COOKIE);
    const user = token ? await findSessionUser(database, token) : undefined;
    if (!user) throw new RequestError(401, 'SIGNED_OUT', 'Sign in to continue.');
    c.set('user', user);
    await next();
  };
}

/** Plain HTTP is allowed on this computer, or anywhere with ALLOW_HTTP=true for home testing. */
function requiresHttps(c: Context): boolean {
  const { hostname } = new URL(c.req.url);
  const isThisComputer = hostname === 'localhost' || hostname === '127.0.0.1';
  return !isThisComputer && process.env.ALLOW_HTTP !== 'true';
}
