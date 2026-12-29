import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useLang } from '../i18n';
import { appConfirm } from './AppDialog';
import { ErrorBox, Spinner, fmtTime } from './ui';
import AdminStatementIntegrity from './AdminStatementIntegrity';

function StatusPill({ status }) {
  const s = String(status || 'UNVERIFIED').toUpperCase();
  const cls =
    s === 'VERIFIED'
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
      : s === 'INVALID'
        ? 'bg-rose-500/15 text-rose-300 border-rose-500/40'
        : 'bg-amber-500/15 text-amber-300 border-amber-500/40';
  return <span className={`rounded-full border px-2 py-0.5 text-[11px] font-bold font-mono ${cls}`}>{s}</span>;
}

function IssueLabel({ issueType, t }) {
  const key = `ti_issue_${issueType || 'wrong_output'}`;
  const label = t(key);
  return <span>{label === key ? issueType : label}</span>;
}

function RepairStatePill({ state, t }) {
  const key = `ti_state_${state || 'none'}`;
  const label = t(key);
  const cls =
    state === 'applied'
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
      : state === 'staged_contest'
        ? 'bg-purple-500/15 text-purple-300 border-purple-500/40'
        : state === 'quarantined'
          ? 'bg-orange-500/15 text-orange-300 border-orange-500/40'
          : state === 'rolled_back'
            ? 'bg-slate-700/60 text-slate-300 border-slate-600'
            : 'bg-sky-500/15 text-sky-300 border-sky-500/40';
  return <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${cls}`}>{label === key ? state : label}</span>;
}

export default function AdminTestIntegrity() {
  const { t } = useLang();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeSection = searchParams.get('section') === 'statements' ? 'statements' : 'tests';
  const [overview, setOverview] = useState(null);
  const [incompleteAudit, setIncompleteAudit] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [subTab, setSubTab] = useState('problems');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [error, setError] = useState(null);
  const [msg, setMsg] = useState('');

  // Preview repairs modal state
  const [previewData, setPreviewData] = useState(null);
  const [approveContest, setApproveContest] = useState(false);

  // Problem history & config modal state
  const [detailData, setDetailData] = useState(null);
  const [cfgDraft, setCfgDraft] = useState(null);
  const [savingCfg, setSavingCfg] = useState(false);

  const loadOverview = async () => {
    setLoading(true);
    setError(null);
    try {
      const [data, inc] = await Promise.all([
        api('/admin/test-integrity/overview'),
        api('/admin/test-integrity/testgen/audit-incomplete').catch(() => null),
      ]);
      setOverview(data);
      setIncompleteAudit(inc);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  };

  const handleQueueIncomplete = async () => {
    setBusyId('queue_incomplete');
    setError(null);
    setMsg('');
    try {
      const res = await api('/admin/test-integrity/testgen/queue-incomplete', { method: 'POST' });
      setMsg(t('tg_audit_queued_msg', { count: res.queued_count ?? 0 }));
      await loadOverview();
    } catch (e) {
      setError(e);
    } finally {
      setBusyId(null);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const handleToggleAutoVal = async () => {
    if (!overview) return;
    setBusyId('auto_toggle');
    setError(null);
    setMsg('');
    try {
      const next = !overview.auto_test_validation;
      const res = await api('/admin/test-integrity/settings', {
        method: 'PUT',
        body: { auto_test_validation: next },
      });
      setMsg(
        next
          ? t('admin_auto_val_enabled_msg', { queued: res.queued_unverified_problems ?? 0 })
          : t('admin_auto_val_disabled_msg')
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
      const res = await api('/admin/test-integrity/validate-all', { method: 'POST' });
      setMsg(t('ti_queued_all_msg', { count: res.queued_jobs ?? 0 }));
      await loadOverview();
    } catch (e) {
      setError(e);
    } finally {
      setBusyId(null);
    }
  };

  const handleValidateProblem = async (prob, synchronous = true) => {
    setBusyId(`val-${prob.id}`);
    setError(null);
    setMsg('');
    try {
      const res = await api(`/admin/test-integrity/problems/${prob.id}/validate`, {
        method: 'POST',
        body: { auto_repair: false, force: true, synchronous },
      });
      if (res.status === 'completed') {
        setMsg(t('ti_validate_done', { code: prob.code, status: res.result?.summary?.status || 'DONE' }));
      } else {
        setMsg(t('ti_validate_queued', { code: prob.code }));
      }
      await loadOverview();
      if (detailData?.problem?.id === prob.id) {
        await openProblemDetail(prob.id);
      }
    } catch (e) {
      setError(e);
    } finally {
      setBusyId(null);
    }
  };

  const openPreviewRepairs = async (prob) => {
    setBusyId(`prev-${prob.id}`);
    setError(null);
    setApproveContest(false);
    try {
      const res = await api(`/admin/test-integrity/problems/${prob.id}/preview-repairs`);
      setPreviewData(res);
    } catch (e) {
      setError(e);
    } finally {
      setBusyId(null);
    }
  };

  const handleApplyRepairs = async (probId, opts = {}) => {
    setBusyId(`apply-${probId}`);
    setError(null);
    setMsg('');
    try {
      const res = await api(`/admin/test-integrity/problems/${probId}/apply-repairs`, {
        method: 'POST',
        body: {
          finding_ids: opts.findingIds || null,
          approve_contest_changes: Boolean(opts.approveContest),
          rejudge_affected: true,
        },
      });
      setMsg(
        t('ti_apply_success', {
          repaired: res.repaired_count ?? 0,
          quarantined: res.quarantined_count ?? 0,
          rejudged: res.rejudge?.queued ?? 0,
        })
      );
      setPreviewData(null);
      await loadOverview();
      if (detailData?.problem?.id === probId) {
        await openProblemDetail(probId);
      }
    } catch (e) {
      setError(e);
    } finally {
      setBusyId(null);
    }
  };

  const handleRejudgeProblem = async (prob) => {
    const ok = await appConfirm(t('ti_rejudge_confirm', { code: prob.code }), t('ti_rejudge_title'));
    if (!ok) return;
    setBusyId(`rej-${prob.id}`);
    setError(null);
    setMsg('');
    try {
      const res = await api(`/admin/test-integrity/problems/${prob.id}/rejudge`, { method: 'POST' });
      setMsg(t('ti_rejudge_queued', { count: res.queued ?? 0 }));
      await loadOverview();
    } catch (e) {
      setError(e);
    } finally {
      setBusyId(null);
    }
  };

  const openProblemDetail = async (probId) => {
    setBusyId(`det-${probId}`);
    setError(null);
    try {
      const res = await api(`/admin/test-integrity/problems/${probId}`);
      setDetailData(res);
      setCfgDraft({
        reference_solution_code: res.problem.reference_solution_code || '',
        reference_solution_lang: res.problem.reference_solution_lang || 'python3',
        brute_solution_code: res.problem.brute_solution_code || '',
        brute_solution_lang: res.problem.brute_solution_lang || 'python3',
        validator_code: res.problem.validator_code || '',
        constraints_json: res.problem.constraints_json || '',
        checker_type: res.problem.checker_type || 'exact',
        checker_code: res.problem.checker_code || '',
        checker_tolerance: res.problem.checker_tolerance ?? '',
      });
    } catch (e) {
      setError(e);
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    if (!detailData || !cfgDraft) return;
    setSavingCfg(true);
    setError(null);
    setMsg('');
    try {
      const body = {
        ...cfgDraft,
        checker_tolerance: cfgDraft.checker_tolerance === '' ? null : Number(cfgDraft.checker_tolerance),
      };
      await api(`/admin/test-integrity/problems/${detailData.problem.id}/config`, {
        method: 'PUT',
        body,
      });
      setMsg(t('ti_cfg_saved'));
      await openProblemDetail(detailData.problem.id);
      await loadOverview();
    } catch (e) {
      setError(e);
    } finally {
      setSavingCfg(false);
    }
  };

  const handleRollback = async (probId, revisionId) => {
    const ok = await appConfirm(t('ti_rollback_confirm', { id: revisionId || 'latest' }), t('ti_rollback_title'), {
      isDanger: true,
    });
    if (!ok) return;
    setBusyId(`rb-${probId}-${revisionId || 'latest'}`);
    setError(null);
    setMsg('');
    try {
      const res = await api(`/admin/test-integrity/problems/${probId}/rollback`, {
        method: 'POST',
        body: { revision_id: revisionId || null, rejudge_affected: true },
      });
      setMsg(t('ti_rollback_success', { id: res.revision_id }));
      await loadOverview();
      if (detailData?.problem?.id === probId) {
        await openProblemDetail(probId);
      }
    } catch (e) {
      setError(e);
    } finally {
      setBusyId(null);
    }
  };

  const totals = overview?.totals || {};
  const filteredProblems = (overview?.problems || []).filter((p) => {
    if (statusFilter !== 'ALL' && p.integrity_status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (p.code || '').toLowerCase().includes(q) || (p.title || '').toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div className="space-y-5">
      {/* Top-Level Integrity Section Switcher */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-3">
        <button
          type="button"
          onClick={() => setSearchParams({})}
          className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
            activeSection === 'tests'
              ? 'bg-emerald-600 text-white shadow'
              : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
          }`}
        >
          {t('ti_section_tests')}
        </button>
        <button
          type="button"
          onClick={() => setSearchParams({ section: 'statements' })}
          className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
            activeSection === 'statements'
              ? 'bg-sky-600 text-white shadow'
              : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
          }`}
        >
          {t('ti_section_statements')}
        </button>
      </div>

      {activeSection === 'statements' ? (
        <AdminStatementIntegrity />
      ) : (
      <>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-100">{t('ti_title')}</h2>
          <p className="text-xs text-slate-400 mt-0.5">{t('ti_subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busyId === 'validate_all'}
            onClick={handleValidateAll}
            className="btn-primary text-xs px-3 py-1.5"
          >
            {busyId === 'validate_all' ? <Spinner /> : t('ti_validate_all')}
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

      {/* Global Auto-Validation Toggle Strip */}
      {overview && (
        <div className="card p-4 border border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-0.5 max-w-2xl">
            <div className="text-sm font-bold text-slate-100">{t('admin_auto_val_label')}</div>
            <p className="text-xs text-slate-400">{t('admin_auto_val_desc')}</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={Boolean(overview.auto_test_validation)}
            aria-label={t('admin_auto_val_label')}
            disabled={busyId === 'auto_toggle'}
            onClick={handleToggleAutoVal}
            className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
              overview.auto_test_validation ? 'bg-emerald-500' : 'bg-slate-700'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow transition ${
                overview.auto_test_validation ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      )}

      {/* Incomplete Test Count Audit Strip (Default 40-Test Enforcement) */}
      {incompleteAudit && (
        <div
          className={`card p-3.5 border flex flex-wrap items-center justify-between gap-3 ${
            incompleteAudit.incomplete_count > 0
              ? 'border-amber-500/40 bg-amber-950/15'
              : 'border-emerald-500/30 bg-emerald-950/10'
          }`}
        >
          <div className="space-y-0.5">
            <div className="text-xs font-bold text-slate-100">
              {t('tg_audit_incomplete_title', { default: incompleteAudit.default_test_count ?? 40 })}
            </div>
            <p className="text-xs text-slate-300">
              {incompleteAudit.incomplete_count > 0
                ? t('tg_audit_incomplete_found', {
                    count: incompleteAudit.incomplete_count,
                    total: incompleteAudit.total_problems,
                  })
                : t('tg_audit_incomplete_ok', {
                    total: incompleteAudit.total_problems,
                    default: incompleteAudit.default_test_count ?? 40,
                  })}
            </p>
          </div>
          {incompleteAudit.incomplete_count > 0 && (
            <button
              type="button"
              disabled={busyId === 'queue_incomplete'}
              onClick={handleQueueIncomplete}
              className="btn-primary text-xs px-3 py-1.5 bg-amber-600 hover:bg-amber-500 font-bold"
            >
              {busyId === 'queue_incomplete' ? (
                <Spinner />
              ) : (
                t('tg_audit_queue_btn', { default: incompleteAudit.default_test_count ?? 40 })
              )}
            </button>
          )}
        </div>
      )}

      {/* KPI Metrics */}
      {overview && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="card p-3.5 border border-slate-800">
            <div className="text-[11px] text-slate-400">{t('ti_kpi_problems')}</div>
            <div className="text-xl font-bold font-mono text-slate-100 mt-1">{totals.total_problems ?? 0}</div>
            <div className="text-[11px] text-slate-500 font-mono mt-0.5">{totals.total_tests ?? 0} tests</div>
          </div>
          <div className="card p-3.5 border border-emerald-500/30 bg-emerald-950/15">
            <div className="text-[11px] text-emerald-300">{t('ti_kpi_verified')}</div>
            <div className="text-xl font-bold font-mono text-emerald-400 mt-1">{totals.verified_problems ?? 0}</div>
            <div className="text-[11px] text-emerald-300/70 font-mono mt-0.5">{totals.verified_tests ?? 0} tests</div>
          </div>
          <div className="card p-3.5 border border-rose-500/30 bg-rose-950/15">
            <div className="text-[11px] text-rose-300">{t('ti_kpi_invalid')}</div>
            <div className="text-xl font-bold font-mono text-rose-400 mt-1">{totals.invalid_problems ?? 0}</div>
            <div className="text-[11px] text-rose-300/70 font-mono mt-0.5">{totals.invalid_tests ?? 0} tests</div>
          </div>
          <div className="card p-3.5 border border-amber-500/30 bg-amber-950/15">
            <div className="text-[11px] text-amber-300">{t('ti_kpi_unverified')}</div>
            <div className="text-xl font-bold font-mono text-amber-400 mt-1">{totals.unverified_problems ?? 0}</div>
            <div className="text-[11px] text-amber-300/70 font-mono mt-0.5">{totals.unverified_tests ?? 0} tests</div>
          </div>
          <div className="card p-3.5 border border-slate-800">
            <div className="text-[11px] text-slate-400">{t('ti_kpi_pending_jobs')}</div>
            <div className="text-xl font-bold font-mono text-sky-400 mt-1">{totals.pending_jobs ?? 0}</div>
            <div className="text-[11px] text-slate-500 font-mono mt-0.5">{totals.open_discrepancies ?? 0} issues</div>
          </div>
          <div className="card p-3.5 border border-slate-800">
            <div className="text-[11px] text-slate-400">{t('ti_kpi_last_audit')}</div>
            <div className="text-xs font-mono font-semibold text-slate-200 mt-2">
              {overview.last_successful_audit ? fmtTime(overview.last_successful_audit) : t('ti_never')}
            </div>
          </div>
        </div>
      )}

      {/* Sub-navigation */}
      {overview && (
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-2">
          {[
            ['problems', t('ti_tab_problems', { count: overview.problems?.length || 0 })],
            ['discrepancies', t('ti_tab_discrepancies', { count: overview.discrepancies?.length || 0 })],
            ['jobs', t('ti_tab_jobs', { count: overview.recent_jobs?.length || 0 })],
          ].map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setSubTab(k)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                subTab === k
                  ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/40'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {/* Tab 1: Problems Table */}
      {overview && subTab === 'problems' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              className="input text-xs w-64"
              placeholder={t('ti_search_ph')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {[
              ['ALL', t('ti_filter_all')],
              ['INVALID', t('ti_filter_invalid')],
              ['UNVERIFIED', t('ti_filter_unverified')],
              ['VERIFIED', t('ti_filter_verified')],
            ].map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => setStatusFilter(val)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium border ${
                  statusFilter === val
                    ? 'bg-slate-800 text-emerald-300 border-emerald-500/40'
                    : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="card overflow-x-auto border border-slate-800">
            <table className="table-oj text-xs">
              <thead>
                <tr className="bg-slate-900/90 text-slate-400 uppercase">
                  <th>{t('ti_col_problem')}</th>
                  <th>{t('ti_col_status')}</th>
                  <th>{t('ti_col_tests')}</th>
                  <th>{t('ti_col_impact')}</th>
                  <th>{t('ti_col_checker')}</th>
                  <th className="text-right">{t('ti_col_actions')}</th>
                </tr>
              </thead>
              <tbody>
                {filteredProblems.map((p) => (
                  <tr key={p.id} className="border-b border-slate-800/60">
                    <td>
                      <div className="font-mono font-bold text-sky-400">#{p.id} [{p.code}]</div>
                      <div className="text-slate-200 font-medium">{p.title}</div>
                    </td>
                    <td>
                      <StatusPill status={p.integrity_status} />
                      {p.quarantined_tests > 0 && (
                        <div className="text-[10px] text-orange-300 mt-1">
                          {t('ti_quarantined_badge', { count: p.quarantined_tests })}
                        </div>
                      )}
                    </td>
                    <td className="font-mono">
                      <span className="text-emerald-400">{p.verified_tests}</span> /{' '}
                      <span className="text-rose-400">{p.invalid_tests}</span> /{' '}
                      <span className="text-amber-300">{p.unverified_tests}</span>
                      <div className="text-[10px] text-slate-500">total {p.total_tests}</div>
                    </td>
                    <td className="text-[11px] text-slate-400">
                      <div>{t('ti_subs_count', { count: p.affected_submissions })}</div>
                      {p.affected_contests?.length > 0 && (
                        <div className="text-purple-300">{t('ti_contests_count', { count: p.affected_contests.length })}</div>
                      )}
                    </td>
                    <td className="text-[11px] font-mono text-slate-400">
                      <div>{p.checker_type}</div>
                      <div className="flex flex-wrap gap-1 mt-0.5 text-[10px]">
                        <span className={p.has_reference ? 'text-emerald-400' : 'text-slate-600'}>REF</span>
                        <span className={p.has_brute ? 'text-emerald-400' : 'text-slate-600'}>BRUTE</span>
                        <span className={p.has_validator ? 'text-emerald-400' : 'text-slate-600'}>VAL</span>
                      </div>
                    </td>
                    <td className="text-right">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={busyId === `val-${p.id}`}
                          onClick={() => handleValidateProblem(p, true)}
                          className="btn-secondary text-[11px] px-2 py-1"
                        >
                          {busyId === `val-${p.id}` ? '...' : t('ti_btn_validate')}
                        </button>
                        {p.proposed_repairs > 0 && (
                          <button
                            type="button"
                            disabled={busyId === `prev-${p.id}`}
                            onClick={() => openPreviewRepairs(p)}
                            className="rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25"
                          >
                            {t('ti_btn_preview')} ({p.proposed_repairs})
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openProblemDetail(p.id)}
                          className="btn-secondary text-[11px] px-2 py-1"
                        >
                          {t('ti_btn_history')}
                        </button>
                        {p.affected_submissions > 0 && (
                          <button
                            type="button"
                            disabled={busyId === `rej-${p.id}`}
                            onClick={() => handleRejudgeProblem(p)}
                            className="btn-secondary text-[11px] px-2 py-1 text-amber-300"
                          >
                            {t('ti_btn_rejudge')}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Detected Discrepancies */}
      {overview && subTab === 'discrepancies' && (
        <div className="space-y-3">
          {!overview.discrepancies?.length ? (
            <div className="card p-8 text-center text-xs text-slate-400">{t('ti_no_discrepancies')}</div>
          ) : (
            overview.discrepancies.map((f) => (
              <div key={f.id} className="card p-4 border border-slate-800 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-sky-400">
                      [{f.problem_code}] Test #{f.test_order_index}
                    </span>
                    <StatusPill status={f.status} />
                    <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-200">
                      <IssueLabel issueType={f.issue_type} t={t} />
                    </span>
                    <RepairStatePill state={f.repair_state} t={t} />
                    {f.confidence > 0 && (
                      <span className="text-[11px] font-mono text-slate-400">
                        {t('ti_confidence', { pct: Math.round(f.confidence * 100) })}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {(f.repair_state === 'proposed' || f.repair_state === 'staged_contest') && (
                      <button
                        type="button"
                        onClick={() => openPreviewRepairs({ id: f.problem_id, code: f.problem_code })}
                        className="btn-primary text-[11px] px-2.5 py-1"
                      >
                        {t('ti_btn_preview')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openProblemDetail(f.problem_id)}
                      className="btn-secondary text-[11px] px-2.5 py-1"
                    >
                      {t('ti_btn_history')}
                    </button>
                  </div>
                </div>

                {f.original_input_preview && (
                  <div>
                    <div className="text-[10px] uppercase text-slate-500 font-semibold">{t('ti_input_preview')}</div>
                    <pre className="mt-1 rounded bg-slate-950 p-2 font-mono text-[11px] text-slate-300 overflow-x-auto">
                      {f.original_input_preview}
                    </pre>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  <div className="rounded border border-rose-500/30 bg-rose-950/15 p-2.5">
                    <div className="text-[10px] uppercase text-rose-300 font-semibold">{t('ti_orig_output')}</div>
                    <pre className="mt-1 font-mono text-[11px] text-rose-200 whitespace-pre-wrap break-all">
                      {f.original_expected_output || '(empty)'}
                    </pre>
                  </div>
                  <div className="rounded border border-emerald-500/30 bg-emerald-950/15 p-2.5">
                    <div className="text-[10px] uppercase text-emerald-300 font-semibold">{t('ti_prop_output')}</div>
                    <pre className="mt-1 font-mono text-[11px] text-emerald-200 whitespace-pre-wrap break-all">
                      {f.proposed_expected_output ?? '—'}
                    </pre>
                  </div>
                </div>

                {f.evidence?.detail && (
                  <div className="text-[11px] text-slate-400">
                    <strong className="text-slate-300">{t('ti_evidence')}:</strong> {f.evidence.detail}
                    {f.evidence.affected_submissions > 0 && (
                      <span className="ml-2 text-amber-300">
                        · {t('ti_subs_count', { count: f.evidence.affected_submissions })}
                      </span>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 3: Validation Jobs Queue */}
      {overview && subTab === 'jobs' && (
        <div className="card overflow-x-auto border border-slate-800">
          {!overview.recent_jobs?.length ? (
            <div className="p-8 text-center text-xs text-slate-400">{t('ti_no_jobs')}</div>
          ) : (
            <table className="table-oj text-xs">
              <thead>
                <tr className="bg-slate-900/90 text-slate-400 uppercase">
                  <th>#</th>
                  <th>{t('ti_col_problem')}</th>
                  <th>Trigger</th>
                  <th>{t('ti_col_status')}</th>
                  <th>Attempts</th>
                  <th>Created</th>
                  <th>Detail</th>
                </tr>
              </thead>
              <tbody>
                {overview.recent_jobs.map((j) => (
                  <tr key={j.id} className="border-b border-slate-800/60">
                    <td className="font-mono text-slate-400">#{j.id}</td>
                    <td className="font-mono font-bold text-sky-400">[{j.problem_code}]</td>
                    <td className="font-mono text-slate-300">{j.trigger}</td>
                    <td className="font-mono">{j.status}</td>
                    <td className="font-mono">{j.attempts}/{j.max_attempts}</td>
                    <td className="font-mono text-slate-400">{j.created_at ? fmtTime(j.created_at) : '—'}</td>
                    <td className="text-slate-400 max-w-xs truncate">
                      {j.error_message || (j.summary ? `${j.summary.status} (${j.summary.verified_tests}/${j.summary.total_tests})` : '—')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Preview Proposed Repairs Modal */}
      {previewData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="card w-full max-w-3xl max-h-[85vh] overflow-y-auto border border-slate-700 bg-slate-950 p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-slate-100">
                {t('ti_preview_title', { code: previewData.problem_code, title: previewData.problem_title })}
              </h3>
              <button type="button" onClick={() => setPreviewData(null)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            {previewData.requires_contest_approval && (
              <div className="rounded-lg border border-purple-500/40 bg-purple-950/30 p-3 space-y-2 text-xs text-purple-200">
                <div>{t('ti_contest_warning')}</div>
                <label className="flex items-center gap-2 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={approveContest}
                    onChange={(e) => setApproveContest(e.target.checked)}
                  />
                  <span>{t('ti_contest_approve_cb')}</span>
                </label>
              </div>
            )}

            {!previewData.proposed_repairs?.length ? (
              <p className="text-xs text-slate-400 py-4 text-center">{t('ti_preview_empty')}</p>
            ) : (
              <div className="space-y-3">
                {previewData.proposed_repairs.map((f) => (
                  <div key={f.id} className="rounded-lg border border-slate-800 bg-slate-900/70 p-3 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-sky-400">
                        Test #{f.test_order_index} · <IssueLabel issueType={f.issue_type} t={t} />
                      </span>
                      <span className="font-mono text-[11px] text-slate-400">
                        {t('ti_confidence', { pct: Math.round((f.confidence || 0) * 100) })}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      <div className="rounded border border-rose-500/30 bg-rose-950/20 p-2">
                        <div className="text-[10px] text-rose-300 font-semibold">{t('ti_orig_output')}</div>
                        <pre className="font-mono text-[11px] text-rose-200 mt-1 whitespace-pre-wrap">{f.original_expected_output}</pre>
                      </div>
                      <div className="rounded border border-emerald-500/30 bg-emerald-950/20 p-2">
                        <div className="text-[10px] text-emerald-300 font-semibold">{t('ti_prop_output')}</div>
                        <pre className="font-mono text-[11px] text-emerald-200 mt-1 whitespace-pre-wrap">{f.proposed_expected_output ?? '—'}</pre>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2 border-t border-slate-800 pt-3">
              <button type="button" onClick={() => setPreviewData(null)} className="btn-secondary text-xs">
                {t('common_close')}
              </button>
              {previewData.proposed_repairs?.length > 0 && (
                <button
                  type="button"
                  disabled={
                    busyId === `apply-${previewData.problem_id}` ||
                    (previewData.requires_contest_approval && !approveContest)
                  }
                  onClick={() => handleApplyRepairs(previewData.problem_id, { approveContest })}
                  className="btn-primary text-xs"
                >
                  {t('ti_btn_apply')}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Problem Validation History, Revisions & Integrity Config Modal */}
      {detailData && cfgDraft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="card w-full max-w-4xl max-h-[88vh] overflow-y-auto border border-slate-700 bg-slate-950 p-5 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-100">
                  {t('ti_history_title', { code: detailData.problem.code, title: detailData.problem.title })}
                </h3>
                <StatusPill status={detailData.problem.integrity_status} />
              </div>
              <button type="button" onClick={() => setDetailData(null)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            {/* Config Editor */}
            <form onSubmit={handleSaveConfig} className="rounded-lg border border-slate-800 bg-slate-900/50 p-4 space-y-3 text-xs">
              <div className="font-bold text-slate-200">{t('ti_cfg_title')}</div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">{t('ti_cfg_ref')}</label>
                  <textarea
                    className="input h-28 font-mono text-[11px]"
                    value={cfgDraft.reference_solution_code}
                    onChange={(e) => setCfgDraft({ ...cfgDraft, reference_solution_code: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">{t('ti_cfg_brute')}</label>
                  <textarea
                    className="input h-28 font-mono text-[11px]"
                    value={cfgDraft.brute_solution_code}
                    onChange={(e) => setCfgDraft({ ...cfgDraft, brute_solution_code: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">{t('ti_cfg_validator')}</label>
                  <textarea
                    className="input h-24 font-mono text-[11px]"
                    value={cfgDraft.validator_code}
                    onChange={(e) => setCfgDraft({ ...cfgDraft, validator_code: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">{t('ti_cfg_checker_type')}</label>
                    <select
                      className="input text-xs"
                      value={cfgDraft.checker_type}
                      onChange={(e) => setCfgDraft({ ...cfgDraft, checker_type: e.target.value })}
                    >
                      <option value="exact">{t('ti_cfg_checker_exact')}</option>
                      <option value="float">{t('ti_cfg_checker_float')}</option>
                      <option value="special">{t('ti_cfg_checker_special')}</option>
                    </select>
                  </div>
                  {cfgDraft.checker_type === 'float' && (
                    <input
                      type="number"
                      step="any"
                      placeholder="1e-6"
                      className="input font-mono text-xs"
                      value={cfgDraft.checker_tolerance}
                      onChange={(e) => setCfgDraft({ ...cfgDraft, checker_tolerance: e.target.value })}
                    />
                  )}
                  {cfgDraft.checker_type === 'special' && (
                    <textarea
                      className="input h-16 font-mono text-[11px]"
                      placeholder={t('ti_cfg_checker_code')}
                      value={cfgDraft.checker_code}
                      onChange={(e) => setCfgDraft({ ...cfgDraft, checker_code: e.target.value })}
                    />
                  )}
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => handleValidateProblem(detailData.problem, true)}
                  className="btn-secondary text-xs"
                >
                  {t('ti_btn_validate')}
                </button>
                <button type="submit" disabled={savingCfg} className="btn-primary text-xs">
                  {savingCfg ? <Spinner /> : t('ti_cfg_save')}
                </button>
              </div>
            </form>

            {/* Repair Revisions & Rollback */}
            <div className="space-y-2 text-xs">
              <div className="font-bold text-slate-200">
                {t('ti_revisions_title', { count: detailData.revisions?.length || 0 })}
              </div>
              {!detailData.revisions?.length ? (
                <p className="text-slate-500">{t('ti_no_revisions')}</p>
              ) : (
                <div className="space-y-2">
                  {detailData.revisions.map((r) => (
                    <div key={r.id} className="rounded border border-slate-800 bg-slate-900/60 p-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="space-y-1">
                        <div className="font-mono">
                          <span className="text-sky-400 font-bold">#{r.id}</span> · {r.action} ·{' '}
                          <span className="text-slate-400">{r.created_at ? fmtTime(r.created_at) : ''}</span>
                        </div>
                        <div className="font-mono text-[11px] text-slate-300">
                          <span className="text-rose-300">{r.original_expected_output}</span> →{' '}
                          <span className="text-emerald-300">{r.new_expected_output}</span>
                        </div>
                      </div>
                      {r.rolled_back_at ? (
                        <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-400">
                          {t('ti_rolled_back_badge')}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleRollback(detailData.problem.id, r.id)}
                          className="btn-danger text-[11px] px-2.5 py-1"
                        >
                          {t('ti_btn_rollback')}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Rejudge Audit Logs */}
            <div className="space-y-2 text-xs">
              <div className="font-bold text-slate-200">
                {t('ti_rejudge_logs_title', { count: detailData.rejudge_logs?.length || 0 })}
              </div>
              {!detailData.rejudge_logs?.length ? (
                <p className="text-slate-500">{t('ti_no_rejudge_logs')}</p>
              ) : (
                <div className="space-y-1 font-mono text-[11px]">
                  {detailData.rejudge_logs.map((lg) => (
                    <div key={lg.id} className="rounded border border-slate-800 bg-slate-900/50 px-3 py-1.5 flex justify-between">
                      <span>
                        Sub #{lg.submission_id}: {lg.old_verdict} ({lg.old_score ?? '—'}) → {lg.new_verdict} ({lg.new_score ?? '—'})
                      </span>
                      <span className="text-slate-500">{lg.reason}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      </>
      )}
    </div>
  );
}
