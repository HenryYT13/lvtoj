import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { ErrorBox, Spinner } from './ui';

export default function CommentsSection({ problemId }) {
  const { user } = useAuth();
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [bannedNotice, setBannedNotice] = useState(null);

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
      setBannedNotice(null);
      const newComment = await api(`/problems/${problemId}/comments`, {
        method: 'POST',
        body: { content: content.trim() },
      });
      setContent('');
      setComments((prev) => [newComment, ...prev]);
    } catch (err) {
      if (err.status === 403 && (err.message.includes('banned') || err.message.includes('khóa'))) {
        setBannedNotice(err.message);
      } else {
        setError(err.message || 'Lỗi khi gửi bình luận');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (commentId) => {
    if (!window.confirm('Bạn có chắc chắn muốn xóa bình luận này?')) return;
    try {
      await api(`/comments/${commentId}`, { method: 'DELETE' });
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    } catch (err) {
      alert(err.message || 'Không thể xóa bình luận');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
        <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
          <span>💬</span> Thảo luận & Hỏi đáp ({comments.length})
        </h3>
        <span className="text-[11px] text-sky-400/80 bg-sky-950/40 border border-sky-800/40 px-2 py-0.5 rounded-full flex items-center gap-1">
          <span>🛡️</span> Groq AI duyệt tự động
        </span>
      </div>

      {/* Warning Box */}
      <div className="bg-amber-950/20 border border-amber-800/40 rounded-lg p-3 text-xs text-amber-300/90 flex items-start gap-2.5">
        <span className="text-base shrink-0 mt-0.5">⚠️</span>
        <div className="space-y-1">
          <p className="font-semibold text-amber-200">Quy tắc ứng xử học đường trên LVTOJ:</p>
          <p className="text-amber-300/80 leading-relaxed text-[11px]">
            Hệ thống dùng AI kiểm duyệt mọi bình luận. Tuyệt đối không chửi tục, lăng mạ, bôi nhọ, nói xấu hoặc spam link.
            <strong className="text-rose-400"> Mọi tài khoản vi phạm sẽ bị KHÓA (BAN) vĩnh viễn ngay lập tức.</strong>
          </p>
        </div>
      </div>

      <ErrorBox error={error} />

      {bannedNotice && (
        <div className="p-3 bg-rose-950/60 border border-rose-800 text-rose-300 rounded-lg text-xs space-y-1">
          <p className="font-bold flex items-center gap-1.5">
            <span>🚫</span> TÀI KHOẢN ĐÃ BỊ KHÓA
          </p>
          <p>{bannedNotice}</p>
        </div>
      )}

      {/* Input Box */}
      {user ? (
        user.role === 'banned' || user.is_banned ? (
          <div className="p-3 bg-rose-950/40 border border-rose-900 text-rose-400 rounded-lg text-xs">
            Tài khoản của bạn đã bị khóa do vi phạm tiêu chuẩn cộng đồng. Bạn không thể bình luận.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-2">
            <textarea
              className="w-full rounded-lg border border-slate-800 bg-slate-950 p-3 text-xs text-slate-200 placeholder-slate-600 focus:border-sky-500 focus:outline-none transition resize-y min-h-[75px]"
              placeholder="Viết câu hỏi, chia sẻ ý tưởng thuật toán hoặc xin gợi ý giải bài..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              disabled={submitting}
              maxLength={2000}
            />
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-slate-600">
                {content.length}/2000 ký tự • Giữ văn hóa học đường trong sáng
              </span>
              <button
                type="submit"
                disabled={submitting || !content.trim()}
                className="btn-primary text-xs px-3.5 py-1.5 flex items-center gap-1.5 font-semibold disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <Spinner className="w-3.5 h-3.5" />
                    <span>AI đang kiểm duyệt...</span>
                  </>
                ) : (
                  <>
                    <span>Gửi bình luận</span>
                    <span>➔</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )
      ) : (
        <div className="p-3 bg-slate-900/60 border border-slate-800 rounded-lg text-xs text-center text-slate-400">
          Vui lòng{' '}
          <Link to="/login" className="text-sky-400 underline font-medium">
            đăng nhập
          </Link>{' '}
          để tham gia bình luận và thảo luận bài tập cùng các bạn.
        </div>
      )}

      {/* Comments List */}
      <div className="space-y-2.5 pt-2">
        {loading ? (
          <div className="py-6 text-center text-slate-500 text-xs flex justify-center items-center gap-2">
            <Spinner className="w-4 h-4" /> Đang tải thảo luận...
          </div>
        ) : comments.length === 0 ? (
          <p className="py-4 text-center text-xs text-slate-600">
            Chưa có bình luận nào cho bài tập này. Hãy là người đầu tiên đặt câu hỏi hoặc gợi ý!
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
                      Học sinh
                    </span>
                  )}
                  <span className="text-[11px] text-slate-500">
                    {new Date(c.created_at).toLocaleString('vi-VN', {
                      hour: '2-digit',
                      minute: '2-digit',
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                    })}
                  </span>
                </div>
                {(user?.id === c.user_id || user?.role === 'admin') && (
                  <button
                    onClick={() => handleDelete(c.id)}
                    className="text-[11px] text-slate-500 hover:text-rose-400 transition"
                    title="Xóa bình luận"
                  >
                    🗑️ Xóa
                  </button>
                )}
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
