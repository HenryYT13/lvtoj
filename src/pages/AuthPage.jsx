import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { ErrorBox } from '../components/ui';

export default function AuthPage({ mode }) {
  const { login, register } = useAuth();
  const nav = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [pendingMsg, setPendingMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const isLogin = mode === 'login';

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError(null); setPendingMsg(null);
    try {
      if (isLogin) {
        await login(username, password);
        nav('/problems');
      } else {
        const res = await register(username, password);
        if (res?.pending || !res?.access_token) {
          setPendingMsg(res?.message || 'Đăng ký thành công! Tài khoản đang chờ Admin duyệt trước khi có thể đăng nhập.');
          setUsername('');
          setPassword('');
        } else {
          nav('/problems');
        }
      }
    }
    catch (err) { setError(err); } finally { setBusy(false); }
  };

  return (
    <div className="flex justify-center px-4 py-16 animate-fade-in-up">
      <form onSubmit={submit} className="card w-full max-w-sm space-y-4 p-6">
        <h1 className="text-xl font-semibold text-slate-100">{isLogin ? 'Đăng nhập' : 'Đăng ký tài khoản'}</h1>
        <ErrorBox error={error} />
        {pendingMsg && (
          <div className="rounded-md border border-emerald-700/60 bg-emerald-950/50 px-3 py-2.5 text-sm text-emerald-300 animate-scale-in">
            <p className="font-semibold">⏳ Đang chờ duyệt</p>
            <p className="mt-1 text-xs leading-relaxed">{pendingMsg}</p>
          </div>
        )}
        <div>
          <label className="mb-1 block text-xs text-slate-400">Username</label>
          <input className="input" value={username} onChange={(e) => setUsername(e.target.value)} autoFocus required />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-400">Password</label>
          <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={isLogin ? 1 : 6} />
        </div>
        <button className="btn-primary w-full" disabled={busy}>{busy ? '…' : isLogin ? 'Login' : 'Register'}</button>
        <p className="text-center text-sm text-slate-400">
          {isLogin ? <>No account? <Link className="text-emerald-400" to="/register">Register</Link></>
            : <>Have an account? <Link className="text-emerald-400" to="/login">Login</Link></>}
        </p>
      </form>
    </div>
  );
}
