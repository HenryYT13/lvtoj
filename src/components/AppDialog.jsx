import { useEffect, useState, useRef } from 'react';
import { useLang } from '../i18n';

let dialogHandler = null;
const pendingQueue = [];

export const setDialogHandler = (fn) => {
  dialogHandler = fn;
  if (fn && pendingQueue.length > 0) {
    const next = pendingQueue.shift();
    fn(next.req).then(next.resolve, next.reject);
  }
};

const dispatchDialog = (req) => {
  if (dialogHandler) {
    return dialogHandler(req);
  }
  return new Promise((resolve, reject) => {
    pendingQueue.push({ req, resolve, reject });
  });
};

export const appAlert = (message, title = '', options = {}) => {
  return dispatchDialog({
    message: String(message ?? ''),
    title: title || '',
    type: 'alert',
    ...options,
  });
};

export const appConfirm = (message, title = '', options = {}) => {
  return dispatchDialog({
    message: String(message ?? ''),
    title: title || '',
    type: 'confirm',
    ...options,
  });
};

export const appPrompt = (message, defaultValue = '', title = '', options = {}) => {
  return dispatchDialog({
    message: String(message ?? ''),
    defaultValue: String(defaultValue ?? ''),
    title: title || '',
    type: 'prompt',
    ...options,
  });
};

// Polyfill window.alert at module load time so native browser popup NEVER shows up
if (typeof window !== 'undefined') {
  window.alert = (msg) => {
    appAlert(String(msg ?? ''));
  };
}

export function AppDialogProvider({ children }) {
  const { t } = useLang();
  const tRef = useRef(t);
  tRef.current = t;
  const [modal, setModal] = useState(null);
  const [promptVal, setPromptVal] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    setDialogHandler(({ message, title, type, confirmText, cancelText, defaultValue, isDanger }) => {
      const tr = tRef.current;
      return new Promise((resolve) => {
        setPromptVal(defaultValue || '');
        setModal({
          message,
          title: title || (type === 'confirm' ? tr('dlg_confirm') : type === 'prompt' ? tr('dlg_prompt') : tr('dlg_notice')),
          type: type || 'alert',
          confirmText: confirmText || (type === 'confirm' ? tr('dlg_confirm') : type === 'prompt' ? tr('dlg_agree') : tr('dlg_ok')),
          cancelText: cancelText || tr('common_cancel'),
          isDanger: Boolean(isDanger),
          resolve: (val) => {
            setModal(null);
            resolve(val);
            // Process next queued dialog if any
            if (pendingQueue.length > 0 && dialogHandler) {
              const next = pendingQueue.shift();
              dialogHandler(next.req).then(next.resolve, next.reject);
            }
          },
        });
      });
    });

    return () => {
      // Do not clear dialogHandler on fast refresh / unmount to avoid dropping pending popups
    };
  }, []);

  useEffect(() => {
    if (modal?.type === 'prompt' && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [modal]);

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
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 animate-modal-backdrop"
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              modal.resolve(modal.type === 'prompt' ? null : false);
            }
          }}
        >
          <div className={`relative w-full max-w-md rounded-2xl border bg-slate-900/95 p-6 space-y-4 animate-modal-bounce ${glowCls}`}>
            <div className="flex items-start gap-3.5">
              <span className="text-3xl select-none animate-icon-pop flex-shrink-0">
                {modal.isDanger ? '⚠️' : modal.type === 'confirm' ? '❓' : modal.type === 'prompt' ? '✏️' : isSucc ? '✅' : isErr ? '❌' : 'ℹ️'}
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
                onClick={() => modal.resolve(modal.type === 'prompt' ? null : false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition-all duration-150 active:scale-90 -mr-1 -mt-1"
                title={t('dlg_close')}
              >
                ✕
              </button>
            </div>

            {modal.type === 'prompt' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  modal.resolve(promptVal);
                }}
                className="space-y-3"
              >
                <input
                  ref={inputRef}
                  type="text"
                  className="input w-full text-xs font-mono"
                  value={promptVal}
                  onChange={(e) => setPromptVal(e.target.value)}
                />
              </form>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-800/80">
              {(modal.type === 'confirm' || modal.type === 'prompt') && (
                <button
                  type="button"
                  onClick={() => modal.resolve(modal.type === 'prompt' ? null : false)}
                  className="btn-secondary text-xs px-3.5 py-1.5 transition-all duration-150 hover:scale-[1.02] active:scale-95"
                >
                  {modal.cancelText}
                </button>
              )}
              <button
                type="button"
                autoFocus={modal.type !== 'prompt'}
                onClick={() => modal.resolve(modal.type === 'prompt' ? promptVal : true)}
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
