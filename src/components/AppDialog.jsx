import { useEffect, useState } from 'react';

let dialogHandler = null;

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
  return Promise.resolve(window.alert(message));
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
  return Promise.resolve(window.confirm(message));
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

  return (
    <>
      {children}
      {modal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="relative w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-start gap-3">
              <span className="text-2xl mt-0.5 select-none">
                {modal.isDanger ? '⚠️' : modal.type === 'confirm' ? '❓' : modal.message?.includes('✅') ? '✅' : modal.message?.includes('Lỗi') ? '❌' : 'ℹ️'}
              </span>
              <div className="flex-1 min-w-0">
                <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                  {modal.title}
                </h3>
                <div className="mt-2 text-xs text-slate-300 leading-relaxed whitespace-pre-wrap break-words">
                  {modal.message}
                </div>
              </div>
              <button
                type="button"
                onClick={() => modal.resolve(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition -mr-1 -mt-1"
              >
                ✕
              </button>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
              {modal.type === 'confirm' && (
                <button
                  type="button"
                  autoFocus
                  onClick={() => modal.resolve(false)}
                  className="btn-secondary text-xs px-3.5 py-1.5"
                >
                  {modal.cancelText}
                </button>
              )}
              <button
                type="button"
                autoFocus={modal.type !== 'confirm'}
                onClick={() => modal.resolve(true)}
                className={`text-xs px-4 py-1.5 font-semibold ${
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
