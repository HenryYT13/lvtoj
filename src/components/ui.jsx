import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import rehypeKatex from 'rehype-katex';
import { useState } from 'react';
import { useLang } from '../i18n';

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

export function VerdictBadge({ verdict, verdictSource = null, className = '' }) {
  const { t } = useLang();
  const showSource = verdict && verdict !== 'RUNNING' && verdict !== 'PENDING';
  return (
    <span className="inline-flex items-center gap-1">
      <span title={t(`verdict_${verdict}`) || VERDICT_TITLE[verdict] || verdict}
        className={`inline-block min-w-[3rem] rounded border px-1.5 py-0.5 text-center font-mono text-xs font-bold ${VERDICT_STYLE[verdict] || VERDICT_STYLE.PENDING} ${className}`}>
        {verdict === 'RUNNING' ? '…' : verdict}
      </span>
      {showSource && verdictSource === 'server' && (
        <span
          title={t('verdict_server_tip')}
          className="rounded border border-emerald-500/40 bg-emerald-500/15 px-1 py-0.5 text-[10px] font-semibold text-emerald-400"
        >
          {t('verdict_server_badge')}
        </span>
      )}
      {showSource && verdictSource && verdictSource !== 'server' && (
        <span
          title={t('verdict_client_tip')}
          className="rounded border border-slate-700 bg-slate-800/80 px-1 py-0.5 text-[10px] font-normal text-slate-400 cursor-help"
        >
          {t('verdict_client_badge')}
        </span>
      )}
    </span>
  );
}

const DIFF = { easy: 'text-emerald-400', medium: 'text-amber-300', hard: 'text-rose-400' };
export const DifficultyLabel = ({ value }) => {
  const { t } = useLang();
  const label = value ? t(`diff_${value}`) : value;
  return <span className={`text-xs font-semibold ${DIFF[value] || ''}`}>{label}</span>;
};

export const Tags = ({ tags }) => (
  <div className="flex flex-wrap gap-1">
    {(tags || '').split(',').map((t) => t.trim()).filter(Boolean).map((t) => (
      <span key={t} className="rounded bg-slate-800 px-1.5 py-0.5 text-xs text-slate-400">{t}</span>
    ))}
  </div>
);

export function Markdown({ children }) {
  const renderWithBr = (node) => {
    if (typeof node === 'string') {
      if (!/<br\s*\/?>/i.test(node)) return node;
      const parts = node.split(/<br\s*\/?>/i);
      return parts.map((part, idx) => (
        <span key={idx}>
          {part}
          {idx < parts.length - 1 && <br />}
        </span>
      ));
    }
    if (Array.isArray(node)) {
      return node.map((c, i) => <span key={i}>{renderWithBr(c)}</span>);
    }
    return node;
  };

  return (
    <div className="statement">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          td({ children, ...props }) {
            return <td {...props}>{renderWithBr(children)}</td>;
          },
          th({ children, ...props }) {
            return <th {...props}>{renderWithBr(children)}</th>;
          },
        }}
      >
        {children || ''}
      </ReactMarkdown>
    </div>
  );
}

export function CopyButton({ text }) {
  const { t } = useLang();
  const [ok, setOk] = useState(false);
  return (
    <button className="text-xs text-slate-400 hover:text-emerald-400"
      onClick={() => { navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1200); }}>
      {ok ? t('common_copied') : t('common_copy')}
    </button>
  );
}

export const Spinner = ({ className = '' }) => (
  <span className={`inline-block h-4 w-4 animate-spin rounded-full border-2 border-slate-500 border-t-emerald-400 ${className}`} />
);

export const ErrorBox = ({ error }) => error ? <div className="rounded-md border border-rose-800 bg-rose-950/50 px-3 py-2 text-sm text-rose-300">{String(error.message || error)}</div> : null;

export const fmtTime = (iso) => {
  if (!iso) return '';
  const str = String(iso);
  const d = new Date(str.endsWith('Z') || str.includes('+') ? str : str + 'Z');
  return d.toLocaleString('vi-VN', { hour12: false });
};

export const toLocalDatetimeInput = (iso) => {
  if (!iso) return '';
  const str = String(iso);
  const d = new Date(str.endsWith('Z') || str.includes('+') ? str : str + 'Z');
  if (isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  const year = d.getFullYear();
  const month = pad(d.getMonth() + 1);
  const day = pad(d.getDate());
  const hours = pad(d.getHours());
  const mins = pad(d.getMinutes());
  return `${year}-${month}-${day}T${hours}:${mins}`;
};
export const LANG_LABEL = {
  cpp14: 'C++14',
  cpp14_themis: 'C++14-Themis',
  cpp17: 'C++17',
  cpp17_themis: 'C++17-Themis',
  cpp20: 'C++20',
  cpp20_themis: 'C++20-Themis',
  cpp26: 'C++26',
  cpp26_themis: 'C++26-Themis',
  python3: 'Python 3',
};
export const isCppLanguage = (lang) => typeof lang === 'string' && lang.startsWith('cpp');
