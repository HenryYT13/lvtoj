/**
 * Deterministic, idempotent Markdown & LaTeX/KaTeX normalizer for problem statements.
 * Mirrors backend `statement_integrity_service.normalize_statement_deterministic` so
 * preview and published rendering share one single deterministic behavior while
 * strictly preserving fenced code blocks, inline code spans, and escaped `\$`.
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

function splitGfmTableCells(row) {
  let s = row.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1);
  const cells = [];
  let cur = '';
  let inCode = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '`') {
      inCode = !inCode;
      cur += ch;
    } else if (ch === '\\' && i + 1 < s.length && s[i + 1] === '|') {
      cur += '\\|';
      i++;
    } else if (ch === '|' && !inCode) {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

function escapeTableMathPipes(line) {
  let out = '';
  const n = line.length;
  let i = 0;
  while (i < n) {
    const ch = line[i];
    if (ch === '`') {
      const end = line.indexOf('`', i + 1);
      if (end !== -1) {
        out += line.slice(i, end + 1);
        i = end + 1;
        continue;
      }
    }
    if (ch === '\\' && i + 1 < n) {
      out += line.slice(i, i + 2);
      i += 2;
      continue;
    }
    if (ch === '$' && line[i + 1] !== '$') {
      let j = i + 1;
      let found = -1;
      while (j < n) {
        if (line[j] === '\\' && j + 1 < n) {
          j += 2;
          continue;
        }
        if (line[j] === '$') {
          found = j;
          break;
        }
        j++;
      }
      if (found !== -1) {
        let inner = line.slice(i + 1, found);
        if (inner.includes('|')) {
          inner = inner.replace(/(?<!\\)\|/g, '\\vert ');
          inner = inner.replace(/\\vert\s+([=<>+\-,.\)\];])/g, '\\vert $1');
          inner = inner.replace(/\\vert\s+$/g, '\\vert');
        }
        out += `$${inner}$`;
        i = found + 1;
        continue;
      }
    }
    out += ch;
    i++;
  }
  return out;
}

function repairBrokenTables(text) {
  const lines = text.split('\n');
  const out = [];
  const sepRe = /^\s*\|?\s*:?-{1,}:?\s*(?:\|\s*:?-{1,}:?\s*)+\|?\s*$/;
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.includes('|') && i + 1 < lines.length && sepRe.test(lines[i + 1])) {
      const headerCols = splitGfmTableCells(line).length;
      out.push(line);
      out.push(lines[i + 1]);
      i += 2;
      while (i < lines.length) {
        const cur = lines[i];
        if (!cur.trim() || /^\s*(?:#{1,6}\s|[-*+]\s|```|~~~)/.test(cur)) break;
        const trimmed = cur.trim();
        if (trimmed.startsWith('|') && !trimmed.endsWith('|') && splitGfmTableCells(cur).length < headerCols) {
          let merged = trimmed;
          let j = i + 1;
          while (j < lines.length && lines[j].trim() && !/^\s*(?:#{1,6}\s|[-*+]\s|```|~~~)/.test(lines[j])) {
            merged = `${merged}<br>${lines[j].trim()}`;
            j++;
            if (merged.endsWith('|') && splitGfmTableCells(merged).length >= headerCols) break;
          }
          out.push(escapeTableMathPipes(merged));
          i = j;
          continue;
        }
        out.push(escapeTableMathPipes(cur));
        i++;
      }
      continue;
    }
    out.push(line);
    i++;
  }
  return out.join('\n');
}

function repairMathSpansScanner(text) {
  const caseA1 = /^([A-Za-z0-9]+\s*\\times\s*[A-Za-z0-9]+)\$(\^\{?\d+\}?[^$\n]*)\$/;
  const caseA2 = /^([A-Za-z0-9]+\s*\\times\s*[A-Za-z0-9]+)\$(\s*(?:\\times|=|\+|-)[^$\n]*)\$/;
  const innerEndOp1 = /(?:\\le|\\ge|<=|>=|=|<|>|\+|-)\s*$/;
  const innerEndOp2 = /[=+-]\s*$/;
  const trailTimes = /^\s*(\\times\s*10(?:\^\{?\d+\}?|[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+))/;
  const trailIneq =
    /^\s*((?:\\le\b|\\ge\b|<=|>=)\s*[−-]?(?:10(?:\^\{?\d+\}?|[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+)|\d+|[A-Za-z](?:_\{\w+\}|_\w|[₀₁₂₃₄₅₆₇₈₉ᵢⱼₖₙₘ]+)?))/;
  const trailScripts =
    /^((?:[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+|[₀₁₂₃₄₅₆₇₈₉ᵢⱼₖₙₘ]+)(?:\s*(?:\\le\b|\\ge\b|<=|>=|<|>|=)\s*[^\s;,.)\n]+)*)/;
  const trailSubIneq =
    /^\s*([₀₁₂₃₄₅₆₇₈₉ᵢⱼₖₙₘ]+\s*(?:\\le\b|\\ge\b|<=|>=|<|>|=)\s*(?:10(?:[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+|\^\{?\d+\}?)|\d+|[A-Za-z]))/;

  return text
    .split('\n')
    .map((line) => {
      const n = line.length;
      let i = 0;
      let out = '';
      while (i < n) {
        const ch = line[i];
        if (ch === '\\' && i + 1 < n) {
          out += line.slice(i, i + 2);
          i += 2;
          continue;
        }
        if (ch === '$' && i + 1 < n && line[i + 1] === '$') {
          const end = line.indexOf('$$', i + 2);
          if (end !== -1) {
            out += line.slice(i, end + 2);
            i = end + 2;
          } else {
            out += '$$';
            i += 2;
          }
          continue;
        }
        if (ch === '$') {
          let j = i + 1;
          let close = -1;
          while (j < n) {
            if (line[j] === '\\' && j + 1 < n) {
              j += 2;
              continue;
            }
            if (line[j] === '$') {
              close = j;
              break;
            }
            j++;
          }
          if (close === -1) {
            out += ch;
            i++;
            continue;
          }
          let inner = line.slice(i + 1, close);
          let pos = close + 1;
          if (innerEndOp1.test(inner)) {
            const m = caseA1.exec(line.slice(pos));
            if (m) {
              inner += m[1] + m[2];
              pos += m[0].length;
            }
          }
          if (innerEndOp2.test(inner)) {
            const m = caseA2.exec(line.slice(pos));
            if (m) {
              inner += m[1] + m[2];
              pos += m[0].length;
            }
          }
          for (let step = 0; step < 4; step++) {
            const rest = line.slice(pos);
            if (!rest) break;
            const m1 = trailTimes.exec(rest);
            if (m1) {
              inner = `${inner} ${replaceUnicodeScripts(m1[1])}`;
              pos += m1[0].length;
              continue;
            }
            const m2 = trailIneq.exec(rest);
            if (m2) {
              inner = `${inner} ${replaceUnicodeScripts(m2[1].replace(/−/g, '-'))}`;
              pos += m2[0].length;
              continue;
            }
            const m3 = trailScripts.exec(rest);
            if (m3) {
              inner = `${inner}${replaceUnicodeScripts(m3[1])}`;
              pos += m3[0].length;
              continue;
            }
            const m4 = trailSubIneq.exec(rest);
            if (m4) {
              inner = `${inner}${replaceUnicodeScripts(m4[1])}`;
              pos += m4[0].length;
              continue;
            }
            break;
          }
          out += `$${inner}$`;
          i = pos;
          continue;
        }
        out += ch;
        i++;
      }
      return out;
    })
    .join('\n');
}

function normalizeProse(text, lang = 'vi') {
  let s = text;

  // 0. Repair JSON/string-literal ASCII control-character LaTeX corruptions
  //    (\t+imes -> \times, \f+rac -> \frac, \b+egin -> \begin, $u \n eq v$ -> $u \neq v$, $|$a$| + |$b$|$)
  s = s.replace(/\t(imes)/g, '\\t$1');
  s = s.replace(/\t(ext|au|heta|riangle|ilde)\b/g, '\\t$1');
  s = s.replace(/\f(rac|orall)\b/g, '\\f$1');
  s = s.replace(/\x08(egin|inom|ig|igl|igr|ar|oldsymbol|oxed)\b/g, '\\b$1');
  s = s.replace(/\r(ight|Vert|vert|angle|ceil|floor)\b/g, '\\r$1');
  s = s.replace(/(\$[A-Za-z0-9_{}()\s]{1,24})\neq\b([^$\n]{1,24}\$)/g, '$1\\neq$2');
  s = s.replace(/\$\|\$([^$\n|]+)\$\|\s*([+-])\s*\|\$([^$\n|]+)\$\|\$/g, '$|$1| $2 |$3|$');

  // 1. Unescape literal escaped newlines without corrupting LaTeX commands (\neq, \ne, \nu, \nabla, \not, \notin, \ni, ...)
  const literalNewlineRe =
    /\\n(?!(?:eq\b|e\b|u\b|abla\b|i\b|ot(?:in)?\b|eg\b|exists\b|ewline\b|oindent\b|ormalsize\b|less\b|gtr\b|leq\b|geq\b|subseteq\b|supseteq\b|mid\b|parallel\b|atural\b|cong\b|sim\b|approx\b|prec\b|succ\b|vdash\b|models\b))/g;
  for (let i = 0; i < 3; i++) {
    const next = s.replace(/\\r\\n/g, '\n').replace(literalNewlineRe, '\n');
    if (next === s) break;
    s = next;
  }

  // 2. Fix missing space after ATX headings (excluding #include)
  s = s.replace(/^(#{1,6})(?!#|\s|include\b)(\S)/gm, '$1 $2');

  // 3. Repair `$($...$)$` nested paren-math corruption
  s = s.replace(/\$\(\$([^$\n]+?)\$\)\$/g, '$($1)$');

  // 4. Repair nested `$` around `\times` and broken trailing inequalities / Unicode scripts via exact span scanner
  s = repairMathSpansScanner(s);

  // 5. Clean double-escaped commands (outside envs), Unicode scripts & minus sign inside existing inline math `$...$`
  s = s.replace(/(?<!\$)(?<!\\)\$(?!\$)([^$\n]+?)(?<!\\)\$(?!\$)/g, (_, inner) => {
    let clean = inner.replace(/\t(o)\b/g, '\\t$1');
    if (!clean.includes('\\begin{')) {
      clean = clean.replace(
        /\\\\(le|leq|ge|geq|ne|neq|times|dots|ldots|cdots|frac|sqrt|sum|prod|binom|pmod|text|in|notin|infty|cdot|vert|lvert|rvert)\b/g,
        '\\$1'
      );
    }
    clean = clean.replace(/−/g, '-').replace(/×/g, '\\times ');
    clean = replaceUnicodeScripts(clean);
    clean = clean.replace(/10\^(\d+)/g, '10^{$1}');
    return `$${clean}$`;
  });

  // 6. Wrap remaining unwrapped LaTeX commands outside `$...$` / `$$...$$`
  const parts = s.split(/(\$\$[\s\S]*?\$\$|(?<!\\)\$[^$\n]+?(?<!\\)\$)/g);
  for (let i = 0; i < parts.length; i += 2) {
    let p = parts[i];
    if (!p) continue;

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

    // Re-split so spans newly wrapped above are never double-wrapped into `$$...$$`
    const subParts = p.split(/(\$\$[\s\S]*?\$\$|(?<!\\)\$[^$\n]+?(?<!\\)\$)/g);
    for (let si = 0; si < subParts.length; si += 2) {
      let sp = subParts[si];
      if (!sp) continue;
      sp = sp.replace(
        /((?:\d+|[A-Za-z](?:_\{\w+\}|_\w|[₀₁₂₃₄₅₆₇₈₉ᵢⱼₖₙₘ]+)?)\s*(?:\\times\s*(?:10(?:\^\{?\d+\}?|[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+)|\d+|[A-Za-z](?:_\{\w+\}|_\w|[₀₁₂₃₄₅₆₇₈₉ᵢⱼₖₙₘ]+)?))+)/g,
        (_, expr) => `$${replaceUnicodeScripts(expr.trim())}$`
      );
      sp = sp.replace(
        /([−-]?(?:10(?:\^\{?\d+\}?|[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+)|\d+|[A-Za-z](?:_\{\w+\}|_\w|[₀₁₂₃₄₅₆₇₈₉ᵢⱼₖₙₘ]+)?)(?:\s*\\(?:le|ge|ne)\s*[−-]?(?:10(?:\^\{?\d+\}?|[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+)|\d+|[A-Za-z](?:_\{\w+\}|_\w|[₀₁₂₃₄₅₆₇₈₉ᵢⱼₖₙₘ]+)?))+)/g,
        (_, expr) => `$${replaceUnicodeScripts(expr.replace(/−/g, '-').trim())}$`
      );
      sp = sp.replace(/\\dots\b/g, '$\\dots$');
      subParts[si] = sp;
    }

    parts[i] = subParts.join('');
  }
  s = parts.join('');

  // 7. In English UI mode, replace leading Vietnamese `### Bài N:` headings with `### Problem N:`
  if (lang === 'en') {
    s = s.replace(/^(#{1,4}\s*)Bài\s+(\d+)\s*([:.-])/gim, '$1Problem $2$3');
  }

  return s;
}

export function normalizeMathMarkdown(md, lang = 'vi') {
  if (!md || typeof md !== 'string') return md || '';
  // Split ONLY by fenced code blocks first so GFM tables with inline-code headers stay intact
  const fenceSegs = md.split(/(```[\s\S]*?```|~~~[\s\S]*?~~~)/g);
  return fenceSegs
    .map((fseg, fidx) => {
      if (fidx % 2 === 1) return fseg;
      const inlineSegs = fseg.split(/(`[^`\n]+`)/g);
      const rebuilt = inlineSegs
        .map((seg, idx) => (idx % 2 === 1 ? seg : normalizeProse(seg, lang)))
        .join('');
      return repairBrokenTables(rebuilt);
    })
    .join('');
}
