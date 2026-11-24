import { useEffect, useState } from 'react';

let dialogHandler = null;
const nativeAlert = typeof window !== 'undefined' ? window.alert.bind(window) : () => {};
const nativeConfirm = typeof window !== 'undefined' ? window.confirm.bind(window) : () => false;

export const setDialogHandler = (fn) => {
  dialogHandler = fn;
};

export const appAlert = (message, title = 'Thông báo', options = {}) => {
  if (dialogHandler) {
    return dialogHandler({
      message: String(message ?? ''),
      title: title || 'Thông báo',
      type: 'alert',
      ...options,
    });
  }
  return Promise.resolve(nativeAlert(message));
};

export const appConfirm = (message, title = 'Xác nhận', options = {}) => {
  if (dialogHandler) {
    return dialogHandler({
      message: String(message ?? ''),
      title: title || 'Xác nhận',
      type: 'confirm',
      ...options,
    });
  }
  return Promise.resolve(nativeConfirm(message));
};

export function AppDialogProvider({ children }) {
  const [modal, setModal] = useState(null);

  useEffect(() => {
    // Register dialog handler
    setDialogHandler(({ message, title, type, confirmText, cancelText, isDanger }) => {
      return new Promise((resolve) => {
        setModal({
          message,
          title: title || (type === 'confirm' ? 'Xác nhận' : 'Thông báo'),
          type: type || 'alert',
          confirmText: confirmText || (type === 'confirm' ? 'Xác nhận' : 'Đã hiểu'),
          cancelText: cancelText || 'Hủy',
          isDanger: Boolean(isDanger),
          resolve: (val) => {
            setModal(null);
            resolve(val);
          },
        });
      });
    });

    // Also polyfill window.alert to route to in-app modal so no browser popup appears
    const originalAlert = window.alert;
    window.alert = (msg) => {
      appAlert(String(msg ?? ''));
    };

    return () => {
      setDialogHandler(null);
      window.alert = originalAlert;
    };
  }, []);

  const isErr = modal?.type === 'error' || modal?.isDanger || modal?.message?.toLowerCase().includes('lỗi');
  const isSucc = modal?.message?.includes('✅') || modal?.title?.toLowerCase().includes('thành công');
  const isWarn = modal?.type === 'confirm' || modal?.isDanger;

  const glowCls = isErr
    ? 'border-rose-500/50 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9),0_0_35px_-5px_rgba(244,63,94,0.35)]'
    : isSucc
    ? 'border-emerald-500/50 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9),0_0_35px_-5px_rgba(16,185,129,0.35)]'
    : isWarn
    ? 'border-amber-500/50 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9),0_0_35px_-5px_rgba(245,158,11,0.3)]'
    : 'border-indigo-500/40 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9),0_0_35px_-5px_rgba(99,102,241,0.25)]';

  return (
    <>
      {children}
      {modal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 animate-modal-backdrop">
          <div className={`relative w-full max-w-md rounded-2xl border bg-slate-900/95 p-6 space-y-4 animate-modal-bounce ${glowCls}`}>
            <div className="flex items-start gap-3.5">
              <span className="text-3xl select-none animate-icon-pop flex-shrink-0">
                {modal.isDanger ? '⚠️' : modal.type === 'confirm' ? '❓' : isSucc ? '✅' : isErr ? '❌' : 'ℹ️'}
              </span>
              <div className="flex-1 min-w-0">
                <h3 className="text-base font-bold text-slate-100 flex items-center gap-2 tracking-tight">
                  {modal.title}
                </h3>
                <div className="mt-2 text-xs text-slate-300 leading-relaxed whitespace-pre-wrap break-words">
                  {modal.message}
                </div>
              </div>
              <button
                type="button"
                onClick={() => modal.resolve(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition-all duration-150 active:scale-90 -mr-1 -mt-1"
                title="Đóng"
              >
                ✕
              </button>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-800/80">
              {modal.type === 'confirm' && (
                <button
                  type="button"
                  autoFocus
                  onClick={() => modal.resolve(false)}
                  className="btn-secondary text-xs px-3.5 py-1.5 transition-all duration-150 hover:scale-[1.02] active:scale-95"
                >
                  {modal.cancelText}
                </button>
              )}
              <button
                type="button"
                autoFocus={modal.type !== 'confirm'}
                onClick={() => modal.resolve(true)}
                className={`text-xs px-4 py-1.5 font-semibold transition-all duration-150 hover:scale-[1.02] active:scale-95 ${
                  modal.isDanger ? 'btn-danger' : 'btn-primary'
                }`}
              >
                {modal.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
