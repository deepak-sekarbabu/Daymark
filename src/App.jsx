import { lazy, Suspense, useEffect, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import AppShell from './components/Layout';
import ErrorBoundary from './components/ErrorBoundary';
import ToastHost from './components/ToastHost';

const Today = lazy(() => import('./pages/Today'));
const Goals = lazy(() => import('./pages/Goals'));
const Planner = lazy(() => import('./pages/Planner'));
const Habits = lazy(() => import('./pages/Habits'));
const Expenses = lazy(() => import('./pages/Expenses'));
const Settings = lazy(() => import('./pages/Settings'));

const PAGES = {
  today: Today,
  goals: Goals,
  planner: Planner,
  habits: Habits,
  money: Expenses,
  settings: Settings,
};

function PageLoader() {
  return (
    <div className="flex min-h-[55vh] flex-col items-center justify-center gap-3 text-soft" role="status">
      <div
        className="h-10 w-10 animate-spin rounded-full border-[3px] border-line border-t-sun"
        aria-hidden="true"
      />
      <span className="text-sm font-bold">Opening your page…</span>
    </div>
  );
}

export default function App() {
  const [page, setPage] = useState('today');
  const Page = PAGES[page] ?? Today;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page]);

  return (
    <MotionConfig reducedMotion="user">
      <AppShell page={page} setPage={setPage}>
        <ErrorBoundary key={page}>
          <Suspense fallback={<PageLoader />}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={page}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
              >
                <Page onNavigate={setPage} />
              </motion.div>
            </AnimatePresence>
          </Suspense>
        </ErrorBoundary>
      </AppShell>
      <ToastHost />
    </MotionConfig>
  );
}
