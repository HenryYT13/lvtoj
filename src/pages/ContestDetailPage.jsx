import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api, getApiBase, getToken } from '../api';
import { useAuth } from '../auth';
import { useLang } from '../i18n';
import { ErrorBox, Markdown, Spinner, VerdictBadge, fmtTime, toLocalDatetimeInput } from '../components/ui';
import { appAlert, appConfirm } from '../components/AppDialog';
import SubmissionModal from '../components/SubmissionModal';

export default function ContestDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { t } = useLang();
  const nav = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [contest, setContest] = useState(null);
  const [standings, setStandings] = useState(null);
  const [submissions, setSubmissions] = useState(null);
  const [violations, setViolations] = useState(null);
  const [clarifications, setClarifications] = useState(null);
  const [clarText, setClarText] = useState('');
  const [clarProbId, setClarProbId] = useState('');
  const [announceText, setAnnounceText] = useState('');
  const [answerDrafts, setAnswerDrafts] = useState({});
  const [virtualInfo, setVirtualInfo] = useState(null);
  const [virtualLeft, setVirtualLeft] = useState('');
  const [error, setError] = useState(null);
  const [viewingSubId, setViewingSubId] = useState(null);

  // Tabs: 'problems' | 'standings' | 'submissions' | 'settings'
  const currentTab = searchParams.get('tab') || 'problems';
  const setTab = (t) => setSearchParams({ tab: t });

  // Time remaining
  const [timeLeft, setTimeLeft] = useState('');

  // Admin Edit Form State
  const [editForm, setEditForm] = useState({
    code: '',
    title: '',
    description: '',
    start_time: '',
    end_time: '',
    password: '',
    is_public: true,
  });
  const [allProblems, setAllProblems] = useState([]);
  const [selectedProbId, setSelectedProbId] = useState('');
  const [probPoints, setProbPoints] = useState(100);
  const [editMsg, setEditMsg] = useState('');
  const [editBusy, setEditBusy] = useState(false);

  const loadContest = () => {
    api(`/contests/${id}`)
      .then((c) => {
        setContest(c);
        setEditForm({
          code: c.code,
          title: c.title,
          description: c.description || '',
          start_time: toLocalDatetimeInput(c.start_time),
          end_time: toLocalDatetimeInput(c.end_time),
          password: '',
          is_public: c.is_public,
        });
      })
      .catch(setError);
  };

  useEffect(() => {
    loadContest();
  }, [id, user]);

  // Load all problems for admin problem selector
  useEffect(() => {
    if (user?.role === 'admin') {
      api('/problems?include_private=true')
        .then((ps) => {
          setAllProblems(ps);
          if (ps.length && !selectedProbId) setSelectedProbId(String(ps[0].id));
        })
        .catch(() => {});
    }
  }, [user]);

  useEffect(() => {
    const blockedInActive = contest?.status === 'active' && user?.role !== 'admin';
    if (currentTab === 'standings' && !blockedInActive) {
      api(`/contests/${id}/standings`)
        .then(setStandings)
        .catch(setError);
    } else if (currentTab === 'submissions' && !blockedInActive) {
      api(`/submissions?contest_id=${id}`)
        .then(setSubmissions)
        .catch(setError);
    } else if (currentTab === 'violations' && user?.role === 'admin') {
      api(`/contests/${id}/violations`)
        .then(setViolations)
        .catch(setError);
    } else if (currentTab === 'clarifications') {
      api(`/contests/${id}/clarifications`)
        .then(setClarifications)
        .catch(setError);
    }
  }, [currentTab, id, contest?.status, user?.role]);

  useEffect(() => {
    if (!user || contest?.status !== 'ended') {
      setVirtualInfo(null);
      return;
    }
    api(`/contests/${id}/virtual`)
      .then(setVirtualInfo)
      .catch(() => {});
  }, [id, user?.id, contest?.status]);

  useEffect(() => {
    if (!virtualInfo?.active || !virtualInfo?.session?.ends_at) {
      setVirtualLeft('');
      return;
    }
    const tick = () => {
      const end = new Date(
        virtualInfo.session.ends_at.endsWith('Z') ? virtualInfo.session.ends_at : virtualInfo.session.ends_at + 'Z'
      );
      const diff = Math.max(0, end - new Date());
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setVirtualLeft(`${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`);
    };
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, [virtualInfo]);

  // Countdown timer
  useEffect(() => {
    if (!contest) return;
    const interval = setInterval(() => {
      const now = new Date();
      const end = new Date(contest.end_time.endsWith('Z') ? contest.end_time : contest.end_time + 'Z');
      const start = new Date(contest.start_time.endsWith('Z') ? contest.start_time : contest.start_time + 'Z');

      if (now < start) {
        const diff = Math.max(0, start - now);
        const h = Math.floor(diff / 3600000);
        const m = Math.floor((diff % 3600000) / 60000);
        const s = Math.floor((diff % 60000) / 1000);
        setTimeLeft(`Bắt đầu sau: ${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`);
      } else if (now > end) {
        setTimeLeft('Kỳ thi đã kết thúc');
      } else {
        const diff = Math.max(0, end - now);
        const h = Math.floor(diff / 3600000);
        const m = Math.floor((diff % 3600000) / 60000);
        const s = Math.floor((diff % 60000) / 1000);
        setTimeLeft(`Thời gian còn lại: ${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [contest]);

  const exportScores = async (fmt) => {
    try {
      const token = getToken();
      const res = await fetch(`${getApiBase()}/contests/${id}/export?format=${fmt}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Không thể xuất file điểm');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${contest?.code || `contest_${id}`}-scores.${fmt}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e);
    }
  };

  // Save Contest Settings (Admin)
  const saveContestSettings = async (e) => {
    e?.preventDefault();
    setEditBusy(true);
    setEditMsg('');
    setError(null);
    try {
      const payload = {
        code: editForm.code,
        title: editForm.title,
        description: editForm.description,
        start_time: new Date(editForm.start_time).toISOString(),
        end_time: new Date(editForm.end_time).toISOString(),
        is_public: editForm.is_public,
      };
      if (editForm.password !== '') {
        payload.password = editForm.password;
      }
      const updated = await api(`/contests/${id}`, { method: 'PUT', body: payload });
      setContest(updated);
      setEditMsg('Đã lưu thông tin kỳ thi thành công ✓');
      setEditForm((prev) => ({ ...prev, password: '' }));
      setTimeout(() => setEditMsg(''), 4000);
    } catch (err) {
      setError(err);
    } finally {
      setEditBusy(false);
    }
  };

  // Remove Password (Make Open Contest)
  const removePassword = async () => {
    if (!await appConfirm('Bạn có chắc muốn bỏ mật khẩu? Kỳ thi sẽ trở thành tự do cho mọi thí sinh.', 'Bỏ mật khẩu kỳ thi')) return;
    setEditBusy(true);
    setEditMsg('');
    setError(null);
    try {
      const updated = await api(`/contests/${id}`, { method: 'PUT', body: { password: '' } });
      setContest(updated);
      setEditMsg('Đã gỡ mật khẩu kỳ thi thành công ✓');
      setTimeout(() => setEditMsg(''), 4000);
    } catch (err) {
      setError(err);
    } finally {
      setEditBusy(false);
    }
  };

  // Add problem to contest
  const addProblem = async () => {
    if (!selectedProbId) return;
    setEditBusy(true);
    setError(null);
    try {
      await api(`/contests/${id}/problems`, {
        method: 'POST',
        body: {
          problem_id: Number(selectedProbId),
          points: Number(probPoints),
          order_index: contest?.problems?.length || 0,
        },
      });
      loadContest();
      setEditMsg('Đã thêm bài vào kỳ thi ✓');
      setTimeout(() => setEditMsg(''), 3000);
    } catch (err) {
      setError(err);
    } finally {
      setEditBusy(false);
    }
  };

  // Remove problem from contest
  const removeProblem = async (pid) => {
    if (!await appConfirm('Xóa bài này khỏi kỳ thi?', 'Xóa bài khỏi kỳ thi', { isDanger: true })) return;
    setEditBusy(true);
    setError(null);
    try {
      await api(`/contests/${id}/problems/${pid}`, { method: 'DELETE' });
      loadContest();
      setEditMsg('Đã bỏ bài khỏi kỳ thi ✓');
      setTimeout(() => setEditMsg(''), 3000);
    } catch (err) {
      setError(err);
    } finally {
      setEditBusy(false);
    }
  };

  // Delete contest entirely
  const deleteContest = async () => {
    if (!await appConfirm(`Xóa toàn bộ kỳ thi "${contest.title}"? Thao tác này không thể hoàn tác.`, 'Xóa kỳ thi', { isDanger: true })) return;
    try {
      await api(`/contests/${id}`, { method: 'DELETE' });
      nav('/contests');
    } catch (err) {
      setError(err);
    }
  };

  if (error && !contest) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8">
        <ErrorBox error={error} />
      </div>
    );
  }

  if (!contest) {
    return (
      <div className="py-20 text-center">
        <Spinner className="h-6 w-6" />
      </div>
    );
  }

  const problemLetters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M'];
  const isAdmin = user?.role === 'admin';

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 space-y-5">
      {/* Contest Header */}
      <div className="card border border-slate-800 bg-slate-900/80 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs text-slate-500">[{contest.code}]</span>
              <h1 className="text-xl font-bold text-slate-100">{contest.title}</h1>
              {contest.status === 'active' && (
                <span className="rounded bg-emerald-500/20 text-emerald-400 text-xs px-2 py-0.5 border border-emerald-500/30 font-semibold animate-pulse">
                  Đang diễn ra
                </span>
              )}
              {contest.has_password && (
                <span className="rounded bg-amber-500/15 text-amber-300 text-xs px-2 py-0.5 border border-amber-500/30 font-semibold flex items-center gap-1">
                  🔒 Khóa mật khẩu
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 text-xs text-slate-400 font-mono">
              <span>🕒 {fmtTime(contest.start_time)} – {fmtTime(contest.end_time)}</span>
              <span>📝 {contest.problems?.length || 0} bài tập</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="font-mono text-sm font-bold text-amber-300 bg-slate-950 px-3 py-1.5 rounded border border-slate-800">
              ⏱ {timeLeft || 'Đang cập nhật...'}
            </div>
            {user && contest.status === 'ended' && (
              virtualInfo?.active ? (
                <div className="flex items-center gap-2 rounded border border-sky-500/40 bg-sky-950/40 px-3 py-1 text-xs">
                  <span className="font-mono font-bold text-sky-300">
                    ⏱ Thi thử: {virtualLeft} • {virtualInfo.session?.virtual_score || 0}đ
                  </span>
                  <button
                    type="button"
                    className="text-rose-300 hover:underline font-semibold"
                    onClick={async () => {
                      await api(`/contests/${id}/virtual/stop`, { method: 'POST' });
                      setVirtualInfo({ active: false, session: virtualInfo.session });
                    }}
                  >
                    Dừng
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="text-xs px-3 py-1.5 rounded-md font-semibold bg-sky-950/60 text-sky-300 border border-sky-500/40 hover:bg-sky-900/40 transition"
                  onClick={async () => {
                    await api(`/contests/${id}/virtual/start`, { method: 'POST' });
                    const v = await api(`/contests/${id}/virtual`);
                    setVirtualInfo(v);
                  }}
                >
                  ⏱ Thi thử (Virtual)
                </button>
              )
            )}
        {isAdmin && (
              <>
                <button
                  type="button"
                  className="text-xs px-3 py-1.5 rounded-md font-semibold bg-emerald-950/50 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-900/40 transition"
                  onClick={() => exportScores('xlsx')}
                  title="Xuất file Excel nhiều sheet (mỗi bài 1 sheet riêng kèm số test đúng)"
                >
                  📥 Xuất Excel (.xlsx)
                </button>
                <button
                  type="button"
                  className="text-xs px-3 py-1.5 rounded-md font-semibold bg-sky-950/50 text-sky-300 border border-sky-500/40 hover:bg-sky-900/40 transition"
                  onClick={() => exportScores('csv')}
                  title="Xuất file CSV (UTF-8)"
                >
                  📄 Xuất CSV
                </button>
                <button
                  type="button"
                  className="text-xs px-3 py-1.5 rounded-md font-semibold bg-amber-950/50 text-amber-300 border border-amber-500/40 hover:bg-amber-900/40 transition"
                  onClick={async () => {
                    if (!await appConfirm(`Chấm lại toàn bộ bài nộp trong kỳ thi "${contest.title}"?`, 'Xác nhận Rejudge')) return;
                    try {
                      const r = await api(`/contests/${id}/rejudge`, { method: 'POST' });
                      await appAlert(`Đã bắt đầu chấm lại ${r.total} bài nộp trong kỳ thi!`, 'Đang chấm lại');
                    } catch (e) {
                      setError(e);
                    }
                  }}
                >
                  🔄 Rejudge
                </button>
                <button
                  className={`text-xs px-3 py-1.5 rounded-md font-semibold transition flex items-center gap-1.5 ${
                    currentTab === 'settings'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700 border border-slate-700'
                  }`}
                  onClick={() => setTab(currentTab === 'settings' ? 'problems' : 'settings')}
                >
                  ⚙️ {currentTab === 'settings' ? 'Đóng chỉnh sửa' : 'Chỉnh sửa kỳ thi'}
                </button>
              </>
            )}
          </div>
        </div>

        {contest.description && currentTab !== 'settings' && (
          <div className="text-xs text-slate-300">
            <Markdown>{contest.description}</Markdown>
          </div>
        )}
      </div>

      <ErrorBox error={error} />
      {editMsg && (
        <div className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-400 flex items-center justify-between">
          <span>{editMsg}</span>
          <button className="text-slate-400 hover:text-white" onClick={() => setEditMsg('')}>✕</button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-slate-800">
        <button
          className={`px-4 py-2 text-sm font-medium border-b-2 transition ${
            currentTab === 'problems'
              ? 'border-emerald-500 text-emerald-400 font-bold'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
          onClick={() => setTab('problems')}
        >
          {t('con_tab_problems')}
        </button>
        {(contest.status !== 'active' || isAdmin) && (
          <>
            <button
              className={`px-4 py-2 text-sm font-medium border-b-2 transition ${
                currentTab === 'standings'
                  ? 'border-emerald-500 text-emerald-400 font-bold'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
              onClick={() => setTab('standings')}
            >
              {t('con_tab_standings')}
            </button>
            <button
              className={`px-4 py-2 text-sm font-medium border-b-2 transition ${
                currentTab === 'submissions'
                  ? 'border-emerald-500 text-emerald-400 font-bold'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
              onClick={() => setTab('submissions')}
            >
              {t('con_tab_submissions')}
            </button>
          </>
        )}
        <button
          className={`px-4 py-2 text-sm font-medium border-b-2 transition ${
            currentTab === 'clarifications'
              ? 'border-sky-500 text-sky-400 font-bold'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
          onClick={() => setTab('clarifications')}
        >
          ❓ Hỏi đáp
        </button>
        {isAdmin && (
          <>
            <button
              className={`px-4 py-2 text-sm font-medium border-b-2 transition flex items-center gap-1.5 ${
                currentTab === 'violations'
                  ? 'border-rose-500 text-rose-400 font-bold bg-slate-900/40'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
              onClick={() => setTab('violations')}
            >
              🚨 Nhật ký vi phạm
            </button>
            <button
              className={`px-4 py-2 text-sm font-medium border-b-2 transition flex items-center gap-1.5 ${
                currentTab === 'settings'
                  ? 'border-emerald-500 text-emerald-400 font-bold bg-slate-900/40'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
              onClick={() => setTab('settings')}
            >
              {t('con_tab_settings')}
            </button>
          </>
        )}
      </div>

      {/* Tab 1: Problems List */}
      {currentTab === 'problems' && (
        <div className="space-y-4">
          {contest.status === 'upcoming' && !isAdmin ? (
            <div className="card p-12 text-center text-slate-400 space-y-2">
              <span className="text-3xl">⏳</span>
              <p className="font-semibold text-slate-200">{t('con_not_started')}</p>
              <p className="text-xs text-slate-500">
                {t('con_not_started_desc', { time: fmtTime(contest.start_time) })}
              </p>
            </div>
          ) : (
            <div className="card overflow-hidden border border-slate-800">
              <table className="table-oj">
                <thead>
                  <tr className="bg-slate-900/90 text-slate-400 text-xs uppercase">
                    <th className="w-12 text-center">#</th>
                    <th className="w-28 font-mono">Mã bài</th>
                    <th>Tên bài</th>
                    <th className="text-right w-24">Điểm tối đa</th>
                    <th className="text-right w-24">Điểm của bạn</th>
                    <th className="w-28 text-center">Trạng thái</th>
                    <th className="w-24 text-right"></th>
                  </tr>
                </thead>
                <tbody>
                  {contest.problems.map((p, idx) => (
                    <tr key={p.id} className="hover:bg-slate-800/40 border-b border-slate-800/60">
                      <td className="text-center font-bold font-mono text-emerald-400">
                        {problemLetters[idx] || (idx + 1)}
                      </td>
                      <td className="font-mono text-xs font-semibold text-slate-300">
                        {p.code}
                      </td>
                      <td>
                        <Link
                          to={`/problems/${p.problem_id}?contest=${contest.id}`}
                          className="font-medium text-slate-100 hover:text-emerald-400 transition"
                        >
                          {p.title}
                        </Link>
                      </td>
                      <td className="text-right font-mono text-xs text-slate-300">
                        {p.points}
                      </td>
                      <td className="text-right font-mono text-xs font-semibold">
                        <span className={p.user_score > 0 ? 'text-emerald-400' : 'text-slate-500'}>
                          {p.user_score}
                        </span>
                      </td>
                      <td className="text-center">
                        {p.solved ? (
                          <span className="rounded bg-emerald-500/15 border border-emerald-500/40 px-2 py-0.5 text-xs font-bold text-emerald-400">
                            AC
                          </span>
                        ) : p.attempted ? (
                          <span className="rounded bg-amber-500/15 border border-amber-500/40 px-2 py-0.5 text-xs font-bold text-amber-300">
                            Đã nộp
                          </span>
                        ) : (
                          <span className="text-xs text-slate-500">Chưa làm</span>
                        )}
                      </td>
                      <td className="text-right">
                        <Link
                          to={`/problems/${p.problem_id}?contest=${contest.id}`}
                          className="btn-primary text-xs px-3 py-1"
                        >
                          Làm bài →
                        </Link>
                      </td>
                    </tr>
                  ))}
                  {!contest.problems.length && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500 text-xs">
                        Chưa có bài tập nào trong kỳ thi này.{' '}
        {isAdmin && (
                          <button
                            className="text-emerald-400 underline font-semibold ml-1"
                            onClick={() => setTab('settings')}
                          >
                            Bấm vào đây để thêm bài
                          </button>
                        )}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Standings */}
      {currentTab === 'standings' && (
        <div className="card overflow-x-auto border border-slate-800">
          {contest.status === 'active' && !isAdmin ? (
            <div className="p-8 text-center text-sm text-amber-300">
              🔒 Bảng xếp hạng tạm ẩn trong thời gian kỳ thi đang diễn ra.
            </div>
          ) : (
          <>
          {!standings && (
            <div className="py-12 text-center">
              <Spinner />
              <p className="mt-2 text-xs text-slate-500">Đang tính toán bảng điểm...</p>
            </div>
          )}
          {standings && !Array.isArray(standings) && standings.enabled === false && (
            <div className="p-8 text-center text-sm text-slate-300">
              {standings.message || 'Bảng xếp hạng tạm tắt vì kết quả chưa được chấm trên máy chủ.'}
            </div>
          )}
          {Array.isArray(standings) && (
            <table className="table-oj">
              <thead>
                <tr className="bg-slate-900/90 text-slate-400 text-xs uppercase">
                  <th className="w-16 text-center">Hạng</th>
                  <th>Thí sinh</th>
                  <th className="text-right w-24">Tổng điểm</th>
                  <th className="text-right w-24">Thời gian</th>
                  {contest.problems.map((cp, idx) => (
                    <th key={cp.id} className="text-center w-24 font-mono">
                      <div>{problemLetters[idx] || (idx + 1)}</div>
                      <div className="text-[10px] text-slate-500">{cp.code}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {standings.map((r) => (
                  <tr
                    key={r.user_id}
                    className={`border-b border-slate-800/60 ${
                      user?.id === r.user_id ? 'bg-emerald-500/5 font-semibold' : ''
                    }`}
                  >
                    <td className="text-center font-bold font-mono text-slate-400">
                      {r.rank === 1 ? '🥇 1' : r.rank === 2 ? '🥈 2' : r.rank === 3 ? '🥉 3' : r.rank}
                    </td>
                    <td>
                      <span className="font-medium text-slate-200">{r.username}</span>
                    </td>
                    <td className="text-right font-mono font-bold text-emerald-400">
                      {r.total_score}
                    </td>
                    <td className="text-right font-mono text-xs text-slate-400">
                      {r.total_time} m
                    </td>
                    {contest.problems.map((cp) => {
                      const ps = r.problem_scores[cp.code] || { score: 0, solved: false, attempts: 0 };
                      return (
                        <td key={cp.id} className="text-center font-mono text-xs p-1">
                          {ps.solved ? (
                            <div className="rounded bg-emerald-500/15 border border-emerald-500/30 py-1">
                              <div className="font-bold text-emerald-400">+{ps.attempts}</div>
                              <div className="text-[10px] text-slate-400">{ps.time_minutes}m</div>
                            </div>
                          ) : ps.attempts > 0 ? (
                            <div className="rounded bg-rose-500/15 border border-rose-500/30 py-1">
                              <div className="font-bold text-rose-400">-{ps.attempts}</div>
                              <div className="text-[10px] text-slate-400">{ps.score}đ</div>
                            </div>
                          ) : (
                            <span className="text-slate-700">·</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
                {!standings.length && (
                  <tr>
                    <td colSpan={4 + contest.problems.length} className="py-8 text-center text-slate-500">
                      Chưa có thí sinh nào nộp bài trong kỳ thi này.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
          </>
          )}
        </div>
      )}

      {/* Admin Tab: Violations Log */}
      {isAdmin && currentTab === 'violations' && (
        <div className="card overflow-x-auto border border-slate-800">
          {!violations ? (
            <div className="py-10 text-center"><Spinner /></div>
          ) : violations.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400">Chưa ghi nhận vi phạm nào trong kỳ thi này.</div>
          ) : (
            <table className="table-oj text-xs">
              <thead>
                <tr className="bg-slate-900/90 text-slate-400 uppercase">
                  <th>Thời gian</th>
                  <th>Thí sinh</th>
                  <th>Lý do vi phạm</th>
                  <th>Bài nộp tự động</th>
                  <th className="text-right">Hành động</th>
                </tr>
              </thead>
              <tbody>
                {violations.map((v) => (
                  <tr key={v.id} className="border-b border-slate-800/60">
                    <td className="font-mono text-slate-400">{fmtTime(v.created_at)}</td>
                    <td className="font-semibold text-slate-100">
                      {v.display_name ? `${v.display_name} (@${v.username})` : `@${v.username}`}
                    </td>
                    <td className="text-rose-300">{v.reason}</td>
                    <td>
                      {v.code_submitted && v.submission_id ? (
                        <button
                          type="button"
                          onClick={() => setViewingSubId(v.submission_id)}
                          className="text-sky-400 hover:underline font-mono"
                        >
                          Xem bài #{v.submission_id}
                        </button>
                      ) : (
                        <span className="text-slate-500">Không có code dở</span>
                      )}
                    </td>
                    <td className="text-right">
                      {v.is_unlocked ? (
                        <span className="text-emerald-400 font-semibold">🔓 Đã mở khóa</span>
                      ) : (
                        <button
                          type="button"
                          className="btn-secondary text-xs px-2.5 py-1 border-emerald-500/40 text-emerald-300"
                          onClick={async () => {
                            await api(`/contests/${id}/violations/${v.id}/unlock`, { method: 'POST' });
                            api(`/contests/${id}/violations`).then(setViolations);
                          }}
                        >
                          🔓 Mở khóa thi lại
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Tab 3: Submissions in this contest */}
      {currentTab === 'submissions' && (
        <div className="card overflow-x-auto border border-slate-800">
          {contest.status === 'active' && !isAdmin ? (
            <div className="p-8 text-center text-sm text-amber-300">
              🔒 Danh sách bài nộp tạm ẩn trong thời gian kỳ thi đang diễn ra.
            </div>
          ) : (
          <>
          {!submissions && (
            <div className="py-12 text-center">
              <Spinner />
            </div>
          )}
          {submissions && (
            <table className="table-oj">
              <thead>
                <tr className="bg-slate-900/90 text-slate-400 text-xs uppercase">
                  <th>#</th>
                  <th>Thời gian</th>
                  <th>Thí sinh</th>
                  <th>Bài tập</th>
                  <th>Ngôn ngữ</th>
                  <th>Kết quả</th>
                  <th className="text-right">Test</th>
                  <th className="text-right">Thời gian</th>
                  <th className="text-center w-28">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {submissions.map((s) => (
                  <tr key={s.id} className="border-b border-slate-800/60 hover:bg-slate-800/40">
                    <td className="font-mono text-slate-500">
                      <Link to={`/submissions/${s.id}`} className="hover:text-emerald-400">
                        #{s.id}
                      </Link>
                    </td>
                    <td className="text-xs text-slate-400 font-mono">{fmtTime(s.created_at)}</td>
                    <td className="font-medium text-slate-200">{s.username}</td>
                    <td>
                      <span className="font-mono text-slate-400 text-xs">[{s.problem_code}]</span>{' '}
                      <span className="text-slate-200">{s.problem_title}</span>
                    </td>
                    <td className="text-xs text-slate-400">{s.language}</td>
                    <td>
                      <VerdictBadge verdict={s.verdict} />
                    </td>
                    <td className="text-right text-xs text-slate-400">
                      {s.passed_tests}/{s.total_tests}
                    </td>
                    <td className="text-right font-mono text-xs text-slate-400">
                      {s.execution_time_ms} ms
                    </td>
                    <td className="text-center whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setViewingSubId(s.id)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-sky-500/15 border border-sky-500/35 text-sky-400 hover:bg-sky-500/25 hover:text-sky-300 font-semibold text-xs transition shadow-sm"
                        title="Xem mã nguồn bài nộp"
                      >
                        <span>👁</span>
                        <span>Xem code</span>
                      </button>
                    </td>
                  </tr>
                ))}
                {!submissions.length && (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-slate-500">
                      Chưa có bài nộp nào trong kỳ thi này.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
          </>
          )}
        </div>
      )}

      {/* Tab: Clarifications */}
      {currentTab === 'clarifications' && (
        <div className="space-y-4">
          {isAdmin && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!announceText.trim()) return;
                await api(`/contests/${id}/announcements`, {
                  method: 'POST',
                  body: { message: announceText.trim() },
                });
                setAnnounceText('');
                api(`/contests/${id}/clarifications`).then(setClarifications);
              }}
              className="card p-4 border border-amber-500/30 bg-amber-950/15 space-y-2"
            >
              <label className="block text-xs font-bold text-amber-300">📢 Phát thông báo chung cho toàn phòng thi</label>
              <div className="flex gap-2">
                <input
                  className="input flex-1 text-xs"
                  placeholder="Nhập thông báo chung..."
                  value={announceText}
                  onChange={(e) => setAnnounceText(e.target.value)}
                />
                <button type="submit" className="btn-primary text-xs px-3 py-1">Gửi thông báo</button>
              </div>
            </form>
          )}

          {user && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!clarText.trim()) return;
                await api(`/contests/${id}/clarifications`, {
                  method: 'POST',
                  body: { question: clarText.trim(), problem_id: clarProbId ? Number(clarProbId) : null },
                });
                setClarText('');
                api(`/contests/${id}/clarifications`).then(setClarifications);
              }}
              className="card p-4 border border-slate-800 space-y-2"
            >
              <label className="block text-xs font-bold text-slate-200">❓ Gửi câu hỏi làm rõ đề cho Ban tổ chức</label>
              <div className="flex flex-wrap gap-2">
                <select
                  className="input w-auto text-xs"
                  value={clarProbId}
                  onChange={(e) => setClarProbId(e.target.value)}
                >
                  <option value="">Chung toàn kỳ thi</option>
                  {(contest.problems || []).map((cp) => (
                    <option key={cp.problem_id} value={cp.problem_id}>
                      [{cp.code}] {cp.title}
                    </option>
                  ))}
                </select>
                <input
                  className="input flex-1 text-xs"
                  placeholder="Nhập câu hỏi của bạn..."
                  value={clarText}
                  onChange={(e) => setClarText(e.target.value)}
                />
                <button type="submit" className="btn-primary text-xs px-3 py-1">Gửi câu hỏi</button>
              </div>
            </form>
          )}

          <div className="space-y-2">
            {!clarifications ? (
              <div className="py-8 text-center"><Spinner /></div>
            ) : clarifications.length === 0 ? (
              <div className="card p-6 text-center text-xs text-slate-500">Chưa có câu hỏi hoặc thông báo nào.</div>
            ) : (
              clarifications.map((cl) => (
                <div key={cl.id} className="card p-4 border border-slate-800 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-100">{cl.username}</span>
                      {cl.problem_code && (
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-sky-300">
                          {cl.problem_code}
                        </span>
                      )}
                      {cl.is_public && (
                        <span className="rounded bg-emerald-500/15 text-emerald-300 px-1.5 py-0.5 text-[10px] font-bold">
                          Công khai
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-500 font-mono">{fmtTime(cl.created_at)}</span>
                  </div>
                  <p className="text-slate-200">{cl.question}</p>
                  {cl.answer && (
                    <div className="rounded border border-emerald-500/30 bg-emerald-950/20 p-2.5 text-emerald-200">
                      <strong>Trả lời:</strong> {cl.answer}
                    </div>
                  )}
                  {isAdmin && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <input
                        className="input flex-1 text-xs py-1"
                        placeholder="Nhập câu trả lời..."
                        value={answerDrafts[cl.id]?.text ?? (cl.answer || '')}
                        onChange={(e) =>
                          setAnswerDrafts((prev) => ({
                            ...prev,
                            [cl.id]: { text: e.target.value, pub: prev[cl.id]?.pub ?? cl.is_public },
                          }))
                        }
                      />
                      <label className="flex items-center gap-1 text-slate-300">
                        <input
                          type="checkbox"
                          checked={answerDrafts[cl.id]?.pub ?? cl.is_public}
                          onChange={(e) =>
                            setAnswerDrafts((prev) => ({
                              ...prev,
                              [cl.id]: { text: prev[cl.id]?.text ?? (cl.answer || ''), pub: e.target.checked },
                            }))
                          }
                        />
                        Công khai
                      </label>
                      <button
                        type="button"
                        className="btn-primary text-xs px-2.5 py-1"
                        onClick={async () => {
                          const d = answerDrafts[cl.id] || { text: cl.answer || '', pub: cl.is_public };
                          if (!d.text?.trim()) return;
                          await api(`/contests/${id}/clarifications/${cl.id}/answer`, {
                            method: 'POST',
                            body: { answer: d.text.trim(), is_public: Boolean(d.pub) },
                          });
                          api(`/contests/${id}/clarifications`).then(setClarifications);
                        }}
                      >
                        Trả lời
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Quick View Source Code Modal */}
      <SubmissionModal
        submissionId={viewingSubId}
        onClose={() => setViewingSubId(null)}
      />

      {/* Tab 4: Admin Settings Tab */}
      {isAdmin && currentTab === 'settings' && (
        <div className="space-y-6">
          {/* Main Info & Password Editor */}
          <form onSubmit={saveContestSettings} className="card p-5 border border-slate-800 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-bold text-slate-100 text-base flex items-center gap-2">
                  <span>⚙️</span> Thông tin & Mật khẩu kỳ thi
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Chỉnh sửa trực tiếp thông tin kỳ thi, đặt lại hoặc xóa bỏ mật khẩu bảo vệ.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="btn-danger text-xs px-3 py-1.5"
                  onClick={deleteContest}
                  disabled={editBusy}
                >
                  Xóa kỳ thi
                </button>
                <button type="submit" className="btn-primary text-xs px-4 py-1.5" disabled={editBusy}>
                  {editBusy ? <Spinner /> : 'Lưu thay đổi'}
                </button>
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-4">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Mã kỳ thi (Code)</label>
                <input
                  className="input font-mono text-xs"
                  value={editForm.code}
                  onChange={(e) => setEditForm({ ...editForm, code: e.target.value })}
                  required
                />
              </div>

              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-slate-400 mb-1">Tên kỳ thi</label>
                <input
                  className="input text-xs"
                  value={editForm.title}
                  onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Thời gian bắt đầu</label>
                <input
                  type="datetime-local"
                  className="input font-mono text-xs"
                  value={editForm.start_time}
                  onChange={(e) => setEditForm({ ...editForm, start_time: e.target.value })}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Thời gian kết thúc</label>
                <input
                  type="datetime-local"
                  className="input font-mono text-xs"
                  value={editForm.end_time}
                  onChange={(e) => setEditForm({ ...editForm, end_time: e.target.value })}
                  required
                />
              </div>

              {/* Password Section */}
              <div className="md:col-span-2 rounded border border-slate-800 bg-slate-950 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                    <span>🔑</span> Mật khẩu bảo vệ kỳ thi
                  </span>
                  {contest.has_password ? (
                    <span className="rounded bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                      🔒 Đang có mật khẩu
                    </span>
                  ) : (
                    <span className="rounded bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[11px] font-bold text-emerald-400">
                      🔓 Không có mật khẩu (tự do)
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    className="input text-xs font-mono flex-1"
                    placeholder="Nhập mật khẩu mới (nếu muốn đổi)..."
                    value={editForm.password}
                    onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                  />
                  {contest.has_password && (
                    <button
                      type="button"
                      className="btn-secondary text-xs whitespace-nowrap text-rose-400 hover:text-rose-300 border-rose-900/50"
                      onClick={removePassword}
                      disabled={editBusy}
                    >
                      Bỏ mật khẩu
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-slate-500">
                  Để trống ô trên nếu giữ nguyên mật khẩu hiện tại. Bấm "Bỏ mật khẩu" nếu muốn mở tự do.
                </p>
              </div>

              {/* Public/Private */}
              <div className="md:col-span-4 flex items-center gap-2 pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-300">
                  <input
                    type="checkbox"
                    checked={editForm.is_public}
                    onChange={(e) => setEditForm({ ...editForm, is_public: e.target.checked })}
                    className="rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-0"
                  />
                  <span>Công khai kỳ thi trên danh sách kỳ thi</span>
                </label>
              </div>

              {/* Description */}
              <div className="md:col-span-4">
                <label className="block text-xs font-semibold text-slate-400 mb-1">Mô tả / Thể lệ kỳ thi (Markdown)</label>
                <textarea
                  className="input h-28 font-mono text-xs leading-relaxed"
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  placeholder="Nhập thể lệ, quy định, cách tính điểm..."
                />
              </div>
            </div>
          </form>

          {/* Problem Manager within this Contest */}
          <div className="card p-5 border border-slate-800 space-y-4">
            <div className="border-b border-slate-800 pb-2">
              <h3 className="font-bold text-slate-100 text-sm">
                Quản lý bài tập trong kỳ thi ({contest.problems?.length || 0})
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Bạn có thể thêm cả bài <strong>Công khai (Public)</strong> và bài <strong>Riêng tư (Private)</strong> vào kỳ thi.
              </p>
            </div>

            {/* Add Problem Form */}
            <div className="flex flex-wrap items-center gap-2 p-3 bg-slate-950/60 rounded border border-slate-800 text-xs">
              <div className="flex-1 min-w-[260px]">
                <label className="block mb-1 font-semibold text-slate-400">Chọn bài tập:</label>
                <select
                  className="input text-xs"
                  value={selectedProbId}
                  onChange={(e) => setSelectedProbId(e.target.value)}
                >
                  {allProblems.map((p) => (
                    <option key={p.id} value={p.id}>
                      [{p.code}] {p.title} {p.is_public ? '(Public)' : '🔒 (Private - Chỉ cho thi)'}
                    </option>
                  ))}
                </select>
              </div>
              <div className="w-28">
                <label className="block mb-1 font-semibold text-slate-400">Điểm số bài:</label>
                <input
                  type="number"
                  className="input text-xs font-mono"
                  value={probPoints}
                  onChange={(e) => setProbPoints(Number(e.target.value))}
                />
              </div>
              <div className="self-end">
                <button className="btn-primary text-xs py-1.5 px-3" onClick={addProblem} disabled={editBusy}>
                  + Thêm bài vào kỳ thi
                </button>
              </div>
            </div>

            {/* Current Problems Table */}
            <div className="overflow-x-auto border border-slate-800 rounded">
              <table className="table-oj">
                <thead>
                  <tr className="bg-slate-900/90 text-slate-400 text-xs uppercase">
                    <th className="w-12 text-center">#</th>
                    <th>Mã bài</th>
                    <th>Tiêu đề bài</th>
                    <th className="text-center">Loại bài</th>
                    <th className="text-right">Điểm tối đa</th>
                    <th className="text-right">Hành động</th>
                  </tr>
                </thead>
                <tbody>
                  {contest.problems?.map((cp, idx) => (
                    <tr key={cp.id} className="border-b border-slate-800/60 hover:bg-slate-800/40">
                      <td className="text-center font-bold font-mono text-emerald-400">
                        {problemLetters[idx] || (idx + 1)}
                      </td>
                      <td className="font-mono text-xs font-semibold text-sky-400">{cp.code}</td>
                      <td className="text-slate-100 font-medium">{cp.title}</td>
                      <td className="text-center">
                        <span className="text-[11px] text-slate-400">
                          {allProblems.find((p) => p.id === cp.problem_id)?.is_public ? 'Public' : '🔒 Private'}
                        </span>
                      </td>
                      <td className="text-right font-mono text-xs text-slate-200">{cp.points}</td>
                      <td className="text-right">
                        <button
                          className="btn-danger text-xs px-2.5 py-0.5"
                          onClick={() => removeProblem(cp.problem_id)}
                          disabled={editBusy}
                        >
                          Bỏ khỏi kỳ thi
                        </button>
                      </td>
                    </tr>
                  ))}
                  {!contest.problems?.length && (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-slate-500 text-xs">
                        Chưa có bài tập nào được thêm vào kỳ thi này.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
