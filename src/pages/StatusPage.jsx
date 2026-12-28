import { useEffect, useState } from 'react'
import { api } from '../api'
import { useLang } from '../i18n'
import { ErrorBox } from '../components/ui'

const STATUS_BADGE = {
  ok: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  degraded: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  standby: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  down: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
}

function localizedServiceDetail(svc, t) {
  const code = svc?.detail_code
  if (code === 'vps_ready') {
    return t('status_detail_vps_ready', {
      active: svc.active_jobs ?? 0,
      max: svc.max_concurrent_jobs ?? 1,
      queued: svc.queued_jobs ?? 0,
      maxQueue: svc.max_queue_size ?? 20,
    })
  }
  const map = {
    service_ok: 'status_detail_service_ok',
    service_degraded: 'status_detail_service_degraded',
    service_unreachable: 'status_detail_service_unreachable',
    db_ok: 'status_detail_db_ok',
    db_error: 'status_detail_db_error',
    vps_unavailable: 'status_detail_vps_unavailable',
    vps_not_configured: 'status_detail_vps_not_configured',
    judge_online: 'status_detail_judge_online',
    judge_degraded: 'status_detail_judge_degraded',
    judge_standby: 'status_detail_judge_standby',
    judge_offline: 'status_detail_judge_offline',
  }
  if (code && map[code]) return t(map[code])
  return svc?.detail || ''
}

export default function StatusPage() {
  const { t, lang } = useLang()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [lastUpdated, setLastUpdated] = useState(null)

  const fetchStatus = async () => {
    try {
      setError(null)
      const res = await api('/status')
      setData(res)
      setLastUpdated(new Date())
    } catch (e) {
      setError(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchStatus()
    const timer = setInterval(fetchStatus, 15000)
    const onJudgeChanged = () => fetchStatus()
    window.addEventListener('lvtoj:judge-mode-changed', onJudgeChanged)
    return () => {
      clearInterval(timer)
      window.removeEventListener('lvtoj:judge-mode-changed', onJudgeChanged)
    }
  }, [])

  const overall = data?.overall || (error ? 'down' : 'ok')
  const statusLabel = {
    ok: t('status_badge_ok'),
    degraded: t('status_badge_degraded'),
    standby: t('status_badge_standby'),
    down: t('status_badge_down'),
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">{t('status_title')}</h1>
          <p className="text-sm text-slate-400 mt-1">{t('status_subtitle')}</p>
        </div>
        <button
          onClick={fetchStatus}
          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm border border-slate-700 transition"
        >
          {t('common_refresh')}
        </button>
      </div>

      {loading ? (
        <div className="p-6 rounded-xl bg-slate-900/70 border border-slate-800 text-slate-400 text-sm">
          {t('status_checking')}
        </div>
      ) : error ? (
        <ErrorBox error={error} />
      ) : (
        <>
          <div className={`p-4 rounded-xl border flex items-center justify-between ${STATUS_BADGE[overall] || STATUS_BADGE.ok}`}>
            <div className="font-semibold">
              {overall === 'ok' ? t('status_all_ok') : t('status_some_issues')}
            </div>
            {lastUpdated && (
              <span className="text-xs opacity-80">
                {t('status_updated_at', { time: lastUpdated.toLocaleTimeString(lang === 'en' ? 'en-US' : 'vi-VN') })}
              </span>
            )}
          </div>

          {data?.active_judging_mode && (
            <div
              className={`p-4 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
                data.active_judging_mode === 'vps'
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                  : 'bg-slate-900/70 border-slate-800 text-slate-200'
              }`}
            >
              <div>
                <div className="text-xs uppercase tracking-wider opacity-75 font-semibold">
                  {t('status_active_mode_lbl')}
                </div>
                <div className="font-semibold text-sm mt-0.5">
                  {data.active_judging_mode === 'vps'
                    ? t('status_mode_vps')
                    : t('status_mode_home')}
                </div>
              </div>
              {data.vps_judge && (
                <div className="flex items-center gap-2 text-xs">
                  <span className="opacity-80">VPS Judge:</span>
                  <span
                    className={`px-2 py-0.5 rounded-full border font-medium ${
                      data.vps_judge.available
                        ? STATUS_BADGE.ok
                        : STATUS_BADGE.down
                    }`}
                  >
                    {data.vps_judge.available ? t('status_vps_available') : t('status_vps_unavailable')}
                  </span>
                </div>
              )}
            </div>
          )}

          <div className="space-y-3">
            {(data?.services || []).map((svc) => (
              <div
                key={svc.service_key || svc.name}
                className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 flex items-center justify-between gap-4"
              >
                <div>
                  <div className="font-medium text-slate-100">{svc.name}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{localizedServiceDetail(svc, t)}</div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-mono text-slate-400">{svc.latency_ms} ms</span>
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-medium border ${STATUS_BADGE[svc.status] || STATUS_BADGE.down}`}
                  >
                    {statusLabel[svc.status] || svc.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
