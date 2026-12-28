import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import { api } from '../api';
import { useAuth } from '../auth';
import { appConfirm } from './AppDialog';
import { useLang } from '../i18n';
import { useTheme } from '../theme';
import { ErrorBox, LANG_LABEL, Spinner, VerdictBadge, fmtTime, isCppLanguage } from './ui';

export default function SubmissionModal({ submissionId, onClose, onDeleted }) {
  const { user } = useAuth();
  const { t } = useLang();
  const { theme } = useTheme();
  const [s, setS] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [rejudging, setRejudging] = useState(false);

  useEffect(() => {
    if (!submissionId) return;
    setLoading(true);
    setError(null);
    api(`/submissions/${submissionId}`)
      .then(setS)
      .catch(setError)
      .finally(() => setLoading(false));
  }, [submissionId]);

  if (!submissionId) return null;

  const handleCopy = async () => {
    if (s?.source_code) {
      await navigator.clipboard.writeText(s.source_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleRejudge = async () => {
    if (!s || rejudging) return;
    setRejudging(true);
    setError(null);
    try {
      const updated = await api(`/submissions/${s.id}/rejudge`, { method: 'POST' });
      setS((prev) => (prev ? { ...prev, ...updated } : updated));
    } catch (e) {
      setError(e);
    } finally {
      setRejudging(false);
    }
  };

  const handleDelete = async () => {
    if (!s) return;
    const ok = await appConfirm(t('sub_delete_confirm', { id: s.id }), t('sub_delete_title'), { isDanger: true });
    if (!ok) return;
    setDeleting(true);
    try {
      await api(`/submissions/${s.id}`, { method: 'DELETE' });
      onDeleted?.(s.id);
      onClose();
    } catch (e) {
      setError(e);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 animate-modal-backdrop"
      onClick={onClose}
    >
      <div
        className="card w-full max-w-4xl max-h-[92vh] flex flex-col border border-sky-500/30 bg-slate-900 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9),0_0_35px_-5px_rgba(14,165,233,0.2)] rounded-2xl overflow-hidden animate-modal-bounce"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between border-b border-slate-800 bg-slate-950/80 px-5 py-3.5 gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/20 text-sky-400 font-mono font-bold text-sm">
              #{submissionId}
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-slate-100 text-sm">
                  {t('sub_modal_title', { id: submissionId })}
                </h3>
                {s && <VerdictBadge verdict={s.verdict} verdictSource={s.verdict_source} />}
                {s && s.score != null && (
                  <span className="rounded bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-xs font-bold font-mono text-emerald-300">
                    {s.score} {t('pdet_score_unit')}
                  </span>
                )}
              </div>
              {s && (
                <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-2">
                  <span>{t('sub_modal_user')} <strong className="text-slate-200">{s.username}</strong></span>
                  <span>•</span>
                  <span>{t('sub_modal_problem')} <strong className="text-emerald-400 font-mono">[{s.problem_code}]</strong> {s.problem_title}</span>
                  <span>•</span>
                  <span>{fmtTime(s.created_at)}</span>
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {s && (
              <>
                {s && s.verdict === 'AC' && (user?.id === s.user_id || user?.role === 'admin') && (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const r = await api(`/submissions/${s.id}/share`, { method: 'POST' });
                        setS((prev) => (prev ? { ...prev, is_shared: r.is_shared } : prev));
                      } catch (e) {
                        setError(e);
                      }
                    }}
                    className={`btn-secondary text-xs px-2.5 py-1.5 ${
                      s.is_shared
                        ? 'border-emerald-500/40 text-emerald-300'
                        : 'border-slate-700 text-slate-300'
                    }`}
                    title={t('sub_modal_share_tip')}
                  >
                    {s.is_shared ? t('sub_modal_share_on') : t('sub_modal_share_off')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCopy}
                  className="btn-secondary text-xs px-2.5 py-1.5 flex items-center gap-1.5 border-slate-700 hover:border-slate-600"
                >
                  <span>{copied ? t('common_copied') : t('common_copy_code')}</span>
                </button>
                <Link
                  to={`/submissions/${s.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-secondary text-xs px-2.5 py-1.5 flex items-center gap-1 text-sky-400 hover:text-sky-300 border-sky-500/30"
                  title={t('common_fullscreen')}
                >
                  <span>{t('common_fullscreen')}</span>
                </Link>
                {user?.role === 'admin' && (
                  <>
                    <button
                      type="button"
                      disabled={rejudging}
                      onClick={handleRejudge}
                      className="btn-secondary text-xs px-2.5 py-1.5 border-amber-500/40 text-amber-300 hover:bg-amber-950/40"
                      title={t('sub_modal_rejudge_tip')}
                    >
                      {rejudging ? '⏳...' : t('sub_modal_rejudge')}
                    </button>
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={handleDelete}
                      className="btn-danger text-xs px-2.5 py-1.5"
                      title={t('sub_delete_btn')}
                    >
                      {deleting ? '...' : `🗑 ${t('sub_delete_btn')}`}
                    </button>
                  </>
                )}
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="text-slate-400 hover:text-white p-1 rounded hover:bg-slate-800 transition"
              title={t('dlg_close')}
            >
              ✕
            </button>
          </div>
        </div>

        {/* Sub-bar with stats */}
        {s && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/60 px-5 py-2 text-xs font-mono text-slate-300">
            <div className="flex items-center gap-4">
              <span>
                {t('sub_modal_lang')} <span className="font-bold text-sky-400">{LANG_LABEL[s.language] || s.language}</span>
              </span>
              <span>
                {t('sub_modal_tests')} <span className={s.passed_tests === s.total_tests && s.total_tests > 0 ? 'text-emerald-400 font-bold' : 'text-slate-200 font-bold'}>{s.passed_tests}/{s.total_tests}</span>
              </span>
              <span>
                {t('sub_modal_time')} <span className="text-slate-200 font-bold">{s.verdict === 'CE' ? '—' : `${s.execution_time_ms} ms`}</span>
              </span>
            </div>
            <div className="text-slate-400 text-[11px]">
              {s.user_id ? `User ID: ${s.user_id}` : ''}
            </div>
          </div>
        )}

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {loading && (
            <div className="py-20 text-center">
              <Spinner className="h-6 w-6" />
              <p className="mt-3 text-xs text-slate-400">{t('sub_modal_loading', { id: submissionId })}</p>
            </div>
          )}

          <ErrorBox error={error} />

          {s && s.compile_output && (
            <div className="rounded-lg border border-rose-800/60 bg-rose-950/30 p-3 text-xs">
              <div className="font-bold text-rose-300 mb-1 flex items-center gap-1.5">
                <span>⚠️</span>
                <span>{t('sub_modal_ce')}</span>
              </div>
              <pre className="font-mono text-rose-200 whitespace-pre-wrap overflow-x-auto max-h-40 p-2 bg-slate-950/80 rounded border border-rose-900/50">
                {s.compile_output}
              </pre>
            </div>
          )}

          {s && (
            <div className="card border border-slate-800 rounded-lg overflow-hidden shadow-inner">
              <div className="bg-slate-950 px-3 py-1.5 border-b border-slate-800/80 text-[11px] font-mono text-slate-400 flex items-center justify-between">
                <span>{t('sub_modal_source')} ({LANG_LABEL[s.language] || s.language})</span>
                <span className="text-slate-500">{t('sub_modal_lines', { count: s.source_code?.split('\n').length || 0 })}</span>
              </div>
              <Editor
                height="480px"
                theme={theme === 'white' ? 'light' : 'vs-dark'}
                language={isCppLanguage(s.language) ? 'cpp' : 'python'}
                value={s.source_code}
                options={{
                  readOnly: true,
                  minimap: { enabled: false },
                  fontSize: 13,
                  lineNumbers: 'on',
                  scrollBeyondLastLine: false,
                  automaticLayout: true,
                }}
              />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-slate-800 bg-slate-950 px-5 py-2.5 flex items-center justify-between text-xs text-slate-400">
          <span>{t('sub_modal_esc_hint')}</span>
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary text-xs px-3 py-1"
          >
            {t('common_close')}
          </button>
        </div>
      </div>
    </div>
  );
}
