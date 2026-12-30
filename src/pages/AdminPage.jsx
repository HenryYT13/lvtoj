import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { api, getApiBase } from '../api';
import { useAuth } from '../auth';
import { useLang } from '../i18n';
import { DifficultyLabel, ErrorBox, LANG_LABEL, Markdown, Spinner, VerdictBadge, fmtTime, toLocalDatetimeInput } from '../components/ui';
import { appAlert, appConfirm, appPrompt } from '../components/AppDialog';
import SubmissionModal from '../components/SubmissionModal';
import { sanitizeStatement } from '../utils/statementSanitizer';
import { validateStatementWithKatex } from '../utils/statementRendererConfig';
import { normalizeMathMarkdown } from '../utils/mathNormalizer';
import { generateDraftTests, hasCompleteVerifiedTests, canPublishDraft } from '../utils/testgenQueue.js';
import { EXAM_CATEGORIES, EXAM_YEARS, VIETNAM_PROVINCES_63 } from '../constants/provinces';
import { notifyJudgeStatusChanged } from '../judgeStatus';
import AdminTestIntegrity from '../components/AdminTestIntegrity';
import AdminBackupRecovery from '../components/AdminBackupRecovery';

const EXAM_ROUND_META = {
  'Tuyển sinh 10 Chuyên': { label: 'TS10', prefix: 'TS10' },
  'HSG THCS': { label: 'HSG THCS', prefix: 'HSGT' },
  'HSG THPT': { label: 'HSG THPT', prefix: 'HSGT' },
  'HSG Quốc gia': { label: 'HSG Quốc gia', prefix: 'HSGQG' },
  'Chọn Đội tuyển': { label: 'Chọn ĐT', prefix: 'DTQG' },
  'Đề luyện Đội tuyển': { label: 'Đề luyện Đội tuyển', prefix: 'DLDT' },
  'Olympic 30/4': { label: 'Olympic 30/4', prefix: 'OLY304' },
  'Tin học trẻ': { label: 'Tin học trẻ', prefix: 'THT' },
  'Duyên hải Bắc Bộ': { label: 'Duyên hải Bắc Bộ', prefix: 'DHBB' },
  'Trại hè Hùng Vương': { label: 'Trại hè Hùng Vương', prefix: 'THHV' },
};

