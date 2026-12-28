import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { useLang } from '../i18n';
import { appConfirm } from '../components/AppDialog';
import SubmissionModal from '../components/SubmissionModal';
import { DifficultyLabel, ErrorBox, LANG_LABEL, Spinner, VerdictBadge, fmtTime } from '../components/ui';

export default function DtLvtPage() {
  const { user, loading: authLoading } = useAuth();
  const { t } = useLang();
  const [tab, setTab] = useState('exams'); // 'exams' | 'problems' | 'contests' | 'submissions'
  const [exams, setExams] = useState(null);
  const [problems, setProblems] = useState(null);
  const [contests, setContests] = useState(null);
  const [subs, setSubs] = useState(null);
  const [error, setError] = useState(null);
  const [viewingSubId, setViewingSubId] = useState(null);
  const [search, setSearch] = useState('');
  const [verdictFilter, setVerdictFilter] = useState('ALL');
  const latestId = useRef(0);

  const hasAccess = user && (user.role === 'admin' || user.team_role === 'H/S đội tuyển LVT');

  const loadAll = async () => {
    setError(null);
    try {
      const [exRes, probRes, conRes, subRes] = await Promise.all([
        api('/exams?dt_lvt=1&page_size=100'),
        api('/problems?dt_lvt=1'),
        api('/contests?dt_lvt=1'),
        api('/submissions?dt_lvt=1&limit=100'),
      ]);
      setExams(exRes.items || []);
      setProblems(probRes || []);
      setContests(conRes || []);
      setSubs(subRes || []);
      latestId.current = subRes?.[0]?.id || 0;
    } catch (e) {
      setError(e);
    }
  };

  useEffect(() => {
    if (!authLoading && hasAccess) {
      loadAll();
    }
  }, [authLoading, hasAccess]);

  // Live poll submissions when on submissions tab
  useEffect(() => {
    if (!hasAccess) return;
    const timer = setInterval(async () => {
      if (document.hidden) return;
      try {
        const d = await api(`/submissions?dt_lvt=1&since_id=${latestId.current}&limit=50`);
        if (d && d.length) {
          latestId.current = d[0].id;
          setSubs((prev) => [...d, ...(prev || [])].slice(0, 200));
        }
      } catch {
        /* ignore polling error */
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [hasAccess]);

  const handleDeleteSub = async (sid) => {
    const ok = await appConfirm(t('dt_delete_sub_confirm', { id: sid }), t('dt_delete_sub_title'), { isDanger: true });
    if (!ok) return;
    try {
      await api(`/submissions/${sid}`, { method: 'DELETE' });
      setSubs((prev) => (prev || []).filter((s) => s.id !== sid));
    } catch (e) {
      setError(e);
    }
  };

  if (authLoading) return <div className="p-10 text-center"><Spinner /></div>;

  if (!hasAccess) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center animate-fade-in-up">
        <div className="card p-8 border-indigo-500/30 bg-slate-900/80 space-y-3">
          <div className="text-4xl">🔒</div>
          <h1 className="text-xl font-bold text-slate-100">{t('dt_denied_title')}</h1>
          <p className="text-sm text-slate-400">
            {t('dt_denied_desc')}
          </p>
          <div className="pt-2">
            <Link to="/problems" className="btn-secondary text-xs">{t('dt_back_problems')}</Link>
          </div>
        </div>
      </div>
    );
  }

  const filteredSubs = (subs || []).filter((s) => {
    if (verdictFilter !== 'ALL' && s.verdict !== verdictFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        (s.username || '').toLowerCase().includes(q) ||
        (s.problem_code || '').toLowerCase().includes(q) ||
        (s.problem_title || '').toLowerCase().includes(q) ||
        String(s.id).includes(q)
      );
    }
    return true;
  });

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 space-y-5 animate-fade-in-up">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="rounded-md bg-indigo-500/20 border border-indigo-500/40 px-2.5 py-0.5 text-xs font-bold text-indigo-300">
              🏆 {t('nav_dt_lvt')}
            </span>
            <h1 className="text-2xl font-bold text-slate-100 tracking-tight">{t('dt_title')}</h1>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            {t('dt_subtitle')}
          </p>
        </div>
        <button className="btn-secondary text-xs" onClick={loadAll}>
          🔄 {t('common_refresh')}
        </button>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          ['exams', t('dt_tab_exams', { count: exams?.length ?? 0 })],
          ['problems', t('dt_tab_problems', { count: problems?.length ?? 0 })],
          ['contests', t('dt_tab_contests', { count: contests?.length ?? 0 })],
          ['submissions', t('dt_tab_subs', { count: subs?.length ?? 0 })],
        ].map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-all duration-150 ${
              tab === k
                ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/30'
                : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <ErrorBox error={error} />

      {/* Exams Tab */}
      {tab === 'exams' && (
        <div className="grid gap-3 md:grid-cols-2 animate-fade-in-up">
          {!exams && <div className="col-span-2 py-10 text-center"><Spinner /></div>}
          {exams && !exams.length && (
            <div className="col-span-2 card p-8 text-center text-sm text-slate-500">
              {t('dt_empty_exams')}
            </div>
          )}
          {exams?.map((ex) => (
            <Link
              key={ex.id}
              to={`/exams/${ex.code || ex.id}`}
              className="card p-4 hover:border-indigo-500/50 hover:bg-slate-900/90 transition-all duration-200 flex flex-col justify-between gap-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-xs text-indigo-400 font-bold">{ex.code}</span>
                  <h3 className="text-base font-bold text-slate-100 mt-0.5">{ex.title}</h3>
                </div>
                <span className="rounded bg-indigo-500/15 border border-indigo-500/30 px-2 py-0.5 text-[11px] font-semibold text-indigo-300 shrink-0">
                  🔒 ĐT LVT
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
                <span>📁 {ex.category}</span>
                <span>📅 {ex.year}</span>
                <span>📝 {t('dt_prob_unit', { count: ex.problem_count })}</span>
                <span className="ml-auto font-mono text-emerald-400 font-semibold">
                  {ex.user_score}/{ex.total_points} {t('dt_pts_unit')}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Problems Tab */}
      {tab === 'problems' && (
        <div className="card overflow-x-auto animate-fade-in-up">
          <table className="table-oj">
            <thead>
              <tr className="bg-slate-900/90">
                <th>{t('dt_col_code')}</th>
                <th>{t('dt_col_name')}</th>
                <th>{t('dt_col_diff')}</th>
                <th>{t('dt_col_group')}</th>
                <th className="text-right">{t('dt_col_points')}</th>
              </tr>
            </thead>
            <tbody>
              {!problems && (
                <tr><td colSpan={5} className="py-8 text-center"><Spinner /></td></tr>
              )}
              {problems && !problems.length && (
                <tr><td colSpan={5} className="py-8 text-center text-slate-500 text-xs">{t('dt_empty_problems')}</td></tr>
              )}
              {problems?.map((p) => (
                <tr key={p.id}>
                  <td className="font-mono text-xs font-bold text-indigo-400">
                    <Link to={`/problems/${p.code}`} className="hover:underline">{p.code}</Link>
                  </td>
                  <td className="font-medium text-slate-100">
                    <Link to={`/problems/${p.code}`} className="hover:text-emerald-400 transition">
                      {p.solved && <span className="mr-1.5 text-emerald-400">✓</span>}
                      {p.title}
                    </Link>
                  </td>
                  <td><DifficultyLabel value={p.difficulty} /></td>
                  <td className="text-xs text-slate-400">{p.category}</td>
                  <td className="text-right font-mono text-xs text-slate-300">{p.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Contests Tab */}
      {tab === 'contests' && (
        <div className="grid gap-3 md:grid-cols-2 animate-fade-in-up">
          {!contests && <div className="col-span-2 py-10 text-center"><Spinner /></div>}
          {contests && !contests.length && (
            <div className="col-span-2 card p-8 text-center text-sm text-slate-500">
              {t('dt_empty_contests')}
            </div>
          )}
          {contests?.map((c) => (
            <Link
              key={c.id}
              to={`/contests/${c.id}`}
              className="card p-4 hover:border-indigo-500/50 transition-all duration-200 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-indigo-400 font-bold">{c.code}</span>
                <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-300">
                  {c.status === 'active' ? t('dt_status_active') : c.status === 'upcoming' ? t('dt_status_upcoming') : t('dt_status_ended')}
                </span>
              </div>
              <h3 className="text-base font-bold text-slate-100">{c.title}</h3>
              <div className="text-xs text-slate-400 flex justify-between">
                <span>📝 {t('dt_prob_unit', { count: c.problem_count })}</span>
                <span>👥 {t('dt_participants_unit', { count: c.participant_count })}</span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Submissions Tab */}
      {tab === 'submissions' && (
        <div className="space-y-3 animate-fade-in-up">
          <div className="card p-3 flex flex-wrap items-center gap-3 text-xs">
            <input
              type="text"
              className="input text-xs w-56"
              placeholder={t('dt_search_subs')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className="input text-xs w-auto py-1"
              value={verdictFilter}
              onChange={(e) => setVerdictFilter(e.target.value)}
            >
              <option value="ALL">{t('dt_all_verdicts')}</option>
              <option value="AC">Accepted (AC)</option>
              <option value="WA">Wrong Answer (WA)</option>
              <option value="TLE">Time Limit (TLE)</option>
              <option value="RTE">Runtime Error (RTE)</option>
              <option value="CE">Compile Error (CE)</option>
            </select>
            <span className="ml-auto flex items-center gap-1.5 text-slate-400">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" /> {t('dt_auto_refresh')}
            </span>
          </div>

          <div className="card overflow-x-auto">
            <table className="table-oj">
              <thead>
                <tr className="bg-slate-900/90">
                  <th>#</th>
                  <th>{t('dt_col_time')}</th>
                  <th>{t('dt_col_submitter')}</th>
                  <th>{t('dt_col_problem')}</th>
                  <th>{t('dt_col_lang')}</th>
                  <th>{t('dt_col_verdict')}</th>
                  <th className="text-right">Test</th>
                  <th className="text-right">{t('dt_col_runtime')}</th>
                  <th className="text-center">{t('dt_col_source')}</th>
                  {user.role === 'admin' && <th className="text-right">{t('dt_col_admin')}</th>}
                </tr>
              </thead>
              <tbody>
                {!subs && (
                  <tr><td colSpan={10} className="py-10 text-center"><Spinner /></td></tr>
                )}
                {filteredSubs.map((s) => {
                  const canViewCode = user.role === 'admin' || s.user_id === user.id;
                  return (
                    <tr key={s.id}>
                      <td className="font-mono text-xs text-slate-400">#{s.id}</td>
                      <td className="font-mono text-xs text-slate-400 whitespace-nowrap">{fmtTime(s.created_at)}</td>
                      <td className="font-semibold text-xs">
                        <Link to={`/user/${s.username}`} className="text-indigo-300 hover:underline">
                          {s.username}
                        </Link>
                      </td>
                      <td>
                        <Link to={`/problems/${s.problem_code}`} className="hover:underline">
                          <span className="font-mono text-xs text-sky-400">[{s.problem_code}]</span>{' '}
                          <span className="text-xs text-slate-200">{s.problem_title}</span>
                        </Link>
                      </td>
                      <td className="font-mono text-xs text-slate-400">{LANG_LABEL[s.language] || s.language}</td>
                      <td><VerdictBadge verdict={s.verdict} verdictSource={s.verdict_source} /></td>
                      <td className="text-right font-mono text-xs text-slate-300">{s.passed_tests}/{s.total_tests}</td>
                      <td className="text-right font-mono text-xs text-slate-400">
                        {s.verdict === 'CE' ? '—' : `${s.execution_time_ms} ms`}
                      </td>
                      <td className="text-center">
                        {canViewCode ? (
                          <button
                            type="button"
                            onClick={() => setViewingSubId(s.id)}
                            className="inline-flex items-center gap-1 rounded bg-sky-500/20 border border-sky-500/40 px-2.5 py-1 text-xs font-semibold text-sky-300 hover:bg-sky-500/30 transition"
                          >
                            {t('dt_view_code')}
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-500 font-mono" title={t('dt_private_code_tip')}>
                            {t('dt_private_code')}
                          </span>
                        )}
                      </td>
                      {user.role === 'admin' && (
                        <td className="text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteSub(s.id)}
                            className="btn-danger text-xs px-2 py-1"
                          >
                            {t('dt_delete')}
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
                {subs && !filteredSubs.length && (
                  <tr>
                    <td colSpan={10} className="py-8 text-center text-xs text-slate-500">
                      {t('dt_empty_subs')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <SubmissionModal
        submissionId={viewingSubId}
        onClose={() => setViewingSubId(null)}
        onDeleted={(sid) => setSubs((prev) => (prev || []).filter((s) => s.id !== sid))}
      />
    </div>
  );
}
