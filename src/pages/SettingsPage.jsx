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

const DEFAULT_LANG_OPTIONS = ['cpp14', 'cpp17', 'cpp20', 'cpp26', 'python3'];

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
    return DEFAULT_LANG_OPTIONS.includes(saved) ? saved : 'cpp17';
  });
  const [langMsg, setLangMsg] = useState('');
  const [tab, setTab] = useState('account');
  const [sessions, setSessions] = useState([]);
  const [ideTheme, setIdeTheme] = useState(() => localStorage.getItem('oj_ide_theme') || 'vs-dark');
  const [ideFont, setIdeFont] = useState(() => localStorage.getItem('oj_ide_font') || 'JetBrains Mono');
  const [ideFontSize, setIdeFontSize] = useState(() => Number(localStorage.getItem('oj_ide_font_size') || 14));
  const [fontSearch, setFontSearch] = useState('');
  const [tplLang, setTplLang] = useState('cpp17');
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
      <nav className="flex md:flex-col gap-1">
        {[['account','👤 Tài khoản'],['ide','🎨 Giao diện & IDE'],['security','🔐 Bảo mật & Thiết bị']].map(([k,l]) => (
          <button key={k} type="button" onClick={() => setTab(k)}
            className={`text-left rounded-lg px-3 py-2 text-sm transition ${tab===k ? 'bg-slate-800 text-emerald-400 font-semibold' : 'text-slate-300 hover:bg-slate-800/60'}`}>{l}</button>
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
      </div>
      </div>
    </div>
  );
}
