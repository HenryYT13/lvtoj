import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import { api } from '../api';
import { ErrorBox, LANG_LABEL, Spinner, VerdictBadge, fmtTime } from '../components/ui';

export default function SubmissionDetailPage() {
  const { id } = useParams();
  const [s, setS] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => { api(`/submissions/${id}`).then(setS).catch(setError); }, [id]);
  if (error) return <div className="mx-auto max-w-5xl p-6"><ErrorBox error={error} /></div>;
  if (!s) return <div className="p-10 text-center"><Spinner /></div>;
  return (
    <div className="mx-auto flex h-full max-w-5xl flex-col px-4 py-6">
      <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">
        <h1 className="text-xl font-semibold text-slate-100">Submission #{s.id}</h1>
        <VerdictBadge verdict={s.verdict} />
        <span className="text-slate-400">{s.username}</span>
        <Link to={`/problems/${s.problem_id}`} className="text-emerald-400">{s.problem_code} — {s.problem_title}</Link>
        <span className="text-slate-400">{LANG_LABEL[s.language]}</span>
        <span className="text-slate-400">{s.passed_tests}/{s.total_tests} tests · {s.execution_time_ms} ms</span>
        <span className="text-xs text-slate-500">{fmtTime(s.created_at)}</span>
      </div>
      <div className="card min-h-[400px] flex-1 overflow-hidden">
        <Editor theme="vs-dark" language={s.language === 'cpp17' ? 'cpp' : 'python'} value={s.source_code}
          options={{ readOnly: true, minimap: { enabled: false }, fontSize: 14, scrollBeyondLastLine: false }} />
      </div>
    </div>
  );
}
