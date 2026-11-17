import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth';

const linkCls = ({ isActive }) =>
  `px-3 py-1.5 rounded-md text-sm font-medium transition ${
    isActive ? 'bg-slate-800 text-emerald-400 font-semibold' : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
  }`;

export default function Navbar() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const location = useLocation();

  const isMySubmissions = location.pathname === '/submissions' && location.search.includes('mine=1');
  const isAllSubmissions = location.pathname === '/submissions' && !location.search.includes('mine=1');

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-[1600px] items-center gap-2 px-4">
        {/* Brand */}
        <Link to="/" className="mr-5 flex items-center gap-2 font-mono text-lg font-bold">
          <span className="flex items-center gap-1 rounded bg-gradient-to-r from-emerald-500 to-teal-400 px-2 py-0.5 text-xs font-black uppercase text-slate-950 tracking-wider">
            Online <span className="bg-slate-950 text-emerald-400 px-1 rounded">Judge</span>
          </span>
          <span className="hidden font-sans font-bold text-slate-100 sm:inline text-base">LVT Judge</span>
        </Link>

        {/* Navigation items (DMOJ style) */}
        <nav className="flex items-center gap-1 overflow-x-auto text-sm">
          <NavLink to="/problems" className={linkCls}>
            Danh sách bài
          </NavLink>
          <NavLink to="/exams" className={linkCls}>
            Thư viện đề thi
          </NavLink>
          <NavLink to="/contests" className={linkCls}>
            Kỳ thi
          </NavLink>
          <Link
            to="/submissions"
            className={`px-3 py-1.5 rounded-md text-sm font-medium transition ${
              isAllSubmissions ? 'bg-slate-800 text-emerald-400 font-semibold' : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            Các bài nộp
          </Link>
          {user && (
            <Link
              to="/submissions?mine=1"
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition ${
                isMySubmissions ? 'bg-slate-800 text-emerald-400 font-semibold' : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              Bài nộp của tôi
            </Link>
          )}
          <NavLink to="/leaderboard" className={linkCls}>
            Bảng xếp hạng
          </NavLink>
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
              ĐT LVT
            </NavLink>
          )}
          {user && (
            <NavLink to={`/user/${user.username}`} className={linkCls}>
              About Me
            </NavLink>
          )}
          {user?.role === 'admin' && (
            <NavLink to="/admin" className={linkCls}>
              Quản trị
            </NavLink>
          )}
        </nav>

        {/* User profile / Auth */}
        <div className="ml-auto flex items-center gap-2 text-sm">
          {user ? (
            <div className="flex items-center gap-3">
              <Link
                to={`/user/${user.username}`}
                className="flex items-center gap-1.5 text-slate-300 hover:text-emerald-400 transition"
                title="Xem trang cá nhân & About Me"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-600/30 text-xs font-bold text-emerald-400 border border-emerald-500/30">
                  {user.username.slice(0, 2).toUpperCase()}
                </div>
                <span className="font-semibold">{user.username}</span>
                {user.role === 'admin' && (
                  <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[11px] font-mono text-amber-300 border border-amber-500/30">
                    admin
                  </span>
                )}
                {user.team_role === 'H/S đội tuyển LVT' && (
                  <span className="hidden sm:inline rounded bg-indigo-500/20 px-1.5 py-0.5 text-[11px] font-semibold text-indigo-300 border border-indigo-500/30">
                    ĐT LVT
                  </span>
                )}
              </Link>
              <button
                className="btn-secondary text-xs px-2.5 py-1"
                onClick={() => {
                  logout();
                  nav('/problems');
                }}
              >
                Đăng xuất
              </button>
            </div>
          ) : (
            <>
              <Link to="/login" className="btn-secondary">
                Đăng nhập
              </Link>
              <Link to="/register" className="btn-primary">
                Đăng ký
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
