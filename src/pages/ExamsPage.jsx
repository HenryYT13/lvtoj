import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { ErrorBox, Spinner } from '../components/ui';
import { EXAM_CATEGORIES, EXAM_YEARS, VIETNAM_PROVINCES_63 } from '../constants/provinces';

export default function ExamsPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  // Filter state
  const [keyword, setKeyword] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(searchParams.get('cat') || 'Tất cả');
  const [scope, setScope] = useState(searchParams.get('scope') || 'Tất cả');
  const [organizer, setOrganizer] = useState(searchParams.get('org') || 'Tất cả');
  const [year, setYear] = useState(searchParams.get('year') || 'Tất cả');
  const [hideCompleted, setHideCompleted] = useState(searchParams.get('hide_done') === '1');
  const [comparePoints, setComparePoints] = useState(false);

  // Data state
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const page = parseInt(searchParams.get('page') || '1', 10);

  const loadExams = () => {
    setLoading(true);
    setError(null);

    const params = new URLSearchParams();
    if (keyword.trim()) params.set('keyword', keyword.trim());
    if (category !== 'Tất cả') params.set('category', category);
    if (scope !== 'Tất cả') params.set('scope', scope);
    if (organizer !== 'Tất cả') params.set('organizer', organizer);
    if (year !== 'Tất cả') params.set('year', year);
    if (hideCompleted) params.set('hide_completed', 'true');
    params.set('page', String(page));
    params.set('page_size', '20');

    api(`/exams?${params.toString()}`)
      .then((res) => {
        setData(res);
      })
      .catch((err) => {
        setError(err);
      })
      .finally(() => {
        setLoading(false);
      });
  };

  useEffect(() => {
    loadExams();
  }, [page, user]);

  const handleFilterSubmit = (e) => {
    e?.preventDefault();
    const next = new URLSearchParams();
    if (keyword.trim()) next.set('q', keyword.trim());
    if (category !== 'Tất cả') next.set('cat', category);
    if (scope !== 'Tất cả') next.set('scope', scope);
    if (organizer !== 'Tất cả') next.set('org', organizer);
    if (year !== 'Tất cả') next.set('year', year);
    if (hideCompleted) next.set('hide_done', '1');
    next.set('page', '1');
    setSearchParams(next);
    setTimeout(loadExams, 10);
  };

  const handleResetFilter = () => {
    setKeyword('');
    setCategory('Tất cả');
    setScope('Tất cả');
    setOrganizer('Tất cả');
    setYear('Tất cả');
    setHideCompleted(false);
    setSearchParams(new URLSearchParams());
    setTimeout(loadExams, 10);
  };

  const goToPage = (p) => {
    const next = new URLSearchParams(searchParams);
    next.set('page', String(p));
    setSearchParams(next);
  };

  const allScopes = ['Tất cả', 'Toàn quốc', 'Quốc tế', ...VIETNAM_PROVINCES_63];

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-6 space-y-6">
      {/* Page Title */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-100 flex items-center gap-2">
            <span className="text-sky-400">📚</span> Đề thi
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Thư viện đề thi HSG THCS, Tuyển sinh 10 Chuyên, HSG THPT, Duyên hải & Quốc gia của 63 tỉnh thành
          </p>
        </div>

        {user?.role === 'admin' && (
          <Link
            to="/admin/exams/new"
            className="btn-primary text-xs px-3 py-1.5 flex items-center gap-1.5 font-semibold"
          >
            <span>+ Tạo đề thi mới</span>
          </Link>
        )}
      </div>

      <ErrorBox error={error} />

      {/* Filter Card (ClueOJ style) */}
      <form
        onSubmit={handleFilterSubmit}
        className="card border border-slate-700/80 bg-slate-900/90 p-4 shadow-xl space-y-4 rounded-lg"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Keyword */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Từ khóa</label>
            <input
              type="text"
              placeholder="Tìm theo tên đề, note..."
              className="input w-full text-xs py-1.5"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
            />
          </div>

          {/* Category */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Danh mục</label>
            <select
              className="input w-full text-xs py-1.5 bg-slate-950"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="Tất cả">Tất cả</option>
              {EXAM_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {/* Scope */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Phạm vi</label>
            <select
              className="input w-full text-xs py-1.5 bg-slate-950"
              value={scope}
              onChange={(e) => setScope(e.target.value)}
            >
              {allScopes.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {/* Organizer */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Nơi tổ chức</label>
            <select
              className="input w-full text-xs py-1.5 bg-slate-950"
              value={organizer}
              onChange={(e) => setOrganizer(e.target.value)}
            >
              <option value="Tất cả">Tất cả</option>
              {allScopes.filter((s) => s !== 'Tất cả').map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {/* Year */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Năm</label>
            <select
              className="input w-full text-xs py-1.5 bg-slate-950"
              value={year}
              onChange={(e) => setYear(e.target.value)}
            >
              <option value="Tất cả">Tất cả</option>
              {EXAM_YEARS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Buttons & Checkboxes row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-800">
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="btn-primary text-xs px-5 py-1.5 bg-sky-600 hover:bg-sky-500 font-bold border-none"
            >
              Lọc đề
            </button>
            <button
              type="button"
              className="btn-secondary text-xs px-4 py-1.5"
              onClick={handleResetFilter}
            >
              Xóa lọc
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={hideCompleted}
                onChange={(e) => {
                  setHideCompleted(e.target.checked);
                  setTimeout(handleFilterSubmit, 10);
                }}
                className="rounded border-slate-700 bg-slate-950 text-sky-500 focus:ring-0"
              />
              <span>Ẩn đề đã hoàn thành</span>
            </label>

            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={comparePoints}
                onChange={(e) => setComparePoints(e.target.checked)}
                className="rounded border-slate-700 bg-slate-950 text-sky-500 focus:ring-0"
              />
              <span>Đối chiếu mốc điểm</span>
            </label>
          </div>
        </div>
      </form>

      {/* Pagination Bar */}
      {data && (
        <div className="flex flex-wrap items-center justify-between text-xs text-slate-400">
          <div>
            Trang: <strong className="text-slate-200">{data.page}</strong> / {data.total_pages} (Tổng cộng{' '}
            <strong className="text-slate-200">{data.total}</strong> bộ đề thi)
          </div>

          {data.total_pages > 1 && (
            <div className="flex items-center gap-1 font-mono">
              <button
                disabled={data.page <= 1}
                onClick={() => goToPage(data.page - 1)}
                className="px-2.5 py-1 rounded border border-slate-700 bg-slate-900 disabled:opacity-40"
              >
                «
              </button>
              {Array.from({ length: Math.min(data.total_pages, 8) }, (_, idx) => idx + 1).map((p) => (
                <button
                  key={p}
                  onClick={() => goToPage(p)}
                  className={`px-2.5 py-1 rounded border text-xs font-bold ${
                    data.page === p
                      ? 'bg-sky-600 border-sky-500 text-white'
                      : 'border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {p}
                </button>
              ))}
              <button
                disabled={data.page >= data.total_pages}
                onClick={() => goToPage(data.page + 1)}
                className="px-2.5 py-1 rounded border border-slate-700 bg-slate-900 disabled:opacity-40"
              >
                »
              </button>
            </div>
          )}
        </div>
      )}

      {/* Exam Table (ClueOJ Theme) */}
      <div className="overflow-hidden rounded-lg border border-slate-800 bg-slate-950 shadow-xl">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="bg-[#122849] text-slate-200 border-b border-slate-700">
              <th className="py-3 px-5 font-bold text-xs uppercase tracking-wider">Đề thi</th>
              <th className="py-3 px-5 font-bold text-xs uppercase tracking-wider text-right w-64">
                Tiến độ của bạn
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {loading && (
              <tr>
                <td colSpan={2} className="py-12 text-center text-slate-400">
                  <Spinner />
                  <p className="mt-2 text-xs">Đang tải danh sách đề thi...</p>
                </td>
              </tr>
            )}

            {!loading && data?.items?.length === 0 && (
              <tr>
                <td colSpan={2} className="py-12 text-center text-slate-400">
                  <p className="text-base font-semibold">Chưa có đề thi nào phù hợp với bộ lọc.</p>
                  <button
                    onClick={handleResetFilter}
                    className="mt-2 text-xs text-sky-400 hover:underline"
                  >
                    Xóa bộ lọc để xem toàn bộ đề thi
                  </button>
                </td>
              </tr>
            )}

            {!loading &&
              data?.items?.map((exam) => (
                <tr
                  key={exam.id}
                  className="hover:bg-slate-900/60 transition group"
                >
                  {/* Left Column: Exam info */}
                  <td className="py-3.5 px-5">
                    <div>
                      <Link
                        to={`/exams/${exam.code}`}
                        className="text-base font-bold text-sky-400 hover:text-sky-300 hover:underline transition"
                      >
                        {exam.title}
                      </Link>

                      <div className="mt-1 text-xs text-slate-400 flex flex-wrap items-center gap-1.5 font-normal">
                        <span className="font-semibold text-slate-300">{exam.year}</span>
                        <span>·</span>
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[11px] text-slate-300 font-medium">
                          {exam.category}
                        </span>
                        <span>·</span>
                        <span>
                          Phạm vi: <strong className="text-slate-300 font-semibold">{exam.scope}</strong>
                        </span>
                      </div>

                      <div className="mt-0.5 text-xs text-slate-400 flex flex-wrap items-center gap-1.5">
                        {exam.exam_date && (
                          <>
                            <span>
                              Ngày thi: <strong className="text-slate-300">{exam.exam_date}</strong>
                            </span>
                            <span>·</span>
                          </>
                        )}
                        <span>
                          Tổ chức tại:{' '}
                          <strong className="text-slate-300">
                            {exam.organizer || exam.scope || 'Toàn quốc'}
                          </strong>
                        </span>
                        <span>·</span>
                        <span className="text-[11px] text-slate-400 font-mono">
                          ({exam.problem_count} bài tập)
                        </span>
                      </div>
                    </div>
                  </td>

                  {/* Right Column: User Progress */}
                  <td className="py-3.5 px-5 text-right align-middle">
                    <div className="flex flex-col items-end gap-1.5">
                      <div className="text-xs font-mono font-semibold text-slate-300">
                        {user ? (
                          <>
                            <span className={exam.user_score > 0 ? 'text-emerald-400 font-bold' : ''}>
                              {exam.user_score}
                            </span>
                            <span className="text-slate-400">/{exam.total_points}</span>
                            <span className="text-slate-400 mx-1">·</span>
                            <span
                              className={
                                exam.user_progress === 100
                                  ? 'text-emerald-400 font-bold'
                                  : exam.user_progress > 0
                                  ? 'text-sky-400'
                                  : 'text-slate-400'
                              }
                            >
                              {exam.user_progress.toFixed(1)}%
                            </span>
                          </>
                        ) : (
                          <span className="text-slate-400 text-[11px]">Đăng nhập để xem</span>
                        )}
                      </div>

                      {/* Horizontal Progress Bar */}
                      <div className="h-2 w-44 rounded-full bg-slate-800 overflow-hidden border border-slate-700/60">
                        <div
                          className={`h-full transition-all duration-300 ${
                            exam.user_progress === 100
                              ? 'bg-emerald-500'
                              : exam.user_progress > 0
                              ? 'bg-gradient-to-r from-sky-500 to-emerald-400'
                              : 'bg-transparent'
                          }`}
                          style={{ width: `${Math.min(100, Math.max(0, exam.user_progress))}%` }}
                        />
                      </div>
                    </div>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
