import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import { api } from '../api';
import { useAuth } from '../auth';
import { useLang } from '../i18n';
import { useTheme } from '../theme';
import CommentsSection from '../components/CommentsSection';
import { CopyButton, DifficultyLabel, ErrorBox, JudgeStatusBadge, Markdown, Spinner, Tags, VerdictBadge, fmtTime } from '../components/ui';
import { useJudgeStatus } from '../judgeStatus';
import { appAlert, appConfirm, appPrompt } from '../components/AppDialog';
import { applyIdeTheme } from '../constants/ideThemes';
import { loadGoogleFont } from '../constants/googleFonts';

const LANGUAGES = [
  { id: 'cpp14', label: 'C++14', monaco: 'cpp' },
  { id: 'cpp14_themis', label: 'C++14-Themis', monaco: 'cpp' },
  { id: 'cpp17', label: 'C++17', monaco: 'cpp' },
  { id: 'cpp17_themis', label: 'C++17-Themis', monaco: 'cpp' },
  { id: 'cpp20', label: 'C++20', monaco: 'cpp' },
  { id: 'cpp20_themis', label: 'C++20-Themis', monaco: 'cpp' },
  { id: 'cpp26', label: 'C++26', monaco: 'cpp' },
  { id: 'cpp26_themis', label: 'C++26-Themis', monaco: 'cpp' },
  { id: 'python3', label: 'Python 3', monaco: 'python' },
];

const cppTemplate = (io) => {
  const slug = io ? io.trim().toUpperCase() : '';
  return `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    cout.tie(nullptr);
${slug ? `\n    if(fopen("${slug}.INP", "r")){\n        freopen("${slug}.INP", "r", stdin);\n        freopen("${slug}.OUT", "w", stdout);\n    }\n` : ''}
    
    
    return 0;
}
`;
};

const TEMPLATES = {
  cpp14: cppTemplate,
  cpp14_themis: cppTemplate,
  cpp17: cppTemplate,
  cpp17_themis: cppTemplate,
  cpp20: cppTemplate,
  cpp20_themis: cppTemplate,
  cpp26: cppTemplate,
  cpp26_themis: cppTemplate,
  python3: (io) => {
    const slug = io ? io.trim().toUpperCase() : '';
    return slug
      ? `with open("${slug}.INP") as f:\n    data = f.read().split()\n\nresult = sum(map(int, data))\n\nwith open("${slug}.OUT", "w") as f:\n    f.write(str(result) + "\\n")\n`
      : `import sys\ninput = sys.stdin.readline\n\na, b = map(int, input().split())\nprint(a + b)\n`;
  },
};

const applyTemplatePlaceholders = (tpl, problem) => {
  const slug = (problem?.io_filename || problem?.code || '').trim();
  const upper = slug.toUpperCase();
  const lower = slug.toLowerCase();
  return String(tpl || '')
    .replace(/\*debai\*/gi, upper)
    .replace(/\*debai_lower\*/gi, lower);
};

const draftKey = (pid, lang) => `oj_draft_${pid}_${lang}`;

function useSplitter(initial = 50) {
  const [pct, setPct] = useState(initial);
  const ref = useRef(null);
  const onMouseDown = (e) => {
    e.preventDefault();
    const move = (ev) => {
      const r = ref.current.getBoundingClientRect();
      setPct(Math.min(75, Math.max(25, ((ev.clientX - r.left) / r.width) * 100)));
    };
    const up = () => { window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); document.body.style.cursor = ''; };
    window.addEventListener('mousemove', move); window.addEventListener('mouseup', up);
    document.body.style.cursor = 'col-resize';
  };
  return { pct, ref, onMouseDown };
}

