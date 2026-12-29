/**
 * Full-date (day/month/year) organization utilities for LVT Team practice exams & contests (`DLDT-ddmmyy`).
 *
 * - Extracts calendar dates from `DLDT-ddmmyy` and suffixed codes (`DLDT-281226-1`, `DLDT-281226-KiThiSo4`)
 * - Strictly validates real calendar dates including leap years (2000-2099)
 * - Uses `Asia/Ho_Chi_Minh` timezone for "today" detection and midnight rollover
 * - Groups items by exact calendar date (YYYY-MM-DD), keeping today's group prominently at the top
 * - Provides complete paginated exam retrieval beyond 100 items
 * - Presentation & organization ONLY — never overrides contest start/end times or permissions
 */

export const VIETNAM_TIMEZONE = 'Asia/Ho_Chi_Minh';

const DLDT_CODE_RE = /^\s*DLDT-(\d{2})(\d{2})(\d{2})(?:$|[-_\s].*)$/i;

const VI_WEEKDAYS = [
  'Chủ Nhật',
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
];

const EN_WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const EN_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function pad2(n) {
  return String(n).padStart(2, '0');
}

export function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/**
 * Parse a `DLDT-ddmmyy` (or `DLDT-ddmmyy-<suffix>`) code into a validated calendar date.
 * Returns null if the code does not match or represents an invalid calendar date (e.g. 29/02/2026).
 */
export function parseDldtCode(code) {
  if (typeof code !== 'string') return null;
  const m = DLDT_CODE_RE.exec(code.trim());
  if (!m) return null;

  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = 2000 + Number(m[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const utcDate = new Date(Date.UTC(year, month - 1, day));
  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() !== month - 1 ||
    utcDate.getUTCDate() !== day
  ) {
    return null;
  }

  return {
    year,
    month,
    day,
    isoDate: `${year}-${pad2(month)}-${pad2(day)}`,
    dmy: `${pad2(day)}/${pad2(month)}/${year}`,
    sortKey: year * 10000 + month * 100 + day,
    weekdayIndex: utcDate.getUTCDay(), // 0 (Sun) .. 6 (Sat)
  };
}

/**
 * Compute current calendar date and wall-clock time in `Asia/Ho_Chi_Minh` (UTC+7),
 * independent of the browser/device local timezone or UTC date boundaries.
 */
export function getVietnamDateParts(now = new Date()) {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: VIETNAM_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const map = {};
  for (const part of fmt.formatToParts(now)) {
    if (part.type !== 'literal') map[part.type] = Number(part.value);
  }
  const year = map.year;
  const month = map.month;
  const day = map.day;
  const hour = map.hour === 24 ? 0 : map.hour;
  const minute = map.minute;
  const second = map.second;
  const utcDate = new Date(Date.UTC(year, month - 1, day));

  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    isoDate: `${year}-${pad2(month)}-${pad2(day)}`,
    dmy: `${pad2(day)}/${pad2(month)}/${year}`,
    sortKey: year * 10000 + month * 100 + day,
    weekdayIndex: utcDate.getUTCDay(),
  };
}

/**
 * Milliseconds remaining until the next 00:00:00 in Asia/Ho_Chi_Minh (plus small safety buffer).
 */
export function msUntilNextVietnamMidnight(now = new Date()) {
  const vn = getVietnamDateParts(now);
  const elapsedSec = vn.hour * 3600 + vn.minute * 60 + vn.second;
  const remainingMs = (86400 - elapsedSec) * 1000 - now.getMilliseconds() + 300;
  return Math.max(1000, remainingMs);
}

/**
 * Classify a parsed practice date relative to Vietnam's current calendar date.
 * Returns 'today' | 'upcoming' | 'past' | 'undated'.
 */
export function classifyPracticeDate(parsedDate, vnToday) {
  if (!parsedDate) return 'undated';
  if (parsedDate.sortKey === vnToday.sortKey) return 'today';
  if (parsedDate.sortKey > vnToday.sortKey) return 'upcoming';
  return 'past';
}

export function formatWeekday(weekdayIndex, lang = 'vi') {
  const list = lang === 'en' ? EN_WEEKDAYS : VI_WEEKDAYS;
  return list[weekdayIndex] || '';
}

