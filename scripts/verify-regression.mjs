import assert from 'node:assert/strict';
import fs from 'node:fs';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkRehype from 'remark-rehype';
import rehypeKatex from 'rehype-katex';
import vi from '../src/locales/vi.js';
import en from '../src/locales/en.js';
import { normalizeMathMarkdown } from '../src/utils/mathNormalizer.js';
import { sanitizeStatement } from '../src/utils/statementSanitizer.js';
import {
  KATEX_OPTIONS,
  rehypeIsolateKatexErrors,
  safeUrlTransform,
  validateStatementWithKatex,
} from '../src/utils/statementRendererConfig.js';
import {
  classifyPracticeDate,
  fetchAllPaginatedItems,
  formatDayOption,
  formatMonthHeading,
  formatPracticeFullDate,
  getVietnamDateParts,
  msUntilNextVietnamMidnight,
  organizeTeamPracticeItems,
  parseDldtCode,
} from '../src/utils/dldtDate.js';

// 1. Locale parity & completeness (static UI translations without AI calls)
const viKeys = Object.keys(vi).sort();
const enKeys = Object.keys(en).sort();
assert.deepEqual(viKeys, enKeys, 'vi.js and en.js keys must match 100%');
assert.ok(viKeys.length >= 850, `Expected >= 850 locale keys, got ${viKeys.length}`);
for (const k of enKeys) {
  assert.ok(typeof en[k] === 'string' && en[k].length > 0, `Empty en key: ${k}`);
  assert.ok(typeof vi[k] === 'string' && vi[k].length > 0, `Empty vi key: ${k}`);
}
assert.equal(vi.admin_auto_val_label, 'Tự động kiểm định bộ test');
assert.equal(en.admin_auto_val_label, 'Automatic Test Validation');
assert.equal(vi.admin_auto_stmt_label, 'Tự động kiểm định định dạng đề bài');
assert.equal(en.admin_auto_stmt_label, 'Automatic Problem Statement Validation');
assert.equal(vi.bk_toggle_auto, 'Tự động sao lưu cơ sở dữ liệu');
assert.equal(en.bk_toggle_auto, 'Automatic Database Backup');

// 2. Math & LaTeX normalization regression tests + strict idempotency
const cases = [
  ['($1 \\le N \\le $2 \\times 10$^5$)', 'vi', '($1 \\le N \\le 2 \\times 10^{5}$)'],
  ['$4937775 = $3 \\times 5$ \\times 5 \\times 65837$', 'vi', '$4937775 = 3 \\times 5 \\times 5 \\times 65837$'],
  ['($1 \\le n \\le 2$ \\times 10⁵)', 'vi', '($1 \\le n \\le 2 \\times 10^{5}$)'],
  ['### Bài 1: Unlock\n\\nA lock has $a \\neq b$ and $x \\notin S$.', 'en', '### Problem 1: Unlock\n\nA lock has $a \\neq b$ and $x \\notin S$.'],
  ['Với $u \neq v$, đi theo $1 \to 2 \to 4$ và $2 \times 10^{5}$.', 'vi', 'Với $u \\neq v$, đi theo $1 \\to 2 \\to 4$ và $2 \\times 10^{5}$.'],
  ['Khoảng cách $|$x_i - x_j$| + |$y_i - y_j$|$.', 'vi', 'Khoảng cách $|x_i - x_j| + |y_i - y_j|$.'],
];
for (const [input, lang, expected] of cases) {
  const out = normalizeMathMarkdown(input, lang);
  assert.equal(out, expected, `Normalization mismatch for ${JSON.stringify(input)}: got ${JSON.stringify(out)}`);
  assert.equal(normalizeMathMarkdown(out, lang), out, `Non-idempotent normalization for ${JSON.stringify(input)}`);
}

