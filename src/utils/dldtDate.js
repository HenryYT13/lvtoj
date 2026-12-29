/**
 * Date-based organization utilities for LVT Team practice contests/exams (`DLDT-ddmmyy`).
 *
 * - Extracts calendar dates from `DLDT-ddmmyy` (and suffixed codes like `DLDT-281226-1` or `DLDT-281226-KiThiSo4`)
 * - Strictly validates real calendar dates including leap years (2000-2099)
 * - Uses `Asia/Ho_Chi_Minh` timezone for "today" detection and midnight rollover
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

  // Validate exact calendar date (handles leap years and month lengths)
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

export function formatPracticeFullDate(parsedDate, lang = 'vi') {
  if (!parsedDate) return '';
  const wd = formatWeekday(parsedDate.weekdayIndex, lang);
  if (lang === 'en') {
    const mon = EN_MONTHS[parsedDate.month - 1] || '';
    return `${wd}, ${mon} ${parsedDate.day}, ${parsedDate.year}`;
  }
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

/**
 * Organize a list of team practice items (exams or contests) by parsed `DLDT-ddmmyy` date.
 *
 * - Highlights all items matching Vietnam today's date (`todayItems`)
 * - Sorts dated items newest-first (tie-break by code asc, id desc)
 * - Preserves non-DLDT / invalid-code items in `otherItems` without dropping them
 * - Applies year/month filtering unless `viewAll` is true
 * - Groups filtered dated items by `YYYY-MM` (newest first)
 */
export function organizeTeamPracticeItems(items, vnToday, options = {}) {
  const { viewAll = false, year = vnToday.year, month = vnToday.month } = options;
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

  // Collect available years & months (always include current VN year so default selection is valid)
  const yearsSet = new Set([vnToday.year]);
  const monthsByYear = new Map([[vnToday.year, new Set([vnToday.month])]]);
  for (const e of dated) {
    yearsSet.add(e.parsedDate.year);
    if (!monthsByYear.has(e.parsedDate.year)) {
      monthsByYear.set(e.parsedDate.year, new Set());
    }
    monthsByYear.get(e.parsedDate.year).add(e.parsedDate.month);
  }
  const availableYears = [...yearsSet].sort((a, b) => b - a);
  const availableMonthsByYear = {};
  for (const y of availableYears) {
    availableMonthsByYear[y] = [...(monthsByYear.get(y) || [])].sort((a, b) => b - a);
  }

  const filteredDated = viewAll
    ? dated
    : dated.filter((e) => {
        if (year && e.parsedDate.year !== Number(year)) return false;
        if (month && e.parsedDate.month !== Number(month)) return false;
        return true;
      });

  // Group by year + month preserving newest-first order
  const groupMap = new Map();
  for (const entry of filteredDated) {
    const key = `${entry.parsedDate.year}-${pad2(entry.parsedDate.month)}`;
    if (!groupMap.has(key)) {
      groupMap.set(key, {
        key,
        year: entry.parsedDate.year,
        month: entry.parsedDate.month,
        items: [],
      });
    }
    groupMap.get(key).items.push(entry);
  }
  const groups = [...groupMap.values()].sort((a, b) => b.year - a.year || b.month - a.month);

  return {
    todayItems,
    datedCount: dated.length,
    groups,
    otherItems,
    availableYears,
    availableMonthsByYear,
  };
}
