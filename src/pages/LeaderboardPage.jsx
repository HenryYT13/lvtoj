import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { ErrorBox, Spinner } from '../components/ui';

const MEDAL = { 1: 'text-amber-300', 2: 'text-slate-300', 3: 'text-orange-400' };

export default function LeaderboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => { api('/leaderboard').then(setData).catch(setError); }, []);

  const disabled = data && !Array.isArray(data) && data.enabled === false;
  const rows = Array.isArray(data) ? data : null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <h1 className="mb-4 text-xl font-semibold text-slate-100">Bảng xếp hạng</h1>
      <ErrorBox error={error} />
      {disabled ? (
        <div className="card p-6 text-center text-sm text-slate-300 border border-slate-800">
          {data.message || 'Bảng xếp hạng tạm tắt vì kết quả chưa được chấm trên máy chủ.'}
        </div>
      ) : (
        <>
          <div className="card overflow-x-auto">
            <table className="table-oj">
              <thead><tr><th className="w-16">Rank</th><th>User</th><th className="text-right">Solved</th><th className="text-right">Score</th><th className="text-right">Submissions</th></tr></thead>
              <tbody>
                {!data && !error && <tr><td colSpan={5} className="py-8 text-center"><Spinner /></td></tr>}
                {rows?.map((r) => (
                  <tr key={r.user_id} className={user?.id === r.user_id ? 'bg-emerald-500/5' : ''}>
                    <td className={`font-mono font-bold ${MEDAL[r.rank] || 'text-slate-500'}`}>{r.rank}</td>
                    <td><Link className="font-medium hover:text-emerald-400" to={`/submissions?user=${r.user_id}`}>{r.username}</Link></td>
                    <td className="text-right font-semibold text-emerald-400">{r.solved}</td>
                    <td className="text-right font-mono">{r.score.toFixed(1)}</td>
                    <td className="text-right text-slate-400">{r.submissions}</td>
                  </tr>
                ))}
                {rows && !rows.length && <tr><td colSpan={5} className="py-8 text-center text-slate-500">No submissions yet.</td></tr>}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-slate-500">Ranked by problems solved, then by score (best partial score per problem, 100 max each).</p>
        </>
      )}
    </div>
  );
}
