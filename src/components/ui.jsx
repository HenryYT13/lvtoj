import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import rehypeKatex from 'rehype-katex';
import { useState } from 'react';

const VERDICT_STYLE = {
  AC: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40',
  WA: 'bg-rose-500/15 text-rose-400 border-rose-500/40',
  TLE: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  RTE: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/40',
  CE: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
  MLE: 'bg-orange-500/15 text-orange-300 border-orange-500/40',
  RUNNING: 'bg-slate-500/15 text-slate-300 border-slate-500/40 animate-pulse',
  PENDING: 'bg-slate-700/30 text-slate-500 border-slate-700',
};
const VERDICT_TITLE = { AC: 'Accepted', WA: 'Wrong Answer', TLE: 'Time Limit Exceeded', RTE: 'Runtime Error', CE: 'Compilation Error', MLE: 'Memory Limit Exceeded', RUNNING: 'Running', PENDING: 'Pending' };

export function VerdictBadge({ verdict, className = '' }) {
  return (
    <span title={VERDICT_TITLE[verdict] || verdict}
      className={`inline-block min-w-[3rem] rounded border px-1.5 py-0.5 text-center font-mono text-xs font-bold ${VERDICT_STYLE[verdict] || VERDICT_STYLE.PENDING} ${className}`}>
      {verdict === 'RUNNING' ? '…' : verdict}
    </span>
  );
}

const DIFF = { easy: 'text-emerald-400', medium: 'text-amber-300', hard: 'text-rose-400' };
export const DifficultyLabel = ({ value }) => <span className={`text-xs font-semibold capitalize ${DIFF[value] || ''}`}>{value}</span>;

export const Tags = ({ tags }) => (
  <div className="flex flex-wrap gap-1">
    {(tags || '').split(',').map((t) => t.trim()).filter(Boolean).map((t) => (
      <span key={t} className="rounded bg-slate-800 px-1.5 py-0.5 text-xs text-slate-400">{t}</span>
    ))}
  </div>
);

export function Markdown({ children }) {
  return (
    <div className="statement">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          td({ children, ...props }) {
            const renderWithBr = (item) => {
              if (typeof item === 'string' && item.includes('<br')) {
                const parts = item.split(/<br\s*\/?>/i);
                return parts.map((part, idx) => (
                  <span key={idx}>
                    {part}
                    {idx < parts.length - 1 && <br />}
                  </span>
                ));
              }
              return item;
            };

            return (
              <td {...props}>
                {Array.isArray(children)
                  ? children.map((c, i) => <span key={i}>{renderWithBr(c)}</span>)
                  : renderWithBr(children)}
              </td>
            );
          },
        }}
      >
        {children || ''}
      </ReactMarkdown>
    </div>
  );
}

export function CopyButton({ text }) {
  const [ok, setOk] = useState(false);
  return (
    <button className="text-xs text-slate-400 hover:text-emerald-400"
      onClick={() => { navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1200); }}>
      {ok ? '✓ Copied' : 'Copy'}
    </button>
  );
}

export const Spinner = ({ className = '' }) => (
  <span className={`inline-block h-4 w-4 animate-spin rounded-full border-2 border-slate-500 border-t-emerald-400 ${className}`} />
);

export const ErrorBox = ({ error }) => error ? <div className="rounded-md border border-rose-800 bg-rose-950/50 px-3 py-2 text-sm text-rose-300">{String(error.message || error)}</div> : null;

export const fmtTime = (iso) => {
  const d = new Date(iso.endsWith('Z') ? iso : iso + 'Z');
  return d.toLocaleString('vi-VN', { hour12: false });
};
export const LANG_LABEL = { cpp17: 'C++17', python3: 'Python 3' };