// Separate inline math spans (#15 CAU3 regression: never merge across prose)
const cau3 = '| 4 | Phương án 1 ($k=4$): Cây có lượng gỗ $\\ge 4$ là 10, 4, 5.<br>Phương án 2 ($k=5$): Cây có lượng gỗ $\\ge 5$ là 10, 5. |';
assert.equal(normalizeMathMarkdown(cau3, 'vi'), cau3, 'Must never merge separate inline math spans across prose');

// Code blocks preserved verbatim
const codeSample = 'Code: `a \\times b $HOME` and\n```cpp\n#include <iostream>\nprintf("hello\\n$1");\n```';
assert.equal(normalizeMathMarkdown(codeSample, 'en'), codeSample, 'Code blocks must be preserved verbatim');

// GFM table with unescaped | in $|A_i + B_j|$ (#18 CAYTHONG, #19 TRONGCAY, #55 MAN)
const pipeTable = '| Input | Output | Note |\n| --- | --- | --- |\n| 2 | 5 | $|A_i + B_j|$ and $|2 - (-1)| = 3$ |';
const normTable = normalizeMathMarkdown(pipeTable, 'vi');
assert.ok(normTable.includes('\\vert'), `Table math pipe must be converted to \\vert: ${normTable}`);
assert.equal(normalizeMathMarkdown(normTable, 'vi'), normTable, 'Table pipe normalization must be idempotent');

// Verify real remark-gfm + remark-math + rehype-katex AST rendering on normalized table & complex LaTeX
const processor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkMath)
  .use(remarkRehype)
  .use(rehypeKatex, KATEX_OPTIONS);

const renderedComplex = processor.runSync(
  processor.parse(
    `${normTable}\n\n$$\nf(x) = \\begin{cases} \\frac{x^{2}+1}{\\sqrt{x}} & x > 0 \\\\ 0 & x = 0 \\end{cases}\n$$\n`
  )
);
const dumpText = JSON.stringify(renderedComplex);
assert.ok(!dumpText.includes('katex-error'), 'Clean normalized table + cases LaTeX must render with 0 katex-error nodes');

// 3. Graceful rendering failure isolation (must never crash or hide surrounding content)
assert.equal(KATEX_OPTIONS.trust, false, 'KaTeX trust must remain false for XSS safety');
assert.equal(KATEX_OPTIONS.throwOnError, false, 'KaTeX throwOnError must be false for graceful fallback');
const renderErrors = [];
const isolatingProcessor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkMath)
  .use(remarkRehype)
  .use(rehypeKatex, KATEX_OPTIONS)
  .use(rehypeIsolateKatexErrors, { onError: (info) => renderErrors.push(info) });
const brokenTree = isolatingProcessor.runSync(
  isolatingProcessor.parse('Surrounding text before $\\unknowncmd{x}$ and after.')
);
const brokenJson = JSON.stringify(brokenTree);
assert.ok(brokenJson.includes('Surrounding text before'), 'Surrounding text before broken math must remain visible');
assert.ok(brokenJson.includes('and after.'), 'Surrounding text after broken math must remain visible');
assert.ok(brokenJson.includes('math-fallback'), 'Broken math node must be isolated with math-fallback class');
assert.ok(renderErrors.length >= 1, 'Broken KaTeX expression must trigger onError telemetry callback');

// 4. Client live validator & XSS URL filter tests
const cleanCheck = validateStatementWithKatex('Cho $1 \\le n \\le 10^{5}$ và $a \\neq b$.', 'vi');
assert.equal(cleanCheck.valid, true, `Clean statement should pass live validation: ${JSON.stringify(cleanCheck)}`);
const badCheck = validateStatementWithKatex('Lỗi $\\invalidfoo{1}$\n```cpp\nint x;', 'vi');
assert.equal(badCheck.valid, false, 'Broken LaTeX + unclosed fence must be flagged by live validator');
assert.ok(badCheck.issues.length >= 2, 'Should report both unclosed fence and KaTeX error');

