import assert from 'node:assert/strict';
import fs from 'node:fs';
import vi from '../src/locales/vi.js';
import en from '../src/locales/en.js';
import { normalizeMathMarkdown } from '../src/utils/mathNormalizer.js';
import { sanitizeStatement } from '../src/utils/statementSanitizer.js';

// 1. Locale parity & completeness (static UI translations without AI calls)
const viKeys = Object.keys(vi).sort();
const enKeys = Object.keys(en).sort();
assert.deepEqual(viKeys, enKeys, 'vi.js and en.js keys must match 100%');
assert.ok(viKeys.length >= 600, `Expected >= 600 locale keys, got ${viKeys.length}`);
for (const k of enKeys) {
  assert.ok(typeof en[k] === 'string' && en[k].length > 0, `Empty en key: ${k}`);
  assert.ok(typeof vi[k] === 'string' && vi[k].length > 0, `Empty vi key: ${k}`);
}

// 2. Math & LaTeX normalization regression tests
const c1 = normalizeMathMarkdown('($1 \\le N \\le $2 \\times 10$^5$)', 'vi');
assert.equal(c1, '($1 \\le N \\le 2 \\times 10^{5}$)', `Nested $ around \\times failed: ${c1}`);

const c2 = normalizeMathMarkdown('$4937775 = $3 \\times 5$ \\times 5 \\times 65837$', 'vi');
assert.equal(c2, '$4937775 = 3 \\times 5 \\times 5 \\times 65837$', `Chained \\times failed: ${c2}`);

const c3 = normalizeMathMarkdown('($1 \\le n \\le 2$ \\times 10⁵)', 'vi');
assert.equal(c3, '($1 \\le n \\le 2 \\times 10^{5}$)', `Unicode sup + \\times failed: ${c3}`);

const c4 = normalizeMathMarkdown('### Bài 1: Unlock\n\\nA lock has $a \\neq b$ and $x \\notin S$.', 'en');
assert.equal(
  c4,
  '### Problem 1: Unlock\n\nA lock has $a \\neq b$ and $x \\notin S$.',
  `English heading + literal \\n + LaTeX \\neq/\\notin failed: ${c4}`
);

const c5 = normalizeMathMarkdown('Code: `a \\times b` and\n```cpp\nprintf("hello\\n");\n```', 'en');
assert.ok(
  c5.includes('`a \\times b`') && c5.includes('printf("hello\\n");'),
  `Code blocks must be preserved verbatim: ${c5}`
);

const c6 = sanitizeStatement('### Bài 1: Unlock\n\\nA lock has $1 \\le n \\le 10^5$.', '', 'en');
assert.ok(c6.startsWith('### Problem 1: Unlock\n\nA lock'), `Sanitizer failed in EN mode: ${c6}`);
assert.ok(!c6.includes('Bài 1'), `Sanitizer reintroduced Bài 1 in EN mode: ${c6}`);

// 3. Static checks for localization, judge status sync & editor preservation
const navbar = fs.readFileSync(new URL('../src/components/Navbar.jsx', import.meta.url), 'utf8');
assert.ok(!navbar.includes("'Khác'") && !navbar.includes('>Khác<'), 'Navbar still contains hardcoded Khác');
assert.ok(!navbar.includes('Hướng dẫn MD & LaTeX'), 'Navbar still contains hardcoded Hướng dẫn MD & LaTeX');

const pdp = fs.readFileSync(new URL('../src/pages/ProblemDetailPage.jsx', import.meta.url), 'utf8');
assert.ok(!pdp.includes('● Docker Judge'), 'Static green Docker Judge indicator still present');
assert.ok(pdp.includes('JudgeStatusBadge'), 'Live JudgeStatusBadge missing from ProblemDetailPage');
assert.ok(pdp.includes('loadedEditorKeyRef'), 'Editor language-switch preservation guard missing');
assert.ok(!pdp.includes('Quay lại đề thi'), 'Hardcoded Quay lại đề thi still present');

const admin = fs.readFileSync(new URL('../src/pages/AdminPage.jsx', import.meta.url), 'utf8');
assert.ok(admin.includes('notifyJudgeStatusChanged'), 'AdminSettings must broadcast judge mode changes');
assert.ok(admin.includes('/admin/ai-settings'), 'AdminSettings must wire /admin/ai-settings');
assert.ok(admin.includes('AdminTestIntegrity'), 'AdminPage must mount AdminTestIntegrity');
assert.ok(admin.includes('auto-test-validation-toggle'), 'AdminSettings must render Automatic Test Validation toggle');
assert.equal(vi.admin_auto_val_label, 'Tự động kiểm định bộ test');
assert.equal(en.admin_auto_val_label, 'Automatic Test Validation');

console.log(`ALL FRONTEND REGRESSION CHECKS PASSED (${viKeys.length} locale keys)`);
