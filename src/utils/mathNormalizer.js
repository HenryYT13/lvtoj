/**
 * Markdown & LaTeX/KaTeX normalizer for problem statements.
 * Repairs nested `$...$`, raw `\times` / `\le` / `\ge` / `\dots` outside math delimiters,
 * Unicode superscripts/subscripts mixed with LaTeX, literal `\n`, and English `### Bài N:` headings,
 * while strictly preserving fenced code blocks and inline code spans.
 */

const SUP_MAP = {
  '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4',
  '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9',
  '⁺': '+', '⁻': '-',
};
const SUB_MAP = {
  '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4',
  '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9',
  'ᵢ': 'i', 'ⱼ': 'j', 'ₖ': 'k', 'ₙ': 'n', 'ₘ': 'm',
};

function mapChars(str, table) {
  return [...str].map((ch) => table[ch] ?? ch).join('');
}

function replaceUnicodeScripts(s) {
  let out = s.replace(/([A-Za-z0-9)\}])([⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+)/g, (_, base, sup) => `${base}^{${mapChars(sup, SUP_MAP)}}`);
  out = out.replace(/([A-Za-z])([₀₁₂₃₄₅₆₇₈₉ᵢⱼₖₙₘ]+)/g, (_, base, sub) => `${base}_{${mapChars(sub, SUB_MAP)}}`);
  return out;
}