assert.equal(safeUrlTransform('javascript:alert(1)'), '');
assert.equal(safeUrlTransform('vbscript:msgbox(1)'), '');
assert.equal(safeUrlTransform('data:text/html,<script>alert(1)</script>'), '');
assert.equal(safeUrlTransform('https://example.com/img.png'), 'https://example.com/img.png');
assert.equal(safeUrlTransform('/assets/fig1.png'), '/assets/fig1.png');
assert.equal(safeUrlTransform('data:image/png;base64,abc'), 'data:image/png;base64,abc');

const c6 = sanitizeStatement('### Bài 1: Unlock\n\\nA lock has $1 \\le n \\le 10^5$.', '', 'en');
assert.ok(c6.startsWith('### Problem 1: Unlock\n\nA lock'), `Sanitizer failed in EN mode: ${c6}`);
assert.ok(!c6.includes('Bài 1'), `Sanitizer reintroduced Bài 1 in EN mode: ${c6}`);

// 5. Static parity & UI integration checks
const navbar = fs.readFileSync(new URL('../src/components/Navbar.jsx', import.meta.url), 'utf8');
assert.ok(!navbar.includes("'Khác'") && !navbar.includes('>Khác<'), 'Navbar still contains hardcoded Khác');
assert.ok(!navbar.includes('Hướng dẫn MD & LaTeX'), 'Navbar still contains hardcoded Hướng dẫn MD & LaTeX');

const pdp = fs.readFileSync(new URL('../src/pages/ProblemDetailPage.jsx', import.meta.url), 'utf8');
assert.ok(!pdp.includes('● Docker Judge'), 'Static green Docker Judge indicator still present');
assert.ok(pdp.includes('JudgeStatusBadge'), 'Live JudgeStatusBadge missing from ProblemDetailPage');
assert.ok(pdp.includes('loadedEditorKeyRef'), 'Editor language-switch preservation guard missing');
assert.ok(!pdp.includes('Quay lại đề thi'), 'Hardcoded Quay lại đề thi still present');
assert.ok(pdp.includes('reportRenderError'), 'ProblemDetailPage must wire KaTeX render error telemetry');

const admin = fs.readFileSync(new URL('../src/pages/AdminPage.jsx', import.meta.url), 'utf8');
assert.ok(admin.includes('notifyJudgeStatusChanged'), 'AdminSettings must broadcast judge mode changes');
assert.ok(admin.includes('/admin/ai-settings'), 'AdminSettings must wire /admin/ai-settings');
assert.ok(admin.includes('AdminTestIntegrity'), 'AdminPage must mount AdminTestIntegrity');
assert.ok(admin.includes('AdminBackupRecovery'), 'AdminPage must mount AdminBackupRecovery');
assert.ok(admin.includes('auto-test-validation-toggle'), 'AdminSettings must render Automatic Test Validation toggle');
assert.ok(admin.includes('auto-statement-validation-toggle'), 'AdminSettings must render Automatic Problem Statement Validation toggle');
assert.ok(admin.includes('validateStatementWithKatex'), 'ProblemEditor must run live KaTeX validation feedback');
assert.ok(!admin.includes(".replace(/\\\\r\\\\n/g, '\\n').replace(/\\\\n/g, '\\n')"), 'Broken PDF preview \\\\n replace must stay removed');

const integrityDash = fs.readFileSync(new URL('../src/components/AdminTestIntegrity.jsx', import.meta.url), 'utf8');
assert.ok(integrityDash.includes('AdminStatementIntegrity'), 'Integrity dashboard must integrate AdminStatementIntegrity');

// 6. Date-based Team Practice Organization (DLDT-ddmmyy) tests
assert.equal(parseDldtCode('DLDT-111226')?.dmy, '11/12/2026');
assert.equal(parseDldtCode('DLDT-281226')?.dmy, '28/12/2026');
assert.equal(parseDldtCode('DLDT-291226')?.dmy, '29/12/2026');
assert.equal(parseDldtCode('DLDT-010127')?.dmy, '01/01/2027');
assert.equal(parseDldtCode('DLDT-281226-KiThiSo4')?.dmy, '28/12/2026');
assert.equal(parseDldtCode('DLDT-281226-1')?.dmy, '28/12/2026');
assert.equal(parseDldtCode('dldt-010100')?.year, 2000);
assert.equal(parseDldtCode('DLDT-311299')?.year, 2099);

