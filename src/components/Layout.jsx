import { useEffect, useState } from 'react';
import {
  CalendarDays,
  Flame,
  LayoutDashboard,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Settings2,
  Sun,
  Target,
  WalletCards,
  WifiOff,
} from 'lucide-react';
import { STORAGE_KEYS } from '../lib/constants';
import { readPreference, writePreference } from '../lib/storage';
import { useApp } from '../state/AppContext';

export const NAV_ITEMS = [
  { id: 'today', label: 'Today', icon: LayoutDashboard },
  { id: 'goals', label: 'Goals', icon: Target },
  { id: 'planner', label: 'Planner', icon: CalendarDays },
  { id: 'habits', label: 'Habits', icon: Flame },
  { id: 'money', label: 'Money', icon: WalletCards },
  { id: 'settings', label: 'Settings', icon: Settings2 },
];

const MOBILE_ITEMS = NAV_ITEMS.slice(0, 5);

function useOnlineStatus() {
  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);
  return online;
}

function getInitialCollapsed() {
  const saved = readPreference(STORAGE_KEYS.sidebar);
  if (saved === '1') return true;
  if (saved === '0') return false;
  return typeof window !== 'undefined' ? window.innerWidth < 1100 : false;
}

function Brand({ compact = false }) {
  return (
    <div className={`flex items-center gap-3 ${compact ? 'justify-center' : 'min-w-0'}`}>
      <span
        aria-hidden="true"
        className="grid h-11 w-11 flex-none -rotate-3 place-items-center rounded-2xl border-2 border-line bg-sun text-lg font-extrabold tracking-[-0.06em] text-on-accent shadow-pop-sm"
      >
        27
      </span>
      {!compact ? (
        <span className="min-w-0">
          <span className="block text-[1.35rem] font-extrabold leading-none tracking-[-0.035em]">
            Daymark
          </span>
          <span className="mt-1 block text-[11px] font-semibold text-soft">
            Make 2027 count.
          </span>
        </span>
      ) : null}
    </div>
  );
}

