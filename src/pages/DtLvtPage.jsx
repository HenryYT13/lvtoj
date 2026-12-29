import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { useLang } from '../i18n';
import { appConfirm } from '../components/AppDialog';
import SubmissionModal from '../components/SubmissionModal';
import { DifficultyLabel, ErrorBox, LANG_LABEL, Spinner, VerdictBadge, fmtTime } from '../components/ui';
import { useVietnamToday } from '../hooks/useVietnamToday';
import {
  formatMonthHeading,
  formatMonthOption,
  formatPracticeFullDate,
  organizeTeamPracticeItems,
} from '../utils/dldtDate';

function PracticeTemporalBadge({ temporal, t }) {
  if (temporal === 'today') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/60 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300 shadow-sm">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
        {t('dt_today_badge')}
      </span>
    );
  }
  if (temporal === 'upcoming') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/40 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
        ⏳ {t('dt_upcoming_badge')}
      </span>
    );
  }
  return null;
}

function ExamPracticeCard({ entry, lang, t, highlightAction = false }) {
  const { item: ex, parsedDate, temporal } = entry;
  const isToday = temporal === 'today';
  return (
    <Link
      to={`/exams/${ex.code || ex.id}`}
      className={`card p-4 transition-all duration-200 flex flex-col justify-between gap-2.5 ${
        isToday
          ? 'dldt-today-card hover:brightness-105'
          : 'hover:border-indigo-500/50 hover:bg-slate-900/90'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs text-indigo-400 font-bold">{ex.code}</span>
            <PracticeTemporalBadge temporal={temporal} t={t} />
          </div>
          <h3 className="text-base font-bold text-slate-100 mt-1 break-words">{ex.title}</h3>
          {parsedDate && (
            <div className={`text-xs mt-1 font-medium ${isToday ? 'text-emerald-300' : 'text-slate-400'}`}>
              📅 {formatPracticeFullDate(parsedDate, lang)}
            </div>
          )}
        </div>
        <span className="rounded bg-indigo-500/15 border border-indigo-500/30 px-2 py-0.5 text-[11px] font-semibold text-indigo-300 shrink-0">
          {t('dt_team_lock_badge')}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 pt-1 border-t border-slate-800/60">
        <span>📁 {ex.category}</span>
        <span>📝 {t('dt_prob_unit', { count: ex.problem_count })}</span>
        <span className="ml-auto font-mono text-emerald-400 font-semibold">
          {ex.user_score}/{ex.total_points} {t('dt_pts_unit')}
        </span>
        {highlightAction && (
          <span className="rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
            {t('dt_today_open_action')}
          </span>
        )}
      </div>
    </Link>
  );
}

function ContestPracticeCard({ entry, lang, t, highlightAction = false }) {
  const { item: c, parsedDate, temporal } = entry;
  const isToday = temporal === 'today';
  return (
    <Link
      to={`/contests/${c.id}`}
      className={`card p-4 transition-all duration-200 flex flex-col justify-between gap-2.5 ${
        isToday
          ? 'dldt-today-card hover:brightness-105'
          : 'hover:border-indigo-500/50 hover:bg-slate-900/90'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs text-indigo-400 font-bold">{c.code}</span>
            <PracticeTemporalBadge temporal={temporal} t={t} />
          </div>
          <h3 className="text-base font-bold text-slate-100 mt-1 break-words">{c.title}</h3>
          {parsedDate && (
            <div className={`text-xs mt-1 font-medium ${isToday ? 'text-emerald-300' : 'text-slate-400'}`}>
              📅 {formatPracticeFullDate(parsedDate, lang)}
            </div>
          )}
        </div>
        <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-300 shrink-0">
          {c.status === 'active'
            ? t('dt_status_active')
            : c.status === 'upcoming'
              ? t('dt_status_upcoming')
              : t('dt_status_ended')}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 pt-1 border-t border-slate-800/60">
        <span>📝 {t('dt_prob_unit', { count: c.problem_count })}</span>
        <span>👥 {t('dt_participants_unit', { count: c.participant_count })}</span>
        {highlightAction && (
          <span className="ml-auto rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
            {t('dt_today_open_action')}
          </span>
        )}
      </div>
    </Link>
  );
}

function DateOrganizedPracticeList({ items, kind, vnToday, lang, t, emptyText }) {
  const [viewAll, setViewAll] = useState(false);
  const [selectedYear, setSelectedYear] = useState(vnToday.year);
  const [selectedMonth, setSelectedMonth] = useState(vnToday.month);
  const [userChangedFilter, setUserChangedFilter] = useState(false);

  // When Vietnam midnight rolls into a new month/year and the user has not manually pinned another month, follow automatically
  useEffect(() => {
    if (!userChangedFilter && !viewAll) {
      setSelectedYear(vnToday.year);
      setSelectedMonth(vnToday.month);
    }
  }, [vnToday.year, vnToday.month, userChangedFilter, viewAll]);

  const organized = useMemo(
    () =>
      organizeTeamPracticeItems(items || [], vnToday, {
        viewAll,
        year: selectedYear,
        month: selectedMonth,
      }),
    [items, vnToday, viewAll, selectedYear, selectedMonth]
  );

  if (!items) {
    return (
      <div className="py-10 text-center">
        <Spinner />
      </div>
    );
  }

  if (!items.length) {
    return (
      <div className="card p-8 text-center text-sm text-slate-500">
        {emptyText}
      </div>
    );
  }

  const CardComponent = kind === 'contest' ? ContestPracticeCard : ExamPracticeCard;
  const isCurrentMonthSelected = !viewAll && selectedYear === vnToday.year && selectedMonth === vnToday.month;
  const monthsForYear = organized.availableMonthsByYear[selectedYear] || [];

  const selectThisMonth = () => {
    setViewAll(false);
    setSelectedYear(vnToday.year);
    setSelectedMonth(vnToday.month);
    setUserChangedFilter(false);
  };

  const selectAllPrevious = () => {
    setViewAll(true);
    setUserChangedFilter(true);
  };

  const handleYearChange = (nextYear) => {
    const y = Number(nextYear);
    setViewAll(false);
    setSelectedYear(y);
    setUserChangedFilter(true);
    const months = organized.availableMonthsByYear[y] || [];
    if (selectedMonth && !months.includes(selectedMonth)) {
      setSelectedMonth(months[0] || 0);
    }
  };

  const handleMonthChange = (nextMonth) => {
    setViewAll(false);
    setSelectedMonth(Number(nextMonth)); // 0 = all months in selected year
    setUserChangedFilter(true);
  };

  return (
    <div className="space-y-5 animate-fade-in-up">
      {/* Year / Month Filter Toolbar (only shown when dated DLDT items exist) */}
      {organized.datedCount > 0 && (
        <div className="card p-3 flex flex-wrap items-center gap-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={selectThisMonth}
              className={`rounded-md px-3 py-1.5 font-semibold transition ${
                isCurrentMonthSelected
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              📅 {t('dt_filter_this_month')}
            </button>
            <button
              type="button"
              onClick={selectAllPrevious}
              className={`rounded-md px-3 py-1.5 font-semibold transition ${
                viewAll
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              🗂️ {t('dt_filter_all_previous')} ({organized.datedCount})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
            <label className="flex items-center gap-1.5 text-slate-400">
              <span>{t('dt_filter_year')}:</span>
              <select
                aria-label={t('dt_filter_year')}
                className="input w-auto py-1 text-xs font-mono"
                value={selectedYear}
                onChange={(e) => handleYearChange(e.target.value)}
              >
                {organized.availableYears.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-1.5 text-slate-400">
              <span>{t('dt_filter_month')}:</span>
              <select
                aria-label={t('dt_filter_month')}
                className="input w-auto py-1 text-xs"
                value={viewAll ? 0 : selectedMonth}
                onChange={(e) => handleMonthChange(e.target.value)}
              >
                <option value={0}>{t('dt_filter_all_months')}</option>
                {monthsForYear.map((m) => (
                  <option key={m} value={m}>
                    {formatMonthOption(m, lang)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      )}

      {/* Grouped Practice Lists by Year & Month (Newest First) */}
      {organized.datedCount > 0 && (
        organized.groups.length > 0 ? (
          <div className="space-y-5">
            {organized.groups.map((grp) => (
              <section key={grp.key} className="space-y-2.5">
                <div className="flex items-center justify-between border-b border-slate-800/80 pb-1.5">
                  <h2 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                    <span>📆</span>
                    <span>{formatMonthHeading(grp.year, grp.month, lang)}</span>
                  </h2>
                  <span className="rounded-full bg-slate-800/90 px-2.5 py-0.5 text-[11px] font-mono text-slate-400">
                    {t('dt_group_count', { count: grp.items.length })}
                  </span>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  {grp.items.map((entry) => (
                    <CardComponent key={`${kind}-${entry.item.id}`} entry={entry} lang={lang} t={t} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div className="card p-6 text-center space-y-3">
            <p className="text-xs text-slate-400">
              {t('dt_empty_month_msg', {
                month: selectedMonth
                  ? formatMonthHeading(selectedYear, selectedMonth, lang)
                  : String(selectedYear),
              })}
            </p>
            <button
              type="button"
              onClick={selectAllPrevious}
              className="btn-secondary text-xs border-indigo-500/40 text-indigo-300"
            >
              🗂️ {t('dt_view_all_btn')}
            </button>
          </div>
        )
      )}

      {/* Non-DLDT / Undated Items Preserved Gracefully */}
      {organized.otherItems.length > 0 && (
        <section className="space-y-2.5 pt-2">
          <div className="flex items-center justify-between border-b border-slate-800/80 pb-1.5">
            <h2 className="text-sm font-bold text-slate-300">{t('dt_other_section_title')}</h2>
            <span className="rounded-full bg-slate-800/90 px-2.5 py-0.5 text-[11px] font-mono text-slate-400">
              {t('dt_group_count', { count: organized.otherItems.length })}
            </span>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {organized.otherItems.map((entry) => (
              <CardComponent key={`${kind}-other-${entry.item.id}`} entry={entry} lang={lang} t={t} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export default function DtLvtPage() {
  const { user, loading: authLoading } = useAuth();
  const { t, lang } = useLang();
  const vnToday = useVietnamToday();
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

  // Identify ALL today's practice sets (both exams and contests) in Asia/Ho_Chi_Minh timezone
  const todayExamEntries = useMemo(
    () => organizeTeamPracticeItems(exams || [], vnToday, { viewAll: true }).todayItems,
    [exams, vnToday]
  );
  const todayContestEntries = useMemo(
    () => organizeTeamPracticeItems(contests || [], vnToday, { viewAll: true }).todayItems,
    [contests, vnToday]
  );
  const totalTodayCount = todayExamEntries.length + todayContestEntries.length;
  const loadedPractice = exams !== null && contests !== null;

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

  const todayDisplayStr = formatPracticeFullDate(vnToday, lang);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 space-y-5 animate-fade-in-up">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-md bg-indigo-500/20 border border-indigo-500/40 px-2.5 py-0.5 text-xs font-bold text-indigo-300">
              🏆 {t('nav_dt_lvt')}
            </span>
            <h1 className="text-2xl font-bold text-slate-100 tracking-tight">{t('dt_title')}</h1>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            {t('dt_subtitle')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="rounded-md border border-slate-800 bg-slate-900/70 px-2.5 py-1 text-[11px] font-medium text-slate-300"
            title={t('dt_vn_timezone_note')}
          >
            📅 {todayDisplayStr}
          </span>
          <button className="btn-secondary text-xs" onClick={loadAll}>
            🔄 {t('common_refresh')}
          </button>
        </div>
      </div>

      {/* Highlighted Today's Practice Section (top of page, Asia/Ho_Chi_Minh timezone) */}
      {loadedPractice && (
        totalTodayCount > 0 ? (
          <section className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/60 px-2.5 py-0.5 text-xs font-bold text-emerald-300">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                  {t('dt_today_badge')}
                </span>
                <h2 className="text-sm font-bold text-slate-100">
                  {t('dt_today_section_title')} — {todayDisplayStr}
                </h2>
              </div>
              <span className="text-[11px] text-slate-400 font-mono">
                {t('dt_group_count', { count: totalTodayCount })}
              </span>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {todayExamEntries.map((entry) => (
                <ExamPracticeCard key={`today-ex-${entry.item.id}`} entry={entry} lang={lang} t={t} highlightAction />
              ))}
              {todayContestEntries.map((entry) => (
                <ContestPracticeCard key={`today-ct-${entry.item.id}`} entry={entry} lang={lang} t={t} highlightAction />
              ))}
            </div>
          </section>
        ) : (
          <div className="rounded-lg border border-slate-800 bg-slate-900/40 px-3.5 py-2.5 text-xs text-slate-400 flex flex-wrap items-center gap-2">
            <span>ℹ️</span>
            <span>{t('dt_no_today_info', { date: todayDisplayStr })}</span>
          </div>
        )
      )}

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

      {/* Exams Tab — Date-based organization by DLDT-ddmmyy */}
      {tab === 'exams' && (
        <DateOrganizedPracticeList
          items={exams}
          kind="exam"
          vnToday={vnToday}
          lang={lang}
          t={t}
          emptyText={t('dt_empty_exams')}
        />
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

      {/* Contests Tab — Date-based organization by DLDT-ddmmyy */}
      {tab === 'contests' && (
        <DateOrganizedPracticeList
          items={contests}
          kind="contest"
          vnToday={vnToday}
          lang={lang}
          t={t}
          emptyText={t('dt_empty_contests')}
        />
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
