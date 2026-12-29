import { useEffect, useState } from 'react';
import { getVietnamDateParts, msUntilNextVietnamMidnight } from '../utils/dldtDate';

/**
 * Reactive hook returning the current calendar date in `Asia/Ho_Chi_Minh` (UTC+7).
 *
 * Automatically rolls over at Vietnam midnight without a page refresh, and immediately
 * recalculates whenever the tab regains focus or returns from system sleep.
 */
export function useVietnamToday() {
  const [today, setToday] = useState(() => getVietnamDateParts(new Date()));

  useEffect(() => {
    let midnightTimer = null;

    const refreshIfChanged = () => {
      const next = getVietnamDateParts(new Date());
      setToday((prev) => (prev.isoDate === next.isoDate ? prev : next));
    };

    const scheduleMidnightRollover = () => {
      if (midnightTimer) clearTimeout(midnightTimer);
      const delay = msUntilNextVietnamMidnight(new Date());
      midnightTimer = setTimeout(() => {
        refreshIfChanged();
        scheduleMidnightRollover();
      }, delay);
    };

    scheduleMidnightRollover();

    // Periodic 60s drift guard (handles system sleep where setTimeout may pause)
    const driftInterval = setInterval(refreshIfChanged, 60_000);

    const onFocusOrVisible = () => {
      if (document.visibilityState !== 'hidden') {
        refreshIfChanged();
        scheduleMidnightRollover();
      }
    };

    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);

    return () => {
      if (midnightTimer) clearTimeout(midnightTimer);
      clearInterval(driftInterval);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, []);

  return today;
}
