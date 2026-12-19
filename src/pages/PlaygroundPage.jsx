import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import { api, getApiBase, getToken } from '../api';
import { useAuth } from '../auth';
import { useLang } from '../i18n';
import { useTheme } from '../theme';
import { CopyButton, ErrorBox, Spinner } from '../components/ui';
import { appConfirm, appPrompt } from '../components/AppDialog';

const DEFAULT_LANGS = [
  { id: 'cpp14', label: 'C++14', flag: '-std=c++14', filename: 'main.cpp', monaco: 'cpp', compiler_version: '' },
  { id: 'cpp14_themis', label: 'C++14-Themis', flag: '-std=c++14 -O2 -s -static -lm', filename: 'main.cpp', monaco: 'cpp', compiler_version: '' },
  { id: 'cpp17', label: 'C++17', flag: '-std=c++17', filename: 'main.cpp', monaco: 'cpp', compiler_version: '' },
  { id: 'cpp17_themis', label: 'C++17-Themis', flag: '-std=c++17 -O2 -s -static -lm', filename: 'main.cpp', monaco: 'cpp', compiler_version: '' },
  { id: 'cpp20', label: 'C++20', flag: '-std=c++20', filename: 'main.cpp', monaco: 'cpp', compiler_version: '' },
  { id: 'cpp20_themis', label: 'C++20-Themis', flag: '-std=c++20 -O2 -s -static -lm', filename: 'main.cpp', monaco: 'cpp', compiler_version: '' },
  { id: 'cpp26', label: 'C++26', flag: '-std=c++26', filename: 'main.cpp', monaco: 'cpp', compiler_version: '' },
  { id: 'cpp26_themis', label: 'C++26-Themis', flag: '-std=c++26 -O2 -s -static -lm', filename: 'main.cpp', monaco: 'cpp', compiler_version: '' },
  { id: 'python3', label: 'Python 3', flag: '', filename: 'main.py', monaco: 'python', compiler_version: '' },
];

const CPP_DEFAULT = `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    cout.tie(nullptr);

    string name;
    if (getline(cin, name) && !name.empty()) {
        cout << "Hello, " << name << "!\\n";
    } else {
        cout << "Hello, LVT OJ!\\n";
    }
    return 0;
}
`;

const PY_DEFAULT = `import sys

data = sys.stdin.read().strip()
if data:
    print(f"Hello, {data}!")
else:
    print("Hello, LVT OJ!")
`;

const getTemplate = (langId) => (langId === 'python3' ? PY_DEFAULT : CPP_DEFAULT);
const codeKey = (langId) => `oj_playground_code_${langId}`;
const FILES_KEY = 'oj_playground_files_v1';
const ACTIVE_FILE_KEY = 'oj_playground_active_file_v1';
const STDIN_KEY = 'oj_playground_stdin';
const FONT_KEY = 'oj_playground_fontsize';

const getMonacoLangByFilename = (name, fallbackLang) => {
  const low = (name || '').toLowerCase();
  if (low.endsWith('.py')) return 'python';
  if (low.endsWith('.cpp') || low.endsWith('.cc') || low.endsWith('.cxx') || low.endsWith('.c') || low.endsWith('.h') || low.endsWith('.hpp')) return 'cpp';
  if (low.endsWith('.inp') || low.endsWith('.out') || low.endsWith('.txt')) return 'plaintext';
  return fallbackLang === 'python3' ? 'python' : 'cpp';
};

const isRunnableFile = (name) => {
  const low = (name || '').toLowerCase();
  return low.endsWith('.cpp') || low.endsWith('.cc') || low.endsWith('.cxx') || low.endsWith('.c') || low.endsWith('.py');
};