// Leap years & invalid calendar dates
assert.equal(parseDldtCode('DLDT-290224')?.isoDate, '2024-02-29', '2024 is a leap year');
assert.equal(parseDldtCode('DLDT-290228')?.isoDate, '2028-02-29', '2028 is a leap year');
assert.equal(parseDldtCode('DLDT-290200')?.isoDate, '2000-02-29', '2000 is a leap year');
assert.equal(parseDldtCode('DLDT-290226'), null, '2026 is NOT a leap year');
assert.equal(parseDldtCode('DLDT-310426'), null, 'April has 30 days');
assert.equal(parseDldtCode('DLDT-001226'), null, 'Day 00 invalid');
assert.equal(parseDldtCode('DLDT-151326'), null, 'Month 13 invalid');
assert.equal(parseDldtCode('DLDT-2812269'), null, '7 digits invalid');
assert.equal(parseDldtCode('HSGT-QuangNinh-2526'), null, 'Non-DLDT code must return null');
assert.equal(parseDldtCode(''), null);
assert.equal(parseDldtCode(null), null);

// Vietnam midnight rollover & year transition (UTC+7 vs UTC boundary)
const beforeVnMidnight = new Date('2026-12-28T16:59:58.000Z'); // 28/12/2026 23:59:58 VN
const atVnMidnight = new Date('2026-12-28T17:00:00.000Z');     // 29/12/2026 00:00:00 VN (still Dec 28 UTC!)
assert.equal(getVietnamDateParts(beforeVnMidnight).isoDate, '2026-12-28');
assert.equal(getVietnamDateParts(atVnMidnight).isoDate, '2026-12-29');
const msLeft = msUntilNextVietnamMidnight(beforeVnMidnight);
assert.ok(msLeft >= 1000 && msLeft <= 5000, `Expected ~2s to VN midnight, got ${msLeft}ms`);

const beforeNewYear = new Date('2026-12-31T16:59:59.000Z'); // 31/12/2026 23:59:59 VN
const atNewYear = new Date('2026-12-31T17:00:00.000Z');     // 01/01/2027 00:00:00 VN
assert.equal(getVietnamDateParts(beforeNewYear).isoDate, '2026-12-31');
assert.equal(getVietnamDateParts(atNewYear).isoDate, '2027-01-01');

// Localized date, day & month formatting
const dec29 = parseDldtCode('DLDT-291226');
assert.equal(formatPracticeFullDate(dec29, 'vi'), 'Thứ Ba, 29/12/2026');
assert.equal(formatPracticeFullDate(dec29, 'en'), 'Tuesday, 29/12/2026');
assert.equal(formatMonthHeading(2026, 12, 'vi'), 'Tháng 12 / 2026');
assert.equal(formatMonthHeading(2026, 12, 'en'), 'December 2026');
assert.equal(formatDayOption(28, 'vi'), 'Ngày 28');
assert.equal(formatDayOption(28, 'en'), 'Day 28');

// Exact-date grouping, day filtering, multiple exams on same date, no-contest-today, upcoming & non-DLDT fallback
const sampleTeamItems = [
  { id: 1, code: 'DLDT-111226', title: 'Dec 11' },
  { id: 2, code: 'DLDT-121226', title: 'Dec 12' },
  { id: 3, code: 'DLDT-281226-KiThiSo4', title: 'Dec 28 KiThiSo4' },
  { id: 4, code: 'DLDT-281226-1', title: 'Dec 28 #1' },
  { id: 5, code: 'DLDT-281226-2', title: 'Dec 28 #2' },
  { id: 6, code: 'DLDT-281226-3', title: 'Dec 28 #3' },
  { id: 7, code: 'DLDT-010127', title: 'Jan 1 2027' },
  { id: 8, code: 'DLDT-211126', title: 'Nov 21' },
  { id: 9, code: 'TEAM-SPECIAL', title: 'Non-DLDT Practice' },
];

