import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, configure, render } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, vi } from 'vitest';
import type { TestClient } from './testClient.ts';
import { App } from '../../src/web/App.tsx';

// Close the app after each test, so nothing it is still loading can update a page that is gone.
afterEach(cleanup);

// Password checks are slow on purpose, so wait longer than the usual second.
configure({ asyncUtilTimeout: 5000 });

// jsdom has no modal dialogs, so open and close them in the simplest way.
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
HTMLDialogElement.prototype.close = function () {
  this.open = false;
  this.dispatchEvent(new Event('close'));
};

/**
 * Shows the whole app at an address, as this user's browser would. Requests go
 * to the real server code and a real database, without a network.
 */
export function renderApp(client: TestClient, address = '/') {
  vi.stubGlobal('fetch', (path: string, options: RequestInit = {}) => {
    const body =
      typeof options.body === 'string' ? (JSON.parse(options.body) as unknown) : undefined;
    return client.request(options.method ?? 'GET', path, body);
  });
  window.history.replaceState(null, '', address);

  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>,
  );
  return userEvent.setup();
}
