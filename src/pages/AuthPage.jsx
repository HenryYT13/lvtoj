import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { useLang } from '../i18n';
import { useTheme } from '../theme';
import { ErrorBox } from '../components/ui';

export default function AuthPage({ mode }) {
  const { login, loginWithGoogle, verify2FALogin, resendZaloOTP, register, registerWithGoogle } = useAuth();
  const { t, lang } = useLang();
  const { theme } = useTheme();
  const nav = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [ageBand, setAgeBand] = useState('unknown');
  const [guardianAcknowledged, setGuardianAcknowledged] = useState(false);
  const [error, setError] = useState(null);
  const [pendingMsg, setPendingMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [googleCfg, setGoogleCfg] = useState(null);
  const [googlePending, setGooglePending] = useState(null); // { credential, email, name }
  const gsiRef = useRef(null);
  const isLogin = mode === 'login';

  // 2FA state
  const [twoFactorPending, setTwoFactorPending] = useState(null); // { tempToken, methods, zaloMasked }
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [twoFactorBusy, setTwoFactorBusy] = useState(false);
  const [twoFactorErr, setTwoFactorErr] = useState(null);
  const [twoFactorMsg, setTwoFactorMsg] = useState('');
  const [zaloCooldown, setZaloCooldown] = useState(0);

  useEffect(() => {
    setError(null);
    setPendingMsg(null);
    setGooglePending(null);
    setTwoFactorPending(null);
    api('/auth/google/config').then(setGoogleCfg).catch(() => {});
  }, [mode]);

  useEffect(() => {
    if (zaloCooldown <= 0) return;
    const timer = setInterval(() => {
      setZaloCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [zaloCooldown]);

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
              const resLogin = await loginWithGoogle(res.credential);
              if (resLogin?.two_factor_required) {
                setTwoFactorPending({
                  tempToken: resLogin.temp_token,
                  methods: resLogin.methods || [],
                  zaloMasked: resLogin.zalo_chat_id_masked,
                });
                return;
              }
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
        const resLogin = await login(username, password);
        if (resLogin?.two_factor_required) {
          setTwoFactorPending({
            tempToken: resLogin.temp_token,
            methods: resLogin.methods || [],
            zaloMasked: resLogin.zalo_chat_id_masked,
          });
          return;
        }
        nav('/problems');
      } else {
        if (!acceptedPrivacy || !acceptedTerms) {
          setError(
            lang === 'en'
              ? 'Please accept both the Privacy Policy and the Terms of Service.'
              : 'Vui lòng đồng ý với cả Chính sách Quyền riêng tư và Điều khoản Dịch vụ.'
          );
          setBusy(false);
          return;
        }
        if (ageBand === 'under_16' && !guardianAcknowledged) {
          setError(
            lang === 'en'
              ? 'Users under 16 must confirm parent or legal guardian permission.'
              : 'Người dùng dưới 16 tuổi cần xác nhận có sự đồng ý của cha mẹ hoặc người giám hộ hợp pháp.'
          );
          setBusy(false);
          return;
        }
        const consentMeta = { acceptedTerms, ageBand, guardianAcknowledged };
        const res = googlePending
          ? await registerWithGoogle(googlePending.credential, username, password, acceptedPrivacy, consentMeta)
          : await register(username, password, acceptedPrivacy, consentMeta);
        if (res?.pending || !res?.access_token) {
          setPendingMsg(res?.message || t('auth_pending_default'));
          setUsername('');
          setPassword('');
          setAcceptedPrivacy(false);
          setAcceptedTerms(false);
          setAgeBand('unknown');
          setGuardianAcknowledged(false);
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

  const submit2FA = async (e) => {
    e.preventDefault();
    if (!twoFactorCode.trim() || !twoFactorPending?.tempToken) return;
    setTwoFactorBusy(true);
    setTwoFactorErr(null);
    setTwoFactorMsg('');
    try {
      await verify2FALogin(twoFactorPending.tempToken, twoFactorCode.trim());
      nav('/problems');
    } catch (err) {
      setTwoFactorErr(err);
    } finally {
      setTwoFactorBusy(false);
    }
  };

  const handleResendZalo = async () => {
    if (zaloCooldown > 0 || !twoFactorPending?.tempToken) return;
    setTwoFactorBusy(true);
    setTwoFactorErr(null);
    try {
      const res = await resendZaloOTP(twoFactorPending.tempToken);
      setTwoFactorMsg(res?.message || 'Đã gửi lại mã OTP qua Zalo');
      setZaloCooldown(60);
    } catch (err) {
      setTwoFactorErr(err);
    } finally {
      setTwoFactorBusy(false);
    }
  };

  if (twoFactorPending) {
    return (
      <div className="flex justify-center px-4 py-14 animate-fade-in-up">
        <form onSubmit={submit2FA} className="card w-full max-w-sm space-y-4 p-6 shadow-xl">
          <div className="flex items-center gap-3 border-b border-slate-800 pb-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xl">
              🛡️
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-100">
                {lang === 'en' ? 'Two-Factor Authentication' : 'Xác thực hai bước (2FA)'}
              </h1>
              <p className="text-[11px] text-slate-400">
                {lang === 'en' ? 'Protect your account security' : 'Bảo vệ an toàn tài khoản của bạn'}
              </p>
            </div>
          </div>

          <ErrorBox error={twoFactorErr} />
          {twoFactorMsg && (
            <div className="rounded-md border border-emerald-700/60 bg-emerald-950/50 px-3 py-2 text-xs text-emerald-300">
              ✓ {twoFactorMsg}
            </div>
          )}

          <div className="space-y-1 text-xs text-slate-300 leading-relaxed">
            {twoFactorPending.methods.includes('zalo') && twoFactorPending.methods.includes('totp') ? (
              <p>
                {lang === 'en'
                  ? 'Enter the 6-digit code from your Authenticator app or the OTP code sent to your Zalo:'
                  : 'Nhập mã 6 số từ ứng dụng Authenticator hoặc mã OTP vừa được gửi qua Zalo:'}
              </p>
            ) : twoFactorPending.methods.includes('zalo') ? (
              <p>
                {lang === 'en'
                  ? `An OTP code has been sent to your Zalo (${twoFactorPending.zaloMasked || ''}). Please check your messages:`
                  : `Mã OTP đã được gửi đến Zalo của bạn (${twoFactorPending.zaloMasked || ''}). Vui lòng kiểm tra tin nhắn:`}
              </p>
            ) : (
              <p>
                {lang === 'en'
                  ? 'Enter the 6-digit code from your Authenticator app (Google / Microsoft / Authy) or an Emergency Backup Code:'
                  : 'Nhập mã 6 số từ ứng dụng Authenticator (Google / Microsoft / Authy) hoặc Mã khôi phục dự phòng:'}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-400 font-medium">
              {lang === 'en' ? '2FA Code / Backup Code' : 'Mã xác thực 2FA / Mã dự phòng'}
            </label>
            <input
              type="text"
              className="input text-center font-mono tracking-widest text-lg font-bold"
              placeholder="000000"
              maxLength={19}
              value={twoFactorCode}
              onChange={(e) => setTwoFactorCode(e.target.value.toUpperCase())}
              autoFocus
              required
            />
            <p className="text-[11px] text-slate-500 mt-1">
              {lang === 'en' ? 'Accepts 6-digit OTP or XXXX-XXXX backup code' : 'Hỗ trợ mã 6 số hoặc mã dự phòng XXXX-XXXX'}
            </p>
          </div>

          <button className="btn-primary w-full py-2 font-semibold" disabled={twoFactorBusy}>
            {twoFactorBusy
              ? '…'
              : lang === 'en'
              ? 'Verify & Sign In'
              : 'Xác thực & Đăng nhập'}
          </button>

          {twoFactorPending.methods.includes('zalo') && (
            <button
              type="button"
              className="btn-secondary w-full text-xs py-1.5"
              disabled={twoFactorBusy || zaloCooldown > 0}
              onClick={handleResendZalo}
            >
              {zaloCooldown > 0
                ? `⏳ ${lang === 'en' ? 'Resend in' : 'Gửi lại sau'} ${zaloCooldown}s`
                : lang === 'en'
                ? '💬 Resend OTP via Zalo'
                : '💬 Gửi lại mã OTP qua Zalo'}
            </button>
          )}

          <div className="pt-2 border-t border-slate-800 text-center">
            <button
              type="button"
              className="text-xs text-slate-400 hover:text-slate-200 transition"
              onClick={() => {
                setTwoFactorPending(null);
                setTwoFactorCode('');
                setTwoFactorErr(null);
              }}
            >
              ← {lang === 'en' ? 'Back to Login' : 'Quay lại đăng nhập'}
            </button>
          </div>
        </form>
      </div>
    );
  }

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
          <div className="rounded-md border border-slate-800 bg-slate-950/60 p-3 space-y-2.5">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-300">
                {lang === 'en' ? 'Age group (privacy protection, no birth date required)' : 'Nhóm độ tuổi (để áp dụng bảo vệ quyền riêng tư, không thu thập ngày sinh)'}
              </label>
              <select
                className="input text-xs py-1.5"
                value={ageBand}
                onChange={(e) => {
                  setAgeBand(e.target.value);
                  if (e.target.value !== 'under_16') setGuardianAcknowledged(false);
                }}
              >
                <option value="unknown">{lang === 'en' ? 'Prefer not to say (privacy-protective defaults)' : 'Không khai báo (mặc định bảo vệ riêng tư)'}</option>
                <option value="under_16">{lang === 'en' ? 'Under 16 years old' : 'Dưới 16 tuổi'}</option>
                <option value="16_17">{lang === 'en' ? '16 to 17 years old' : 'Từ đủ 16 đến dưới 18 tuổi'}</option>
                <option value="18_plus">{lang === 'en' ? '18 years or older' : 'Từ đủ 18 tuổi trở lên'}</option>
              </select>
              {ageBand === 'under_16' && (
                <p className="mt-1 text-[11px] text-amber-300/90 leading-relaxed">
                  {lang === 'en'
                    ? 'Under-16 accounts default to private profile (hidden from public directory).'
                    : 'Tài khoản dưới 16 tuổi sẽ mặc định ẩn hồ sơ khỏi danh sách thành viên công khai.'}
                </p>
              )}
              {ageBand === '16_17' && (
                <p className="mt-1 text-[11px] text-slate-400 leading-relaxed">
                  {lang === 'en'
                    ? 'Users aged 16–17 have independent educational study capacity under Civil Code 2015, with full minor privacy protections.'
                    : 'Người từ đủ 16 đến dưới 18 tuổi có năng lực tự tham gia học tập theo Bộ luật Dân sự 2015 và vẫn được bảo vệ quyền riêng tư người chưa thành niên.'}
                </p>
              )}
            </div>

            <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-300 leading-relaxed">
              <input
                type="checkbox"
                checked={acceptedPrivacy}
                onChange={(e) => setAcceptedPrivacy(e.target.checked)}
                required
                className="mt-0.5 rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-0"
              />
              <span>
                {lang === 'en' ? 'I have read and accept the ' : 'Tôi đã đọc và đồng ý với '}
                <Link to="/privacy" target="_blank" className="text-emerald-400 hover:underline font-medium">
                  {t('auth_privacy_link')} ↗
                </Link>
              </span>
            </label>

            <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-300 leading-relaxed">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                required
                className="mt-0.5 rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-0"
              />
              <span>
                {lang === 'en' ? 'I agree to the ' : 'Tôi đồng ý với '}
                <Link to="/terms" target="_blank" className="text-emerald-400 hover:underline font-medium">
                  {t('footer_terms')} ↗
                </Link>
                {lang === 'en' ? ' and ' : ' và '}
                <Link to="/eula" target="_blank" className="text-slate-300 hover:text-emerald-400 hover:underline">
                  EULA ↗
                </Link>
              </span>
            </label>

            {ageBand === 'under_16' && (
              <label className="flex items-start gap-2.5 cursor-pointer text-xs text-amber-200 leading-relaxed border-t border-slate-800/80 pt-2">
                <input
                  type="checkbox"
                  checked={guardianAcknowledged}
                  onChange={(e) => setGuardianAcknowledged(e.target.checked)}
                  required
                  className="mt-0.5 rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-0"
                />
                <span>
                  {lang === 'en'
                    ? 'Self-declared confirmation: My parent or legal guardian has reviewed and consented to my registration on LVTOJ.'
                    : 'Tự xác nhận: Cha mẹ hoặc người giám hộ hợp pháp của tôi đã xem xét và đồng ý cho tôi đăng ký học tập trên LVTOJ.'}
                </span>
              </label>
            )}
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
