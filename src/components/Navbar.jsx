import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { useLang } from '../i18n';
import { useTheme } from '../theme';
import NotificationBell from './NotificationBell';

const linkCls = ({ isActive }) =>
  `px-3 py-1.5 rounded-md text-sm font-medium transition ${
    isActive ? 'bg-slate-800 text-emerald-400 font-semibold' : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
  }`;

export default function Navbar() {
  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const { lang, setLang, t } = useLang();
  const nav = useNavigate();
  const location = useLocation();

  const [practiceOpen, setPracticeOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const practiceRef = useRef(null);
  const userRef = useRef(null);

  useEffect(() => {
    setPracticeOpen(false);
    setUserOpen(false);
    setMobileOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (practiceRef.current && !practiceRef.current.contains(e.target)) setPracticeOpen(false);
      if (userRef.current && !userRef.current.contains(e.target)) setUserOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const isPracticeActive =
    location.pathname.startsWith('/problems') ||
    location.pathname.startsWith('/exams') ||
    location.pathname.startsWith('/contests');

  const displayLabel = user?.display_name || user?.username || '';

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1600px] items-center gap-2 px-3 sm:px-4">
          {/* Mobile Hamburger */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="md:hidden btn-secondary px-2.5 py-1.5 text-sm"
            aria-label="Menu"
          >
            {mobileOpen ? '✕' : '☰'}
          </button>

          {/* Brand */}
          <Link to="/" className="mr-2 sm:mr-4 flex items-center gap-2 font-mono text-lg font-bold shrink-0">
            <span className="flex items-center gap-1 rounded bg-gradient-to-r from-emerald-500 to-teal-400 px-2 py-0.5 text-xs font-black uppercase text-slate-950 tracking-wider">
              Online <span className="bg-slate-950 text-emerald-400 px-1 rounded">Judge</span>
            </span>
            <span className="hidden font-sans font-bold text-slate-100 sm:inline text-base">LVT Judge</span>
          </Link>

          {/* Desktop Navigation items */}
          <nav className="hidden md:flex items-center gap-1 text-sm">
            {/* Bài & Thi Dropdown */}
            <div className="relative" ref={practiceRef}>
              <button
                type="button"
                onClick={() => setPracticeOpen((v) => !v)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition ${
                  isPracticeActive
                    ? 'bg-slate-800 text-emerald-400 font-semibold'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <span>{t('nav_practice')}</span>
                <span className={`text-[10px] transition-transform duration-150 ${practiceOpen ? 'rotate-180' : ''}`}>▼</span>
              </button>

              {practiceOpen && (
                <div className="absolute left-0 mt-1.5 w-52 rounded-lg border border-slate-800 bg-slate-900 p-1.5 shadow-xl z-40 animate-scale-in">
                  <NavLink
                    to="/problems"
                    className={({ isActive }) =>
                      `flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium transition ${
                        isActive ? 'bg-slate-800 text-emerald-400 font-semibold' : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                      }`
                    }
                  >
                    <span>📘</span>
                    <span>{t('nav_problems')}</span>
                  </NavLink>
                  <NavLink
                    to="/exams"
                    className={({ isActive }) =>
                      `flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium transition ${
                        isActive ? 'bg-slate-800 text-emerald-400 font-semibold' : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                      }`
                    }
                  >
                    <span>📚</span>
                    <span>{t('nav_exams')}</span>
                  </NavLink>
                  <NavLink
                    to="/contests"
                    className={({ isActive }) =>
                      `flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium transition ${
                        isActive ? 'bg-slate-800 text-emerald-400 font-semibold' : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                      }`
                    }
                  >
                    <span>🏁</span>
                    <span>{t('nav_contests')}</span>
                  </NavLink>
                </div>
              )}
            </div>

            <NavLink to="/submissions" className={linkCls}>
              {t('nav_submissions')}
            </NavLink>

            <NavLink to="/leaderboard" className={linkCls}>
              {t('nav_leaderboard')}
            </NavLink>

            <div className="relative group">
              <button type="button" className="cursor-pointer px-3 py-1.5 rounded-md text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-800/60">
                {t('nav_more')} <span className="inline-block transition-transform duration-200 group-hover:rotate-180">▾</span>
              </button>
              <div className="absolute left-0 top-full z-50 pt-1 invisible opacity-0 -translate-y-1 transition-all duration-200 group-hover:visible group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:visible group-focus-within:opacity-100 group-focus-within:translate-y-0"><div className="w-52 rounded-lg border border-slate-800 bg-slate-900 p-1 shadow-xl">
                <NavLink to="/users" className="block rounded-md px-3 py-2 text-xs text-slate-300 hover:bg-slate-800">👥 {t('nav_users')}</NavLink>
                <NavLink to="/playground" className="block rounded-md px-3 py-2 text-xs text-slate-300 hover:bg-slate-800">🧪 {t('nav_playground')}</NavLink>
                <NavLink to="/guide" className="block rounded-md px-3 py-2 text-xs text-slate-300 hover:bg-slate-800">📝 {t('nav_guide')}</NavLink>
                <NavLink to="/status" className="block rounded-md px-3 py-2 text-xs text-slate-300 hover:bg-slate-800">📡 {t('nav_status')}</NavLink>
              </div></div>
            </div>

            {(user?.role === 'admin' || user?.team_role === 'H/S đội tuyển LVT') && (
              <NavLink
                to="/dt-lvt"
                className={({ isActive }) =>
                  `px-3 py-1.5 rounded-md text-sm font-medium transition ${
                    isActive
                      ? 'bg-indigo-600/30 text-indigo-300 font-semibold border border-indigo-500/40'
                      : 'text-indigo-300/90 hover:text-white hover:bg-indigo-950/60'
                  }`
                }
              >
                {t('nav_dt_lvt')}
              </NavLink>
            )}
          </nav>

          {/* User profile dropdown / Auth */}
          <div className="ml-auto flex items-center gap-2 text-sm">
            <NotificationBell />
            {user ? (
              <div className="relative" ref={userRef}>
                <button
                  type="button"
                  onClick={() => setUserOpen((v) => !v)}
                  className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-1 text-slate-200 hover:border-slate-700 hover:bg-slate-800/70 transition"
                >
                  {user.avatar_url ? (
                    <img
                      src={user.avatar_url}
                      alt={displayLabel}
                      className="h-7 w-7 rounded-full object-cover border border-emerald-500/40"
                    />
                  ) : (
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-600/30 text-xs font-bold text-emerald-400 border border-emerald-500/30">
                      {displayLabel.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <span className="font-semibold max-w-[76px] sm:max-w-[140px] truncate">{displayLabel}</span>
                  {user.role === 'admin' && (
                    <span className="hidden sm:inline rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-mono text-amber-300 border border-amber-500/30">
                      admin
                    </span>
                  )}
                  {user.team_role === 'H/S đội tuyển LVT' && (
                    <span className="hidden md:inline rounded bg-indigo-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-300 border border-indigo-500/30">
                      {t('nav_team_badge')}
                    </span>
                  )}
                  <span className={`text-[10px] text-slate-400 transition-transform duration-150 ${userOpen ? 'rotate-180' : ''}`}>▼</span>
                </button>

                {userOpen && (
                  <div className="absolute right-0 mt-1.5 w-60 rounded-xl border border-slate-800 bg-slate-900 p-1.5 shadow-2xl z-40 animate-scale-in space-y-1">
                    <div className="px-3 py-2 border-b border-slate-800">
                      <div className="text-xs font-bold text-slate-100 truncate">{displayLabel}</div>
                      <div className="text-[11px] font-mono text-slate-400">@{user.username}</div>
                    </div>

                    <Link
                      to={`/user/${user.username}`}
                      className="flex items-center gap-2.5 rounded-md px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800/70 transition"
                    >
                      <span>👤</span>
                      <span>{t('nav_about')}</span>
                    </Link>

                    <Link
                      to="/settings"
                      className="flex items-center gap-2.5 rounded-md px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800/70 transition"
                    >
                      <span>⚙️</span>
                      <span>{t('nav_settings')}</span>
                    </Link>

                    {user.role === 'admin' && (
                      <Link
                        to="/admin"
                        className="flex items-center gap-2.5 rounded-md px-3 py-2 text-xs font-medium text-amber-300 hover:bg-slate-800/70 transition"
                      >
                        <span>🛡️</span>
                        <span>{t('nav_admin')}</span>
                      </Link>
                    )}

                    {/* Language Switcher */}
                    <div className="border-t border-slate-800 pt-1.5 px-2 pb-1">
                      <div className="mb-1.5 px-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        {t('nav_language')}
                      </div>
                      <div className="grid grid-cols-2 gap-1">
                        <button
                          type="button"
                          onClick={() => setLang('vi')}
                          className={`rounded-md px-2 py-1.5 text-[11px] font-semibold border transition ${
                            lang === 'vi'
                              ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-400'
                              : 'border-slate-800 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          🇻🇳 Tiếng Việt
                        </button>
                        <button
                          type="button"
                          onClick={() => setLang('en')}
                          className={`rounded-md px-2 py-1.5 text-[11px] font-semibold border transition ${
                            lang === 'en'
                              ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-400'
                              : 'border-slate-800 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          🇬🇧 English
                        </button>
                      </div>
                    </div>

                    {/* Theme Switcher */}
                    <div className="border-t border-slate-800 pt-1.5 px-2 pb-1">
                      <div className="mb-1.5 px-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        {t('nav_theme')}
                      </div>
                      <div className="grid grid-cols-2 gap-1">
                        <button
                          type="button"
                          onClick={() => setTheme('amoled')}
                          className={`rounded-md px-2 py-1.5 text-[11px] font-semibold border transition ${
                            theme === 'amoled'
                              ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-400'
                              : 'border-slate-800 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          🌑 AMOLED
                        </button>
                        <button
                          type="button"
                          onClick={() => setTheme('white')}
                          className={`rounded-md px-2 py-1.5 text-[11px] font-semibold border transition ${
                            theme === 'white'
                              ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-500'
                              : 'border-slate-800 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          ☀️ White
                        </button>
                      </div>
                    </div>

                    <div className="border-t border-slate-800 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setUserOpen(false);
                          logout().then(ok => {
                            if (!ok) window.alert(lang === 'vi'
                              ? 'Đã đăng xuất trên máy này. Chưa xác nhận được việc thu hồi phiên trên máy chủ.'
                              : 'Signed out locally. Server session revocation could not be confirmed.');
                          });
                          nav('/problems');
                        }}
                        className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-xs font-semibold text-rose-400 hover:bg-rose-950/40 transition"
                      >
                        <span>🚪</span>
                        <span>{t('nav_logout')}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setLang(lang === 'vi' ? 'en' : 'vi')}
                  className="btn-secondary text-xs px-2.5 py-1.5"
                  title={t('nav_switch_lang')}
                >
                  {lang === 'vi' ? '🇻🇳 VI' : '🇬🇧 EN'}
                </button>
                <button
                  type="button"
                  onClick={() => setTheme(theme === 'white' ? 'amoled' : 'white')}
                  className="btn-secondary text-xs px-2.5 py-1.5"
                  title={t('nav_switch_theme')}
                >
                  {theme === 'white' ? '🌑' : '☀️'}
                </button>
                <Link to="/login" className="btn-secondary">
                  {t('nav_login')}
                </Link>
                <Link to="/register" className="btn-primary">
                  {t('nav_register')}
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Mobile Slide-down Navigation Drawer */}
        {mobileOpen && (
          <div className="md:hidden border-t border-slate-800 bg-slate-950 px-3 py-3 space-y-1 animate-fade-in-up max-h-[calc(100vh-4rem)] overflow-y-auto">
            <NavLink to="/problems" className={({ isActive }) => `block rounded-md px-3 py-2 text-sm font-medium ${isActive ? 'bg-slate-800 text-emerald-400 font-semibold' : 'text-slate-300'}`}>
              📘 {t('nav_problems')}
            </NavLink>
            <NavLink to="/exams" className={({ isActive }) => `block rounded-md px-3 py-2 text-sm font-medium ${isActive ? 'bg-slate-800 text-emerald-400 font-semibold' : 'text-slate-300'}`}>
              📚 {t('nav_exams')}
            </NavLink>
            <NavLink to="/contests" className={({ isActive }) => `block rounded-md px-3 py-2 text-sm font-medium ${isActive ? 'bg-slate-800 text-emerald-400 font-semibold' : 'text-slate-300'}`}>
              🏁 {t('nav_contests')}
            </NavLink>
            <NavLink to="/submissions" className={({ isActive }) => `block rounded-md px-3 py-2 text-sm font-medium ${isActive ? 'bg-slate-800 text-emerald-400 font-semibold' : 'text-slate-300'}`}>
              📋 {t('nav_submissions')}
            </NavLink>
            <NavLink to="/leaderboard" className={({ isActive }) => `block rounded-md px-3 py-2 text-sm font-medium ${isActive ? 'bg-slate-800 text-emerald-400 font-semibold' : 'text-slate-300'}`}>
              🏆 {t('nav_leaderboard')}
            </NavLink>
            <NavLink to="/users" className={({ isActive }) => `block rounded-md px-3 py-2 text-sm font-medium ${isActive ? 'bg-slate-800 text-emerald-400 font-semibold' : 'text-slate-300'}`}>
              👥 {t('nav_users')}
            </NavLink>
            <NavLink to="/playground" className={({ isActive }) => `block rounded-md px-3 py-2 text-sm font-medium ${isActive ? 'bg-slate-800 text-emerald-400 font-semibold' : 'text-slate-300'}`}>
              💻 {t('nav_playground')}
            </NavLink>
            <NavLink to="/guide" className={({ isActive }) => `block rounded-md px-3 py-2 text-sm font-medium ${isActive ? 'bg-slate-800 text-emerald-400 font-semibold' : 'text-slate-300'}`}>
              📝 {t('nav_guide')}
            </NavLink>
            <NavLink to="/status" className={({ isActive }) => `block rounded-md px-3 py-2 text-sm font-medium ${isActive ? 'bg-slate-800 text-emerald-400 font-semibold' : 'text-slate-300'}`}>
              📡 {t('nav_status')}
            </NavLink>
            {(user?.role === 'admin' || user?.team_role === 'H/S đội tuyển LVT') && (
              <NavLink to="/dt-lvt" className={({ isActive }) => `block rounded-md px-3 py-2 text-sm font-medium ${isActive ? 'bg-indigo-600/30 text-indigo-300 font-semibold' : 'text-indigo-300'}`}>
                ⚡ {t('nav_dt_lvt')}
              </NavLink>
            )}
          </div>
        )}
      </header>
    </>
  );
}