export default function ProblemDetailPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const contestId = searchParams.get('contest') || searchParams.get('contest_id');
  const examId = searchParams.get('exam') || searchParams.get('exam_id');

  const { user } = useAuth();
  const { t, lang: uiLang } = useLang();
  const { theme } = useTheme();
  const [problem, setProblem] = useState(null);
  const [customTemplates, setCustomTemplates] = useState({});
  const [error, setError] = useState(null);
  const [lang, setLang] = useState(() => {
    const saved = localStorage.getItem('oj_lang');
    return LANGUAGES.some((l) => l.id === saved) ? saved : 'cpp26_themis';
  });
  const [code, setCode] = useState('');
  const [phase, setPhase] = useState(null); // null | running
  const [mode, setMode] = useState(null);   // 'sample' | 'submit'
  const [tests, setTests] = useState([]);   // live per-test results
  const [summary, setSummary] = useState(null);
  const [expanded, setExpanded] = useState(null);
  const [mobileTab, setMobileTab] = useState('statement'); // 'statement' | 'code'
  const split = useSplitter(50);
  const editorRef = useRef(null);
  const loadedEditorKeyRef = useRef('');
  const judgeStatus = useJudgeStatus();

  const placeCursorInTemplate = useCallback((text) => {
    const ed = editorRef.current;
    if (!ed || typeof text !== 'string') return;
    const lines = text.split('\n');
    const retIdx = lines.findIndex((l) => l.trim() === 'return 0;');
    if (retIdx >= 2) {
      const targetLine = retIdx - 1; // 1-based line 2 lines above `return 0;`
      requestAnimationFrame(() => {
        ed.setPosition({ lineNumber: targetLine, column: 5 });
        ed.focus();
      });
    }
  }, []);

  useEffect(() => {
    const qs = new URLSearchParams();
    if (contestId) qs.set('contest_id', contestId);
    if (uiLang === 'en') qs.set('lang', 'en');
    const qStr = qs.toString();
    api(`/problems/${id}${qStr ? `?${qStr}` : ''}`).then(setProblem).catch(setError);
  }, [id, contestId, uiLang]);
  useEffect(() => { localStorage.setItem('oj_lang', lang); }, [lang]);

  // Load draft or template ONLY when problem.id or programming language changes
  // (never reset editor contents or cursor when toggling UI language vi <-> en!)
  const problemId = problem?.id ?? null;
  const problemIo = problem?.io_filename ?? null;
  useEffect(() => {
    if (!problemId) return;
    const key = `${problemId}:${lang}`;
    if (loadedEditorKeyRef.current === key) return;
    loadedEditorKeyRef.current = key;
    const draft = localStorage.getItem(draftKey(problemId, lang));
    const initial = draft ?? (
      customTemplates[lang]?.trim()
        ? applyTemplatePlaceholders(customTemplates[lang], problem)
        : (TEMPLATES[lang] || TEMPLATES.cpp26_themis)(problemIo)
    );
    setCode(initial);
    if (draft === null) placeCursorInTemplate(initial);
  }, [problemId, problemIo, lang, customTemplates, placeCursorInTemplate]);

  const onCodeChange = (v) => {
    const val = v ?? '';
    setCode(val);
    if (problem) {
      localStorage.setItem(draftKey(problem.id, lang), val);
      if (contestId) {
        try {
          sessionStorage.setItem(
            'lvtoj_active_draft',
            JSON.stringify({ contestId: Number(contestId), problemId: problem.id, language: lang, sourceCode: val })
          );
        } catch {
          // ignore
        }
      }
    }
  };

  useEffect(() => {
    if (!contestId || !problem) return;
    try {
      sessionStorage.setItem(
        'lvtoj_active_draft',
        JSON.stringify({ contestId: Number(contestId), problemId: problem.id, language: lang, sourceCode: code })
      );
    } catch {
      // ignore
    }
    return () => {
      try {
        sessionStorage.removeItem('lvtoj_active_draft');
      } catch {
        // ignore
      }
    };
  }, [contestId, problem?.id, lang, code]);

  const [inActiveContest, setInActiveContest] = useState(false);
  const isInExamOrContest = Boolean(contestId || examId || inActiveContest);
  const [favourited, setFavourited] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [noteSaved, setNoteSaved] = useState('');
  const [sharedSols, setSharedSols] = useState(null);
  const [sharedErr, setSharedErr] = useState('');
  const [meatballOpen, setMeatballOpen] = useState(false);
  const [activeModal, setActiveModal] = useState(null);
  const meatballRef = useRef(null);

  useEffect(() => {
    if (!meatballOpen) return;
    const handleClickOutside = (e) => {
      if (meatballRef.current && !meatballRef.current.contains(e.target)) {
        setMeatballOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [meatballOpen]);

  const loadSharedSolutions = () => {
    if (!problem) return;
    setSharedErr('');
    api(`/problems/${problem.id}/shared-solutions${contestId ? `?contest_id=${contestId}` : ''}`)
      .then(setSharedSols)
      .catch((err) => {
        setSharedSols([]);
        setSharedErr(err?.message || t('pdet_shared_ac_req'));
      });
  };
  const [stmtFontSize, setStmtFontSize] = useState(() => Number(localStorage.getItem('oj_stmt_font_size') || 15));
  const ideTheme = localStorage.getItem('oj_ide_theme') || (theme === 'white' ? 'vs' : 'vs-dark');
  const ideFont = localStorage.getItem('oj_ide_font') || 'JetBrains Mono';
  const ideFontSize = Number(localStorage.getItem('oj_ide_font_size') || 14);

  useEffect(() => {
    loadGoogleFont(ideFont);
  }, [ideFont]);

  useEffect(() => {
    if (!user) return;
    api('/users/me/templates')
      .then((d) => setCustomTemplates(d || {}))
      .catch(() => {});
  }, [user?.id]);

  const [diffVotes, setDiffVotes] = useState({ counts: { easy: 0, medium: 0, hard: 0 }, total: 0, my_vote: null });
  const [voteErr, setVoteErr] = useState('');

  useEffect(() => {
    if (!problem) return;
    api(`/problems/${problem.id}/difficulty-votes`)
      .then((res) => res && setDiffVotes(res))
      .catch(() => {});
  }, [problem?.id, user?.id]);

  const handleVoteDiff = async (v) => {
    if (!user || !problem) return;
    setVoteErr('');
    try {
      const res = await api(`/problems/${problem.id}/difficulty-votes`, {
        method: 'POST',
        body: { vote: v },
      });
      if (res) setDiffVotes(res);
    } catch (e) {
      setVoteErr(e?.message || t('pdet_diff_ac_req'));
    }
  };

  useEffect(() => {
    if (!problem || !user) return;
    api('/problems/favourites/mine')
      .then((ids) => setFavourited(Array.isArray(ids) && ids.includes(problem.id)))
      .catch(() => {});
    api(`/problems/${problem.id}/note`)
      .then((res) => setNoteText(res?.content || ''))
      .catch(() => {});
  }, [problem?.id, user?.id]);

  const toggleFav = async () => {
    if (!user || !problem) return;
    try {
      const res = await api(`/problems/${problem.id}/favourite`, { method: 'POST' });
      setFavourited(Boolean(res?.favourited));
    } catch {
      // ignore
    }
  };

  const saveNote = async () => {
    if (!user || !problem) return;
    try {
      await api(`/problems/${problem.id}/note`, { method: 'PUT', body: { content: noteText } });
      setNoteSaved(t('pdet_note_saved'));
      setTimeout(() => setNoteSaved(''), 2000);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!contestId || user?.role === 'admin') {
      setInActiveContest(false);
      return;
    }
    api(`/contests/${contestId}`)
      .then((c) => setInActiveContest(c?.status === 'active'))
      .catch(() => setInActiveContest(false));
  }, [contestId, user?.role]);

  const samples = problem
    ? (problem.samples.length ? problem.samples : (problem.sample_input || problem.sample_output)
      ? [{ id: 0, input_data: problem.sample_input, expected_output: problem.sample_output }] : [])
    : [];

  const runJudge = useCallback(async (which) => {
    setError(null); setSummary(null); setExpanded(null); setMode(which);
    setTests([]);
    setPhase('running');
    try {
      const endpoint = which === 'submit' ? '/submissions/judge' : '/submissions/sample';
      const srv = await api(endpoint, {
        method: 'POST',
        body: {
          problem_id: problem.id,
          language: lang,
          source_code: code,
          contest_id: contestId ? Number(contestId) : null,
        },
      });
      setSummary({
        verdict: srv.verdict,
        passed: srv.passed_tests,
        total: srv.total_tests,
        timeMs: srv.execution_time_ms,
        score: srv.score,
        subtaskBreakdown: srv.subtask_breakdown || [],
        compileError: srv.compile_output || '',
        verdictSource: 'server',
        effectiveMemoryLimitMb: srv.effective_memory_limit_mb ?? null,
        requestedMemoryLimitMb: srv.requested_memory_limit_mb ?? null,
        memoryCapped: Boolean(srv.memory_capped),
        infrastructureMemoryCapHit: Boolean(srv.infrastructure_memory_cap_hit),
      });
      setTests(
        (srv.test_results || []).map((r) => ({
          verdict: r.verdict,
          timeMs: r.time_ms,
          subtask: r.subtask,
          input: r.input,
          expected: r.expected,
          output: r.output,
          stderr: r.stderr,
        }))
      );
    } catch (e) { setError(e); }
    finally { setPhase(null); }
  }, [problem, lang, code, contestId]);

  const runJudgeRef = useRef(null);
  runJudgeRef.current = runJudge;

  const reportedRenderErrorsRef = useRef(new Set());
  const reportRenderError = useCallback((field, info) => {
    if (!problem?.id || !info) return;
    const expr = String(info.expression || '').slice(0, 300);
    const errMsg = String(info.error || 'render_error').slice(0, 300);
    const dedupKey = `${problem.id}:${field}:${expr}`;
    if (reportedRenderErrorsRef.current.has(dedupKey)) return;
    reportedRenderErrorsRef.current.add(dedupKey);
    api(`/problems/${problem.id}/render-error`, {
      method: 'POST',
      body: { field, expression: expr, error: errMsg },
    }).catch(() => {});
  }, [problem?.id]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.key !== 'Enter') return;
      e.preventDefault();
      if (e.shiftKey) {
        if (user && !isTempLocked) runJudgeRef.current?.('submit');
      } else {
        if (!isTempLocked && samples.length) runJudgeRef.current?.('sample');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [user, samples.length]);

  if (error && !problem) return <div className="p-6"><ErrorBox error={error} /></div>;
  if (!problem) return <div className="p-10 text-center"><Spinner /></div>;

  const busy = phase !== null;
  const effLimit = lang === 'python3' ? problem.time_limit_ms * 2 : problem.time_limit_ms;
  const isTempLocked = Boolean(
    user &&
    user.role !== 'admin' &&
    user.locked_until &&
    new Date(user.locked_until.endsWith('Z') ? user.locked_until : user.locked_until + 'Z') > new Date()
  );

  return (
    <div className="flex lg:h-[calc(100vh-3.5rem)] flex-col animate-fade-in-up">
      {contestId && (
        <div className="bg-emerald-950/60 border-b border-emerald-800/60 px-4 py-2 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2 text-emerald-300">
            <span>🏆</span>
            <span>{t('pdet_contest_banner', { id: contestId })}</span>
          </div>
          <Link to={`/contests/${contestId}`} className="text-emerald-400 hover:underline font-semibold">
            {t('pdet_back_contest')}
          </Link>
        </div>
      )}
      {examId && (
        <div className="bg-indigo-950/60 border-b border-indigo-800/60 px-4 py-2 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2 text-indigo-300">
            <span>📝</span>
            <span>{t('pdet_exam_banner', { id: examId })}</span>
          </div>
          <Link to={`/exams/${examId}`} className="text-indigo-400 hover:underline font-semibold">
            {t('pdet_back_exam')}
          </Link>
        </div>
      )}
      {/* Mobile 2-tab switcher */}
      <div className="lg:hidden flex border-b border-slate-800 bg-slate-950 px-3 py-1.5 gap-2">
        <button
          type="button"
          onClick={() => setMobileTab('statement')}
          className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition ${
            mobileTab === 'statement' ? 'bg-emerald-600 text-white' : 'bg-slate-900 text-slate-400'
          }`}
        >
          📄 {t('pdet_tab_statement')}
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('code')}
          className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition ${
            mobileTab === 'code' ? 'bg-emerald-600 text-white' : 'bg-slate-900 text-slate-400'
          }`}
        >
          💻 {t('pdet_tab_code')}
        </button>
      </div>

      <div ref={split.ref} className="flex min-h-0 flex-1 flex-col lg:flex-row">
      {/* ---------------- Left: statement ---------------- */}
      <section className={`min-h-0 overflow-y-auto border-slate-800 p-4 sm:p-5 lg:border-r ${mobileTab === 'statement' ? 'block' : 'hidden lg:block'}`} style={{ flexBasis: `${split.pct}%` }}>
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="font-mono text-xs font-semibold text-slate-500 uppercase tracking-wider">{problem.code}</span>

          <div className="flex items-center gap-1.5">
            {/* Quick Favorite Star */}
            {user && (
              <button
                type="button"
                onClick={toggleFav}
                className={`flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-semibold transition ${
                  favourited
                    ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                    : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-amber-300'
                }`}
                title={favourited ? t('pdet_fav_remove_tip') : t('pdet_fav_add_tip')}
              >
                <span>{favourited ? '⭐' : '☆'}</span>
                <span className="hidden sm:inline">{favourited ? t('pdet_fav_added') : t('pdet_fav_add')}</span>
              </button>
            )}

            {/* Meatball Menu Button */}
            <div className="relative" ref={meatballRef}>
              <button
                type="button"
                onClick={() => setMeatballOpen((prev) => !prev)}
                className={`rounded-md border p-1.5 text-xs transition flex items-center justify-center ${
                  meatballOpen
                    ? 'border-slate-600 bg-slate-800 text-slate-100 shadow'
                    : 'border-slate-800 bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                }`}
                title={t('pdet_options_tip')}
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                  <circle cx="5" cy="12" r="2" />
                  <circle cx="12" cy="12" r="2" />
                  <circle cx="19" cy="12" r="2" />
                </svg>
              </button>

              {meatballOpen && (
                <div className="absolute right-0 top-full mt-1.5 z-50 w-56 rounded-xl border border-slate-700 bg-slate-900/95 backdrop-blur-md p-1.5 shadow-2xl space-y-0.5 animate-fade-in-up">
                  {user && (
                    <button
                      type="button"
                      onClick={() => {
                        toggleFav();
                        setMeatballOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition text-left"
                    >
                      <span className="text-sm">{favourited ? '⭐' : '☆'}</span>
                      <span>{favourited ? t('pdet_fav_remove_tip') : t('pdet_fav_add_tip')}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setActiveModal('diff');
                      setMeatballOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition text-left"
                  >
                    <span className="text-sm">📊</span>
                    <span>{t('pdet_diff_survey')} ({diffVotes.total})</span>
                  </button>

                  {user && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveModal('note');
                        setMeatballOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition text-left"
                    >
                      <span className="text-sm">📝</span>
                      <span>{t('pdet_note_title')}</span>
                      {noteText && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-emerald-400" />}
                    </button>
                  )}

                  {!isInExamOrContest && user && (
                    <button
                      type="button"
                      onClick={() => {
                        loadSharedSolutions();
                        setActiveModal('shared');
                        setMeatballOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-emerald-300 hover:bg-emerald-950/40 transition text-left"
                    >
                      <span className="text-sm">🔓</span>
                      <span>{t('pdet_shared_menu')}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
        <h1 className="mb-2 text-2xl font-semibold text-slate-100">
          {uiLang === 'en' && problem.title_en ? problem.title_en : problem.title}
        </h1>
        <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-400">
          <DifficultyLabel value={problem.difficulty} />
          <span>⏱ {problem.time_limit_ms} ms</span>
          {judgeStatus.activeMode === 'vps' && judgeStatus.vpsMaxRunMemoryMb && judgeStatus.vpsMaxRunMemoryMb < problem.memory_limit_mb ? (
            <span
              className="text-amber-300 font-medium cursor-help"
              title={t('judge_vps_mem_cap_tip', { eff: judgeStatus.vpsMaxRunMemoryMb, orig: problem.memory_limit_mb })}
            >
              💾 {t('judge_vps_mem_cap', { eff: judgeStatus.vpsMaxRunMemoryMb, orig: problem.memory_limit_mb })}
            </span>
          ) : (
            <span>💾 {problem.memory_limit_mb} MB</span>
          )}
          <span>📄 {problem.io_filename
            ? <span className="font-mono text-amber-300">{problem.io_filename.toUpperCase()}.INP / {problem.io_filename.toUpperCase()}.OUT</span>
            : 'stdin / stdout'}</span>
          <Tags tags={problem.tags} />
          <div className="ml-auto flex items-center gap-1">
            <button
              type="button"
              className="rounded border border-slate-800 bg-slate-900 px-1.5 py-0.5 text-[11px] hover:text-white"
              onClick={() => {
                const next = Math.max(12, stmtFontSize - 1);
                setStmtFontSize(next);
                localStorage.setItem('oj_stmt_font_size', String(next));
              }}
              title={t('pdet_font_dec')}
            >
              A-
            </button>
            <button
              type="button"
              className="rounded border border-slate-800 bg-slate-900 px-1.5 py-0.5 text-[11px] hover:text-white"
              onClick={() => {
                const next = Math.min(24, stmtFontSize + 1);
                setStmtFontSize(next);
                localStorage.setItem('oj_stmt_font_size', String(next));
              }}
              title={t('pdet_font_inc')}
            >
              A+
            </button>
          </div>
        </div>
        <div style={{ fontSize: `${stmtFontSize}px` }}>
          <Markdown
            onRenderError={(info) =>
              reportRenderError(
                uiLang === 'en' && problem.statement_md_en ? 'statement_md_en' : 'statement_md',
                info
              )
            }
          >
            {uiLang === 'en' && problem.statement_md_en ? problem.statement_md_en : problem.statement_md}
          </Markdown>
        </div>

        {samples.length > 0 && <h2 className="mt-6 mb-2 text-lg font-semibold text-slate-100">{t('pdet_samples')}</h2>}
        {samples.map((s, i) => (
          <div key={s.id ?? i} className="mb-3 grid gap-2 md:grid-cols-2">
            {[['Input', s.input_data], ['Output', s.expected_output]].map(([label, text]) => (
              <div key={label} className="card overflow-hidden">
                <div className="flex items-center justify-between border-b border-slate-800 px-3 py-1 text-xs text-slate-400">
                  <span>{label} #{i + 1}</span><CopyButton text={text} />
                </div>
                <pre className="max-h-60 overflow-auto p-3 font-mono text-[13px] text-slate-200">{text}</pre>
              </div>
            ))}
          </div>
        ))}

        <div className="mt-6 pt-5 border-t border-slate-800">
          <div className="card border border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm font-semibold text-slate-200">
              📊 {t('pdet_diff_survey')} <span className="text-xs font-normal text-slate-400">({t('pdet_diff_votes', { count: diffVotes.total })})</span>
            </div>
            <div className="flex items-center gap-2">
              {[
                { key: 'easy', label: t('diff_easy'), cls: 'border-emerald-500/40 text-emerald-300 bg-emerald-500/15' },
                { key: 'medium', label: t('diff_medium'), cls: 'border-amber-500/40 text-amber-300 bg-amber-500/15' },
                { key: 'hard', label: t('diff_hard'), cls: 'border-rose-500/40 text-rose-300 bg-rose-500/15' },
              ].map((opt) => {
                const active = diffVotes.my_vote === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    disabled={!user}
                    onClick={() => handleVoteDiff(opt.key)}
                    className={`px-2.5 py-1 rounded-lg text-xs border transition ${
                      active
                        ? opt.cls
                        : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                    } ${!user ? 'opacity-60 cursor-not-allowed' : ''}`}
                  >
                    {opt.label} ({diffVotes.counts?.[opt.key] || 0})
                  </button>
                );
              })}
            </div>
            {voteErr && <div className="w-full text-xs text-rose-400">{voteErr}</div>}
          </div>
        </div>

        {user && (
          <div className="mt-6 pt-5 border-t border-slate-800">
            <details className="card border border-slate-800 p-4">
              <summary className="cursor-pointer font-bold text-sm text-slate-200 flex items-center justify-between">
                <span>📝 {t('pdet_note_title')}</span>
                {noteSaved && <span className="text-xs text-emerald-400 font-normal">✓ {noteSaved}</span>}
              </summary>
              <div className="mt-3 space-y-2">
                <textarea
                  rows={4}
                  className="input w-full text-xs font-mono"
                  placeholder={t('pdet_note_ph')}
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                />
                <div className="flex justify-end">
                  <button type="button" onClick={saveNote} className="btn-primary text-xs px-3 py-1">
                    {t('pdet_note_save')}
                  </button>
                </div>
              </div>
            </details>
          </div>
        )}

        {(problem.editorial_md || problem.editorial_locked) && (
          <div className="mt-8 pt-6 border-t border-slate-800">
            <details className="card border border-slate-800 p-4" open={false}>
              <summary className="cursor-pointer font-bold text-sm text-amber-300 flex items-center gap-2">
                <span>💡 {t('pdet_editorial_title')}</span>
                {problem.editorial_locked && (
                  <span className="text-[11px] font-normal text-slate-400">{t('pdet_editorial_locked_badge')}</span>
                )}
              </summary>
              <div className="mt-3 pt-3 border-t border-slate-800 text-sm">
                {problem.editorial_md ? (
                  <Markdown onRenderError={(info) => reportRenderError('editorial_md', info)}>
                    {problem.editorial_md}
                  </Markdown>
                ) : (
                  <p className="text-xs text-slate-400">
                    {t('pdet_editorial_locked_desc')}
                  </p>
                )}
              </div>
            </details>
          </div>
        )}

        {user && !isInExamOrContest && (
          <div className="mt-6 pt-5 border-t border-slate-800">
            <details
              className="card border border-slate-800 p-4"
              onToggle={(e) => {
                if (e.currentTarget.open && sharedSols === null) {
                  loadSharedSolutions();
                }
              }}
            >
              <summary className="cursor-pointer font-bold text-sm text-emerald-300">
                🔓 {t('pdet_shared_title')}
              </summary>
              <div className="mt-3 space-y-3">
                {sharedErr && <p className="text-xs text-amber-300">{sharedErr}</p>}
                {sharedSols && sharedSols.length === 0 && !sharedErr && (
                  <p className="text-xs text-slate-500">{t('pdet_shared_empty')}</p>
                )}
                {sharedSols?.map((sol) => (
                  <div key={sol.id} className="rounded border border-slate-800 bg-slate-950/70 p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-200">
                        @{sol.username} • <span className="font-mono text-sky-400">{sol.language}</span> • {sol.execution_time_ms} ms
                      </span>
                      <CopyButton text={sol.source_code} />
                    </div>
                    <pre className="max-h-56 overflow-auto rounded bg-slate-900 p-2.5 font-mono text-[11px] text-slate-200">
                      {sol.source_code}
                    </pre>
                  </div>
                ))}
              </div>
            </details>
          </div>
        )}

        {user && !inActiveContest && (
          <div className="mt-6 flex justify-end">
            <button
              type="button"
              className="btn-secondary text-xs px-3 py-1.5 border-rose-500/30 text-rose-300 hover:bg-rose-950/30"
              onClick={async () => {
                const reason = await appPrompt(t('pdet_report_prompt', { code: problem.code }), '', t('pdet_report_title'));
                if (!reason?.trim()) return;
                try {
                  await api(`/problems/${problem.id}/report`, { method: 'POST', body: { reason: reason.trim() } });
                  await appAlert(t('pdet_report_sent'), t('pdet_report_title'));
                } catch (e) {
                  await appAlert(e?.message || t('pdet_report_failed'), t('dlg_error'));
                }
              }}
            >
              {t('pdet_report_btn')}
            </button>
          </div>
        )}

        {!inActiveContest && (
          <div className="mt-8 pt-6 border-t border-slate-800">
            <CommentsSection problemId={problem.id} />
          </div>
        )}
      </section>

      <div onMouseDown={split.onMouseDown} className="hidden w-1 cursor-col-resize bg-slate-800 hover:bg-emerald-600 lg:block" />

      {/* ---------------- Right: IDE ---------------- */}
      <section className={`flex min-h-[540px] min-w-0 flex-1 flex-col ${mobileTab === 'code' ? 'flex' : 'hidden lg:flex'}`}>
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 px-3 py-2">
          <select className="input w-auto" value={lang} onChange={(e) => setLang(e.target.value)} disabled={busy}>
            {LANGUAGES.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
          </select>
          <button className="btn-secondary" title={t('pdet_reset_confirm')} disabled={busy}
            onClick={async () => {
              if (await appConfirm(t('pdet_reset_confirm'), t('pdet_reset_title'))) {
                const tpl = customTemplates[lang]?.trim()
                  ? applyTemplatePlaceholders(customTemplates[lang], problem)
                  : (TEMPLATES[lang] || TEMPLATES.cpp26_themis)(problem.io_filename);
                onCodeChange(tpl);
                placeCursorInTemplate(tpl);
              }
            }}>↺</button>
          <JudgeStatusBadge judge={judgeStatus} onRefresh={judgeStatus.refresh} />
          <div className="ml-auto flex gap-2">
            <button
              className="btn-secondary"
              disabled={busy || isTempLocked || !samples.length}
              title={isTempLocked ? t('pdet_temp_locked', { time: fmtTime(user.locked_until) }) : ''}
              onClick={() => runJudge('sample')}
            >
              {busy && mode === 'sample' ? <Spinner /> : '▶'} {t('pdet_run_sample')}
            </button>
            {user
              ? <button
                  className="btn-primary"
                  disabled={busy || isTempLocked}
                  title={isTempLocked ? t('pdet_temp_locked', { time: fmtTime(user.locked_until) }) : ''}
                  onClick={() => runJudge('submit')}
                >
                  {busy && mode === 'submit' ? <Spinner /> : '⇪'} {t('pdet_submit')}
                </button>
              : <Link to="/login" className="btn-primary">{t('pdet_login_to_submit')}</Link>}
          </div>
        </div>

        {isTempLocked && (
          <div className="border-b border-amber-700/60 bg-amber-950/50 px-4 py-2 text-xs text-amber-300 flex items-center gap-2">
            <span>🔒</span>
            <span>{t('pdet_temp_locked', { time: fmtTime(user.locked_until) })}</span>
          </div>
        )}

        <div className="min-h-[300px] flex-1">
          <Editor
            theme={['vs','vs-dark','hc-black'].includes(ideTheme) ? ideTheme : 'vs-dark'}
            language={LANGUAGES.find((l) => l.id === lang)?.monaco}
            value={code}
            onChange={onCodeChange}
            onMount={(editor, monaco) => {
              editorRef.current = editor;
              applyIdeTheme(monaco, ideTheme);
              if (problem && localStorage.getItem(draftKey(problem.id, lang)) === null) {
                placeCursorInTemplate(editor.getValue());
              }
              if (monaco) {
                editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
                  runJudgeRef.current?.('sample');
                });
                editor.addCommand(monaco.KeyMod.WinCtrl | monaco.KeyCode.Enter, () => {
                  runJudgeRef.current?.('sample');
                });
                editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.Enter, () => {
                  runJudgeRef.current?.('submit');
                });
                editor.addCommand(monaco.KeyMod.WinCtrl | monaco.KeyMod.Shift | monaco.KeyCode.Enter, () => {
                  runJudgeRef.current?.('submit');
                });
              }
            }}
            options={{
              fontSize: ideFontSize,
              fontFamily: `"${ideFont}", monospace`,
              minimap: { enabled: false },
              scrollBeyondLastLine: false,
              automaticLayout: true,
              tabSize: 4,
            }}
            loading={<Spinner />}
          />
        </div>

        {/* ---------------- Verdict panel ---------------- */}
        <div className="max-h-[45%] min-h-[140px] overflow-y-auto border-t border-slate-800 bg-slate-950 p-3 text-sm">
          <ErrorBox error={error} />
          {phase && (
            <div className="mb-2 flex items-center gap-2 text-slate-400">
              <Spinner /> {{
                loading: t('pdet_phase_loading'),
                compiling: t('pdet_phase_compiling'),
                running: t('pdet_phase_running'),
                saving: t('pdet_phase_saving'),
              }[phase]}
            </div>
          )}
          {summary && (
            <div className="mb-3 space-y-2 animate-pop-in">
              <div className="flex flex-wrap items-center gap-3">
                <VerdictBadge verdict={summary.verdict} verdictSource={summary.verdictSource} className="text-sm" />
                {summary.score != null && (
                  <span className="rounded bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-xs font-bold font-mono text-emerald-300">
                    {summary.score} {t('pdet_score_unit')}
                  </span>
                )}
                <span className="text-slate-300">
                  {mode === 'submit' ? t('pdet_submission_res') : t('pdet_sample_res')}: {t('pdet_passed', { passed: summary.passed, total: summary.total })}
                </span>
                <span className="text-slate-500">max {summary.timeMs} ms</span>
                {mode === 'submit' && <Link to="/submissions" className="text-xs text-emerald-400">{t('pdet_view_subs')}</Link>}
              </div>
              {summary.infrastructureMemoryCapHit && (
                <div className="rounded-lg border border-amber-500/40 bg-amber-950/35 px-3 py-2 text-xs text-amber-200 leading-relaxed">
                  {t('judge_vps_mle_notice', {
                    eff: summary.effectiveMemoryLimitMb || 256,
                    orig: summary.requestedMemoryLimitMb || problem.memory_limit_mb,
                  })}
                </div>
              )}
            </div>
          )}
          {summary?.subtaskBreakdown?.length > 0 && (
            <div className="mb-3 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {summary.subtaskBreakdown.map((st) => (
                <div
                  key={st.id}
                  className={`flex items-center justify-between rounded border px-2.5 py-1.5 text-xs ${
                    st.all_passed
                      ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300'
                      : 'border-rose-500/30 bg-rose-950/20 text-rose-300'
                  }`}
                >
                  <span className="font-semibold">
                    {st.all_passed ? '✅' : '❌'} {st.name} ({st.percent}%): {st.passed}/{st.total} test
                  </span>
                  <span className="font-mono font-bold">
                    {st.earned_points}/{st.max_points}{t('pdet_score_short')}
                  </span>
                </div>
              ))}
            </div>
          )}
          {summary?.compileError && (
            <pre className="overflow-x-auto rounded-md border border-sky-900 bg-sky-950/30 p-3 font-mono text-xs text-sky-200">{summary.compileError}</pre>
          )}
          {!summary?.compileError && tests.length > 0 && (
            <div className="space-y-1">
              {tests.map((tr, i) => (
                <div key={i}>
                  <button className="flex w-full items-center gap-3 rounded px-2 py-1 text-left hover:bg-slate-900"
                    onClick={() => setExpanded(expanded === i ? null : i)}>
                    <span className="w-24 text-xs text-slate-500">
                      Test {i + 1}{tr.subtask ? ` (S${tr.subtask})` : ''}
                    </span>
                    <VerdictBadge verdict={tr.verdict} />
                    {tr.timeMs != null && <span className="text-xs text-slate-500">{tr.timeMs} ms{tr.verdict === 'TLE' ? ` (limit ${effLimit})` : ''}</span>}
                    {mode === 'sample' && tr.input !== undefined && <span className="ml-auto text-xs text-slate-600">{expanded === i ? '▲' : '▼'}</span>}
                  </button>
                  {expanded === i && (tr.output !== undefined || tr.stderr) && (
                    <div className="mt-1 mb-2 grid gap-2 px-2 md:grid-cols-3">
                      {(mode === 'sample'
                        ? [[t('pdet_input_lbl'), tr.input], [t('pdet_expected_lbl'), tr.expected], [t('pdet_your_output_lbl'), tr.output]]
                        : [[t('pdet_your_output_lbl'), tr.output]]
                      ).map(([label, text]) => (
                        <div key={label}><div className="mb-1 text-xs text-slate-500">{label}</div>
                          <pre className="max-h-40 overflow-auto rounded bg-slate-900 p-2 font-mono text-xs">{text ?? ''}</pre></div>
                      ))}
                      {tr.stderr && <div className="md:col-span-3"><div className="mb-1 text-xs text-slate-500">stderr</div>
                        <pre className="max-h-40 overflow-auto rounded bg-slate-900 p-2 font-mono text-xs text-rose-300">{tr.stderr}</pre></div>}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
          {!phase && !summary && !tests.length && !error && (
            <p className="text-xs text-slate-500">
              {t('pdet_judge_note', {
                judge: judgeStatus.activeMode === 'vps' ? t('judge_target_vps') : t('judge_target_home'),
                lang: LANGUAGES.find((l) => l.id === lang)?.label,
                limit: effLimit,
              })}
            </p>
          )}
        </div>
      </section>
    </div>

    {/* ================= Modals from Meatball Menu ================= */}
    {activeModal && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 animate-modal-backdrop">
        <div className="relative w-full max-w-lg rounded-2xl border border-indigo-500/40 bg-slate-900/95 p-5 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9),0_0_35px_-5px_rgba(99,102,241,0.25)] animate-modal-bounce">
          {/* Modal Header */}
          <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              {activeModal === 'diff' && <span>📊 {t('pdet_diff_survey_title', { code: problem.code })}</span>}
              {activeModal === 'note' && <span>📝 {t('pdet_note_title')} — {problem.code}</span>}
              {activeModal === 'shared' && <span>🔓 {t('pdet_shared_title')} — {problem.code}</span>}
            </h3>
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition"
            >
              ✕
            </button>
          </div>

          {/* Modal Content: Difficulty Survey */}
          {activeModal === 'diff' && (
            <div className="space-y-4">
              <p className="text-xs text-slate-400">
                {t('pdet_diff_survey_desc')}
              </p>
              <div className="grid grid-cols-3 gap-2.5">
                {[
                  { key: 'easy', label: t('diff_easy'), icon: '🟢', cls: 'border-emerald-500/50 text-emerald-300 bg-emerald-500/20' },
                  { key: 'medium', label: t('diff_medium'), icon: '🟡', cls: 'border-amber-500/50 text-amber-300 bg-amber-500/20' },
                  { key: 'hard', label: t('diff_hard'), icon: '🔴', cls: 'border-rose-500/50 text-rose-300 bg-rose-500/20' },
                ].map((opt) => {
                  const active = diffVotes.my_vote === opt.key;
                  const count = diffVotes.counts?.[opt.key] || 0;
                  const pct = diffVotes.total > 0 ? Math.round((count / diffVotes.total) * 100) : 0;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      disabled={!user}
                      onClick={() => handleVoteDiff(opt.key)}
                      className={`flex flex-col items-center justify-center p-3 rounded-xl border text-xs transition ${
                        active
                          ? opt.cls
                          : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-700 hover:bg-slate-800'
                      } ${!user ? 'opacity-60 cursor-not-allowed' : ''}`}
                    >
                      <span className="text-lg mb-1">{opt.icon}</span>
                      <span className="font-bold">{opt.label}</span>
                      <span className="text-[11px] text-slate-400 mt-1">{count} ({pct}%)</span>
                    </button>
                  );
                })}
              </div>
              {!user && (
                <p className="text-center text-xs text-amber-400/90">
                  {t('pdet_diff_login_req')}
                </p>
              )}
              {voteErr && <p className="text-xs text-rose-400">{voteErr}</p>}
              <div className="text-right text-xs text-slate-500">
                {t('pdet_diff_total')} <strong>{diffVotes.total}</strong>
              </div>
            </div>
          )}

          {/* Modal Content: Private Note */}
          {activeModal === 'note' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-400">
                {t('pdet_note_desc')}
              </p>
              <textarea
                rows={6}
                className="input w-full text-xs font-mono leading-relaxed"
                placeholder={t('pdet_note_ph')}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
              />
              <div className="flex items-center justify-between pt-1">
                <div>
                  {noteSaved && <span className="text-xs text-emerald-400 font-medium">✓ {noteSaved}</span>}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    className="btn-secondary text-xs px-3 py-1.5"
                  >
                    {t('common_close')}
                  </button>
                  <button
                    type="button"
                    onClick={saveNote}
                    className="btn-primary text-xs px-4 py-1.5 font-semibold"
                  >
                    {t('pdet_note_save')}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Modal Content: Shared AC Solutions */}
          {activeModal === 'shared' && (
            <div className="space-y-3">
              {sharedErr && <p className="text-xs text-amber-300">{sharedErr}</p>}
              {sharedSols && sharedSols.length === 0 && !sharedErr && (
                <p className="text-xs text-slate-500 py-6 text-center">{t('pdet_shared_empty')}</p>
              )}
              <div className="max-h-[380px] overflow-y-auto space-y-3 pr-1">
                {sharedSols?.map((sol) => (
                  <div key={sol.id} className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-200">
                        @{sol.username} • <span className="font-mono text-sky-400">{sol.language}</span> • {sol.execution_time_ms} ms
                      </span>
                      <CopyButton text={sol.source_code} />
                    </div>
                    <pre className="max-h-52 overflow-auto rounded-lg bg-slate-900 p-2.5 font-mono text-[11px] text-slate-200">
                      {sol.source_code}
                    </pre>
                  </div>
                ))}
              </div>
              <div className="flex justify-end pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="btn-secondary text-xs px-3 py-1.5"
                >
                  {t('common_close')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    )}
  </div>
  );
}