const loadInitialFiles = (defaultLang) => {
  try {
    const raw = localStorage.getItem(FILES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    /* ignore */
  }
  const initLang = DEFAULT_LANGS.some((l) => l.id === defaultLang) ? defaultLang : 'cpp26_themis';
  const initName = initLang === 'python3' ? 'main.py' : 'main.cpp';
  const initContent = localStorage.getItem(codeKey(initLang)) ?? getTemplate(initLang);
  return [{ id: 'f_1', name: initName, language: initLang, content: initContent }];
};

const STATUS_BADGE = {
  READY: 'border-slate-700 bg-slate-800/70 text-slate-300',
  RUNNING: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
  OK: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  CE: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  RE: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  TLE: 'border-orange-500/40 bg-orange-500/15 text-orange-300',
  MLE: 'border-purple-500/40 bg-purple-500/15 text-purple-300',
};

function useSplitter(initial = 60) {
  const [pct, setPct] = useState(initial);
  const ref = useRef(null);
  const onMouseDown = (e) => {
    e.preventDefault();
    const move = (ev) => {
      if (!ref.current) return;
      const r = ref.current.getBoundingClientRect();
      setPct(Math.min(78, Math.max(30, ((ev.clientX - r.left) / r.width) * 100)));
    };
    const up = () => {
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', up);
      document.body.style.cursor = '';
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
    document.body.style.cursor = 'col-resize';
  };
  return { pct, ref, onMouseDown };
}

export default function PlaygroundPage() {
  const { user, loading: authLoading } = useAuth();
  const { t } = useLang();
  const { theme } = useTheme();
  const split = useSplitter(60);

  const [languages, setLanguages] = useState(DEFAULT_LANGS);
  const [judgeAvailable, setJudgeAvailable] = useState(true);
  const [lang, setLang] = useState(() => {
    const saved = localStorage.getItem('oj_lang');
    return DEFAULT_LANGS.some((l) => l.id === saved) ? saved : 'cpp26_themis';
  });
  const [fontSize, setFontSize] = useState(() => Number(localStorage.getItem(FONT_KEY)) || 14);
  const [files, setFiles] = useState(() => loadInitialFiles(lang));
  const [activeFileId, setActiveFileId] = useState(() => {
    const savedId = localStorage.getItem(ACTIVE_FILE_KEY);
    return savedId || 'f_1';
  });
  const activeFile = files.find((f) => f.id === activeFileId) || files[0];
  const code = activeFile?.content ?? '';
  const [stdin, setStdin] = useState(() => localStorage.getItem(STDIN_KEY) ?? '');
  const [ioTab, setIoTab] = useState('input'); // 'input' | 'output' | 'errors' | 'terminal'

  // Interactive Terminal state
  const [termRunning, setTermRunning] = useState(false);
  const [termLines, setTermLines] = useState('');
  const [termInput, setTermInput] = useState('');
  const [termStatus, setTermStatus] = useState('');
  const wsRef = useRef(null);
  const termEndRef = useRef(null);

  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);

  const editorRef = useRef(null);
  const runRef = useRef(null);
  const filesRef = useRef(files);
  filesRef.current = files;
  const activeFileRef = useRef(activeFile);
  activeFileRef.current = activeFile;
  const codeRef = useRef(code);
  codeRef.current = code;
  const stdinRef = useRef(stdin);
  stdinRef.current = stdin;
  const langRef = useRef(lang);
  langRef.current = lang;

  useEffect(() => {
    api('/playground/languages')
      .then((res) => {
        if (Array.isArray(res?.languages) && res.languages.length) {
          setLanguages(res.languages);
        }
        if (typeof res?.judge_available === 'boolean') {
          setJudgeAvailable(res.judge_available);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(FILES_KEY, JSON.stringify(files));
    } catch {
      /* ignore */
    }
  }, [files]);

  useEffect(() => {
    if (activeFile?.id) {
      localStorage.setItem(ACTIVE_FILE_KEY, activeFile.id);
    }
  }, [activeFile?.id]);

  useEffect(() => {
    localStorage.setItem('oj_lang', lang);
  }, [lang]);

  useEffect(() => {
    localStorage.setItem(FONT_KEY, String(fontSize));
  }, [fontSize]);

  const selectFile = (file) => {
    setActiveFileId(file.id);
    const low = (file.name || '').toLowerCase();
    if (low.endsWith('.py')) {
      setLang('python3');
    } else if (low.endsWith('.cpp') || low.endsWith('.cc') || low.endsWith('.cxx') || low.endsWith('.c')) {
      setLang(file.language && file.language !== 'python3' ? file.language : (lang === 'python3' ? 'cpp17' : lang));
    }
  };

  const handleLanguageChange = (newLang) => {
    setLang(newLang);
    if (activeFile && isRunnableFile(activeFile.name)) {
      setFiles((prev) =>
        prev.map((f) => (f.id === activeFile.id ? { ...f, language: newLang } : f))
      );
    }
  };

  const onCodeChange = (val) => {
    const v = val ?? '';
    if (!activeFile) return;
    setFiles((prev) =>
      prev.map((f) => (f.id === activeFile.id ? { ...f, content: v } : f))
    );
    localStorage.setItem(codeKey(lang), v);
  };

  const handleCreateFile = async () => {
    const rawName = await appPrompt(
      'Nhập tên file mới (vd: bai1.cpp, solve.py, BAI1.INP, helper.h):',
      'Tạo file mới',
      'bai1.cpp'
    );
    const name = (rawName || '').trim().replace(/[/\\]/g, '');
    if (!name) return;
    if (files.some((f) => f.name.toLowerCase() === name.toLowerCase())) {
      showToast(`File "${name}" đã tồn tại`, false);
      return;
    }
    const low = name.toLowerCase();
    const fileLang = low.endsWith('.py') ? 'python3' : (lang === 'python3' ? 'cpp17' : lang);
    const defaultContent = low.endsWith('.py')
      ? PY_DEFAULT
      : (low.endsWith('.cpp') || low.endsWith('.cc') || low.endsWith('.cxx') || low.endsWith('.c'))
      ? CPP_DEFAULT
      : '';
    const newFile = {
      id: `f_${Date.now()}`,
      name,
      language: fileLang,
      content: defaultContent,
    };
    setFiles((prev) => [...prev, newFile]);
    setActiveFileId(newFile.id);
    if (isRunnableFile(name)) {
      setLang(fileLang);
    }
  };

  const handleRenameFile = async (file) => {
    const rawName = await appPrompt('Nhập tên file mới:', 'Đổi tên file', file.name);
    const name = (rawName || '').trim().replace(/[/\\]/g, '');
    if (!name || name === file.name) return;
    if (files.some((f) => f.id !== file.id && f.name.toLowerCase() === name.toLowerCase())) {
      showToast(`File "${name}" đã tồn tại`, false);
      return;
    }
    const low = name.toLowerCase();
    const updatedLang = low.endsWith('.py') ? 'python3' : (file.language === 'python3' ? 'cpp17' : file.language);
    setFiles((prev) =>
      prev.map((f) => (f.id === file.id ? { ...f, name, language: updatedLang } : f))
    );
    if (file.id === activeFile?.id && isRunnableFile(name)) {
      setLang(updatedLang);
    }
  };

  const handleDeleteFile = async (file) => {
    if (files.length <= 1) {
      showToast('Cần giữ lại ít nhất 1 file trong workspace', false);
      return;
    }
    if (!(await appConfirm(`Xóa file "${file.name}"?`, 'Xóa file', { isDanger: true }))) return;
    const remaining = files.filter((f) => f.id !== file.id);
    setFiles(remaining);
    if (activeFile?.id === file.id && remaining[0]) {
      selectFile(remaining[0]);
    }
  };

  const onStdinChange = (val) => {
    setStdin(val);
    localStorage.setItem(STDIN_KEY, val);
  };

  const showToast = useCallback((text, ok = true) => {
    setToast({ text, ok });
    setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    if (ioTab === 'terminal' && termEndRef.current) {
      termEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [termLines, ioTab]);

  useEffect(() => {
    return () => {
      try {
        wsRef.current?.close();
      } catch {
        /* ignore */
      }
    };
  }, []);

  const stopInteractiveTerm = useCallback(() => {
    if (wsRef.current) {
      try {
        if (wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'kill' }));
        }
        wsRef.current.close();
      } catch {
        /* ignore */
      }
      wsRef.current = null;
    }
    setTermRunning(false);
    setTermStatus('Stopped');
  }, []);

  const startInteractiveTerm = useCallback(() => {
    const curFile = activeFileRef.current;
    if (curFile && !isRunnableFile(curFile.name)) {
      showToast(`File "${curFile.name}" là file dữ liệu. Hãy chọn file .cpp hoặc .py để chạy Terminal!`, false);
      return;
    }
    const currentCode = (editorRef.current ? editorRef.current.getValue() : codeRef.current) || '';
    if (!currentCode.trim()) return;

    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        /* ignore */
      }
    }

    const isPy = curFile?.name?.toLowerCase().endsWith('.py');
    const targetLang = isPy ? 'python3' : (langRef.current === 'python3' ? 'cpp17' : langRef.current);
    const extraFiles = {};
    for (const f of filesRef.current || []) {
      if (!curFile || f.id !== curFile.id) {
        if (!isRunnableFile(f.name) || f.name.toLowerCase().endsWith('.h') || f.name.toLowerCase().endsWith('.hpp')) {
          extraFiles[f.name] = f.content || '';
        }
      }
    }

    setIoTab('terminal');
    setTermRunning(true);
    setTermStatus('Connecting...');
    setTermLines(`$ compile & run ${curFile?.name || 'main'} (${targetLang})\n`);

    const wsBase = getApiBase().replace(/^http/, 'ws');
    const token = getToken() || '';
    const ws = new WebSocket(`${wsBase}/playground/ws/run?token=${encodeURIComponent(token)}`);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          language: targetLang,
          source_code: currentCode,
          filename: curFile?.name || undefined,
          extra_files: extraFiles,
          memory_limit_mb: 256,
          session_timeout_sec: 60,
        })
      );
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'status') {
          setTermStatus(msg.message || msg.status || '');
        } else if (msg.type === 'output') {
          setTermLines((prev) => prev + (msg.data || ''));
        } else if (msg.type === 'ce') {
          setTermLines((prev) => prev + `\n[Compilation Error]\n${msg.compile_output || ''}\n`);
          setTermStatus('CE');
          setTermRunning(false);
        } else if (msg.type === 'error') {
          setTermLines((prev) => prev + `\n[Error] ${msg.message || 'Unknown error'}\n`);
          setTermStatus('Error');
          setTermRunning(false);
        } else if (msg.type === 'exit') {
          setTermLines((prev) => prev + `\n[Process exited with code ${msg.exit_code} in ${msg.execution_time_ms} ms]\n`);
          setTermStatus(`Exited (${msg.exit_code})`);
          setTermRunning(false);
        }
      } catch {
        /* ignore malformed ws frame */
      }
    };

    ws.onerror = () => {
      setTermLines((prev) => prev + '\n[WebSocket connection error]\n');
      setTermStatus('Disconnected');
      setTermRunning(false);
    };

    ws.onclose = () => {
      setTermRunning(false);
      wsRef.current = null;
    };
  }, [showToast]);

  const sendTermInput = (e) => {
    e.preventDefault();
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    const line = termInput + '\n';
    wsRef.current.send(JSON.stringify({ type: 'input', data: line }));
    setTermInput('');
  };

  const handleRun = useCallback(async () => {
    if (running) return;
    const curFile = activeFileRef.current;
    if (curFile && !isRunnableFile(curFile.name)) {
      showToast(`File "${curFile.name}" là file dữ liệu. Hãy chọn file .cpp hoặc .py để compile & chạy!`, false);
      return;
    }
    const currentCode = (editorRef.current ? editorRef.current.getValue() : codeRef.current) || '';
    if (!currentCode.trim()) return;
    const isPy = curFile?.name?.toLowerCase().endsWith('.py');
    const targetLang = isPy ? 'python3' : (langRef.current === 'python3' ? 'cpp17' : langRef.current);

    const extraFiles = {};
    for (const f of filesRef.current || []) {
      if (!curFile || f.id !== curFile.id) {
        if (!isRunnableFile(f.name) || f.name.toLowerCase().endsWith('.h') || f.name.toLowerCase().endsWith('.hpp')) {
          extraFiles[f.name] = f.content || '';
        }
      }
    }

    setRunning(true);
    setError(null);
    try {
      const res = await api('/playground/run', {
        method: 'POST',
        body: {
          language: targetLang,
          source_code: currentCode,
          stdin: stdinRef.current,
          filename: curFile?.name || undefined,
          extra_files: extraFiles,
          time_limit_ms: 2000,
          memory_limit_mb: 256,
        },
      });
      setResult(res);
      if (res.status === 'CE' || res.status === 'RE' || res.status === 'MLE' || res.stderr) {
        setIoTab(res.status === 'OK' && res.stdout ? 'output' : 'errors');
      } else {
        setIoTab('output');
      }
      const statusLabel = {
        OK: t('pg_status_ok'),
        CE: t('pg_status_ce'),
        RE: t('pg_status_re'),
        TLE: t('pg_status_tle'),
        MLE: t('pg_status_mle'),
      }[res.status] || res.status;
      showToast(`${statusLabel} · ${res.execution_time_ms} ms`, res.status === 'OK');
    } catch (e) {
      setError(e);
      setIoTab('errors');
      showToast(e.message || 'Execution failed', false);
    } finally {
      setRunning(false);
    }
  }, [running, t, showToast]);

  useEffect(() => {
    runRef.current = handleRun;
  }, [handleRun]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'Enter' || e.keyCode === 13)) {
        e.preventDefault();
        e.stopPropagation();
        runRef.current?.();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, []);

  if (authLoading) return <div className="p-10 text-center"><Spinner /></div>;
  if (!user) return <Navigate to="/login" replace />;

  const curLang = languages.find((l) => l.id === lang) || DEFAULT_LANGS[1];
  const statusKey = running ? 'RUNNING' : (result?.status || 'READY');
  const statusText = {
    READY: t('pg_status_ready'),
    RUNNING: t('pg_status_running'),
    OK: t('pg_status_ok'),
    CE: t('pg_status_ce'),
    RE: t('pg_status_re'),
    TLE: t('pg_status_tle'),
    MLE: t('pg_status_mle'),
  }[statusKey] || statusKey;

  const hasErrors = Boolean(
    error ||
    result?.compile_output?.trim() ||
    result?.stderr?.trim() ||
    (result && result.status !== 'OK')
  );

  const handleReset = async () => {
    const tpl = getTemplate(lang);
    if (code !== tpl && !(await appConfirm(t('pg_reset_confirm'), 'Khôi phục code'))) return;
    onCodeChange(tpl);
    setResult(null);
    setError(null);
  };

  return (
    <div className="flex flex-1 flex-col lg:h-[calc(100vh-3.5rem)] animate-fade-in-up">
      {/* Header */}
      <div className="border-b border-slate-800 bg-slate-950/80 px-4 py-3">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <Link to="/problems" className="hover:text-emerald-400 transition">LVT Judge</Link>
              <span>/</span>
              <span className="text-slate-200 font-medium">{t('pg_title')}</span>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-2.5">
              <h1 className="text-lg font-bold text-slate-100">{t('pg_title')}</h1>
              <span className="text-xs text-slate-400 hidden sm:inline">— {t('pg_subtitle')}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!judgeAvailable && (
              <span className="rounded-md border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-xs font-medium text-rose-300">
                Docker Judge Offline
              </span>
            )}
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${STATUS_BADGE[statusKey] || STATUS_BADGE.READY}`}>
              {running && <Spinner className="h-3 w-3" />}
              <span>{statusText}</span>
            </span>
          </div>
        </div>
      </div>

      {/* Editor Toolbar */}
      <div className="border-b border-slate-800 bg-slate-900/50 px-4 py-2">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2">
          <select
            className="input w-auto text-xs font-semibold"
            value={lang}
            disabled={running}
            onChange={(e) => handleLanguageChange(e.target.value)}
          >
            {languages.map((l) => (
              <option key={l.id} value={l.id}>{l.label}</option>
            ))}
          </select>

          <span className="rounded border border-slate-800 bg-slate-950 px-2 py-1 font-mono text-xs text-emerald-400">
            {activeFile?.name || curLang.filename}
          </span>

          {(curLang.compiler_version || curLang.flag) && (
            <span className="hidden md:inline-block rounded border border-slate-800 bg-slate-950/70 px-2 py-1 font-mono text-[11px] text-slate-400">
              {curLang.compiler_version || `g++ ${curLang.flag}`}
            </span>
          )}

          <div className="flex items-center gap-1 rounded border border-slate-800 bg-slate-950/70 px-2 py-0.5 text-xs text-slate-400">
            <span>Aa</span>
            <select
              className="bg-transparent text-xs text-slate-200 outline-none"
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value))}
              aria-label="Font size"
            >
              {[12, 13, 14, 15, 16, 18].map((sz) => (
                <option key={sz} value={sz} className="bg-slate-900">{sz}px</option>
              ))}
            </select>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              className="btn-secondary text-xs"
              disabled={running}
              onClick={handleReset}
            >
              ↺ {t('pg_reset')}
            </button>
            <button
              type="button"
              className="btn-secondary text-xs border-sky-500/40 text-sky-300 hover:bg-sky-500/15"
              disabled={!code.trim()}
              onClick={termRunning ? stopInteractiveTerm : startInteractiveTerm}
              title="Chạy tương tác qua Terminal (gõ input trực tiếp theo thời gian thực)"
            >
              {termRunning ? '■ Dừng Terminal' : `💻 Terminal (${activeFile?.name || curLang.filename})`}
            </button>
            <button
              type="button"
              className="btn-primary text-xs font-semibold"
              disabled={running || !code.trim()}
              onClick={handleRun}
            >
              {running ? <Spinner className="h-3.5 w-3.5" /> : '▶'} {running ? t('pg_running') : `Compile & ${t('pg_run')} (${activeFile?.name || curLang.filename})`}
            </button>
          </div>
        </div>
      </div>

      {/* File Tabs Bar */}
      <div className="border-b border-slate-800 bg-slate-950/90 px-4 py-1.5 flex items-center gap-1.5 overflow-x-auto">
        {files.map((f) => {
          const isActive = f.id === activeFile?.id;
          return (
            <div
              key={f.id}
              onClick={() => selectFile(f)}
              className={`group flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-mono cursor-pointer shrink-0 transition ${
                isActive
                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300 font-semibold'
                  : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200 hover:border-slate-700'
              }`}
            >
              <span>{f.name}</span>
              {isActive && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRenameFile(f);
                  }}
                  title="Đổi tên file"
                  className="text-[11px] text-slate-400 hover:text-sky-300 px-0.5"
                >
                  ✏️
                </button>
              )}
              {files.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteFile(f);
                  }}
                  title="Xóa file"
                  className="text-slate-500 hover:text-rose-400 px-0.5 font-bold"
                >
                  ×
                </button>
              )}
            </div>
          );
        })}
        <button
          type="button"
          onClick={handleCreateFile}
          className="rounded-md border border-dashed border-slate-700 bg-slate-900/40 px-2.5 py-1 text-xs font-medium text-sky-400 hover:border-sky-500/60 hover:bg-sky-500/10 shrink-0 transition"
        >
          + Tạo file
        </button>
      </div>

      {/* Main Split Workspace */}
      <div ref={split.ref} className="flex flex-1 flex-col lg:flex-row overflow-hidden min-h-0">
        <style>{`@media (min-width: 1024px) { .pg-editor-pane { width: ${split.pct}%; flex: none; } }`}</style>
        {/* Code Editor Pane */}
        <section className="pg-editor-pane flex min-h-[400px] lg:min-h-0 flex-1 flex-col border-b border-slate-800 lg:border-b-0">
          <Editor
            height="100%"
            theme={theme === 'white' ? 'light' : 'vs-dark'}
            language={getMonacoLangByFilename(activeFile?.name, lang)}
            value={code}
            onChange={onCodeChange}
            onMount={(editor, monaco) => {
              editorRef.current = editor;
              if (monaco) {
                // Support both Cmd+Enter (Mac) and Ctrl+Enter (Win/Linux)
                editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
                  runRef.current?.();
                });
                editor.addCommand(monaco.KeyMod.WinCtrl | monaco.KeyCode.Enter, () => {
                  runRef.current?.();
                });
              }
            }}
            options={{
              fontSize,
              minimap: { enabled: false },
              scrollBeyondLastLine: false,
              automaticLayout: true,
              tabSize: 4,
              autoIndent: 'full',
              matchBrackets: 'always',
            }}
            loading={<Spinner />}
          />
        </section>

        {/* Resizer */}
        <div
          onMouseDown={split.onMouseDown}
          className="hidden w-1 cursor-col-resize bg-slate-800 hover:bg-emerald-500 transition-colors lg:block"
        />

        {/* Integrated Terminal I/O Panel */}
        <section className="flex min-h-[300px] min-w-0 flex-1 flex-col bg-slate-950/60">
          {/* Tabs */}
          <div className="flex items-center border-b border-slate-800 bg-slate-900/60 px-2 pt-1.5 gap-1">
            <button
              type="button"
              onClick={() => setIoTab('input')}
              className={`rounded-t-md px-3 py-1.5 text-xs font-semibold transition border-b-2 ${
                ioTab === 'input'
                  ? 'border-emerald-500 text-emerald-400 bg-slate-950/70'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {t('pg_tab_input')}
            </button>
            <button
              type="button"
              onClick={() => setIoTab('output')}
              className={`rounded-t-md px-3 py-1.5 text-xs font-semibold transition border-b-2 ${
                ioTab === 'output'
                  ? 'border-emerald-500 text-emerald-400 bg-slate-950/70'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {t('pg_tab_output')}
            </button>
            <button
              type="button"
              onClick={() => setIoTab('errors')}
              className={`flex items-center gap-1.5 rounded-t-md px-3 py-1.5 text-xs font-semibold transition border-b-2 ${
                ioTab === 'errors'
                  ? 'border-rose-500 text-rose-400 bg-slate-950/70'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>{t('pg_tab_errors')}</span>
              {hasErrors && <span className="h-2 w-2 rounded-full bg-rose-500" />}
            </button>
            <button
              type="button"
              onClick={() => setIoTab('terminal')}
              className={`flex items-center gap-1.5 rounded-t-md px-3 py-1.5 text-xs font-semibold transition border-b-2 ${
                ioTab === 'terminal'
                  ? 'border-sky-500 text-sky-400 bg-slate-950/70'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <span>💻 Terminal</span>
              {termRunning && <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />}
            </button>

            {ioTab === 'output' && result?.stdout && (
              <div className="ml-auto pr-1">
                <CopyButton text={result.stdout} />
              </div>
            )}
          </div>

          {/* Tab Body */}
          <div className="flex-1 overflow-auto p-3">
            {ioTab === 'input' && (
              <textarea
                className="input h-full min-h-[220px] resize-none font-mono text-xs leading-relaxed"
                value={stdin}
                onChange={(e) => onStdinChange(e.target.value)}
                placeholder={t('pg_stdin_placeholder')}
              />
            )}

            {ioTab === 'output' && (
              <div className="space-y-2">
                {result?.stdout_truncated && (
                  <div className="rounded border border-amber-700/50 bg-amber-950/40 px-2.5 py-1.5 text-xs text-amber-300">
                    ⚠️ {t('pg_truncated')}
                  </div>
                )}
                {result?.stdout ? (
                  <pre className="whitespace-pre-wrap break-words rounded-md border border-slate-800 bg-slate-950 p-3 font-mono text-xs text-slate-100">
                    {result.stdout}
                  </pre>
                ) : (
                  <p className="py-10 text-center text-xs text-slate-500 italic">
                    {t('pg_output_empty')}
                  </p>
                )}
              </div>
            )}

            {ioTab === 'errors' && (
              <div className="space-y-3">
                <ErrorBox error={error} />
                {result?.compile_output && (
                  <div>
                    <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-amber-400">
                      Compiler Diagnostics
                    </div>
                    <pre className="whitespace-pre-wrap break-words rounded-md border border-amber-800/50 bg-amber-950/30 p-3 font-mono text-xs text-amber-200">
                      {result.compile_output}
                    </pre>
                  </div>
                )}
                {result?.stderr && (
                  <div>
                    <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-rose-400">
                      stderr
                    </div>
                    <pre className="whitespace-pre-wrap break-words rounded-md border border-rose-800/50 bg-rose-950/30 p-3 font-mono text-xs text-rose-200">
                      {result.stderr}
                    </pre>
                  </div>
                )}
                {!hasErrors && (
                  <p className="py-10 text-center text-xs text-slate-500 italic">
                    {t('pg_errors_empty')}
                  </p>
                )}
              </div>
            )}

            {ioTab === 'terminal' && (
              <div className="flex h-full flex-col gap-2">
                <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                  <span>
                    Trạng thái:{' '}
                    <strong className={termRunning ? 'text-emerald-400' : 'text-slate-300'}>
                      {termStatus || (termRunning ? 'Running' : 'Idle')}
                    </strong>
                  </span>
                  <div className="flex items-center gap-2">
                    {!termRunning ? (
                      <button
                        type="button"
                        onClick={startInteractiveTerm}
                        className="rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-emerald-300 hover:bg-emerald-500/25"
                      >
                        ▶ Chạy lại
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={stopInteractiveTerm}
                        className="rounded border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-rose-300 hover:bg-rose-500/25"
                      >
                        ■ Dừng
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setTermLines('')}
                      className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-slate-300 hover:bg-slate-800"
                    >
                      🧹 Xóa
                    </button>
                  </div>
                </div>

                <pre className="flex-1 min-h-[200px] overflow-auto whitespace-pre-wrap break-words rounded-md border border-slate-800 bg-black/90 p-3 font-mono text-xs text-emerald-300 leading-relaxed">
                  {termLines || 'Bấm "💻 Terminal" để biên dịch và chạy chương trình ở chế độ tương tác (nhập dữ liệu trực tiếp)...'}
                  <span ref={termEndRef} />
                </pre>

                <form onSubmit={sendTermInput} className="flex items-center gap-2">
                  <span className="font-mono text-xs text-emerald-400 font-bold">&gt;</span>
                  <input
                    type="text"
                    className="input flex-1 font-mono text-xs py-1.5"
                    value={termInput}
                    onChange={(e) => setTermInput(e.target.value)}
                    disabled={!termRunning}
                    placeholder={termRunning ? 'Nhập dữ liệu rồi nhấn Enter để gửi vào stdin...' : 'Chương trình chưa chạy'}
                  />
                  <button
                    type="submit"
                    disabled={!termRunning}
                    className="btn-primary text-xs px-3 py-1.5"
                  >
                    Gửi
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* Execution Metrics Footer */}
          <div className="flex flex-wrap items-center gap-4 border-t border-slate-800 bg-slate-900/40 px-3 py-2 font-mono text-[11px] text-slate-400">
            <span>
              {t('pg_exit_code')}: <strong className="text-slate-200">{result?.exit_code ?? '—'}</strong>
            </span>
            <span>
              {t('pg_time')}: <strong className="text-slate-200">{result ? `${result.execution_time_ms} ms` : '—'}</strong>
            </span>
            <span>
              {t('pg_memory')}:{' '}
              <strong className="text-slate-200">
                {result?.memory_kb != null
                  ? result.memory_kb >= 1024
                    ? `${(result.memory_kb / 1024).toFixed(1)} MB`
                    : `${result.memory_kb} KB`
                  : '—'}
              </strong>
            </span>
          </div>
        </section>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 rounded-lg border px-4 py-2.5 text-xs font-semibold shadow-2xl animate-pop-in ${
            toast.ok
              ? 'border-emerald-500/50 bg-emerald-950/90 text-emerald-300'
              : 'border-rose-500/50 bg-rose-950/90 text-rose-300'
          }`}
        >
          {toast.ok ? '✓ ' : '⚠️ '}{toast.text}
        </div>
      )}
    </div>
  );
}
