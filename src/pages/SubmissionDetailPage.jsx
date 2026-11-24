import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import { api } from '../api';
import { useAuth } from '../auth';
import { useLang } from '../i18n';
import { useTheme } from '../theme';
import { ErrorBox, LANG_LABEL, Spinner, VerdictBadge, fmtTime, isCppLanguage } from '../components/ui';
import { appConfirm } from '../components/AppDialog';

export default function SubmissionDetailPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const { t } = useLang();
  const { theme } = useTheme();
  const [s, setS] = useState(null);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    api(`/submissions/${id}`).then(setS).catch(setError);
  }, [id]);

  if (error) {
    return (
      <div className="mx-auto max-w-5xl p-6 space-y-4">
        <Link to="/submissions" className="text-xs text-sky-400 hover:underline">
          ← Quay lại danh sách bài nộp
        </Link>
        <ErrorBox error={error} />
      </div>
    );
  }

  if (!s) return <div className="p-10 text-center"><Spinner /></div>;

  const handleCopy = async () => {
    if (s?.source_code) {
      await navigator.clipboard.writeText(s.source_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="mx-auto flex h-full max-w-5xl flex-col px-4 py-6 space-y-3">
      <div className="flex items-center justify-between">
        <Link to="/submissions" className="text-xs text-sky-400 hover:underline font-semibold">
          {t('sub_back_list')}
        </Link>
        <div className="flex items-center gap-2">
          <button
            onClick={handleCopy}
            className="btn-secondary text-xs px-2.5 py-1 flex items-center gap-1.5"
          >
            <span>{copied ? t('common_copied') : t('common_copy_code')}</span>
          </button>
          {user?.role === 'admin' && (
            <button
              onClick={async () => {
                if (!(await appConfirm(t('sub_delete_confirm', { id: s.id }), 'Xóa bài nộp', { isDanger: true }))) return;
                await api(`/submissions/${s.id}`, { method: 'DELETE' });
                nav('/submissions');
              }}
              className="btn-danger text-xs px-2.5 py-1"
            >
              🗑 {t('sub_delete_btn')}
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-sm bg-slate-900/90 p-3 rounded-lg border border-slate-800">
        <h1 className="text-base font-bold text-slate-100">Submission #{s.id}</h1>
        <VerdictBadge verdict={s.verdict} verdictSource={s.verdict_source} />
        <span className="font-semibold text-slate-300">👤 {s.username}</span>
        <Link to={`/problems/${s.problem_code || s.problem_id}`} className="text-emerald-400 hover:underline font-mono">
          [{s.problem_code}] {s.problem_title}
        </Link>
        <span className="rounded bg-slate-800 px-2 py-0.5 text-xs font-mono text-slate-300">
          {LANG_LABEL[s.language] || s.language}
        </span>
        <span className="font-mono text-xs text-slate-300">
          {s.passed_tests}/{s.total_tests} tests · {s.execution_time_ms} ms
        </span>
        <span className="text-xs text-slate-500 ml-auto">{fmtTime(s.created_at)}</span>
      </div>

      <div className="card min-h-[450px] flex-1 overflow-hidden border border-slate-800 rounded-lg shadow-xl">
        <Editor
          theme={theme === 'white' ? 'light' : 'vs-dark'}
          language={isCppLanguage(s.language) ? 'cpp' : 'python'}
          value={s.source_code}
          options={{ readOnly: true, minimap: { enabled: false }, fontSize: 13, scrollBeyondLastLine: false }}
        />
      </div>
    </div>
  );
}
