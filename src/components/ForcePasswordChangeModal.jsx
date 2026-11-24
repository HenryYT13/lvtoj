import { useState } from 'react';
import { createPortal } from 'react-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { ErrorBox, Spinner } from './ui';

export default function ForcePasswordChangeModal() {
  const { user, refreshUser, logout } = useAuth();
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  if (!user || !user.must_change_password) return null;

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    if (newPwd.length < 6) {
      setError('Mật khẩu mới phải có ít nhất 6 ký tự.');
      return;
    }
    if (newPwd !== confirmPwd) {
      setError('Mật khẩu xác nhận không khớp.');
      return;
    }
    setBusy(true);
    try {
      await api('/auth/change-password', {
        method: 'POST',
        body: { new_password: newPwd },
      });
      setNewPwd('');
      setConfirmPwd('');
      await refreshUser?.();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 animate-modal-backdrop">
      <form
        onSubmit={submit}
        className="card w-full max-w-md border border-amber-500/40 bg-slate-900/95 p-6 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9),0_0_35px_-5px_rgba(245,158,11,0.3)] space-y-4 rounded-2xl animate-modal-bounce"
      >
        <div className="border-b border-slate-800 pb-3">
          <h3 className="text-base font-bold text-amber-300 flex items-center gap-2">
            <span>🔐</span> Bắt buộc đổi mật khẩu mới
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Tài khoản <strong className="text-slate-200">@{user.username}</strong> đang sử dụng mật khẩu tạm thời do Quản trị viên cấp. Vui lòng đặt mật khẩu mới để tiếp tục sử dụng hệ thống.
          </p>
        </div>

        <ErrorBox error={error} />

        <div>
          <label className="mb-1 block text-xs text-slate-400">Mật khẩu mới (ít nhất 6 ký tự)</label>
          <input
            type="password"
            className="input"
            value={newPwd}
            onChange={(e) => setNewPwd(e.target.value)}
            required
            minLength={6}
            autoFocus
          />
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-400">Xác nhận mật khẩu mới</label>
          <input
            type="password"
            className="input"
            value={confirmPwd}
            onChange={(e) => setConfirmPwd(e.target.value)}
            required
            minLength={6}
          />
        </div>

        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            onClick={logout}
            disabled={busy}
            className="text-xs text-slate-400 hover:text-rose-400 underline"
          >
            Đăng xuất
          </button>
          <button type="submit" disabled={busy} className="btn-primary text-xs px-4 py-2">
            {busy ? <Spinner /> : 'Lưu mật khẩu mới'}
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
}
