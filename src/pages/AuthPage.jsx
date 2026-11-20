import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { useLang } from '../i18n';
import { useTheme } from '../theme';
import { ErrorBox } from '../components/ui';

export default function AuthPage({ mode }) {
  const { login, loginWithGoogle, register, registerWithGoogle } = useAuth();
  const { t, lang } = useLang();
  const { theme } = useTheme();
  const nav = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [error, setError] = useState(null);
  const [pendingMsg, setPendingMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [googleCfg, setGoogleCfg] = useState(null);
  const [googlePending, setGooglePending] = useState(null); // { credential, email, name }
  const gsiRef = useRef(null);
  const isLogin = mode === 'login';

  useEffect(() => {
    setError(null);
    setPendingMsg(null);
    setGooglePending(null);
    api('/auth/google/config').then(setGoogleCfg).catch(() => {});
  }, [mode]);

  useEffect(() => {
    if (!googleCfg?.enabled || !googleCfg?.client_id || !gsiRef.current) return;
    if (!isLogin && googlePending) return;

    const init = () => {
      if (!window.google?.accounts?.id || !gsiRef.current) return;
      window.google.accounts.id.initialize({
        client_id: googleCfg.client_id,
        callback: async (res) => {
          if (!res?.credential) return;
          setBusy(true);
          setError(null);
          try {
            if (isLogin) {
              await loginWithGoogle(res.credential);
              nav('/problems');
            } else {
              const info = await api('/auth/google/verify', {
                method: 'POST',
                body: { credential: res.credential },
              });
              if (info.already_linked) {
                setError(
                  lang === 'en'
                    ? `Google account (${info.email}) is already linked to an LVTOJ account. Please sign in instead.`
                    : `Tài khoản Google (${info.email}) đã được liên kết với một tài khoản LVTOJ. Vui lòng chuyển sang Đăng nhập.`
                );
                return;
              }
              setGooglePending({
                credential: res.credential,
                email: info.email,
                name: info.name,
              });
              if (!username) {
                const suggested = (info.email || '')
                  .split('@')[0]
                  .replace(/[^A-Za-z0-9_.-]/g, '')
                  .slice(0, 24);
                if (suggested.length >= 3) setUsername(suggested);
              }
            }
          } catch (err) {
            setError(err);
          } finally {
            setBusy(false);
          }
        },
      });
      gsiRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(gsiRef.current, {
        theme: theme === 'white' ? 'outline' : 'filled_black',
        shape: 'pill',
        size: 'large',
        width: 336,
        text: isLogin ? 'signin_with' : 'signup_with',
        logo_alignment: 'center',
      });
    };

    if (window.google?.accounts?.id) {
      init();
    } else {
      const existing = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
      if (existing) {
        existing.addEventListener('load', init, { once: true });
      } else {
        const s = document.createElement('script');
        s.src = 'https://accounts.google.com/gsi/client';
        s.async = true;
        s.defer = true;
        s.onload = init;
        document.head.appendChild(s);
      }
    }
  }, [isLogin, googleCfg, theme, googlePending]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setPendingMsg(null);
    try {
      if (isLogin) {
        await login(username, password);
        nav('/problems');
      } else {
        if (!acceptedPrivacy) {
          setError(t('auth_privacy_required'));
          setBusy(false);
          return;
        }
        const res = googlePending
          ? await registerWithGoogle(googlePending.credential, username, password, acceptedPrivacy)
          : await register(username, password, acceptedPrivacy);
        if (res?.pending || !res?.access_token) {
          setPendingMsg(res?.message || t('auth_pending_default'));
          setUsername('');
          setPassword('');
          setAcceptedPrivacy(false);
          setGooglePending(null);
        } else {
          nav('/problems');
        }
      }
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex justify-center px-4 py-14 animate-fade-in-up">
      <form onSubmit={submit} className="card w-full max-w-sm space-y-4 p-6 shadow-xl">
        <h1 className="text-xl font-bold text-slate-100">
          {isLogin ? t('auth_login_title') : t('auth_register_title')}
        </h1>
        <ErrorBox error={error} />
        {pendingMsg && (
          <div className="rounded-md border border-emerald-700/60 bg-emerald-950/50 px-3 py-2.5 text-sm text-emerald-300 animate-scale-in">
            <p className="font-semibold">{t('auth_pending_title')}</p>
            <p className="mt-1 text-xs leading-relaxed">{pendingMsg}</p>
          </div>
        )}

        {!isLogin && googlePending && (
          <div className="rounded-lg border border-emerald-700/50 bg-emerald-950/30 p-3 text-xs space-y-1.5 animate-scale-in">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-emerald-400">
                ✓ {lang === 'en' ? 'Google verified:' : 'Đã xác thực Google:'}
              </span>
              <button
                type="button"
                onClick={() => setGooglePending(null)}
                className="text-[11px] text-slate-400 hover:text-white underline"
              >
                {lang === 'en' ? 'Change' : 'Đổi tài khoản'}
              </button>
            </div>
            <div className="font-mono text-slate-200 truncate">{googlePending.email}</div>
            <p className="text-[11px] text-slate-400">
              {lang === 'en'
                ? 'Choose a username & password below. Your account will be activated after Admin approval.'
                : 'Nhập tên đăng nhập & mật khẩu bên dưới. Tài khoản sẽ hoạt động sau khi Admin duyệt.'}
            </p>
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs text-slate-400">{t('auth_username')}</label>
          <input
            className="input"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoFocus
            required
            minLength={isLogin ? 1 : 3}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-400">{t('auth_password')}</label>
          <input
            className="input"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={isLogin ? 1 : 6}
          />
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

        <button className="btn-primary w-full py-2 font-semibold" disabled={busy}>
          {busy
            ? '…'
            : isLogin
            ? t('nav_login')
            : googlePending
            ? (lang === 'en' ? 'Complete Google Registration' : 'Hoàn tất đăng ký bằng Google')
            : t('nav_register')}
        </button>

        {googleCfg?.enabled && (isLogin || !googlePending) && (
          <div className="space-y-3 pt-1">
            <div className="relative flex items-center">
              <div className="flex-grow border-t border-slate-800" />
              <span className="mx-3 text-[11px] uppercase tracking-wider text-slate-500">
                {lang === 'en' ? 'or' : 'hoặc'}
              </span>
              <div className="flex-grow border-t border-slate-800" />
            </div>
            <div className="flex justify-center overflow-hidden rounded-full ring-1 ring-slate-800/80 hover:ring-emerald-500/40 transition">
              <div ref={gsiRef} className="min-h-[40px]" />
            </div>
          </div>
        )}

        <p className="text-center text-sm text-slate-400">
          {isLogin ? (
            <>
              {t('auth_no_account')}{' '}
              <Link className="text-emerald-400 hover:underline" to="/register">
                {t('nav_register')}
              </Link>
            </>
          ) : (
            <>
              {t('auth_have_account')}{' '}
              <Link className="text-emerald-400 hover:underline" to="/login">
                {t('nav_login')}
              </Link>
            </>
          )}
        </p>
      </form>
    </div>
  );
}
