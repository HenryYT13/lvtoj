/**
 * Client-side sanitizer for Competitive Programming Problem Statements.
 * Cleans placeholders, standardizes headings, normalizes LaTeX math and file I/O names.
 */
export function sanitizeStatement(md = '', ioFilename = '', lang = 'vi') {
  if (!md) return '';
  let res = md;

  // 0. Unescape literal escaped newlines from JSON/LLM output without corrupting LaTeX commands (\neq, \ne, \nu, \nabla, \not, \notin, \ni, ...)
  const literalNewlineRe =
    /\\n(?!(?:eq\b|e\b|u\b|abla\b|i\b|ot(?:in)?\b|eg\b|exists\b|ewline\b|oindent\b|ormalsize\b|less\b|gtr\b|leq\b|geq\b|subseteq\b|supseteq\b|mid\b|parallel\b|atural\b|cong\b|sim\b|approx\b|prec\b|succ\b|vdash\b|models\b))/g;
  for (let iter = 0; iter < 5; iter++) {
    const next = res.replace(/\\r\\n/g, '\n').replace(literalNewlineRe, '\n');
    if (next === res) break;
    res = next;
  }

  // 0b. Strip score notation and standardize H3 title line (preserving English "Problem N:" when lang==='en')
  const statementLines = res.split('\n');
  if (statementLines.length > 0) {
    const firstLine = statementLines[0].trim();
    const m_h = firstLine.match(/^(?:###\s*)?(Bài|Câu|BÀI|CÂU|Problem|Task)\s*0?(\d+)[^:\n\.]*[\.:\)]\s*([^\n]+)/i);
    if (m_h) {
      const rawLabel = m_h[1];
      const num = m_h[2];
      let name = m_h[3].trim();
      name = name.replace(/\s*\(\s*(?:\d+[,\.]\d+|\d+)\s*(?:điểm|đ|points?)\s*\)\s*/gi, ' ').trim();
      name = name.replace(/\s+([.:])/g, '$1').trim();
      name = name.replace(/^[-–—:\.]\s*/, '').trim();
      const useEn = lang === 'en' || /^(?:problem|task)$/i.test(rawLabel);
      statementLines[0] = `### ${useEn ? 'Problem' : 'Bài'} ${num}: ${name}`;
      res = statementLines.join('\n');
    }
  }

  res = res.replace(/^(###[^\n]+)$/gm, (heading) => {
    let s = heading.replace(/\s*\(\s*(?:\d+[,\.]\d+|\d+)\s*(?:điểm|đ)\s*\)\s*/gi, ' ');
    s = s.replace(/\s+([.:])/g, '$1');
    s = s.replace(/\s*-\s*/g, ' - ');
    s = s.replace(/\s{2,}/g, ' ');
    s = s.replace(/^(###\s*(?:Bài|Câu|BÀI|CÂU|Problem|Task)\s*\d+)\s+([A-Za-zÀ-ỹ0-9])/i, '$1: $2');
    return s.trim();
  });

  // 0c. Protect HTML <br> tags so math regexes never corrupt them into <$br>1$ or <br >
  res = res.replace(/<br\s*\/?>/gi, '___HTML_BR___');

  // 1. Resolve target I/O filename
  let targetIo = (ioFilename || '').trim().toUpperCase();
  if (!targetIo) {
    const m = res.match(/\b([A-Za-z0-9_-]+)\.(?:INP|inp)\b/i);
    if (m) targetIo = m[1].toUpperCase();
  }

  // 2. Clean any placeholder `<TÊN_BÀI>.INP`, `[MÃ_BÀI]`.INP, `<TÊN_BÀI>`.INP etc.
  if (targetIo) {
    res = res.replace(
      /[`<\[]+\s*(?:TÊN\s*BÀI|TEN\s*BAI|TÊN_BÀI|TEN_BAI|TÊN_FILE|TEN_FILE|MÃ_BÀI|MA_BAI|BÀI|BAI|NAME|PROBLEM_CODE|MÃ_FILE|TEN_INPUT|TEN_OUTPUT)\s*[`>\]]*\s*\.\s*(INP|inp)`?/gi,
      `\`${targetIo}.INP\``
    );
    res = res.replace(
      /[`<\[]+\s*(?:TÊN\s*BÀI|TEN\s*BAI|TÊN_BÀI|TEN_BAI|TÊN_FILE|TEN_FILE|MÃ_BÀI|MA_BAI|BÀI|BAI|NAME|PROBLEM_CODE|MÃ_FILE|TEN_INPUT|TEN_OUTPUT)\s*[`>\]]*\s*\.\s*(OUT|out|ans)`?/gi,
      `\`${targetIo}.OUT\``
    );
    res = res.replace(
      /<\s*(?:TÊN\s*BÀI|TEN\s*BAI|TÊN_BÀI|TEN_BAI|TÊN_FILE|TEN_FILE|MÃ_BÀI|MA_BAI)\s*>/gi,
      targetIo
    );
  }

  // 3. Capitalize and backtick all I/O files: `CAPSO`.INP -> `CAPSO.INP`, capso.inp -> `CAPSO.INP`
  res = res.replace(/`([A-Za-z0-9_-]+)`\.(INP|OUT|inp|out|ans)`?/gi, (_, name, ext) => `\`${name.toUpperCase()}.${ext.toUpperCase()}\``);
  res = res.replace(/`([A-Za-z0-9_-]+)\.(INP|OUT|inp|out|ans)`/gi, (_, name, ext) => `\`${name.toUpperCase()}.${ext.toUpperCase()}\``);
  res = res.replace(/(?<!`)\b([A-Za-z0-9_-]+)\.(INP|OUT|inp|out)\b(?!`)/gi, (_, name, ext) => `\`${name.toUpperCase()}.${ext.toUpperCase()}\``);

  // 4. Standardize H4 headings
  res = res.replace(/^(\s*(?:#{2,4}\s*|\*\*)?(Yêu cầu|YÊU CẦU)(?:\*\*)?(?:\s*[:：]|\s*))$/gm, '\n\n#### Yêu cầu\n');
  res = res.replace(/^(\s*(?:#{2,4}\s*|\*\*)?(Dữ liệu vào|Dữ liệu|DỮ LIỆU VÀO|DỮ LIỆU)(?:\*\*)?(?:\s*[:：]|\s*))$/gm, '\n\n#### Dữ liệu vào\n');
  res = res.replace(/^(\s*(?:#{2,4}\s*|\*\*)?(Kết quả ra|Kết quả|KẾT QUẢ RA|KẾT QUẢ)(?:\*\*)?(?:\s*[:：]|\s*))$/gm, '\n\n#### Kết quả\n');
  res = res.replace(/^(\s*(?:#{2,4}\s*|\*\*)?(Ví dụ|VÍ DỤ)(?:\*\*)?(?:\s*[:：]|\s*))$/gm, '\n\n#### Ví dụ\n');
  res = res.replace(/^(\s*(?:#{2,4}\s*|\*\*)?(Giới hạn|Ràng buộc|GIỚI HẠN|RÀNG BUỘC|Subtasks?|SUBTASKS?)(?:\*\*)?(?:\s*[:：]|\s*))$/gm, '\n\n#### Giới hạn\n');
  res = res.replace(/(####\s*Ví dụ\s*\n+)(?:(?:Ví dụ|VÍ DỤ)\s*[:：]?\s*\n+)+/gi, '$1');

  if (!res.includes('#### Dữ liệu vào')) {
    res = res.replace(/(?:^|\n)(Đọc từ file\s+[`A-Za-z0-9_.-]+)/g, '\n\n#### Dữ liệu vào\n$1');
  }

  // 5. Split merged bullet lines: "Dòng 1: ... • Dòng 2: ..."
  res = res.replace(/([.;])\s*[•*+-]\s*(Dòng\s+\d+|Test\s+\d+|Subtask\s+\d+|Thẻ\s+\d+)/g, '$1\n- $2');
  res = res.replace(/(?<=\))\s*[•*+-]\s*(Dòng\s+\d+|Test\s+\d+|Subtask\s+\d+|Thẻ\s+\d+)/g, '\n- $1');
  res = res.replace(/^\s*[•*+]\s+/gm, '- ');

  // 6. Common sequences: a1, a2, ..., an -> $a_1, a_2, \dots, a_n$ or a1, ..., an -> $a_1, \dots, a_n$
  res = res.replace(
    /(^|[\s(])\$?\s*([a-zA-Z])_?\s*1\s*\$?\s*(?:,\s*\$?\s*(?:\2)_?\s*2\s*\$?)?\s*,\s*(?:\\dots|…|(?:\.\s*){3,})\s*,\s*\$?\s*(?:\2)_?\s*([nmkNMKL-Z])\s*\$?([)\s.,]|$)/gi,
    (match, lead, v, idx, trail) => {
      const hasTwo = /_?\s*2/.test(match);
      const mid = hasTwo
        ? `${v.toLowerCase()}_1, ${v.toLowerCase()}_2, \\dots, ${v.toLowerCase()}_${idx.toLowerCase()}`
        : `${v.toLowerCase()}_1, \\dots, ${v.toLowerCase()}_${idx.toLowerCase()}`;
      let t = trail;
      if (t.startsWith('(')) t = ' ' + t;
      return `${lead}$${mid}$${t}`;
    }
  );

  // Helper to ensure we never wrap inside an existing $...$ or $$...$$
  const isInsideMath = (str, offset) => {
    const prefix = str.slice(0, offset).replace(/\$\$/g, '');
    return (prefix.match(/(?<!\\)\$/g) || []).length % 2 === 1;
  };

  // 7. Arithmetic between variables: ai + aj -> $a_i + a_j$
  res = res.replace(/\b([a-z])([ijk])\s*([+\-*/])\s*([a-z])([ijk])\b/g, (match, a, i1, op, b, i2, offset, str) => {
    if (isInsideMath(str, offset)) return match;
    return `$${a}_${i1} ${op} ${b}_${i2}$`;
  });

  // 7b. Format common variable mentions in problem statements
  res = res.replace(/\bchứa\s+(?:hai\s+số\s+nguyên|số\s+nguyên)\s+([a-zA-Z])\s*,\s*([a-zA-Z])\b/gi, 'chứa hai số nguyên $$$1, $2$');
  res = res.replace(/\bchứa\s+([nmkNMKhH])\s+số\s+nguyên\b/gi, 'chứa $$$1$ số nguyên');
  res = res.replace(/\bdãy\s+([a-zA-Z])\s+gồm\s+([nmkNMKhH])\s+số\s+nguyên\b/gi, 'dãy $$$1$ gồm $$$2$ số nguyên');

  // 8. In math contexts: (1 <= ai <= 10^6; 1 <= k <= 10^9), (|ai| <= 10^9)
  res = res.replace(/\(([a-zA-Z0-9_\^\{\}\s,\\\+\-\*\/<>=;|\.×–-]+)\)/g, (match, inner) => {
    if (/<[=\s]|>[=\s]|\\le|\\ge|=|\b[nmkijkxyab]\b|\\times|×|\*|10\^|\|/.test(inner)) {
      let clauses = inner.split(';').map((c) => {
        let s = c.trim().replace(/<=/g, '\\le ').replace(/>=/g, '\\ge ').replace(/×|\*/g, '\\times ');
        s = s.replace(/10\^(\d+)/g, '10^{$1}');
        s = s.replace(/\b([a-zA-Z])([ijk])\b/g, '$1_$2');
        s = s.replace(/\$+/g, '');
        return `$${s.trim()}$`;
      });
      return `(${clauses.join('; ')})`;
    }
    return match;
  });

  // 9. Relational chains: 1 < n <= 10^6, 10^3 < n <= 10^6
  res = res.replace(
    /(?<!\$)\b((?:10\^\{\d+\}|10\^\d+|\d+|[a-zA-Z]_[a-zA-Z0-9]+|(?!(?:br|span|div)\b)[a-zA-Z]+)\s*(?:<=|>=|(?<!<)<(?!br)|(?<!>)>(?!br)|\\le|\\ge)\s*(?:10\^\{\d+\}|10\^\d+|\d+|[a-zA-Z]_[a-zA-Z0-9]+|(?!(?:br|span|div)\b)[a-zA-Z]+)(?:\s*(?:<=|>=|(?<!<)<(?!br)|(?<!>)>(?!br)|\\le|\\ge)\s*(?:10\^\{\d+\}|10\^\d+|\d+|[a-zA-Z]_[a-zA-Z0-9]+|(?!(?:br|span|div)\b)[a-zA-Z]+))*)\b(?!\$)/g,
    (match, p1, offset, str) => {
      if (isInsideMath(str, offset)) return match;
      let s = match.replace(/<=/g, '\\le ').replace(/>=/g, '\\ge ');
      s = s.replace(/10\^(\d+)/g, '10^{$1}');
      return `$${s}$`;
    }
  );

  // 9b. Chains with comma-separated variables: 1 \le r, a, b \le 10^3
  res = res.replace(
    /(?<!\$)\b(\d+|[a-zA-Z]_[a-zA-Z0-9]+|[a-zA-Z])\s*(?:\\le|\\ge|<|>|<=|>=)\s*([a-zA-Z](?:\s*,\s*[a-zA-Z])+)\s*(?:\\le|\\ge|<|>|<=|>=)\s*(\d+(?:\^\{?\d+\}?)?|[a-zA-Z])(?!\$)/g,
    (match, p1, p2, p3, offset, str) => {
      if (isInsideMath(str, offset)) return match;
      let s = match.replace(/<=/g, '\\le ').replace(/>=/g, '\\ge ');
      s = s.replace(/10\^(\d+)/g, '10^{$1}');
      return `$${s}$`;
    }
  );

  // 9c. Mathematical constraints in bullet lists under Giới hạn:
  // e.g. - 1 \le r, a, b \le 10^3. or - r, a, b \le 10^3 or - n \le 10^6
  res = res.replace(
    /^(\s*-\s+)(?!\$)([a-zA-Z0-9_,\s\^\{\}\\\+\-\*\/<>=]+(?:\\le|\\ge|<=|>=|<|>)[a-zA-Z0-9_,\s\^\{\}\\\+\-\*\/<>=]+)([\.;]?\s*)$/gm,
    (match, prefix, expr, suffix) => {
      if (expr.includes('$')) return match;
      let s = expr.trim().replace(/<=/g, '\\le ').replace(/>=/g, '\\ge ');
      s = s.replace(/10\^(\d+)/g, '10^{$1}');
      return `${prefix}$${s}$${suffix}`;
    }
  );

  // 10. Fix table linebreaks (\n -> <br>)
  const lines = res.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      lines[i] = lines[i].replace(/\\n/g, '<br>');
    }
  }
  res = lines.join('\n');

  // 10b. Restore protected HTML <br> tags
  res = res.replace(/___HTML_BR___/g, '<br>');

  // 11. Collapse 3+ consecutive dollars to $$ (preserve $$ block math)
  res = res.replace(/\${3,}/g, () => '$$');
  res = res.replace(/\$([a-zA-Z0-9_\^\{\}]+)\$\(/g, '$$$1$ (');
  res = res.replace(/\n{3,}/g, '\n\n');

  return res.trim();
}
