import { useEffect, useState } from 'react';
import { api } from '../api';
import { useLang } from '../i18n';
import { appConfirm } from './AppDialog';
import { ErrorBox, Markdown, Spinner, fmtTime } from './ui';

function StatementStatusPill({ status }) {
  const s = String(status || 'UNVERIFIED').toUpperCase();
  const cls =
    s === 'VERIFIED'
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
      : s === 'REPAIRED'
        ? 'bg-sky-500/15 text-sky-300 border-sky-500/40'
        : s === 'INVALID'
          ? 'bg-rose-500/15 text-rose-300 border-rose-500/40'
          : 'bg-amber-500/15 text-amber-300 border-amber-500/40';
  return <span className={`rounded-full border px-2 py-0.5 text-[11px] font-bold font-mono ${cls}`}>{s}</span>;
}

function UnifiedDiffView({ lines }) {
  if (!lines || !lines.length) return null;
  return (
    <pre className="max-h-72 overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-[11px] leading-relaxed">
      {lines.map((ln, idx) => {
        const cls = ln.startsWith('+++') || ln.startsWith('---')
          ? 'text-slate-400 font-semibold'
          : ln.startsWith('@@')
            ? 'text-sky-400'
            : ln.startsWith('+')
              ? 'text-emerald-300 bg-emerald-950/40 block'
              : ln.startsWith('-')
                ? 'text-rose-300 bg-rose-950/40 block'
                : 'text-slate-400';
        return (
          <div key={idx} className={cls}>
            {ln}
          </div>
        );
      })}
    </pre>
  );
}

