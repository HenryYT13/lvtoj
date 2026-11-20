import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { useLang } from '../i18n';
import { ErrorBox } from '../components/ui';

export default function AuthPage({ mode }) {
  const { login, loginWithGoogle, register } = useAuth();
  const { t } = useLang();
  const nav = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [error, setError] = useState(null);
  const [pendingMsg, setPendingMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [googleCfg, setGoogleCfg] = useState(null);
  const gsiRef = useRef(null);
  const isLogin = mode === 'login';

  useEffect(() => {
    if (!isLogin) return;
    api('/auth/google/config').then(setGoogleCfg).catch(() => {});
  }, [isLogin]);

  useEffect(() => {
    if (!isLogin || !googleCfg?.enabled || !googleCfg?.client_id || !gsiRef.current) return;
    const init = () => {
      if (!window.google?.accounts?.id || !gsiRef.current) return;
      window.google.accounts.id.initialize({
        client_id: googleCfg.client_id,
        callback: async (res) => {
          if (!res?.credential) return;
          setBusy(true); setError(null);
          try {
            await loginWithGoogle(res.credential);
            nav('/problems');
          } catch (err) {
            setError(err);
          } finally {
            setBusy(false);
          }
        },
      });
      gsiRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(gsiRef.current, { theme: 'outline', size: 'large', width: 320 });
    };
    if (window.google?.accounts?.id) {
      init();
    } else {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.defer = true;
      s.onload = init;
      document.head.appendChild(s);
    }
  }, [isLogin, googleCfg]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError(null); setPendingMsg(null);
    try {
      if (isLogin) {
        await login(username, password);
        nav('/problems');
      } else {
        if (!acceptedPrivacy) {
          setError('Bạn phải chấp nhận với điều khoản riêng tư và xác nhận đã được phụ huynh / người giám hộ cho phép.');
          setBusy(false);
          return;
        }
        const res = await register(username, password, acceptedPrivacy);
        if (res?.pending || !res?.access_token) {
          setPendingMsg(res?.message || 'Đăng ký thành công! Tài khoản đang chờ Admin duyệt trước khi có thể đăng nhập.');
          setUsername('');
          setPassword('');
          setAcceptedPrivacy(false);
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
        <h1 className="text-xl font-semibold text-slate-100">{isLogin ? t('auth_login_title') : t('auth_register_title')}</h1>
        <ErrorBox error={error} />
        {pendingMsg && (
          <div className="rounded-md border border-emerald-700/60 bg-emerald-950/50 px-3 py-2.5 text-sm text-emerald-300 animate-scale-in">
            <p className="font-semibold">⏳ Đang chờ duyệt</p>
            <p className="mt-1 text-xs leading-relaxed">{pendingMsg}</p>
          </div>
        )}
        <div>
          <label className="mb-1 block text-xs text-slate-400">{t('auth_username')}</label>
          <input className="input" value={username} onChange={(e) => setUsername(e.target.value)} autoFocus required />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-400">{t('auth_password')}</label>
          <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={isLogin ? 1 : 6} />
        </div>
        {!isLogin && (
          <div className="rounded-md border border-slate-800 bg-slate-950/60 p-3 space-y-1.5">
            <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-300 leading-relaxed">
              <input
                type="checkbox"
                checked={acceptedPrivacy}
                onChange={(e) => setAcceptedPrivacy(e.target.checked)}
                required
                className="mt-0.5 rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-0"
              />
              <span>{t('auth_privacy_agree')}</span>
            </label>
            <div className="pl-6">
              <Link to="/privacy" target="_blank" className="text-[11px] text-emerald-400 hover:underline">
                {t('auth_privacy_link')} ↗
              </Link>
            </div>
          </div>
        )}
        <button className="btn-primary w-full" disabled={busy}>{busy ? '…' : isLogin ? t('nav_login') : t('nav_register')}</button>
        {isLogin && googleCfg?.enabled && (
          <div className="pt-1 flex justify-center">
            <div ref={gsiRef} />
          </div>
        )}
        <p className="text-center text-sm text-slate-400">
          {isLogin ? <>{t('auth_no_account')} <Link className="text-emerald-400" to="/register">{t('nav_register')}</Link></>
            : <>{t('auth_have_account')} <Link className="text-emerald-400" to="/login">{t('nav_login')}</Link></>}
        </p>
      </form>
    </div>
  );
}
