import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { useLang } from '../i18n';
import { ErrorBox, LANG_LABEL, Spinner, VerdictBadge, fmtTime } from '../components/ui';
import SubmissionModal from '../components/SubmissionModal';

const POLL_MS = 5000;

export default function SubmissionsPage() {
  const { user } = useAuth();
  const { t } = useLang();
  const [params, setParams] = useSearchParams();
  const [viewingSubId, setViewingSubId] = useState(null);

  // Mode: All vs Mine
  const isMine = params.get('mine') === '1' || (user && params.get('user') == user.id);
  const problemFilter = params.get('problem') || '';
  const verdictFilter = params.get('verdict') || 'ALL';
  const langFilter = params.get('language') || 'ALL';

  const [subs, setSubs] = useState(null);
  const [error, setError] = useState(null);
  const [fresh, setFresh] = useState(new Set());
  const latestId = useRef(0);

  const setFilter = (key, val) => {
    const next = new URLSearchParams(params);
    if (!val || val === 'ALL') {
      next.delete(key);
    } else {
      next.set(key, val);
    }
    setParams(next);
  };

  const setMode = (mine) => {
    const next = new URLSearchParams(params);
    if (mine) {
      next.set('mine', '1');
      next.delete('user');
    } else {
      next.delete('mine');
      next.delete('user');
    }
    setParams(next);
  };

  const query = (extra = {}) => {
    const q = new URLSearchParams({ limit: '100', ...extra });
    if (isMine && user) {
      q.set('user_id', String(user.id));
    }
    if (problemFilter) {
      q.set('problem_id', problemFilter);
    }
    if (verdictFilter && verdictFilter !== 'ALL') {
      q.set('verdict', verdictFilter);
    }
    if (langFilter && langFilter !== 'ALL') {
      q.set('language', langFilter);
    }
    return `/submissions?${q}`;
  };

  useEffect(() => {
    let alive = true;
    setSubs(null);
    latestId.current = 0;

    api(query())
      .then((d) => {
        if (!alive) return;
        setSubs(d);
        latestId.current = d[0]?.id || 0;
      })
      .catch(setError);

    // Live polling for newest submissions
    const timer = setInterval(async () => {
      if (document.hidden) return;
      try {
        const d = await api(query({ since_id: String(latestId.current) }));
        if (!alive || !d.length) return;
        latestId.current = d[0].id;
        setFresh(new Set(d.map((s) => s.id)));
        setSubs((prev) => [...d, ...(prev || [])].slice(0, 200));
      } catch {
        /* ignore polling errors */
      }
    }, POLL_MS);

    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [isMine, user, problemFilter, verdictFilter, langFilter]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 space-y-4">
      {/* Header and Mode Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold text-slate-100 tracking-tight">
            {isMine ? t('sub_title_mine') : t('sub_title_all')}
          </h1>
          <span className="flex items-center gap-1 rounded bg-slate-900 border border-slate-800 px-2 py-0.5 text-xs text-slate-400">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" /> {t('sub_live')}
          </span>
        </div>

        {/* Mode Switcher */}
        <div className="flex rounded-md border border-slate-800 bg-slate-900 p-1 text-xs">
          <button
            className={`rounded px-3 py-1 font-medium transition ${
              !isMine ? 'bg-emerald-600 text-white font-bold' : 'text-slate-400 hover:text-white'
            }`}
            onClick={() => setMode(false)}
          >
            {t('sub_mode_all')}
          </button>
          <button
            className={`rounded px-3 py-1 font-medium transition ${
              isMine ? 'bg-emerald-600 text-white font-bold' : 'text-slate-400 hover:text-white'
            }`}
            onClick={() => setMode(true)}
          >
            {t('sub_mode_mine')}
          </button>
        </div>
      </div>

      {/* Filter Controls Bar */}
      <div className="card p-3 border border-slate-800 bg-slate-900/60 flex flex-wrap items-center gap-3 text-xs">
        {/* Verdict Filter */}
        <div className="flex items-center gap-1.5">
          <span className="text-slate-400 font-semibold">{t('sub_filter_verdict')}</span>
          <select
            className="input text-xs w-auto py-1"
            value={verdictFilter}
            onChange={(e) => setFilter('verdict', e.target.value)}
          >
            <option value="ALL">{t('sub_all_verdicts')}</option>
            <option value="AC">Accepted (AC)</option>
            <option value="WA">Wrong Answer (WA)</option>
            <option value="TLE">Time Limit Exceeded (TLE)</option>
            <option value="RTE">Runtime Error (RTE)</option>
            <option value="CE">Compilation Error (CE)</option>
          </select>
        </div>

        {/* Language Filter */}
        <div className="flex items-center gap-1.5">
          <span className="text-slate-400 font-semibold">{t('sub_filter_lang')}</span>
          <select
            className="input text-xs w-auto py-1"
            value={langFilter}
            onChange={(e) => setFilter('language', e.target.value)}
          >
            <option value="ALL">{t('sub_all_langs')}</option>
            <option value="cpp14">C++14</option>
            <option value="cpp17">C++17</option>
            <option value="cpp20">C++20</option>
            <option value="cpp26">C++26</option>
            <option value="python3">Python 3</option>
          </select>
        </div>

        {(problemFilter || verdictFilter !== 'ALL' || langFilter !== 'ALL') && (
          <button
            className="btn-secondary text-xs px-2.5 py-1 text-slate-400 hover:text-white"
            onClick={() => {
              const next = new URLSearchParams();
              if (isMine) next.set('mine', '1');
              setParams(next);
            }}
          >
            {t('sub_clear_filters')}
          </button>
        )}
      </div>

      <ErrorBox error={error} />

      {/* Submissions Table */}
      <div className="card overflow-x-auto border border-slate-800">
        <table className="table-oj">
          <thead>
            <tr className="bg-slate-900/90 text-slate-400 text-xs uppercase">
              <th className="w-16">#</th>
              <th className="hidden md:table-cell">{t('sub_col_time')}</th>
              <th>{t('sub_col_user')}</th>
              <th>{t('sub_col_prob')}</th>
              <th className="hidden sm:table-cell">{t('sub_col_lang')}</th>
              <th>{t('sub_col_verdict')}</th>
              <th className="hidden sm:table-cell text-right">{t('sub_col_test')}</th>
              <th className="hidden md:table-cell text-right">{t('sub_col_exec')}</th>
              <th className="text-center w-20 sm:w-28">{t('sub_col_actions')}</th>
            </tr>
          </thead>
          <tbody>
            {!subs && !error && (
              <tr>
                <td colSpan={9} className="py-12 text-center">
                  <Spinner className="h-5 w-5" />
                  <p className="mt-2 text-xs text-slate-500">{t('sub_loading')}</p>
                </td>
              </tr>
            )}
            {subs?.map((s) => (
              <tr
                key={s.id}
                className={`transition hover:bg-slate-800/40 border-b border-slate-800/60 ${
                  fresh.has(s.id) ? 'bg-emerald-500/10' : ''
                }`}
              >
                {/* Submission ID */}
                <td className="font-mono text-xs">
                  <Link
                    className="font-bold text-emerald-400 hover:underline"
                    to={`/submissions/${s.id}`}
                    title="Xem mã nguồn bài nộp"
                  >
                    #{s.id}
                  </Link>
                </td>

                {/* When */}
                <td className="hidden md:table-cell whitespace-nowrap text-xs text-slate-400 font-mono">
                  {fmtTime(s.created_at)}
                </td>

                {/* User */}
                <td>
                  <Link
                    to={`/user/${s.username}`}
                    className={`font-semibold text-xs hover:underline ${
                      user?.id === s.user_id ? 'text-emerald-400' : 'text-slate-200'
                    }`}
                  >
                    {s.username}
                  </Link>
                </td>

                {/* Problem */}
                <td>
                  <Link
                    to={`/problems/${s.problem_id}`}
                    className="hover:text-emerald-400 transition"
                  >
                    <span className="font-mono text-xs text-sky-400">[{s.problem_code}]</span>{' '}
                    <span className="text-slate-200 text-xs font-medium">{s.problem_title}</span>
                  </Link>
                </td>

                {/* Language */}
                <td className="hidden sm:table-cell text-xs font-mono text-slate-400">
                  {LANG_LABEL[s.language] || s.language}
                </td>

                {/* Verdict Badge */}
                <td>
                  <VerdictBadge verdict={s.verdict} verdictSource={s.verdict_source} />
                </td>

                {/* Tests passed */}
                <td className="hidden sm:table-cell text-right font-mono text-xs text-slate-400">
                  <span
                    className={
                      s.passed_tests === s.total_tests && s.total_tests > 0
                        ? 'text-emerald-400 font-bold'
                        : 'text-slate-300'
                    }
                  >
                    {s.passed_tests}/{s.total_tests}
                  </span>
                </td>

                {/* Execution time */}
                <td className="hidden md:table-cell text-right font-mono text-xs text-slate-400">
                  {s.verdict === 'CE' ? '—' : `${s.execution_time_ms} ms`}
                </td>

                {/* Action: View Source Code */}
                <td className="text-center whitespace-nowrap space-x-1.5">
                  <button
                    type="button"
                    onClick={() => setViewingSubId(s.id)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-sky-500/15 border border-sky-500/35 text-sky-400 hover:bg-sky-500/25 hover:text-sky-300 font-semibold text-xs transition shadow-sm"
                    title="Xem mã nguồn bài nộp"
                  >
                    <span>👁</span>
                    <span>{t('sub_view_code')}</span>
                  </button>
                  {user?.role === 'admin' && (
                    <button
                      type="button"
                      onClick={async () => {
                        if (!confirm(t('sub_delete_confirm', { id: s.id }))) return;
                        await api(`/submissions/${s.id}`, { method: 'DELETE' });
                        setSubs((prev) => (prev || []).filter((item) => item.id !== s.id));
                      }}
                      className="btn-danger text-xs px-2 py-1"
                      title={t('common_delete')}
                    >
                      🗑 {t('common_delete')}
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {subs && !subs.length && (
              <tr>
                <td colSpan={9} className="py-10 text-center text-slate-500 text-xs">
                  {isMine
                    ? t('sub_empty_mine')
                    : t('sub_empty_all')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Quick View Source Code Modal */}
      <SubmissionModal
        submissionId={viewingSubId}
        onClose={() => setViewingSubId(null)}
        onDeleted={(sid) => setSubs((prev) => (prev || []).filter((item) => item.id !== sid))}
      />
    </div>
  );
}