// On Dec 28: Today's group (2026-12-28) has all 4 suffixed exams and sits at top; no duplicates!
const vnDec28 = getVietnamDateParts(beforeVnMidnight);
const orgDec28All = organizeTeamPracticeItems(sampleTeamItems, vnDec28, { mode: 'all' });
assert.equal(orgDec28All.todayItems.length, 4, 'All 4 DLDT-281226 exams must match Dec 28');
assert.equal(orgDec28All.dateGroups[0].key, '2026-12-28', 'Today exact-date group must be first');
assert.equal(orgDec28All.dateGroups[0].isToday, true);
assert.deepEqual(
  orgDec28All.dateGroups[0].items.map((e) => e.item.code),
  ['DLDT-281226-1', 'DLDT-281226-2', 'DLDT-281226-3', 'DLDT-281226-KiThiSo4']
);
assert.deepEqual(
  orgDec28All.dateGroups.map((g) => g.key),
  ['2026-12-28', '2027-01-01', '2026-12-12', '2026-12-11', '2026-11-21'],
  'Today group first, remaining exact dates newest first'
);
assert.equal(orgDec28All.otherItems.length, 1, 'Non-DLDT contest preserved in otherItems');
assert.equal(classifyPracticeDate(parseDldtCode('DLDT-010127'), vnDec28), 'upcoming');
assert.equal(classifyPracticeDate(parseDldtCode('DLDT-211126'), vnDec28), 'past');

// Rollover to Dec 29 (no exam on Dec 29 -> highlighted empty Today group at top + Dec 28/12/11 below!)
const vnDec29 = getVietnamDateParts(atVnMidnight);
const orgDec29Month = organizeTeamPracticeItems(sampleTeamItems, vnDec29, { mode: 'this_month', year: 2026, month: 12, day: 0 });
assert.equal(orgDec29Month.todayItems.length, 0, 'No exam on Dec 29');
assert.deepEqual(
  orgDec29Month.dateGroups.map((g) => g.key),
  ['2026-12-29', '2026-12-28', '2026-12-12', '2026-12-11'],
  'Default This Month shows empty Today group at top followed by exact Dec dates'
);
assert.equal(orgDec29Month.dateGroups[0].isToday, true);
assert.equal(orgDec29Month.dateGroups[0].items.length, 0);
assert.equal(orgDec29Month.dateGroups[1].items.length, 4);

// Exact Day filter (28/12/2026 only)
const orgExactDay = organizeTeamPracticeItems(sampleTeamItems, vnDec29, { mode: 'custom', year: 2026, month: 12, day: 28 });
assert.equal(orgExactDay.dateGroups.length, 1, 'Exact day filter must return only selected date');
assert.equal(orgExactDay.dateGroups[0].key, '2026-12-28');
assert.equal(orgExactDay.dateGroups[0].items.length, 4);

// Quick filter: Today only
const orgTodayOnly = organizeTeamPracticeItems(sampleTeamItems, vnDec29, { mode: 'today' });
assert.equal(orgTodayOnly.dateGroups.length, 1);
assert.equal(orgTodayOnly.dateGroups[0].key, '2026-12-29');
assert.equal(orgTodayOnly.dateGroups[0].isToday, true);