function normalizeProse(text, lang = 'vi') {
  let s = text;

  // 1. Unescape literal escaped newlines without corrupting LaTeX commands (\neq, \ne, \nu, \nabla, \not, \notin, \ni, \neg, ...)
  const literalNewlineRe =
    /\\n(?!(?:eq\b|e\b|u\b|abla\b|i\b|ot(?:in)?\b|eg\b|exists\b|ewline\b|oindent\b|ormalsize\b|less\b|gtr\b|leq\b|geq\b|subseteq\b|supseteq\b|mid\b|parallel\b|atural\b|cong\b|sim\b|approx\b|prec\b|succ\b|vdash\b|models\b))/g;
  for (let i = 0; i < 3; i++) {
    const next = s.replace(/\\r\\n/g, '\n').replace(literalNewlineRe, '\n');
    if (next === s) break;
    s = next;
  }

  // 2. Repair `$($...$)$` nested paren-math corruption
  s = s.replace(/\$\(\$([^$\n]+?)\$\)\$/g, '$($1)$');

  // 3. Repair nested `$` around `\times` and broken trailing Unicode scripts
  for (let i = 0; i < 4; i++) {
    const prev = s;
    s = s.replace(
      /(\$[^$\n]*?(?:\\le|\\ge|<=|>=|=|<|>)\s*)\$([A-Za-z0-9]+\s*\\times\s*[A-Za-z0-9]+)\$(\^\{?\d+\}?[^$\n]*\$)/g,
      '$1$2$3'
    );
    s = s.replace(
      /(\$[^$\n]*?[=+-]\s*)\$([A-Za-z0-9]+\s*\\times\s*[A-Za-z0-9]+)\$(\s*\\times[^$\n]*\$)/g,
      '$1$2$3'
    );
    s = s.replace(
      /(\$[^$\n]*?)\$\s*(\\times\s*10(?:\^\{?\d+\}?|[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+))/g,
      (_, left, right) => `${left} ${replaceUnicodeScripts(right)}$`
    );
    s = s.replace(
      /(\$[^$\n]*?)\$((?:[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+|[₀₁₂₃₄₅₆₇₈₉ᵢⱼₖₙₘ]+)(?:\s*(?:\\le|\\ge|<=|>=|<|>|=)\s*[^\s;,.)\n]+)*)/g,
      (_, left, right) => `${left}${replaceUnicodeScripts(right)}$`
    );
    s = s.replace(
      /(\$[^$\n]*?)\$\s*([₀₁₂₃₄₅₆₇₈₉ᵢⱼₖₙₘ]+\s*(?:\\le|\\ge|<=|>=|<|>|=)\s*(?:10(?:[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+|\^\{?\d+\}?)|\d+|[A-Za-z]))/g,
      (_, left, right) => `${left}${replaceUnicodeScripts(right)}$`
    );
    if (s === prev) break;
  }

  // 4. Clean Unicode scripts & minus sign inside existing inline math `$...$`
  s = s.replace(/(?<!\$)\$(?!\$)([^$\n]+?)(?<!\\)\$(?!\$)/g, (_, inner) => {
    let clean = inner.replace(/−/g, '-').replace(/×/g, '\\times ');
    clean = replaceUnicodeScripts(clean);
    clean = clean.replace(/10\^(\d+)/g, '10^{$1}');
    return `$${clean}$`;
  });

  // 5. Wrap remaining unwrapped LaTeX commands outside `$...$` / `$$...$$`
  const parts = s.split(/(\$\$[\s\S]*?\$\$|(?<!\\)\$[^$\n]+?(?<!\\)\$)/g);
  for (let i = 0; i < parts.length; i += 2) {
    let p = parts[i];
    if (!p) continue;

    // Parenthesized raw LaTeX like `(−10⁹ \le mᵢ \le 10⁹)`
    p = p.replace(/\(([^()\n$]*?\\(?:le|ge|ne|times|dots|cdot|to)\b[^()\n$]*?)\)/g, (m, inner) => {
      const clauses = inner
        .split(';')
        .map((c) => c.trim())
        .filter(Boolean)
        .map((c) => {
          let x = c.replace(/−/g, '-').replace(/×/g, '\\times ');
          x = replaceUnicodeScripts(x).replace(/10\^(\d+)/g, '10^{$1}');
          return `$${x}$`;
        });
      return clauses.length ? `(${clauses.join('; ')})` : m;
    });

    // Standalone multiplication outside math: `7 \times 3`, `2 \times 10^5`, `m \times n`
    p = p.replace(
      /((?:\d+|[A-Za-z](?:_\{\w+\}|_\w|[₀₁₂₃₄₅₆₇₈₉ᵢⱼₖₙₘ]+)?)\s*(?:\\times\s*(?:10(?:\^\{?\d+\}?|[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+)|\d+|[A-Za-z](?:_\{\w+\}|_\w|[₀₁₂₃₄₅₆₇₈₉ᵢⱼₖₙₘ]+)?))+)/g,
      (_, expr) => `$${replaceUnicodeScripts(expr.trim())}$`
    );

    // Standalone unwrapped `\le` / `\ge` / `\ne` expression
    p = p.replace(
      /([−-]?(?:10(?:\^\{?\d+\}?|[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+)|\d+|[A-Za-z](?:_\{\w+\}|_\w|[₀₁₂₃₄₅₆₇₈₉ᵢⱼₖₙₘ]+)?)(?:\s*\\(?:le|ge|ne)\s*[−-]?(?:10(?:\^\{?\d+\}?|[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+)|\d+|[A-Za-z](?:_\{\w+\}|_\w|[₀₁₂₃₄₅₆₇₈₉ᵢⱼₖₙₘ]+)?))+)/g,
      (_, expr) => `$${replaceUnicodeScripts(expr.replace(/−/g, '-').trim())}$`
    );

    // Standalone unwrapped `\dots`
    p = p.replace(/\\dots\b/g, '$\\dots$');

    parts[i] = p;
  }
  s = parts.join('');

  // 6. In English UI mode, replace leading Vietnamese `### Bài N:` headings with `### Problem N:`
  if (lang === 'en') {
    s = s.replace(/^(#{1,4}\s*)Bài\s+(\d+)\s*([:.-])/gim, '$1Problem $2$3');
  }

  return s;
}

export function normalizeMathMarkdown(md, lang = 'vi') {
  if (!md || typeof md !== 'string') return md || '';
  const segments = md.split(/(```[\s\S]*?```|`[^`\n]+`)/g);
  return segments
    .map((seg, idx) => (idx % 2 === 1 ? seg : normalizeProse(seg, lang)))
    .join('');
}
