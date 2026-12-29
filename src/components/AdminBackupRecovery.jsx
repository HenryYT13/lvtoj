import { useEffect, useState } from 'react';
import { api, getApiBase } from '../api';
import { useLang } from '../i18n';
import { appConfirm } from './AppDialog';
import { ErrorBox, Spinner, fmtTime } from './ui';

function fmtBytes(bytes) {
  const n = Number(bytes || 0);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function VerifyPill({ status }) {
  const s = String(status || 'unverified').toLowerCase();
  const cls =
    s === 'verified'
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
      : s === 'failed'
        ? 'bg-rose-500/15 text-rose-300 border-rose-500/40'
        : 'bg-amber-500/15 text-amber-300 border-amber-500/40';
  return <span className={`rounded-full border px-2 py-0.5 text-[10px] font-mono font-bold uppercase ${cls}`}>{s}</span>;
}

export default function AdminBackupRecovery() {
  const { t } = useLang();
  const [overview, setOverview] = useState(null);
  const [cfgDraft, setCfgDraft] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState(null);
  const [tab, setTab] = useState('points'); // points | jobs | audit
  const [error, setError] = useState(null);
  const [msg, setMsg] = useState('');

  // Staged restoration preview modal
  const [stagePreview, setStagePreview] = useState(null);
  const [approveProd, setApproveProd] = useState(false);
  const [confirmCode, setConfirmCode] = useState('');

  const loadOverview = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api('/admin/backups/overview');
      setOverview(data);
      setCfgDraft(data.settings);
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const handleSaveSettings = async (override = null) => {
    const payload = override || cfgDraft;
    if (!payload) return;
    setBusyKey('save_cfg');
    setError(null);
    setMsg('');
    try {
      const updated = await api('/admin/backups/settings', {
        method: 'PUT',
        body: payload,
      });
      setCfgDraft(updated);
      setMsg(t('bk_settings_saved'));
      await loadOverview();
    } catch (e) {
      setError(e);
    } finally {
      setBusyKey(null);
    }
  };

  const handleRunBackup = async (direction) => {
    setBusyKey(`run-${direction}`);
    setError(null);
    setMsg('');
    try {
      const res = await api('/admin/backups/run', {
        method: 'POST',
        body: { direction, force: true, synchronous: true },
      });
      const first = res.runs?.[0];
      setMsg(t('bk_run_done', { direction, status: first?.result?.status || first?.job?.status || 'ok' }));
      await loadOverview();
    } catch (e) {
      setError(e);
    } finally {
      setBusyKey(null);
    }
  };

  const handleVerify = async (uid) => {
    setBusyKey(`ver-${uid}`);
    setError(null);
    setMsg('');
    try {
      const res = await api(`/admin/backups/${encodeURIComponent(uid)}/verify`, { method: 'POST' });
      setMsg(res.verified ? t('bk_verify_ok', { uid, detail: res.detail }) : t('bk_verify_fail', { uid, detail: res.detail }));
      await loadOverview();
    } catch (e) {
      setError(e);
    } finally {
      setBusyKey(null);
    }
  };

  const handleDownloadEncrypted = async (uid) => {
    setBusyKey(`dl-${uid}`);
    setError(null);
    try {
      const token = localStorage.getItem('oj_token');
      const res = await fetch(`${getApiBase()}/admin/backups/${encodeURIComponent(uid)}/download`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.detail || `HTTP ${res.status}`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${uid}.lvtbak`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e);
    } finally {
      setBusyKey(null);
    }
  };

  const handleStageRestore = async (uid) => {
    setBusyKey(`stage-${uid}`);
    setError(null);
    setApproveProd(false);
    setConfirmCode('');
    try {
      const res = await api(`/admin/backups/${encodeURIComponent(uid)}/stage-restore`, { method: 'POST' });
      setStagePreview(res);
    } catch (e) {
      setError(e);
    } finally {
      setBusyKey(null);
    }
  };

  const handleApplyRestore = async () => {
    if (!stagePreview) return;
    setBusyKey('apply_restore');
    setError(null);
    setMsg('');
    try {
      const res = await api(`/admin/backups/${encodeURIComponent(stagePreview.backup_uid)}/apply-restore`, {
        method: 'POST',
        body: {
          approve_production_restore: approveProd,
          confirmation_code: confirmCode.trim(),
        },
      });
      setMsg(t('bk_restore_success', { uid: stagePreview.backup_uid, pre: res.pre_restore_backup_uid || '—' }));
      setStagePreview(null);
      await loadOverview();
    } catch (e) {
      setError(e);
    } finally {
      setBusyKey(null);
    }
  };

  const handleCleanup = async () => {
    setBusyKey('cleanup');
    setError(null);
    setMsg('');
    try {
      const res = await api('/admin/backups/retention/cleanup', { method: 'POST' });
      setMsg(t('bk_cleanup_done', { count: res.deleted_count ?? 0 }));
      await loadOverview();
    } catch (e) {
      setError(e);
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeletePoint = async (uid) => {
    const ok = await appConfirm(t('bk_delete_confirm', { uid }), t('bk_delete_title'), { isDanger: true });
    if (!ok) return;
    setBusyKey(`del-${uid}`);
    setError(null);
    setMsg('');
    try {
      await api(`/admin/backups/${encodeURIComponent(uid)}`, { method: 'DELETE' });
      setMsg(t('bk_delete_done', { uid }));
      await loadOverview();
    } catch (e) {
      setError(e);
    } finally {
      setBusyKey(null);
    }
  };

  const topo = overview?.topology || {};
  const sum = overview?.summary || {};
  const sched = overview?.schedule || {};

  return (
    <div id="database-backup-recovery-section" className="space-y-5">
      {/* Header & Quick Actions */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-100">{t('bk_title')}</h3>
          <p className="text-xs text-slate-400 mt-0.5 max-w-3xl">{t('bk_subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busyKey === 'run-sqlite_to_pb'}
            onClick={() => handleRunBackup('sqlite_to_pb')}
            className="btn-primary text-xs px-3 py-1.5"
          >
            {busyKey === 'run-sqlite_to_pb' ? <Spinner /> : t('bk_btn_backup_sqlite')}
          </button>
          <button
            type="button"
            disabled={busyKey === 'run-pb_to_local' || !topo.pocketbase_configured}
            onClick={() => handleRunBackup('pb_to_local')}
            className="btn-secondary text-xs px-3 py-1.5 border-sky-500/40 text-sky-300 disabled:opacity-40"
          >
            {busyKey === 'run-pb_to_local' ? <Spinner /> : t('bk_btn_backup_pb')}
          </button>
          <button
            type="button"
            disabled={busyKey === 'cleanup'}
            onClick={handleCleanup}
            className="btn-secondary text-xs px-3 py-1.5"
          >
            {busyKey === 'cleanup' ? <Spinner /> : t('bk_btn_cleanup')}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={loadOverview}
            className="btn-secondary text-xs px-2.5 py-1.5"
          >
            {t('bk_refresh')}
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

      {loading && !overview ? (
        <div className="card p-6 border border-slate-800 flex items-center gap-2 text-xs text-slate-400">
          <Spinner />
          <span>{t('admin_settings_loading')}</span>
        </div>
      ) : overview ? (
        <>
          {/* Telemetry & Health KPI Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            <div className="card p-3 border border-slate-800">
              <div className="text-[10px] uppercase text-slate-500 font-semibold">{t('bk_kpi_engine')}</div>
              <div className="text-sm font-mono font-bold text-emerald-300 mt-0.5">
                SQLite {topo.sqlite_version}
              </div>
              <div className="text-[10px] text-slate-500 font-mono">{topo.table_count} tables</div>
            </div>
            <div className="card p-3 border border-slate-800">
              <div className="text-[10px] uppercase text-slate-500 font-semibold">{t('bk_kpi_db_size')}</div>
              <div className="text-sm font-mono font-bold text-slate-100 mt-0.5">{fmtBytes(topo.database_size_bytes)}</div>
              <div className="text-[10px] text-slate-500 font-mono">
                WAL: {fmtBytes(topo.wal_size_bytes)} · SHM: {fmtBytes(topo.shm_size_bytes)}
              </div>
            </div>
            <div className="card p-3 border border-slate-800">
              <div className="text-[10px] uppercase text-slate-500 font-semibold">{t('bk_kpi_journal')}</div>
              <div className="text-sm font-mono font-bold text-sky-300 uppercase mt-0.5">{topo.journal_mode}</div>
              <div className="text-[10px] text-slate-500 font-mono">Free: {fmtBytes(topo.disk_free_bytes)}</div>
            </div>
            <div className="card p-3 border border-slate-800">
              <div className="text-[10px] uppercase text-slate-500 font-semibold">{t('bk_kpi_pb_conn')}</div>
              <div className={`text-sm font-bold mt-0.5 ${topo.pocketbase_reachable ? 'text-emerald-300' : 'text-rose-300'}`}>
                {topo.pocketbase_reachable ? `● ${t('bk_pb_online')}` : `● ${t('bk_pb_offline')}`}
              </div>
              <div className="text-[10px] text-slate-500 font-mono truncate" title={topo.pocketbase_url}>
                {topo.pocketbase_collection}
              </div>
            </div>
            <div className="card p-3 border border-slate-800">
              <div className="text-[10px] uppercase text-slate-500 font-semibold">{t('bk_kpi_jobs')}</div>
              <div className="text-sm font-mono font-bold text-slate-100 mt-0.5">
                <span className="text-amber-300">{sum.pending_jobs ?? 0}</span> /{' '}
                <span className="text-rose-300">{sum.failed_jobs ?? 0}</span>
              </div>
              <div className="text-[10px] text-slate-500 font-mono">
                Staged: {sum.staged_waiting_upload ?? 0}
              </div>
            </div>
          </div>

          {/* Last Backups, Next Schedule & Storage Quotas */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="card p-3.5 border border-slate-800 space-y-1">
              <div className="text-[11px] font-semibold text-slate-400">{t('bk_kpi_last_local')}</div>
              <div className="font-mono text-slate-200">
                {sum.last_local_backup?.created_at ? fmtTime(sum.last_local_backup.created_at) : t('bk_none')}
              </div>
              <div className="text-[11px] text-slate-400">
                {t('bk_kpi_last_remote')}:{' '}
                <span className="font-mono text-slate-200">
                  {sum.last_remote_backup?.created_at ? fmtTime(sum.last_remote_backup.created_at) : t('bk_none')}
                </span>
              </div>
            </div>
            <div className="card p-3.5 border border-slate-800 space-y-1">
              <div className="text-[11px] font-semibold text-slate-400">{t('bk_kpi_next_sched')}</div>
              <div className="font-mono text-slate-200">
                SQLite: {sched.next_sqlite_backup_at ? fmtTime(sched.next_sqlite_backup_at) : t('bk_disabled')}
              </div>
              <div className="font-mono text-slate-300">
                PocketBase: {sched.next_pb_backup_at ? fmtTime(sched.next_pb_backup_at) : t('bk_disabled')}
              </div>
            </div>
            <div className="card p-3.5 border border-slate-800 space-y-1.5">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-400">{t('bk_kpi_local_storage')}</span>
                <span className="font-mono text-slate-200">
                  {fmtBytes(sum.local_storage_bytes)} / {fmtBytes(sum.max_local_storage_bytes)}
                </span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-400">{t('bk_kpi_remote_storage')}</span>
                <span className="font-mono text-slate-200">
                  {fmtBytes(sum.remote_storage_bytes)} / {fmtBytes(sum.max_remote_storage_bytes)}
                </span>
              </div>
            </div>
          </div>

          {/* Failure Domain & Encryption Posture */}
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-xs space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-slate-200">🛡️ {t('bk_topology_title')}</span>
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                  topo.failure_domain?.independent_from_pocketbase
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                    : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                }`}
              >
                {topo.failure_domain?.independent_from_pocketbase ? t('bk_topology_independent') : t('bk_topology_shared')}
              </span>
            </div>
            <div className="text-[11px] text-slate-400">
              {topo.encryption?.cipher} ({topo.encryption?.format}) ·{' '}
              {topo.encryption?.key_source === 'dedicated_backup_key' ? t('bk_key_dedicated') : t('bk_key_derived')} ·{' '}
              <span className="font-mono">fp:{topo.encryption?.key_fingerprint}</span>
            </div>
          </div>

          {/* Persistent Automated Backup Configuration Card */}
          {cfgDraft && (
            <div className="card p-4 border border-slate-800 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-0.5">
                  <label htmlFor="auto-database-backup-toggle" className="text-sm font-bold text-slate-100 block">
                    {t('bk_toggle_auto')}
                  </label>
                  <p className="text-xs text-slate-400">{t('bk_toggle_auto_desc')}</p>
                </div>
                <button
                  id="auto-database-backup-toggle"
                  type="button"
                  role="switch"
                  aria-checked={Boolean(cfgDraft.auto_backup_enabled)}
                  aria-label={t('bk_toggle_auto')}
                  disabled={busyKey === 'save_cfg'}
                  onClick={() => {
                    const next = { ...cfgDraft, auto_backup_enabled: !cfgDraft.auto_backup_enabled };
                    setCfgDraft(next);
                    handleSaveSettings(next);
                  }}
                  className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                    cfgDraft.auto_backup_enabled ? 'bg-emerald-500' : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow transition ${
                      cfgDraft.auto_backup_enabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="flex flex-wrap gap-4 border-t border-slate-800/80 pt-3 text-xs">
                <label className="flex items-center gap-2 cursor-pointer text-slate-200">
                  <input
                    type="checkbox"
                    checked={Boolean(cfgDraft.sqlite_to_pb_enabled)}
                    onChange={(e) => setCfgDraft({ ...cfgDraft, sqlite_to_pb_enabled: e.target.checked })}
                  />
                  <span>{t('bk_toggle_sqlite_pb')}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-slate-200">
                  <input
                    type="checkbox"
                    checked={Boolean(cfgDraft.pb_to_local_enabled)}
                    onChange={(e) => setCfgDraft({ ...cfgDraft, pb_to_local_enabled: e.target.checked })}
                  />
                  <span>{t('bk_toggle_pb_local')}</span>
                </label>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                {[
                  ['sqlite_interval_minutes', 'bk_cfg_sqlite_int'],
                  ['pb_interval_hours', 'bk_cfg_pb_int'],
                  ['retain_hourly_hours', 'bk_cfg_ret_hourly'],
                  ['retain_daily_days', 'bk_cfg_ret_daily'],
                  ['retain_weekly_weeks', 'bk_cfg_ret_weekly'],
                  ['max_local_storage_mb', 'bk_cfg_max_local'],
                  ['max_remote_storage_mb', 'bk_cfg_max_remote'],
                  ['min_free_disk_mb', 'bk_cfg_min_free'],
                ].map(([field, labelKey]) => (
                  <label key={field} className="block space-y-1">
                    <span className="text-[11px] text-slate-400">{t(labelKey)}</span>
                    <input
                      type="number"
                      className="input w-full text-xs py-1 font-mono"
                      value={cfgDraft[field] ?? ''}
                      onChange={(e) => setCfgDraft({ ...cfgDraft, [field]: Number(e.target.value) })}
                    />
                  </label>
                ))}
              </div>

              <div className="flex flex-wrap items-end gap-3">
                <label className="flex-1 min-w-[240px] block space-y-1 text-xs">
                  <span className="text-[11px] text-slate-400">{t('bk_cfg_secondary')}</span>
                  <input
                    type="text"
                    className="input w-full text-xs py-1 font-mono"
                    placeholder="/mnt/offsite-backups/lvtoj"
                    value={cfgDraft.secondary_backup_dir || ''}
                    onChange={(e) => setCfgDraft({ ...cfgDraft, secondary_backup_dir: e.target.value })}
                  />
                </label>
                <button
                  type="button"
                  disabled={busyKey === 'save_cfg'}
                  onClick={() => handleSaveSettings()}
                  className="btn-primary text-xs px-3.5 py-1.5"
                >
                  {busyKey === 'save_cfg' ? <Spinner /> : t('bk_btn_save_settings')}
                </button>
              </div>
            </div>
          )}

          {/* Sub-Tabs: Recovery Points | Jobs | Audit Logs */}
          <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-2 text-xs">
            {[
              ['points', t('bk_tab_points', { count: overview.recovery_points?.length || 0 })],
              ['jobs', t('bk_tab_jobs', { count: overview.jobs?.length || 0 })],
              ['audit', t('bk_tab_audit', { count: overview.audit_logs?.length || 0 })],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`rounded-md px-3 py-1 font-semibold ${
                  tab === key ? 'bg-sky-600 text-white' : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === 'points' && (
            <div className="card border border-slate-800 overflow-x-auto">
              {!overview.recovery_points?.length ? (
                <p className="p-4 text-xs text-slate-500">{t('bk_no_points')}</p>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-800 bg-slate-900/70 text-[11px] uppercase text-slate-400">
                    <tr>
                      <th className="px-3 py-2">{t('bk_col_uid')}</th>
                      <th className="px-3 py-2">{t('bk_col_status')}</th>
                      <th className="px-3 py-2">{t('bk_col_sizes')}</th>
                      <th className="px-3 py-2">{t('bk_col_time')}</th>
                      <th className="px-3 py-2 text-right">{t('bk_col_actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {overview.recovery_points.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-900/40">
                        <td className="px-3 py-2">
                          <div className="font-mono font-bold text-sky-300">{r.backup_uid}</div>
                          <div className="text-[11px] text-slate-400">
                            {r.direction === 'pb_to_local' ? t('bk_dir_pb') : t('bk_dir_sqlite')} · {r.backup_type}
                          </div>
                        </td>
                        <td className="px-3 py-2 space-y-1">
                          <div className="flex items-center gap-1.5">
                            <VerifyPill status={r.verification_status} />
                            <span className="font-mono text-[10px] text-slate-400">{r.status}</span>
                          </div>
                          {r.sha256_encrypted && (
                            <div className="font-mono text-[10px] text-slate-500">
                              sha256: {r.sha256_encrypted.slice(0, 14)}…
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2 space-y-1">
                          <div className="font-mono text-[11px] text-slate-200">
                            {fmtBytes(r.original_size_bytes)} → {fmtBytes(r.encrypted_size_bytes)}
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {r.local_available && (
                              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                                {t('bk_badge_local')}
                              </span>
                            )}
                            {r.remote_available && (
                              <span className="rounded bg-sky-950/60 border border-sky-500/30 px-1.5 py-0.5 text-[10px] text-sky-300">
                                {t('bk_badge_remote')}
                              </span>
                            )}
                            {r.secondary_available && (
                              <span className="rounded bg-purple-950/60 border border-purple-500/30 px-1.5 py-0.5 text-[10px] text-purple-300">
                                {t('bk_badge_secondary')}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2 font-mono text-[11px] text-slate-400">
                          {r.created_at ? fmtTime(r.created_at) : '—'}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <div className="inline-flex flex-wrap justify-end gap-1">
                            <button
                              type="button"
                              disabled={busyKey === `ver-${r.backup_uid}`}
                              onClick={() => handleVerify(r.backup_uid)}
                              className="btn-secondary text-[11px] px-2 py-0.5"
                            >
                              {t('bk_btn_verify')}
                            </button>
                            <button
                              type="button"
                              disabled={busyKey === `dl-${r.backup_uid}`}
                              onClick={() => handleDownloadEncrypted(r.backup_uid)}
                              className="btn-secondary text-[11px] px-2 py-0.5"
                            >
                              {t('bk_btn_download')}
                            </button>
                            <button
                              type="button"
                              disabled={busyKey === `stage-${r.backup_uid}`}
                              onClick={() => handleStageRestore(r.backup_uid)}
                              className="btn-secondary text-[11px] px-2 py-0.5 border-amber-500/40 text-amber-300"
                            >
                              {t('bk_btn_stage')}
                            </button>
                            {!r.is_protected && (
                              <button
                                type="button"
                                disabled={busyKey === `del-${r.backup_uid}`}
                                onClick={() => handleDeletePoint(r.backup_uid)}
                                className="btn-danger text-[11px] px-2 py-0.5"
                              >
                                {t('bk_btn_delete')}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {tab === 'jobs' && (
            <div className="card border border-slate-800 p-3 space-y-1.5 text-xs">
              {!overview.jobs?.length ? (
                <p className="text-slate-500">{t('bk_no_jobs')}</p>
              ) : (
                overview.jobs.map((j) => (
                  <div
                    key={j.id}
                    className="rounded border border-slate-800 bg-slate-950/60 px-3 py-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]"
                  >
                    <div>
                      <span className="text-sky-400 font-bold">#{j.id}</span> · {j.direction} ({j.trigger}) ·{' '}
                      <span className={j.status === 'failed' ? 'text-rose-400' : j.status === 'completed' ? 'text-emerald-400' : 'text-amber-300'}>
                        {j.status}
                      </span>{' '}
                      · attempts {j.attempts}/{j.max_attempts}
                    </div>
                    <div className="text-slate-500">
                      {j.error_message ? <span className="text-rose-300 mr-2">{j.error_message.slice(0, 90)}</span> : null}
                      {j.created_at ? fmtTime(j.created_at) : ''}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'audit' && (
            <div className="card border border-slate-800 p-3 space-y-1.5 text-xs">
              {!overview.audit_logs?.length ? (
                <p className="text-slate-500">{t('bk_no_audits')}</p>
              ) : (
                overview.audit_logs.map((a) => (
                  <div
                    key={a.id}
                    className="rounded border border-slate-800 bg-slate-950/60 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]"
                  >
                    <span>
                      <strong className="text-slate-200">{a.action}</strong>{' '}
                      {a.backup_uid ? <span className="text-sky-300">[{a.backup_uid}]</span> : null} · @{a.actor_username} ·{' '}
                      <span className={a.status === 'error' ? 'text-rose-400' : 'text-emerald-400'}>{a.status}</span>
                    </span>
                    <span className="text-slate-500">{a.created_at ? fmtTime(a.created_at) : ''}</span>
                  </div>
                ))
              )}
            </div>
          )}
        </>
      ) : null}

      {/* Staged Restoration Preview & Approval Modal */}
      {stagePreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto">
          <div className="card w-full max-w-2xl border border-amber-500/40 bg-slate-950 p-5 space-y-4 text-xs">
            <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-3">
              <h4 className="text-sm font-bold text-slate-100">
                {t('bk_stage_title', { uid: stagePreview.backup_uid })}
              </h4>
              <button
                type="button"
                onClick={() => setStagePreview(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="rounded border border-slate-800 bg-slate-900/60 p-2.5">
                <div className="text-[10px] text-slate-400">{t('bk_stage_integrity')}</div>
                <div className={`font-bold mt-0.5 ${stagePreview.integrity_ok ? 'text-emerald-300' : 'text-rose-300'}`}>
                  {stagePreview.integrity_ok ? '✓ OK' : '✗ FAILED'}
                </div>
              </div>
              {stagePreview.direction === 'sqlite_to_pb' && (
                <>
                  <div className="rounded border border-slate-800 bg-slate-900/60 p-2.5">
                    <div className="text-[10px] text-slate-400">{t('bk_stage_fk')}</div>
                    <div className={`font-bold mt-0.5 ${stagePreview.fk_check_ok ? 'text-emerald-300' : 'text-amber-300'}`}>
                      {stagePreview.fk_check_ok ? '✓ OK' : '⚠️ Warnings'}
                    </div>
                  </div>
                  <div className="rounded border border-slate-800 bg-slate-900/60 p-2.5">
                    <div className="text-[10px] text-slate-400">{t('bk_stage_schema')}</div>
                    <div className={`font-bold mt-0.5 ${stagePreview.schema_compatible ? 'text-emerald-300' : 'text-rose-300'}`}>
                      {stagePreview.schema_compatible ? '✓ Compatible' : '✗ Incompatible'}
                    </div>
                  </div>
                </>
              )}
            </div>

            {stagePreview.staged_row_counts && (
              <div className="space-y-1.5">
                <div className="font-semibold text-slate-300">{t('bk_stage_compare')}</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 font-mono text-[11px]">
                  {Object.keys(stagePreview.staged_row_counts).map((tbl) => (
                    <div key={tbl} className="rounded border border-slate-800 bg-slate-900/50 px-2.5 py-1 flex justify-between">
                      <span className="text-slate-400">{tbl}</span>
                      <span className="text-slate-200">
                        {stagePreview.staged_row_counts[tbl]} ↔ {stagePreview.live_row_counts?.[tbl] ?? '—'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {stagePreview.warnings?.length > 0 && (
              <div className="rounded-lg border border-amber-500/40 bg-amber-950/25 p-3 space-y-1 text-amber-200">
                {stagePreview.warnings.map((w, i) => (
                  <div key={i}>⚠️ {w}</div>
                ))}
              </div>
            )}

            {stagePreview.can_apply && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-950/20 p-3.5 space-y-3">
                <label className="flex items-start gap-2 cursor-pointer text-rose-200 font-medium">
                  <input
                    type="checkbox"
                    checked={approveProd}
                    onChange={(e) => setApproveProd(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>{t('bk_stage_approve_cb')}</span>
                </label>
                <div className="space-y-1">
                  <label className="block text-[11px] text-slate-300">{t('bk_stage_confirm_label')}</label>
                  <input
                    type="text"
                    className="input w-full text-xs font-mono"
                    placeholder={stagePreview.backup_uid}
                    value={confirmCode}
                    onChange={(e) => setConfirmCode(e.target.value)}
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setStagePreview(null)} className="btn-secondary text-xs px-3 py-1.5">
                    {t('common_close')}
                  </button>
                  <button
                    type="button"
                    disabled={
                      busyKey === 'apply_restore' ||
                      !approveProd ||
                      confirmCode.trim() !== stagePreview.backup_uid
                    }
                    onClick={handleApplyRestore}
                    className="btn-danger text-xs px-3.5 py-1.5 font-bold disabled:opacity-40"
                  >
                    {busyKey === 'apply_restore' ? <Spinner /> : t('bk_stage_apply_btn')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
