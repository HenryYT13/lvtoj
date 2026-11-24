import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { useLang } from '../i18n';
import { ErrorBox, Spinner } from './ui';
import { appAlert, appConfirm } from './AppDialog';

export default function CommentsSection({ problemId }) {
  const { user } = useAuth();
  const { t, lang } = useLang();
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [infoMsg, setInfoMsg] = useState('');

  const loadComments = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await api(`/problems/${problemId}/comments`);
      setComments(data || []);
    } catch (err) {
      setError(err.message || 'Không thể tải bình luận');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (problemId) {
      loadComments();
    }
  }, [problemId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!content.trim()) return;

    try {
      setSubmitting(true);
      setError(null);
      setInfoMsg('');
      const newComment = await api(`/problems/${problemId}/comments`, {
        method: 'POST',
        body: { content: content.trim() },
      });
      setContent('');
      setComments((prev) => [newComment, ...prev]);
      if (newComment && !newComment.is_approved) {
        setInfoMsg('Bình luận đã được gửi và đang chờ Admin duyệt.');
        setTimeout(() => setInfoMsg(''), 5000);
      }
    } catch (err) {
      setError(err.message || 'Lỗi khi gửi bình luận');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApprove = async (commentId) => {
    try {
      const updated = await api(`/comments/${commentId}/approve`, { method: 'POST' });
      setComments((prev) => prev.map((c) => (c.id === commentId ? updated : c)));
    } catch (err) {
      await appAlert(err.message || 'Không thể duyệt bình luận', 'Lỗi duyệt');
    }
  };

  const handleDelete = async (commentId) => {
    if (!await appConfirm(t('cmt_delete_confirm'), 'Xóa bình luận', { isDanger: true })) return;
    try {
      await api(`/comments/${commentId}`, { method: 'DELETE' });
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    } catch (err) {
      await appAlert(err.message || 'Không thể xóa bình luận', 'Lỗi xóa');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
        <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
          <span>💬</span> {t('cmt_title', { count: comments.length })}
        </h3>
        <span className="text-[11px] text-sky-400/80 bg-sky-950/40 border border-sky-800/40 px-2 py-0.5 rounded-full flex items-center gap-1">
          <span>🛡️</span> {t('cmt_mod_badge')}
        </span>
      </div>

      {/* Guidelines Box */}
      <div className="bg-sky-950/20 border border-sky-800/40 rounded-lg p-3 text-xs text-sky-300/90 flex items-start gap-2.5">
        <span className="text-base shrink-0 mt-0.5">💡</span>
        <div className="space-y-0.5">
          <p className="font-semibold text-sky-200">{t('cmt_guide_title')}</p>
          <p className="text-sky-300/80 leading-relaxed text-[11px]">
            {t('cmt_guide_body')}
          </p>
        </div>
      </div>

      <ErrorBox error={error} />
      {infoMsg && (
        <div className="rounded-md border border-amber-700/60 bg-amber-950/40 px-3 py-2 text-xs text-amber-300">
          ⏳ {infoMsg}
        </div>
      )}

      {/* Input Box */}
      {user ? (
        user.role === 'banned' || user.is_banned ? (
          <div className="p-3 bg-rose-950/40 border border-rose-900 text-rose-400 rounded-lg text-xs">
            {t('cmt_banned')}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-2">
            <textarea
              className="w-full rounded-lg border border-slate-800 bg-slate-950 p-3 text-xs text-slate-200 placeholder-slate-600 focus:border-sky-500 focus:outline-none transition resize-y min-h-[75px]"
              placeholder={t('cmt_placeholder')}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              disabled={submitting}
              maxLength={2000}
            />
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-slate-600">
                {t('cmt_chars', { count: content.length })}
              </span>
              <button
                type="submit"
                disabled={submitting || !content.trim()}
                className="btn-primary text-xs px-3.5 py-1.5 flex items-center gap-1.5 font-semibold disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <Spinner className="w-3.5 h-3.5" />
                    <span>{t('cmt_submitting')}</span>
                  </>
                ) : (
                  <>
                    <span>{t('cmt_send')}</span>
                    <span>➔</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )
      ) : (
        <div className="p-3 bg-slate-900/60 border border-slate-800 rounded-lg text-xs text-center text-slate-400">
          {t('cmt_login_prompt_1')}{' '}
          <Link to="/login" className="text-sky-400 underline font-medium">
            {t('cmt_login_prompt_2')}
          </Link>{' '}
          {t('cmt_login_prompt_3')}
        </div>
      )}

      {/* Comments List */}
      <div className="space-y-2.5 pt-2">
        {loading ? (
          <div className="py-6 text-center text-slate-500 text-xs flex justify-center items-center gap-2">
            <Spinner className="w-4 h-4" /> {t('cmt_loading')}
          </div>
        ) : comments.length === 0 ? (
          <p className="py-4 text-center text-xs text-slate-600">
            {t('cmt_empty')}
          </p>
        ) : (
          comments.map((c) => (
            <div
              key={c.id}
              className="p-3 rounded-lg border border-slate-800/80 bg-slate-950/60 space-y-1.5 hover:border-slate-700 transition"
            >
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-200">{c.username}</span>
                  {c.user_role === 'admin' ? (
                    <span className="text-[10px] px-1.5 py-0.2 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded font-mono">
                      ADMIN
                    </span>
                  ) : (
                    <span className="text-[10px] px-1.5 py-0.2 bg-slate-800 text-slate-400 rounded font-mono">
                      {t('cmt_role_student')}
                    </span>
                  )}
                  <span className="text-[11px] text-slate-500">
                    {new Date(c.created_at).toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN', {
                      hour: '2-digit',
                      minute: '2-digit',
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                    })}
                  </span>
                  {c.is_approved === false && (
                    <span className="rounded bg-amber-500/20 border border-amber-500/40 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                      ⏳ Chờ duyệt
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {c.is_approved === false && user?.role === 'admin' && (
                    <button
                      onClick={() => handleApprove(c.id)}
                      className="text-[11px] text-emerald-400 hover:text-emerald-300 transition font-semibold"
                    >
                      ✓ Duyệt
                    </button>
                  )}
                  {(user?.id === c.user_id || user?.role === 'admin') && (
                    <button
                      onClick={() => handleDelete(c.id)}
                      className="text-[11px] text-slate-500 hover:text-rose-400 transition"
                      title={t('common_delete')}
                    >
                      🗑️ {t('common_delete')}
                    </button>
                  )}
                </div>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap break-words">
                {c.content}
              </p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