/**
 * Format full date with localized weekday in dd/mm/yyyy format:
 * - vi: "Thứ Ba, 29/12/2026"
 * - en: "Tuesday, 29/12/2026"
 */
export function formatPracticeFullDate(parsedDate, lang = 'vi') {
  if (!parsedDate) return '';
  const wd = formatWeekday(parsedDate.weekdayIndex, lang);
  return `${wd}, ${parsedDate.dmy}`;
}

export function formatMonthHeading(year, month, lang = 'vi') {
  if (lang === 'en') {
    return `${EN_MONTHS[month - 1] || month} ${year}`;
  }
  return `Tháng ${pad2(month)} / ${year}`;
}

export function formatMonthOption(month, lang = 'vi') {
  if (lang === 'en') {
    return EN_MONTHS[month - 1] || String(month);
  }
  return `Tháng ${month}`;
}

export function formatDayOption(day, lang = 'vi') {
  if (lang === 'en') {
    return `Day ${pad2(day)}`;
  }
  return `Ngày ${pad2(day)}`;
}

/**
 * Fetch all pages of a paginated endpoint (`{ items, total, page, page_size, total_pages }`)
 * so archives exceeding 100 items are never silently truncated.
 */
export async function fetchAllPaginatedItems(fetchPage, { pageSize = 100, maxPages = 50 } = {}) {
  const first = await fetchPage(1, pageSize);
  const firstItems = Array.isArray(first?.items) ? first.items : Array.isArray(first) ? first : [];
  const totalPages = Math.min(
    maxPages,
    Math.max(1, Number(first?.total_pages || Math.ceil((first?.total || firstItems.length) / pageSize) || 1))
  );

  const merged = [...firstItems];
  const seenIds = new Set(firstItems.map((x) => x?.id).filter((id) => id !== undefined && id !== null));

  if (totalPages > 1) {
    // Fetch remaining pages in small concurrent batches to avoid overloading low-RAM backend
    const batchSize = 4;
    for (let start = 2; start <= totalPages; start += batchSize) {
      const end = Math.min(totalPages, start + batchSize - 1);
      const promises = [];
      for (let p = start; p <= end; p++) {
        promises.push(fetchPage(p, pageSize));
      }
      const pages = await Promise.all(promises);
      for (const pg of pages) {
        const rows = Array.isArray(pg?.items) ? pg.items : [];
        for (const item of rows) {
          if (item?.id !== undefined && item?.id !== null) {
            if (seenIds.has(item.id)) continue;
            seenIds.add(item.id);
          }
          merged.push(item);
        }
      }
    }
  }

  return merged;
}

/**
 * Organize team practice items (exams or contests) by exact parsed `DLDT-ddmmyy` calendar date.
 *
 * Options:
 * - `mode`: 'today' | 'this_month' | 'all' | 'custom' (or legacy `viewAll: true`)
 * - `year`: number (0 = all years)
 * - `month`: number (0 = all months in selected year)
 * - `day`: number (0 = all days in selected month)
 *
 * Returns:
 * - `dateGroups`: array of exact-date groups `{ key, parsedDate, temporal, isToday, items }`
 *   with today's group ALWAYS placed first whenever today falls within the active filter
 *   (including a compact empty today group when no exam exists for today, without duplicating items!)
 * - `todayItems`: items matching Vietnam's current calendar date
 * - `otherItems`: non-DLDT / invalid-code items preserved gracefully
 * - `availableYears`, `availableMonthsByYear`, `availableDaysByYearMonth`
 */
