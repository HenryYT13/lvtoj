import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { useLang } from '../i18n';
import { ErrorBox, Spinner } from '../components/ui';

export default function ExamDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { t } = useLang();
  const nav = useNavigate();

  const [exam, setExam] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadExam = () => {
    setLoading(true);
    setError(null);
    api(`/exams/${id}`)
      .then(setExam)
      .catch(setError)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadExam();
  }, [id, user]);

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 text-center text-slate-400">
        <Spinner />
        <p className="mt-3 text-sm">{t('common_loading')}</p>
      </div>
    );
  }

  if (error || !exam) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 space-y-4">
        <Link to="/exams" className="text-xs text-sky-400 hover:underline">
          {t('exam_back')}
        </Link>
        <ErrorBox error={error || t('exam_not_found')} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1300px] px-4 py-6 space-y-6">
      {/* Top back navigation */}
      <div>
        <Link
          to="/exams"
          className="text-xs text-sky-400 hover:text-sky-300 hover:underline flex items-center gap-1 font-semibold"
        >
          <span>{t('exam_back')}</span>
        </Link>
      </div>

      {/* Header card */}
      <div className="card border border-slate-700/80 bg-slate-900/90 p-6 rounded-lg shadow-xl space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-slate-100 flex items-center gap-2">
            <span>{exam.title}</span>
            {!exam.is_public && (
              <span className="rounded bg-rose-500/20 text-rose-400 px-2 py-0.5 text-xs font-mono border border-rose-500/40">
                {t('exam_private')}
              </span>
            )}
          </h1>

          {user?.role === 'admin' && (
            <Link
              to={`/admin/exams/${exam.id}`}
              className="btn-secondary text-xs px-3 py-1.5 flex items-center gap-1 font-semibold"
            >
              <span>{t('exam_edit_btn')}</span>
            </Link>
          )}
        </div>

        {/* Metadata */}
        <div className="text-xs text-slate-300 flex flex-wrap items-center gap-2 pt-1 border-t border-slate-800">
          <span>
            {t('exam_meta_year')} <strong className="text-slate-100">{exam.year}</strong>
          </span>
          <span>·</span>
          <span>
            {t('exam_meta_cat')} <strong className="text-slate-100">{exam.category}</strong>
          </span>
          {exam.exam_date && (
            <>
              <span>·</span>
              <span>
                {t('exam_meta_date')} <strong className="text-slate-100">{exam.exam_date}</strong>
              </span>
            </>
          )}
          <span>·</span>
          <span>
            {t('exam_meta_org')}{' '}
            <strong className="text-slate-100">{exam.organizer || exam.scope || t('exam_meta_national')}</strong>
          </span>
          <span>·</span>
          <span>
            {t('exam_meta_scope')} <strong className="text-slate-100">{exam.scope}</strong>
          </span>
        </div>

        {exam.description && (
          <p className="text-xs text-slate-400 pt-2 border-t border-slate-800/60 leading-relaxed">
            {exam.description}
          </p>
        )}

        {/* Overall progress bar */}
        <div className="bg-slate-950/80 p-3.5 rounded border border-slate-800 flex flex-wrap items-center justify-between gap-4 mt-2">
          <div className="text-xs font-semibold text-slate-300">
            {t('exam_overall_progress')}
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-mono font-bold text-slate-200">
              {exam.user_score} / {exam.total_points} {t('exam_points_unit')} ({exam.user_progress.toFixed(1)}%)
            </span>
            <div className="h-2.5 w-48 rounded-full bg-slate-800 overflow-hidden border border-slate-700/60">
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
        </div>
      </div>

      {/* Problems Table (Image 6 style) */}
      <div className="overflow-hidden rounded-lg border border-slate-800 bg-slate-950 shadow-xl">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="bg-[#122849] text-slate-200 border-b border-slate-700">
              <th className="py-3 px-5 font-bold text-xs uppercase tracking-wider w-44">{t('exam_col_code')}</th>
              <th className="py-3 px-5 font-bold text-xs uppercase tracking-wider">{t('exam_col_prob_name')}</th>
              <th className="py-3 px-5 font-bold text-xs uppercase tracking-wider text-right w-64">
                {t('exam_col_progress')}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 font-medium">
            {exam.problems.length === 0 ? (
              <tr>
                <td colSpan={3} className="py-8 text-center text-slate-400 text-xs">
                  {t('exam_no_problems')}
                </td>
              </tr>
            ) : (
              exam.problems.map((prob) => {
                const isCompleted = prob.user_progress === 100;
                return (
                  <tr
                    key={prob.problem_id}
                    className="hover:bg-slate-900/60 transition group cursor-pointer"
                    onClick={() => nav(`/problems/${prob.code}?exam=${exam.id}`)}
                  >
                    {/* Problem Code */}
                    <td className="py-3.5 px-5 font-mono text-xs font-bold text-sky-400">
                      <Link
                        to={`/problems/${prob.code}?exam=${exam.id}`}
                        className="hover:underline flex items-center gap-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {isCompleted && <span className="text-emerald-400 font-sans">✓</span>}
                        <span>{prob.code}</span>
                      </Link>
                    </td>

                    {/* Problem Title */}
                    <td className="py-3.5 px-5 text-slate-200">
                      <Link
                        to={`/problems/${prob.code}?exam=${exam.id}`}
                        className="hover:text-sky-300 hover:underline font-semibold"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {prob.title}
                      </Link>
                    </td>

                    {/* Progress Bar */}
                    <td className="py-3.5 px-5 text-right align-middle">
                      <div className="flex flex-col items-end gap-1.5">
                        <div className="text-xs font-mono font-semibold text-slate-300">
                          {user ? (
                            <>
                              <span className={prob.user_score > 0 ? 'text-emerald-400 font-bold' : ''}>
                                {prob.user_score}
                              </span>
                              <span className="text-slate-400">/{prob.points}</span>
                              <span className="text-slate-400 mx-1">·</span>
                              <span
                                className={
                                  isCompleted
                                    ? 'text-emerald-400 font-bold'
                                    : prob.user_progress > 0
                                    ? 'text-sky-400'
                                    : 'text-slate-400'
                                }
                              >
                                {prob.user_progress.toFixed(1)}%
                              </span>
                            </>
                          ) : (
                            <span className="text-slate-400 text-[11px]">—</span>
                          )}
                        </div>

                        <div className="h-2 w-44 rounded-full bg-slate-800 overflow-hidden border border-slate-700/60">
                          <div
                            className={`h-full transition-all duration-300 ${
                              isCompleted
                                ? 'bg-emerald-500'
                                : prob.user_progress > 0
                                ? 'bg-gradient-to-r from-sky-500 to-emerald-400'
                                : 'bg-transparent'
                            }`}
                            style={{ width: `${Math.min(100, Math.max(0, prob.user_progress))}%` }}
                          />
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
