import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { useLang } from '../i18n';
import { ErrorBox, Spinner } from '../components/ui';

const MEDAL = { 1: 'text-amber-300', 2: 'text-slate-300', 3: 'text-orange-400' };

export default function LeaderboardPage() {
  const { user } = useAuth();
  const { t } = useLang();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [mode, setMode] = useState('all'); // 'all' | 'monthly'

  useEffect(() => {
    setData(null);
    api(mode === 'monthly' ? '/leaderboard/monthly' : '/leaderboard')
      .then(setData)
      .catch(setError);
  }, [mode]);

  const disabled = data && !Array.isArray(data) && data.enabled === false;
  const rows = Array.isArray(data) ? data : null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-slate-100">{t('lb_title')}</h1>
        <div className="flex rounded-lg border border-slate-800 bg-slate-900 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setMode('all')}
            className={`rounded-md px-3 py-1 font-semibold transition ${
              mode === 'all' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            🌍 Toàn thời gian
          </button>
          <button
            type="button"
            onClick={() => setMode('monthly')}
            className={`rounded-md px-3 py-1 font-semibold transition ${
              mode === 'monthly' ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            🏆 Vinh danh tháng này
          </button>
        </div>
      </div>
      <ErrorBox error={error} />
      {disabled ? (
        <div className="card p-6 text-center text-sm text-slate-300 border border-slate-800">
          {data.message || t('lb_disabled')}
        </div>
      ) : (
        <>
          <div className="card overflow-x-auto">
            <table className="table-oj">
              <thead><tr><th className="w-16">{t('lb_rank')}</th><th>{t('lb_user')}</th><th className="text-right">{t('lb_solved')}</th><th className="text-right">{t('lb_score')}</th><th className="text-right">{t('lb_subs')}</th></tr></thead>
              <tbody>
                {!data && !error && <tr><td colSpan={5} className="py-8 text-center"><Spinner /></td></tr>}
                {rows?.map((r) => (
                  <tr key={r.user_id} className={user?.id === r.user_id ? 'bg-emerald-500/5' : ''}>
                    <td className={`font-mono font-bold ${MEDAL[r.rank] || 'text-slate-500'}`}>{r.rank}</td>
                    <td><Link className="font-medium hover:text-emerald-400" to={`/user/${r.username}`}>{r.username}</Link></td>
                    <td className="text-right font-semibold text-emerald-400">{r.solved}</td>
                    <td className="text-right font-mono">{r.score.toFixed(1)}</td>
                    <td className="text-right text-slate-400">{r.submissions}</td>
                  </tr>
                ))}
                {rows && !rows.length && <tr><td colSpan={5} className="py-8 text-center text-slate-500">{t('lb_empty')}</td></tr>}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-slate-500">{t('lb_footer_note')}</p>
        </>
      )}
    </div>
  );
}
