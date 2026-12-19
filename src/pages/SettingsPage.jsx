import { useEffect, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { useLang } from '../i18n';
import { useTheme } from '../theme';
import { ErrorBox, LANG_LABEL, Spinner } from '../components/ui';
import { appConfirm } from '../components/AppDialog';
import { BUILTIN_THEMES, EXTRA_THEMES } from '../constants/ideThemes';
import { GOOGLE_FONTS, loadGoogleFont } from '../constants/googleFonts';

const DEFAULT_LANG_OPTIONS = [
  'cpp14',
  'cpp14_themis',
  'cpp17',
  'cpp17_themis',
  'cpp20',
  'cpp20_themis',
  'cpp26',
  'cpp26_themis',
  'python3',
];

function resizeImageToDataUrl(file, maxSize = 256) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Tệp không phải ảnh hợp lệ'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = maxSize;
        canvas.height = maxSize;
        const ctx = canvas.getContext('2d');
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, maxSize, maxSize);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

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

  // Default programming language
  const [defaultLang, setDefaultLang] = useState(() => {
    const saved = localStorage.getItem('oj_lang');
    return DEFAULT_LANG_OPTIONS.includes(saved) ? saved : 'cpp26_themis';
  });
  const [langMsg, setLangMsg] = useState('');
  const [tab, setTab] = useState('account');
  const [sessions, setSessions] = useState([]);
  const [ideTheme, setIdeTheme] = useState(() => localStorage.getItem('oj_ide_theme') || 'vs-dark');
  const [ideFont, setIdeFont] = useState(() => localStorage.getItem('oj_ide_font') || 'JetBrains Mono');
  const [ideFontSize, setIdeFontSize] = useState(() => Number(localStorage.getItem('oj_ide_font_size') || 14));
  const [fontSearch, setFontSearch] = useState('');
  const [tplLang, setTplLang] = useState('cpp26_themis');
  const [templates, setTemplates] = useState({});
  const [tplMsg, setTplMsg] = useState('');

  useEffect(() => {
    if (!user) return;
    api('/auth/sessions')
      .then(setSessions)
      .catch(() => {});
    api('/users/me/templates')
      .then((d) => setTemplates(d || {}))
      .catch(() => {});
  }, [user?.id]);

  useEffect(() => {
    loadGoogleFont(ideFont);
  }, [ideFont]);

  // Custom avatar
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarMsg, setAvatarMsg] = useState('');
  const [avatarErr, setAvatarErr] = useState(null);
  const avatarInputRef = useRef(null);

  // Google Link
  const [googleCfg, setGoogleCfg] = useState(null);
  const [googleMsg, setGoogleMsg] = useState('');
  const [googleErr, setGoogleErr] = useState(null);
  const [googleBusy, setGoogleBusy] = useState(false);
  const gsiBtnRef = useRef(null);

  // 2FA state
  const [twoFactorStatus, setTwoFactorStatus] = useState(null);
  const [twoFactorLoading, setTwoFactorLoading] = useState(false);
  const [twoFactorMsg, setTwoFactorMsg] = useState('');
  const [twoFactorErr, setTwoFactorErr] = useState(null);

  // TOTP setup
  const [totpSetup, setTotpSetup] = useState(null); // { secret, otpauth_url, qr_code_svg }
  const [totpCode, setTotpCode] = useState('');
  const [totpBusy, setTotpBusy] = useState(false);

  // Zalo setup
  const [zaloSetup, setZaloSetup] = useState(null); // { link_code, bot_name, bot_available, webhook_url }
  const [zaloChatId, setZaloChatId] = useState('');
  const [zaloDirectStep, setZaloDirectStep] = useState(1);
  const [zaloOtpCode, setZaloOtpCode] = useState('');
  const [zaloBusy, setZaloBusy] = useState(false);

  // Backup codes modal
  const [backupCodesList, setBackupCodesList] = useState(null);

  // Privacy & Data Rights state
  const [ageBand, setAgeBand] = useState('unknown');
  const [publicProfile, setPublicProfile] = useState(true);
  const [privacyMsg, setPrivacyMsg] = useState('');
  const [privacyErr, setPrivacyErr] = useState(null);
  const [privacyBusy, setPrivacyBusy] = useState(false);
  const [consents, setConsents] = useState([]);
  const [privacyRequests, setPrivacyRequests] = useState([]);
  const [reqType, setReqType] = useState('guardian_inquiry');
  const [reqRole, setReqRole] = useState('user');
  const [reqContact, setReqContact] = useState('');
  const [reqDetails, setReqDetails] = useState('');
  const [delConfirmUsername, setDelConfirmUsername] = useState('');
  const [delPassword, setDelPassword] = useState('');
  const [delReason, setDelReason] = useState('');
  const [delBusy, setDelBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    setAgeBand(user.age_band || 'unknown');
    setPublicProfile(user.public_profile !== false);
  }, [user?.id, user?.age_band, user?.public_profile]);

  useEffect(() => {
    if (!user || tab !== 'privacy') return;
    api('/users/me/consents').then(setConsents).catch(() => {});
    api('/users/me/privacy-requests').then(setPrivacyRequests).catch(() => {});
  }, [user?.id, tab]);

  // Disable 2FA modal
  const [showDisableModal, setShowDisableModal] = useState(false);
  const [disableAuthValue, setDisableAuthValue] = useState('');
  const [disableBusy, setDisableBusy] = useState(false);

  const fetch2FAStatus = async () => {
    try {
      const res = await api('/auth/2fa/status');
      setTwoFactorStatus(res);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!user) return;
    if (tab === 'security') {
      fetch2FAStatus();
    }
  }, [user?.id, tab]);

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
        updated.pending_username || updated.pending_display_name
          ? 'Yêu cầu đổi tên đã gửi, đang chờ Admin duyệt.'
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

  const handleStartTotpSetup = async () => {
    setTotpBusy(true);
    setTwoFactorErr(null);
    setTwoFactorMsg('');
    try {
      const res = await api('/auth/2fa/totp/setup', { method: 'POST' });
      setTotpSetup(res);
      setTotpCode('');
    } catch (err) {
      setTwoFactorErr(err);
    } finally {
      setTotpBusy(false);
    }
  };

  const handleVerifyTotp = async (e) => {
    e.preventDefault();
    if (!totpCode.trim()) return;
    setTotpBusy(true);
    setTwoFactorErr(null);
    try {
      const res = await api('/auth/2fa/totp/enable', {
        method: 'POST',
        body: { code: totpCode.trim() },
      });
      setTotpSetup(null);
      setTotpCode('');
      if (res.backup_codes) {
        setBackupCodesList(res.backup_codes);
      }
      setTwoFactorMsg(res.message || 'Kích hoạt Authenticator 2FA thành công!');
      await fetch2FAStatus();
      await refreshUser?.();
    } catch (err) {
      setTwoFactorErr(err);
    } finally {
      setTotpBusy(false);
    }
  };

  const handleStartZaloSetup = async () => {
    setZaloBusy(true);
    setTwoFactorErr(null);
    setTwoFactorMsg('');
    try {
      const res = await api('/auth/2fa/zalo/setup', { method: 'POST' });
      setZaloSetup(res);
      setZaloDirectStep(1);
      setZaloOtpCode('');
    } catch (err) {
      setTwoFactorErr(err);
    } finally {
      setZaloBusy(false);
    }
  };

  const handleSendZaloDirectLink = async (e) => {
    e.preventDefault();
    if (!zaloChatId.trim()) return;
    setZaloBusy(true);
    setTwoFactorErr(null);
    try {
      const res = await api('/auth/2fa/zalo/direct-link', {
        method: 'POST',
        body: { chat_id: zaloChatId.trim() },
      });
      setTwoFactorMsg(res.message);
      if (res.demo_code) {
        setZaloOtpCode(res.demo_code);
      }
      setZaloDirectStep(2);
    } catch (err) {
      setTwoFactorErr(err);
    } finally {
      setZaloBusy(false);
    }
  };

  const handleVerifyZaloDirectLink = async (e) => {
    e.preventDefault();
    if (!zaloOtpCode.trim()) return;
    setZaloBusy(true);
    setTwoFactorErr(null);
    try {
      const res = await api('/auth/2fa/zalo/verify-direct-link', {
        method: 'POST',
        body: { temp_token: zaloChatId.trim(), code: zaloOtpCode.trim() },
      });
      setZaloSetup(null);
      setZaloChatId('');
      setZaloOtpCode('');
      setZaloDirectStep(1);
      if (res.backup_codes) {
        setBackupCodesList(res.backup_codes);
      }
      setTwoFactorMsg(res.message || 'Kích hoạt Bot Zalo 2FA thành công!');
      await fetch2FAStatus();
      await refreshUser?.();
    } catch (err) {
      setTwoFactorErr(err);
    } finally {
      setZaloBusy(false);
    }
  };

  const handleDisable2FA = async (e) => {
    e.preventDefault();
    if (!disableAuthValue.trim()) return;
    setDisableBusy(true);
    setTwoFactorErr(null);
    try {
      await api('/auth/2fa/disable', {
        method: 'POST',
        body: { password: disableAuthValue.trim(), code: disableAuthValue.trim() },
      });
      setShowDisableModal(false);
      setDisableAuthValue('');
      setTwoFactorMsg('Đã tắt tính năng xác thực hai bước.');
      await fetch2FAStatus();
      await refreshUser?.();
    } catch (err) {
      setTwoFactorErr(err);
    } finally {
      setDisableBusy(false);
    }
  };

  const handleRegenerateBackupCodes = async () => {
    const val = window.prompt('Nhập mật khẩu hoặc mã 2FA 6 số để tạo lại mã khôi phục:');
    if (!val) return;
    setTwoFactorLoading(true);
    setTwoFactorErr(null);
    try {
      const res = await api('/auth/2fa/regenerate-backup-codes', {
        method: 'POST',
        body: { code: val.trim() },
      });
      setBackupCodesList(res.backup_codes);
      setTwoFactorMsg('Đã tạo lại 8 mã khôi phục dự phòng mới thành công.');
      await fetch2FAStatus();
    } catch (err) {
      setTwoFactorErr(err);
    } finally {
      setTwoFactorLoading(false);
    }
  };

  const downloadBackupCodes = (codes) => {
    const content =
      `LVTOJ - 2FA Emergency Backup Recovery Codes\n` +
      `Tài khoản: ${user?.username}\n` +
      `Thời gian tạo: ${new Date().toLocaleString('vi-VN')}\n\n` +
      `Lưu ý: Mỗi mã chỉ sử dụng được 1 lần duy nhất để đăng nhập khi mất thiết bị:\n` +
      codes.map((c, i) => `${i + 1}. ${c}`).join('\n') +
      `\n`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lvtoj-2fa-backup-codes-${user?.username}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarBusy(true);
    setAvatarErr(null);
    setAvatarMsg('');
    try {
      const dataUrl = await resizeImageToDataUrl(file, 256);
      const updated = await api('/users/me/avatar', { method: 'PATCH', body: { avatar_url: dataUrl } });
      await refreshUser?.();
      setAvatarMsg(
        updated.pending_avatar_url
          ? 'Đã tải ảnh lên! Ảnh đại diện mới đang chờ Admin duyệt.'
          : 'Đã cập nhật ảnh đại diện!'
      );
    } catch (err) {
      setAvatarErr(err);
    } finally {
      setAvatarBusy(false);
      if (avatarInputRef.current) avatarInputRef.current.value = '';
    }
  };

  const handleRemoveAvatar = async () => {
    setAvatarBusy(true);
    setAvatarErr(null);
    setAvatarMsg('');
    try {
      await api('/users/me/avatar', { method: 'PATCH', body: { avatar_url: null } });
      await refreshUser?.();
      setAvatarMsg('Đã xoá ảnh đại diện!');
    } catch (err) {
      setAvatarErr(err);
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleDefaultLangChange = (val) => {
    setDefaultLang(val);
    localStorage.setItem('oj_lang', val);
    setLangMsg(`Đã đặt ngôn ngữ mặc định là ${LANG_LABEL[val] || val}`);
    setTimeout(() => setLangMsg(''), 3000);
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
    <div className="mx-auto w-full max-w-5xl px-4 py-6 space-y-6 animate-fade-in-up">
      <div className="border-b border-slate-800 pb-3">
        <h1 className="text-2xl font-bold text-slate-100">⚙️ {t('settings_title')}</h1>
        <p className="text-xs text-slate-400 mt-1">{t('settings_subtitle')}</p>
      </div>

<div className="grid gap-6 md:grid-cols-[200px_1fr]">
      <nav className="flex md:flex-col gap-1 overflow-x-auto pb-1">
        {[
          ['account', '👤 Tài khoản'],
          ['ide', '🎨 Giao diện & IDE'],
          ['security', '🔐 Bảo mật & Thiết bị'],
          ['privacy', '🛡️ Quyền riêng tư & Dữ liệu'],
        ].map(([k, l]) => (
          <button key={k} type="button" onClick={() => setTab(k)}
            className={`text-left whitespace-nowrap rounded-lg px-3 py-2 text-sm transition ${tab===k ? 'bg-slate-800 text-emerald-400 font-semibold' : 'text-slate-300 hover:bg-slate-800/60'}`}>{l}</button>
        ))}
      </nav>
      <div className="space-y-6 min-w-0">
{tab === 'account' && (
<>
      {/* 0. Custom Avatar & Default Language */}
      <div className="grid gap-6 md:grid-cols-2">
        <div className="card p-5 border-slate-800 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-100">🖼️ Ảnh đại diện</h2>
            <p className="text-xs text-slate-400 mt-0.5">Tải lên ảnh đại diện tuỳ chỉnh của riêng bạn.</p>
          </div>
          <ErrorBox error={avatarErr} />
          {avatarMsg && (
            <div className="rounded-md border border-emerald-700/60 bg-emerald-950/50 px-3 py-2 text-xs text-emerald-300">
              ✓ {avatarMsg}
            </div>
          )}
          <div className="flex items-center gap-4">
            {user.avatar_url ? (
              <img
                src={user.avatar_url}
                alt={user.display_name || user.username}
                className="h-16 w-16 rounded-2xl object-cover border border-emerald-500/40"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-600/25 border border-emerald-500/40 text-lg font-black text-emerald-300">
                {(user.display_name || user.username).slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleAvatarUpload}
                className="hidden"
              />
              <button
                type="button"
                className="btn-primary text-xs"
                disabled={avatarBusy}
                onClick={() => avatarInputRef.current?.click()}
              >
                {avatarBusy ? <Spinner /> : '📤 Tải ảnh lên'}
              </button>
              {user.avatar_url && (
                <button
                  type="button"
                  className="btn-secondary text-xs text-rose-300"
                  disabled={avatarBusy}
                  onClick={handleRemoveAvatar}
                >
                  Xoá ảnh
                </button>
              )}
            </div>
          </div>
          {user.pending_avatar_url && (
            <div className="flex items-center gap-3 rounded-md border border-amber-700/50 bg-amber-950/30 p-2.5 text-xs text-amber-300">
              <img
                src={user.pending_avatar_url}
                alt="Pending avatar"
                className="h-10 w-10 rounded-xl object-cover border border-amber-500/50"
              />
              <span>⏳ Ảnh đại diện mới của bạn đang chờ Admin duyệt.</span>
            </div>
          )}
        </div>

        <div className="card p-5 border-slate-800 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-100">💻 Ngôn ngữ lập trình mặc định</h2>
            <p className="text-xs text-slate-400 mt-0.5">Tự động chọn sẵn ngôn ngữ này khi mở bài tập mới.</p>
          </div>
          {langMsg && (
            <div className="rounded-md border border-emerald-700/60 bg-emerald-950/50 px-3 py-2 text-xs text-emerald-300">
              ✓ {langMsg}
            </div>
          )}
          <select
            className="input"
            value={defaultLang}
            onChange={(e) => handleDefaultLangChange(e.target.value)}
          >
            {DEFAULT_LANG_OPTIONS.map((id) => (
              <option key={id} value={id}>
                {LANG_LABEL[id]}
              </option>
            ))}
          </select>
        </div>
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
        {(user.pending_username || user.pending_display_name) && (
          <div className="rounded-md border border-amber-700/60 bg-amber-950/40 px-3 py-2 text-xs text-amber-300">
            ⏳ Đang chờ Admin duyệt: {user.pending_username ? `@${user.pending_username} ` : ''}{user.pending_display_name ? `(${user.pending_display_name})` : ''}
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

</>
)}

      {tab === 'account' && (
<>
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

</>
)}

      {tab === 'security' && (
<>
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

      {/* 2FA Section */}
      <div className="card p-5 border border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xl">
              🛡️
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-100">Xác thực hai bước (Two-Factor Authentication - 2FA)</h2>
                {twoFactorStatus?.two_factor_enabled ? (
                  <span className="rounded-full bg-emerald-500/20 border border-emerald-500/40 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                    ✓ Đang kích hoạt
                  </span>
                ) : (
                  <span className="rounded-full bg-slate-800 border border-slate-700 px-2 py-0.5 text-[10px] font-medium text-slate-400">
                    Chưa kích hoạt
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Tăng cường bảo mật đăng nhập với ứng dụng Authenticator (Google / Microsoft / Authy) hoặc Bot Zalo.
              </p>
            </div>
          </div>

          {twoFactorStatus?.two_factor_enabled && (
            <button
              type="button"
              className="btn-secondary text-xs text-rose-400 hover:text-rose-300 hover:border-rose-500/50"
              onClick={() => {
                setShowDisableModal(true);
                setDisableAuthValue('');
                setTwoFactorErr(null);
              }}
            >
              🛑 Tắt 2FA
            </button>
          )}
        </div>

        <ErrorBox error={twoFactorErr} />
        {twoFactorMsg && (
          <div className="rounded-md border border-emerald-700/60 bg-emerald-950/50 px-3 py-2 text-xs text-emerald-300">
            ✓ {twoFactorMsg}
          </div>
        )}

        {/* Channels Grid */}
        <div className="grid gap-4 sm:grid-cols-2">
          {/* Channel 1: Authenticator App */}
          <div className="rounded-xl border border-slate-800/80 bg-slate-950/50 p-4 space-y-3 flex flex-col justify-between">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xl">📱</span>
                  <span className="font-bold text-sm text-slate-200">Ứng dụng Authenticator (TOTP)</span>
                </div>
                {twoFactorStatus?.totp_enabled ? (
                  <span className="text-[11px] font-semibold text-emerald-400 bg-emerald-950/40 border border-emerald-800/50 px-2 py-0.5 rounded">
                    Đã bật
                  </span>
                ) : (
                  <span className="text-[10px] text-slate-500 bg-slate-900 px-1.5 py-0.5 rounded">
                    Khuyên dùng
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Tạo mã xác thực 6 chữ số theo thời gian (chuẩn RFC 6238) hoạt động offline trên Google Authenticator, Microsoft Authenticator, Authy, Apple Passwords.
              </p>
            </div>

            <div>
              {twoFactorStatus?.totp_enabled ? (
                <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-slate-800/60">
                  <span>Trạng thái: Hoạt động bình thường</span>
                  <button
                    type="button"
                    className="text-emerald-400 hover:underline text-xs"
                    onClick={handleStartTotpSetup}
                    disabled={totpBusy}
                  >
                    Đổi thiết bị
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="btn-primary w-full text-xs py-2 mt-2"
                  onClick={handleStartTotpSetup}
                  disabled={totpBusy}
                >
                  {totpBusy ? 'Đang chuẩn bị…' : '🔑 Thiết lập ứng dụng TOTP'}
                </button>
              )}
            </div>
          </div>

          {/* Channel 2: Zalo Bot */}
          <div className="rounded-xl border border-slate-800/80 bg-slate-950/50 p-4 space-y-3 flex flex-col justify-between">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xl">💬</span>
                  <span className="font-bold text-sm text-slate-200">Bot Zalo (python-zalo-bot)</span>
                </div>
                {twoFactorStatus?.zalo_2fa_enabled ? (
                  <span className="text-[11px] font-semibold text-emerald-400 bg-emerald-950/40 border border-emerald-800/50 px-2 py-0.5 rounded">
                    Đã liên kết
                  </span>
                ) : (
                  <span className="text-[10px] text-sky-400 bg-sky-950/40 border border-sky-800/50 px-1.5 py-0.5 rounded">
                    Tiện lợi
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Nhận mã OTP 6 số đăng nhập tức thì gửi trực tiếp vào tin nhắn Zalo cá nhân thông qua Bot tự động LVTOJ.
              </p>
            </div>

            <div>
              {twoFactorStatus?.zalo_2fa_enabled ? (
                <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-slate-800/60">
                  <span>ID Zalo: {twoFactorStatus?.zalo_chat_id_masked || 'Đã liên kết'}</span>
                  <button
                    type="button"
                    className="text-emerald-400 hover:underline text-xs"
                    onClick={handleStartZaloSetup}
                    disabled={zaloBusy}
                  >
                    Liên kết lại
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="btn-secondary w-full text-xs py-2 mt-2 text-sky-300 border-sky-500/30 hover:border-sky-500/60"
                  onClick={handleStartZaloSetup}
                  disabled={zaloBusy}
                >
                  {zaloBusy ? 'Đang xử lý…' : '🔗 Liên kết với Bot Zalo'}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Active 2FA Backup codes info */}
        {twoFactorStatus?.two_factor_enabled && (
          <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5">
              <span className="text-base">🔑</span>
              <div>
                <span className="font-semibold text-slate-200">Mã khôi phục khẩn cấp (Backup Codes):</span>{' '}
                <span className="text-slate-400">
                  Còn{' '}
                  <strong className="text-emerald-400 font-mono">
                    {twoFactorStatus?.remaining_backup_codes ?? 0}
                  </strong>
                  /8 mã dùng 1 lần để đăng nhập khi mất điện thoại.
                </span>
              </div>
            </div>
            <button
              type="button"
              className="btn-secondary text-xs px-2.5 py-1"
              onClick={handleRegenerateBackupCodes}
              disabled={twoFactorLoading}
            >
              🔄 Tạo lại mã dự phòng
            </button>
          </div>
        )}

        {/* Inline TOTP Setup Panel */}
        {totpSetup && (
          <div className="rounded-xl border border-emerald-500/40 bg-slate-950 p-5 space-y-4 animate-fade-in-up">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <h3 className="text-sm font-bold text-emerald-400 flex items-center gap-2">
                <span>📱</span> Thiết lập ứng dụng Authenticator
              </h3>
              <button
                type="button"
                className="text-slate-400 hover:text-slate-200 text-xs"
                onClick={() => setTotpSetup(null)}
              >
                ✕ Đóng
              </button>
            </div>

            <div className="grid gap-6 md:grid-cols-[180px_1fr] items-center">
              <div className="flex flex-col items-center justify-center p-2 bg-white rounded-xl shadow-lg w-[170px] h-[170px] mx-auto">
                <div
                  className="w-full h-full flex items-center justify-center [&>svg]:w-full [&>svg]:h-full"
                  dangerouslySetInnerHTML={{ __html: totpSetup.qr_code_svg }}
                />
              </div>

              <div className="space-y-3 text-xs text-slate-300">
                <ol className="list-decimal pl-4 space-y-1.5 text-slate-300">
                  <li>Mở ứng dụng <strong>Google Authenticator</strong>, <strong>Microsoft Authenticator</strong> hoặc <strong>Authy</strong> trên điện thoại.</li>
                  <li>Chọn <strong>Quét mã QR</strong> và hướng camera vào mã QR bên cạnh.</li>
                  <li>Hoặc nhập thủ công mã khóa bí mật này vào ứng dụng:</li>
                </ol>

                <div className="flex items-center gap-2">
                  <code className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 font-mono font-bold text-amber-300 tracking-wider text-xs select-all">
                    {totpSetup.secret}
                  </code>
                  <button
                    type="button"
                    className="btn-secondary text-[11px] px-2.5 py-1"
                    onClick={() => {
                      navigator.clipboard.writeText(totpSetup.secret);
                      setTwoFactorMsg('Đã sao chép khóa bí mật vào bộ nhớ tạm!');
                      setTimeout(() => setTwoFactorMsg(''), 3000);
                    }}
                  >
                    📋 Sao chép
                  </button>
                </div>

                <form onSubmit={handleVerifyTotp} className="pt-2 flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    className="input font-mono text-center tracking-widest text-base font-bold w-36"
                    placeholder="000000"
                    maxLength={6}
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                    autoFocus
                    required
                  />
                  <button type="submit" className="btn-primary text-xs py-2 px-4" disabled={totpBusy}>
                    {totpBusy ? 'Đang kiểm tra…' : '✓ Xác nhận & Bật 2FA'}
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* Inline Zalo Setup Panel */}
        {zaloSetup && (
          <div className="rounded-xl border border-sky-500/40 bg-slate-950 p-5 space-y-4 animate-fade-in-up">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <h3 className="text-sm font-bold text-sky-400 flex items-center gap-2">
                <span>💬</span> Liên kết xác thực qua Bot Zalo
              </h3>
              <button
                type="button"
                className="text-slate-400 hover:text-slate-200 text-xs"
                onClick={() => setZaloSetup(null)}
              >
                ✕ Đóng
              </button>
            </div>

            <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
              <div className="rounded-lg bg-slate-900/60 border border-slate-800 p-3 space-y-2">
                <span className="font-bold text-slate-200">Cách 1: Gửi tin nhắn lệnh tới Bot Zalo</span>
                <ol className="list-decimal pl-4 space-y-1">
                  <li>Mở ứng dụng Zalo và tìm kiếm Bot <strong>{zaloSetup.bot_name}</strong>.</li>
                  <li>
                    Gửi tin nhắn với nội dung mã kết nối sau:
                    <div className="mt-1 flex items-center gap-2">
                      <code className="px-3 py-1 rounded bg-slate-950 border border-slate-700 font-mono font-bold text-sky-300 select-all text-xs">
                        /link {zaloSetup.link_code}
                      </code>
                      <button
                        type="button"
                        className="btn-secondary text-[11px] px-2.5 py-0.5"
                        onClick={() => {
                          navigator.clipboard.writeText(`/link ${zaloSetup.link_code}`);
                          setTwoFactorMsg('Đã sao chép lệnh /link vào bộ nhớ tạm!');
                          setTimeout(() => setTwoFactorMsg(''), 3000);
                        }}
                      >
                        📋 Sao chép
                      </button>
                    </div>
                  </li>
                  <li>Bot Zalo sẽ tự động nhận diện và hoàn tất kích hoạt 2FA.</li>
                </ol>
              </div>

              <div className="rounded-lg bg-slate-900/60 border border-slate-800 p-3 space-y-2">
                <span className="font-bold text-slate-200">Cách 2: Nhập Zalo Chat ID trực tiếp để nhận mã OTP</span>
                {zaloDirectStep === 1 ? (
                  <form onSubmit={handleSendZaloDirectLink} className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      className="input text-xs flex-1 min-w-[200px]"
                      placeholder="Nhập Zalo Chat ID / User ID của bạn"
                      value={zaloChatId}
                      onChange={(e) => setZaloChatId(e.target.value)}
                      required
                    />
                    <button type="submit" className="btn-primary text-xs py-2" disabled={zaloBusy}>
                      {zaloBusy ? 'Đang gửi…' : '📤 Gửi mã OTP xác nhận'}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleVerifyZaloDirectLink} className="flex flex-wrap items-center gap-2 animate-fade-in-up">
                    <input
                      type="text"
                      className="input font-mono text-center tracking-widest text-sm font-bold w-36"
                      placeholder="000000"
                      maxLength={6}
                      value={zaloOtpCode}
                      onChange={(e) => setZaloOtpCode(e.target.value)}
                      autoFocus
                      required
                    />
                    <button type="submit" className="btn-primary text-xs py-2" disabled={zaloBusy}>
                      {zaloBusy ? 'Đang kích hoạt…' : '✓ Xác nhận mã & Bật 2FA Zalo'}
                    </button>
                    <button
                      type="button"
                      className="btn-secondary text-xs py-2"
                      onClick={() => setZaloDirectStep(1)}
                    >
                      Nhập lại ID
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modal hiển thị 8 mã backup codes */}
      {backupCodesList && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm animate-fade-in">
          <div className="card w-full max-w-md p-6 space-y-4 border-emerald-500/40 shadow-2xl animate-fade-in-up">
            <div className="flex items-center gap-3 border-b border-slate-800 pb-3">
              <span className="text-2xl">🎉</span>
              <div>
                <h3 className="text-base font-bold text-slate-100">Mã Khôi Phục Dự Phòng (Backup Codes)</h3>
                <p className="text-xs text-slate-400">Lưu trữ các mã này ở nơi bí mật và an toàn</p>
              </div>
            </div>

            <p className="text-xs text-amber-300 leading-relaxed bg-amber-950/30 border border-amber-700/50 rounded-lg p-2.5">
              ⚠️ Mỗi mã chỉ có thể sử dụng <strong>1 lần duy nhất</strong> để đăng nhập nếu bạn bị mất điện thoại hoặc không truy cập được ứng dụng Authenticator/Zalo.
            </p>

            <div className="grid grid-cols-2 gap-2 p-3 bg-slate-950 rounded-lg border border-slate-800 font-mono text-center font-bold text-emerald-400 text-sm">
              {backupCodesList.map((c, i) => (
                <div key={i} className="py-1 px-2 bg-slate-900 rounded border border-slate-800/80">
                  {c}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2 justify-end pt-2">
              <button
                type="button"
                className="btn-secondary text-xs"
                onClick={() => {
                  navigator.clipboard.writeText(backupCodesList.join('\n'));
                  alert('Đã sao chép 8 mã khôi phục vào bộ nhớ tạm!');
                }}
              >
                📋 Sao chép tất cả
              </button>
              <button
                type="button"
                className="btn-secondary text-xs"
                onClick={() => downloadBackupCodes(backupCodesList)}
              >
                💾 Tải tệp .txt
              </button>
              <button
                type="button"
                className="btn-primary text-xs"
                onClick={() => setBackupCodesList(null)}
              >
                Đã lưu an toàn ✓
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal xác nhận tắt 2FA */}
      {showDisableModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm animate-fade-in">
          <form onSubmit={handleDisable2FA} className="card w-full max-w-sm p-6 space-y-4 border-rose-500/40 shadow-2xl animate-fade-in-up">
            <div className="flex items-center gap-3 border-b border-slate-800 pb-3">
              <span className="text-2xl">⚠️</span>
              <div>
                <h3 className="text-base font-bold text-slate-100">Tắt xác thực hai bước (2FA)</h3>
                <p className="text-xs text-slate-400">Tài khoản của bạn sẽ giảm độ an toàn</p>
              </div>
            </div>

            <ErrorBox error={twoFactorErr} />

            <div>
              <label className="block text-xs text-slate-300 mb-1">
                Nhập mật khẩu hiện tại hoặc mã 2FA 6 số để xác nhận:
              </label>
              <input
                type="password"
                className="input"
                placeholder="Mật khẩu hoặc mã 6 số"
                value={disableAuthValue}
                onChange={(e) => setDisableAuthValue(e.target.value)}
                autoFocus
                required
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                className="btn-secondary text-xs"
                onClick={() => {
                  setShowDisableModal(false);
                  setDisableAuthValue('');
                  setTwoFactorErr(null);
                }}
              >
                Hủy
              </button>
              <button type="submit" className="btn-danger text-xs px-3 py-1.5" disabled={disableBusy}>
                {disableBusy ? 'Đang tắt…' : 'Xác nhận tắt 2FA'}
              </button>
            </div>
          </form>
        </div>
      )}

</>
)}

      {tab === 'ide' && (
<>
      {/* IDE Font (Google Fonts) & Theme */}
      <div className="card p-5 border border-slate-800 space-y-4">
        <div>
          <h2 className="text-sm font-bold text-slate-100">🎨 Giao diện Code Editor (Theme &amp; Google Fonts)</h2>
          <p className="text-xs text-slate-400">Tuỳ chỉnh theme, font chữ từ Google Fonts và cỡ chữ cho Monaco Editor.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Theme IDE</label>
            <select
              className="input text-xs w-full"
              value={ideTheme}
              onChange={(e) => {
                setIdeTheme(e.target.value);
                localStorage.setItem('oj_ide_theme', e.target.value);
              }}
            >
              {BUILTIN_THEMES.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
              {EXTRA_THEMES.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Cỡ chữ ({ideFontSize}px)</label>
            <input
              type="range"
              min={12}
              max={22}
              value={ideFontSize}
              onChange={(e) => {
                const v = Number(e.target.value);
                setIdeFontSize(v);
                localStorage.setItem('oj_ide_font_size', String(v));
              }}
              className="w-full"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Tìm Google Font</label>
            <input
              type="text"
              className="input text-xs w-full"
              placeholder="Tìm font (JetBrains, Fira...)"
              value={fontSearch}
              onChange={(e) => setFontSearch(e.target.value)}
            />
          </div>
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Chọn Google Font ({ideFont})</label>
          <select
            className="input text-xs w-full"
            value={ideFont}
            onChange={(e) => {
              setIdeFont(e.target.value);
              localStorage.setItem('oj_ide_font', e.target.value);
              loadGoogleFont(e.target.value);
            }}
          >
            {GOOGLE_FONTS.filter((f) => f.toLowerCase().includes(fontSearch.toLowerCase())).map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
          <div
            className="mt-2 rounded border border-slate-800 bg-slate-950 p-2.5 text-slate-200"
            style={{ fontFamily: `"${ideFont}", monospace`, fontSize: `${ideFontSize}px` }}
          >
            #include &lt;bits/stdc++.h&gt; // Preview: {ideFont} {ideFontSize}px
          </div>
        </div>
      </div>

      {/* Custom Code Template */}
      <div className="card p-5 border border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-100">📝 Custom Template Code cá nhân</h2>
            <p className="text-xs text-slate-400">Tự động điền sẵn khi bạn mở bài tập mới (để trống để dùng mặc định).</p>
          </div>
          <select className="input w-auto text-xs" value={tplLang} onChange={(e) => setTplLang(e.target.value)}>
            {DEFAULT_LANG_OPTIONS.map((l) => (
              <option key={l} value={l}>
                {LANG_LABEL[l] || l}
              </option>
            ))}
          </select>
        </div>
        <div className="rounded-lg border border-sky-500/30 bg-sky-950/25 px-3 py-2 text-xs text-slate-300 space-y-1">
          <div className="font-semibold text-sky-300">💡 Từ khóa tự động thay thế tên file INP / OUT của đề bài:</div>
          <ul className="list-disc pl-5 space-y-0.5 text-[11px] text-slate-300">
            <li>
              Nhập <code className="rounded bg-slate-900 px-1.5 py-0.5 text-amber-300 font-bold">*debai*</code> → tự động thay bằng tên file INP/OUT của đề bài dạng <strong>CHỮ IN HOA</strong> (ví dụ bài <code className="text-emerald-300">DEMUOC</code> thì <code className="text-slate-200">freopen("*debai*.INP", "r", stdin);</code> thành <code className="text-emerald-300">freopen("DEMUOC.INP", "r", stdin);</code>).
            </li>
            <li>
              Nhập <code className="rounded bg-slate-900 px-1.5 py-0.5 text-amber-300 font-bold">*debai_lower*</code> → tự động thay bằng tên file dạng <strong>chữ thường</strong> (ví dụ <code className="text-emerald-300">demuoc.inp</code>).
            </li>
          </ul>
        </div>
        <textarea
          rows={8}
          className="input w-full font-mono text-xs"
          placeholder={`Nhập template mặc định cho ${LANG_LABEL[tplLang] || tplLang}...`}
          value={templates[tplLang] || ''}
          onChange={(e) => setTemplates((prev) => ({ ...prev, [tplLang]: e.target.value }))}
        />
        <div className="flex items-center justify-between">
          {tplMsg ? <span className="text-xs text-emerald-400">{tplMsg}</span> : <span />}
          <button
            type="button"
            className="btn-primary text-xs px-4 py-1.5"
            onClick={async () => {
              await api('/users/me/templates', { method: 'PUT', body: templates });
              setTplMsg('✓ Đã lưu template!');
              setTimeout(() => setTplMsg(''), 3000);
            }}
          >
            💾 Lưu Template
          </button>
        </div>
      </div>

</>
)}

      {tab === 'security' && (
<>
      {/* Active Devices & Login Sessions */}
      <div className="card p-5 border border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <div>
            <h2 className="text-sm font-bold text-slate-100">🖥️ Thiết bị đang đăng nhập &amp; Lịch sử phiên</h2>
            <p className="text-xs text-slate-400">
              Hệ thống chỉ cho phép 1 thiết bị hoạt động cùng lúc; đăng nhập nơi mới sẽ tự đăng xuất nơi cũ.
            </p>
          </div>
          <button
            type="button"
            className="btn-danger text-xs px-3 py-1"
            onClick={async () => {
              if (!(await appConfirm('Đăng xuất khỏi phiên hiện tại?', 'Đăng xuất', { isDanger: true }))) return;
              await api('/auth/sessions/revoke', { method: 'POST' });
              window.location.href = '/login';
            }}
          >
            🚪 Đăng xuất phiên này
          </button>
        </div>
        <div className="space-y-2 text-xs">
          {sessions.length === 0 ? (
            <p className="text-slate-500">Chưa có dữ liệu phiên đăng nhập.</p>
          ) : (
            sessions.map((s) => (
              <div
                key={s.id}
                className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 ${
                  s.is_active ? 'border-emerald-500/40 bg-emerald-950/20' : 'border-slate-800 bg-slate-950/50'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-slate-200">{s.ip_address || 'IP ẩn'}</span>
                    {s.is_active ? (
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                        Đang hoạt động
                      </span>
                    ) : (
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">Đã kết thúc</span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate mt-0.5" title={s.user_agent}>
                    {s.user_agent || 'Trình duyệt không xác định'}
                  </div>
                </div>
                <span className="font-mono text-[11px] text-slate-500 shrink-0">
                  {new Date(s.created_at.endsWith('Z') ? s.created_at : s.created_at + 'Z').toLocaleString('vi-VN')}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
</>
)}

{tab === 'privacy' && (
<>
      <ErrorBox error={privacyErr} />
      {privacyMsg && (
        <div className="rounded-md border border-emerald-700/60 bg-emerald-950/50 px-3 py-2 text-xs text-emerald-300">
          ✓ {privacyMsg}
        </div>
      )}

      {/* 1. Age Group & Public Profile Privacy */}
      <div className="card p-5 border-slate-800 space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-100">🛡️ Phân nhóm độ tuổi &amp; Hiển thị hồ sơ</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Hệ thống không thu thập ngày sinh hay giấy tờ tùy thân. Tài khoản dưới 16 tuổi hoặc không khai báo luôn được áp dụng mặc định bảo vệ quyền riêng tư.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs text-slate-400">Nhóm độ tuổi</label>
            <select
              className="input text-xs"
              value={ageBand}
              onChange={(e) => setAgeBand(e.target.value)}
            >
              <option value="unknown">Không khai báo (Mặc định bảo vệ riêng tư)</option>
              <option value="under_16">Dưới 16 tuổi (Trẻ em - Luật Trẻ em 2016)</option>
              <option value="16_17">Từ đủ 16 đến dưới 18 tuổi (Người chưa thành niên)</option>
              <option value="18_plus">Từ đủ 18 tuổi trở lên</option>
            </select>
          </div>
          <div className="flex items-center pt-4">
            <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-300">
              <input
                type="checkbox"
                checked={publicProfile}
                onChange={(e) => setPublicProfile(e.target.checked)}
                className="mt-0.5 rounded border-slate-700 bg-slate-900 text-emerald-500"
              />
              <span>
                Cho phép hiển thị hồ sơ cá nhân công khai trong danh sách thành viên (<code>/users</code>).
                <span className="block text-[11px] text-slate-500 mt-0.5">
                  Tắt tùy chọn này để giữ hồ sơ ở chế độ riêng tư (chỉ bạn và Quản trị viên xem được).
                </span>
              </span>
            </label>
          </div>
        </div>
        <button
          type="button"
          disabled={privacyBusy}
          className="btn-primary text-xs px-4 py-2"
          onClick={async () => {
            setPrivacyBusy(true);
            setPrivacyErr(null);
            setPrivacyMsg('');
            try {
              await api('/users/me/privacy', {
                method: 'PATCH',
                body: { age_band: ageBand, public_profile: publicProfile },
              });
              await refreshUser?.();
              const c = await api('/users/me/consents').catch(() => []);
              setConsents(c);
              setPrivacyMsg('Đã lưu cài đặt quyền riêng tư.');
            } catch (e) {
              setPrivacyErr(e);
            } finally {
              setPrivacyBusy(false);
            }
          }}
        >
          {privacyBusy ? 'Đang lưu...' : 'Lưu cài đặt quyền riêng tư'}
        </button>
      </div>

      {/* 2. Data Export */}
      <div className="card p-5 border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-100">📦 Xuất dữ liệu cá nhân (Quyền truy cập &amp; sao lưu)</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Tải xuống toàn bộ thông tin tài khoản, lịch sử đồng ý, bài nộp, ghi chú và bình luận của bạn dưới dạng JSON.
            </p>
          </div>
          <button
            type="button"
            className="btn-secondary text-xs px-3 py-2"
            onClick={async () => {
              setPrivacyErr(null);
              try {
                const data = await api('/users/me/data-export');
                const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `lvtoj-data-export-${user.username}.json`;
                a.click();
                URL.revokeObjectURL(url);
                setPrivacyMsg('Đã xuất dữ liệu cá nhân thành công.');
              } catch (e) {
                setPrivacyErr(e);
              }
            }}
          >
            ⬇️ Tải xuống dữ liệu (JSON)
          </button>
        </div>
      </div>

      {/* 3. Consent Withdrawal & Guardian Requests */}
      <div className="card p-5 border-slate-800 space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-100">📝 Yêu cầu Quyền riêng tư / Phụ huynh &amp; Người giám hộ</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Học sinh hoặc cha mẹ / người giám hộ hợp pháp có thể gửi yêu cầu rút lại sự đồng ý, ngừng xử lý dữ liệu hoặc hỗ trợ quyền chủ thể dữ liệu theo Luật 91/2025/QH15.
          </p>
        </div>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setPrivacyBusy(true);
            setPrivacyErr(null);
            setPrivacyMsg('');
            try {
              await api('/users/me/privacy-requests', {
                method: 'POST',
                body: {
                  request_type: reqType,
                  requester_role: reqRole,
                  guardian_contact: reqContact.trim() || null,
                  details: reqDetails.trim(),
                },
              });
              setReqDetails('');
              setReqContact('');
              const list = await api('/users/me/privacy-requests').catch(() => []);
              setPrivacyRequests(list);
              await refreshUser?.();
              setPrivacyMsg('Đã gửi yêu cầu quyền riêng tư thành công.');
            } catch (err) {
              setPrivacyErr(err);
            } finally {
              setPrivacyBusy(false);
            }
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-400">Loại yêu cầu</label>
              <select className="input text-xs" value={reqType} onChange={(e) => setReqType(e.target.value)}>
                <option value="guardian_inquiry">Yêu cầu từ Cha mẹ / Người giám hộ</option>
                <option value="withdraw_consent">Rút lại sự đồng ý xử lý dữ liệu</option>
                <option value="stop_processing">Yêu cầu ngừng xử lý / hạn chế hiển thị</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Người gửi yêu cầu</label>
              <select className="input text-xs" value={reqRole} onChange={(e) => setReqRole(e.target.value)}>
                <option value="user">Chính chủ tài khoản (Học sinh / Người dùng)</option>
                <option value="guardian">Cha mẹ / Người giám hộ hợp pháp</option>
              </select>
            </div>
          </div>
          {reqRole === 'guardian' && (
            <div>
              <label className="mb-1 block text-xs text-slate-400">Email hoặc số điện thoại liên hệ của người giám hộ (không cần tải giấy tờ tùy thân)</label>
              <input
                className="input text-xs"
                value={reqContact}
                onChange={(e) => setReqContact(e.target.value)}
                placeholder="vd: phuhuynh@example.com"
              />
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs text-slate-400">Nội dung chi tiết</label>
            <textarea
              className="input text-xs min-h-[70px]"
              value={reqDetails}
              onChange={(e) => setReqDetails(e.target.value)}
              placeholder="Mô tả yêu cầu của bạn hoặc người giám hộ..."
            />
          </div>
          <button type="submit" disabled={privacyBusy} className="btn-secondary text-xs px-3 py-1.5">
            Gửi yêu cầu
          </button>
        </form>

        {privacyRequests.length > 0 && (
          <div className="border-t border-slate-800 pt-3 space-y-2">
            <div className="text-xs font-semibold text-slate-300">Lịch sử yêu cầu của bạn</div>
            {privacyRequests.map((r) => (
              <div key={r.id} className="rounded border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs flex flex-wrap justify-between gap-2">
                <div>
                  <span className="font-mono text-emerald-400">{r.request_type}</span> ({r.requester_role})
                  {r.details && <p className="text-slate-400 mt-0.5">{r.details}</p>}
                  {r.admin_note && <p className="text-sky-300 mt-0.5">Phản hồi: {r.admin_note}</p>}
                </div>
                <span className="font-mono text-[11px] text-slate-400 uppercase">{r.status}</span>
              </div>
            ))}
          </div>
        )}

        {consents.length > 0 && (
          <div className="border-t border-slate-800 pt-3 space-y-1.5">
            <div className="text-xs font-semibold text-slate-300">Nhật ký đồng ý (Consent Log)</div>
            <div className="max-h-40 overflow-y-auto space-y-1">
              {consents.map((c) => (
                <div key={c.id} className="text-[11px] font-mono text-slate-400 flex justify-between border-b border-slate-900 pb-1">
                  <span>{c.purpose} (v{c.policy_version}) — {c.granted ? 'GRANTED' : 'WITHDRAWN'} [{c.method}]</span>
                  <span>{new Date(c.created_at.endsWith('Z') ? c.created_at : c.created_at + 'Z').toLocaleString('vi-VN')}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 4. Account Deletion */}
      <div className="card p-5 border-red-900/50 bg-red-950/10 space-y-3">
        <div>
          <h2 className="text-base font-bold text-red-400">🗑️ Xóa tài khoản vĩnh viễn</h2>
          <p className="text-xs text-slate-300 mt-1 leading-relaxed">
            Khi xóa tài khoản: hồ sơ cá nhân, phiên đăng nhập, liên kết Google, cài đặt 2FA, ghi chú, bình luận và các bài nộp của bạn sẽ bị xóa khỏi cơ sở dữ liệu chính ngay lập tức. Các bản sao lưu dự phòng tự động có thể mất tối đa <strong>30 ngày</strong> để tự động hết hạn.
          </p>
        </div>
        {user.role === 'admin' ? (
          <p className="text-xs text-amber-300">Tài khoản Admin không thể tự xóa trực tiếp tại đây.</p>
        ) : (
          <form
            className="space-y-2.5 max-w-md"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!(await appConfirm('Hành động này không thể hoàn tác. Bạn chắc chắn muốn xóa vĩnh viễn tài khoản?', 'Xác nhận xóa tài khoản', { isDanger: true }))) return;
              setDelBusy(true);
              setPrivacyErr(null);
              try {
                await api('/users/me/delete-account', {
                  method: 'POST',
                  body: {
                    confirm_username: delConfirmUsername.trim(),
                    password: delPassword || null,
                    reason: delReason.trim(),
                  },
                });
                localStorage.removeItem('oj_token');
                sessionStorage.removeItem('oj_token');
                window.location.href = '/login';
              } catch (err) {
                setPrivacyErr(err);
              } finally {
                setDelBusy(false);
              }
            }}
          >
            <div>
              <label className="mb-1 block text-xs text-slate-400">Nhập lại tên đăng nhập (<code>{user.username}</code>) để xác nhận</label>
              <input
                className="input text-xs"
                value={delConfirmUsername}
                onChange={(e) => setDelConfirmUsername(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Mật khẩu hiện tại</label>
              <input
                type="password"
                className="input text-xs"
                value={delPassword}
                onChange={(e) => setDelPassword(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Lý do (tùy chọn)</label>
              <input
                className="input text-xs"
                value={delReason}
                onChange={(e) => setDelReason(e.target.value)}
              />
            </div>
            <button type="submit" disabled={delBusy} className="btn-danger text-xs px-4 py-2">
              {delBusy ? 'Đang xóa...' : 'Xác nhận xóa tài khoản'}
            </button>
          </form>
        )}
      </div>
</>
)}
      </div>
      </div>
    </div>
  );
}
