/**
 * Single shared Markdown + KaTeX renderer configuration and client-side KaTeX validator.
 * Used identically across standalone problem views, contest views, admin editor preview,
 * PDF import preview, and Statement Integrity before/after preview.
 */

import katex from 'katex';

export const RENDERER_CONFIG_VERSION = 'katex-0.19.1-remark-math-6.0.0-gfm-4.0.1-v2';

export const KATEX_OPTIONS = {
  strict: 'ignore',
  throwOnError: false,
  errorColor: '#f59e0b',
  trust: false,
  maxExpand: 1000,
  maxSize: 50,
};

/**
 * Strict XSS-safe URL transform for react-markdown links & images.
 * Blocks javascript:, vbscript:, data:text/html while allowing safe http(s), mailto, relative, and data:image/.
 */
export function safeUrlTransform(url, key) {
  const raw = String(url || '').trim();
  if (!raw) return '';
  if (raw.startsWith('/') || raw.startsWith('#') || raw.startsWith('./') || raw.startsWith('../')) {
    return raw;
  }
  const lower = raw.replace(/[\u0000-\u0020]+/g, '').toLowerCase();
  if (lower.startsWith('http://') || lower.startsWith('https://') || lower.startsWith('mailto:')) {
    return raw;
  }
  if ((key === 'src' || key === undefined) && /^data:image\/(?:png|jpeg|jpg|gif|webp);base64,/i.test(lower)) {
    return raw;
  }
  return '';
}

/**
 * Custom rehype plugin that isolates any KaTeX error span produced by rehype-katex
 * into a clean, accessible, theme-aware fallback element without hiding the formula
 * or leaking stack traces, and notifies optional `onRenderError`.
 */
export function rehypeIsolateKatexErrors(options = {}) {
  const onRenderError =
    typeof options.onRenderError === 'function'
      ? options.onRenderError
      : typeof options.onError === 'function'
        ? options.onError
        : null;
  const extractText = (n) => {
    if (!n) return '';
    if (n.type === 'text') return n.value || '';
    if (Array.isArray(n.children)) return n.children.map(extractText).join('');
    return '';
  };
  return (tree) => {
    const visit = (node) => {
      if (!node || typeof node !== 'object') return;
      if (node.type === 'element') {
        const cls = node.properties?.className;
        const classes = Array.isArray(cls) ? cls : typeof cls === 'string' ? cls.split(/\s+/) : [];
        const styleStr = String(node.properties?.style || '').toLowerCase();
        const isKatexError =
          classes.includes('katex-error') ||
          (styleStr.includes(KATEX_OPTIONS.errorColor.toLowerCase()) && classes.length > 0);
        if (isKatexError) {
          const title = String(node.properties?.title || 'LaTeX syntax error');
          const rawExpr = extractText(node);
          if (onRenderError) {
            try {
              onRenderError({ expression: rawExpr, error: title, message: title });
            } catch {
              /* ignore callback errors */
            }
          }
          node.tagName = 'code';
          node.properties = {
            className: ['math-fallback'],
            'data-math-fallback': 'true',
          };
          node.children = [{ type: 'text', value: rawExpr }];
          return;
        }
      }
      if (Array.isArray(node.children)) {
        for (const child of node.children) visit(child);
      }
    };
    visit(tree);
  };
}

/**
 * Client-side deterministic check using real KaTeX for immediate Admin Editor feedback.
 */
export function validateStatementWithKatex(md = '') {
  const issues = [];
  if (!md || !md.trim()) return { valid: true, issues };

  // Strip fenced & inline code blocks first while preserving line count
  const masked = md.replace(/```[\s\S]*?```|~~~[\s\S]*?~~~|`[^`\n]+`/g, (m) =>
    m.replace(/[^\n]/g, ' ')
  );

  // Check unclosed code fences
  const fenceLines = md.split('\n').filter((l) => /^\s*(```|~~~)/.test(l));
  if (fenceLines.length % 2 === 1) {
    issues.push({ line: 1, category: 'unclosed_code_fence', detail: 'Unclosed fenced code block' });
  }

  // Validate every $$...$$ and $...$ expression with real KaTeX throwOnError: true
  const mathRe = /\$\$([\s\S]+?)\$\$|(?<!\\)\$([^$\n]+?)(?<!\\)\$/g;
  let m;
  while ((m = mathRe.exec(masked)) !== null) {
    const isDisplay = m[1] !== undefined;
    const expr = isDisplay ? m[1] : m[2];
    const line = masked.slice(0, m.index).split('\n').length;
    try {
      katex.renderToString(expr, { ...KATEX_OPTIONS, displayMode: isDisplay, throwOnError: true });
    } catch (err) {
      issues.push({
        line,
        category: 'katex_error',
        detail: String(err?.message || 'Invalid LaTeX expression').replace(/^KaTeX parse error:\s*/i, ''),
        expression: expr.slice(0, 120),
      });
    }
  }
  return { valid: issues.length === 0, issues };
}