export default function AppShell({ page, setPage, children }) {
  const { theme, toggleTheme } = useApp();
  const [collapsed, setCollapsed] = useState(getInitialCollapsed);
  const online = useOnlineStatus();
  const nextTheme = theme === 'dark' ? 'light' : 'dark';
  const ThemeIcon = theme === 'dark' ? Sun : Moon;

  const toggleCollapsed = () => {
    setCollapsed((current) => {
      const next = !current;
      writePreference(STORAGE_KEYS.sidebar, next ? '1' : '0');
      return next;
    });
  };

  return (
    <div style={{ '--sidebar-w': collapsed ? '88px' : '272px' }}>
      <a
        href="#main-content"
        className="sr-only z-[120] rounded-full border-2 border-line bg-sun px-4 py-2 font-bold text-on-accent focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>

      <aside
        className="fixed inset-y-0 left-0 z-40 hidden flex-col border-r-2 border-line bg-surface transition-[width] duration-300 ease-out md:flex"
        style={{ width: 'var(--sidebar-w)' }}
      >
        <div
          className={`flex items-center border-b-2 border-line ${
            collapsed ? 'flex-col gap-3 px-3 py-4' : 'justify-between gap-3 px-4 py-4'
          }`}
        >
          <Brand compact={collapsed} />
          <button
            type="button"
            className="icon-btn icon-btn-bordered h-9 w-9"
            onClick={toggleCollapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <PanelLeftOpen size={18} strokeWidth={2.4} />
            ) : (
              <PanelLeftClose size={18} strokeWidth={2.4} />
            )}
          </button>
        </div>

        <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-3 py-4">
          <ul className="space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = page === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setPage(item.id)}
                    aria-current={active ? 'page' : undefined}
                    title={collapsed ? item.label : undefined}
                    className={`flex w-full items-center gap-3 rounded-2xl border-2 px-3 py-2.5 text-left text-[0.95rem] font-bold transition ${
                      collapsed ? 'justify-center px-0' : ''
                    } ${
                      active
                        ? 'border-line bg-sun text-on-accent shadow-pop-sm'
                        : 'border-transparent text-soft hover:border-line hover:bg-surface-2 hover:text-ink'
                    }`}
                  >
                    <Icon size={20} strokeWidth={active ? 2.6 : 2.2} aria-hidden="true" />
                    <span className={collapsed ? 'sr-only' : ''}>{item.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="border-t-2 border-line p-3">
          {!collapsed ? (
            <div className="mb-3 rounded-2xl border-2 border-line bg-grape px-3.5 py-3 text-on-accent shadow-pop-sm">
              <p className="text-sm font-extrabold leading-tight">One day at a time.</p>
              <p className="mt-0.5 text-xs font-semibold opacity-80">
                Small steps add up to a bright year.
              </p>
            </div>
          ) : null}
          <div className={`flex items-center gap-2 ${collapsed ? 'justify-center' : 'justify-between'}`}>
            {!collapsed ? (
              <div className="min-w-0">
                <p className="text-xs font-extrabold">Appearance</p>
                <p className="text-[11px] font-semibold text-soft">
                  {theme === 'dark' ? 'Night mode' : 'Daylight mode'}
                </p>
              </div>
            ) : null}
            <button
              type="button"
              className="icon-btn icon-btn-bordered"
              onClick={toggleTheme}
              aria-label={`Switch to ${nextTheme} mode`}
              title={`Switch to ${nextTheme} mode`}
            >
              <ThemeIcon size={18} strokeWidth={2.4} />
            </button>
          </div>
        </div>
      </aside>

      <header className="sticky top-0 z-40 flex h-[60px] items-center justify-between border-b-2 border-line bg-bg px-4 md:hidden">
        <button
          type="button"
          onClick={() => setPage('today')}
          className="rounded-2xl text-left"
          aria-label="Daymark — go to Today"
        >
          <Brand />
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="icon-btn icon-btn-bordered"
            onClick={toggleTheme}
            aria-label={`Switch to ${nextTheme} mode`}
            title={`Switch to ${nextTheme} mode`}
          >
            <ThemeIcon size={18} strokeWidth={2.4} />
          </button>
          <button
            type="button"
            className={`icon-btn icon-btn-bordered ${
              page === 'settings' ? 'bg-sun text-on-accent' : ''
            }`}
            onClick={() => setPage('settings')}
            aria-label="Open settings"
            aria-current={page === 'settings' ? 'page' : undefined}
            title="Settings"
          >
            <Settings2 size={18} strokeWidth={2.4} />
          </button>
        </div>
      </header>

      <div className="min-h-screen transition-[padding] duration-300 ease-out md:pl-[var(--sidebar-w)]">
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1360px] px-4 pb-28 pt-5 outline-none sm:px-6 sm:pt-7 md:px-8 md:pb-12 md:pt-8 lg:px-10 lg:pt-10"
        >
          {!online ? (
            <div
              role="status"
              className="mb-5 flex items-center gap-2 rounded-2xl border-2 border-line bg-sun px-4 py-2.5 text-sm font-bold text-on-accent shadow-pop-sm"
            >
              <WifiOff size={17} strokeWidth={2.5} aria-hidden="true" />
              You’re offline. Daymark still works and saves changes on this device.
            </div>
          ) : null}
          {children}
        </main>
      </div>

      <nav
        aria-label="Mobile navigation"
        className="pb-safe fixed inset-x-0 bottom-0 z-50 border-t-2 border-line bg-surface px-2 pt-2 md:hidden"
      >
        <ul className="grid grid-cols-5 gap-1">
          {MOBILE_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = page === item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setPage(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-[52px] w-full flex-col items-center justify-center gap-0.5 rounded-2xl border-2 px-1 py-1 text-[10.5px] font-extrabold leading-none transition ${
                    active
                      ? 'border-line bg-sun text-on-accent shadow-pop-sm'
                      : 'border-transparent text-soft hover:bg-surface-2 hover:text-ink'
                  }`}
                >
                  <Icon size={19} strokeWidth={active ? 2.7 : 2.2} aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
