import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { SignInPage } from './auth/SignInPage.tsx';
import { useSession } from './auth/useSession.ts';
import { EditEntryPage } from './entries/EditEntryPage.tsx';
import { NewEntryPage } from './entries/NewEntryPage.tsx';
import { RepeatEntryPage } from './entries/RepeatEntryPage.tsx';
import { HistoryPage } from './history/HistoryPage.tsx';
import { HomePage } from './home/HomePage.tsx';
import { InsightEntriesPage } from './insights/InsightEntriesPage.tsx';
import { InsightsPage } from './insights/InsightsPage.tsx';
import { AppLayout } from './layout/AppLayout.tsx';
import { LoansPage } from './loans/LoansPage.tsx';
import { PaymentPage } from './people/PaymentPage.tsx';
import { PeoplePage } from './people/PeoplePage.tsx';
import { PersonPage } from './people/PersonPage.tsx';
import { RefundPage } from './refunds/RefundPage.tsx';
import { AccountsPage } from './settings/AccountsPage.tsx';
import { CategoriesPage } from './settings/CategoriesPage.tsx';
import { CategoryPage } from './settings/CategoryPage.tsx';
import { SettingsPage } from './settings/SettingsPage.tsx';

export function App() {
  const session = useSession();

  if (session.isPending) return <main className="page">Loading…</main>;
  if (session.isError) {
    return (
      <main className="page">
        <p role="alert">{session.error.message}</p>
        <button className="button" onClick={() => void session.refetch()}>
          Try again
        </button>
      </main>
    );
  }
  if (!session.data) return <SignInPage />;

  return (
    <BrowserRouter>
      <Routes>
        <Route path="new/:type" element={<NewEntryPage />} />
        <Route path="entries/:type/:id" element={<EditEntryPage />} />
        <Route path="entries/:type/:id/repeat" element={<RepeatEntryPage />} />
        <Route path="entries/:type/:id/refund" element={<RefundPage />} />
        <Route path="people/:id/pay" element={<PaymentPage />} />
        <Route element={<AppLayout />}>
          <Route index element={<HomePage />} />
          <Route path="history" element={<HistoryPage />} />
          <Route path="people" element={<PeoplePage />} />
          <Route path="people/:id" element={<PersonPage />} />
          <Route path="insights" element={<InsightsPage />} />
          <Route path="insights/entries" element={<InsightEntriesPage />} />
          <Route path="loans" element={<LoansPage />} />
          <Route path="settings/accounts" element={<AccountsPage />} />
          <Route path="settings/categories/:kind" element={<CategoriesPage />} />
          <Route path="settings/category/:id" element={<CategoryPage />} />
          <Route path="settings" element={<SettingsPage username={session.data.username} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
