import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { appAlert } from './AppDialog';

export default function ContestProctor() {
  const { user } = useAuth();
  const location = useLocation();
  const nav = useNavigate();

  const [activeContest, setActiveContest] = useState(null);
  const [needsFullscreen, setNeedsFullscreen] = useState(false);
  const [kickedMessage, setKickedMessage] = useState('');

  const armedRef = useRef(false);
  const graceUntilRef = useRef(0);
  const kickingRef = useRef(false);

  // Extract contest ID from /contests/:id or /problems/:pid?contest=:id
  const getContestIdFromRoute = () => {
    const m = location.pathname.match(/^\/contests\/(\d+)/);
    if (m) return Number(m[1]);
    if (location.pathname.startsWith('/problems/')) {
      const sp = new URLSearchParams(location.search);
      const cid = sp.get('contest');
      if (cid && /^\d+$/.test(cid)) return Number(cid);
    }
    return null;
  };

  const contestId = getContestIdFromRoute();

  // Check if user is a non-admin participant in an active contest
  useEffect(() => {
    let cancelled = false;
    if (!contestId || !user || user.role === 'admin') {
      armedRef.current = false;
      setActiveContest(null);
      setNeedsFullscreen(false);
      if (document.fullscreenElement && !contestId) {
        document.exitFullscreen().catch(() => {});
      }
      return;
    }

    api(`/contests/${contestId}`)
      .then((c) => {
        if (cancelled) return;
        if (c && c.status === 'active' && c.unlocked) {
          setActiveContest(c);
          if (document.fullscreenElement) {
            armedRef.current = true;
            setNeedsFullscreen(false);
          } else {
            // Try automatic fullscreen; if blocked by browser, show fullscreen gate
            document.documentElement
              .requestFullscreen()
              .then(() => {
                if (!cancelled) {
                  graceUntilRef.current = Date.now() + 800;
                  armedRef.current = true;
                  setNeedsFullscreen(false);
                }
              })
              .catch(() => {
                if (!cancelled) {
                  armedRef.current = false;
                  setNeedsFullscreen(true);
                }
              });
          }
        } else {
          armedRef.current = false;
          setActiveContest(null);
          setNeedsFullscreen(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          armedRef.current = false;
          setActiveContest(null);
          setNeedsFullscreen(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [contestId, user?.id, user?.role]);

  // Monitor fullscreen exit, tab switch, or app switch
  useEffect(() => {
    if (!activeContest || !user || user.role === 'admin') return;

    const triggerKick = async (reason) => {
      if (!armedRef.current || kickingRef.current) return;
      if (Date.now() < graceUntilRef.current) return;
      kickingRef.current = true;
      armedRef.current = false;
      setNeedsFullscreen(false);

      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
      let draftPayload = { reason };
      try {
        const rawDraft = sessionStorage.getItem('lvtoj_active_draft');
        if (rawDraft) {
          const parsed = JSON.parse(rawDraft);
          if (Number(parsed?.contestId) === Number(activeContest.id) && parsed?.sourceCode?.trim()) {
            draftPayload = {
              reason,
              problem_id: parsed.problemId,
              language: parsed.language || 'cpp17',
              source_code: parsed.sourceCode,
            };
          }
        }
        sessionStorage.removeItem('lvtoj_active_draft');
      } catch {
        // ignore storage errors
      }
      let autoSubId = null;
      try {
        const res = await api(`/contests/${activeContest.id}/leave?reason=${encodeURIComponent(reason)}`, {
          method: 'POST',
          body: draftPayload,
        });
        autoSubId = res?.submission_id || null;
      } catch {
        // ignore network error
      }
      setActiveContest(null);
      setKickedMessage(
        `Bạn đã bị thoát khỏi kỳ thi "${activeContest.title}" do: ${reason}.${
          autoSubId ? ` Code đang làm dở đã được tự động nộp (#${autoSubId}).` : ''
        }`
      );
      kickingRef.current = false;
      nav('/contests', { replace: true });
    };

    const onFullscreenChange = () => {
      if (!document.fullscreenElement && armedRef.current) {
        triggerKick('Thoát chế độ toàn màn hình');
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden && armedRef.current) {
        triggerKick('Chuyển tab hoặc ẩn trình duyệt');
      }
    };

    const onWindowBlur = () => {
      if (armedRef.current) {
        setTimeout(() => {
          if (armedRef.current && !document.hasFocus()) {
            triggerKick('Chuyển sang ứng dụng hoặc cửa sổ khác');
          }
        }, 150);
      }
    };

    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('blur', onWindowBlur);

    // Block right-click, copying problem statement, and DevTools shortcuts during active contest
    document.body.classList.add('select-none');
    const onContextMenu = (e) => {
      e.preventDefault();
    };
    const onCopyCut = (e) => {
      if (!e.target?.closest?.('.monaco-editor')) {
        e.preventDefault();
      }
    };
    const onKeyDown = (e) => {
      const k = (e.key || '').toUpperCase();
      if (
        k === 'F12' ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && ['I', 'J', 'C', 'K'].includes(k)) ||
        ((e.ctrlKey || e.metaKey) && k === 'U')
      ) {
        e.preventDefault();
      }
    };
    document.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('copy', onCopyCut);
    document.addEventListener('cut', onCopyCut);
    window.addEventListener('keydown', onKeyDown, true);

    return () => {
      document.body.classList.remove('select-none');
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', onWindowBlur);
      document.removeEventListener('contextmenu', onContextMenu);
      document.removeEventListener('copy', onCopyCut);
      document.removeEventListener('cut', onCopyCut);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [activeContest?.id, user?.id, user?.role]);

  const enterFullscreen = async () => {
    try {
      await document.documentElement.requestFullscreen();
      graceUntilRef.current = Date.now() + 800;
      armedRef.current = true;
      setNeedsFullscreen(false);
    } catch {
      appAlert('Trình duyệt từ chối chế độ toàn màn hình. Vui lòng cho phép toàn màn hình để tiếp tục thi.', 'Yêu cầu toàn màn hình', { isDanger: true });
    }
  };

  const leaveVoluntarily = async () => {
    if (!activeContest) return;
    armedRef.current = false;
    setNeedsFullscreen(false);
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    try {
      await api(`/contests/${activeContest.id}/leave?reason=${encodeURIComponent('Người dùng tự thoát')}`, {
        method: 'POST',
      });
    } catch {
      // ignore
    }
    setActiveContest(null);
    nav('/contests', { replace: true });
  };

  return (
    <>
      {needsFullscreen && activeContest && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 animate-modal-backdrop">
          <div className="max-w-md w-full rounded-2xl border border-amber-500/40 bg-slate-900/95 p-6 text-center shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9),0_0_35px_-5px_rgba(245,158,11,0.25)] space-y-4 animate-modal-bounce">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/15 text-2xl animate-icon-pop">
              🔒
            </div>
            <h2 className="text-lg font-bold text-white">Chế độ thi toàn màn hình</h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Kỳ thi <strong>{activeContest.title}</strong> yêu cầu bật chế độ toàn màn hình. Nếu bạn thoát toàn màn hình
              hoặc chuyển sang tab/ứng dụng khác, hệ thống sẽ tự động cho bạn thoát khỏi kỳ thi.
            </p>
            <div className="flex flex-col gap-2 pt-2">
              <button
                type="button"
                onClick={enterFullscreen}
                className="btn-primary w-full py-2.5 text-sm font-semibold"
              >
                🖥️ Bật Toàn màn hình &amp; Làm bài
              </button>
              <button
                type="button"
                onClick={leaveVoluntarily}
                className="btn-secondary w-full py-2 text-xs text-slate-400"
              >
                Quay lại danh sách kỳ thi
              </button>
            </div>
          </div>
        </div>
      )}

      {kickedMessage && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 p-4 animate-modal-backdrop">
          <div className="max-w-md w-full rounded-2xl border border-rose-500/50 bg-slate-900/95 p-6 text-center shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9),0_0_35px_-5px_rgba(244,63,94,0.3)] space-y-4 animate-modal-bounce">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-500/20 text-2xl animate-icon-pop">
              🚨
            </div>
            <h2 className="text-lg font-bold text-rose-300">Đã thoát khỏi kỳ thi</h2>
            <p className="text-sm text-slate-200 leading-relaxed">{kickedMessage}</p>
            <button
              type="button"
              onClick={() => setKickedMessage('')}
              className="btn-primary w-full py-2 text-sm"
            >
              Đã hiểu
            </button>
          </div>
        </div>
      )}
    </>
  );
}
