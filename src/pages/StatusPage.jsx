import { useEffect, useState } from 'react'
import { api } from '../api'

const STATUS_BADGE = {
  ok: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  degraded: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  standby: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  down: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
}

const STATUS_LABEL = {
  ok: 'Hoạt động bình thường',
  degraded: 'Suy giảm hiệu năng',
  standby: 'Chế độ chờ',
  down: 'Ngưng hoạt động',
}

export default function StatusPage() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [lastUpdated, setLastUpdated] = useState(null)

  const fetchStatus = async () => {
    try {
      setError('')
      const res = await api('/status')
      setData(res)
      setLastUpdated(new Date())
    } catch (e) {
      setError(e?.message || 'Không thể kết nối tới máy chủ')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchStatus()
    const timer = setInterval(fetchStatus, 30000)
    return () => clearInterval(timer)
  }, [])

  const overall = data?.overall || (error ? 'down' : 'ok')

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Trạng thái hệ thống</h1>
          <p className="text-sm text-slate-400 mt-1">
            Kiểm tra sức khỏe thời gian thực của API, Cơ sở dữ liệu, Docker Judge và PocketBase.
          </p>
        </div>
        <button
          onClick={fetchStatus}
          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm border border-slate-700 transition"
        >
          Làm mới
        </button>
      </div>

      {loading ? (
        <div className="p-6 rounded-xl bg-slate-900/70 border border-slate-800 text-slate-400 text-sm">
          Đang kiểm tra trạng thái các dịch vụ...
        </div>
      ) : error ? (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
          {error}
        </div>
      ) : (
        <>
          <div className={`p-4 rounded-xl border flex items-center justify-between ${STATUS_BADGE[overall] || STATUS_BADGE.ok}`}>
            <div className="font-semibold">
              {overall === 'ok' ? '● Tất cả hệ thống đang hoạt động ổn định' : '● Một số dịch vụ đang gặp sự cố'}
            </div>
            {lastUpdated && (
              <span className="text-xs opacity-80">
                Cập nhật lúc {lastUpdated.toLocaleTimeString('vi-VN')}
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
                  Chế độ chấm bài hiện tại
                </div>
                <div className="font-semibold text-sm mt-0.5">
                  {data.active_judging_mode === 'vps'
                    ? '🛡️ VPS Judging Mode (Dự phòng cô lập trên VPS)'
                    : '🏠 Home Server Judge (Cụm Docker Judge mặc định)'}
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
                    {data.vps_judge.available ? 'Khả dụng' : 'Không khả dụng'}
                  </span>
                </div>
              )}
            </div>
          )}

          <div className="space-y-3">
            {(data?.services || []).map((svc) => (
              <div
                key={svc.name}
                className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 flex items-center justify-between gap-4"
              >
                <div>
                  <div className="font-medium text-slate-100">{svc.name}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{svc.detail}</div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-mono text-slate-400">{svc.latency_ms} ms</span>
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-medium border ${STATUS_BADGE[svc.status] || STATUS_BADGE.down}`}
                  >
                    {STATUS_LABEL[svc.status] || svc.status}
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
