import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ApiError } from './api/client.ts';
import { App } from './App.tsx';
import { applySavedTheme } from './theme/useTheme.ts';
import '@fontsource-variable/familjen-grotesk';
import './styles/theme.css';
import './styles/base.css';
import './styles/forms.css';
import './styles/entryForm.css';
import './styles/split.css';
import './styles/people.css';
import './styles/layout.css';
import './styles/overview.css';
import './styles/history.css';
import './styles/insights.css';
import './styles/settings.css';

/** Trying again helps with a lost connection, not with a request that was refused. */
function shouldRetry(failures: number, error: Error): boolean {
  const wasRefused = error instanceof ApiError && error.status >= 400 && error.status < 500;
  return !wasRefused && failures < 2;
}

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: shouldRetry } } });

applySavedTheme();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
);