function toPascalSlug(text) {
  const clean = (text || '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const words = clean.match(/[A-Za-z0-9]+/g) || [];
  return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join('') || 'ToanQuoc';
}

function buildExamTitleAndCode(category, year, organizer, schoolYear) {
  const meta = EXAM_ROUND_META[category] || { label: category || 'HSG', prefix: 'EXAM' };
  const m = String(schoolYear || '').match(/(20\d\d)\s*[-–/]\s*(20\d\d)/);
  const y2 = m ? Number(m[2]) : Number(year || 2026);
  const y1 = m ? Number(m[1]) : y2 - 1;
  const syDisplay = `${y1} - ${y2}`;
  const yrSlug = `${String(y1).slice(-2)}${String(y2).slice(-2)}`;
  const orgClean = (organizer || 'Toàn quốc').trim();
  const isGeneric = !orgClean || orgClean === 'Toàn quốc' || orgClean === 'Không xác định';
  const hasPrefix = /^(Tỉnh|Thành phố|TP\.?|Trường)/i.test(orgClean);
  const orgDisplay = isGeneric || hasPrefix ? orgClean || 'Toàn quốc' : `Tỉnh / Thành phố ${orgClean}`;
  const orgSlug = toPascalSlug(orgClean.replace(/^(Tỉnh|Thành phố|TP\.?)\s*/i, ''));
  return {
    title: `${meta.label} | ${syDisplay} | ${orgDisplay}`,
    code: `${meta.prefix}-${orgSlug}-${yrSlug}`,
  };
}

const tabCls = ({ isActive }) =>
  `px-3 py-1.5 rounded-md text-sm font-medium transition ${
    isActive ? 'bg-slate-800 text-emerald-400 font-bold' : 'text-slate-400 hover:text-white'
  }`;

export default function AdminPage() {
  const { t } = useLang();
  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-4 flex items-center gap-2 overflow-x-auto border-b border-slate-800 pb-3 whitespace-nowrap">
        <h1 className="mr-4 text-xl font-bold text-slate-100 shrink-0">{t('admin_title')}</h1>
        <NavLink end to="/admin" className={tabCls}>
          📘 {t('admin_tab_problems')}
        </NavLink>
        <NavLink to="/admin/exams" className={tabCls}>
          📚 {t('admin_tab_exams')}
        </NavLink>
        <NavLink to="/admin/contests" className={tabCls}>
          🏁 {t('admin_tab_contests')}
        </NavLink>
        <NavLink to="/admin/submissions" className={tabCls}>
          📋 {t('admin_tab_subs')}
        </NavLink>
        <NavLink to="/admin/users" className={tabCls}>
          👥 {t('admin_tab_users')}
        </NavLink>
        <NavLink to="/admin/comments" className={tabCls}>
          💬 {t('admin_tab_comments')}
        </NavLink>
        <NavLink to="/admin/notifications" className={tabCls}>
          📢 {t('admin_tab_notifications')}
        </NavLink>
        <NavLink to="/admin/backup" className={tabCls}>
          💾 {t('admin_tab_backup')}
        </NavLink>
        <NavLink to="/admin/integrity" className={tabCls}>
          🛡️ {t('admin_tab_integrity')}
        </NavLink>
        <NavLink to="/admin/settings" className={tabCls}>
          ⚙️ {t('admin_tab_settings')}
        </NavLink>
      </div>

      <Routes>
        <Route index element={<AdminProblems />} />
        <Route path="problems/new" element={<ProblemEditor />} />
        <Route path="problems/:id" element={<ProblemEditor />} />

        <Route path="exams" element={<AdminExams />} />
        <Route path="exams/new" element={<ExamEditor />} />
        <Route path="exams/:id" element={<ExamEditor />} />

        <Route path="contests" element={<AdminContests />} />
        <Route path="contests/new" element={<ContestEditor />} />
        <Route path="contests/:id" element={<ContestEditor />} />

        <Route path="submissions" element={<AdminSubmissions />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="comments" element={<AdminComments />} />
        <Route path="notifications" element={<AdminNotifications />} />
        <Route path="backup" element={<AdminBackup />} />
        <Route path="integrity" element={<AdminTestIntegrity />} />
        <Route path="settings" element={<AdminSettings />} />
      </Routes>
    </div>
  );
}

// ==========================================
// 1. ADMIN PROBLEMS
// ==========================================
function ThemisImportModal({ open, onClose, onSuccess }) {
  const [tab, setTab] = useState('server'); // 'server' | 'client'
  const [serverPath, setServerPath] = useState('/Users/vinhkhuong/Desktop/Đề ôn/Đề HSG/Bắc Ninh/2025-2026/Test');
  const [category, setCategory] = useState('Đề thi HSG Bắc Ninh 2025 - 2026');
  const [isPublic, setIsPublic] = useState(false);
  const [serverScan, setServerScan] = useState(null);
  const [clientProblems, setClientProblems] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [msg, setMsg] = useState('');

  if (!open) return null;

  const scanServer = async () => {
    if (!serverPath.trim()) return;
    setBusy(true);
    setError(null);
    setMsg('');
    try {
      const res = await api('/problems/themis/scan', {
        method: 'POST',
        body: { path: serverPath.trim() },
      });
      setServerScan(res);
      setMsg(`Quét thành công: Phát hiện ${res.count} bài tập trong thư mục.`);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  const importServer = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await api('/problems/themis/import', {
        method: 'POST',
        body: { path: serverPath.trim(), category, is_public: isPublic },
      });
      onSuccess?.(res);
      onClose();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  const onClientFolder = async (e) => {
    const files = [...e.target.files];
    if (!files.length) return;
    setBusy(true);
    setError(null);
    setMsg('Đang phân tích cấu trúc thư mục...');
    try {
      const probMap = {};
      for (const f of files) {
        const rel = (f.webkitRelativePath || f.name).replace(/\\/g, '/');
        const parts = rel.split('/').filter(Boolean);
        const fileName = parts[parts.length - 1];
        if (fileName.startsWith('.') || rel.includes('/all_test_') || rel.includes('__MACOSX')) continue;

        const m = fileName.match(/^(.*?)\.(inp|in|input|out|ans|output|ok)$/i);
        if (!m) continue;

        const baseName = m[1];
        const ext = m[2].toLowerCase();
        const kind = ['inp', 'in', 'input'].includes(ext) ? 'input_data' : 'expected_output';

        let probName = 'PROBLEM';
        let testName = baseName;

        if (parts.length >= 3) {
          const parentDir = parts[parts.length - 2];
          if (/^test\d+/i.test(parentDir) || /^\d+$/.test(parentDir)) {
            testName = parentDir;
            probName = parts[parts.length - 3] || parts[0];
          } else {
            probName = parts[parts.length - 2];
          }
        } else if (parts.length === 2) {
          if (/^test\d+/i.test(parts[0])) {
            testName = parts[0];
            probName = baseName.toUpperCase();
          } else {
            probName = parts[0];
          }
        }

        probName = probName.toUpperCase();
        if (!probMap[probName]) {
          probMap[probName] = {
            code: probName,
            title: `Bài ${probName}`,
            io_filename: baseName.toUpperCase(),
            tests: {},
          };
        }
        if (!probMap[probName].tests[testName]) {
          probMap[probName].tests[testName] = {
            name: testName,
            is_sample: /^(test_?0*0|0|sample)$/i.test(testName),
          };
        }
        try {
          probMap[probName].tests[testName][kind] = await f.text();
        } catch (err) {
          console.error(err);
        }
      }

      const problemList = Object.values(probMap).map((p) => {
        const sortedKeys = Object.keys(p.tests).sort((a, b) =>
          a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
        );
        const testArray = sortedKeys.map((k) => ({
          input_data: p.tests[k].input_data || '',
          expected_output: p.tests[k].expected_output || '',
          is_sample: !!p.tests[k].is_sample,
        }));
        if (!testArray.some((t) => t.is_sample) && testArray.length > 0) {
          testArray[0].is_sample = true;
        }
        return {
          code: p.code,
          title: p.title,
          io_filename: p.io_filename,
          test_cases: testArray,
        };
      });

      setClientProblems(problemList);
      setMsg(`Đã nhận diện ${problemList.length} bài tập từ trình duyệt.`);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  const importClient = async () => {
    if (!clientProblems.length) return;
    setBusy(true);
    setError(null);
    try {
      const payload = {
        problems: clientProblems.map((p) => ({
          code: p.code,
          title: p.title,
          statement_md: `### ${p.title}\n\n*Đang cập nhật đề bài...*`,
          difficulty: 'medium',
          tags: 'HSG,Themis',
          category,
          points: 100.0,
          is_public: isPublic,
          time_limit_ms: 1000,
          memory_limit_mb: 1024,
          io_filename: p.io_filename,
          sample_input: p.test_cases.find((t) => t.is_sample)?.input_data || '',
          sample_output: p.test_cases.find((t) => t.is_sample)?.expected_output || '',
          test_cases: p.test_cases.map((t, idx) => ({ ...t, order_index: idx })),
        })),
      };
      const res = await api('/problems/bulk-create', { method: 'POST', body: payload });
      onSuccess?.(res);
      onClose();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 animate-modal-backdrop">
      <div className="card w-full max-w-2xl border border-emerald-500/40 bg-slate-900/95 p-6 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9),0_0_35px_-5px_rgba(16,185,129,0.25)] rounded-2xl space-y-4 max-h-[90vh] overflow-y-auto animate-modal-bounce">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <span>⚡</span> Nhập đề thi Themis / Cả thư mục Test
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Tự động phân tách từng bài, ghép đôi file <code>.inp/.out</code> trong từng thư mục <code>TestXX</code> mà không cần gộp phẳng.
            </p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white text-lg">
            ✕
          </button>
        </div>

        {/* Tab mode */}
        <div className="flex border-b border-slate-800 gap-4 text-xs font-semibold">
          <button
            className={`pb-2 border-b-2 transition ${
              tab === 'server' ? 'border-emerald-400 text-emerald-400' : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
            onClick={() => setTab('server')}
          >
            💻 Thư mục trên Máy chủ (Server Path)
          </button>
          <button
            className={`pb-2 border-b-2 transition ${
              tab === 'client' ? 'border-emerald-400 text-emerald-400' : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
            onClick={() => setTab('client')}
          >
            📁 Tải lên thư mục từ Máy tính (Browser Upload)
          </button>
        </div>

        <ErrorBox error={error} />
        {msg && <p className="text-xs text-emerald-400 bg-emerald-950/40 border border-emerald-800/60 p-2 rounded">{msg}</p>}

        {/* Category & Visibility */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-slate-950/50 p-3 rounded border border-slate-800 text-xs">
          <div>
            <label className="block text-slate-400 mb-1 font-medium">Nhóm bài tập / Kỳ thi:</label>
            <input
              type="text"
              className="input text-xs"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Ví dụ: Đề thi HSG Bắc Ninh 2025 - 2026"
            />
          </div>
          <div className="flex items-end pb-2">
            <label className="flex items-center gap-2 cursor-pointer text-slate-300">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
                className="rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-0"
              />
              <span>Công khai trên Danh sách bài tập (Public)</span>
            </label>
          </div>
        </div>

        {/* Server tab */}
        {tab === 'server' && (
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Đường dẫn thư mục chứa các bài thi hoặc bài tập trên máy chủ:
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  className="input font-mono text-xs flex-1"
                  value={serverPath}
                  onChange={(e) => setServerPath(e.target.value)}
                  placeholder="/Users/vinhkhuong/Desktop/Đề ôn/Đề HSG/Bắc Ninh/2025-2026/Test"
                />
                <button className="btn-secondary text-xs px-3 whitespace-nowrap" onClick={scanServer} disabled={busy}>
                  {busy ? 'Đang quét...' : '🔍 Quét thư mục'}
                </button>
              </div>
            </div>

            {serverScan?.problems?.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-300">
                  Danh sách bài tập được phát hiện ({serverScan.problems.length}):
                </p>
                <div className="max-h-48 overflow-y-auto border border-slate-800 rounded bg-slate-950/70 p-2 text-xs space-y-1">
                  {serverScan.problems.map((p) => (
                    <div key={p.code} className="flex items-center justify-between py-1 px-2 hover:bg-slate-800/50 rounded">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-sky-400">{p.code}</span>
                        <span className="text-slate-400 text-[11px] font-mono">
                          (I/O: {p.io_filename ? `${p.io_filename.toUpperCase()}.INP / ${p.io_filename.toUpperCase()}.OUT` : 'stdin / stdout'})
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-emerald-400 font-mono">
                          {p.test_count} tests
                        </span>
                        <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-amber-300 font-mono">
                          {p.sample_count} sample
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Client tab */}
        {tab === 'client' && (
          <div className="space-y-3">
            <div className="rounded border border-dashed border-slate-700 p-6 text-center bg-slate-950/50">
              <label className="btn-primary text-xs cursor-pointer inline-flex items-center gap-2">
                📁 Chọn thư mục đề thi từ máy tính
                <input
                  type="file"
                  webkitdirectory=""
                  directory=""
                  multiple
                  className="hidden"
                  onChange={onClientFolder}
                />
              </label>
              <p className="text-[11px] text-slate-400 mt-2">
                Chọn thư mục gốc của kỳ thi (chứa các folder con <code>DOIXUNG</code>, <code>NGUYENTO</code>...) hoặc folder của 1 bài.
              </p>
            </div>

            {clientProblems.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-300">
                  Bài tập đã quét từ máy tính ({clientProblems.length}):
                </p>
                <div className="max-h-48 overflow-y-auto border border-slate-800 rounded bg-slate-950/70 p-2 text-xs space-y-1">
                  {clientProblems.map((p) => (
                    <div key={p.code} className="flex items-center justify-between py-1 px-2 hover:bg-slate-800/50 rounded">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-sky-400">{p.code}</span>
                        <span className="text-slate-400 text-[11px] font-mono">
                          (I/O: {p.io_filename ? `${p.io_filename.toUpperCase()}.INP / ${p.io_filename.toUpperCase()}.OUT` : 'stdin / stdout'})
                        </span>
                      </div>
                      <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-emerald-400 font-mono">
                        {p.test_cases.length} tests
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Footer actions */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-800 pt-3">
          <button className="btn-secondary text-xs" onClick={onClose} disabled={busy}>
            Đóng
          </button>
          {tab === 'server' && (
            <button
              className="btn-primary text-xs"
              onClick={importServer}
              disabled={busy || !serverScan?.problems?.length}
            >
              {busy ? 'Đang nạp dữ liệu...' : `🚀 Tiến hành Import (${serverScan?.problems?.length || 0} bài)`}
            </button>
          )}
          {tab === 'client' && (
            <button
              className="btn-primary text-xs"
              onClick={importClient}
              disabled={busy || !clientProblems.length}
            >
              {busy ? 'Đang nạp dữ liệu...' : `🚀 Tiến hành Import (${clientProblems.length} bài)`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function AiTestGenModal({
  isOpen,
  onClose,
  statementMd,
  problemTitle,
  problemId = null,
  onApplyTests,
  onPublished = null,
  initialTests,
  initialJobId = null,
}) {
  const { t } = useLang();
  const [defaultCount, setDefaultCount] = useState(40);
  const [maxCount, setMaxCount] = useState(100);
  const [count, setCount] = useState(40);
  const [customPrompt, setCustomPrompt] = useState('');
  const [preserveExisting, setPreserveExisting] = useState(Boolean(problemId));
  const [busy, setBusy] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState(null);
  const [publishMsg, setPublishMsg] = useState('');
  const [jobState, setJobState] = useState(null);
  const [generatedTests, setGeneratedTests] = useState(initialTests || null);
  const [selectedIndices, setSelectedIndices] = useState(new Set(initialTests ? initialTests.map((_, i) => i) : []));
  const pollTimerRef = useRef(null);
  const pollVersionRef = useRef(0);

  const stopPolling = () => {
    pollVersionRef.current += 1;
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  useEffect(() => {
    if (!isOpen) {
      stopPolling();
      return;
    }
    setPreserveExisting(Boolean(problemId));
    setError(null);
    setPublishMsg('');
    api('/problems/testgen/config')
      .then((cfg) => {
        const def = Number(cfg?.default_test_count) || 40;
        const max = Number(cfg?.max_test_count) || 100;
        setDefaultCount(def);
        setMaxCount(max);
        setCount((prev) => (prev ? Math.min(prev, max) : def));
      })
      .catch(() => {});

    setBusy(false);
    setJobState(null);
    if (initialTests && initialTests.length > 0) {
      setGeneratedTests(initialTests);
      setSelectedIndices(new Set(initialTests.map((_, i) => i)));
    } else {
      setGeneratedTests(null);
      setSelectedIndices(new Set());
      setJobState(null);
    }
    if (initialJobId) {
      setBusy(true);
      schedulePoll(initialJobId);
    }
    return () => stopPolling();
  }, [isOpen, initialTests, problemId, initialJobId]);

  if (!isOpen) return null;

  const isPollingStatus = (st) => st === 'pending' || st === 'running' || st === 'retry_wait';
  const isExactSuccess = Boolean(
    jobState &&
      jobState.status === 'completed' &&
      Number(jobState.verified_count) === Number(jobState.requested_count)
  );
  const canReplaceSafely = !jobState || isExactSuccess;

  const schedulePoll = (jobId) => {
    stopPolling();
    const version = pollVersionRef.current;
    pollTimerRef.current = setTimeout(async () => {
      try {
        const data = await api(`/admin/test-integrity/testgen/jobs/${jobId}?include_tests=true`);
        if (version !== pollVersionRef.current) return;
        setJobState(data);
        const staged = data.tests || [];
        if (staged.length > 0) {
          setGeneratedTests(staged);
          setSelectedIndices(new Set(staged.map((_, i) => i)));
        }
        if (isPollingStatus(data.status)) {
          schedulePoll(jobId);
        } else {
          setBusy(false);
        }
      } catch (e) {
        if (version !== pollVersionRef.current) return;
        setError(e);
        setBusy(false);
      }
    }, 2500);
  };

  const handleGenerate = async () => {
    if (!statementMd || !statementMd.trim()) {
      setError(t('tg_empty_statement_err'));
      return;
    }
    setBusy(true);
    setError(null);
    setPublishMsg('');
    let reqCount = Number(count) || defaultCount;
    if (customPrompt && customPrompt.trim()) {
      const match =
        customPrompt.match(/(?:gen|tạo|sinh|lấy|làm|cho|yêu cầu)\s*(\d+)\s*test/i) ||
        customPrompt.match(/(\d+)\s*(?:bộ\s*)?test(?:case)?/i);
      if (match && match[1]) {
        const parsed = parseInt(match[1], 10);
        if (parsed >= 1 && parsed <= maxCount) {
          reqCount = parsed;
          setCount(parsed);
        }
      }
    }
    try {
      const data = await api('/admin/test-integrity/testgen/jobs', {
        method: 'POST',
        body: {
          statement_md: statementMd,
          count: reqCount,
          custom_prompt: customPrompt.trim() || null,
          problem_id: problemId ? Number(problemId) : null,
          preserve_existing_tests: Boolean(problemId && preserveExisting),
          synchronous: false,
        },
      });
      setJobState(data);
      const staged = data.tests || [];
      setGeneratedTests(staged.length > 0 ? staged : null);
      setSelectedIndices(new Set(staged.map((_, i) => i)));
      if (isPollingStatus(data.status)) {
        schedulePoll(data.job_id);
      } else {
        setBusy(false);
      }
    } catch (e) {
      setError(e);
      setBusy(false);
    }
  };

  const handleResume = async () => {
    if (!jobState?.job_id) return;
    setBusy(true);
    setError(null);
    try {
      const data = await api(`/admin/test-integrity/testgen/jobs/${jobState.job_id}/resume`, {
        method: 'POST',
      });
      setJobState(data);
      if (isPollingStatus(data.status)) {
        schedulePoll(data.job_id);
      } else {
        setBusy(false);
      }
    } catch (e) {
      setError(e);
      setBusy(false);
    }
  };

  const handlePublishAtomic = async (approveContest = false) => {
    if (!jobState?.job_id || !problemId || !isExactSuccess) return;
    setPublishing(true);
    setError(null);
    try {
      const res = await api(`/admin/test-integrity/testgen/jobs/${jobState.job_id}/publish`, {
        method: 'POST',
        body: {
          problem_id: Number(problemId),
          approve_contest_changes: approveContest,
          rejudge_affected: true,
        },
      });
      setPublishMsg(t('tg_publish_success', { count: res.published_count }));
      if (onPublished) onPublished(res);
    } catch (e) {
      if (!approveContest && (e?.status === 409 || String(e?.message || '').toLowerCase().includes('contest'))) {
        const confirmed = await appConfirm(t('tg_publish_contest_confirm'));
        if (confirmed) {
          setPublishing(false);
          return handlePublishAtomic(true);
        }
      } else {
        setError(e);
      }
    } finally {
      setPublishing(false);
    }
  };

  const toggleSelect = (i) => {
    setSelectedIndices((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIndices.size === (generatedTests?.length || 0)) {
      setSelectedIndices(new Set());
    } else {
      setSelectedIndices(new Set(generatedTests.map((_, i) => i)));
    }
  };

  const handleApply = (mode) => {
    if (!generatedTests?.length) return;
    if (mode === 'replace' && !canReplaceSafely) {
      appAlert(
        t('tg_incomplete_replace_blocked', { requested: jobState?.requested_count || count }),
        t('tg_status_incomplete')
      );
      return;
    }
    const selected = generatedTests.filter((_, i) => selectedIndices.has(i));
    if (!selected.length) {
      appAlert(t('tg_no_test_selected_err'), t('tg_no_test_selected_title'));
      return;
    }
    onApplyTests(selected, mode, jobState);
    onClose();
  };

  const resetToConfig = () => {
    stopPolling();
    setBusy(false);
    setJobState(null);
    setGeneratedTests(null);
    setSelectedIndices(new Set());
    setPublishMsg('');
    setError(null);
  };

  const statusBadgeClass = (st) => {
    if (st === 'completed' && isExactSuccess) return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50';
    if (st === 'failed') return 'bg-rose-500/20 text-rose-300 border-rose-500/50';
    if (st === 'incomplete' || st === 'retry_wait') return 'bg-amber-500/20 text-amber-300 border-amber-500/50';
    return 'bg-sky-500/20 text-sky-300 border-sky-500/50';
  };

  const statusLabel = (st) => {
    if (st === 'completed' && !isExactSuccess) return t('tg_status_incomplete');
    return t(`tg_status_${st || 'pending'}`);
  };

  const progressPct = jobState
    ? Math.min(100, Math.round(((jobState.verified_count || 0) / Math.max(1, jobState.requested_count || 1)) * 100))
    : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 animate-modal-backdrop">
      <div className="card w-full max-w-3xl border border-emerald-500/40 bg-slate-900/95 p-6 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9),0_0_35px_-5px_rgba(16,185,129,0.25)] rounded-2xl space-y-4 max-h-[92vh] flex flex-col animate-modal-bounce">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <span className="text-emerald-400">⚡</span> {t('tg_modal_title')}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {t('tg_modal_subtitle')}{' '}
              <strong className="text-slate-200">{problemTitle || t('tg_default_problem')}</strong>
            </p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white text-lg font-bold">
            ✕
          </button>
        </div>

        <ErrorBox error={error} />
        {publishMsg && (
          <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/40 px-3 py-2 text-xs text-emerald-300 font-medium">
            ✅ {publishMsg}
          </div>
        )}

        {/* Live Progress Tracker */}
        {jobState && (
          <div className="rounded-xl border border-slate-700/80 bg-slate-950/90 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-slate-200 flex items-center gap-2">
                {isPollingStatus(jobState.status) && <Spinner />}
                <span>{t('tg_live_header', { id: jobState.job_id })}</span>
              </div>
              <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold font-mono ${statusBadgeClass(jobState.status)}`}>
                {statusLabel(jobState.status)}
              </span>
            </div>

            {/* Progress bar */}
            <div className="space-y-1">
              <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    isExactSuccess
                      ? 'bg-emerald-500'
                      : jobState.status === 'failed'
                        ? 'bg-rose-500'
                        : jobState.status === 'incomplete'
                          ? 'bg-amber-500'
                          : 'bg-sky-500'
                  }`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <div className="text-xs font-medium text-slate-200">
                {isExactSuccess
                  ? t('tg_progress_exact_success', {
                      verified: jobState.verified_count,
                      requested: jobState.requested_count,
                    })
                  : isPollingStatus(jobState.status)
                    ? t('tg_progress_generating', {
                        verified: jobState.verified_count,
                        requested: jobState.requested_count,
                        remaining: jobState.remaining_count,
                      })
                    : jobState.status === 'failed'
                      ? t('tg_progress_failed_warn', {
                          verified: jobState.verified_count,
                          requested: jobState.requested_count,
                        })
                      : t('tg_progress_incomplete_warn', {
                          verified: jobState.verified_count,
                          requested: jobState.requested_count,
                        })}
              </div>
              {jobState.status_message && (
                <div className="text-[11px] font-mono text-slate-400">{jobState.status_message}</div>
              )}
            </div>

            {/* 6 Live Counters */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center font-mono">
              <div className="rounded bg-slate-900 border border-slate-800 p-1.5">
                <div className="text-[10px] font-sans text-slate-400">{t('tg_stat_requested')}</div>
                <div className="text-sm font-bold text-slate-100">{jobState.requested_count}</div>
              </div>
              <div className="rounded bg-slate-900 border border-slate-800 p-1.5">
                <div className="text-[10px] font-sans text-slate-400">{t('tg_stat_candidates')}</div>
                <div className="text-sm font-bold text-sky-300">{jobState.generated_candidates_count}</div>
              </div>
              <div className="rounded bg-emerald-950/30 border border-emerald-500/30 p-1.5">
                <div className="text-[10px] font-sans text-emerald-300">{t('tg_stat_verified')}</div>
                <div className="text-sm font-bold text-emerald-400">
                  {jobState.verified_count}/{jobState.requested_count}
                </div>
              </div>
              <div className="rounded bg-rose-950/20 border border-rose-500/30 p-1.5">
                <div className="text-[10px] font-sans text-rose-300">{t('tg_stat_rejected')}</div>
                <div className="text-sm font-bold text-rose-400">{jobState.rejected_count}</div>
              </div>
              <div className="rounded bg-amber-950/20 border border-amber-500/30 p-1.5">
                <div className="text-[10px] font-sans text-amber-300">{t('tg_stat_duplicates')}</div>
                <div className="text-sm font-bold text-amber-300">{jobState.duplicate_count}</div>
              </div>
              <div className="rounded bg-slate-900 border border-slate-800 p-1.5">
                <div className="text-[10px] font-sans text-slate-400">{t('tg_stat_remaining')}</div>
                <div className="text-sm font-bold text-slate-200">{jobState.remaining_count}</div>
              </div>
            </div>

            {/* Resume button when incomplete/failed/retry_wait */}
            {jobState.can_resume && !isPollingStatus(jobState.status) && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {jobState.error_message && (
                  <span className="text-[11px] text-rose-300 font-mono truncate max-w-md">{jobState.error_message}</span>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleResume}
                  className="btn-primary text-xs px-3 py-1.5 bg-amber-600 hover:bg-amber-500 font-bold"
                >
                  {busy
                    ? t('tg_resuming_btn')
                    : t('tg_resume_btn', { remaining: jobState.remaining_count })}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Configuration Toolbar */}
        {!generatedTests && !jobState ? (
          <div className="space-y-4 py-2 flex-1 overflow-y-auto">
            <div className="bg-slate-950/60 p-4 rounded-lg border border-slate-800 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  {t('tg_count_label', { default: defaultCount })}
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {[10, 20, 30, 40, 50].map((num) => (
                    <button
                      key={num}
                      type="button"
                      className={`px-3 py-1.5 rounded text-xs font-bold font-mono transition ${
                        count === num
                          ? 'bg-emerald-500 text-slate-950 shadow'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                      onClick={() => setCount(num)}
                    >
                      {num} tests
                    </button>
                  ))}
                  <div className="flex items-center gap-1.5 text-xs text-slate-400">
                    <span>{t('tg_custom_label')}</span>
                    <input
                      type="number"
                      min={1}
                      max={maxCount}
                      value={count}
                      onChange={(e) => setCount(Math.max(1, Math.min(maxCount, Number(e.target.value) || 1)))}
                      className="input w-16 text-xs font-mono py-1 text-center"
                    />
                    <span className="text-[11px] text-slate-500">{t('tg_max_hint', { max: maxCount })}</span>
                  </div>
                </div>
                {count !== defaultCount && (
                  <p className="text-[11px] text-amber-300 mt-1.5">
                    {t('tg_custom_override_note', { count, default: defaultCount })}
                  </p>
                )}
              </div>

              {problemId && (
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={preserveExisting}
                    onChange={(e) => setPreserveExisting(e.target.checked)}
                    className="rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-0"
                  />
                  <span>{t('tg_preserve_existing_label')}</span>
                </label>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">{t('tg_prompt_label')}</label>
                <textarea
                  className="input text-xs w-full min-h-[70px] resize-none"
                  placeholder={t('tg_prompt_placeholder')}
                  value={customPrompt}
                  onChange={(e) => setCustomPrompt(e.target.value)}
                />
              </div>

              <div className="text-[11px] text-slate-400 bg-sky-950/30 border border-sky-800/40 p-2.5 rounded">
                💡 {t('tg_tip_text')}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className="btn-secondary text-xs" onClick={onClose} disabled={busy}>
                {t('tg_cancel_btn')}
              </button>
              <button
                type="button"
                className="btn-primary text-xs flex items-center gap-2 bg-gradient-to-r from-emerald-600 to-sky-600 hover:from-emerald-500 hover:to-sky-500 border-none px-4 py-2 font-bold"
                onClick={handleGenerate}
                disabled={busy}
              >
                {busy ? (
                  <>
                    <Spinner />
                    <span>{t('tg_starting_btn')}</span>
                  </>
                ) : (
                  <span>{t('tg_start_btn', { count })}</span>
                )}
              </button>
            </div>
          </div>
        ) : (
          /* Results list */
          <div className="flex-1 flex flex-col min-h-0 space-y-3">
            <div className="flex items-center justify-between bg-slate-950/80 p-2.5 rounded border border-slate-800 text-xs">
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-200">
                  <input
                    type="checkbox"
                    checked={selectedIndices.size === (generatedTests?.length || 0) && (generatedTests?.length || 0) > 0}
                    onChange={toggleSelectAll}
                    className="rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-0"
                  />
                  <span>
                    {t('tg_select_all', { selected: selectedIndices.size, total: generatedTests?.length || 0 })}
                  </span>
                </label>
              </div>

              <button
                type="button"
                className="btn-secondary text-xs px-2.5 py-1"
                onClick={resetToConfig}
              >
                {t('tg_reconfigure_btn')}
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1 min-h-[220px] max-h-[420px]">
              {(generatedTests || []).map((tItem, idx) => {
                const isSelected = selectedIndices.has(idx);
                return (
                  <div
                    key={idx}
                    className={`rounded border p-3 text-xs space-y-2 transition ${
                      isSelected
                        ? 'border-emerald-500/40 bg-slate-950'
                        : 'border-slate-800 bg-slate-950/40 opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelect(idx)}
                          className="rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-0 cursor-pointer"
                        />
                        <span className="font-mono font-bold text-emerald-400">Test #{idx + 1}</span>
                        {tItem.is_sample && (
                          <span className="bg-sky-500/20 text-sky-300 border border-sky-500/40 px-1.5 py-0.2 rounded text-[10px]">
                            {t('tg_sample_badge')}
                          </span>
                        )}
                        {tItem.category && (
                          <span className="bg-slate-800 text-slate-300 border border-slate-700 px-1.5 py-0.2 rounded text-[10px] font-mono">
                            {tItem.category}
                          </span>
                        )}
                        {tItem.integrity_status === 'VERIFIED' && (
                          <span className="bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 px-1.5 py-0.2 rounded text-[10px]">
                            ✓ {t('tg_verified_badge')}
                          </span>
                        )}
                        {tItem.note && (
                          <span className="text-slate-400 text-[11px] italic">({tItem.note})</span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                      <div>
                        <span className="text-[10px] text-slate-500 uppercase font-sans font-semibold block mb-0.5">Input</span>
                        <pre className="bg-slate-900 p-2 rounded border border-slate-800 text-slate-200 max-h-32 overflow-auto whitespace-pre">
                          {tItem.input_data}
                        </pre>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 uppercase font-sans font-semibold block mb-0.5">Expected Output</span>
                        <pre className="bg-slate-900 p-2 rounded border border-slate-800 text-emerald-300 max-h-32 overflow-auto whitespace-pre">
                          {tItem.expected_output}
                        </pre>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-800 pt-3">
              <button type="button" className="btn-secondary text-xs" onClick={onClose}>
                {t('tg_close_btn')}
              </button>
              {problemId && isExactSuccess && (
                <button
                  type="button"
                  className="btn-primary text-xs bg-sky-600 hover:bg-sky-500 font-bold"
                  onClick={() => handlePublishAtomic(false)}
                  disabled={publishing}
                >
                  {publishing
                    ? t('tg_publishing_btn')
                    : t('tg_publish_atomic_btn', { count: jobState.verified_count })}
                </button>
              )}
              <button
                type="button"
                className="btn-secondary text-xs border-emerald-500/50 text-emerald-300 hover:bg-emerald-950/50"
                onClick={() => handleApply('append')}
                disabled={selectedIndices.size === 0 || isPollingStatus(jobState?.status)}
              >
                {t('tg_append_btn', { count: selectedIndices.size })}
              </button>
              <button
                type="button"
                className="btn-primary text-xs bg-emerald-600 hover:bg-emerald-500 font-bold disabled:opacity-40"
                onClick={() => handleApply('replace')}
                disabled={selectedIndices.size === 0 || !canReplaceSafely || isPollingStatus(jobState?.status)}
                title={!canReplaceSafely ? t('tg_incomplete_replace_blocked', { requested: jobState?.requested_count || count }) : ''}
              >
                {t('tg_replace_btn', { count: selectedIndices.size })}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Pdf2MarkdownModal({ open, onClose, onSuccess }) {
  const [exams, setExams] = useState([]);
  const [activeExamIdx, setActiveExamIdx] = useState(0);
  const [activeProbIdx, setActiveProbIdx] = useState(0);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [preview, setPreview] = useState(true);
  const [copied, setCopied] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [showAiGenModal, setShowAiGenModal] = useState(false);
  const [pipelineStep, setPipelineStep] = useState('');
  const [pipelineProgress, setPipelineProgress] = useState(0);

  // Custom Groq API key option (saved locally)
  const [customApiKey, setCustomApiKey] = useState(() => {
    try {
      return localStorage.getItem('oj_user_groq_key') || '';
    } catch {
      return '';
    }
  });
  const [showKeyInput, setShowKeyInput] = useState(false);
  const fileInputRef = useRef(null);
  const previewRef = useRef(null);

  useEffect(() => {
    if (previewRef.current) {
      previewRef.current.scrollTop = 0;
    }
  }, [activeProbIdx, activeExamIdx]);

  if (!open) return null;

  const activeExam = exams[activeExamIdx] || null;
  const activeProb = activeExam?.problems?.[activeProbIdx] || null;

  const startBatchPipeline = async (filesToProcess) => {
    if (!filesToProcess || filesToProcess.length === 0) return;
    setBusy(true);
    setError(null);
    setPipelineProgress(0);

    const newExams = [];
    const totalFiles = filesToProcess.length;

    for (let fIdx = 0; fIdx < totalFiles; fIdx++) {
      const curFile = filesToProcess[fIdx];
      const fileProgressBase = (fIdx / totalFiles) * 100;
      const fileProgressSpan = (1 / totalFiles) * 100;

      setPipelineStep(`📄 [Tệp ${fIdx + 1}/${totalFiles}: ${curFile.name}] Đang đọc và tách đề thi PDF bằng AI...`);
      setPipelineProgress(Math.round(fileProgressBase + fileProgressSpan * 0.15));

      try {
        const formData = new FormData();
        formData.append('file', curFile);
        if (customApiKey.trim()) {
          formData.append('api_key', customApiKey.trim());
        }

        const res = await api('/problems/pdf2md', {
          method: 'POST',
          body: formData,
        });

        if (!res?.problems || res.problems.length === 0) {
          throw new Error(`Tệp ${curFile.name}: Không nhận diện được bài tập nào từ PDF.`);
        }

        const totalProbs = res.problems.length;
        setPipelineStep(
          `⚡ [Tệp ${fIdx + 1}/${totalFiles}: ${curFile.name}] Đang xếp hàng sinh 40 test case cho từng bài (${totalProbs} bài)...`
        );
        setPipelineProgress(Math.round(fileProgressBase + fileProgressSpan * 0.25));

        let completedTestsCount = 0;
        const problemsWithTests = [];
        // One generation job at a time: concurrent synchronous requests starve SQLite/API workers.
        for (const [pIdx, p] of res.problems.entries()) {
          const rawMd = p.markdown || '';
          const cleanMd = sanitizeStatement(normalizeMathMarkdown(rawMd, 'vi'), p.io_filename || p.code, 'vi');
          p.markdown = cleanMd;

          // Strip score from title if present
          if (p.title) {
            p.title = p.title
              .replace(/\s*\(\s*(?:\d+[,\.]\d+|\d+)\s*(?:điểm|đ)\s*\)\s*/gi, ' ')
              .replace(/\s+([.:])/g, '$1')
              .replace(/\s*-\s*/g, ' - ')
              .replace(/\s{2,}/g, ' ')
              .replace(/^(?:Bài|Câu|BÀI|CÂU|Problem|Task)\s*\d+\s+([A-Za-zÀ-ỹ0-9])/i, '$1: $2')
              .trim();
          }

          const probCode = (p.code || `Bài ${pIdx + 1}`).toUpperCase();
          let tests = [];
          let testgenStatus = 'incomplete';
          let verifiedCount = 0;
          let requestedCount = 40;
          let testgenJobId = null;
          try {
            const testPayload = {
              statement_md: cleanMd,
            };
            if (customApiKey.trim()) {
              testPayload.api_key = customApiKey.trim();
            }
            const testData = await generateDraftTests(api, testPayload, {
              onProgress: (job) => {
                testgenJobId = job.job_id || testgenJobId;
                setPipelineStep(`⚡ [Tệp ${fIdx + 1}/${totalFiles}] ${probCode}: ${job.verified_count || 0}/${job.requested_count || 40} — ${job.status_message || job.status}`);
              },
            });
            testgenJobId = testData.job_id || testgenJobId;
            requestedCount = Number(testData.requested_count) || 40;
            verifiedCount = Number(testData.verified_count ?? (testData.tests || []).length);
            testgenStatus =
              testData.status === 'completed' && verifiedCount === requestedCount &&
              hasCompleteVerifiedTests(testData.tests, requestedCount) ? 'completed' : 'incomplete';
            tests = (testData.tests || []).slice(0, requestedCount);
          } catch (testErr) {
            testgenStatus = 'failed';
            console.warn(`Lỗi khi sinh test cho bài ${probCode}:`, testErr);
          }

          completedTestsCount++;
          const statusTag =
            testgenStatus === 'completed'
              ? `${verifiedCount}/${requestedCount} ✓`
              : `${verifiedCount}/${requestedCount} (INCOMPLETE)`;
          setPipelineStep(
            `⚡ [Tệp ${fIdx + 1}/${totalFiles}: ${curFile.name}] Đã xử lý ${completedTestsCount}/${totalProbs} bài (${probCode}: ${statusTag})...`
          );
          setPipelineProgress(
            Math.round(fileProgressBase + fileProgressSpan * (0.25 + 0.7 * (completedTestsCount / totalProbs)))
          );

          problemsWithTests.push({
            ...p,
            tests,
            testgen_status: testgenStatus,
            testgen_requested_count: requestedCount,
            testgen_job_id: testgenJobId,
          });
        }

        const examObj = {
          id: `exam-${Date.now()}-${fIdx}-${Math.random().toString(36).substr(2, 5)}`,
          file: curFile,
          filename: curFile.name,
          exam_info: {
            title: res.exam_info?.title || curFile.name.replace(/\.[^/.]+$/, ''),
            category: res.exam_info?.category || 'HSG THPT',
            year: Number(res.exam_info?.year) || 2025,
            organizer: res.exam_info?.organizer || 'Toàn quốc',
            scope: res.exam_info?.scope || 'Toàn quốc',
          },
          problems: problemsWithTests,
          isSaved: false,
        };
        newExams.push(examObj);
      } catch (fileErr) {
        console.error(`Lỗi khi xử lý file ${curFile.name}:`, fileErr);
        setError(fileErr);
      }
    }

    setPipelineProgress(100);
    const incomplete = newExams.flatMap(ex => ex.problems).filter(p => p.testgen_status !== 'completed').length;
    setPipelineStep(incomplete ? `Đã tách ${newExams.length} đề thi; ${incomplete} bài còn thiếu test. Kiểm tra và tiếp tục sinh trước khi nạp.` : `✓ Hoàn thành! Đã tách ${newExams.length} đề thi và sinh đủ test.`);
    await new Promise((r) => setTimeout(r, 600));

    if (newExams.length > 0) {
      setExams((prev) => {
        const next = [...prev, ...newExams];
        return next;
      });
      setActiveExamIdx(exams.length);
      setActiveProbIdx(0);
    }
    setBusy(false);
    setPipelineStep('');
  };

  const isContestFile = (f) => {
    const name = (f.name || '').toLowerCase();
    return (
      name.endsWith('.pdf') ||
      name.endsWith('.docx') ||
      f.type === 'application/pdf' ||
      f.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
  };

  const onFileChange = (e) => {
    const selected = Array.from(e.target.files || []).filter(isContestFile);
    if (selected.length > 0) {
      e.target.value = '';
      startBatchPipeline(selected);
    }
  };

  const updateActiveExamInfo = (field, val) => {
    setExams((prev) => {
      const copy = [...prev];
      if (!copy[activeExamIdx]) return prev;
      const nextInfo = {
        ...copy[activeExamIdx].exam_info,
        [field]: val,
      };
      if (['category', 'year', 'organizer', 'school_year'].includes(field)) {
        const auto = buildExamTitleAndCode(
          nextInfo.category,
          nextInfo.year,
          nextInfo.organizer,
          nextInfo.school_year
        );
        nextInfo.title = auto.title;
        nextInfo.code = auto.code;
      }
      copy[activeExamIdx] = {
        ...copy[activeExamIdx],
        exam_info: nextInfo,
      };
      return copy;
    });
  };

  const updateMarkdown = (val) => {
    setExams((prev) => {
      const copy = [...prev];
      if (!copy[activeExamIdx]) return prev;
      const probs = [...copy[activeExamIdx].problems];
      if (!probs[activeProbIdx]) return prev;
      const current = probs[activeProbIdx];
      probs[activeProbIdx] = current.markdown === val ? current : {
        ...current, markdown: val, testgen_status: 'stale', testgen_job_id: null,
      };
      copy[activeExamIdx] = { ...copy[activeExamIdx], problems: probs };
      return copy;
    });
  };

  const updateActiveProblem = (field, val) => {
    setExams((prev) => {
      const copy = [...prev];
      if (!copy[activeExamIdx]) return prev;
      const probs = [...copy[activeExamIdx].problems];
      const cur = probs[activeProbIdx];
      if (!cur) return prev;
      const next = { ...cur };
      if (field === 'code') {
        const clean = val.toUpperCase().replace(/[^A-Z0-9_-]/g, '');
        const prevCode = (cur.code || '').toUpperCase();
        const prevIo = (cur.io_filename || '').replace(/\.(inp|out|in)$/i, '').toUpperCase();
        next.code = clean;
        if (!prevIo || prevIo === prevCode) {
          next.io_filename = clean;
        }
      } else if (field === 'io_filename') {
        next.io_filename = val.toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      } else {
        next[field] = val;
      }
      probs[activeProbIdx] = next;
      copy[activeExamIdx] = { ...copy[activeExamIdx], problems: probs };
      return copy;
    });
  };

  const downloadSingle = (prob) => {
    const blob = new Blob([prob.markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = prob.filename || `${prob.code}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadAllActiveExam = () => {
    if (!activeExam?.problems) return;
    activeExam.problems.forEach((p, i) => {
      setTimeout(() => downloadSingle(p), i * 200);
    });
  };

  const downloadAllExams = () => {
    let delay = 0;
    exams.forEach((ex) => {
      (ex.problems || []).forEach((p) => {
        setTimeout(() => downloadSingle(p), delay);
        delay += 200;
      });
    });
  };

  const copyMarkdown = async (prob) => {
    await navigator.clipboard.writeText(prob.markdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleApplyPdfAiTests = (newTests, mode, job) => {
    setExams((prev) => {
      const copy = [...prev];
      if (!copy[activeExamIdx]) return prev;
      const probs = [...copy[activeExamIdx].problems];
      if (!probs[activeProbIdx]) return prev;
      const cur = probs[activeProbIdx];
      const existing = cur.tests || [];
      const updated = mode === 'replace' ? newTests : [...existing, ...newTests];
      const requested = cur.testgen_requested_count || 40;
      const verified = hasCompleteVerifiedTests(updated, requested) &&
        ((mode === 'replace' && job?.status === 'completed' && Number(job.requested_count) === requested) ||
          (cur.testgen_status === 'completed' && !job && mode === 'replace'));
      probs[activeProbIdx] = { ...cur, tests: updated,
        testgen_status: verified ? 'completed' : 'incomplete',
        testgen_job_id: null,
      };
      copy[activeExamIdx] = { ...copy[activeExamIdx], problems: probs };
      return copy;
    });
    setSavedMsg(
      `Đã tạo thành công ${newTests.length} test case cho bài ${activeProb?.code}! Nhấn "🚀 Nạp đề thi vào Thư viện" để lưu kèm bộ test.`
    );
    setTimeout(() => setSavedMsg(''), 4000);
  };

  const saveToProblem = async (prob) => {
    if (!prob || !activeExam) return;
    if (!canPublishDraft(prob)) {
      setError(new Error(`Bài ${prob.code} chưa đủ test hợp lệ đã kiểm định. Hãy sinh đủ trước khi nạp.`));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const testsToSave = (prob.tests || []).map((t, idx) => ({
        input_data: t.input_data,
        expected_output: t.expected_output,
        is_sample: !!t.is_sample,
        order_index: idx,
        subtask: t.subtask ?? undefined,
      }));

      const rawIo = prob.io_filename || prob.code || '';
      const cleanIo = rawIo.replace(/\.(inp|out|in)$/i, '').replace(/[^A-Za-z0-9_-]/g, '').trim().toUpperCase();
      const cleanCode = (prob.code || 'BAI').replace(/[^A-Za-z0-9_-]/g, '').trim().toUpperCase();

      const exInfo = activeExam.exam_info || {};
      const exCategory = exInfo.category || prob.category || 'HSG THPT';
      const exYear = exInfo.year || prob.year || 2025;
      const exOrg = exInfo.organizer || 'Toàn quốc';

      await api('/problems/bulk-create', {
        method: 'POST',
        body: {
          problems: [
            {
              code: cleanCode,
              title: prob.title,
              title_en: prob.title_en || undefined,
              statement_md: sanitizeStatement(prob.markdown, cleanIo, 'vi'),
              statement_md_en: prob.markdown_en ? sanitizeStatement(prob.markdown_en, cleanIo, 'en') : undefined,
              category: exCategory,
              year: exYear,
              tags: `${exYear}, ${exOrg}, ${exCategory}`,
              difficulty: prob.difficulty || 'easy',
              points: prob.points || 100.0,
              is_public: true,
              io_filename: cleanIo || undefined,
              time_limit_ms: 1000,
              memory_limit_mb: 1024,
              test_cases: testsToSave,
            },
          ],
        },
      });
      setSavedMsg(
        `Đã tạo / cập nhật bài [${prob.code}] thành công trên hệ thống${
          testsToSave.length ? ` kèm ${testsToSave.length} test case` : ''
        }!`
      );
      setTimeout(() => setSavedMsg(''), 3000);
      onSuccess?.();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  const saveExamToLibrary = async (examToSave, targetIdx) => {
    const idx = targetIdx !== undefined ? targetIdx : activeExamIdx;
    const ex = examToSave || exams[idx];
    if (!ex?.problems?.length) return false;
    const incomplete = ex.problems.filter(p => !canPublishDraft(p));
    if (incomplete.length) {
      setError(new Error(`Chưa thể nạp đề: ${incomplete.map(p => `${p.code} (${p.tests?.length || 0}/${p.testgen_requested_count || 40})`).join(', ')} chưa đủ test hợp lệ đã kiểm định.`));
      return false;
    }

    setBusy(true);
    setError(null);
    try {
      const { exam_info, problems } = ex;
      const exCategory = exam_info?.category || 'HSG THPT';
      const exYear = exam_info?.year || 2025;
      const exOrg = exam_info?.organizer || 'Toàn quốc';
      const exTitle = exam_info?.title || `${exCategory} ${exOrg} ${exYear}`;
      const exAllowedRole =
        exam_info?.allowed_role || (exCategory === 'Đề luyện Đội tuyển' ? 'H/S đội tuyển LVT' : undefined);

      const problemsPayload = problems.map((p) => {
        const rawIo = p.io_filename || p.code || '';
        const cleanIo = rawIo.replace(/\.(inp|out|in)$/i, '').replace(/[^A-Za-z0-9_-]/g, '').trim().toUpperCase();
        const cleanCode = (p.code || 'BAI').replace(/[^A-Za-z0-9_-]/g, '').trim().toUpperCase();
        return {
          code: cleanCode,
          title: p.title,
          title_en: p.title_en || undefined,
          statement_md: sanitizeStatement(p.markdown, cleanIo, 'vi'),
          statement_md_en: p.markdown_en ? sanitizeStatement(p.markdown_en, cleanIo, 'en') : undefined,
          category: exCategory,
          year: exYear,
          tags: `${exYear}, ${exOrg}, ${exCategory}`,
          difficulty: p.difficulty || 'easy',
          points: p.points || 100.0,
          is_public: true,
          allowed_role: exAllowedRole,
          io_filename: cleanIo || undefined,
          time_limit_ms: 1000,
          memory_limit_mb: 1024,
          test_cases: (p.tests || []).map((t, tIdx) => ({
            input_data: t.input_data,
            expected_output: t.expected_output,
            is_sample: !!t.is_sample,
            order_index: tIdx,
            subtask: t.subtask ?? undefined,
          })),
        };
      });

      const createdProbs = await api('/problems/bulk-create', {
        method: 'POST',
        body: { problems: problemsPayload },
      });

      const autoExam = buildExamTitleAndCode(exCategory, exYear, exOrg, exam_info?.school_year);
      const examCode = exam_info?.code || autoExam.code;
      const finalTitle = exam_info?.title || autoExam.title;

      try {
        await api('/exams', {
          method: 'POST',
          body: {
            code: examCode,
            title: finalTitle,
            category: exCategory,
            scope: exOrg,
            organizer: exOrg,
            year: exYear,
            is_public: true,
            allowed_role: exAllowedRole,
            description: `Đề thi ${exCategory} năm ${exYear} - ${exOrg}`,
            problems: (createdProbs || []).map((cp, cpIdx) => ({
              problem_id: cp.id,
              points: problems[cpIdx]?.points || 100.0,
              order_index: cpIdx,
            })),
          },
        });
        setSavedMsg(`🎉 Đã nạp thành công ${createdProbs.length} bài và lưu Đề thi "${exTitle}" vào Thư viện đề thi!`);
      } catch (examErr) {
        setSavedMsg(`Đã nạp ${createdProbs.length} bài vào LVTOJ, nhưng chưa lưu được đề thi.`);
        setError(examErr);
        return false;
      }

      setExams((prev) => {
        const copy = [...prev];
        if (copy[idx]) {
          copy[idx] = { ...copy[idx], isSaved: true };
        }
        return copy;
      });

      setTimeout(() => setSavedMsg(''), 5000);
      onSuccess?.();
      return true;
    } catch (e) {
      setError(e);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const saveAllExamsToLibrary = async () => {
    if (!exams.length) return;
    setBusy(true);
    setError(null);
    let count = 0;
    try {
      for (let i = 0; i < exams.length; i++) {
        const ex = exams[i];
        if (ex.isSaved) continue;
        setPipelineStep(`📚 Đang nạp đề ${i + 1}/${exams.length}: "${ex.exam_info?.title}" vào LVTOJ...`);
        if (!await saveExamToLibrary(ex, i)) return;
        count++;
      }
      setSavedMsg(`🎉 Đã nạp thành công toàn bộ ${count || exams.length} đề thi vào Thư viện đề thi!`);
      setTimeout(() => setSavedMsg(''), 5000);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
      setPipelineStep('');
    }
  };

  const totalProblemCount = exams.reduce((sum, e) => sum + (e.problems?.length || 0), 0);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4 animate-modal-backdrop overflow-y-auto">
      <div
        className={`card w-full max-w-5xl border border-indigo-500/40 bg-slate-900/95 p-4 sm:p-5 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9),0_0_35px_-5px_rgba(99,102,241,0.25)] rounded-2xl space-y-3 flex flex-col overflow-hidden animate-modal-bounce ${
          exams.length > 0 ? 'h-[92vh] max-h-[94vh]' : 'max-h-[90vh]'
        }`}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-2.5">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <span>📄</span> Tách đề thi PDF / DOCX ➔ Tự động sinh test & Nạp bộ đề thi
            </h3>
            <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
              Hỗ trợ kéo thả <strong>nhiều file PDF hoặc Word (.docx)</strong> cùng lúc. Hệ thống tự động tách từng bài, chuẩn hóa LaTeX, sinh 40 test và cho phép kiểm tra trước khi nạp vào Thư viện đề thi.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white text-lg font-bold leading-none"
            aria-label="Đóng"
          >
            ✕
          </button>
        </div>

        <ErrorBox error={error} />
        {savedMsg && (
          <p className="text-xs text-emerald-400 bg-emerald-950/40 border border-emerald-800/60 p-2 rounded">
            {savedMsg}
          </p>
        )}

        {/* Upload Zone (shown when empty or processing) */}
        {exams.length === 0 ? (
          <div className="space-y-4 py-4">
            {busy ? (
              <div className="bg-slate-950/80 border border-sky-500/40 rounded-lg p-8 space-y-4 text-center shadow-lg">
                <div className="flex justify-center">
                  <Spinner className="w-8 h-8 text-sky-400" />
                </div>
                <div className="space-y-1.5">
                  <p className="text-sm font-bold text-slate-100">{pipelineStep || 'Đang xử lý đề thi...'}</p>
                  <p className="text-xs text-slate-400">
                    Hệ thống đang tự động đọc file, trích xuất Markdown và sinh sẵn 40 bộ test case cho từng bài bằng AI.
                  </p>
                </div>
                <div className="w-full bg-slate-800 rounded-full h-3 overflow-hidden max-w-md mx-auto">
                  <div
                    className="bg-gradient-to-r from-sky-500 via-indigo-500 to-emerald-400 h-3 rounded-full transition-all duration-300"
                    style={{ width: `${pipelineProgress}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-500 font-mono">{pipelineProgress}% hoàn thành</p>
              </div>
            ) : (
              <>
                <div
                  className="rounded-lg border-2 border-dashed border-slate-700 p-8 text-center bg-slate-950/60 hover:border-sky-500/60 transition cursor-pointer"
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const dropped = Array.from(e.dataTransfer.files || []).filter(isContestFile);
                    if (dropped.length > 0) {
                      startBatchPipeline(dropped);
                    }
                  }}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <div className="space-y-3">
                    <span className="text-4xl block">📥</span>
                    <div>
                      <span className="text-sm font-semibold text-slate-200 block">
                        Kéo thả một hoặc NHIỀU tệp PDF / Word (.docx) đề thi vào đây
                      </span>
                      <span className="text-xs text-slate-500 block mt-1">
                        Hệ thống sẽ tự động tách từng đề, chuẩn hóa công thức toán và sinh 40 test case cho từng bài
                      </span>
                      <div className="mt-2.5 p-2 bg-amber-950/40 border border-amber-800/40 rounded text-[11px] text-amber-300 max-w-xl mx-auto text-left leading-relaxed">
                        <strong>⚠️ Quy tắc bảo mật:</strong> Chỉ tải lên đề thi trắng (nội dung đề bài). Tuyệt đối <strong>không</strong> tải lên danh sách thí sinh, phòng thi, bảng điểm hoặc bài làm của học sinh để đảm bảo an toàn thông tin cá nhân.
                      </div>
                    </div>

                    <div className="pt-2">
                      <button
                        type="button"
                        className="btn-secondary text-xs px-4 py-2 font-semibold bg-slate-800 hover:bg-slate-700 text-sky-300 border border-sky-500/40 inline-flex items-center gap-2 shadow"
                        onClick={(e) => {
                          e.stopPropagation();
                          fileInputRef.current?.click();
                        }}
                      >
                        📂 Chọn các tệp PDF / DOCX từ máy tính (chọn nhiều file)
                      </button>
                    </div>

                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                      className="hidden"
                      onChange={onFileChange}
                    />
                  </div>
                </div>

                {/* Optional Custom Groq API Key Config */}
                <div className="bg-slate-950/80 p-3 rounded-lg border border-slate-800 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      className="text-slate-400 hover:text-slate-200 flex items-center gap-1.5 text-xs font-semibold"
                      onClick={() => setShowKeyInput(!showKeyInput)}
                    >
                      <span>🔑</span>
                      <span>{showKeyInput ? 'Ẩn cài đặt AI API Key riêng' : 'Cài đặt AI API Key riêng (DeepSeek hoặc Groq)'}</span>
                      <span className="text-[10px] text-slate-500">{showKeyInput ? '▲' : '▼'}</span>
                    </button>
                    {customApiKey && (() => {
                      const keys = customApiKey.split(',').map((k) => k.trim()).filter(Boolean);
                      const isDs = keys[0]?.startsWith('sk-');
                      return (
                        <span className="text-[10px] text-emerald-400 bg-emerald-950/40 px-1.5 py-0.5 rounded border border-emerald-800/40 font-mono">
                          {isDs ? 'DeepSeek Key riêng' : 'Groq Key riêng'}
                          {keys.length > 1 ? ` (${keys.length} keys xoay vòng)` : ''}
                        </span>
                      );
                    })()}
                  </div>
                  {showKeyInput && (
                    <div className="space-y-1.5 pt-1">
                      <input
                        type="password"
                        className="input text-xs w-full py-1.5 font-mono"
                        placeholder="Nhập 1 hoặc nhiều API key cách nhau bởi dấu phẩy (gsk_key1, gsk_key2, ...)"
                        value={customApiKey}
                        onChange={(e) => {
                          const v = e.target.value;
                          setCustomApiKey(v);
                          try {
                            if (v.trim()) localStorage.setItem('oj_user_groq_key', v.trim());
                            else localStorage.removeItem('oj_user_groq_key');
                          } catch {}
                        }}
                      />
                      <p className="text-[11px] text-slate-500">
                        💡 Hỗ trợ nhập nhiều key cách nhau bằng dấu phẩy (<code className="text-slate-400 font-mono">gsk_key1, gsk_key2, ...</code>). Hệ thống sẽ tự động xoay tua sang key tiếp theo khi một key chạm giới hạn tốc độ (Rate Limit 429).
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button className="btn-secondary text-xs" onClick={onClose} disabled={busy}>
                    Đóng
                  </button>
                </div>
              </>
            )}
          </div>
        ) : (
          /* Result Explorer & Inspector */
          <div className="flex-1 flex flex-col min-h-0 space-y-3">
            {/* Hidden file input for adding more files */}
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="hidden"
              onChange={onFileChange}
            />

            {/* Multiple Exam Tabs (when 2+ exams) */}
            {exams.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-800">
                <span className="text-xs font-bold text-slate-400 shrink-0">Danh sách đề thi ({exams.length}):</span>
                {exams.map((ex, exIdx) => (
                  <button
                    key={ex.id || exIdx}
                    type="button"
                    onClick={() => {
                      setActiveExamIdx(exIdx);
                      setActiveProbIdx(0);
                    }}
                    className={`px-3 py-1.5 text-xs rounded-md font-semibold transition shrink-0 flex items-center gap-1.5 ${
                      activeExamIdx === exIdx
                        ? 'bg-sky-600 text-white shadow-md'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    <span>📑 Đề {exIdx + 1}: {ex.exam_info?.title || ex.filename}</span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-black/40 font-mono">
                      {ex.problems?.length || 0} bài
                    </span>
                    {ex.isSaved && (
                      <span className="text-emerald-300 font-bold ml-0.5" title="Đã lưu vào Thư viện đề">
                        ✓
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}

            {/* Active Exam Metadata Form (editable) */}
            {activeExam && (
              <div className="bg-slate-950/70 p-3 rounded-lg border border-slate-800 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-sky-400 flex items-center gap-1.5">
                    <span>🏆</span> Thông tin Đề thi {exams.length > 1 ? `#${activeExamIdx + 1}` : ''} (AI tự động trích xuất từ {activeExam.filename})
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Đợt thi và Năm thi sẽ được tự động gắn vào các bài tập
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-0.5">Mã đề (Slug):</label>
                    <input
                      type="text"
                      className="input text-xs w-full py-1 font-mono font-bold text-sky-300"
                      value={
                        activeExam.exam_info?.code ??
                        buildExamTitleAndCode(
                          activeExam.exam_info?.category,
                          activeExam.exam_info?.year,
                          activeExam.exam_info?.organizer,
                          activeExam.exam_info?.school_year
                        ).code
                      }
                      onChange={(e) => updateActiveExamInfo('code', e.target.value.toUpperCase())}
                      placeholder="VD: HSG-2526-QN"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-0.5">Tên đề thi:</label>
                    <input
                      type="text"
                      className="input text-xs w-full py-1 font-medium"
                      value={activeExam.exam_info?.title || ''}
                      onChange={(e) => updateActiveExamInfo('title', e.target.value)}
                      placeholder="VD: Tuyển sinh 10 chuyên Tin Bắc Ninh 2025"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-0.5">Đợt thi (Danh mục):</label>
                    <select
                      className="input text-xs w-full py-1 font-semibold text-amber-300"
                      value={activeExam.exam_info?.category || 'HSG THPT'}
                      onChange={(e) => updateActiveExamInfo('category', e.target.value)}
                    >
                      {EXAM_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-0.5">Năm thi:</label>
                    <select
                      className="input text-xs w-full py-1 font-mono font-bold text-emerald-300"
                      value={activeExam.exam_info?.year || 2025}
                      onChange={(e) => updateActiveExamInfo('year', Number(e.target.value))}
                    >
                      {EXAM_YEARS.map((yr) => (
                        <option key={yr} value={yr}>
                          Năm {yr}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-0.5">Nơi tổ chức / Tỉnh:</label>
                    <select
                      className="input text-xs w-full py-1 font-medium"
                      value={activeExam.exam_info?.organizer || 'Toàn quốc'}
                      onChange={(e) => updateActiveExamInfo('organizer', e.target.value)}
                    >
                      {['Toàn quốc', ...VIETNAM_PROVINCES_63].map((prov) => (
                        <option key={prov} value={prov}>
                          {prov}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* Actions & Problem Tabs Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {activeExam?.problems?.map((p, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className={`px-3 py-1 rounded text-xs font-mono font-bold transition flex items-center gap-1.5 ${
                      activeProbIdx === idx
                        ? 'bg-sky-500 text-slate-950 shadow'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                    onClick={() => setActiveProbIdx(idx)}
                  >
                    <span>{p.filename || `${p.code}.md`}</span>
                    <span className="text-[10px] opacity-75 font-normal">({p.code})</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-bold ${
                        canPublishDraft(p)
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {canPublishDraft(p) ? '✓ ' : ''}
                      {p.tests?.length || 0}/{p.testgen_requested_count || 40}T
                    </span>
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  className="btn-secondary text-xs px-2 py-1 text-slate-300 hover:text-white"
                  onClick={() => fileInputRef.current?.click()}
                  title="Thêm các tệp PDF hoặc Word (.docx) khác vào danh sách"
                  disabled={busy}
                >
                  ➕ Thêm file PDF / DOCX
                </button>
                <button
                  type="button"
                  className="btn-secondary text-xs px-2 py-1 border-sky-500/40 text-sky-300"
                  onClick={downloadAllActiveExam}
                >
                  💾 Tải các .md đề này
                </button>
                {exams.length > 1 && (
                  <button
                    type="button"
                    className="btn-secondary text-xs px-2 py-1 border-sky-500/40 text-sky-300"
                    onClick={downloadAllExams}
                  >
                    📦 Tải tất cả .md ({totalProblemCount} bài)
                  </button>
                )}
                <button
                  type="button"
                  className={`btn-primary text-xs px-2.5 py-1 flex items-center gap-1 font-semibold shadow ${
                    activeExam?.isSaved ? 'bg-emerald-700 border-emerald-500' : ''
                  }`}
                  onClick={() => saveExamToLibrary(activeExam, activeExamIdx)}
                  disabled={busy}
                  title="Nạp các bài của đề này vào hệ thống và tạo Đề thi trong Thư viện đề thi"
                >
                  <span>{activeExam?.isSaved ? '✓ Đã nạp đề này' : '🚀 Nạp đề này vào Thư viện'}</span>
                </button>
                {exams.length > 1 && (
                  <button
                    type="button"
                    className="btn-primary text-xs px-2.5 py-1 bg-gradient-to-r from-emerald-600 to-sky-600 hover:from-emerald-500 hover:to-sky-500 flex items-center gap-1 font-semibold shadow"
                    onClick={saveAllExamsToLibrary}
                    disabled={busy}
                    title="Nạp tất cả các đề và tất cả các bài vào hệ thống"
                  >
                    <span>📚 Nạp TẤT CẢ ({exams.length} đề) vào Thư viện</span>
                  </button>
                )}
              </div>
            </div>

            {/* Active Problem View */}
            {activeProb && (
              <div className="flex-1 flex flex-col min-h-0 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950/60 p-2.5 rounded border border-slate-800 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1">
                      <span className="text-[11px] text-slate-400">Slug:</span>
                      <input
                        type="text"
                        className="input text-xs py-0.5 px-2 w-28 font-bold text-sky-400 font-mono"
                        value={activeProb.code || ''}
                        onChange={(e) => updateActiveProblem('code', e.target.value)}
                        placeholder="MÃ BÀI"
                        title="Đổi mã bài (slug)"
                      />
                    </div>
                    <span className="text-slate-200 font-medium">{activeProb.title}</span>
                    <div className="flex items-center gap-1 text-slate-400 font-mono text-[11px]">
                      <span>I/O:</span>
                      <input
                        type="text"
                        className="input text-[11px] py-0.5 px-1.5 w-24 font-mono text-slate-200"
                        value={(activeProb.io_filename ?? activeProb.code ?? '')
                          .replace(/\.(inp|out|in)$/i, '')
                          .replace(/[^A-Za-z0-9_-]/g, '')
                          .toUpperCase()}
                        onChange={(e) => updateActiveProblem('io_filename', e.target.value)}
                        placeholder="STDIN"
                        title="Tên file .INP / .OUT"
                      />
                      <span>.INP / .OUT</span>
                    </div>
                    <span className="rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 px-2 py-0.5 text-[11px] font-medium">
                      🏷️ {activeExam?.exam_info?.category || 'HSG THPT'}
                    </span>
                    <span className="rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 text-[11px] font-mono font-bold">
                      📅 {activeExam?.exam_info?.year || 2025}
                    </span>
                    {activeExam?.exam_info?.organizer && activeExam.exam_info.organizer !== 'Toàn quốc' && (
                      <span className="rounded bg-sky-500/15 text-sky-300 border border-sky-500/30 px-2 py-0.5 text-[11px]">
                        📍 {activeExam.exam_info.organizer}
                      </span>
                    )}
                    <span
                      className={`rounded px-2 py-0.5 text-[11px] font-bold border ${
                        activeProb.difficulty === 'hard'
                          ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                          : activeProb.difficulty === 'medium'
                          ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                          : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      }`}
                    >
                      {activeProb.difficulty === 'hard' ? 'Khó' : activeProb.difficulty === 'medium' ? 'Trung bình' : 'Dễ'}
                    </span>
                    <span className="rounded bg-slate-800 text-slate-300 border border-slate-700 px-1.5 py-0.5 text-[11px] font-mono">
                      💾 1024 MB
                    </span>
                    <span className="rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 px-1.5 py-0.5 text-[11px] font-semibold">
                      🌐 Công khai
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="flex border border-slate-700 rounded overflow-hidden text-[11px]">
                      <button
                        className={`px-2 py-0.5 ${preview ? 'bg-slate-700 text-white font-bold' : 'bg-slate-900 text-slate-400'}`}
                        onClick={() => setPreview(true)}
                      >
                        👁 Xem trước
                      </button>
                      <button
                        className={`px-2 py-0.5 ${!preview ? 'bg-slate-700 text-white font-bold' : 'bg-slate-900 text-slate-400'}`}
                        onClick={() => setPreview(false)}
                      >
                        ✏️ Markdown
                      </button>
                    </div>

                    <button
                      type="button"
                      className="btn-secondary text-xs px-2 py-1 border-sky-500/40 text-sky-300 hover:bg-sky-950/40 font-semibold"
                      onClick={() => {
                        const cleaned = sanitizeStatement(activeProb.markdown, activeProb.io_filename || activeProb.code);
                        updateMarkdown(cleaned);
                      }}
                      title="Chuẩn hóa công thức toán LaTeX, tiêu đề và thay thế placeholder tên file"
                    >
                      ✨ Chuẩn hóa LaTeX
                    </button>
                    <button className="btn-secondary text-xs px-2 py-1" onClick={() => copyMarkdown(activeProb)}>
                      {copied ? '✓ Đã chép!' : '📋 Chép MD'}
                    </button>
                    <button className="btn-secondary text-xs px-2 py-1" onClick={() => downloadSingle(activeProb)}>
                      💾 Tải {activeProb.code}.md
                    </button>
                    <button
                      type="button"
                      className={`btn-secondary text-xs px-2.5 py-1 flex items-center gap-1 font-semibold ${
                        canPublishDraft(activeProb)
                          ? 'border-emerald-500/60 bg-emerald-950/40 text-emerald-300 hover:bg-emerald-900/40'
                          : 'border-amber-500/50 text-amber-300 hover:bg-amber-950/40'
                      }`}
                      onClick={() => setShowAiGenModal(true)}
                      title="Xem danh sách test hoặc sinh lại test"
                    >
                      <span>⚡ {canPublishDraft(activeProb) ? 'Đã đủ test' : 'Tiếp tục sinh test'} ({activeProb.tests?.length || 0}/{activeProb.testgen_requested_count || 40})</span>
                    </button>
                    <button className="btn-primary text-xs px-2.5 py-1" onClick={() => saveToProblem(activeProb)} disabled={busy}>
                      🚀 Nạp vào LVTOJ
                    </button>
                  </div>
                </div>

                <div
                  ref={previewRef}
                  className="flex-1 min-h-[160px] overflow-y-auto rounded border border-slate-800 bg-slate-950 p-4 text-xs [&>*:first-child]:mt-0"
                >
                  {preview ? (
                    <Markdown>{activeProb.markdown || ''}</Markdown>
                  ) : (
                    <textarea
                      className="w-full h-full min-h-[160px] bg-transparent font-mono text-xs text-slate-200 resize-none focus:outline-none leading-relaxed"
                      value={activeProb.markdown || ''}
                      onChange={(e) => updateMarkdown(e.target.value)}
                    />
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        <AiTestGenModal
          key={`${activeExam?.id || 'draft'}:${activeProbIdx}`}
          isOpen={showAiGenModal}
          initialJobId={activeProb?.testgen_job_id || null}
          onClose={() => setShowAiGenModal(false)}
          statementMd={activeProb?.markdown || ''}
          problemTitle={activeProb?.title || activeProb?.code || ''}
          onApplyTests={handleApplyPdfAiTests}
          initialTests={activeProb?.tests}
        />
      </div>
    </div>,
    document.body
  );
}


function AdminProblems() {
  const [problems, setProblems] = useState(null);
  const [error, setError] = useState(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showPdfModal, setShowPdfModal] = useState(false);
  const [batchPartitioning, setBatchPartitioning] = useState(false);

  const load = () =>
    api('/problems?include_private=true')
      .then(setProblems)
      .catch(setError);

  useEffect(() => {
    load();
  }, []);

  const del = async (p) => {
    if (!await appConfirm(`Xóa bài ${p.code}? Thao tác này cũng xóa toàn bộ test case và bài nộp liên quan.`, 'Xóa bài tập', { isDanger: true })) return;
    try {
      await api(`/problems/${p.id}`, { method: 'DELETE' });
      load();
    } catch (e) {
      setError(e);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-400">
          Quản lý toàn bộ bài tập trong hệ thống (bao gồm cả bài công khai và bài riêng tư trong kỳ thi).
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={batchPartitioning}
            onClick={async () => {
              const ok = await appConfirm(
                'Hệ thống sẽ đọc lại đề bài của TẤT CẢ bài tập và phân test theo Subtask tương ứng. Bạn có chắc chắn muốn thực hiện?',
                '🤖 Phân test Subtask tự động'
              );
              if (!ok) return;
              try {
                setBatchPartitioning(true);
                const res = await api('/problems/ai-partition-all-subtasks', { method: 'POST' });
                if (res?.ok) {
                  await appAlert(
                    `✅ Thành công! Đã cập nhật ${res.updated_problems}/${res.total_problems} bài tập (đã phân ${res.total_assigned_tests} test).`,
                    'Hoàn thành phân test'
                  );
                  load();
                }
              } catch (e) {
                await appAlert('Lỗi: ' + (e.message || 'Không thể thực hiện'), 'Thất bại');
              } finally {
                setBatchPartitioning(false);
              }
            }}
            className="btn-secondary text-xs flex items-center gap-1.5 border-indigo-500/40 text-indigo-300 hover:bg-indigo-950/40"
            title="Đọc lại đề bài tất cả các bài tập và tự động phân test theo Subtask"
          >
            <span>🤖</span> {batchPartitioning ? 'Đang phân tích...' : 'Phân test Subtask tự động (Tất cả bài)'}
          </button>
          <button
            onClick={() => setShowPdfModal(true)}
            className="btn-secondary text-xs flex items-center gap-1.5 border-sky-500/40 text-sky-300 hover:bg-sky-950/40"
          >
            <span>📄</span> Tách đề từ PDF (PDF ➔ .md)
          </button>
          <button
            onClick={() => setShowImportModal(true)}
            className="btn-secondary text-xs flex items-center gap-1.5 border-emerald-500/40 text-emerald-300 hover:bg-emerald-950/40"
          >
            <span>⚡</span> Nhập đề thi Themis (Thư mục Test)
          </button>
          <Link to="/admin/problems/new" className="btn-primary text-xs">
            + Thêm bài mới
          </Link>
        </div>
      </div>

      <ThemisImportModal
        open={showImportModal}
        onClose={() => setShowImportModal(false)}
        onSuccess={() => {
          load();
        }}
      />

      <Pdf2MarkdownModal
        open={showPdfModal}
        onClose={() => setShowPdfModal(false)}
        onSuccess={() => {
          load();
        }}
      />

      <ErrorBox error={error} />

      <div className="card overflow-x-auto border border-slate-800">
        <table className="table-oj">
          <thead>
            <tr className="bg-slate-900/90 text-slate-400 text-xs uppercase">
              <th className="w-12 text-center">Trạng thái</th>
              <th>Mã bài</th>
              <th>Tiêu đề</th>
              <th>Nhóm</th>
              <th className="text-right">Điểm</th>
              <th>Độ khó</th>
              <th className="text-right">Hành động</th>
            </tr>
          </thead>
          <tbody>
            {!problems && !error && (
              <tr>
                <td colSpan={7} className="py-8 text-center">
                  <Spinner />
                </td>
              </tr>
            )}
            {problems?.map((p) => (
              <tr key={p.id} className="border-b border-slate-800/60 hover:bg-slate-800/40">
                <td className="text-center">
                  {p.is_public ? (
                    <span className="rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 px-1.5 py-0.5 text-[10px] font-bold">
                      Public
                    </span>
                  ) : (
                    <span className="rounded bg-fuchsia-500/10 text-fuchsia-300 border border-fuchsia-500/30 px-1.5 py-0.5 text-[10px] font-bold">
                      Private
                    </span>
                  )}
                </td>
                <td className="font-mono text-xs font-semibold text-sky-400">{p.code}</td>
                <td className="text-slate-100 font-medium">{p.title}</td>
                <td className="text-xs text-slate-400">{p.category || 'Chưa phân loại'}</td>
                <td className="text-right font-mono text-xs text-slate-200">{p.points}</td>
                <td>
                  <DifficultyLabel value={p.difficulty} />
                </td>
                <td className="space-x-1.5 text-right whitespace-nowrap">
                  <Link to={`/problems/${p.id}`} className="btn-secondary text-xs px-2.5 py-1">
                    Xem
                  </Link>
                  <Link to={`/admin/problems/${p.id}`} className="btn-secondary text-xs px-2.5 py-1">
                    Sửa
                  </Link>
                  <button
                    type="button"
                    className="btn-secondary text-xs px-2.5 py-1 border-amber-500/40 text-amber-300 hover:bg-amber-950/40"
                    title="Chấm lại toàn bộ bài nộp của bài này"
                    onClick={async () => {
                      if (!await appConfirm(`Chấm lại toàn bộ bài nộp của [${p.code}]?`, 'Xác nhận Rejudge')) return;
                      try {
                        const r = await api(`/problems/${p.id}/rejudge`, { method: 'POST' });
                        await appAlert(`Đã bắt đầu chấm lại ${r.total} bài nộp của [${p.code}]!`, 'Đang chấm lại');
                      } catch (e) {
                        setError(e);
                      }
                    }}
                  >
                    🔄 Rejudge
                  </button>
                  <button
                    type="button"
                    className="btn-secondary text-xs px-2 py-1 border-sky-500/40 text-sky-300"
                    title="Xuất đề bài ra Word (.docx)"
                    onClick={async () => {
                      const token = localStorage.getItem('oj_token');
                      const res = await fetch(`${getApiBase()}/problems/${p.id}/export-docx`, {
                        headers: token ? { Authorization: `Bearer ${token}` } : {},
                      });
                      if (!res.ok) { appAlert('Xuất DOCX thất bại (' + res.status + ')', 'Lỗi xuất file'); return; }
                      const blob = await res.blob();
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `${p.code}.docx`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                  >
                    📄 DOCX
                  </button>
                  <button
                    type="button"
                    className="btn-secondary text-xs px-2 py-1 border-emerald-500/40 text-emerald-300"
                    title="Xuất bộ test chuẩn Themis (.zip)"
                    onClick={async () => {
                      const token = localStorage.getItem('oj_token');
                      const res = await fetch(`${getApiBase()}/problems/${p.id}/export-themis`, {
                        headers: token ? { Authorization: `Bearer ${token}` } : {},
                      });
                      if (!res.ok) { appAlert('Xuất bộ test Themis thất bại (' + res.status + ')', 'Lỗi xuất file'); return; }
                      const blob = await res.blob();
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `${p.code}-themis.zip`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                  >
                    📦 Themis
                  </button>
                  <button className="btn-danger text-xs px-2.5 py-1" onClick={() => del(p)}>
                    Xóa
                  </button>
                </td>
              </tr>
            ))}
            {problems && !problems.length && (
              <tr>
                <td colSpan={7} className="py-8 text-center text-slate-500 text-xs">
                  Chưa có bài tập nào.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

    </div>
  );
}

const EMPTY_PROBLEM = {
  code: '',
  title: '',
  title_en: '',
  statement_md: '',
  statement_md_en: '',
  editorial_md: '',
  ai_hint_enabled: false,
  difficulty: 'easy',
  tags: '',
  category: 'Lập trình cơ bản C++',
  points: 100.0,
  is_public: true,
  allowed_role: '',
  time_limit_ms: 1000,
  memory_limit_mb: 1024,
  io_filename: '',
  sample_input: '',
  sample_output: '',
};

function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-slate-400">
        {label}
        {hint && <span className="ml-1 font-normal text-slate-500">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

function ProblemEditor() {
  const { id } = useParams();
  const nav = useNavigate();
  const { t } = useLang();
  const isNew = !id;

  const [form, setForm] = useState(EMPTY_PROBLEM);
  const [tests, setTests] = useState([]);
  const [error, setError] = useState(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  const [stmtLang, setStmtLang] = useState('vi');
  const [showTestGenModal, setShowTestGenModal] = useState(false);
  const [subtasksList, setSubtasksList] = useState([]);
  const [revisions, setRevisions] = useState([]);
  const [draggingTestIdx, setDraggingTestIdx] = useState(null);
  const [aiPartitioning, setAiPartitioning] = useState(false);

  const activeStmtText = stmtLang === 'en' ? form.statement_md_en : form.statement_md;
  const liveStmtCheck = useMemo(
    () => validateStatementWithKatex(activeStmtText || '', stmtLang),
    [activeStmtText, stmtLang]
  );

  const loadRevisions = () => {
    if (isNew) return;
    api(`/problems/${id}/revisions`)
      .then(setRevisions)
      .catch(() => {});
  };

  useEffect(() => {
    if (isNew) return;
    api(`/problems/${id}`)
      .then((p) => {
        setForm({
          ...EMPTY_PROBLEM,
          ...p,
          title_en: p.title_en || '',
          statement_md_en: p.statement_md_en || '',
          editorial_md: p.editorial_md || '',
          ai_hint_enabled: Boolean(p.ai_hint_enabled),
          io_filename: p.io_filename || '',
        });
        try {
          const parsed = p.subtask_config ? JSON.parse(p.subtask_config) : [];
          setSubtasksList(Array.isArray(parsed) ? parsed : []);
        } catch {
          setSubtasksList([]);
        }
      })
      .catch(setError);
    api(`/problems/${id}/tests`)
      .then(setTests)
      .catch(setError);
    loadRevisions();
  }, [id, isNew]);

  const set = (k) => (e) =>
    setForm((f) => ({
      ...f,
      [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.type === 'number' ? Number(e.target.value) : e.target.value,
    }));

  const setTest = (i, k, v) => setTests((ts) => ts.map((t, j) => (j === i ? { ...t, [k]: v } : t)));

  const loadFiles = async (e) => {
    const files = [...e.target.files];
    if (!files.length) return;
    const groups = {};
    let detectedIo = '';

    for (const f of files) {
      const rel = (f.webkitRelativePath || f.name).replace(/\\/g, '/');
      const parts = rel.split('/').filter(Boolean);
      const fileName = parts[parts.length - 1];
      if (fileName.startsWith('.') || rel.includes('/all_test_') || rel.includes('__MACOSX')) continue;

      const m = fileName.match(/^(.*?)\.(inp|in|input|out|ans|output|ok)$/i);
      if (!m) continue;

      const baseName = m[1];
      const ext = m[2].toLowerCase();
      const kind = ['inp', 'in', 'input'].includes(ext) ? 'input_data' : 'expected_output';

      if (!detectedIo && baseName) {
        detectedIo = baseName;
      }

      // Determine test key
      let testKey = '';
      if (parts.length >= 2) {
        testKey = parts[parts.length - 2];
      } else {
        testKey = baseName;
      }

      const isSample = /^(test_?0*0|0|sample)$/i.test(testKey);
      if (!groups[testKey]) {
        groups[testKey] = {
          name: testKey,
          is_sample: isSample,
        };
      }
      try {
        groups[testKey][kind] = await f.text();
      } catch (err) {
        console.error('Error reading file', fileName, err);
      }
    }

    const keys = Object.keys(groups).sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
    );

    if (keys.length === 0) {
      setError('Không tìm thấy file .inp/.out nào hợp lệ trong thư mục/tập tin đã chọn.');
      return;
    }

    const newTests = keys.map((k) => ({
      input_data: groups[k].input_data || '',
      expected_output: groups[k].expected_output || '',
      is_sample: !!groups[k].is_sample,
    }));
    if (!newTests.some((t) => t.is_sample) && newTests.length > 0) {
      newTests[0].is_sample = true;
    }

    setTests((ts) => [...ts, ...newTests]);

    if (!form.io_filename && detectedIo) {
      setForm((prev) => ({ ...prev, io_filename: detectedIo.toUpperCase() }));
    }

    setMsg(`Đã thêm ${newTests.length} test case từ thư mục (I/O file: ${detectedIo || 'chuẩn'}) — bấm Lưu để cập nhật.`);
    e.target.value = '';
  };

  const save = async () => {
    setBusy(true);
    setError(null);
    setMsg('');
    try {
      const body = {
        ...form,
        title_en: form.title_en?.trim() ? form.title_en.trim() : null,
        statement_md_en: form.statement_md_en?.trim() ? form.statement_md_en : null,
        editorial_md: form.editorial_md?.trim() ? form.editorial_md : null,
        ai_hint_enabled: Boolean(form.ai_hint_enabled),
        subtask_config: subtasksList.length > 0 ? JSON.stringify(subtasksList) : form.subtask_config || null,
        io_filename: form.io_filename ? form.io_filename.trim().toUpperCase() : null,
      };
      delete body.id;
      delete body.created_at;
      delete body.samples;
      delete body.editorial_locked;

      const testBody = tests.map((t, i) => ({
        input_data: t.input_data,
        expected_output: t.expected_output,
        is_sample: !!t.is_sample,
        order_index: i,
        subtask: t.subtask ?? null,
      }));

      let pid = id;
      if (isNew) {
        pid = (await api('/problems', { method: 'POST', body: { ...body, test_cases: testBody } })).id;
      } else {
        await api(`/problems/${id}`, { method: 'PUT', body });
        setTests(await api(`/problems/${id}/tests`, { method: 'PUT', body: testBody }));
        loadRevisions();
      }
      setMsg('Đã lưu bài tập thành công ✓');
      if (isNew) nav(`/admin/problems/${pid}`, { replace: true });
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <h2 className="mr-auto text-lg font-bold text-slate-100">
          {isNew ? 'Thêm bài tập mới' : `Chỉnh sửa bài ${form.code}`}
        </h2>
        {msg && <span className="text-sm font-semibold text-emerald-400">{msg}</span>}
        <Link to="/admin" className="btn-secondary">
          Quay lại
        </Link>
        <button className="btn-primary" onClick={save} disabled={busy}>
          {busy ? <Spinner /> : 'Lưu bài tập'}
        </button>
      </div>

      <ErrorBox error={error} />

      {/* Main Metadata */}
      <div className="card grid gap-3 p-4 md:grid-cols-4 border border-slate-800">
        <Field label="Mã bài (Code)" hint="(A-Z, 0-9, _ -)">
          <input className="input font-mono" value={form.code} onChange={set('code')} required />
        </Field>
        <div className="md:col-span-3">
          <Field label="Tiêu đề bài tập (VI)">
            <input className="input" value={form.title} onChange={set('title')} required />
          </Field>
        </div>
        <div className="md:col-span-4">
          <Field label="Tiêu đề tiếng Anh (EN)" hint="(Để trống sẽ tự dịch khi tạo bài)">
            <input
              className="input"
              value={form.title_en}
              onChange={set('title_en')}
              placeholder="Ví dụ: Sum of Two Numbers"
            />
          </Field>
        </div>

        <Field label="Nhóm (Category)">
          <input
            className="input"
            value={form.category}
            onChange={set('category')}
            placeholder="Lập trình cơ bản C++, CHLOJ..."
          />
        </Field>

        <Field label="Điểm số (Points)">
          <input className="input font-mono" type="number" step="any" value={form.points} onChange={set('points')} />
        </Field>

        <Field label="Độ khó">
          <select className="input" value={form.difficulty} onChange={set('difficulty')}>
            <option value="easy">easy</option>
            <option value="medium">medium</option>
            <option value="hard">hard</option>
          </select>
        </Field>

        <Field label="Chế độ hiển thị">
          <div className="mt-2 flex items-center gap-2">
            <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold">
              <input
                type="checkbox"
                checked={form.is_public}
                onChange={set('is_public')}
                className="rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-0"
              />
              <span className={form.is_public ? 'text-emerald-400' : 'text-fuchsia-400'}>
                {form.is_public ? 'Công khai (Public)' : 'Riêng tư (Chỉ dùng cho Kỳ thi)'}
              </span>
            </label>
          </div>
        </Field>

        <Field label="Hẹn giờ mở đề (UTC)">
          <input
            type="datetime-local"
            className="input"
            value={form.publish_at ? String(form.publish_at).slice(0, 16) : ''}
            onChange={(e) => setForm((f) => ({ ...f, publish_at: e.target.value || null }))}
          />
        </Field>

        <Field label="Giới hạn Role">
          <select
            className="input"
            value={form.allowed_role || ''}
            onChange={(e) => setForm({ ...form, allowed_role: e.target.value || '' })}
          >
            <option value="">Mọi người (Không khoá)</option>
            <option value="H/S đội tuyển LVT">🔒 H/S đội tuyển LVT</option>
          </select>
        </Field>

        <Field label="Giới hạn thời gian (ms)">
          <input className="input font-mono" type="number" min={100} max={20000} value={form.time_limit_ms} onChange={set('time_limit_ms')} />
        </Field>
        <Field label="Giới hạn bộ nhớ (MB)">
          <input className="input font-mono" type="number" min={16} max={2048} value={form.memory_limit_mb} onChange={set('memory_limit_mb')} />
        </Field>
        <Field label="Tên file I/O" hint="(trống = stdin/stdout)">
          <input className="input font-mono" placeholder="e.g. CAPSO, BAI1" value={form.io_filename} onChange={set('io_filename')} />
        </Field>
        <Field label="Dạng bài / Tags" hint="(cách nhau bởi dấu phẩy)">
          <input className="input" value={form.tags} onChange={set('tags')} placeholder="math, greedy, file-io" />
        </Field>
      </div>

      {/* Statement */}
      <div className="card p-4 border border-slate-800">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-400">
              Đề bài (Markdown + LaTeX: <code>$x^2$</code>, <code>$$\sum$$</code>)
            </span>
            <div className="inline-flex rounded-lg border border-slate-700 bg-slate-900 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setStmtLang('vi')}
                className={`px-2.5 py-1 rounded-md font-semibold transition ${
                  stmtLang === 'vi' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                🇻🇳 Tiếng Việt
              </button>
              <button
                type="button"
                onClick={() => setStmtLang('en')}
                className={`px-2.5 py-1 rounded-md font-semibold transition ${
                  stmtLang === 'en' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                🇬🇧 Tiếng Anh
              </button>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="btn-secondary text-xs border-amber-500/40 text-amber-300"
              onClick={async () => {
                const res = await api('/problems/check-duplicate', {
                  method: 'POST',
                  body: { title: form.title, statement_md: form.statement_md },
                });
                if (!res?.matches?.length) {
                  await appAlert('✅ Không phát hiện đề bài trùng lặp.', 'Kiểm tra trùng lặp');
                } else {
                  await appAlert(
                    '⚠️ Phát hiện bài có nội dung tương đồng:\n' +
                      res.matches.map((m) => `- [${m.code}] ${m.title} (${m.similarity}%)`).join('\n'),
                    'Phát hiện trùng lặp',
                    { isDanger: true }
                  );
                }
              }}
              title="Kiểm tra xem đề bài có trùng với bài đã có trên hệ thống không"
            >
              ⚠️ Kiểm tra trùng
            </button>
            <label className="btn-secondary text-xs border-emerald-500/40 text-emerald-300 cursor-pointer">
              📷 Tách đề từ ảnh
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setBusy(true);
                  try {
                    const token = localStorage.getItem('oj_token');
                    const fd = new FormData();
                    fd.append('file', file);
                    const res = await fetch(`${getApiBase()}/problems/ocr-image`, {
                      method: 'POST',
                      headers: token ? { Authorization: `Bearer ${token}` } : {},
                      body: fd,
                    });
                    const data = await res.json();
                    if (!res.ok) throw new Error(data.detail || 'Lỗi OCR');
                    setForm((f) => ({ ...f, statement_md: data.markdown || f.statement_md }));
                    setMsg('✓ Đã tách đề từ ảnh!');
                  } catch (err) {
                    setError(err);
                  } finally {
                    setBusy(false);
                    e.target.value = '';
                  }
                }}
              />
            </label>
            <button
              type="button"
              className="btn-secondary text-xs border-sky-500/40 text-sky-300 hover:bg-sky-950/40 font-semibold flex items-center gap-1"
              onClick={() => {
                const fieldKey = stmtLang === 'en' ? 'statement_md_en' : 'statement_md';
                const cleaned = sanitizeStatement(form[fieldKey], form.io_filename || form.code, stmtLang);
                setForm((f) => ({ ...f, [fieldKey]: cleaned }));
              }}
              title="Tự động chuẩn hóa công thức toán LaTeX, tiêu đề và thay thế placeholder tên file I/O"
            >
              <span>✨ Chuẩn hóa LaTeX</span>
            </button>
            <a
              href="/guide"
              target="_blank"
              rel="noreferrer"
              className="btn-secondary text-xs border-emerald-500/40 text-emerald-300 hover:bg-emerald-950/40 font-semibold flex items-center gap-1"
              title="Mở hướng dẫn định dạng Markdown và công thức toán KaTeX"
            >
              <span>📖 Hướng dẫn MD &amp; LaTeX</span>
            </a>
            <button className="btn-secondary text-xs" onClick={() => setPreview(!preview)}>
              {preview ? 'Chỉnh sửa' : 'Xem trước (Preview)'}
            </button>
          </div>
        </div>
        {/* Live Markdown & KaTeX Validation Feedback */}
        {activeStmtText?.trim() ? (
          liveStmtCheck.valid ? (
            <div className="mb-2 flex items-center justify-between rounded-md border border-emerald-500/30 bg-emerald-950/25 px-3 py-1.5 text-[11px] text-emerald-300">
              <span>{t('si_editor_valid_ok')}</span>
            </div>
          ) : (
            <div className="mb-2 rounded-md border border-amber-500/40 bg-amber-950/25 px-3 py-2 text-[11px] text-amber-200 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">
                  {t('si_editor_issues_found', { count: liveStmtCheck.issues.length })}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const fieldKey = stmtLang === 'en' ? 'statement_md_en' : 'statement_md';
                    const normalized = normalizeMathMarkdown(form[fieldKey] || '', stmtLang);
                    setForm((f) => ({ ...f, [fieldKey]: normalized }));
                  }}
                  className="rounded border border-sky-500/40 bg-sky-500/15 px-2 py-0.5 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/25"
                >
                  ✨ {t('si_editor_apply_safe')}
                </button>
              </div>
              <ul className="space-y-0.5 font-mono text-[11px] text-amber-300/90 max-h-28 overflow-y-auto">
                {liveStmtCheck.issues.slice(0, 6).map((iss, idx) => (
                  <li key={idx}>
                    {t('si_editor_line', { line: iss.line })} [{iss.category}]: {iss.detail}
                  </li>
                ))}
              </ul>
            </div>
          )
        ) : null}
        {preview ? (
          <div className="min-h-[300px] rounded border border-slate-800 bg-slate-950 p-4">
            <Markdown langOverride={stmtLang}>{stmtLang === 'en' ? form.statement_md_en : form.statement_md}</Markdown>
          </div>
        ) : (
          <textarea
            className="input min-h-[300px] font-mono text-xs leading-relaxed"
            value={stmtLang === 'en' ? form.statement_md_en : form.statement_md}
            onChange={set(stmtLang === 'en' ? 'statement_md_en' : 'statement_md')}
            placeholder={
              stmtLang === 'en'
                ? 'Đề bài tiếng Anh (để trống khi tạo mới sẽ tự động dịch từ bản tiếng Việt)...'
                : ''
            }
          />
        )}
      </div>

      {/* Editorial / Lời giải (.md) */}
      <div className="card p-4 border border-slate-800 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <label className="text-sm font-semibold text-slate-200">💡 Hướng dẫn giải / Editorial (Markdown + LaTeX)</label>
            <p className="text-[11px] text-slate-400">
              Chỉ hiển thị cho học sinh sau khi AC bài hoặc khi kỳ thi kết thúc.
            </p>
          </div>
          <label className="btn-secondary text-xs cursor-pointer">
            📂 Nạp file .md
            <input
              type="file"
              accept=".md,.txt"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const txt = await file.text();
                setForm((f) => ({ ...f, editorial_md: txt }));
              }}
            />
          </label>
        </div>
        <textarea
          className="input min-h-[160px] font-mono text-xs leading-relaxed"
          value={form.editorial_md || ''}
          onChange={set('editorial_md')}
          placeholder="Nhập hướng dẫn giải hoặc nạp file .md (để trống nếu chưa có)..."
        />
      </div>

      {/* Test Cases */}
      <div className="card p-4 border border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <h3 className="font-bold text-slate-100 text-sm">Bộ Test case ({tests.length})</h3>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="btn-primary text-xs flex items-center gap-1.5 bg-gradient-to-r from-emerald-600 to-sky-600 hover:from-emerald-500 hover:to-sky-500 border-none px-3 py-1.5 font-bold shadow-md shadow-sky-950"
              onClick={() => setShowTestGenModal(true)}
            >
              <span>⚡ Tạo test bằng AI</span>
            </button>
            <label className="btn-secondary text-xs cursor-pointer border-emerald-500/40 text-emerald-300 hover:bg-emerald-950/40">
              📁 Chọn thư mục Test (Themis / TestXX)
              <input type="file" webkitdirectory="" directory="" multiple className="hidden" onChange={loadFiles} />
            </label>
            <label className="btn-secondary text-xs cursor-pointer">
              ⇪ Chọn file rời (.inp / .out)
              <input type="file" multiple className="hidden" onChange={loadFiles} />
            </label>
            <button
              className="btn-secondary text-xs"
              onClick={() => setTests((t) => [...t, { input_data: '', expected_output: '', is_sample: false }])}
            >
              + Thêm test thủ công
            </button>
            {tests.length > 0 && (
              <button
                type="button"
                className="btn-danger text-xs px-2 py-1"
                onClick={async () => {
                  if (await appConfirm('Xóa toàn bộ các test case hiện tại trong danh sách?', 'Xóa tất cả test', { isDanger: true })) setTests([]);
                }}
              >
                🗑 Xóa hết
              </button>
            )}
          </div>
        </div>

        <div className="space-y-2">
          {tests.map((t, i) => (
            <div key={i} className="rounded border border-slate-800 bg-slate-950/50 p-2.5 text-xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="font-mono font-bold text-emerald-400">#{i + 1}</span>
                  <label className="flex items-center gap-1.5 cursor-pointer text-slate-300">
                    <input
                      type="checkbox"
                      checked={!!t.is_sample}
                      onChange={(e) => setTest(i, 'is_sample', e.target.checked)}
                      className="rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-0"
                    />
                    <span>Test ví dụ (Hiện đề bài)</span>
                  </label>
                  <span className="text-[11px] text-slate-500 font-mono">
                    {(t.input_data.length / 1024).toFixed(1)} KB
                  </span>
                </div>
                <div className="flex gap-1">
                  <button
                    className="btn-secondary px-2 py-0.5 text-xs"
                    disabled={i === 0}
                    onClick={() =>
                      setTests((ts) => {
                        const n = [...ts];
                        [n[i - 1], n[i]] = [n[i], n[i - 1]];
                        return n;
                      })
                    }
                  >
                    ↑
                  </button>
                  <button
                    className="btn-secondary px-2 py-0.5 text-xs"
                    disabled={i === tests.length - 1}
                    onClick={() =>
                      setTests((ts) => {
                        const n = [...ts];
                        [n[i + 1], n[i]] = [n[i], n[i + 1]];
                        return n;
                      })
                    }
                  >
                    ↓
                  </button>
                  <button className="btn-danger px-2 py-0.5 text-xs" onClick={() => setTests((ts) => ts.filter((_, j) => j !== i))}>
                    ✕
                  </button>
                </div>
              </div>

              <div className="grid gap-2 md:grid-cols-2">
                <textarea
                  className="input h-20 font-mono text-xs"
                  placeholder="Dữ liệu vào (Input)"
                  value={t.input_data}
                  onChange={(e) => setTest(i, 'input_data', e.target.value)}
                />
                <textarea
                  className="input h-20 font-mono text-xs"
                  placeholder="Dữ liệu ra kỳ vọng (Expected Output)"
                  value={t.expected_output}
                  onChange={(e) => setTest(i, 'expected_output', e.target.value)}
                />
              </div>
            </div>
          ))}
          {!tests.length && <p className="text-xs text-slate-500 py-3 text-center">Chưa có test case nào.</p>}
        </div>
      </div>

      {/* Drag & Drop Subtask Editor */}
      <div className="card p-4 border border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <div>
            <h3 className="font-bold text-slate-100 text-sm">🧩 Phân loại Subtask (Kéo &amp; Thả test vào từng Subtask)</h3>
            <p className="text-[11px] text-slate-400">Kéo từng thẻ Test thả vào cột Subtask tương ứng, sau đó bấm Lưu bài tập.</p>
          </div>
          <div className="flex items-center gap-2">
            {!isNew && (
              <button
                type="button"
                disabled={aiPartitioning}
                className="rounded border border-indigo-500/40 bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 text-xs px-2.5 py-1 font-medium transition flex items-center gap-1.5"
                onClick={async () => {
                  try {
                    setAiPartitioning(true);
                    const res = await api(`/problems/${id}/ai-partition-subtasks`, { method: 'POST' });
                    if (res?.ok) {
                      setSubtasksList(res.subtasks || []);
                      if (res.tests && Array.isArray(res.tests)) {
                        const subMap = Object.fromEntries(res.tests.map((t) => [t.id, t.subtask]));
                        setTests((prev) =>
                          prev.map((t) => (t.id && subMap[t.id] !== undefined ? { ...t, subtask: subMap[t.id] } : t))
                        );
                      }
                      setMsg(`🤖 Đã đọc đề và phân ${res.assigned_tests} test vào ${res.subtasks?.length} subtask!`);
                    }
                  } catch (e) {
                    await appAlert('Lỗi: ' + (e.message || 'Không thể phân subtask'), 'Lỗi phân subtask');
                  } finally {
                    setAiPartitioning(false);
                  }
                }}
                title="AI đọc lại mục Giới hạn/Subtask trong đề bài và tự động chia test theo tỷ lệ phần trăm"
              >
                <span>{aiPartitioning ? '⏳ Đang phân tích...' : '🤖 AI đọc đề & phân test theo subtask'}</span>
              </button>
            )}
            <button
              type="button"
              className="btn-secondary text-xs px-2.5 py-1"
              onClick={() => {
                const nextId = subtasksList.length ? Math.max(...subtasksList.map((s) => Number(s.id) || 0)) + 1 : 1;
                setSubtasksList((prev) => [
                  ...prev,
                  { id: nextId, name: `Subtask ${nextId}`, percent: prev.length === 0 ? 100 : 0, description: '' },
                ]);
              }}
            >
              + Thêm Subtask
            </button>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {/* Unassigned */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (draggingTestIdx !== null) {
                setTest(draggingTestIdx, 'subtask', null);
                setDraggingTestIdx(null);
              }
            }}
            className="rounded-lg border border-dashed border-slate-700 bg-slate-950/60 p-3 min-h-[110px]"
          >
            <div className="text-xs font-bold text-slate-400 mb-2">Chưa phân loại</div>
            <div className="flex flex-wrap gap-1.5">
              {tests.map((t, idx) =>
                !t.subtask ? (
                  <span
                    key={idx}
                    draggable
                    onDragStart={() => setDraggingTestIdx(idx)}
                    className="cursor-grab rounded bg-slate-800 border border-slate-700 px-2 py-0.5 text-[11px] font-mono text-slate-200 hover:border-sky-400"
                  >
                    Test #{idx + 1}
                  </span>
                ) : null
              )}
            </div>
          </div>

          {subtasksList.map((st, sIdx) => (
            <div
              key={st.id}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (draggingTestIdx !== null) {
                  setTest(draggingTestIdx, 'subtask', st.id);
                  setDraggingTestIdx(null);
                }
              }}
              className="rounded-lg border border-sky-500/30 bg-sky-950/15 p-3 min-h-[110px] space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-sky-300">{st.name}</span>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    className="input w-14 py-0.5 px-1.5 text-xs font-mono text-right"
                    value={st.percent}
                    onChange={(e) =>
                      setSubtasksList((prev) =>
                        prev.map((x, j) => (j === sIdx ? { ...x, percent: Number(e.target.value) } : x))
                      )
                    }
                  />
                  <span className="text-xs text-slate-400">%</span>
                  <button
                    type="button"
                    className="text-rose-400 hover:text-rose-300 text-xs px-1"
                    onClick={() => {
                      setTests((prev) => prev.map((t) => (t.subtask === st.id ? { ...t, subtask: null } : t)));
                      setSubtasksList((prev) => prev.filter((_, j) => j !== sIdx));
                    }}
                  >
                    ✕
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {tests.map((t, idx) =>
                  Number(t.subtask) === Number(st.id) ? (
                    <span
                      key={idx}
                      draggable
                      onDragStart={() => setDraggingTestIdx(idx)}
                      className="cursor-grab rounded bg-sky-500/20 border border-sky-500/40 px-2 py-0.5 text-[11px] font-mono text-sky-200"
                    >
                      Test #{idx + 1}
                    </span>
                  ) : null
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Problem Revision History */}
      {!isNew && (
        <div className="card p-4 border border-slate-800 space-y-2">
          <h3 className="font-bold text-slate-100 text-sm">📜 Lịch sử chỉnh sửa đề bài ({revisions.length})</h3>
          {revisions.length === 0 ? (
            <p className="text-xs text-slate-500">Chưa có phiên bản cũ nào được lưu.</p>
          ) : (
            <div className="space-y-1.5 max-h-60 overflow-y-auto">
              {revisions.map((rev) => (
                <div
                  key={rev.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-semibold text-slate-200">#{rev.id} — {rev.title}</span>
                    <span className="ml-2 text-slate-400 font-mono text-[11px]">
                      ({rev.editor} • {fmtTime(rev.created_at)})
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn-secondary text-xs px-2.5 py-1 border-amber-500/40 text-amber-300"
                    onClick={async () => {
                      if (!await appConfirm(`Khôi phục đề bài về phiên bản #${rev.id}?`, 'Xác nhận khôi phục')) return;
                      const updated = await api(`/problems/${id}/revisions/${rev.id}/restore`, { method: 'POST' });
                      setForm((f) => ({
                        ...f,
                        title: updated.title,
                        statement_md: updated.statement_md,
                        subtask_config: updated.subtask_config || '',
                      }));
                      loadRevisions();
                      setMsg(`Đã khôi phục phiên bản #${rev.id}!`);
                    }}
                  >
                    ⏪ Khôi phục
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <AiTestGenModal
        isOpen={showTestGenModal}
        onClose={() => setShowTestGenModal(false)}
        statementMd={form.statement_md}
        problemTitle={form.title || form.code}
        problemId={!isNew ? Number(id) : null}
        onPublished={() => {
          if (!isNew) {
            api(`/problems/${id}/tests`).then(setTests).catch(setError);
            loadRevisions();
          }
        }}
        onApplyTests={(newTests, mode) => {
          if (mode === 'replace') {
            setTests(newTests);
          } else {
            setTests((prev) => [...prev, ...newTests]);
          }
          setMsg(`Đã nạp ${newTests.length} test case từ AI thành công! Nhấn "Lưu bài tập" để lưu.`);
        }}
      />
    </div>
  );
}


// ==========================================
// 2. ADMIN CONTESTS
// ==========================================
function AdminContests() {
  const [contests, setContests] = useState(null);
  const [error, setError] = useState(null);

  const load = () => api('/contests?include_all=1').then(setContests).catch(setError);
  useEffect(() => {
    load();
  }, []);

  const del = async (c) => {
    if (!await appConfirm(`Xóa kỳ thi ${c.title}?`, 'Xóa kỳ thi', { isDanger: true })) return;
    try {
      await api(`/contests/${c.id}`, { method: 'DELETE' });
      load();
    } catch (e) {
      setError(e);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-400">
          Quản lý kỳ thi, thiết lập mật khẩu bảo vệ, và thêm bài tập riêng tư (private) vào kỳ thi.
        </p>
        <Link to="/admin/contests/new" className="btn-primary text-xs">
          + Tạo kỳ thi mới
        </Link>
      </div>

      <ErrorBox error={error} />

      <div className="card overflow-x-auto border border-slate-800">
        <table className="table-oj">
          <thead>
            <tr className="bg-slate-900/90 text-slate-400 text-xs uppercase">
              <th>Mã</th>
              <th>Tiêu đề kỳ thi</th>
              <th>Thời gian</th>
              <th>Bảo vệ</th>
              <th className="text-right">Số bài</th>
              <th className="text-right">Thí sinh</th>
              <th className="text-right">Hành động</th>
            </tr>
          </thead>
          <tbody>
            {!contests && (
              <tr>
                <td colSpan={7} className="py-8 text-center">
                  <Spinner />
                </td>
              </tr>
            )}
            {contests?.map((c) => (
              <tr key={c.id} className="border-b border-slate-800/60 hover:bg-slate-800/40">
                <td className="font-mono text-xs font-semibold text-sky-400">{c.code}</td>
                <td className="font-medium text-slate-100">{c.title}</td>
                <td className="text-xs text-slate-400 font-mono">
                  {fmtTime(c.start_time)} - {fmtTime(c.end_time)}
                </td>
                <td>
                  {c.has_password ? (
                    <span className="rounded bg-amber-500/15 border border-amber-500/30 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                      🔒 Có mật khẩu
                    </span>
                  ) : (
                    <span className="text-xs text-slate-500">Tự do</span>
                  )}
                </td>
                <td className="text-right font-mono text-xs text-slate-300">{c.problem_count}</td>
                <td className="text-right font-mono text-xs text-slate-300">{c.participant_count}</td>
                <td className="space-x-1.5 text-right whitespace-nowrap">
                  <Link to={`/contests/${c.id}`} className="btn-secondary text-xs px-2.5 py-1">
                    Xem
                  </Link>
                  <Link to={`/admin/contests/${c.id}`} className="btn-secondary text-xs px-2.5 py-1">
                    Quản lý đề
                  </Link>
                  <button className="btn-danger text-xs px-2.5 py-1" onClick={() => del(c)}>
                    Xóa
                  </button>
                </td>
              </tr>
            ))}
            {contests && !contests.length && (
              <tr>
                <td colSpan={7} className="py-8 text-center text-slate-500 text-xs">
                  Chưa có kỳ thi nào được tạo.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

    </div>
  );
}

function ContestEditor() {
  const { id } = useParams();
  const nav = useNavigate();
  const isNew = !id;

  const [form, setForm] = useState({
    code: '',
    title: '',
    description: '',
    start_time: toLocalDatetimeInput(new Date().toISOString()),
    end_time: toLocalDatetimeInput(new Date(Date.now() + 86400000).toISOString()),
    password: '',
    is_public: true,
    publish_at: null,
    allowed_role: '',
  });

  const [contestDetail, setContestDetail] = useState(null);
  const [allProblems, setAllProblems] = useState([]);
  const [selectedProbId, setSelectedProbId] = useState('');
  const [probPoints, setProbPoints] = useState(100);
  const [error, setError] = useState(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => {
    if (isNew) return;
    api(`/contests/${id}`)
      .then((c) => {
        setContestDetail(c);
        setForm({
          code: c.code,
          title: c.title,
          description: c.description,
          start_time: toLocalDatetimeInput(c.start_time),
          end_time: toLocalDatetimeInput(c.end_time),
          password: '',
          is_public: c.is_public,
          allowed_role: c.allowed_role || '',
        });
      })
      .catch(setError);
  };

  useEffect(() => {
    load();
    api('/problems?include_private=true')
      .then((ps) => {
        setAllProblems(ps);
        if (ps.length) setSelectedProbId(String(ps[0].id));
      })
      .catch(() => {});
  }, [id, isNew]);

  const save = async () => {
    setBusy(true);
    setError(null);
    setMsg('');
    try {
      const payload = {
        ...form,
        start_time: new Date(form.start_time).toISOString(),
        end_time: new Date(form.end_time).toISOString(),
      };
      if (isNew) {
        const c = await api('/contests', { method: 'POST', body: payload });
        setMsg('Đã tạo kỳ thi thành công ✓');
        nav(`/admin/contests/${c.id}`, { replace: true });
      } else {
        await api(`/contests/${id}`, { method: 'PUT', body: payload });
        setMsg('Đã lưu kỳ thi thành công ✓');
        load();
      }
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  const addProblem = async () => {
    if (!selectedProbId) return;
    try {
      await api(`/contests/${id}/problems`, {
        method: 'POST',
        body: {
          problem_id: Number(selectedProbId),
          points: Number(probPoints),
          order_index: contestDetail?.problems?.length || 0,
        },
      });
      load();
    } catch (e) {
      setError(e);
    }
  };

  const removeProblem = async (pid) => {
    if (!await appConfirm('Xóa bài này khỏi kỳ thi?', 'Xóa bài khỏi kỳ thi', { isDanger: true })) return;
    try {
      await api(`/contests/${id}/problems/${pid}`, { method: 'DELETE' });
      load();
    } catch (e) {
      setError(e);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <h2 className="mr-auto text-lg font-bold text-slate-100">
          {isNew ? 'Tạo kỳ thi mới' : `Quản lý kỳ thi: ${form.title}`}
        </h2>
        {msg && <span className="text-sm font-semibold text-emerald-400">{msg}</span>}
        <Link to="/admin/contests" className="btn-secondary">
          Quay lại
        </Link>
        <button className="btn-primary" onClick={save} disabled={busy}>
          {busy ? <Spinner /> : 'Lưu thông tin'}
        </button>
      </div>

      <ErrorBox error={error} />

      {/* Contest Info Form */}
      <div className="card grid gap-3 p-4 md:grid-cols-4 border border-slate-800">
        <Field label="Mã kỳ thi (Code)">
          <input
            className="input font-mono"
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value })}
            required
          />
        </Field>
        <div className="md:col-span-3">
          <Field label="Tên kỳ thi">
            <input
              className="input"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
            />
          </Field>
        </div>

        <Field label="Thời gian bắt đầu">
          <input
            type="datetime-local"
            className="input font-mono text-xs"
            value={form.start_time}
            onChange={(e) => setForm({ ...form, start_time: e.target.value })}
          />
        </Field>
        <Field label="Thời gian kết thúc">
          <input
            type="datetime-local"
            className="input font-mono text-xs"
            value={form.end_time}
            onChange={(e) => setForm({ ...form, end_time: e.target.value })}
          />
        </Field>

        <Field label="Mật khẩu bảo vệ" hint="(để trống nếu thi tự do)">
          <input
            type="text"
            className="input font-mono text-xs"
            placeholder={isNew ? 'Mật khẩu...' : 'Để trống nếu không đổi'}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
        </Field>

        <Field label="Hiển thị trên trang chủ">
          <label className="mt-2 flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-300">
            <input
              type="checkbox"
              checked={form.is_public}
              onChange={(e) => setForm({ ...form, is_public: e.target.checked })}
              className="rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-0"
            />
            <span>Công khai kỳ thi</span>
          </label>
        </Field>

        <Field label="Giới hạn Role">
          <select
            className="input"
            value={form.allowed_role || ''}
            onChange={(e) => setForm({ ...form, allowed_role: e.target.value || '' })}
          >
            <option value="">Mọi người (Không khoá)</option>
            <option value="H/S đội tuyển LVT">🔒 H/S đội tuyển LVT</option>
          </select>
        </Field>

        <div className="md:col-span-4">
          <Field label="Mô tả / Thể lệ kỳ thi (Markdown)">
            <textarea
              className="input h-24 font-mono text-xs"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </Field>
        </div>
      </div>

      {/* Problem Assignment (Only for existing contest) */}
      {!isNew && (
        <div className="card p-4 border border-slate-800 space-y-4">
          <div className="border-b border-slate-800 pb-2">
            <h3 className="font-bold text-slate-100 text-sm">
              Bài tập trong kỳ thi ({contestDetail?.problems?.length || 0})
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Bạn có thể thêm cả bài <strong>Công khai (Public)</strong> và bài <strong>Riêng tư (Private)</strong> vào kỳ thi.
              Thí sinh tham gia kỳ thi sẽ giải được bài riêng tư này.
            </p>
          </div>

          {/* Add problem form */}
          <div className="flex flex-wrap items-center gap-2 p-3 bg-slate-950/60 rounded border border-slate-800 text-xs">
            <div className="flex-1 min-w-[240px]">
              <label className="block mb-1 font-semibold text-slate-400">Chọn bài tập:</label>
              <select
                className="input text-xs"
                value={selectedProbId}
                onChange={(e) => setSelectedProbId(e.target.value)}
              >
                {allProblems.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.code}] {p.title} {p.is_public ? '(Public)' : '(Private - Chỉ cho thi)'}
                  </option>
                ))}
              </select>
            </div>
            <div className="w-28">
              <label className="block mb-1 font-semibold text-slate-400">Điểm số:</label>
              <input
                type="number"
                className="input text-xs font-mono"
                value={probPoints}
                onChange={(e) => setProbPoints(Number(e.target.value))}
              />
            </div>
            <div className="self-end">
              <button className="btn-primary text-xs py-1.5" onClick={addProblem}>
                + Thêm vào kỳ thi
              </button>
            </div>
          </div>

          {/* Current Problems in contest */}
          <table className="table-oj">
            <thead>
              <tr className="bg-slate-900/90 text-slate-400 text-xs uppercase">
                <th className="w-12 text-center">#</th>
                <th>Mã bài</th>
                <th>Tiêu đề bài</th>
                <th className="text-center">Loại bài</th>
                <th className="text-right">Điểm tối đa</th>
                <th className="text-right">Hành động</th>
              </tr>
            </thead>
            <tbody>
              {contestDetail?.problems?.map((cp, idx) => (
                <tr key={cp.id} className="border-b border-slate-800/60 hover:bg-slate-800/40">
                  <td className="text-center font-bold font-mono text-emerald-400">
                    {String.fromCharCode(65 + idx)}
                  </td>
                  <td className="font-mono text-xs font-semibold text-sky-400">{cp.code}</td>
                  <td className="text-slate-100 font-medium">{cp.title}</td>
                  <td className="text-center">
                    <span className="text-[11px] text-slate-400">
                      {allProblems.find((p) => p.id === cp.problem_id)?.is_public ? 'Public' : '🔒 Private'}
                    </span>
                  </td>
                  <td className="text-right font-mono text-xs text-slate-200">{cp.points}</td>
                  <td className="text-right">
                    <button
                      className="btn-danger text-xs px-2.5 py-0.5"
                      onClick={() => removeProblem(cp.problem_id)}
                    >
                      Bỏ khỏi kỳ thi
                    </button>
                  </td>
                </tr>
              ))}
              {!contestDetail?.problems?.length && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500 text-xs">
                    Chưa có bài tập nào được thêm vào kỳ thi này.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ==========================================
// 2.5 ADMIN EXAMS (Thư viện đề thi - DMOJ / ClueOJ style)
// ==========================================
function AdminExams() {
  const [exams, setExams] = useState(null);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');

  const load = () => {
    api('/exams?page_size=100&include_all=1')
      .then((res) => setExams(res.items || []))
      .catch(setError);
  };

  useEffect(() => {
    load();
  }, []);

  const del = async (id, title) => {
    if (!await appConfirm(`Xóa bộ đề thi "${title}"?`, 'Xóa đề thi', { isDanger: true })) return;
    try {
      await api(`/exams/${id}`, { method: 'DELETE' });
      load();
    } catch (e) {
      setError(e);
    }
  };

  const [contestModalExam, setContestModalExam] = useState(null);
  const [contestForm, setContestForm] = useState({
    duration_minutes: 180,
    password: '',
    start_now: true,
    start_time: '',
  });
  const [contestBusy, setContestBusy] = useState(false);
  const [contestSuccess, setContestSuccess] = useState(null);
  const [contestError, setContestError] = useState(null);

  const filtered = exams?.filter((x) => {
    const s = search.toLowerCase();
    return (
      x.title.toLowerCase().includes(s) ||
      x.code.toLowerCase().includes(s) ||
      x.category.toLowerCase().includes(s) ||
      x.scope.toLowerCase().includes(s)
    );
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
            <span>📚 Thư viện đề thi</span>
          </h2>
          <p className="text-xs text-slate-400">
            Quản lý các bộ đề thi HSG, Chuyên Tin, Olympic các tỉnh thành theo chuẩn DMOJ / ClueOJ.
          </p>
        </div>

        <Link to="/admin/exams/new" className="btn-primary text-xs px-3 py-1.5 flex items-center gap-1 font-semibold">
          + Thêm đề thi mới
        </Link>
      </div>

      <ErrorBox error={error} />

      <div className="flex items-center gap-2">
        <input
          type="text"
          className="input w-64 text-xs py-1"
          placeholder="Lọc đề thi theo tên, mã, tỉnh..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="card overflow-x-auto border border-slate-800">
        <table className="table-oj">
          <thead>
            <tr className="bg-slate-900/90 text-slate-400 text-xs uppercase">
              <th>Mã đề</th>
              <th>Tên đề thi</th>
              <th>Danh mục</th>
              <th>Phạm vi</th>
              <th>Năm</th>
              <th>Số bài</th>
              <th>Trạng thái</th>
              <th className="text-right">Hành động</th>
            </tr>
          </thead>
          <tbody>
            {!exams && (
              <tr>
                <td colSpan={8} className="py-8 text-center text-slate-400">
                  <Spinner />
                </td>
              </tr>
            )}
            {filtered?.map((ex) => (
              <tr key={ex.id} className="border-b border-slate-800/60 hover:bg-slate-800/40">
                <td className="font-mono text-xs font-bold text-sky-400">{ex.code}</td>
                <td>
                  <Link to={`/exams/${ex.code}`} className="font-semibold text-slate-200 hover:text-sky-400 hover:underline">
                    {ex.title}
                  </Link>
                  {ex.organizer && (
                    <span className="block text-[11px] text-slate-400">Tổ chức: {ex.organizer}</span>
                  )}
                </td>
                <td className="text-xs text-slate-300 whitespace-nowrap">
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 whitespace-nowrap">{ex.category}</span>
                </td>
                <td className="text-xs text-slate-300 font-semibold whitespace-nowrap">{ex.scope}</td>
                <td className="text-xs font-mono text-slate-300">{ex.year}</td>
                <td className="text-xs font-mono text-slate-300 whitespace-nowrap">{ex.problem_count} bài</td>
                <td className="whitespace-nowrap">
                  {ex.is_public ? (
                    <span className="text-[11px] text-emerald-400 font-bold bg-emerald-950/50 px-1.5 py-0.5 rounded border border-emerald-800/40">
                      Công khai
                    </span>
                  ) : (
                    <span className="text-[11px] text-rose-400 font-bold bg-rose-950/50 px-1.5 py-0.5 rounded border border-rose-800/40">
                      Riêng tư
                    </span>
                  )}
                </td>
                <td className="text-right">
                  <div className="ml-auto grid w-[250px] grid-cols-3 gap-1 [&>*]:whitespace-nowrap [&>*]:justify-center">
                  <Link to={`/exams/${ex.code}`} className="btn-secondary text-xs px-2 py-0.5">
                    Xem
                  </Link>
                  <Link to={`/admin/exams/${ex.id}`} className="btn-secondary text-xs px-2 py-0.5">
                    Sửa
                  </Link>
                  <button
                    type="button"
                    className="btn-secondary text-xs px-2 py-0.5 border-sky-500/40 text-sky-300"
                    onClick={async () => {
                      const token = localStorage.getItem('oj_token');
                      const res = await fetch(`${getApiBase()}/exams/${ex.id}/export-docx`, {
                        headers: token ? { Authorization: `Bearer ${token}` } : {},
                      });
                      if (!res.ok) { appAlert('Xuất DOCX thất bại (' + res.status + ')', 'Lỗi xuất file'); return; }
                      const blob = await res.blob();
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `${ex.code || ex.id}.docx`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                  >
                    📄 DOCX
                  </button>
                  <button
                    type="button"
                    className="btn-secondary text-xs px-2 py-0.5 border-emerald-500/40 text-emerald-300"
                    onClick={async () => {
                      const token = localStorage.getItem('oj_token');
                      const res = await fetch(`${getApiBase()}/exams/${ex.id}/export-themis`, {
                        headers: token ? { Authorization: `Bearer ${token}` } : {},
                      });
                      if (!res.ok) { appAlert('Xuất bộ test Themis thất bại (' + res.status + ')', 'Lỗi xuất file'); return; }
                      const blob = await res.blob();
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `${ex.code || ex.id}-themis.zip`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                  >
                    📦 Themis
                  </button>
                  <button
                    type="button"
                    className="btn-secondary text-xs px-2 py-0.5 border-amber-500/40 text-amber-300"
                    onClick={() => {
                      setContestModalExam(ex);
                      setContestForm({
                        duration_minutes: 180,
                        password: '',
                        start_now: true,
                        start_time: toLocalDatetimeInput(new Date().toISOString()),
                      });
                      setContestSuccess(null);
                      setContestError(null);
                    }}
                  >
                    🏆 Tạo Kỳ thi
                  </button>
                  <button
                    className="btn-danger text-xs px-2 py-0.5"
                    onClick={() => del(ex.id, ex.title)}
                  >
                    Xóa
                  </button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered?.length === 0 && (
              <tr>
                <td colSpan={8} className="py-6 text-center text-xs text-slate-400">
                  Chưa có đề thi nào. Hãy bấm "+ Thêm đề thi mới" để tạo đề thi đầu tiên!
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {contestModalExam && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 animate-modal-backdrop">
          <div className="relative w-full max-w-lg rounded-2xl border border-amber-500/40 bg-slate-900/95 p-6 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9),0_0_35px_-5px_rgba(245,158,11,0.3)] space-y-4 animate-modal-bounce">
            <div className="flex items-start justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                  <span>🏆 Tạo Kỳ thi từ Đề thi</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Đề: <span className="font-semibold text-sky-400">{contestModalExam.title}</span> ({contestModalExam.code})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setContestModalExam(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition"
              >
                ✕
              </button>
            </div>

            {contestError && <ErrorBox error={contestError} />}

            {contestSuccess ? (
              <div className="space-y-4 py-2">
                <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/40 p-4 text-emerald-300 text-sm space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <span>✅ Tạo Kỳ thi thành công!</span>
                  </div>
                  <div className="text-xs text-emerald-400/90">
                    Kỳ thi: <strong>{contestSuccess.title}</strong> (Mã: {contestSuccess.code})
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2 pt-2">
                  <Link
                    to={`/contests/${contestSuccess.id}`}
                    className="btn-primary text-xs px-3 py-1.5"
                  >
                    🚀 Vào xem Kỳ thi
                  </Link>
                  <Link
                    to={`/admin/contests/${contestSuccess.id}`}
                    className="btn-secondary text-xs px-3 py-1.5"
                  >
                    ⚙️ Quản lý trong Admin
                  </Link>
                  <button
                    type="button"
                    onClick={() => setContestModalExam(null)}
                    className="btn-secondary text-xs px-3 py-1.5"
                  >
                    Đóng
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setContestBusy(true);
                  setContestError(null);
                  try {
                    let st = null;
                    if (!contestForm.start_now && contestForm.start_time) {
                      st = new Date(contestForm.start_time).toISOString();
                    }
                    const res = await api(`/exams/${contestModalExam.id}/to-contest`, {
                      method: 'POST',
                      body: {
                        duration_minutes: Number(contestForm.duration_minutes) || 180,
                        password: contestForm.password.trim(),
                        start_time: st,
                      },
                    });
                    setContestSuccess(res);
                  } catch (err) {
                    setContestError(err);
                  } finally {
                    setContestBusy(false);
                  }
                }}
                className="space-y-4"
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Thời lượng làm bài (phút):
                  </label>
                  <input
                    type="number"
                    min="10"
                    max="1440"
                    className="input w-full font-mono text-sm"
                    value={contestForm.duration_minutes}
                    onChange={(e) => setContestForm({ ...contestForm, duration_minutes: e.target.value })}
                    required
                  />
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    Mặc định 180 phút (3 tiếng).
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Mật khẩu kỳ thi:
                  </label>
                  <input
                    type="text"
                    className="input w-full font-mono text-sm"
                    placeholder="Để trống nếu kỳ thi tự do / công khai"
                    value={contestForm.password}
                    onChange={(e) => setContestForm({ ...contestForm, password: e.target.value })}
                  />
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    Nếu đặt mật khẩu, thí sinh cần nhập đúng mật khẩu để mở đề và nộp bài.
                  </span>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 space-y-2.5">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-200">
                    <input
                      type="checkbox"
                      checked={contestForm.start_now}
                      onChange={(e) => setContestForm({ ...contestForm, start_now: e.target.checked })}
                      className="rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-0"
                    />
                    <span>Bắt đầu kỳ thi ngay bây giờ</span>
                  </label>

                  {!contestForm.start_now && (
                    <div className="pt-2 border-t border-slate-800/80">
                      <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                        Thời gian bắt đầu cụ thể:
                      </label>
                      <input
                        type="datetime-local"
                        className="input text-xs w-full font-mono"
                        value={contestForm.start_time}
                        onChange={(e) => setContestForm({ ...contestForm, start_time: e.target.value })}
                        required={!contestForm.start_now}
                      />
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setContestModalExam(null)}
                    disabled={contestBusy}
                    className="btn-secondary text-xs px-3 py-1.5"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={contestBusy}
                    className="btn-primary text-xs px-4 py-1.5 font-semibold flex items-center gap-1.5"
                  >
                    <span>{contestBusy ? '⏳ Đang tạo...' : '🚀 Tạo Kỳ thi ngay'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ExamEditor() {
  const { id } = useParams();
  const nav = useNavigate();
  const isNew = !id;

  const [form, setForm] = useState({
    code: '',
    title: '',
    category: 'HSG THPT',
    scope: 'Toàn quốc',
    organizer: '',
    year: 2026,
    exam_date: '',
    description: '',
    is_public: true,
    publish_at: null,
    allowed_role: '',
  });

  const [examDetail, setExamDetail] = useState(null);
  const [examProblems, setExamProblems] = useState([]);
  const [allProblems, setAllProblems] = useState([]);
  const [selectedProbId, setSelectedProbId] = useState('');
  const [probPoints, setProbPoints] = useState(10);
  const [error, setError] = useState(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => {
    if (isNew) return;
    api(`/exams/${id}`)
      .then((ex) => {
        setExamDetail(ex);
        setForm({
          code: ex.code,
          title: ex.title,
          category: ex.category,
          scope: ex.scope,
          organizer: ex.organizer || '',
          year: ex.year,
          exam_date: ex.exam_date || '',
          description: ex.description || '',
          is_public: ex.is_public,
          publish_at: ex.publish_at || null,
          allowed_role: ex.allowed_role || '',
        });
        setExamProblems(
          (ex.problems || []).map((p, idx) => ({
            problem_id: p.problem_id,
            code: p.code,
            title: p.title,
            points: p.points || 10,
            order_index: idx,
          }))
        );
      })
      .catch(setError);
  };

  useEffect(() => {
    load();
    api('/problems?include_private=true')
      .then((ps) => {
        setAllProblems(ps);
        if (ps.length) setSelectedProbId(String(ps[0].id));
      })
      .catch(() => {});
  }, [id, isNew]);

  const save = async () => {
    if (!form.code.trim() || !form.title.trim()) {
      setError('Vui lòng nhập Mã đề thi và Tên đề thi!');
      return;
    }
    setBusy(true);
    setError(null);
    setMsg('');
    try {
      const payload = {
        ...form,
        year: Number(form.year),
        problems: examProblems.map((p, idx) => ({
          problem_id: p.problem_id,
          points: Number(p.points),
          order_index: idx,
        })),
      };
      if (isNew) {
        const res = await api('/exams', { method: 'POST', body: payload });
        setMsg('Đã tạo đề thi thành công ✓');
        nav(`/admin/exams/${res.id}`, { replace: true });
      } else {
        await api(`/exams/${id}`, { method: 'PUT', body: payload });
        setMsg('Đã lưu đề thi thành công ✓');
        load();
      }
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  const addProblemToExam = () => {
    if (!selectedProbId) return;
    const pid = Number(selectedProbId);
    if (examProblems.some((x) => x.problem_id === pid)) {
      appAlert('Bài này đã có trong đề thi rồi!', 'Thông báo');
      return;
    }
    const target = allProblems.find((x) => x.id === pid);
    if (!target) return;

    setExamProblems((prev) => [
      ...prev,
      {
        problem_id: target.id,
        code: target.code,
        title: target.title,
        points: Number(probPoints) || 10,
        order_index: prev.length,
      },
    ]);
  };

  const removeProblemFromExam = (pid) => {
    setExamProblems((prev) => prev.filter((p) => p.problem_id !== pid));
  };

  const updateProblemPoints = (pid, newPoints) => {
    setExamProblems((prev) =>
      prev.map((p) => (p.problem_id === pid ? { ...p, points: Number(newPoints) || 0 } : p))
    );
  };

  const allScopes = ['Toàn quốc', 'Quốc tế', ...VIETNAM_PROVINCES_63];

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <h2 className="mr-auto text-lg font-bold text-slate-100">
          {isNew ? 'Tạo đề thi mới' : `Chỉnh sửa đề thi: ${form.title}`}
        </h2>
        {msg && <span className="text-sm font-semibold text-emerald-400">{msg}</span>}
        <Link to="/admin/exams" className="btn-secondary">
          Quay lại
        </Link>
        <button className="btn-primary" onClick={save} disabled={busy}>
          {busy ? <Spinner /> : 'Lưu đề thi'}
        </button>
      </div>

      <ErrorBox error={error} />

      {/* Main Info Card */}
      <div className="card grid gap-4 p-5 md:grid-cols-4 border border-slate-800 bg-slate-900/90 rounded-lg">
        <Field label="Mã đề thi (Code / Slug)">
          <input
            className="input font-mono"
            placeholder="vd: qn_ts10_2026, hsg12_haiphong_2026"
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value })}
            required
          />
        </Field>

        <Field label="Tên đề thi (Tiêu đề)">
          <input
            className="input"
            placeholder="vd: Tuyển sinh 10 chuyên Tin Quảng Ninh 2026"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            required
          />
        </Field>

        <Field label="Danh mục">
          <select
            className="input bg-slate-950"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          >
            {EXAM_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Phạm vi (Tỉnh / Thành phố)">
          <select
            className="input bg-slate-950"
            value={form.scope}
            onChange={(e) => setForm({ ...form, scope: e.target.value })}
          >
            {allScopes.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Nơi tổ chức">
          <input
            className="input"
            placeholder="vd: Quảng Ninh, ĐHQGHN..."
            value={form.organizer}
            onChange={(e) => setForm({ ...form, organizer: e.target.value })}
          />
        </Field>

        <Field label="Năm">
          <select
            className="input bg-slate-950 font-mono"
            value={form.year}
            onChange={(e) => setForm({ ...form, year: Number(e.target.value) })}
          >
            {EXAM_YEARS.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Ngày thi (Tùy chọn)">
          <input
            type="text"
            className="input"
            placeholder="vd: 24/06/2026"
            value={form.exam_date}
            onChange={(e) => setForm({ ...form, exam_date: e.target.value })}
          />
        </Field>

        <Field label="Trạng thái hiển thị">
          <label className="flex items-center gap-2 pt-2 cursor-pointer text-xs font-semibold text-slate-300">
            <input
              type="checkbox"
              checked={form.is_public}
              onChange={(e) => setForm({ ...form, is_public: e.target.checked })}
              className="rounded border-slate-700 bg-slate-950 text-emerald-500 focus:ring-0"
            />
            <span>Công khai trong Thư viện đề thi</span>
          </label>
        </Field>

        <Field label="Hẹn giờ mở đề (UTC)">
          <input
            type="datetime-local"
            className="input"
            value={form.publish_at ? String(form.publish_at).slice(0, 16) : ''}
            onChange={(e) => setForm({ ...form, publish_at: e.target.value || null })}
          />
        </Field>

        <Field label="Giới hạn Role vào đề thi">
          <select
            className="input"
            value={form.allowed_role || ''}
            onChange={(e) => setForm({ ...form, allowed_role: e.target.value || '' })}
          >
            <option value="">Mọi người (Không khoá)</option>
            <option value="H/S đội tuyển LVT">🔒 H/S đội tuyển LVT</option>
          </select>
        </Field>

        <div className="md:col-span-4">
          <Field label="Mô tả / Ghi chú về đề thi (Tùy chọn)">
            <textarea
              className="input w-full min-h-[70px] resize-none"
              placeholder="Thông tin thêm về kỳ thi, quy chế thi, thời gian làm bài..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </Field>
        </div>
      </div>

      {/* Problem Management in Exam */}
      <div className="card space-y-4 p-5 border border-slate-800 bg-slate-900/90 rounded-lg">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
              <span>📋 Danh sách bài tập trong đề ({examProblems.length} bài)</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Chọn các bài tập đã có trên LVTOJ để gán vào bộ đề thi này.
            </p>
          </div>

          {/* Add Problem Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              className="input text-xs py-1.5 w-64 bg-slate-950"
              value={selectedProbId}
              onChange={(e) => setSelectedProbId(e.target.value)}
            >
              {allProblems.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.title}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 text-xs text-slate-400">
              <span>Điểm:</span>
              <input
                type="number"
                min={1}
                max={1000}
                value={probPoints}
                onChange={(e) => setProbPoints(Number(e.target.value))}
                className="input text-xs w-20 py-1 font-mono text-center"
              />
            </div>

            <button
              type="button"
              className="btn-primary text-xs px-3 py-1.5 font-bold"
              onClick={addProblemToExam}
            >
              + Thêm vào đề
            </button>
          </div>
        </div>

        {/* Problems Table */}
        <table className="table-oj">
          <thead>
            <tr className="bg-slate-950 text-slate-400 text-xs uppercase">
              <th className="w-16">Thứ tự</th>
              <th className="w-36">Mã bài</th>
              <th>Tên bài</th>
              <th className="w-28 text-center">Điểm số</th>
              <th className="w-20 text-right">Xóa</th>
            </tr>
          </thead>
          <tbody>
            {examProblems.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-6 text-center text-xs text-slate-400">
                  Chưa có bài tập nào được gán vào đề thi này.
                </td>
              </tr>
            ) : (
              examProblems.map((p, idx) => (
                <tr key={p.problem_id} className="border-b border-slate-800/60 hover:bg-slate-800/40">
                  <td className="font-mono text-xs text-slate-400">#{idx + 1}</td>
                  <td className="font-mono text-xs font-bold text-sky-400">{p.code}</td>
                  <td className="text-slate-200 font-semibold">{p.title}</td>
                  <td className="text-center">
                    <input
                      type="number"
                      min={1}
                      max={1000}
                      value={p.points}
                      onChange={(e) => updateProblemPoints(p.problem_id, e.target.value)}
                      className="input text-xs w-20 py-1 font-mono text-center"
                    />
                  </td>
                  <td className="text-right">
                    <button
                      type="button"
                      className="btn-danger text-xs px-2 py-0.5"
                      onClick={() => removeProblemFromExam(p.problem_id)}
                    >
                      Xóa
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

    </div>
  );
}

// ==========================================
// 3. ADMIN USERS
// ==========================================
function AdminUsers() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState(null);
  const [error, setError] = useState(null);
  const [bulkResult, setBulkResult] = useState(null);

  const load = () => api('/users').then(setUsers).catch(setError);
  useEffect(() => {
    load();
  }, []);

  const act = async (fn) => {
    setError(null);
    try {
      await fn();
      load();
    } catch (e) {
      setError(e);
    }
  };

  const [resetPwdInfo, setResetPwdInfo] = useState(null);
  const [copiedPwd, setCopiedPwd] = useState(false);

  const pendingCount = users?.filter((u) => !u.is_approved).length || 0;

  return (
    <div className="space-y-4 animate-fade-in-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <p className="text-xs text-slate-400">Quản lý danh sách thành viên, duyệt tài khoản, phân loại role và khoá tạm thời.</p>
        {pendingCount > 0 && (
          <span className="rounded-md bg-amber-500/20 border border-amber-500/40 px-3 py-1 text-xs font-semibold text-amber-300 animate-pulse">
            ⏳ Có {pendingCount} tài khoản đang chờ duyệt
          </span>
        )}
      </div>

      <ErrorBox error={error} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          className="btn-secondary text-xs border-emerald-500/40 text-emerald-300"
          onClick={() => {
            const csv = '\uFEFFusername,display_name,team_role\nhs001,Nguyễn Văn A,Khác\nhs002,Trần Thị B,H/S đội tuyển LVT\n';
            const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
            const a = document.createElement('a');
            a.href = url;
            a.download = 'mau_tao_tai_khoan.csv';
            a.click();
            URL.revokeObjectURL(url);
          }}
        >
          ⬇️ Tải CSV mẫu
        </button>
        <label className="btn-secondary text-xs border-sky-500/40 text-sky-300 cursor-pointer">
          📥 Tạo tài khoản hàng loạt từ CSV (username,display_name,team_role)
          <input
            type="file"
            accept=".csv,.txt"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const token = localStorage.getItem('oj_token');
              const fd = new FormData();
              fd.append('file', file);
              const res = await fetch(`${getApiBase()}/users/bulk-import`, {
                method: 'POST',
                headers: token ? { Authorization: `Bearer ${token}` } : {},
                body: fd,
              });
              const data = await res.json();
              setBulkResult(data);
              load();
              e.target.value = '';
            }}
          />
        </label>
      </div>
      {bulkResult && (
        <div className="card p-3 border border-emerald-500/40 bg-emerald-950/20 text-xs space-y-2">
          <div className="font-bold text-emerald-300">
            ✅ Đã tạo {bulkResult.created?.length || 0} tài khoản (bỏ qua {bulkResult.skipped?.length || 0} trùng):
          </div>
          {bulkResult.created?.length > 0 && (
            <pre className="max-h-40 overflow-auto rounded bg-slate-950 p-2 font-mono text-[11px] text-slate-200">
              {bulkResult.created.map((u) => `${u.username},${u.password},${u.display_name},${u.team_role}`).join('\n')}
            </pre>
          )}
        </div>
      )}

      <div className="card overflow-x-auto border border-slate-800">
        <table className="table-oj">
          <thead>
            <tr className="bg-slate-900/90 text-slate-400 text-xs uppercase">
              <th>ID</th>
              <th>Tên người dùng</th>
              <th>Quyền</th>
              <th>Role</th>
              <th>Trạng thái</th>
              <th>Ngày tham gia</th>
              <th className="text-right">Hành động</th>
            </tr>
          </thead>
          <tbody>
            {!users && (
              <tr>
                <td colSpan={7} className="py-6 text-center">
                  <Spinner />
                </td>
              </tr>
            )}
            {users?.map((u) => {
              const isBanned = u.role === 'banned' || u.is_banned;
              const isPending = !u.is_approved;
              const isTempLocked = Boolean(
                u.locked_until &&
                new Date(u.locked_until.endsWith('Z') ? u.locked_until : u.locked_until + 'Z') > new Date()
              );
              return (
                <tr key={u.id} className={`border-b border-slate-800/60 hover:bg-slate-800/40 ${isBanned ? 'bg-rose-950/20' : isPending ? 'bg-amber-950/15' : ''}`}>
                  <td className="font-mono text-slate-500 text-xs">#{u.id}</td>
                  <td className="font-semibold text-slate-200">
                    <Link to={`/user/${u.username}`} className={`hover:underline ${isBanned ? 'line-through text-rose-400' : ''}`}>
                      {u.username}
                    </Link>
                    {u.display_name && (
                      <div className="text-[11px] font-normal text-slate-400">{u.display_name}</div>
                    )}
                    {(u.pending_username || u.pending_display_name) && (
                      <div className="mt-1 flex flex-wrap items-center gap-1">
                        <span className="rounded bg-sky-500/20 border border-sky-500/40 px-1.5 py-0.5 text-[10px] font-mono text-sky-300">
                          ✏️ Xin đổi → {u.pending_username ? `@${u.pending_username}` : ''} {u.pending_display_name ? `(${u.pending_display_name})` : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() => act(() => api(`/users/${u.id}/approve-username`, { method: 'POST' }))}
                          className="rounded bg-emerald-600/30 border border-emerald-500/40 px-1.5 py-0.5 text-[10px] text-emerald-300 hover:bg-emerald-600/50"
                          title="Duyệt đổi username"
                        >
                          ✓ Duyệt tên
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => api(`/users/${u.id}/reject-username`, { method: 'POST' }))}
                          className="rounded bg-rose-600/30 border border-rose-500/40 px-1.5 py-0.5 text-[10px] text-rose-300 hover:bg-rose-600/50"
                          title="Từ chối đổi username"
                        >
                          ✕
                        </button>
                      </div>
                    )}
                    {u.pending_avatar_url && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <img
                          src={u.pending_avatar_url}
                          alt="Pending avatar"
                          className="h-7 w-7 rounded-lg object-cover border border-amber-500/50"
                        />
                        <span className="text-[10px] text-amber-300 font-semibold">Ảnh chờ duyệt</span>
                        <button
                          type="button"
                          onClick={() => act(() => api(`/users/${u.id}/approve-avatar`, { method: 'POST' }))}
                          className="rounded bg-emerald-600/30 border border-emerald-500/40 px-1.5 py-0.5 text-[10px] text-emerald-300 hover:bg-emerald-600/50"
                        >
                          ✓ Duyệt ảnh
                        </button>
                        <button
                          type="button"
                          onClick={() => act(() => api(`/users/${u.id}/reject-avatar`, { method: 'POST' }))}
                          className="rounded bg-rose-600/30 border border-rose-500/40 px-1.5 py-0.5 text-[10px] text-rose-300 hover:bg-rose-600/50"
                          title="Từ chối ảnh đại diện"
                        >
                          ✕
                        </button>
                      </div>
                    )}
                  </td>
                  <td>
                    <select
                      className="input w-auto text-xs py-1"
                      value={u.role}
                      disabled={u.id === me.id}
                      onChange={(e) =>
                        act(() => api(`/users/${u.id}`, { method: 'PATCH', body: { role: e.target.value } }))
                      }
                    >
                      <option value="student">student</option>
                      <option value="admin">admin</option>
                      <option value="banned">banned</option>
                    </select>
                  </td>
                  <td>
                    <select
                      className="input w-auto text-xs py-1"
                      value={u.team_role || 'Khác'}
                      onChange={(e) =>
                        act(() => api(`/users/${u.id}`, { method: 'PATCH', body: { team_role: e.target.value } }))
                      }
                    >
                      <option value="Khác">Khác</option>
                      <option value="H/S đội tuyển LVT">H/S đội tuyển LVT</option>
                    </select>
                  </td>
                  <td className="space-y-1">
                    <div className="flex flex-wrap gap-1">
                      {isPending && (
                        <span className="px-2 py-0.5 rounded text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/40 font-semibold font-mono">
                          ⏳ CHỜ DUYỆT
                        </span>
                      )}
                      {isBanned ? (
                        <span className="px-2 py-0.5 rounded text-[10px] bg-rose-500/20 text-rose-300 border border-rose-500/40 font-semibold font-mono">
                          🚫 BANNED
                        </span>
                      ) : u.role === 'admin' ? (
                        <span className="px-2 py-0.5 rounded text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/40 font-semibold font-mono">
                          ⭐ ADMIN
                        </span>
                      ) : !isPending ? (
                        <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-semibold font-mono">
                          ✓ ACTIVE
                        </span>
                      ) : null}
                      {isTempLocked && (
                        <span className="px-2 py-0.5 rounded text-[10px] bg-orange-500/20 text-orange-300 border border-orange-500/40 font-semibold font-mono" title={`Khoá đến ${fmtTime(u.locked_until)}`}>
                          🔒 TẠM KHOÁ ({fmtTime(u.locked_until)})
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="text-xs text-slate-400 font-mono">{fmtTime(u.created_at)}</td>
                  <td className="space-x-1.5 text-right whitespace-nowrap">
                    {isPending && (
                      <button
                        className="btn-primary text-xs px-2.5 py-1"
                        onClick={() => act(() => api(`/users/${u.id}/approve`, { method: 'POST' }))}
                        title="Duyệt tài khoản này"
                      >
                        ✓ Duyệt
                      </button>
                    )}
                    {u.id !== me.id && (
                      isTempLocked ? (
                        <button
                          className="btn-secondary text-xs px-2 py-1 border-orange-500/40 text-orange-300 hover:bg-orange-950/40"
                          onClick={() => act(() => api(`/users/${u.id}/temp-lock`, { method: 'POST', body: { hours: 0 } }))}
                          title="Mở khoá tạm thời ngay"
                        >
                          🔓 Mở tạm
                        </button>
                      ) : (
                        <button
                          className="btn-secondary text-xs px-2 py-1 border-orange-500/40 text-orange-300 hover:bg-orange-950/40"
                          onClick={async () => {
                            const h = await appPrompt(`Nhập số giờ khoá tạm thời cho ${u.username} (ví dụ: 2 hoặc 0.5):`, '1', 'Khoá tạm thời');
                            if (h === null) return;
                            const hours = parseFloat(h);
                            if (isNaN(hours) || hours <= 0) return appAlert('Số giờ phải > 0', 'Lỗi nhập liệu');
                            act(() => api(`/users/${u.id}/temp-lock`, { method: 'POST', body: { hours } }));
                          }}
                          title="Khoá tạm thời (chỉ xem đề, không test/nộp bài)"
                        >
                          ⏱ Khoá tạm
                        </button>
                      )
                    )}
                    {u.id !== me.id && (
                      isBanned ? (
                        <button
                          className="btn-secondary text-xs px-2.5 py-1 border-emerald-500/40 text-emerald-300 hover:bg-emerald-950/40 font-semibold"
                          onClick={() => act(() => api(`/users/${u.id}/unban`, { method: 'POST' }))}
                          title="Mở khóa tài khoản"
                        >
                          Mở khóa
                        </button>
                      ) : (
                        <button
                          className="btn-secondary text-xs px-2.5 py-1 border-rose-500/40 text-rose-300 hover:bg-rose-950/40 font-semibold"
                          onClick={async () => {
                            if (await appConfirm(`Khóa (ban) tài khoản ${u.username}?`, 'Khóa tài khoản', { isDanger: true })) {
                              act(() => api(`/users/${u.id}/ban`, { method: 'POST' }));
                            }
                          }}
                          title="Khóa tài khoản"
                        >
                          Khóa
                        </button>
                      )
                    )}
                    <button
                      className="btn-secondary text-xs px-2.5 py-1"
                      onClick={async () => {
                        if (!await appConfirm(`Tạo mật khẩu ngẫu nhiên 32 ký tự mới cho ${u.username}?`, 'Tạo mật khẩu ngẫu nhiên')) return;
                        setError(null);
                        try {
                          const res = await api(`/users/${u.id}/reset-password`, { method: 'POST' });
                          setCopiedPwd(false);
                          setResetPwdInfo(res);
                          load();
                        } catch (e) {
                          setError(e);
                        }
                      }}
                    >
                      Đổi pass
                    </button>
                    {u.id !== me.id && (
                      <button
                        className="btn-danger text-xs px-2.5 py-1"
                        onClick={async () => {
                          if (await appConfirm(`Xóa người dùng ${u.username}? Thao tác này không thể hoàn tác!`, 'Xóa người dùng', { isDanger: true })) {
                            act(() => api(`/users/${u.id}`, { method: 'DELETE' }));
                          }
                        }}
                      >
                        Xóa
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {resetPwdInfo &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 animate-modal-backdrop">
            <div className="card w-full max-w-md border border-emerald-500/40 bg-slate-900/95 p-5 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9),0_0_35px_-5px_rgba(16,185,129,0.3)] space-y-4 rounded-2xl animate-modal-bounce">
              <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-2.5">
                <div>
                  <h3 className="text-base font-bold text-slate-100">🔑 Mật khẩu tạm thời (32 ký tự)</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Đã đặt lại mật khẩu cho <strong className="text-emerald-400">@{resetPwdInfo.username}</strong>.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setResetPwdInfo(null)}
                  className="shrink-0 rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white font-bold leading-none"
                >
                  ✕
                </button>
              </div>
              <div className="rounded-md border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-emerald-300 break-all select-all">
                {resetPwdInfo.temporary_password}
              </div>
              <p className="text-xs text-amber-300">
                ⏳ Khi người dùng đăng nhập bằng mật khẩu này, hệ thống sẽ bắt buộc họ phải đổi sang mật khẩu mới.
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  className="btn-secondary text-xs"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(resetPwdInfo.temporary_password);
                      setCopiedPwd(true);
                    } catch {}
                  }}
                >
                  {copiedPwd ? '✓ Đã sao chép' : '📋 Sao chép mật khẩu'}
                </button>
                <button type="button" className="btn-primary text-xs" onClick={() => setResetPwdInfo(null)}>
                  Đóng
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

// ==========================================
// 5. ADMIN SUBMISSIONS (Xem mã nguồn & Giám sát nộp bài)
// ==========================================
function AdminSubmissions() {
  const [subs, setSubs] = useState(null);
  const [error, setError] = useState(null);
  const [viewingSubId, setViewingSubId] = useState(null);
  const [search, setSearch] = useState('');
  const [verdictFilter, setVerdictFilter] = useState('ALL');

  const load = () => api('/submissions?include_all=1').then(setSubs).catch(setError);
  useEffect(() => {
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, []);

  const filtered = subs?.filter((s) => {
    if (verdictFilter !== 'ALL' && s.verdict !== verdictFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const matchUser = (s.username || '').toLowerCase().includes(q);
      const matchProb =
        (s.problem_code || '').toLowerCase().includes(q) ||
        (s.problem_title || '').toLowerCase().includes(q);
      const matchId = String(s.id).includes(q);
      if (!matchUser && !matchProb && !matchId) return false;
    }
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <h2 className="text-base font-bold text-slate-100 flex items-center gap-2">
            <span>📋</span> Quản lý & Xem mã nguồn bài nộp (Submissions)
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Admin có thể xem trực tiếp toàn bộ source code của tất cả thí sinh, kiểm tra kết quả chấm và lỗi biên dịch.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            className="input text-xs w-52"
            placeholder="Tìm theo user, bài tập, ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="input text-xs w-auto py-1"
            value={verdictFilter}
            onChange={(e) => setVerdictFilter(e.target.value)}
          >
            <option value="ALL">Tất cả kết quả</option>
            <option value="AC">Accepted (AC)</option>
            <option value="WA">Wrong Answer (WA)</option>
            <option value="TLE">Time Limit (TLE)</option>
            <option value="RTE">Runtime Error (RTE)</option>
            <option value="CE">Compile Error (CE)</option>
          </select>
          <button className="btn-secondary text-xs px-2.5 py-1" onClick={load}>
            🔄 Làm mới
          </button>
          <button
            className="btn-danger text-xs px-2.5 py-1"
            onClick={async () => {
              if (!await appConfirm('Bạn có chắc chắn muốn XOÁ TẤT CẢ bài nộp trong hệ thống? Hành động này không thể hoàn tác!', 'Xóa tất cả bài nộp', { isDanger: true })) return;
              await api('/submissions', { method: 'DELETE' });
              setSubs([]);
            }}
          >
            🗑 Xoá tất cả
          </button>
        </div>
      </div>

      <ErrorBox error={error} />

      <div className="card overflow-x-auto border border-slate-800">
        <table className="table-oj">
          <thead>
            <tr className="bg-slate-900/90 text-slate-400 text-xs uppercase">
              <th className="w-16">#</th>
              <th>Thời gian</th>
              <th>Thí sinh</th>
              <th>Bài tập</th>
              <th>Ngôn ngữ</th>
              <th>Kết quả</th>
              <th className="text-right">Test</th>
              <th className="text-right">Thời gian</th>
              <th className="text-center w-36">Mã nguồn</th>
            </tr>
          </thead>
          <tbody>
            {!subs && !error && (
              <tr>
                <td colSpan={9} className="py-12 text-center">
                  <Spinner className="h-5 w-5" />
                  <p className="mt-2 text-xs text-slate-500">Đang tải danh sách bài nộp...</p>
                </td>
              </tr>
            )}
            {filtered?.map((s) => (
              <tr key={s.id} className="border-b border-slate-800/60 hover:bg-slate-800/40">
                <td className="font-mono text-xs font-bold text-emerald-400">
                  <button
                    type="button"
                    onClick={() => setViewingSubId(s.id)}
                    className="hover:underline font-bold text-emerald-400"
                    title="Bấm để xem mã nguồn"
                  >
                    #{s.id}
                  </button>
                </td>
                <td className="text-xs text-slate-400 font-mono whitespace-nowrap">
                  {fmtTime(s.created_at)}
                </td>
                <td className="text-xs font-semibold text-slate-200">
                  {s.username}
                </td>
                <td>
                  <span className="font-mono text-xs text-sky-400">[{s.problem_code}]</span>{' '}
                  <span className="text-slate-200 text-xs font-medium">{s.problem_title}</span>
                </td>
                <td className="text-xs font-mono text-slate-400">
                  {LANG_LABEL[s.language] || s.language}
                </td>
                <td>
                  <VerdictBadge verdict={s.verdict} />
                </td>
                <td className="text-right font-mono text-xs text-slate-400">
                  <span
                    className={
                      s.passed_tests === s.total_tests && s.total_tests > 0
                        ? 'text-emerald-400 font-bold'
                        : 'text-slate-300'
                    }
                  >
                    {s.passed_tests}/{s.total_tests}
                  </span>
                </td>
                <td className="text-right font-mono text-xs text-slate-400">
                  {s.verdict === 'CE' ? '—' : `${s.execution_time_ms} ms`}
                </td>
                <td className="text-center whitespace-nowrap space-x-1.5">
                  <button
                    type="button"
                    onClick={() => setViewingSubId(s.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-sky-500/20 border border-sky-500/40 text-sky-300 hover:bg-sky-500/30 hover:text-white font-bold text-xs transition shadow-sm"
                    title="Xem mã nguồn bài nộp của thí sinh này"
                  >
                    <span>👁</span>
                    <span>Xem mã nguồn</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!await appConfirm(`Xoá bài nộp #${s.id}?`, 'Xóa bài nộp', { isDanger: true })) return;
                      await api(`/submissions/${s.id}`, { method: 'DELETE' });
                      setSubs((prev) => (prev || []).filter((item) => item.id !== s.id));
                    }}
                    className="btn-danger text-xs px-2.5 py-1"
                    title="Xoá bài nộp"
                  >
                    🗑 Xoá
                  </button>
                </td>
              </tr>
            ))}
            {filtered && !filtered.length && (
              <tr>
                <td colSpan={9} className="py-10 text-center text-slate-500 text-xs">
                  Không tìm thấy bài nộp nào phù hợp.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Code Viewer Modal */}
      <SubmissionModal
        submissionId={viewingSubId}
        onClose={() => setViewingSubId(null)}
        onDeleted={(sid) => setSubs((prev) => (prev || []).filter((item) => item.id !== sid))}
      />
    </div>
  );
}

// ==========================================
// 6. ADMIN COMMENTS (Duyệt bình luận)
// ==========================================
function AdminComments() {
  const [comments, setComments] = useState(null);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = () => {
    api('/comments/pending').then(setComments).catch(setError);
  };

  useEffect(() => {
    load();
  }, []);

  const approve = async (cid) => {
    setBusyId(cid);
    try {
      await api(`/comments/${cid}/approve`, { method: 'POST' });
      setComments((prev) => (prev || []).filter((c) => c.id !== cid));
    } catch (e) {
      setError(e);
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (cid) => {
    if (!await appConfirm('Từ chối và xoá bình luận này?', 'Xóa bình luận', { isDanger: true })) return;
    setBusyId(cid);
    try {
      await api(`/comments/${cid}`, { method: 'DELETE' });
      setComments((prev) => (prev || []).filter((c) => c.id !== cid));
    } catch (e) {
      setError(e);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-400">
          Danh sách bình luận đang chờ Admin phê duyệt ({comments ? comments.length : 0}).
        </p>
        <button type="button" className="btn-secondary text-xs" onClick={load}>
          ↻ Làm mới
        </button>
      </div>
      <ErrorBox error={error} />
      {!comments ? (
        <Spinner />
      ) : comments.length === 0 ? (
        <div className="card p-8 text-center text-xs text-slate-500 border-slate-800">
          Không có bình luận nào đang chờ duyệt.
        </div>
      ) : (
        <div className="space-y-3">
          {comments.map((c) => (
            <div key={c.id} className="card p-4 border-slate-800 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-bold text-slate-200">{c.username}</span>
                  <span className="text-slate-500">trên bài</span>
                  <Link
                    to={`/problems/${c.problem_id}`}
                    className="font-mono text-sky-400 hover:underline"
                  >
                    [{c.problem_code || c.problem_id}] {c.problem_title || ''}
                  </Link>
                  <span className="text-[11px] font-mono text-slate-500">{fmtTime(c.created_at)}</span>
                </div>
                <p className="text-xs text-slate-300 whitespace-pre-wrap break-words bg-slate-950/60 p-2.5 rounded border border-slate-800">
                  {c.content}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={busyId === c.id}
                  onClick={() => approve(c.id)}
                  className="btn-primary text-xs px-3 py-1"
                >
                  ✓ Duyệt
                </button>
                <button
                  type="button"
                  disabled={busyId === c.id}
                  onClick={() => remove(c.id)}
                  className="btn-danger text-xs px-3 py-1"
                >
                  ✕ Từ chối
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ==========================================
// 7. ADMIN NOTIFICATIONS (Push Broadcast)
// ==========================================
function AdminNotifications() {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [targetRole, setTargetRole] = useState('all');
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState(null);
  const [broadcasts, setBroadcasts] = useState([]);
  const [loadingBroadcasts, setLoadingBroadcasts] = useState(false);

  const loadBroadcasts = async () => {
    setLoadingBroadcasts(true);
    try {
      const res = await api('/notifications/admin/broadcasts');
      setBroadcasts(res?.items || []);
    } catch {} finally {
      setLoadingBroadcasts(false);
    }
  };

  useEffect(() => {
    loadBroadcasts();
  }, []);

  const sendBroadcast = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    setError(null);
    setStatusMsg('');
    try {
      const res = await api('/notifications/broadcast', {
        method: 'POST',
        body: {
          title: title.trim(),
          message: message.trim(),
          target_role: targetRole === 'all' ? null : targetRole,
          link: link.trim() || null,
        },
      });
      setStatusMsg(`✅ Đã gửi thông báo đẩy tới ${res.sent_count} thành viên!`);
      setTitle('');
      setMessage('');
      setLink('');
      loadBroadcasts();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteBroadcast = async (b) => {
    const ok = await appConfirm(
      `Bạn có chắc chắn muốn xóa thông báo "${b.title}" khỏi hệ thống của TẤT CẢ (${b.recipient_count}) người nhận?`,
      'Xóa thông báo',
      { isDanger: true }
    );
    if (!ok) return;
    try {
      setBusy(true);
      const res = await api(`/notifications/admin/broadcast/${b.sample_id}`, { method: 'DELETE' });
      setStatusMsg(`✅ Đã xóa thông báo "${b.title}" (${res?.deleted_count || 0} bản ghi)!`);
      loadBroadcasts();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  const handleClearAll = async () => {
    const ok = await appConfirm(
      'Hệ thống sẽ xoá toàn bộ thông báo của TẤT CẢ thành viên khỏi SQLite và PocketBase. Bạn có chắc chắn muốn thực hiện?',
      'Xóa tất cả thông báo hệ thống',
      { isDanger: true }
    );
    if (!ok) return;
    try {
      setBusy(true);
      const res = await api('/notifications/admin/clear-all', { method: 'DELETE' });
      setStatusMsg(`✅ Đã xoá toàn bộ ${res?.deleted_count || 0} thông báo của tất cả thành viên (đồng bộ SQLite & PocketBase)!`);
      loadBroadcasts();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 max-w-2xl">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-100">Gửi thông báo từ Admin (Push Notification)</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Thông báo sẽ hiện ở chuông thông báo trên thanh điều hướng và đẩy Push Notification trình duyệt cho người dùng.
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={handleClearAll}
          className="btn-danger text-xs px-3 py-1.5 shrink-0"
          title="Xóa toàn bộ thông báo cho tất cả người dùng"
        >
          🗑 Xoá thông báo tất cả thành viên
        </button>
      </div>

      <ErrorBox error={error} />
      {statusMsg && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/30 px-4 py-2.5 text-xs font-medium text-emerald-300">
          {statusMsg}
        </div>
      )}

      <form onSubmit={sendBroadcast} className="card p-4 space-y-3 border border-slate-800">
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">Tiêu đề thông báo *</label>
          <input
            type="text"
            required
            className="input w-full text-sm"
            placeholder="VD: 📢 Lịch thi thử Đội tuyển tuần này"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">Nội dung chi tiết</label>
          <textarea
            rows={4}
            className="input w-full text-sm"
            placeholder="Nhập nội dung thông báo..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Đối tượng nhận</label>
            <select
              className="input w-full text-sm"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
            >
              <option value="all">Tất cả thành viên</option>
              <option value="H/S đội tuyển LVT">H/S đội tuyển LVT</option>
              <option value="H/S lớp 10">H/S lớp 10</option>
              <option value="H/S lớp 11">H/S lớp 11</option>
              <option value="H/S lớp 12">H/S lớp 12</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Đường dẫn khi bấm (tuỳ chọn)</label>
            <input
              type="text"
              className="input w-full text-sm font-mono"
              placeholder="VD: /contests hoặc /exams"
              value={link}
              onChange={(e) => setLink(e.target.value)}
            />
          </div>
        </div>

        <div className="pt-1 flex justify-end">
          <button type="submit" disabled={busy} className="btn-primary px-5 py-2 text-xs font-semibold">
            {busy ? 'Đang gửi...' : '🚀 Gửi thông báo ngay'}
          </button>
        </div>
      </form>

      {/* Broadcast History Table */}
      <div className="space-y-3 pt-4 border-t border-slate-800">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
            <span>📋</span> Lịch sử thông báo đã phát ({broadcasts.length})
          </h3>
          <button
            type="button"
            onClick={loadBroadcasts}
            className="text-xs text-sky-400 hover:text-sky-300"
          >
            Làm mới
          </button>
        </div>

        {broadcasts.length === 0 ? (
          <div className="card p-6 text-center text-xs text-slate-500">
            {loadingBroadcasts ? 'Đang tải...' : 'Chưa có thông báo nào trong hệ thống.'}
          </div>
        ) : (
          <div className="space-y-2.5">
            {broadcasts.map((b) => (
              <div
                key={b.sample_id}
                className="card p-4 flex items-start justify-between gap-4 border border-slate-800 bg-slate-900/60 hover:border-slate-700 transition"
              >
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-slate-100">{b.title}</span>
                    <span className="rounded bg-sky-500/15 px-2 py-0.5 text-[11px] text-sky-300 font-semibold">
                      {b.recipient_count} người nhận
                    </span>
                    <span className="text-[11px] text-slate-500">{fmtTime(b.created_at)}</span>
                  </div>
                  {b.message && (
                    <p className="text-xs text-slate-300 line-clamp-3 whitespace-pre-wrap leading-relaxed">{b.message}</p>
                  )}
                  {b.link && (
                    <p className="text-[11px] text-sky-400 font-mono">Link: {b.link}</p>
                  )}
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleDeleteBroadcast(b)}
                  className="btn-danger text-xs px-3 py-1.5 shrink-0 flex items-center gap-1.5"
                  title="Xóa thông báo này cho tất cả người nhận"
                >
                  <span>🗑</span> Xóa
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ==========================================
// 8. ADMIN BACKUP & RESTORE (SQLite + PocketBase)
// ==========================================
function AdminBackup() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState(null);
  const fileRef = useRef(null);

  const downloadBackup = async () => {
    setBusy(true);
    setError(null);
    setMsg('');
    try {
      const token = localStorage.getItem('oj_token');
      const res = await fetch(`${getApiBase()}/admin/backup`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Không thể tải bản sao lưu');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `lvtoj-backup-${new Date().toISOString().slice(0, 10)}.zip`;
      a.click();
      URL.revokeObjectURL(url);
      setMsg('✅ Đã tải xuống file sao lưu (SQLite + PocketBase)!');
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  const restoreBackup = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!await appConfirm(`CẢNH BÁO: Khôi phục từ "${file.name}" sẽ ghi đè toàn bộ SQLite và PocketBase hiện tại. Tiếp tục?`, 'Cảnh báo khôi phục DB', { isDanger: true })) {
      e.target.value = '';
      return;
    }
    setBusy(true);
    setError(null);
    setMsg('');
    try {
      const token = localStorage.getItem('oj_token');
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(`${getApiBase()}/admin/restore`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: fd,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || 'Khôi phục thất bại');
      setMsg(`✅ Đã khôi phục thành công: ${(data.restored || []).join(', ')}`);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <AdminBackupRecovery />

      <div className="space-y-4 max-w-2xl border-t border-slate-800 pt-5">
        <div>
          <h2 className="text-base font-bold text-slate-100">💾 Sao lưu &amp; Khôi phục thủ công (.zip)</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Tạo bản snapshot đồng bộ của cả SQLite (<code>oj.db</code>) và PocketBase (<code>data.db</code>) trong 1 file <code>.zip</code>.
        </p>
      </div>

      <ErrorBox error={error} />
      {msg && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/30 px-4 py-2.5 text-xs font-medium text-emerald-300">
          {msg}
        </div>
      )}

      <div className="card p-5 border border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm font-bold text-slate-100">📥 Tải bản sao lưu (.zip)</div>
            <div className="text-xs text-slate-400">Bao gồm toàn bộ bài tập, test case, tài khoản, bài nộp, kỳ thi &amp; PocketBase.</div>
          </div>
          <button type="button" disabled={busy} onClick={downloadBackup} className="btn-primary text-xs px-4 py-2">
            {busy ? 'Đang xử lý...' : '📥 Tải Backup ngay'}
          </button>
        </div>

        <div className="border-t border-slate-800 pt-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm font-bold text-amber-300">📤 Khôi phục từ file Backup (.zip)</div>
            <div className="text-xs text-slate-400">Ghi đè dữ liệu hiện tại bằng snapshot từ file <code>.zip</code> đã tải về.</div>
          </div>
          <input ref={fileRef} type="file" accept=".zip" className="hidden" onChange={restoreBackup} />
          <button
            type="button"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
            className="btn-secondary text-xs px-4 py-2 border-amber-500/40 text-amber-300 hover:bg-amber-950/40"
          >
            📤 Chọn file .zip để Khôi phục
          </button>
        </div>
      </div>
      </div>
    </div>
  );
}

// ==========================================
// 9. ADMIN SETTINGS (VPS Judging Mode + AI Provider Priority)
// ==========================================
function AdminSettings() {
  const { t } = useLang();
  const [data, setData] = useState(null);
  const [aiData, setAiData] = useState(null);
  const [autoValData, setAutoValData] = useState(null);
  const [autoStmtData, setAutoStmtData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingAi, setSavingAi] = useState(false);
  const [savingAutoVal, setSavingAutoVal] = useState(false);
  const [savingAutoStmt, setSavingAutoStmt] = useState(false);
  const [error, setError] = useState(null);
  const [msg, setMsg] = useState('');

  const loadSettings = async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const [judgeRes, aiRes, autoValRes, autoStmtRes] = await Promise.all([
        api('/admin/judge-settings'),
        api('/admin/ai-settings').catch(() => null),
        api('/admin/test-integrity/settings').catch(() => null),
        api('/admin/test-integrity/statements/settings').catch(() => null),
      ]);
      setData(judgeRes);
      if (aiRes) setAiData(aiRes);
      if (autoValRes) setAutoValData(autoValRes);
      if (autoStmtRes) setAutoStmtData(autoStmtRes);
    } catch (e) {
      setError(e);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
    const timer = setInterval(() => loadSettings({ silent: true }), 10000);
    return () => clearInterval(timer);
  }, []);

  const handleToggleVpsMode = async () => {
    if (!data || saving) return;
    const nextEnabled = !data.vps_judging_mode;
    if (nextEnabled && !data.vps_judge?.available) {
      const proceed = await appConfirm(
        t('admin_vps_offline_confirm'),
        t('admin_vps_offline_title'),
        { isDanger: true }
      );
      if (!proceed) return;
    }

    setSaving(true);
    setError(null);
    setMsg('');
    try {
      const updated = await api('/admin/judge-settings', {
        method: 'PUT',
        body: { vps_judging_mode: nextEnabled },
      });
      setData(updated);
      notifyJudgeStatusChanged(updated);
      setMsg(nextEnabled ? t('admin_vps_enabled_msg') : t('admin_vps_disabled_msg'));
    } catch (e) {
      setError(e);
    } finally {
      setSaving(false);
    }
  };

  const handleAiPriorityChange = async (nextPriority) => {
    if (savingAi) return;
    setSavingAi(true);
    setError(null);
    setMsg('');
    try {
      const updated = await api('/admin/ai-settings', {
        method: 'PUT',
        body: { priority: nextPriority },
      });
      setAiData(updated);
      setMsg(t('admin_ai_saved'));
    } catch (e) {
      setError(e);
    } finally {
      setSavingAi(false);
    }
  };

  const handleToggleAutoValidation = async () => {
    if (!autoValData || savingAutoVal) return;
    const nextEnabled = !autoValData.auto_test_validation;
    setSavingAutoVal(true);
    setError(null);
    setMsg('');
    try {
      const updated = await api('/admin/test-integrity/settings', {
        method: 'PUT',
        body: { auto_test_validation: nextEnabled },
      });
      setAutoValData(updated);
      setMsg(
        nextEnabled
          ? t('admin_auto_val_enabled_msg', { queued: updated.queued_unverified_problems ?? 0 })
          : t('admin_auto_val_disabled_msg')
      );
    } catch (e) {
      setError(e);
    } finally {
      setSavingAutoVal(false);
    }
  };

  const handleToggleAutoStatementValidation = async () => {
    if (!autoStmtData || savingAutoStmt) return;
    const nextEnabled = !autoStmtData.auto_statement_validation;
    setSavingAutoStmt(true);
    setError(null);
    setMsg('');
    try {
      const updated = await api('/admin/test-integrity/statements/settings', {
        method: 'PUT',
        body: { auto_statement_validation: nextEnabled },
      });
      setAutoStmtData(updated);
      setMsg(
        nextEnabled
          ? t('admin_auto_stmt_enabled_msg', { queued: updated.queued_problems ?? 0 })
          : t('admin_auto_stmt_disabled_msg')
      );
    } catch (e) {
      setError(e);
    } finally {
      setSavingAutoStmt(false);
    }
  };

  const vps = data?.vps_judge || {};
  const homeJudges = data?.home_judges || [];
  const isVpsActive = Boolean(data?.vps_judging_mode);

  const vpsBadgeCls = vps.available
    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
    : vps.status === 'degraded'
      ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
      : 'bg-rose-500/15 text-rose-300 border-rose-500/40';

  const vpsStatusText = vps.available
    ? t('admin_vps_status_ok')
    : vps.status === 'not_configured'
      ? t('admin_vps_status_unconf')
      : vps.status === 'degraded'
        ? t('admin_vps_status_degraded')
        : t('admin_vps_status_down');

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-100">{t('admin_settings_title')}</h2>
          <p className="text-xs text-slate-400 mt-0.5">{t('admin_settings_subtitle')}</p>
        </div>
        <button
          type="button"
          onClick={() => loadSettings()}
          disabled={loading}
          className="btn-secondary text-xs px-3 py-1.5"
        >
          {loading ? t('admin_settings_checking') : t('admin_settings_refresh')}
        </button>
      </div>

      <ErrorBox error={error} />
      {msg && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/30 px-4 py-2.5 text-xs font-medium text-emerald-300">
          {msg}
        </div>
      )}

      {loading && !data ? (
        <div className="card p-6 border border-slate-800 flex items-center gap-2 text-xs text-slate-400">
          <Spinner />
          <span>{t('admin_settings_loading')}</span>
        </div>
      ) : data ? (
        <>
          {/* Currently Active Judging Mode Banner */}
          <div
            className={`rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
              isVpsActive
                ? 'border-amber-500/40 bg-amber-950/25 text-amber-200'
                : 'border-emerald-500/40 bg-emerald-950/20 text-emerald-200'
            }`}
          >
            <div className="space-y-1">
              <div className="text-[11px] uppercase tracking-wider font-semibold opacity-80">
                {t('admin_vps_active_label')}
              </div>
              <div className="text-base font-bold flex items-center gap-2">
                <span>{isVpsActive ? '🛡️' : '🏠'}</span>
                <span>
                  {isVpsActive ? t('admin_vps_active_vps') : t('admin_vps_active_home')}
                </span>
              </div>
              {data.updated_at && (
                <div className="text-[11px] opacity-75">
                  {t('admin_vps_last_updated', { time: fmtTime(data.updated_at) })}
                  {data.updated_by ? ` ${t('admin_vps_updated_by', { user: data.updated_by })}` : ''}
                </div>
              )}
            </div>
            <span
              className={`rounded-full border px-3 py-1 text-xs font-bold ${
                isVpsActive
                  ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                  : 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
              }`}
            >
              {isVpsActive ? 'ACTIVE: VPS' : 'ACTIVE: HOME'}
            </span>
          </div>

          {/* Global Toggle Card: VPS Judging Mode */}
          <div className="card p-5 border border-slate-800 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <label htmlFor="vps-judging-mode-toggle" className="text-sm font-bold text-slate-100 block">
                  VPS Judging Mode
                </label>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {t('admin_vps_desc')}
                </p>
              </div>
              <button
                id="vps-judging-mode-toggle"
                type="button"
                role="switch"
                aria-checked={isVpsActive}
                aria-label="VPS Judging Mode"
                disabled={saving}
                onClick={handleToggleVpsMode}
                className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none ${
                  isVpsActive ? 'bg-amber-500' : 'bg-slate-700'
                } ${saving ? 'opacity-60 cursor-wait' : ''}`}
              >
                <span
                  className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow transition duration-200 ${
                    isVpsActive ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Global Toggle Card: Automatic Test Validation */}
          {autoValData && (
            <div className="card p-5 border border-slate-800 space-y-3">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <label htmlFor="auto-test-validation-toggle" className="text-sm font-bold text-slate-100 block">
                    {t('admin_auto_val_label')}
                  </label>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {t('admin_auto_val_desc')}
                  </p>
                  {autoValData.updated_at && (
                    <div className="text-[11px] text-slate-500">
                      {t('admin_vps_last_updated', { time: fmtTime(autoValData.updated_at) })}
                      {autoValData.updated_by ? ` ${t('admin_vps_updated_by', { user: autoValData.updated_by })}` : ''}
                    </div>
                  )}
                </div>
                <button
                  id="auto-test-validation-toggle"
                  type="button"
                  role="switch"
                  aria-checked={Boolean(autoValData.auto_test_validation)}
                  aria-label={t('admin_auto_val_label')}
                  disabled={savingAutoVal}
                  onClick={handleToggleAutoValidation}
                  className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none ${
                    autoValData.auto_test_validation ? 'bg-emerald-500' : 'bg-slate-700'
                  } ${savingAutoVal ? 'opacity-60 cursor-wait' : ''}`}
                >
                  <span
                    className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow transition duration-200 ${
                      autoValData.auto_test_validation ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
              <div className="flex items-center justify-between border-t border-slate-800/80 pt-2.5 text-[11px] text-slate-400">
                <span>
                  {t('ti_kpi_last_audit')}:{' '}
                  <strong className="font-mono text-slate-200">
                    {autoValData.last_successful_audit ? fmtTime(autoValData.last_successful_audit) : t('ti_never')}
                  </strong>
                </span>
                <Link to="/admin/integrity" className="text-emerald-400 hover:underline font-semibold">
                  {t('admin_tab_integrity')} →
                </Link>
              </div>
            </div>
          )}

          {/* Global Toggle Card: Automatic Problem Statement Validation */}
          {autoStmtData && (
            <div className="card p-5 border border-slate-800 space-y-3">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <label htmlFor="auto-statement-validation-toggle" className="text-sm font-bold text-slate-100 block">
                    {t('admin_auto_stmt_label')}
                  </label>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {t('admin_auto_stmt_desc')}
                  </p>
                  {autoStmtData.updated_at && (
                    <div className="text-[11px] text-slate-500">
                      {t('admin_vps_last_updated', { time: fmtTime(autoStmtData.updated_at) })}
                      {autoStmtData.updated_by ? ` ${t('admin_vps_updated_by', { user: autoStmtData.updated_by })}` : ''}
                    </div>
                  )}
                </div>
                <button
                  id="auto-statement-validation-toggle"
                  type="button"
                  role="switch"
                  aria-checked={Boolean(autoStmtData.auto_statement_validation)}
                  aria-label={t('admin_auto_stmt_label')}
                  disabled={savingAutoStmt}
                  onClick={handleToggleAutoStatementValidation}
                  className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none ${
                    autoStmtData.auto_statement_validation ? 'bg-sky-500' : 'bg-slate-700'
                  } ${savingAutoStmt ? 'opacity-60 cursor-wait' : ''}`}
                >
                  <span
                    className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow transition duration-200 ${
                      autoStmtData.auto_statement_validation ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
              <div className="flex items-center justify-between border-t border-slate-800/80 pt-2.5 text-[11px] text-slate-400">
                <span>
                  {t('ti_kpi_last_audit')}:{' '}
                  <strong className="font-mono text-slate-200">
                    {autoStmtData.last_audit_at ? fmtTime(autoStmtData.last_audit_at) : t('ti_never')}
                  </strong>
                </span>
                <Link to="/admin/integrity?section=statements" className="text-sky-400 hover:underline font-semibold">
                  {t('ti_section_statements')} →
                </Link>
              </div>
            </div>
          )}

          {/* VPS Judge Availability & Resource Limits */}
          <div className="card p-5 border border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-bold text-slate-100 flex items-center gap-2">
                <span>🖥️</span> {t('admin_vps_card_title')}
              </div>
              <div className="flex items-center gap-2">
                {vps.latency_ms != null && (
                  <span className="text-xs font-mono text-slate-400">{vps.latency_ms} ms</span>
                )}
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${vpsBadgeCls}`}>
                  {vpsStatusText}
                </span>
              </div>
            </div>

            <div className="text-xs text-slate-400">{vps.detail}</div>

            {vps.configured && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
                  <div className="text-[10px] uppercase text-slate-500 font-semibold">{t('admin_vps_metric_active')}</div>
                  <div className="text-sm font-mono font-bold text-slate-100 mt-0.5">
                    {vps.active_jobs ?? 0} / {vps.max_concurrent_jobs ?? 1}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
                  <div className="text-[10px] uppercase text-slate-500 font-semibold">{t('admin_vps_metric_queue')}</div>
                  <div className="text-sm font-mono font-bold text-slate-100 mt-0.5">
                    {vps.queued_jobs ?? 0} / {vps.max_queue_size ?? 20}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
                  <div className="text-[10px] uppercase text-slate-500 font-semibold">{t('admin_vps_metric_limits')}</div>
                  <div className="text-sm font-mono font-bold text-slate-100 mt-0.5">
                    {vps.limits?.max_run_memory_mb ? `${vps.limits.max_run_memory_mb} MB` : '—'}
                    {vps.limits?.cpu_quota_pct ? ` · ${vps.limits.cpu_quota_pct}%` : ''}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
                  <div className="text-[10px] uppercase text-slate-500 font-semibold">{t('admin_vps_metric_sandbox')}</div>
                  <div className="text-xs font-mono font-bold text-emerald-300 mt-1">
                    {vps.sandbox || 'isolated'} · {vps.limits?.network === 'disabled' ? 'No Net' : '—'}
                  </div>
                </div>
              </div>
            )}

            {vps.languages?.length > 0 && (
              <div className="pt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="text-slate-500">{t('admin_vps_langs')}</span>
                {vps.languages.map((l) => (
                  <span key={l} className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-slate-300">
                    {LANG_LABEL[l] || l}
                  </span>
                ))}
              </div>
            )}

            {vps.limits?.max_run_memory_mb && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-950/20 px-3 py-2 text-[11px] text-amber-200/90 leading-relaxed">
                {t('admin_vps_compat_note', { mem: vps.limits.max_run_memory_mb })}
              </div>
            )}
          </div>

          {/* Home Server Judge Nodes Status */}
          <div className="card p-5 border border-slate-800 space-y-3">
            <div className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <span>🏠</span> {t('admin_home_card_title')}
            </div>
            {homeJudges.length === 0 ? (
              <p className="text-xs text-slate-500">{t('admin_home_empty')}</p>
            ) : (
              <div className="space-y-2">
                {homeJudges.map((node) => (
                  <div
                    key={node.name}
                    className="rounded-lg border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-xs font-semibold text-slate-200">{node.name}</div>
                      <div className="text-[11px] text-slate-400">{node.detail}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      {node.latency_ms != null && (
                        <span className="text-[11px] font-mono text-slate-500">{node.latency_ms} ms</span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                          node.available
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                            : isVpsActive
                              ? 'bg-sky-500/15 text-sky-300 border-sky-500/40'
                              : 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                        }`}
                      >
                        {node.available ? 'Online' : isVpsActive ? t('admin_home_standby') : 'Offline'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* AI Provider Priority & Diagnostics (Admin Only) */}
          {aiData && (
            <div className="card p-5 border border-slate-800 space-y-4">
              <div>
                <div className="text-sm font-bold text-slate-100">{t('admin_ai_title')}</div>
                <p className="text-xs text-slate-400 mt-0.5">{t('admin_ai_subtitle')}</p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label htmlFor="ai-provider-priority-select" className="text-xs font-semibold text-slate-300">
                  {t('admin_ai_priority_label')}
                </label>
                <select
                  id="ai-provider-priority-select"
                  className="input w-auto text-xs font-medium"
                  value={aiData.priority || 'groq_first'}
                  disabled={savingAi}
                  onChange={(e) => handleAiPriorityChange(e.target.value)}
                >
                  <option value="groq_first">{t('admin_ai_opt_groq_first')}</option>
                  <option value="deepseek_first">{t('admin_ai_opt_deepseek_first')}</option>
                  <option value="groq_only">{t('admin_ai_opt_groq_only')}</option>
                  <option value="deepseek_only">{t('admin_ai_opt_deepseek_only')}</option>
                </select>
                <span className="text-[11px] font-mono text-slate-400">
                  {(aiData.provider_order || []).join(' → ')}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {['groq', 'deepseek'].map((pid) => {
                  const p = aiData.providers?.[pid] || {};
                  return (
                    <div key={pid} className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold uppercase text-slate-200">{pid}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                            p.configured
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                              : 'bg-slate-800 text-slate-400 border-slate-700'
                          }`}
                        >
                          {p.configured ? t('admin_ai_configured', { n: p.key_count }) : t('admin_ai_not_configured')}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono truncate">
                        {t('admin_ai_model')} <span className="text-slate-200">{p.model || '—'}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 flex items-center justify-between">
                        <span>{t('admin_ai_timeout')} {p.timeout_sec}s</span>
                        <span>
                          {t('admin_ai_stats')}{' '}
                          <strong className="text-emerald-400">{p.success_count ?? 0}</strong> /{' '}
                          <strong className="text-rose-400">{p.failure_count ?? 0}</strong>
                        </span>
                      </div>
                      {p.last_error && (
                        <div className="text-[10px] text-rose-300/90 truncate" title={p.last_error}>
                          Last err: {p.last_error}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="rounded-lg border border-slate-800 bg-slate-950/50 px-3 py-2 text-xs text-slate-300 flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">{t('admin_ai_cache_title')}</span>
                <span className="font-mono text-[11px] text-slate-400">
                  {t('admin_ai_cache_summary', {
                    mem: aiData.cache?.memory_entries ?? 0,
                    db: aiData.cache?.db_entries ?? 0,
                    hits: aiData.cache?.hits ?? 0,
                    fb: aiData.cache?.fallback_count ?? 0,
                  })}
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-400">{t('admin_ai_recent')}</div>
                {!aiData.recent_events?.length ? (
                  <p className="text-[11px] text-slate-500">{t('admin_ai_no_events')}</p>
                ) : (
                  <div className="max-h-40 overflow-y-auto space-y-1 font-mono text-[11px]">
                    {aiData.recent_events.slice(0, 8).map((ev, idx) => (
                      <div key={idx} className="flex items-center justify-between gap-2 rounded bg-slate-950/70 px-2.5 py-1 border border-slate-800/70">
                        <span className={ev.ok ? 'text-emerald-400' : 'text-rose-400'}>
                          {ev.ok ? '✓' : '✗'} [{ev.provider}] {ev.task}{ev.fallback ? ' (fallback)' : ''}
                        </span>
                        <span className="text-slate-500">{ev.latency_ms} ms</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Automated Database Backup & Recovery Section */}
          <div className="card p-5 border border-slate-800">
            <AdminBackupRecovery />
          </div>
        </>
      ) : null}
    </div>
  );
}