// Complete paginated retrieval beyond 100 exams (250 items across 3 pages)
const mockExams250 = Array.from({ length: 250 }, (_, idx) => ({
  id: idx + 1,
  code: `DLDT-${String((idx % 28) + 1).padStart(2, '0')}1226-${idx + 1}`,
}));
const fetchedPages = [];
const allLoaded = await fetchAllPaginatedItems(
  async (page, pageSize) => {
    fetchedPages.push(page);
    const start = (page - 1) * pageSize;
    return {
      items: mockExams250.slice(start, start + pageSize),
      total: mockExams250.length,
      page,
      page_size: pageSize,
      total_pages: Math.ceil(mockExams250.length / pageSize),
    };
  },
  { pageSize: 100 }
);
assert.equal(allLoaded.length, 250, 'Paginated fetcher must load all 250 exams across pages');
assert.deepEqual(fetchedPages, [1, 2, 3], 'Must fetch pages 1, 2, and 3');

// Static UI & theme checks on DtLvtPage.jsx and index.css
const dtPage = fs.readFileSync(new URL('../src/pages/DtLvtPage.jsx', import.meta.url), 'utf8');
assert.ok(dtPage.includes("user.role === 'admin' || user.team_role === 'H/S đội tuyển LVT'"), 'Must preserve team access control');
assert.ok(dtPage.includes('useVietnamToday'), 'Must use Vietnam midnight rollover hook');
assert.ok(dtPage.includes('fetchAllPaginatedItems'), 'Must fetch all paginated team exams beyond 100');
assert.ok(dtPage.includes('dt_filter_today') && dtPage.includes('dt_filter_day'), 'Must render Today quick filter and Day selector');
assert.ok(dtPage.includes('dldt-today-group'), 'Must highlight the entire today date group');
assert.ok(!dtPage.includes('today-ex-'), 'Must NOT duplicate today exams in a separate banner above date groups');
const cssSrc = fs.readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
assert.ok(cssSrc.includes('html[data-theme="white"] .dldt-today-group'), 'Must support light mode styling for today group');
assert.ok(cssSrc.includes('html[data-theme="amoled"] .dldt-today-group'), 'Must support AMOLED mode styling for today group');

// Verified 40-Test Default & Live Progress UI Regression Checks
const tgRequiredKeys = [
  'tg_modal_title',
  'tg_count_label',
  'tg_live_header',
  'tg_stat_requested',
  'tg_stat_candidates',
  'tg_stat_verified',
  'tg_stat_rejected',
  'tg_stat_duplicates',
  'tg_stat_remaining',
  'tg_progress_generating',
  'tg_progress_exact_success',
  'tg_progress_incomplete_warn',
  'tg_resume_btn',
  'tg_publish_atomic_btn',
  'tg_audit_incomplete_title',
];
for (const k of tgRequiredKeys) {
  assert.ok(k in vi && vi[k], `Missing VI testgen key: ${k}`);
  assert.ok(k in en && en[k], `Missing EN testgen key: ${k}`);
}
const adminPageSrc = fs.readFileSync(new URL('../src/pages/AdminPage.jsx', import.meta.url), 'utf8');
assert.ok(adminPageSrc.includes("/problems/testgen/config"), 'AiTestGenModal must fetch default count from backend config');
assert.ok(adminPageSrc.includes('/admin/test-integrity/testgen/jobs'), 'AiTestGenModal must use persistent testgen job API');
assert.ok(adminPageSrc.includes('/resume'), 'AiTestGenModal must support resuming incomplete generation jobs');
assert.ok(adminPageSrc.includes('isExactSuccess'), 'AiTestGenModal must gate SUCCESS strictly on verified_count === requested_count');
const tiPageSrc = fs.readFileSync(new URL('../src/components/AdminTestIntegrity.jsx', import.meta.url), 'utf8');
assert.ok(tiPageSrc.includes('/admin/test-integrity/testgen/audit-incomplete'), 'AdminTestIntegrity must display incomplete test count audit');
assert.ok(tiPageSrc.includes('/admin/test-integrity/testgen/queue-incomplete'), 'AdminTestIntegrity must allow queueing incomplete problems');

console.log(`ALL FRONTEND REGRESSION CHECKS PASSED (${viKeys.length} locale keys)`);
