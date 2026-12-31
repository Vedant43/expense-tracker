import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/server/app.ts';
import { RateLimiter } from '../../src/server/auth/rateLimiter.ts';
import { createUser, resetPassword } from '../../src/server/auth/users.ts';
import { getClientAddress } from '../../src/server/clientAddress.ts';
import type { Database } from '../../src/server/database/connection.ts';
import { migrate } from '../../src/server/database/migrate.ts';
import { TestClient } from '../support/testClient.ts';
import { openTestDatabase } from '../support/testDatabase.ts';

const PASSWORD = 'a long password';
let database: Database;
let app: ReturnType<typeof createApp>;

beforeAll(async () => {
  database = await openTestDatabase();
  await migrate(database);
  await createUser(database, 'Vedant', PASSWORD);
  app = createApp({ database });
}, 30_000);
afterAll(() => database.close());

describe('signing in', () => {
  it('limits each visitor behind the proxy even when they change earlier forwarded addresses', async () => {
    const proxy = '127.0.0.1';
    const behindProxy = createApp({
      database,
      getClientAddress: (c) => getClientAddress(c, proxy),
    });
    const signIn = (remoteAddress: string, forwarded: string) =>
      behindProxy.request(
        '/api/sign-in',
        {
          method: 'POST',
          headers: { 'X-Hisaab': '1', 'X-Forwarded-For': forwarded },
          body: JSON.stringify({ username: 'vedant', password: 'wrong' }),
        },
        { incoming: { socket: { remoteAddress } } },
      );

    for (let attempt = 1; attempt <= 10; attempt++) {
      const response = await signIn(proxy, `192.0.2.${attempt}, 203.0.113.1`);
      expect(response.status).toBe(401);
    }
    expect((await signIn(proxy, '203.0.113.1')).status).toBe(429);
    expect((await signIn(proxy, '2001:db8::1')).status).toBe(401);
    expect((await signIn('203.0.113.1', '203.0.113.2')).status).toBe(429);
  });

  it('sets a cookie that scripts cannot read', async () => {
    const client = new TestClient(app);
    const response = await client.signIn(' VEDANT ', PASSWORD);
    expect(response.status).toBe(204);
    expect(response.headers.get('set-cookie')).toMatch(/HttpOnly; SameSite=Strict$/);
    expect(await client.get('/api/me')).toEqual({ username: 'vedant' });
  });

  it('requires HTTPS for the cookie away from this computer', async () => {
    const response = await app.request('http://hisaab.example/api/sign-in', {
      method: 'POST',
      headers: { 'X-Hisaab': '1' },
      body: JSON.stringify({ username: 'vedant', password: PASSWORD }),
    });
    expect(response.headers.get('set-cookie')).toContain('Secure');
  });

  it('gives the same answer for a wrong password and an unknown name', async () => {
    const client = new TestClient(app);
    const wrongPassword = await client.getProblem('POST', '/api/sign-in', {
      username: 'vedant',
      password: 'wrong',
    });
    const unknownName = await client.getProblem('POST', '/api/sign-in', {
      username: 'nobody',
      password: 'wrong',
    });
    expect(wrongPassword).toMatchObject({ status: 401, code: 'WRONG_PASSWORD' });
    expect(unknownName).toEqual(wrongPassword);
  });
});

describe('sessions', () => {
  it('end on sign-out, on that device only', async () => {
    const [phone, laptop] = [new TestClient(app), new TestClient(app)];
    await phone.signIn('vedant', PASSWORD);
    await laptop.signIn('vedant', PASSWORD);
    await phone.request('POST', '/api/sign-out');
    expect(await phone.getProblem('GET', '/api/me')).toMatchObject({ code: 'SIGNED_OUT' });
    expect(await laptop.get('/api/me')).toEqual({ username: 'vedant' });
  });

  it('all end when the password is reset', async () => {
    await createUser(database, 'temporary', PASSWORD);
    const client = new TestClient(app);
    await client.signIn('temporary', PASSWORD);
    expect(await resetPassword(database, 'temporary', 'another password')).toBe(true);
    expect(await client.getProblem('GET', '/api/me')).toMatchObject({ code: 'SIGNED_OUT' });
    expect(await resetPassword(database, 'nobody', 'another password')).toBe(false);
  });
});

it('refuses requests sent by other websites', async () => {
  const client = new TestClient(app);
  const response = await client.request('POST', '/api/sign-out', undefined, { 'X-Hisaab': '' });
  expect(response.status).toBe(403);
});

it('limits attempts for each key until the window ends', () => {
  const limiter = new RateLimiter(2, 1000);
  expect(limiter.allow('vedant', 0)).toBe(true);
  expect(limiter.allow('vedant', 0)).toBe(true);
  expect(limiter.allow('vedant', 0)).toBe(false);
  expect(limiter.allow('someone else', 0)).toBe(true);
  expect(limiter.allow('vedant', 1000)).toBe(true);
});
