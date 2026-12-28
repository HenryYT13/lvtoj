import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { useLang } from '../i18n';
import { ErrorBox, Spinner, Tags } from '../components/ui';

const PAGE_SIZE = 20;

export default function ProblemsPage() {
  const { user } = useAuth();
  const { t, lang } = useLang();
  const nav = useNavigate();

  const [problems, setProblems] = useState(null);
  const [categories, setCategories] = useState([]);
  const [tags, setTags] = useState([]);
  const [error, setError] = useState(null);

  // Filters (DMOJ style)
  const [q, setQ] = useState('');
  const [selectedCat, setSelectedCat] = useState('Tất cả');
  const [selectedTag, setSelectedTag] = useState('');
  const [hideAc, setHideAc] = useState(false);
  const [showTags, setShowTags] = useState(false);
  const [minPoints, setMinPoints] = useState('');
  const [maxPoints, setMaxPoints] = useState('');

  // Pagination
  const [page, setPage] = useState(1);

  const loadData = () => {
    api('/problems')
      .then(setProblems)
      .catch(setError);
    api('/problems/categories')
      .then(setCategories)
      .catch(() => {});
    api('/problems/tags')
      .then(setTags)
      .catch(() => {});
  };

  useEffect(() => {
    loadData();
  }, [user]);

  // Client-side filtering for fast responsive UI
  const filtered = useMemo(() => {
    if (!problems) return [];
    return problems.filter((p) => {
      if (hideAc && p.solved) return false;
      if (selectedCat !== 'Tất cả' && p.category !== selectedCat) return false;
      if (selectedTag && !p.tags.split(',').map((t) => t.trim()).includes(selectedTag)) return false;

      const s = q.trim().toLowerCase();
      if (s && !p.code.toLowerCase().includes(s) && !p.title.toLowerCase().includes(s) && !(p.title_en || '').toLowerCase().includes(s)) return false;

      const pts = p.points !== undefined ? p.points : 100;
      if (minPoints !== '' && pts < Number(minPoints)) return false;
      if (maxPoints !== '' && pts > Number(maxPoints)) return false;

      return true;
    });
  }, [problems, hideAc, selectedCat, selectedTag, q, minPoints, maxPoints]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  // Featured problems (top solved problems)
  const featuredProblems = useMemo(() => {
    if (!problems) return [];
    return [...problems].sort((a, b) => b.solved_count - a.solved_count).slice(0, 5);
  }, [problems]);

  const pickRandom = async () => {
    try {
      const res = await api('/problems/random');
      if (res && res.id) {
        nav(`/problems/${res.id}`);
      }
    } catch (e) {
      setError(e);
    }
  };

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        {/* Left Column (3 cols): Problems Table */}
        <div className="lg:col-span-3 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl font-bold text-slate-100 tracking-tight">{t('prob_title')}</h1>
            <div className="flex items-center gap-2">
              <span className="rounded border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs font-semibold text-slate-300">
                {t('prob_total', { count: filtered.length })}
              </span>
            </div>
          </div>

          <ErrorBox error={error} />

          {/* Pagination bar (DMOJ style « 1 2 3 ») */}
          {totalPages > 1 && (
            <div className="flex items-center gap-1 text-xs">
              <button
                className="btn-secondary px-2.5 py-1 disabled:opacity-30"
                disabled={currentPage <= 1}
                onClick={() => setPage(1)}
              >
                «
              </button>
              <button
                className="btn-secondary px-2.5 py-1 disabled:opacity-30"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                ‹
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter((p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 2)
                .map((p, idx, arr) => {
                  const showEllipsis = idx > 0 && p - arr[idx - 1] > 1;
                  return (
                    <div key={p} className="flex items-center">
                      {showEllipsis && <span className="px-1 text-slate-500">...</span>}
                      <button
                        className={`rounded px-2.5 py-1 font-mono font-medium transition ${
                          p === currentPage
                            ? 'bg-emerald-600 text-white font-bold'
                            : 'bg-slate-900 border border-slate-800 text-slate-300 hover:bg-slate-800'
                        }`}
                        onClick={() => setPage(p)}
                      >
                        {p}
                      </button>
                    </div>
                  );
                })}
              <button
                className="btn-secondary px-2.5 py-1 disabled:opacity-30"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                ›
              </button>
              <button
                className="btn-secondary px-2.5 py-1 disabled:opacity-30"
                disabled={currentPage >= totalPages}
                onClick={() => setPage(totalPages)}
              >
                »
              </button>
            </div>
          )}

          {/* DMOJ Table */}
          <div className="card overflow-hidden border border-slate-800">
            <div className="overflow-x-auto">
              <table className="table-oj">
                <thead>
                  <tr className="bg-slate-900/90 text-slate-400">
                    <th className="w-10 text-center">✔</th>
                    <th className="w-24 sm:w-32 font-mono">{t('prob_col_id')}</th>
                    <th>{t('prob_col_name')}</th>
                    <th className="hidden md:table-cell">{t('prob_col_group')}</th>
                    <th className="text-right w-16 sm:w-20">{t('prob_col_points')}</th>
                    <th className="hidden sm:table-cell text-right w-24">% AC</th>
                    <th className="hidden sm:table-cell text-right w-20"># AC</th>
                    {showTags && <th className="hidden lg:table-cell">{t('prob_col_tags')}</th>}
                  </tr>
                </thead>
                <tbody>
                  {!problems && !error && (
                    <tr>
                      <td colSpan={showTags ? 8 : 7} className="py-12 text-center">
                        <Spinner className="h-6 w-6" />
                        <p className="mt-2 text-xs text-slate-500">{t('prob_loading')}</p>
                      </td>
                    </tr>
                  )}
                  {pageItems.map((p) => (
                    <tr key={p.id} className="transition hover:bg-slate-800/40 border-b border-slate-800/60">
                      {/* Solved Status */}
                      <td className="text-center font-bold text-sm">
                        {p.solved ? (
                          <span className="text-emerald-400" title={t('prob_tip_ac')}>
                            ✔
                          </span>
                        ) : p.attempted ? (
                          <span className="text-amber-400" title={t('prob_tip_attempted')}>
                            ➖
                          </span>
                        ) : (
                          <span className="text-slate-700">·</span>
                        )}
                      </td>

                      {/* Code / ID */}
                      <td className="font-mono text-xs font-semibold text-sky-400">
                        <Link to={`/problems/${p.id}`} className="hover:underline">
                          {p.code}
                        </Link>
                      </td>

                      {/* Title */}
                      <td>
                        <Link
                          to={`/problems/${p.id}`}
                          className="font-medium text-slate-100 hover:text-emerald-400 transition"
                        >
                          {lang === 'en' && p.title_en ? p.title_en : p.title}
                        </Link>
                      </td>

                      {/* Category (Nhóm / Đợt thi) */}
                      <td className="hidden md:table-cell text-xs text-slate-400">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-amber-500/10 text-amber-300 px-2 py-0.5 border border-amber-500/20 font-medium">
                            {p.category || 'HSG THPT'}
                          </span>
                          {p.year && (
                            <span className="rounded bg-emerald-500/10 text-emerald-300 px-1.5 py-0.5 border border-emerald-500/20 font-mono text-[11px] font-bold">
                              {p.year}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Points (Điểm) */}
                      <td className="text-right font-mono text-xs font-semibold text-slate-200">
                        {Number(p.points).toLocaleString('vi-VN', { maximumFractionDigits: 2 })}
                      </td>

                      {/* % AC */}
                      <td className="hidden sm:table-cell text-right font-mono text-xs text-slate-300">
                        <span
                          className={
                            p.ac_rate >= 50
                              ? 'text-emerald-400'
                              : p.ac_rate >= 20
                              ? 'text-amber-300'
                              : 'text-slate-400'
                          }
                        >
                          {p.ac_rate.toFixed(1)}%
                        </span>
                      </td>

                      {/* # AC */}
                      <td className="hidden sm:table-cell text-right font-mono text-xs text-slate-400">
                        <span className="font-semibold text-slate-300">{p.solved_count}</span>
                      </td>

                      {/* Tags */}
                      {showTags && (
                        <td className="hidden lg:table-cell">
                          <Tags tags={p.tags} />
                        </td>
                      )}
                    </tr>
                  ))}
                  {problems && !filtered.length && (
                    <tr>
                      <td colSpan={showTags ? 8 : 7} className="py-10 text-center text-slate-500">
                        {t('prob_empty')}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Column (1 col): DMOJ Search & Filter Sidebar */}
        <div className="space-y-5">
          <div className="card border border-slate-800 bg-slate-900/80 p-4 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
              <span className="text-emerald-400">🔍</span>
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">{t('prob_filter_title')}</h2>
            </div>

            {/* Keyword search */}
            <div>
              <input
                className="input text-xs"
                placeholder={t('prob_filter_placeholder')}
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
              />
            </div>

            {/* Checkboxes */}
            <div className="space-y-2 text-xs text-slate-300">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  className="rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-0"
                  checked={hideAc}
                  onChange={(e) => {
                    setHideAc(e.target.checked);
                    setPage(1);
                  }}
                />
                <span>{t('prob_hide_ac')}</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  className="rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-0"
                  checked={showTags}
                  onChange={(e) => setShowTags(e.target.checked)}
                />
                <span>{t('prob_show_tags')}</span>
              </label>
            </div>

            {/* Category dropdown */}
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-400">{t('prob_group_label')}</label>
              <select
                className="input text-xs"
                value={selectedCat}
                onChange={(e) => {
                  setSelectedCat(e.target.value);
                  setPage(1);
                }}
              >
                <option value="Tất cả">{t('common_all')}</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {/* Tag filter */}
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-400">{t('prob_tag_label')}</label>
              <select
                className="input text-xs"
                value={selectedTag}
                onChange={(e) => {
                  setSelectedTag(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">{t('prob_tag_all')}</option>
                {tags.map((tg) => (
                  <option key={tg} value={tg}>
                    {tg}
                  </option>
                ))}
              </select>
            </div>

            {/* Points range */}
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-400">{t('prob_points_range')}</label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  placeholder={t('prob_from')}
                  className="input text-xs w-1/2 font-mono"
                  value={minPoints}
                  onChange={(e) => {
                    setMinPoints(e.target.value);
                    setPage(1);
                  }}
                />
                <span className="text-slate-500">-</span>
                <input
                  type="number"
                  placeholder={t('prob_to')}
                  className="input text-xs w-1/2 font-mono"
                  value={maxPoints}
                  onChange={(e) => {
                    setMaxPoints(e.target.value);
                    setPage(1);
                  }}
                />
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex items-center gap-2 pt-2 border-t border-slate-800">
              <button
                className="btn-primary flex-1 text-xs py-1.5"
                onClick={() => {
                  setPage(1);
                }}
              >
                {t('prob_search_btn')}
              </button>
              <button
                className="btn-secondary flex-1 text-xs py-1.5"
                onClick={pickRandom}
              >
                {t('prob_random_btn')}
              </button>
            </div>
          </div>

          {/* Featured Problems Card */}
          <div className="card border border-slate-800 bg-slate-900/80 p-4 space-y-3">
            <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
              <span className="text-amber-400">🔥</span>
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-200">{t('prob_featured_title')}</h2>
            </div>
            <div className="space-y-2 text-xs">
              {featuredProblems.map((p) => (
                <div key={p.id} className="flex items-center justify-between group">
                  <Link
                    to={`/problems/${p.id}`}
                    className="font-medium text-slate-300 group-hover:text-emerald-400 transition truncate max-w-[180px]"
                  >
                    {lang === 'en' && p.title_en ? p.title_en : p.title}
                  </Link>
                  <span className="font-mono text-[11px] text-slate-500 bg-slate-800 px-1.5 py-0.5 rounded">
                    {p.solved_count} AC
                  </span>
                </div>
              ))}
              {!featuredProblems.length && (
                <p className="text-slate-500 text-xs">{t('prob_featured_empty')}</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
