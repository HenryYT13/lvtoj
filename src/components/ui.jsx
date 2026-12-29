import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import rehypeKatex from 'rehype-katex';
import { Component, useMemo, useRef, useState } from 'react';
import { useLang } from '../i18n';
import { normalizeMathMarkdown } from '../utils/mathNormalizer';
import { KATEX_OPTIONS, rehypeIsolateKatexErrors, safeUrlTransform } from '../utils/statementRendererConfig';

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

class MarkdownErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(err) {
    this.props.onRenderError?.({ expression: '', message: String(err?.message || 'Markdown render error') });
  }

  componentDidUpdate(prevProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <pre className="whitespace-pre-wrap rounded-lg border border-amber-500/30 bg-amber-950/20 p-3 text-xs text-slate-200 font-sans leading-relaxed">
          {this.props.fallbackText}
        </pre>
      );
    }
    return this.props.children;
  }
}

export function Markdown({ children, langOverride = null, raw = false, onRenderError = null }) {
  const { lang } = useLang();
  const effectiveLang = langOverride || lang;
  const text = typeof children === 'string' ? children : '';
  const content = raw ? text : normalizeMathMarkdown(text, effectiveLang);
  const reportedRef = useRef(new Set());

  const rehypePlugins = useMemo(() => {
    const handleErr = onRenderError
      ? (info) => {
          const key = `${info.expression}|${info.message}`;
          if (reportedRef.current.has(key)) return;
          reportedRef.current.add(key);
          onRenderError(info);
        }
      : null;
    return [
      [rehypeKatex, KATEX_OPTIONS],
      [rehypeIsolateKatexErrors, { onRenderError: handleErr }],
    ];
  }, [onRenderError]);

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
      <MarkdownErrorBoundary resetKey={content} fallbackText={content} onRenderError={onRenderError}>
        <ReactMarkdown
          remarkPlugins={[remarkGfm, remarkMath]}
          rehypePlugins={rehypePlugins}
          urlTransform={safeUrlTransform}
          components={{
            td({ children, ...props }) {
              return <td {...props}>{renderWithBr(children)}</td>;
            },
            th({ children, ...props }) {
              return <th {...props}>{renderWithBr(children)}</th>;
            },
          }}
        >
          {content}
        </ReactMarkdown>
      </MarkdownErrorBoundary>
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

export function localizeApiError(error, t) {
  if (!error) return '';
  const code = typeof error === 'object' ? error.code : null;
  if (code) {
    const map = {
      API_UNREACHABLE: 'err_api_unreachable',
      JUDGE_OFFLINE: 'err_judge_offline',
      JUDGE_NOT_CONFIGURED: 'err_judge_not_configured',
      JUDGE_ERROR: 'err_judge_error',
      VPS_JUDGE_UNAVAILABLE: 'err_vps_judge_unavailable',
      VPS_JUDGE_NOT_CONFIGURED: 'err_vps_judge_not_configured',
      VPS_JUDGE_QUEUE_FULL: 'err_vps_judge_queue_full',
      VPS_JUDGE_QUEUE_TIMEOUT: 'err_vps_judge_queue_timeout',
      SANDBOX_UNAVAILABLE: 'err_vps_judge_unavailable',
    };
    if (map[code]) return t(map[code]);
  }
  const raw = String(error.message || error);
  if (/Không thể kết nối tới máy chủ API/i.test(raw)) return t('err_api_unreachable');
  if (/Không kết nối được tới Docker Judge|Tất cả các node Docker Judge đều không khả dụng|Unable to reach the judge server|All judge nodes are currently unavailable/i.test(raw)) {
    return t('err_judge_offline');
  }
  if (/Không kết nối được tới máy chủ chấm bài VPS|VPS judge server is currently unavailable/i.test(raw)) {
    return t('err_vps_judge_unavailable');
  }
  if (/Máy chủ chấm bài Docker .* chưa được cấu hình/i.test(raw)) {
    return t('err_judge_not_configured');
  }
  if (/VPS Judging Mode đang bật nhưng máy chủ chấm bài VPS/i.test(raw)) {
    return t('err_vps_judge_not_configured');
  }
  return raw;
}

export const ErrorBox = ({ error }) => {
  const { t } = useLang();
  if (!error) return null;
  return (
    <div className="rounded-md border border-rose-800 bg-rose-950/50 px-3 py-2 text-sm text-rose-300">
      {localizeApiError(error, t)}
    </div>
  );
};

export function JudgeStatusBadge({ judge, onRefresh }) {
  const { t } = useLang();
  const status = judge?.status || 'unknown';
  const mode = judge?.activeMode;
  const targetLabel = mode === 'vps'
    ? t('judge_target_vps')
    : mode === 'home'
      ? t('judge_target_home')
      : t('judge_target_unknown');

  const styleMap = {
    online: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
    degraded: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
    offline: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
    checking: 'border-slate-700 bg-slate-800/60 text-slate-300',
    unknown: 'border-slate-700 bg-slate-800/60 text-slate-400',
  };
  const dotMap = {
    online: 'bg-emerald-400',
    degraded: 'bg-amber-400',
    offline: 'bg-rose-400',
    checking: 'bg-sky-400 animate-pulse',
    unknown: 'bg-slate-500',
  };
  const labelMap = {
    online: t('judge_state_online'),
    degraded: t('judge_state_degraded'),
    offline: t('judge_state_offline'),
    checking: t('judge_state_checking'),
    unknown: t('judge_state_unknown'),
  };

  const tooltip = mode === 'vps' && status === 'online'
    ? t('judge_vps_queue_tip', {
        active: judge.activeJobs ?? 0,
        max: judge.maxConcurrentJobs ?? 1,
        queued: judge.queuedJobs ?? 0,
        maxQueue: judge.maxQueueSize ?? 20,
      })
    : `${targetLabel}: ${labelMap[status]}`;

  return (
    <button
      type="button"
      onClick={() => onRefresh?.({ showChecking: true })}
      title={tooltip}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium transition hover:brightness-110 ${styleMap[status] || styleMap.unknown}`}
    >
      <span className={`h-2 w-2 rounded-full ${dotMap[status] || dotMap.unknown}`} />
      <span>{targetLabel}</span>
      <span className="opacity-80">· {labelMap[status]}</span>
      {mode === 'vps' && status === 'online' && (judge.queuedJobs > 0 || judge.activeJobs > 0) && (
        <span className="ml-0.5 font-mono text-[10px] opacity-90">
          ({judge.activeJobs}/{judge.maxConcurrentJobs}{judge.queuedJobs > 0 ? ` +${judge.queuedJobs}` : ''})
        </span>
      )}
    </button>
  );
}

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
