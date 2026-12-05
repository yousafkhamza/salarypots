import { lazy, Suspense, useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ConfirmProvider } from '../components/ui/Confirm';
import { ToastProvider } from '../components/ui/Toast';
import { useSettings } from '../db/hooks';
import { AppShell, SheetLayout } from './AppShell';
import { runStartupTasks, watchDayChange } from './startup';
import { HomePage } from '../features/home/HomePage';

const Onboarding = lazy(() => import('../features/onboarding/Onboarding'));
const PotsPage = lazy(() => import('../features/pots/PotsPage'));
const PotDetailPage = lazy(() => import('../features/pots/PotDetailPage'));
const PotEditPage = lazy(() => import('../features/pots/PotEditPage'));
const ActivityPage = lazy(() => import('../features/activity/ActivityPage'));
const EditTransactionPage = lazy(() => import('../features/activity/EditTransactionPage'));
const SettingsPage = lazy(() => import('../features/settings/SettingsPage'));
const AccountsPage = lazy(() => import('../features/settings/AccountsPage'));
const SalarySettingsPage = lazy(() => import('../features/settings/SalarySettingsPage'));
const RecurringPage = lazy(() => import('../features/recurring/RecurringPage'));
const RecurringEditPage = lazy(() => import('../features/recurring/RecurringEditPage'));
const BackupPage = lazy(() => import('../features/backup/BackupPage'));
const RatesPage = lazy(() => import('../features/transfers/RatesPage'));
const InstallPage = lazy(() => import('../features/install/InstallPage'));
const QuickAddPage = lazy(() => import('../features/quickadd/QuickAddPage'));
const SalaryPage = lazy(() => import('../features/salary/SalaryPage'));
const TransferPage = lazy(() => import('../features/transfers/TransferPage'));
const ReconcilePage = lazy(() => import('../features/reconcile/ReconcilePage'));

function Splash() {
  return (
    <div className="flex min-h-dvh items-center justify-center" aria-busy="true" aria-label="Loading">
      <div className="h-10 w-10 animate-pulse rounded-2xl bg-brand-700/80" />
    </div>
  );
}

function Gate() {
  const settings = useSettings();
  const onboarded = settings?.onboarded === true;

  useEffect(() => {
    if (!onboarded) return;
    void runStartupTasks();
    return watchDayChange();
  }, [onboarded]);

  if (settings === undefined) return <Splash />;
  if (!onboarded) {
    return (
      <Suspense fallback={<Splash />}>
        <Routes>
          <Route path="*" element={<Onboarding />} />
        </Routes>
      </Suspense>
    );
  }

  return (
    <Suspense fallback={<Splash />}>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<HomePage />} />
          <Route path="pots" element={<PotsPage />} />
          <Route path="pots/:id" element={<PotDetailPage />} />
          <Route path="activity" element={<ActivityPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="settings/accounts" element={<AccountsPage />} />
          <Route path="settings/salary" element={<SalarySettingsPage />} />
          <Route path="settings/recurring" element={<RecurringPage />} />
          <Route path="settings/backup" element={<BackupPage />} />
          <Route path="settings/rates" element={<RatesPage />} />
          <Route path="settings/install" element={<InstallPage />} />
        </Route>
        <Route element={<SheetLayout />}>
          <Route path="add" element={<QuickAddPage />} />
          <Route path="salary" element={<SalaryPage />} />
          <Route path="transfer" element={<TransferPage />} />
          <Route path="reconcile/:accountId" element={<ReconcilePage />} />
          <Route path="tx/:id" element={<EditTransactionPage />} />
          <Route path="pot/new" element={<PotEditPage />} />
          <Route path="pot/:id/edit" element={<PotEditPage />} />
          <Route path="recurring/new" element={<RecurringEditPage />} />
          <Route path="recurring/:id" element={<RecurringEditPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

export function App() {
  return (
    <HashRouter>
      <ToastProvider>
        <ConfirmProvider>
          <Gate />
        </ConfirmProvider>
      </ToastProvider>
    </HashRouter>
  );
}
