import { useCallback, useEffect, useState } from 'react';
import { api } from './api';

const JUDGE_EVENT = 'lvtoj:judge-mode-changed';
const POLL_INTERVAL_MS = 15000;

export function notifyJudgeStatusChanged(snapshot = null) {
  try {
    window.dispatchEvent(new CustomEvent(JUDGE_EVENT, { detail: snapshot }));
  } catch {
    /* ignore */
  }
}

/**
 * Subscribe to live judge mode & availability from /api/judge/mode.
 * States: 'checking' | 'online' | 'degraded' | 'offline' | 'unknown'.
 * Automatically updates on polling, tab focus, and Admin Settings toggles without full reload.
 */
export function useJudgeStatus({ pollMs = POLL_INTERVAL_MS } = {}) {
  const [state, setState] = useState({
    status: 'checking', // 'checking' | 'online' | 'degraded' | 'offline' | 'unknown'
    activeMode: null,   // 'vps' | 'home' | null
    vpsJudgingMode: false,
    vpsAvailable: false,
    homeAvailable: false,
    homeHealthyNodes: 0,
    homeTotalNodes: 0,
    activeJobs: 0,
    queuedJobs: 0,
    maxConcurrentJobs: 1,
    maxQueueSize: 20,
    vpsMaxRunMemoryMb: null,
    vpsCompilerNotes: null,
    lastCheckedAt: null,
  });

  const applyData = useCallback((d) => {
    if (!d || typeof d !== 'object') {
      setState((prev) => ({ ...prev, status: 'unknown', lastCheckedAt: Date.now() }));
      return;
    }
    const rawStatus = d.active_judge_status;
    let normalized = 'unknown';
    if (rawStatus === 'online' || rawStatus === 'degraded' || rawStatus === 'offline') {
      normalized = rawStatus;
    } else if (d.active_mode === 'vps') {
      normalized = d.vps_available ? 'online' : (d.vps_status === 'degraded' ? 'degraded' : 'offline');
    } else if (d.active_mode === 'home') {
      normalized = d.home_available ? 'online' : 'offline';
    }

    setState({
      status: normalized,
      activeMode: d.active_mode || (d.vps_judging_mode ? 'vps' : 'home'),
      vpsJudgingMode: Boolean(d.vps_judging_mode),
      vpsAvailable: Boolean(d.vps_available),
      homeAvailable: Boolean(d.home_available),
      homeHealthyNodes: Number(d.home_healthy_nodes || 0),
      homeTotalNodes: Number(d.home_total_nodes || 0),
      activeJobs: Number(d.active_jobs || 0),
      queuedJobs: Number(d.queued_jobs || 0),
      maxConcurrentJobs: Number(d.max_concurrent_jobs || 1),
      maxQueueSize: Number(d.max_queue_size || 20),
      vpsMaxRunMemoryMb: d.vps_limits?.max_run_memory_mb ?? null,
      vpsCompilerNotes: d.vps_compiler_notes || null,
      lastCheckedAt: Date.now(),
    });
  }, []);

  const refresh = useCallback(async ({ showChecking = false } = {}) => {
    if (showChecking) {
      setState((prev) => ({ ...prev, status: 'checking' }));
    }
    try {
      const d = await api('/judge/mode');
      applyData(d);
    } catch {
      setState((prev) => ({ ...prev, status: 'unknown', lastCheckedAt: Date.now() }));
    }
  }, [applyData]);

  useEffect(() => {
    refresh({ showChecking: true });

    const onFocus = () => {
      if (!document.hidden) refresh();
    };
    const onChanged = (e) => {
      if (e?.detail && typeof e.detail === 'object' && 'active_mode' in e.detail) {
        refresh();
      } else {
        refresh();
      }
    };

    window.addEventListener('focus', onFocus);
    window.addEventListener(JUDGE_EVENT, onChanged);
    const timer = pollMs > 0 ? setInterval(() => {
      if (!document.hidden) refresh();
    }, pollMs) : null;

    return () => {
      window.removeEventListener('focus', onFocus);
      window.removeEventListener(JUDGE_EVENT, onChanged);
      if (timer) clearInterval(timer);
    };
  }, [pollMs, refresh]);

  return { ...state, refresh };
}
