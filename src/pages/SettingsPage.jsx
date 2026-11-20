import { useEffect, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { useLang } from '../i18n';
import { useTheme } from '../theme';
import { ErrorBox, Spinner } from '../components/ui';

export default function SettingsPage() {
  const { user, loading, refreshUser } = useAuth();
  const { t } = useLang();
  const { theme } = useTheme();

  // Display name & Username
  const [displayName, setDisplayName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [savingInfo, setSavingInfo] = useState(false);
  const [infoMsg, setInfoMsg] = useState('');
  const [infoErr, setInfoErr] = useState(null);

  // Change Password
  const [curPwd, setCurPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);
  const [pwdMsg, setPwdMsg] = useState('');
  const [pwdErr, setPwdErr] = useState(null);

  // Google Link
  const [googleCfg, setGoogleCfg] = useState(null);
  const [googleMsg, setGoogleMsg] = useState('');
  const [googleErr, setGoogleErr] = useState(null);
  const [googleBusy, setGoogleBusy] = useState(false);
  const gsiBtnRef = useRef(null);

  useEffect(() => {
    if (user) {
      setDisplayName(user.display_name || '');
      setNewUsername(user.username || '');
    }
  }, [user]);

  useEffect(() => {
    api('/auth/google/config')
      .then(setGoogleCfg)
      .catch(() => setGoogleCfg({ enabled: false, client_id: '' }));
  }, []);

  useEffect(() => {
    if (!googleCfg?.enabled || !googleCfg?.client_id || user?.google_email || !gsiBtnRef.current) return;

    const initGsi = () => {
      if (!window.google?.accounts?.id || !gsiBtnRef.current) return;
      window.google.accounts.id.initialize({
        client_id: googleCfg.client_id,
        callback: async (response) => {
          if (!response?.credential) return;
          setGoogleBusy(true);
          setGoogleErr(null);
          setGoogleMsg('');
          try {
            await api('/auth/google/link', { method: 'POST', body: { credential: response.credential } });
            await refreshUser?.();
            setGoogleMsg(t('settings_google_linked_ok'));
          } catch (err) {
            setGoogleErr(err);
          } finally {
            setGoogleBusy(false);
          }
        },
      });
      gsiBtnRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(gsiBtnRef.current, {
        theme: theme === 'white' ? 'outline' : 'filled_black',
        shape: 'pill',
        size: 'large',
        text: 'continue_with',
        logo_alignment: 'center',
      });
    };

    if (window.google?.accounts?.id) {
      initGsi();
    } else {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = initGsi;
      document.head.appendChild(script);
    }
  }, [googleCfg, user?.google_email, theme]);

  if (loading) return <div className="p-10 text-center"><Spinner /></div>;
  if (!user) return <Navigate to="/login" replace />;

  const handleSaveInfo = async (e) => {
    e.preventDefault();
    setSavingInfo(true);
    setInfoMsg('');
    setInfoErr(null);
    try {
      const payload = { display_name: displayName };
      if (newUsername.trim() && newUsername.trim() !== user.username) {
        payload.new_username = newUsername.trim();
      }
      const updated = await api('/users/me/profile', { method: 'PATCH', body: payload });
      await refreshUser?.();
      setInfoMsg(
        updated.pending_username
          ? t('prof_pending_uname', { name: updated.pending_username })
          : t('prof_about_saved')
      );
    } catch (err) {
      setInfoErr(err);
    } finally {
      setSavingInfo(false);
    }
  };

  const handleSavePwd = async (e) => {
    e.preventDefault();
    setPwdErr(null);
    setPwdMsg('');
    if (newPwd.length < 6) {
      setPwdErr(t('pwd_min_len'));
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdErr(t('pwd_mismatch'));
      return;
    }
    setSavingPwd(true);
    try {
      await api('/auth/change-password', {
        method: 'POST',
        body: { current_password: curPwd, new_password: newPwd },
      });
      setPwdMsg(t('pwd_success'));
      setCurPwd('');
      setNewPwd('');
      setConfirmPwd('');
    } catch (err) {
      setPwdErr(err);
    } finally {
      setSavingPwd(false);
    }
  };

  const handleUnlinkGoogle = async () => {
    setGoogleBusy(true);
    setGoogleErr(null);
    setGoogleMsg('');
    try {
      await api('/auth/google/unlink', { method: 'POST' });
      await refreshUser?.();
      setGoogleMsg(t('settings_google_unlinked_ok'));
    } catch (err) {
      setGoogleErr(err);
    } finally {
      setGoogleBusy(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 space-y-6 animate-fade-in-up">
      <div className="border-b border-slate-800 pb-3">
        <h1 className="text-2xl font-bold text-slate-100">⚙️ {t('settings_title')}</h1>
        <p className="text-xs text-slate-400 mt-1">{t('settings_subtitle')}</p>
      </div>

      {/* 1. Display Name & Username */}
      <form onSubmit={handleSaveInfo} className="card p-5 border-slate-800 space-y-4">
        <h2 className="text-base font-bold text-slate-100">{t('prof_info_title')}</h2>
        <ErrorBox error={infoErr} />
        {infoMsg && (
          <div className="rounded-md border border-emerald-700/60 bg-emerald-950/50 px-3 py-2 text-xs text-emerald-300">
            ✓ {infoMsg}
          </div>
        )}
        {user.pending_username && (
          <div className="rounded-md border border-amber-700/60 bg-amber-950/40 px-3 py-2 text-xs text-amber-300">
            {t('prof_pending_uname', { name: user.pending_username })}
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs text-slate-400">{t('prof_display_name')}</label>
            <input
              className="input"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Nguyễn Văn A"
              maxLength={64}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">{t('prof_username_req')}</label>
            <input
              className="input font-mono"
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              pattern="^[A-Za-z0-9_.-]+$"
              minLength={3}
              maxLength={32}
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" className="btn-primary text-xs" disabled={savingInfo}>
            {savingInfo ? t('common_saving') : t('prof_save_changes')}
          </button>
        </div>
      </form>

      {/* 2. Google Account Link */}
      <div className="card p-5 border-slate-800 space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-100">🔗 {t('settings_google_title')}</h2>
          <p className="text-xs text-slate-400 mt-0.5">{t('settings_google_desc')}</p>
        </div>
        <ErrorBox error={googleErr} />
        {googleMsg && (
          <div className="rounded-md border border-emerald-700/60 bg-emerald-950/50 px-3 py-2 text-xs text-emerald-300">
            ✓ {googleMsg}
          </div>
        )}
        {user.google_email ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-emerald-700/40 bg-emerald-950/30 p-3">
            <div className="text-xs text-slate-200">
              <span>{t('settings_google_linked')} </span>
              <span className="font-mono font-bold text-emerald-400">{user.google_email}</span>
            </div>
            <button
              type="button"
              onClick={handleUnlinkGoogle}
              disabled={googleBusy}
              className="btn-danger text-xs px-3 py-1"
            >
              {t('settings_google_unlink')}
            </button>
          </div>
        ) : googleCfg?.enabled ? (
          <div ref={gsiBtnRef} className="min-h-[42px]" />
        ) : (
          <div className="rounded-md border border-slate-800 bg-slate-950/60 p-3 text-xs text-slate-400">
            {t('settings_google_not_configured')}
          </div>
        )}
      </div>

      {/* 3. Change Password */}
      <form onSubmit={handleSavePwd} className="card p-5 border-slate-800 space-y-4">
        <h2 className="text-base font-bold text-slate-100">{t('pwd_modal_title')}</h2>
        <ErrorBox error={pwdErr} />
        {pwdMsg && (
          <div className="rounded-md border border-emerald-700/60 bg-emerald-950/50 px-3 py-2 text-xs text-emerald-300">
            ✓ {pwdMsg}
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs text-slate-400">{t('pwd_current')}</label>
            <input
              type="password"
              className="input"
              value={curPwd}
              onChange={(e) => setCurPwd(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">{t('pwd_new')}</label>
            <input
              type="password"
              className="input"
              value={newPwd}
              onChange={(e) => setNewPwd(e.target.value)}
              required
              minLength={6}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">{t('pwd_confirm')}</label>
            <input
              type="password"
              className="input"
              value={confirmPwd}
              onChange={(e) => setConfirmPwd(e.target.value)}
              required
              minLength={6}
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" className="btn-primary text-xs" disabled={savingPwd}>
            {savingPwd ? t('common_saving') : t('pwd_submit')}
          </button>
        </div>
      </form>
    </div>
  );
}