export default function AdminStatementIntegrity() {
  const { t } = useLang();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [error, setError] = useState(null);
  const [msg, setMsg] = useState('');

  // Problem statement detail / preview modal
  const [detailData, setDetailData] = useState(null);
  const [viewMode, setViewMode] = useState('diff'); // 'diff' | 'rendered'
  const [approveContest, setApproveContest] = useState(false);

  const loadOverview = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api('/admin/test-integrity/statements/overview');
      setOverview(data);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const handleToggleAutoStmt = async () => {
    if (!overview) return;
    setBusyId('auto_toggle');
    setError(null);
    setMsg('');
    try {
      const next = !overview.auto_statement_validation;
      const res = await api('/admin/test-integrity/statements/settings', {
        method: 'PUT',
        body: { auto_statement_validation: next },
      });
      setMsg(
        next
          ? t('admin_auto_stmt_enabled_msg', { queued: res.queued_problems ?? 0 })
          : t('admin_auto_stmt_disabled_msg')
      );
      await loadOverview();
    } catch (e) {
      setError(e);
    } finally {
      setBusyId(null);
    }
  };

  const handleValidateAll = async () => {
    setBusyId('validate_all');
    setError(null);
    setMsg('');
    try {
      const res = await api('/admin/test-integrity/statements/validate-all?force=true&synchronous=true', {
        method: 'POST',
      });
      setMsg(t('si_validated_all_msg', { completed: res.completed ?? res.queued_jobs ?? 0 }));
      await loadOverview();
    } catch (e) {
      setError(e);
    } finally {
      setBusyId(null);
    }
  };

  const handleBulkApplySafe = async () => {
    const ok = await appConfirm(t('si_bulk_apply_confirm'), t('si_bulk_apply_safe'));
    if (!ok) return;
    setBusyId('bulk_apply');
    setError(null);
    setMsg('');
    try {
      const res = await api('/admin/test-integrity/statements/bulk-apply-safe', { method: 'POST' });
      setMsg(
        t('si_bulk_applied_msg', {
          repairs: res.applied_repairs ?? 0,
          problems: res.problems_updated ?? 0,
          contests: res.skipped_contests ?? 0,
        })
      );
      await loadOverview();
    } catch (e) {
      setError(e);
    } finally {
      setBusyId(null);
    }
  };

  const handleValidateProblem = async (prob) => {
    setBusyId(`val-${prob.id}`);
    setError(null);
    setMsg('');
    try {
      const res = await api(`/admin/test-integrity/statements/problems/${prob.id}/validate`, {
        method: 'POST',
        body: { auto_repair: false, force: true, synchronous: true },
      });
      setMsg(t('ti_validate_done', { code: prob.code, status: res.result?.status || res.status || 'DONE' }));
      await loadOverview();
      if (detailData?.problem?.id === prob.id) {
        await openDetail(prob.id);
      }
    } catch (e) {
      setError(e);
    } finally {
      setBusyId(null);
    }
  };

  const openDetail = async (probId) => {
    setBusyId(`det-${probId}`);
    setError(null);
    setApproveContest(false);
    try {
      const data = await api(`/admin/test-integrity/statements/problems/${probId}`);
      setDetailData(data);
    } catch (e) {
      setError(e);
    } finally {
      setBusyId(null);
    }
  };

  const handleApplyFinding = async (probId, findingIds = null, approveSemantic = false) => {
    setBusyId(`apply-${probId}`);
    setError(null);
    setMsg('');
    try {
      const res = await api(`/admin/test-integrity/statements/problems/${probId}/apply`, {
        method: 'POST',
        body: {
          finding_ids: findingIds,
          approve_contest_changes: approveContest,
          approve_semantic_changes: approveSemantic,
        },
      });
      setMsg(t('si_apply_success', { count: res.applied_count ?? 0 }));
      await openDetail(probId);
      await loadOverview();
    } catch (e) {
      setError(e);
    } finally {
      setBusyId(null);
    }
  };

  const handleDismissFinding = async (probId, findingId) => {
    setBusyId(`dis-${findingId}`);
    setError(null);
    setMsg('');
    try {
      await api(`/admin/test-integrity/statements/problems/${probId}/findings/${findingId}/dismiss`, {
        method: 'POST',
      });
      setMsg(t('si_dismiss_success'));
      await openDetail(probId);
      await loadOverview();
    } catch (e) {
      setError(e);
    } finally {
      setBusyId(null);
    }
  };

  const handleRestoreRevision = async (probId, revisionId) => {
    const ok = await appConfirm(t('si_restore_confirm', { id: revisionId }), t('si_restore_title'), {
      isDanger: true,
    });
    if (!ok) return;
    setBusyId(`rb-${revisionId}`);
    setError(null);
    setMsg('');
    try {
      const res = await api(`/admin/test-integrity/statements/problems/${probId}/rollback`, {
        method: 'POST',
        body: { revision_id: revisionId },
      });
      setMsg(t('si_restore_success', { id: res.revision_id }));
      await openDetail(probId);
      await loadOverview();
    } catch (e) {
      setError(e);
    } finally {
      setBusyId(null);
    }
  };

  const totals = overview?.totals || {};
  const errorCategories = Object.entries(overview?.error_categories || {}).sort((a, b) => b[1] - a[1]);
  const filteredProblems = (overview?.problems || []).filter((p) => {
    if (statusFilter !== 'ALL' && p.statement_integrity_status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (p.code || '').toLowerCase().includes(q) || (p.title || '').toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-100">{t('si_title')}</h2>
          <p className="text-xs text-slate-400 mt-0.5">{t('si_subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busyId === 'validate_all'}
            onClick={handleValidateAll}
            className="btn-primary text-xs px-3 py-1.5"
          >
            {busyId === 'validate_all' ? <Spinner /> : t('si_validate_all')}
          </button>
          <button
            type="button"
            disabled={busyId === 'bulk_apply' || !(totals.safe_repairs_available > 0)}
            onClick={handleBulkApplySafe}
            className="btn-secondary text-xs px-3 py-1.5 border-sky-500/40 text-sky-300 hover:bg-sky-950/40 disabled:opacity-40"
          >
            {busyId === 'bulk_apply' ? <Spinner /> : `${t('si_bulk_apply_safe')} (${totals.safe_repairs_available ?? 0})`}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={loadOverview}
            className="btn-secondary text-xs px-3 py-1.5"
          >
            {loading ? t('admin_settings_checking') : t('ti_refresh')}
          </button>
        </div>
      </div>

      <ErrorBox error={error} />
      {msg && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/30 px-4 py-2.5 text-xs font-medium text-emerald-300 flex items-center justify-between">
          <span>{msg}</span>
          <button type="button" onClick={() => setMsg('')} className="text-slate-400 hover:text-white">✕</button>
        </div>
      )}

      {/* Global Auto Statement Validation Toggle Strip */}
      {overview && (
        <div className="card p-4 border border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-0.5 max-w-2xl">
            <div className="text-sm font-bold text-slate-100">{t('admin_auto_stmt_label')}</div>
            <p className="text-xs text-slate-400">{t('admin_auto_stmt_desc')}</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={Boolean(overview.auto_statement_validation)}
            aria-label={t('admin_auto_stmt_label')}
            disabled={busyId === 'auto_toggle'}
            onClick={handleToggleAutoStmt}
            className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
              overview.auto_statement_validation ? 'bg-sky-500' : 'bg-slate-700'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow transition ${
                overview.auto_statement_validation ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      )}

      {/* KPI Grid */}
      {loading && !overview ? (
        <div className="card p-6 border border-slate-800 flex items-center gap-2 text-xs text-slate-400">
          <Spinner />
          <span>{t('admin_settings_loading')}</span>
        </div>
      ) : overview ? (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            <div className="card p-3 border border-slate-800">
              <div className="text-[10px] uppercase text-slate-500 font-semibold">{t('si_kpi_scanned')}</div>
              <div className="text-lg font-mono font-bold text-slate-100 mt-0.5">{totals.total_problems ?? 0}</div>
            </div>
            <div className="card p-3 border border-emerald-500/30 bg-emerald-950/15">
              <div className="text-[10px] uppercase text-emerald-400/80 font-semibold">{t('si_kpi_verified')}</div>
              <div className="text-lg font-mono font-bold text-emerald-300 mt-0.5">{totals.verified ?? 0}</div>
            </div>
            <div className="card p-3 border border-sky-500/30 bg-sky-950/15">
              <div className="text-[10px] uppercase text-sky-400/80 font-semibold">{t('si_kpi_repaired')}</div>
              <div className="text-lg font-mono font-bold text-sky-300 mt-0.5">{totals.repaired ?? 0}</div>
            </div>
            <div className="card p-3 border border-amber-500/30 bg-amber-950/15">
              <div className="text-[10px] uppercase text-amber-400/80 font-semibold">{t('si_kpi_needs_review')}</div>
              <div className="text-lg font-mono font-bold text-amber-300 mt-0.5">{totals.needs_review ?? 0}</div>
            </div>
            <div className="card p-3 border border-rose-500/30 bg-rose-950/15">
              <div className="text-[10px] uppercase text-rose-400/80 font-semibold">{t('si_kpi_invalid')}</div>
              <div className="text-lg font-mono font-bold text-rose-300 mt-0.5">{totals.invalid ?? 0}</div>
            </div>
            <div className="card p-3 border border-slate-800">
              <div className="text-[10px] uppercase text-slate-500 font-semibold">{t('ti_kpi_pending_jobs')}</div>
              <div className="text-lg font-mono font-bold text-slate-200 mt-0.5">{totals.pending_jobs ?? 0}</div>
            </div>
            <div className="card p-3 border border-slate-800">
              <div className="text-[10px] uppercase text-slate-500 font-semibold">{t('si_kpi_safe_ready')}</div>
              <div className="text-lg font-mono font-bold text-sky-300 mt-0.5">{totals.safe_repairs_available ?? 0}</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <div>
              {t('ti_kpi_last_audit')}:{' '}
              <strong className="font-mono text-slate-200">
                {overview.last_audit_at ? fmtTime(overview.last_audit_at) : t('ti_never')}
              </strong>
              <span className="ml-3 text-[11px] font-mono text-slate-500">renderer: {overview.renderer_version}</span>
            </div>
            {errorCategories.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-400">{t('si_error_cats_title')}</span>
                {errorCategories.map(([cat, count]) => (
                  <span
                    key={cat}
                    className="rounded border border-amber-500/30 bg-amber-950/30 px-2 py-0.5 font-mono text-[10px] text-amber-300"
                  >
                    {cat}: {count}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Filter & Search Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {[
                { key: 'ALL', label: t('ti_filter_all') },
                { key: 'INVALID', label: t('ti_filter_invalid') },
                { key: 'NEEDS_REVIEW', label: t('si_filter_needs_review') },
                { key: 'REPAIRED', label: t('si_filter_repaired') },
                { key: 'VERIFIED', label: t('ti_filter_verified') },
                { key: 'UNVERIFIED', label: t('ti_filter_unverified') },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setStatusFilter(opt.key)}
                  className={`rounded-md px-2.5 py-1 font-semibold transition ${
                    statusFilter === opt.key
                      ? 'bg-sky-600 text-white'
                      : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <input
              type="text"
              className="input text-xs py-1.5 w-full sm:w-64"
              placeholder={t('ti_search_ph')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {/* Problems Table */}
          <div className="card border border-slate-800 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 bg-slate-900/70 text-[11px] uppercase text-slate-400">
                <tr>
                  <th className="px-3 py-2.5">{t('ti_col_problem')}</th>
                  <th className="px-3 py-2.5">{t('ti_col_status')}</th>
                  <th className="px-3 py-2.5">{t('ti_col_impact')}</th>
                  <th className="px-3 py-2.5 text-right">{t('ti_col_actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredProblems.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-900/40">
                    <td className="px-3 py-2.5">
                      <div className="font-mono font-bold text-sky-400">{p.code}</div>
                      <div className="text-slate-300 truncate max-w-xs">{p.title}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <StatementStatusPill status={p.statement_integrity_status} />
                      {p.statement_last_validated_at && (
                        <div className="text-[10px] text-slate-500 mt-0.5 font-mono">
                          {fmtTime(p.statement_last_validated_at)}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 space-x-1.5">
                      {p.proposed_repairs > 0 && (
                        <span className="rounded border border-sky-500/40 bg-sky-950/40 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300">
                          ✨ {p.proposed_repairs}
                        </span>
                      )}
                      {p.open_findings > 0 && (
                        <span className="rounded border border-amber-500/40 bg-amber-950/40 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                          ⚠️ {p.open_findings}
                        </span>
                      )}
                      {p.affected_contests?.length > 0 && (
                        <span className="rounded border border-purple-500/40 bg-purple-950/40 px-1.5 py-0.5 text-[10px] font-semibold text-purple-300">
                          🏆 {t('ti_contests_count', { count: p.affected_contests.length })}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={busyId === `val-${p.id}`}
                          onClick={() => handleValidateProblem(p)}
                          className="btn-secondary text-[11px] px-2.5 py-1"
                        >
                          {busyId === `val-${p.id}` ? <Spinner /> : t('si_btn_validate')}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === `det-${p.id}`}
                          onClick={() => openDetail(p.id)}
                          className="btn-secondary text-[11px] px-2.5 py-1 border-sky-500/40 text-sky-300"
                        >
                          {t('si_btn_preview_diff')}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}

      {/* Detail / Preview Diff / Before-After Modal */}
      {detailData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4 overflow-y-auto">
          <div className="card w-full max-w-5xl max-h-[92vh] overflow-y-auto border border-sky-500/40 bg-slate-950 p-5 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-100">
                  {t('si_preview_modal_title', {
                    code: detailData.problem.code,
                    title: detailData.problem.title,
                  })}
                </h3>
                <div className="mt-1 flex items-center gap-2">
                  <StatementStatusPill status={detailData.problem.statement_integrity_status} />
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailData(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                ✕
              </button>
            </div>

            {detailData.requires_contest_approval && (
              <div className="rounded-lg border border-purple-500/40 bg-purple-950/25 p-3 text-xs text-purple-200 space-y-2">
                <div>{t('ti_contest_warning')}</div>
                <label className="flex items-center gap-2 cursor-pointer font-semibold">
                  <input
                    type="checkbox"
                    checked={approveContest}
                    onChange={(e) => setApproveContest(e.target.checked)}
                    className="rounded border-purple-500"
                  />
                  <span>{t('ti_contest_approve_cb')}</span>
                </label>
              </div>
            )}

            {/* Findings & Diff/Preview Switcher */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => setViewMode('diff')}
                  className={`rounded-md px-3 py-1 font-semibold ${
                    viewMode === 'diff' ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {t('si_tab_diff')}
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('rendered')}
                  className={`rounded-md px-3 py-1 font-semibold ${
                    viewMode === 'rendered' ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {t('si_tab_rendered')}
                </button>
              </div>
              <button
                type="button"
                disabled={busyId === `val-${detailData.problem.id}`}
                onClick={() => handleValidateProblem(detailData.problem)}
                className="btn-secondary text-xs px-2.5 py-1"
              >
                {t('si_btn_validate')}
              </button>
            </div>

            {!detailData.findings?.length ? (
              <p className="text-xs text-slate-400 py-3">{t('si_no_findings')}</p>
            ) : (
              <div className="space-y-4">
                {detailData.findings.map((f) => {
                  const isOpen = ['proposed', 'staged_contest', 'none'].includes(f.repair_state);
                  const canApply = isOpen && Boolean(f.proposed_content) && f.proposed_content !== f.original_content;
                  const langOverride = f.field === 'statement_md_en' ? 'en' : 'vi';
                  return (
                    <div key={f.id} className="rounded-xl border border-slate-800 bg-slate-900/50 p-3.5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-sky-300">{f.field}</span>
                          <StatementStatusPill status={f.status} />
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                              f.change_classification === 'semantic_risk'
                                ? 'border-rose-500/40 bg-rose-950/30 text-rose-300'
                                : 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300'
                            }`}
                          >
                            {f.change_classification === 'semantic_risk'
                              ? t('si_semantic_risk')
                              : t('si_presentation_only')}
                          </span>
                          <span className="text-[11px] font-mono text-slate-400">state: {f.repair_state}</span>
                        </div>
                        {isOpen && (
                          <div className="flex items-center gap-1.5">
                            {canApply && (
                              <button
                                type="button"
                                disabled={
                                  busyId === `apply-${detailData.problem.id}` ||
                                  (detailData.requires_contest_approval && !approveContest)
                                }
                                onClick={() =>
                                  handleApplyFinding(
                                    detailData.problem.id,
                                    [f.id],
                                    f.change_classification === 'semantic_risk'
                                  )
                                }
                                className="btn-primary text-[11px] px-2.5 py-1 disabled:opacity-40"
                              >
                                {t('si_btn_apply')}
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={busyId === `dis-${f.id}`}
                              onClick={() => handleDismissFinding(detailData.problem.id, f.id)}
                              className="btn-secondary text-[11px] px-2.5 py-1"
                            >
                              {t('si_btn_dismiss')}
                            </button>
                          </div>
                        )}
                      </div>

                      {f.error_categories?.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {f.error_categories.map((cat) => (
                            <span
                              key={cat}
                              className="rounded border border-amber-500/30 bg-amber-950/30 px-2 py-0.5 font-mono text-[10px] text-amber-300"
                            >
                              {cat}
                            </span>
                          ))}
                        </div>
                      )}

                      {viewMode === 'diff' ? (
                        <UnifiedDiffView lines={f.diff} />
                      ) : (
                        <div className="grid gap-3 md:grid-cols-2">
                          <div className="rounded-lg border border-rose-500/30 bg-slate-950 p-3 space-y-1.5">
                            <div className="text-[11px] font-bold text-rose-300">{t('si_before_label')}</div>
                            <div className="max-h-72 overflow-y-auto text-xs">
                              <Markdown raw langOverride={langOverride}>{f.original_content || ''}</Markdown>
                            </div>
                          </div>
                          <div className="rounded-lg border border-emerald-500/30 bg-slate-950 p-3 space-y-1.5">
                            <div className="text-[11px] font-bold text-emerald-300">{t('si_after_label')}</div>
                            <div className="max-h-72 overflow-y-auto text-xs">
                              <Markdown raw langOverride={langOverride}>{f.proposed_content || f.original_content || ''}</Markdown>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Repair History & Restore */}
            <div className="border-t border-slate-800 pt-3 space-y-2 text-xs">
              <div className="font-bold text-slate-200">
                {t('si_history_title', { count: detailData.revisions?.length || 0 })}
              </div>
              {!detailData.revisions?.length ? (
                <p className="text-slate-500">{t('si_no_history')}</p>
              ) : (
                <div className="space-y-2">
                  {detailData.revisions.map((r) => (
                    <div
                      key={r.id}
                      className="rounded-lg border border-slate-800 bg-slate-900/60 p-3 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-mono text-[11px]">
                          <span className="text-sky-400 font-bold">#{r.id}</span> · {r.field} ·{' '}
                          <span className="text-slate-400">{r.created_at ? fmtTime(r.created_at) : ''}</span>
                        </div>
                        {r.rolled_back_at ? (
                          <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-400">
                            {t('ti_rolled_back_badge')}
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={busyId === `rb-${r.id}`}
                            onClick={() => handleRestoreRevision(detailData.problem.id, r.id)}
                            className="btn-danger text-[11px] px-2.5 py-1"
                          >
                            {t('si_btn_restore')}
                          </button>
                        )}
                      </div>
                      {r.diff?.length > 0 && (
                        <details>
                          <summary className="cursor-pointer text-[11px] text-slate-400 hover:text-slate-200">
                            {t('si_tab_diff')}
                          </summary>
                          <div className="mt-1.5">
                            <UnifiedDiffView lines={r.diff} />
                          </div>
                        </details>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
