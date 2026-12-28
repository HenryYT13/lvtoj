import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useLang } from '../i18n';
import { ErrorBox, Spinner } from '../components/ui';

export default function UsersPage() {
  const { t } = useLang();
  const [users, setUsers] = useState(null);
  const [error, setError] = useState(null);
  const [q, setQ] = useState('');
  const [teamFilter, setTeamFilter] = useState('ALL');

  useEffect(() => {
    api('/users/directory').then(setUsers).catch(setError);
  }, []);

  const filtered = (users || []).filter((u) => {
    if (teamFilter === 'DT_LVT' && u.team_role !== 'H/S đội tuyển LVT') return false;
    if (teamFilter === 'ADMIN' && u.role !== 'admin') return false;
    const s = q.trim().toLowerCase();
    if (!s) return true;
    return (
      u.username.toLowerCase().includes(s) ||
      (u.display_name || '').toLowerCase().includes(s)
    );
  });

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 space-y-5 animate-fade-in-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">{t('users_title')}</h1>
          <p className="text-xs text-slate-400 mt-0.5">{t('users_subtitle')}</p>
        </div>
        {users && (
          <span className="rounded-md border border-slate-800 bg-slate-900/80 px-3 py-1.5 text-xs font-mono text-slate-400">
            {t('users_total', { count: filtered.length })}
          </span>
        )}
      </div>

      <div className="card p-3 border-slate-800 flex flex-col sm:flex-row gap-3">
        <input
          className="input flex-1 text-xs"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t('users_search_placeholder')}
        />
        <select
          className="input sm:w-48 text-xs"
          value={teamFilter}
          onChange={(e) => setTeamFilter(e.target.value)}
        >
          <option value="ALL">{t('users_filter_all')}</option>
          <option value="DT_LVT">{t('nav_team_badge')}</option>
          <option value="ADMIN">Admin</option>
        </select>
      </div>

      <ErrorBox error={error} />

      {!users && !error ? (
        <div className="py-14 text-center"><Spinner className="h-6 w-6" /></div>
      ) : (
        <div className="card overflow-x-auto border-slate-800">
          <table className="table-oj">
            <thead>
              <tr className="bg-slate-900/90 text-xs uppercase text-slate-400">
                <th className="w-12 text-center">#</th>
                <th>{t('users_col_member')}</th>
                <th className="hidden sm:table-cell">{t('users_col_role')}</th>
                <th className="text-right">{t('users_col_solved')}</th>
                <th className="hidden md:table-cell text-right">{t('users_col_subs')}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((u, idx) => {
                const label = u.display_name || u.username;
                return (
                  <tr key={u.id} className="hover:bg-slate-800/40 transition">
                    <td className="text-center font-mono text-xs text-slate-500">{idx + 1}</td>
                    <td>
                      <Link to={`/user/${u.username}`} className="flex items-center gap-3 group">
                        {u.avatar_url ? (
                          <img
                            src={u.avatar_url}
                            alt={label}
                            className="h-8 w-8 shrink-0 rounded-full object-cover border border-emerald-500/40"
                          />
                        ) : (
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-600/25 border border-emerald-500/30 text-xs font-bold text-emerald-400">
                            {label.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-100 group-hover:text-emerald-400 transition truncate max-w-[180px] sm:max-w-xs">
                            {label}
                          </div>
                          <div className="text-[11px] font-mono text-slate-400">@{u.username}</div>
                        </div>
                      </Link>
                    </td>
                    <td className="hidden sm:table-cell">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {u.role === 'admin' && (
                          <span className="rounded bg-amber-500/20 border border-amber-500/40 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-amber-300">
                            admin
                          </span>
                        )}
                        {u.team_role === 'H/S đội tuyển LVT' && (
                          <span className="rounded bg-indigo-500/20 border border-indigo-500/40 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-300">
                            {t('nav_team_badge')}
                          </span>
                        )}
                        {u.role !== 'admin' && u.team_role !== 'H/S đội tuyển LVT' && (
                          <span className="text-xs text-slate-500">{t('users_role_member')}</span>
                        )}
                      </div>
                    </td>
                    <td className="text-right font-mono text-sm font-bold text-emerald-400">
                      {u.solved_count}
                    </td>
                    <td className="hidden md:table-cell text-right font-mono text-xs text-slate-400">
                      {u.total_submissions}
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-xs text-slate-500">
                    {t('users_empty')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
