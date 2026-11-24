import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { useLang } from '../i18n';
import { ErrorBox, Spinner, fmtTime } from '../components/ui';

export default function ContestsPage() {
  const { user } = useAuth();
  const { t } = useLang();
  const nav = useNavigate();

  const [contests, setContests] = useState(null);
  const [error, setError] = useState(null);

  // Password unlock modal
  const [unlockTarget, setUnlockTarget] = useState(null);
  const [password, setPassword] = useState('');
  const [unlockErr, setUnlockErr] = useState(null);
  const [unlockBusy, setUnlockBusy] = useState(false);

  const loadContests = () => {
    api('/contests')
      .then(setContests)
      .catch(setError);
  };

  useEffect(() => {
    loadContests();
  }, [user]);

  const handleOpenContest = (c) => {
    if (c.has_password && !c.is_joined && (!user || user.role !== 'admin')) {
      if (!user) {
        nav('/login');
        return;
      }
      setUnlockTarget(c);
      setPassword('');
      setUnlockErr(null);
      return;
    }
    if (c.status === 'active' && user && user.role !== 'admin' && !document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
    nav(`/contests/${c.id}`);
  };

  const submitUnlock = async (e) => {
    e.preventDefault();
    if (!unlockTarget) return;
    setUnlockBusy(true);
    setUnlockErr(null);
    try {
      await api(`/contests/${unlockTarget.id}/unlock`, {
        method: 'POST',
        body: { password },
      });
      const cid = unlockTarget.id;
      const isAct = unlockTarget.status === 'active';
      setUnlockTarget(null);
      if (isAct && user && user.role !== 'admin' && !document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
      nav(`/contests/${cid}`);
    } catch (err) {
      setUnlockErr(err);
    } finally {
      setUnlockBusy(false);
    }
  };

  const active = contests?.filter((c) => c.status === 'active') || [];
  const upcoming = contests?.filter((c) => c.status === 'upcoming') || [];
  const ended = contests?.filter((c) => c.status === 'ended') || [];

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-100 tracking-tight">{t('con_title')}</h1>
          <p className="text-xs text-slate-400 mt-1">
            {t('con_subtitle')}
          </p>
        </div>
        {user?.role === 'admin' && (
          <Link to="/admin/contests/new" className="btn-primary text-xs">
            {t('con_create_btn')}
          </Link>
        )}
      </div>

      <ErrorBox error={error} />

      {!contests && !error && (
        <div className="py-16 text-center">
          <Spinner className="h-6 w-6" />
          <p className="mt-2 text-xs text-slate-500">{t('con_loading')}</p>
        </div>
      )}

      {contests && (
        <div className="space-y-6">
          {/* Active Contests */}
          <div>
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-emerald-400">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              {t('con_active', { count: active.length })}
            </h2>
            <div className="grid gap-3">
              {active.map((c) => (
                <ContestCard
                  key={c.id}
                  contest={c}
                  isAdmin={user?.role === 'admin'}
                  onOpen={() => handleOpenContest(c)}
                />
              ))}
              {!active.length && (
                <div className="card p-4 text-center text-xs text-slate-500">
                  {t('con_active_empty')}
                </div>
              )}
            </div>
          </div>

          {/* Upcoming Contests */}
          <div>
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-amber-300">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              {t('con_upcoming', { count: upcoming.length })}
            </h2>
            <div className="grid gap-3">
              {upcoming.map((c) => (
                <ContestCard
                  key={c.id}
                  contest={c}
                  isAdmin={user?.role === 'admin'}
                  onOpen={() => handleOpenContest(c)}
                />
              ))}
              {!upcoming.length && (
                <div className="card p-4 text-center text-xs text-slate-500">
                  {t('con_upcoming_empty')}
                </div>
              )}
            </div>
          </div>

          {/* Ended Contests */}
          <div>
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-slate-400">
              <span>{t('con_ended', { count: ended.length })}</span>
            </h2>
            <div className="grid gap-3">
              {ended.map((c) => (
                <ContestCard
                  key={c.id}
                  contest={c}
                  isAdmin={user?.role === 'admin'}
                  onOpen={() => handleOpenContest(c)}
                />
              ))}
              {!ended.length && (
                <div className="card p-4 text-center text-xs text-slate-500">
                  {t('con_ended_empty')}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Password Unlock Modal */}
      {unlockTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 animate-modal-backdrop">
          <form
            onSubmit={submitUnlock}
            className="card w-full max-w-md border border-amber-500/40 bg-slate-900/95 p-6 space-y-4 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9),0_0_35px_-5px_rgba(245,158,11,0.25)] rounded-2xl animate-modal-bounce"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-bold text-slate-100 flex items-center gap-2">
                {t('con_pwd_title')}
              </h3>
              <button
                type="button"
                className="text-slate-400 hover:text-white"
                onClick={() => setUnlockTarget(null)}
              >
                ✕
              </button>
            </div>

            <div>
              <p className="text-sm font-semibold text-emerald-400">{unlockTarget.title}</p>
              <p className="text-xs text-slate-400 mt-1">
                {t('con_pwd_desc')}
              </p>
            </div>

            <ErrorBox error={unlockErr} />

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-400">{t('con_pwd_label')}</label>
              <input
                type="password"
                className="input font-mono"
                placeholder={t('con_pwd_ph')}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoFocus
                required
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setUnlockTarget(null)}
                disabled={unlockBusy}
              >
                {t('common_cancel')}
              </button>
              <button type="submit" className="btn-primary" disabled={unlockBusy}>
                {unlockBusy ? <Spinner /> : t('con_pwd_join')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function ContestCard({ contest, onOpen, isAdmin }) {
  const { t } = useLang();
  const start = new Date(contest.start_time.endsWith('Z') ? contest.start_time : contest.start_time + 'Z');
  const end = new Date(contest.end_time.endsWith('Z') ? contest.end_time : contest.end_time + 'Z');
  const durationMins = Math.round((end - start) / 60000);
  const hours = Math.floor(durationMins / 60);
  const mins = durationMins % 60;

  return (
    <div className="card p-4 transition hover:border-slate-700 flex flex-col md:flex-row md:items-center justify-between gap-4 border border-slate-800 bg-slate-900/60">
      <div className="space-y-1.5 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs text-slate-500">[{contest.code}]</span>
          <button
            onClick={onOpen}
            className="text-left font-semibold text-base text-slate-100 hover:text-emerald-400 transition"
          >
            {contest.title}
          </button>
          {contest.has_password && (
            <span
              className="rounded bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-300 border border-amber-500/30 flex items-center gap-1"
            >
              {t('con_has_pwd')}
            </span>
          )}
          {contest.is_joined && (
            <span className="rounded bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-400 border border-emerald-500/30">
              {t('con_joined')}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400 font-mono">
          <span>🕒 {t('con_start_at', { time: fmtTime(contest.start_time) })}</span>
          <span>⌛ {t('con_duration', { dur: `${hours > 0 ? `${hours}h ` : ''}${mins > 0 ? `${mins}m` : ''}` })}</span>
          <span>📝 {t('exam_prob_count', { count: contest.problem_count })}</span>
          <span>👥 {t('con_participants', { count: contest.participant_count })}</span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {isAdmin && (
          <Link
            to={`/contests/${contest.id}?tab=settings`}
            className="btn-secondary text-xs px-3 py-2 text-slate-300 hover:text-white"
          >
            ⚙️ {t('common_edit')}
          </Link>
        )}
        <button
          onClick={onOpen}
          className={
            contest.status === 'active'
              ? 'btn-primary whitespace-nowrap text-xs px-4 py-2'
              : 'btn-secondary whitespace-nowrap text-xs px-4 py-2'
          }
        >
          {contest.status === 'active'
            ? t('con_join_now')
            : contest.status === 'upcoming'
            ? t('con_view_info')
            : t('con_view_results')}
        </button>
      </div>
    </div>
  );
}
