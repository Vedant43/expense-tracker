import { expect } from 'vitest';
import type { createApp } from '../../src/server/app.ts';
import type { ApiProblem } from '../../src/shared/api.ts';

type App = ReturnType<typeof createApp>;

/** Talks to the app the way a browser does, keeping the session cookie. */
export class TestClient {
  readonly #app: App;
  #cookie = '';

  constructor(app: App) {
    this.#app = app;
  }

  async request(
    method: string,
    path: string,
    body?: unknown,
    headers: Record<string, string> = {},
  ): Promise<Response> {
    const response = await this.#app.request(new URL(path, 'http://localhost').href, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-Hisaab': '1',
        'X-Time-Zone': 'Asia/Kolkata',
        Cookie: this.#cookie,
        ...headers,
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
    const cookie = response.headers.get('set-cookie');
    if (cookie) this.#cookie = cookie.split(';')[0]!;
    return response;
  }

  signIn(username: string, password: string): Promise<Response> {
    return this.request('POST', '/api/sign-in', { username, password });
  }

  async get<Result>(path: string): Promise<Result> {
    const response = await this.request('GET', path);
    expect(response.status).toBe(200);
    return (await response.json()) as Result;
  }

  /** Sends a request that should be refused, and returns the problem. */
  async getProblem(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<ApiProblem & { status: number }> {
    const response = await this.request(method, path, body);
    expect(response.ok).toBe(false);
    return { status: response.status, ...((await response.json()) as ApiProblem) };
  }
}