export function organizeTeamPracticeItems(items, vnToday, options = {}) {
  const {
    viewAll = false,
    mode = viewAll ? 'all' : 'this_month',
    year = vnToday.year,
    month = vnToday.month,
    day = 0,
  } = options;

  const effMode = viewAll ? 'all' : mode;
  const effYear = effMode === 'all' ? 0 : effMode === 'today' ? vnToday.year : Number(year || 0);
  const effMonth = effMode === 'all' ? 0 : effMode === 'today' ? vnToday.month : Number(month || 0);
  const effDay = effMode === 'today' ? vnToday.day : effMode === 'all' ? 0 : Number(day || 0);

  const list = Array.isArray(items) ? items : [];

  const enriched = list.map((item) => {
    const parsedDate = parseDldtCode(item?.code);
    const temporal = classifyPracticeDate(parsedDate, vnToday);
    return { item, parsedDate, temporal };
  });

  const dated = enriched
    .filter((e) => e.parsedDate !== null)
    .sort((a, b) => {
      if (b.parsedDate.sortKey !== a.parsedDate.sortKey) {
        return b.parsedDate.sortKey - a.parsedDate.sortKey;
      }
      const ca = String(a.item?.code || '');
      const cb = String(b.item?.code || '');
      if (ca !== cb) return ca.localeCompare(cb, undefined, { numeric: true });
      return Number(b.item?.id || 0) - Number(a.item?.id || 0);
    });

  const otherItems = enriched.filter((e) => e.parsedDate === null);
  const todayItems = dated.filter((e) => e.temporal === 'today');

  // Collect available years, months-by-year, and days-by-(year-month)
  const yearsSet = new Set([vnToday.year]);
  const monthsByYear = new Map([[vnToday.year, new Set([vnToday.month])]]);
  const currentYmKey = `${vnToday.year}-${pad2(vnToday.month)}`;
  const daysByYm = new Map([[currentYmKey, new Set([vnToday.day])]]);

  for (const e of dated) {
    const { year: y, month: m, day: d } = e.parsedDate;
    yearsSet.add(y);
    if (!monthsByYear.has(y)) monthsByYear.set(y, new Set());
    monthsByYear.get(y).add(m);
    const ymKey = `${y}-${pad2(m)}`;
    if (!daysByYm.has(ymKey)) daysByYm.set(ymKey, new Set());
    daysByYm.get(ymKey).add(d);
  }

  const availableYears = [...yearsSet].sort((a, b) => b - a);
  const availableMonthsByYear = {};
  for (const y of availableYears) {
    availableMonthsByYear[y] = [...(monthsByYear.get(y) || [])].sort((a, b) => b - a);
  }
  const availableDaysByYearMonth = {};
  for (const [ymKey, dset] of daysByYm.entries()) {
    availableDaysByYearMonth[ymKey] = [...dset].sort((a, b) => b - a);
  }

  // Filter dated items by exact year / month / day
  const filteredDated = dated.filter((e) => {
    if (effYear && e.parsedDate.year !== effYear) return false;
    if (effMonth && e.parsedDate.month !== effMonth) return false;
    if (effDay && e.parsedDate.day !== effDay) return false;
    return true;
  });

  // Group filtered items by exact calendar date (YYYY-MM-DD)
  const groupMap = new Map();
  for (const entry of filteredDated) {
    const key = entry.parsedDate.isoDate;
    if (!groupMap.has(key)) {
      groupMap.set(key, {
        key,
        parsedDate: entry.parsedDate,
        temporal: entry.temporal,
        isToday: entry.temporal === 'today',
        items: [],
      });
    }
    groupMap.get(key).items.push(entry);
  }

  // Does today fall within the active filter?
  const todayInFilter =
    effMode === 'today' ||
    effMode === 'all' ||
    ((!effYear || effYear === vnToday.year) &&
      (!effMonth || effMonth === vnToday.month) &&
      (!effDay || effDay === vnToday.day));

  if (todayInFilter && !groupMap.has(vnToday.isoDate)) {
    groupMap.set(vnToday.isoDate, {
      key: vnToday.isoDate,
      parsedDate: {
        year: vnToday.year,
        month: vnToday.month,
        day: vnToday.day,
        isoDate: vnToday.isoDate,
        dmy: vnToday.dmy,
        sortKey: vnToday.sortKey,
        weekdayIndex: vnToday.weekdayIndex,
      },
      temporal: 'today',
      isToday: true,
      items: [],
    });
  }

  // Sort exact-date groups: Today's group ALWAYS at the top when present, then newest date first!
  const dateGroups = [...groupMap.values()].sort((a, b) => {
    if (a.isToday !== b.isToday) return a.isToday ? -1 : 1;
    return b.parsedDate.sortKey - a.parsedDate.sortKey;
  });

  return {
    todayItems,
    datedCount: dated.length,
    dateGroups,
    groups: dateGroups, // alias for backward compatibility
    otherItems,
    availableYears,
    availableMonthsByYear,
    availableDaysByYearMonth,
  };
}
