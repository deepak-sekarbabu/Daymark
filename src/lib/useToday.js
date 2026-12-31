import { useEffect, useState } from 'react';
import { todayISO } from './dates';

/** Keeps "today" fresh if the app stays open across midnight or returns from the background. */
export function useToday() {
  const [today, setToday] = useState(todayISO);

  useEffect(() => {
    const refresh = () => {
      setToday((current) => {
        const next = todayISO();
        return next === current ? current : next;
      });
    };
    const interval = window.setInterval(refresh, 60_000);
    const onVisibility = () => {
      if (!document.hidden) refresh();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  return today;
}
