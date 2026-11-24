import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { useLang } from '../i18n';
import { DifficultyLabel, ErrorBox, Markdown, Spinner, fmtTime } from '../components/ui';

export default function ProfilePage() {
  const { username } = useParams();
  const { user: me, loading: authLoading, refreshUser } = useAuth();
  const { t } = useLang();
  const targetUsername = username || me?.username;

  const [profile, setProfile] = useState(null);
  const [error, setError] = useState(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');

  // Display name & username change
  const [editingInfo, setEditingInfo] = useState(false);
  const [displayNameDraft, setDisplayNameDraft] = useState('');
  const [newUsernameDraft, setNewUsernameDraft] = useState('');
  const [savingInfo, setSavingInfo] = useState(false);
  const [infoMsg, setInfoMsg] = useState('');

  useEffect(() => {
    if (!targetUsername) return;
    setError(null);
    setProfile(null);
    api(`/users/profile/${encodeURIComponent(targetUsername)}`)
      .then((d) => {
        setProfile(d);
        setDraft(d.about_me || '');
        setDisplayNameDraft(d.display_name || '');
        setNewUsernameDraft(d.username || '');
      })
      .catch(setError);
  }, [targetUsername]);

  if (!username && !authLoading && !me) {
    return <Navigate to="/login" replace />;
  }
  if (!targetUsername) {
    return <div className="p-10 text-center"><Spinner /></div>;
  }

  const isOwn = me && profile && me.username === profile.username;
  const acRate = profile && profile.total_submissions > 0
    ? ((profile.ac_submissions / profile.total_submissions) * 100).toFixed(1)
    : '0.0';

  const handleSave = async () => {
    setSaving(true);
    setSaveMsg('');
    setError(null);
    try {
      await api('/users/me/about', { method: 'PATCH', body: { about_me: draft } });
      setProfile((prev) => ({ ...prev, about_me: draft }));
      await refreshUser?.();
      setEditing(false);
      setSaveMsg('Đã lưu About Me!');
      setTimeout(() => setSaveMsg(''), 3000);
    } catch (e) {
      setError(e);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveInfo = async (e) => {
    e.preventDefault();
    setSavingInfo(true);
    setInfoMsg('');
    setError(null);
    try {
      const payload = { display_name: displayNameDraft };
      if (newUsernameDraft.trim() && newUsernameDraft.trim() !== profile.username) {
        payload.new_username = newUsernameDraft.trim();
      }
      const updated = await api('/users/me/profile', { method: 'PATCH', body: payload });
      setProfile((prev) => ({
        ...prev,
        username: updated.username,
        display_name: updated.display_name,
        pending_username: updated.pending_username,
      }));
      await refreshUser?.();
      setEditingInfo(false);
      setInfoMsg(
        updated.pending_username
          ? `Đã lưu tên hiển thị! Yêu cầu đổi username thành "@${updated.pending_username}" đang chờ Admin duyệt.`
          : 'Đã cập nhật thông tin tài khoản!'
      );
      setTimeout(() => setInfoMsg(''), 5000);
    } catch (err) {
      setError(err);
    } finally {
      setSavingInfo(false);
    }
  };

  const toggleProblemPublic = async (problemId) => {
    try {
      const res = await api(`/users/me/favourites/${problemId}/public`, { method: 'PATCH' });
      setProfile((prev) => {
        if (!prev) return prev;
        const updated = (prev.favourite_problems || []).map((p) =>
          p.id === problemId ? { ...p, is_public: res.is_public } : p
        );
        return { ...prev, favourite_problems: updated };
      });
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 space-y-5 animate-fade-in-up">
      <ErrorBox error={error} />

      {!profile && !error && (
        <div className="py-14 text-center"><Spinner className="h-6 w-6" /></div>
      )}

      {profile && (
        <>
          {/* DMOJ-style User Header Card */}
          <div className="card p-6 bg-gradient-to-br from-slate-900/90 to-slate-950 border-slate-800 flex flex-col sm:flex-row sm:items-center gap-5">
            {profile.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={profile.display_name || profile.username}
                className="h-20 w-20 shrink-0 rounded-2xl object-cover border border-emerald-500/40 shadow-lg"
              />
            ) : (
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500/25 to-sky-500/20 border border-emerald-500/40 text-2xl font-black text-emerald-300 shadow-lg">
                {(profile.display_name || profile.username).slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-bold text-slate-100">
                  {profile.display_name || profile.username}
                </h1>
                {profile.display_name && (
                  <span className="text-sm font-mono text-slate-400">@{profile.username}</span>
                )}
                {profile.role === 'admin' && (
                  <span className="rounded bg-amber-500/20 border border-amber-500/40 px-2 py-0.5 text-xs font-mono font-semibold text-amber-300">
                    ⭐ Admin
                  </span>
                )}
                {profile.team_role === 'H/S đội tuyển LVT' && (
                  <span className="rounded bg-indigo-500/20 border border-indigo-500/40 px-2 py-0.5 text-xs font-semibold text-indigo-300">
                    🏆 H/S đội tuyển LVT
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 font-mono">
                {t('prof_joined', { time: fmtTime(profile.created_at) })}
              </p>
              {isOwn && profile.pending_username && (
                <p className="text-xs text-amber-300 font-medium">
                  {t('prof_pending_uname', { name: profile.pending_username })}
                </p>
              )}
              {isOwn && (
                <div className="pt-1 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className="btn-secondary text-xs px-2.5 py-1"
                    onClick={() => setEditingInfo((v) => !v)}
                  >
                    {editingInfo ? t('common_close') : t('prof_edit_info_btn')}
                  </button>
                  {infoMsg && <span className="text-xs text-emerald-400 animate-pop-in">✓ {infoMsg}</span>}
                </div>
              )}
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-center">
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 flex flex-col justify-center">
                <div className="text-xl font-bold text-emerald-400 font-mono">{profile.solved_count}</div>
                <div className="text-xs text-slate-400 mt-1">{t('prof_stat_solved')}</div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 flex flex-col justify-center">
                <div className="text-xl font-bold text-sky-400 font-mono">{profile.total_submissions}</div>
                <div className="text-xs text-slate-400 mt-1">{t('prof_stat_subs')}</div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 flex flex-col justify-center">
                <div className="text-xl font-bold text-amber-300 font-mono">{acRate}%</div>
                <div className="text-xs text-slate-400 mt-1">{t('prof_stat_ac_rate')}</div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 flex flex-col justify-center">
                <div className="text-xl font-bold text-orange-400 font-mono">
                  🔥 {profile.current_streak || 0} <span className="text-xs font-normal text-slate-400">(max {profile.longest_streak || 0})</span>
                </div>
                <div className="text-xs text-slate-400 mt-1">Streak luyện tập (ngày)</div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 flex flex-col justify-center">
                <div className="text-xl font-bold text-fuchsia-400 font-mono">
                  🏅 {profile.badges?.length || 0}
                </div>
                <div className="text-xs text-slate-400 mt-1">Huy hiệu đạt được</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const w = window.open('', '_blank', 'width=800,height=600');
                  if (!w) return;
                  w.document.write(`
                    <html><head><title>Phiếu thành tích - ${profile.username}</title>
                    <style>body{font-family:system-ui,sans-serif;padding:40px;background:#f8fafc;color:#0f172a}
                    .cert{border:4px double #0284c7;padding:36px;border-radius:16px;background:#fff;max-width:680px;margin:auto;text-align:center}
                    h1{color:#0369a1;margin-bottom:4px} .stats{display:flex;justify-content:space-around;margin:24px 0;padding:16px;background:#f1f5f9;border-radius:10px}
                    .stat b{font-size:22px;display:block;color:#0f172a}</style></head>
                    <body><div class="cert">
                      <h1>🎓 PHIẾU THÀNH TÍCH LVTOJ</h1>
                      <p>Chứng nhận thành tích luyện tập lập trình thi đấu</p>
                      <h2>${profile.display_name || profile.username} (@${profile.username})</h2>
                      <p>Nhóm: <strong>${profile.team_role || 'Thành viên'}</strong></p>
                      <div class="stats">
                        <div class="stat"><b>${profile.solved_count}</b>Bài đã giải (AC)</div>
                        <div class="stat"><b>${profile.total_submissions}</b>Tổng lần nộp</div>
                        <div class="stat"><b>${profile.longest_streak || 0} ngày</b>Streak kỷ lục</div>
                        <div class="stat"><b>${profile.badges?.length || 0}</b>Huy hiệu</div>
                      </div>
                      <p style="font-size:12px;color:#64748b">Xuất ngày ${new Date().toLocaleDateString('vi-VN')} • LVTOJ Online Judge</p>
                    </div><script>window.print();</script></body></html>
                  `);
                  w.document.close();
                }}
                className="rounded-xl border border-sky-500/40 bg-sky-950/30 hover:bg-sky-900/40 text-sky-300 p-3.5 flex flex-col items-center justify-center transition-all hover:scale-[1.02] active:scale-95 text-xs font-semibold"
              >
                <span className="text-lg mb-0.5">🎓</span>
                <span>Xuất Phiếu thành tích</span>
              </button>
            </div>
          </div>

          {isOwn && editingInfo && (
            <form onSubmit={handleSaveInfo} className="card p-5 border-slate-800 space-y-4 animate-scale-in">
              <h2 className="text-sm font-bold text-slate-100">{t('prof_info_title')}</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-slate-400">{t('prof_display_name')}</label>
                  <input
                    className="input"
                    value={displayNameDraft}
                    onChange={(e) => setDisplayNameDraft(e.target.value)}
                    placeholder="Nguyễn Văn A"
                    maxLength={64}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">
                    {t('prof_username_req')}
                  </label>
                  <input
                    className="input font-mono"
                    value={newUsernameDraft}
                    onChange={(e) => setNewUsernameDraft(e.target.value)}
                    pattern="^[A-Za-z0-9_.-]+$"
                    minLength={3}
                    maxLength={32}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" className="btn-secondary text-xs" onClick={() => setEditingInfo(false)}>
                  {t('common_cancel')}
                </button>
                <button type="submit" className="btn-primary text-xs" disabled={savingInfo}>
                  {savingInfo ? t('common_saving') : t('prof_save_changes')}
                </button>
              </div>
            </form>
          )}

          {/* About Me Card (DMOJ style + KaTeX) */}
          <div className="card border-slate-800 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/80 px-5 py-3">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-100">
                  {t('prof_about_title')} <span className="text-xs font-mono font-normal text-emerald-400">(Markdown + KaTeX)</span>
                </h2>
                {saveMsg && <span className="text-xs text-emerald-400 animate-pop-in">✓ {saveMsg}</span>}
              </div>
              {isOwn && !editing && (
                <button className="btn-secondary text-xs" onClick={() => setEditing(true)}>
                  {t('prof_edit_about')}
                </button>
              )}
            </div>

            <div className="p-5">
              {editing ? (
                <div className="space-y-4 animate-scale-in">
                  <div className="rounded-md bg-slate-950/60 border border-slate-800 px-3 py-2 text-xs text-slate-400 flex flex-wrap gap-3">
                    <span>Hỗ trợ <strong>Markdown</strong> &amp; công thức toán <strong>KaTeX</strong>:</span>
                    <code>$a^2 + b^2 = c^2$</code>
                    <code>{'$$\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}$$'}</code>
                  </div>
                  <div className="grid gap-4 lg:grid-cols-2">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-slate-400">Nội dung (Markdown + LaTeX/KaTeX)</label>
                      <textarea
                        className="input min-h-[260px] font-mono text-xs leading-relaxed"
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        placeholder={'Xin chào! Mình là học sinh chuyên Tin.\n\nCông thức yêu thích: $O(n \\log n)$\n\n$$\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}$$'}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-slate-400">Xem trước (Live Preview)</label>
                      <div className="min-h-[260px] rounded-md border border-slate-800 bg-slate-950/70 p-4 overflow-auto">
                        {draft.trim() ? (
                          <Markdown>{draft}</Markdown>
                        ) : (
                          <p className="text-xs text-slate-500 italic">Chưa có nội dung...</p>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      className="btn-secondary text-xs"
                      disabled={saving}
                      onClick={() => {
                        setDraft(profile.about_me || '');
                        setEditing(false);
                      }}
                    >
                      {t('common_cancel')}
                    </button>
                    <button className="btn-primary text-xs" disabled={saving} onClick={handleSave}>
                      {saving ? t('common_saving') : t('prof_save_about')}
                    </button>
                  </div>
                </div>
              ) : profile.about_me?.trim() ? (
                <Markdown>{profile.about_me}</Markdown>
              ) : (
                <p className="text-sm text-slate-500 italic">
                  {isOwn
                    ? t('prof_about_empty_own')
                    : t('prof_about_empty_other')}
                </p>
              )}
            </div>
          </div>

          {/* Badges / Huy hiệu */}
          {profile.badges?.length > 0 && (
            <div className="card border-slate-800 overflow-hidden">
              <div className="border-b border-slate-800 bg-slate-900/80 px-5 py-3">
                <h2 className="text-base font-bold text-slate-100">🏅 Huy hiệu &amp; Thành tích ({profile.badges.length})</h2>
              </div>
              <div className="p-5 flex flex-wrap gap-3">
                {profile.badges.map((b) => (
                  <div
                    key={b.key}
                    title={b.description}
                    className="flex items-center gap-2.5 rounded-xl border border-amber-500/30 bg-amber-950/20 px-3.5 py-2"
                  >
                    <span className="text-2xl">{b.icon}</span>
                    <div>
                      <div className="text-xs font-bold text-amber-200">{b.title}</div>
                      <div className="text-[11px] text-slate-400">{b.description}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Favourite Problems (Individual public/private toggle) */}
          {(isOwn || (profile.favourite_problems && profile.favourite_problems.length > 0)) && (
            <div className="card border-slate-800 overflow-hidden">
              <div className="border-b border-slate-800 bg-slate-900/80 px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-slate-100">
                    ⭐ Bài tập yêu thích ({profile.favourite_problems?.length || 0})
                  </h2>
                  {isOwn && (
                    <span className="text-[11px] text-slate-400">
                      (Bấm 🌐 / 🔒 trên từng bài để chọn bài công khai lên hồ sơ)
                    </span>
                  )}
                </div>
              </div>
              <div className="p-5">
                {profile.favourite_problems?.length ? (
                  <div className="flex flex-wrap gap-2.5">
                    {profile.favourite_problems.map((p) => (
                      <div
                        key={p.id}
                        className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs transition ${
                          p.is_public
                            ? 'border-emerald-500/40 bg-emerald-950/20 shadow-[0_0_15px_-3px_rgba(16,185,129,0.15)]'
                            : 'border-slate-800 bg-slate-950/70'
                        }`}
                      >
                        <Link
                          to={`/problems/${p.id}`}
                          className="inline-flex items-center gap-1.5 hover:text-sky-300 transition"
                        >
                          <span className="font-mono font-bold text-amber-300">{p.code}</span>
                          <span className="text-slate-300 max-w-[180px] truncate">{p.title}</span>
                          <DifficultyLabel value={p.difficulty} />
                        </Link>
                        {isOwn && (
                          <button
                            type="button"
                            onClick={() => toggleProblemPublic(p.id)}
                            className={`ml-1 rounded px-1.5 py-0.5 text-[10px] font-semibold border transition flex items-center gap-1 ${
                              p.is_public
                                ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/30'
                                : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200'
                            }`}
                            title={
                              p.is_public
                                ? 'Đang công khai trên hồ sơ - Bấm để chuyển sang riêng tư'
                                : 'Đang riêng tư - Bấm để công khai bài này trên hồ sơ'
                            }
                          >
                            <span>{p.is_public ? '🌐' : '🔒'}</span>
                            <span>{p.is_public ? 'Công khai' : 'Riêng tư'}</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500 italic">
                    {isOwn ? 'Chưa đánh dấu bài tập yêu thích nào.' : 'Người dùng chưa công khai bài tập yêu thích nào.'}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Activity Heatmap (GitHub / LeetCode style) */}
          {profile.activity_heatmap?.length > 0 && (
            <div className="card border-slate-800 overflow-hidden">
              <div className="border-b border-slate-800 bg-slate-900/80 px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-slate-100">🔥 Chuỗi luyện tập &amp; Heatmap (6 tháng qua)</h2>
                <div className="flex items-center gap-3 text-xs font-mono">
                  <span className="text-orange-400 font-bold">Streak: {profile.current_streak || 0} ngày</span>
                  <span className="text-slate-400">Kỷ lục: {profile.longest_streak || 0} ngày</span>
                </div>
              </div>
              <div className="p-5 overflow-x-auto">
                <div className="inline-grid grid-flow-col grid-rows-7 gap-1">
                  {profile.activity_heatmap.map((cell) => {
                    const c = cell.count || 0;
                    const cls =
                      c === 0
                        ? 'bg-slate-800/70'
                        : cell.ac > 0 && c >= 5
                        ? 'bg-emerald-400'
                        : cell.ac > 0 && c >= 2
                        ? 'bg-emerald-500'
                        : cell.ac > 0
                        ? 'bg-emerald-600'
                        : 'bg-sky-700/70';
                    return (
                      <div
                        key={cell.date}
                        title={`${cell.date}: ${c} bài nộp (${cell.ac} AC)`}
                        className={`h-3 w-3 rounded-[2px] ${cls} transition-transform hover:scale-125`}
                      />
                    );
                  })}
                </div>
                <div className="mt-3 flex items-center justify-end gap-1.5 text-[11px] text-slate-400">
                  <span>Ít</span>
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-slate-800/70" />
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-sky-700/70" />
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-emerald-600" />
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-emerald-500" />
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-emerald-400" />
                  <span>Nhiều</span>
                </div>
              </div>
            </div>
          )}

          {/* Difficulty Statistics (Only difficulty, spacious bars) */}
          {profile.difficulty_stats && (
            <div className="card border-slate-800 overflow-hidden">
              <div className="border-b border-slate-800 bg-slate-900/80 px-5 py-3.5 flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
                  <span>📊</span> Tiến độ giải bài theo độ khó
                </h2>
                <span className="text-xs text-slate-400 font-mono">
                  Tổng: {profile.solved_count} bài AC
                </span>
              </div>
              <div className="p-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {[
                    ['easy', 'Dễ', 'text-emerald-400', 'bg-emerald-500', 'border-emerald-500/25 bg-emerald-950/20'],
                    ['medium', 'Trung bình', 'text-amber-300', 'bg-amber-500', 'border-amber-500/25 bg-amber-950/20'],
                    ['hard', 'Khó', 'text-rose-400', 'bg-rose-500', 'border-rose-500/25 bg-rose-950/20'],
                  ].map(([k, label, textCls, barCls, cardCls]) => {
                    const st = profile.difficulty_stats[k] || { solved: 0, total: 0 };
                    const pct = st.total > 0 ? Math.round((st.solved / st.total) * 100) : 0;
                    return (
                      <div key={k} className={`rounded-xl border ${cardCls} p-4 space-y-3`}>
                        <div className="flex items-center justify-between">
                          <span className={`text-sm font-bold ${textCls}`}>{label}</span>
                          <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-200">
                            {st.solved} / {st.total} ({pct}%)
                          </span>
                        </div>
                        <div className="h-3 w-full rounded-full bg-slate-900 border border-slate-800/80 overflow-hidden p-0.5">
                          <div
                            className={`h-full rounded-full ${barCls} transition-all duration-500`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Solved Problems (DMOJ style) */}
          <div className="card border-slate-800 overflow-hidden">
            <div className="border-b border-slate-800 bg-slate-900/80 px-5 py-3 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-100">
                {t('prof_solved_title', { count: profile.solved_count })}
              </h2>
            </div>
            <div className="p-5">
              {profile.solved_problems?.length ? (
                <div className="flex flex-wrap gap-2">
                  {profile.solved_problems.map((p) => (
                    <Link
                      key={p.id}
                      to={`/problems/${p.id}`}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-800 bg-slate-950/70 px-2.5 py-1 text-xs hover:border-emerald-500/50 hover:bg-slate-800/70 transition"
                      title={p.title}
                    >
                      <span className="font-mono font-bold text-emerald-400">{p.code}</span>
                      <span className="text-slate-300 max-w-[160px] truncate">{p.title}</span>
                      <DifficultyLabel value={p.difficulty} />
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500 italic">Chưa giải bài tập nào.</p>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
