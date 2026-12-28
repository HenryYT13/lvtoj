import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { useLang } from '../i18n';

function timeAgo(iso, t) {
  if (!iso) return '';
  const d = new Date(iso.endsWith('Z') ? iso : iso + 'Z');
  const diff = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
  if (diff < 60) return t('time_sec_ago', { n: diff });
  if (diff < 3600) return t('time_min_ago', { n: Math.floor(diff / 60) });
  if (diff < 86400) return t('time_hour_ago', { n: Math.floor(diff / 3600) });
  return t('time_day_ago', { n: Math.floor(diff / 86400) });
}

export default function NotificationBell() {
  const { user } = useAuth();
  const { t } = useLang();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [blockingNotif, setBlockingNotif] = useState(null);
  const [perm, setPerm] = useState(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  const boxRef = useRef(null);
  const initializedRef = useRef(false);

  const storageKey = user ? `lvtoj_last_notif_${user.id}` : null;

  const getSeenBlockingIds = () => {
    if (!user) return [];
    try {
      return JSON.parse(localStorage.getItem(`oj_seen_blocking_notifs_${user.id}`) || '[]');
    } catch {
      return [];
    }
  };

  const markBlockingIdAsSeen = (id) => {
    if (!user || !id) return;
    try {
      const seen = getSeenBlockingIds();
      if (!seen.includes(id)) {
        seen.push(id);
        if (seen.length > 100) seen.splice(0, seen.length - 100);
        localStorage.setItem(`oj_seen_blocking_notifs_${user.id}`, JSON.stringify(seen));
      }
    } catch {}
  };

  const urlBase64ToUint8Array = (base64String) => {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  };

  const syncVapidSubscription = async () => {
    if (!user || !('serviceWorker' in navigator) || !('PushManager' in window)) return;
    if (Notification.permission !== 'granted') return;
    try {
      const cfg = await api('/notifications/vapid-public-key');
      if (!cfg?.enabled || !cfg?.public_key) return;
      const reg = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(cfg.public_key),
        });
      }
      const json = sub.toJSON();
      if (json?.endpoint && json?.keys) {
        await api('/notifications/subscribe', {
          method: 'POST',
          body: { endpoint: json.endpoint, keys: json.keys },
        });
      }
    } catch {
      // ignore VAPID subscription errors
    }
  };

  const fireBrowserPush = (notif) => {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    try {
      const n = new Notification(notif.title, {
        body: notif.message || '',
        tag: `lvtoj-notif-${notif.id}`,
      });
      n.onclick = () => {
        window.focus();
        if (notif.link) nav(notif.link);
        n.close();
      };
    } catch {
      // Ignore browser push errors on restricted environments
    }
  };

  const fetchNotifications = async () => {
    if (!user) return;
    try {
      const data = await api('/notifications?limit=30');
      const list = data?.items || [];
      setItems(list);
      setUnread(data?.unread_count || 0);

      // Check for unread notifications that haven't blocked the screen yet
      const seenIds = getSeenBlockingIds();
      const unseenUnread = list.filter((x) => !x.is_read && !seenIds.includes(x.id));
      if (unseenUnread.length > 0) {
        // Pop up the latest unread notification to block screen
        setBlockingNotif((prev) => prev || unseenUnread[0]);
      }

      if (storageKey && list.length > 0) {
        const maxId = Math.max(...list.map((x) => x.id));
        const prevStr = localStorage.getItem(storageKey);
        if (!initializedRef.current && !prevStr) {
          localStorage.setItem(storageKey, String(maxId));
        } else {
          const prevId = Number(prevStr || 0);
          const fresh = list.filter((x) => x.id > prevId && !x.is_read).reverse();
          fresh.forEach(fireBrowserPush);
          if (maxId > prevId) {
            localStorage.setItem(storageKey, String(maxId));
          }
        }
      }
      initializedRef.current = true;
    } catch {
      // ignore polling errors
    }
  };

  const dismissBlockingNotif = (andNavigate = false) => {
    if (!blockingNotif) return;
    const target = blockingNotif;
    markBlockingIdAsSeen(target.id);
    if (!target.is_read) {
      setItems((prev) => prev.map((x) => (x.id === target.id ? { ...x, is_read: true } : x)));
      setUnread((u) => Math.max(0, u - 1));
      api(`/notifications/${target.id}/read`, { method: 'POST' }).catch(() => {});
    }
    setBlockingNotif(null);
    if (andNavigate && target.link) {
      nav(target.link);
    }
  };

  useEffect(() => {
    if (!user) {
      setItems([]);
      setUnread(0);
      initializedRef.current = false;
      return;
    }
    fetchNotifications();
    syncVapidSubscription();
    const timer = setInterval(fetchNotifications, 10000);
    return () => clearInterval(timer);
  }, [user?.id]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  if (!user) return null;

  const requestPush = async () => {
    if (typeof Notification === 'undefined') return;
    const res = await Notification.requestPermission();
    setPerm(res);
    if (res === 'granted') {
      await syncVapidSubscription();
      new Notification(t('notif_push_enabled_title'), {
        body: t('notif_push_enabled_body'),
      });
    }
  };

  const markRead = async (n) => {
    // Open full modal for this notification so user can read everything comfortably
    setBlockingNotif(n);
    markBlockingIdAsSeen(n.id);
    if (!n.is_read) {
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
      setUnread((u) => Math.max(0, u - 1));
      api(`/notifications/${n.id}/read`, { method: 'POST' }).catch(() => {});
    }
    setOpen(false);
  };

  const markAllRead = async () => {
    setItems((prev) => prev.map((x) => ({ ...x, is_read: true })));
    setUnread(0);
    api('/notifications/read-all', { method: 'POST' }).catch(() => {});
  };

  const deleteNotif = async (e, nid) => {
    e.stopPropagation();
    try {
      await api(`/notifications/${nid}`, { method: 'DELETE' });
      const target = items.find((x) => x.id === nid);
      setItems((prev) => prev.filter((x) => x.id !== nid));
      if (target && !target.is_read) {
        setUnread((u) => Math.max(0, u - 1));
      }
    } catch {}
  };

  const deleteAllNotifs = async () => {
    try {
      await api('/notifications', { method: 'DELETE' });
      setItems([]);
      setUnread(0);
    } catch {}
  };

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          if (!open) fetchNotifications();
        }}
        className="relative flex items-center justify-center rounded-lg border border-slate-800 bg-slate-900/90 p-1.5 text-slate-300 hover:border-slate-700 hover:text-white transition"
        title={t('notif_title')}
      >
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
          />
        </svg>
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white shadow">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 sm:w-96 rounded-xl border border-slate-800 bg-slate-900 shadow-2xl overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-2.5 bg-slate-950/60">
            <span className="text-xs font-bold text-slate-100">
              {t('notif_title')} {unread > 0 ? t('notif_new_count', { count: unread }) : ''}
            </span>
            <div className="flex items-center gap-2">
              {perm === 'default' && (
                <button
                  type="button"
                  onClick={requestPush}
                  className="rounded bg-sky-500/20 px-2 py-0.5 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/30"
                >
                  {t('notif_enable_push')}
                </button>
              )}
              {unread > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="text-[11px] text-slate-400 hover:text-sky-300"
                >
                  {t('notif_mark_all')}
                </button>
              )}
              {items.length > 0 && (
                <button
                  type="button"
                  onClick={deleteAllNotifs}
                  className="text-[11px] text-slate-400 hover:text-rose-400 transition"
                  title={t('notif_delete_all_tip')}
                >
                  {t('notif_delete_all')}
                </button>
              )}
            </div>
          </div>

          {perm === 'denied' && (
            <div className="border-b border-slate-800 bg-amber-950/30 px-3.5 py-1.5 text-[11px] text-amber-300">
              {t('notif_push_denied')}
            </div>
          )}

          <div className="max-h-96 overflow-y-auto divide-y divide-slate-800/70">
            {items.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">{t('notif_empty')}</div>
            ) : (
              items.map((n) => (
                <div
                  key={n.id}
                  onClick={() => markRead(n)}
                  className={`group relative flex items-start justify-between gap-2.5 px-3.5 py-2.5 cursor-pointer transition hover:bg-slate-800/70 ${
                    !n.is_read ? 'bg-sky-950/25' : ''
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <span className={`text-xs font-semibold ${!n.is_read ? 'text-white' : 'text-slate-300'}`}>
                        {n.title}
                      </span>
                      <span className="shrink-0 text-[10px] text-slate-500">{timeAgo(n.created_at, t)}</span>
                    </div>
                    {n.message && (
                      <p className="mt-0.5 text-[11px] text-slate-400 line-clamp-2">{n.message}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={(e) => deleteNotif(e, n.id)}
                    className="p-1 text-xs text-slate-500 hover:text-rose-400 transition shrink-0 rounded hover:bg-rose-500/10"
                    title={t('notif_delete_one')}
                  >
                    🗑
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Blocking Screen Notification Modal (remains saved in notifications list) */}
      {blockingNotif &&
        createPortal(
          <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 p-4 animate-modal-backdrop">
            <div className="relative w-full max-w-lg rounded-2xl border border-sky-500/40 bg-slate-900/95 p-6 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9),0_0_35px_-5px_rgba(14,165,233,0.25)] space-y-4 animate-modal-bounce">
              <div className="flex items-start gap-3.5">
                <span className="text-3xl select-none flex-shrink-0 animate-icon-pop">
                  📢
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-sky-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sky-400">
                      {t('notif_system_badge')}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {timeAgo(blockingNotif.created_at, t)}
                    </span>
                  </div>
                  <h3 className="mt-2 text-base font-bold text-slate-100 tracking-tight leading-snug">
                    {blockingNotif.title}
                  </h3>
                  {blockingNotif.message && (
                    <div className="mt-2.5 text-xs text-slate-300 leading-relaxed whitespace-pre-wrap break-words max-h-64 overflow-y-auto pr-1">
                      {blockingNotif.message}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => dismissBlockingNotif(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition-all duration-150 active:scale-90 -mr-1 -mt-1"
                  title={t('dlg_close')}
                >
                  ✕
                </button>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-800/80">
                <button
                  type="button"
                  onClick={async () => {
                    const id = blockingNotif.id;
                    dismissBlockingNotif(false);
                    try {
                      await api(`/notifications/${id}`, { method: 'DELETE' });
                      setItems((prev) => prev.filter((x) => x.id !== id));
                    } catch {}
                  }}
                  className="text-xs text-rose-400 hover:text-rose-300 transition flex items-center gap-1 px-2 py-1 rounded hover:bg-rose-500/10"
                  title={t('notif_delete_one')}
                >
                  <span>🗑</span> {t('notif_delete_one')}
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => dismissBlockingNotif(false)}
                    className="btn-secondary text-xs px-4 py-1.5 font-medium transition-all duration-150 hover:scale-[1.02] active:scale-95"
                  >
                    {t('dlg_ok')}
                  </button>
                  {blockingNotif.link && (
                    <button
                      type="button"
                      onClick={() => dismissBlockingNotif(true)}
                      className="btn-primary text-xs px-4 py-1.5 font-semibold transition-all duration-150 hover:scale-[1.02] active:scale-95"
                    >
                      {t('notif_view_now')}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
