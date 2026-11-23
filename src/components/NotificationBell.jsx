import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';

function timeAgo(iso) {
  if (!iso) return '';
  const d = new Date(iso.endsWith('Z') ? iso : iso + 'Z');
  const diff = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
  if (diff < 60) return `${diff}s trước`;
  if (diff < 3600) return `${Math.floor(diff / 60)}p trước`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h trước`;
  return `${Math.floor(diff / 86400)}d trước`;
}

export default function NotificationBell() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [perm, setPerm] = useState(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  const boxRef = useRef(null);
  const initializedRef = useRef(false);

  const storageKey = user ? `lvtoj_last_notif_${user.id}` : null;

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
      new Notification('🔔 Đã bật thông báo đẩy LVTOJ', {
        body: 'Bạn sẽ nhận thông báo ngay cả khi đóng tab trình duyệt.',
      });
    }
  };

  const markRead = async (n) => {
    if (!n.is_read) {
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
      setUnread((u) => Math.max(0, u - 1));
      api(`/notifications/${n.id}/read`, { method: 'POST' }).catch(() => {});
    }
    setOpen(false);
    if (n.link) nav(n.link);
  };

  const markAllRead = async () => {
    setItems((prev) => prev.map((x) => ({ ...x, is_read: true })));
    setUnread(0);
    api('/notifications/read-all', { method: 'POST' }).catch(() => {});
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
        title="Thông báo"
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
              Thông báo {unread > 0 ? `(${unread} mới)` : ''}
            </span>
            <div className="flex items-center gap-2">
              {perm === 'default' && (
                <button
                  type="button"
                  onClick={requestPush}
                  className="rounded bg-sky-500/20 px-2 py-0.5 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/30"
                >
                  🔔 Bật Push
                </button>
              )}
              {unread > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="text-[11px] text-slate-400 hover:text-sky-300"
                >
                  Đọc tất cả
                </button>
              )}
            </div>
          </div>

          {perm === 'denied' && (
            <div className="border-b border-slate-800 bg-amber-950/30 px-3.5 py-1.5 text-[11px] text-amber-300">
              Trình duyệt đang chặn Push Notification — hãy cấp quyền thông báo cho trang web nếu muốn nhận pop-up.
            </div>
          )}

          <div className="max-h-96 overflow-y-auto divide-y divide-slate-800/70">
            {items.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">Chưa có thông báo nào.</div>
            ) : (
              items.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => markRead(n)}
                  className={`w-full text-left px-3.5 py-2.5 transition hover:bg-slate-800/70 ${
                    !n.is_read ? 'bg-sky-950/25' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className={`text-xs font-semibold ${!n.is_read ? 'text-white' : 'text-slate-300'}`}>
                      {n.title}
                    </span>
                    <span className="shrink-0 text-[10px] text-slate-500">{timeAgo(n.created_at)}</span>
                  </div>
                  {n.message && (
                    <p className="mt-0.5 text-[11px] text-slate-400 line-clamp-2">{n.message}</p>
                  )}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
