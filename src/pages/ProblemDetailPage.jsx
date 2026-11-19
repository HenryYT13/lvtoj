import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import { api } from '../api';
import { useAuth } from '../auth';
import { useLang } from '../i18n';
import { useTheme } from '../theme';
import CommentsSection from '../components/CommentsSection';
import { CopyButton, DifficultyLabel, ErrorBox, Markdown, Spinner, Tags, VerdictBadge, fmtTime } from '../components/ui';
import { LANGUAGES, TIME_MULTIPLIER, judge, subscribeStatus, warmUp } from '../judge/judge';

const TEMPLATES = {
  cpp17: (io) => {
    const slug = io ? io.trim().toUpperCase() : '';
    return `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
${slug ? `    freopen("${slug}.INP", "r", stdin);\n    freopen("${slug}.OUT", "w", stdout);\n` : ''}
    long long a, b;
    cin >> a >> b;
    cout << a + b << "\\n";
    return 0;
}
`;
  },
  python3: (io) => {
    const slug = io ? io.trim().toUpperCase() : '';
    return slug
      ? `with open("${slug}.INP") as f:\n    data = f.read().split()\n\nresult = sum(map(int, data))\n\nwith open("${slug}.OUT", "w") as f:\n    f.write(str(result) + "\\n")\n`
      : `import sys\ninput = sys.stdin.readline\n\na, b = map(int, input().split())\nprint(a + b)\n`;
  },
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
  const contestId = searchParams.get('contest');

  const { user } = useAuth();
  const { t } = useLang();
  const { theme } = useTheme();
  const [problem, setProblem] = useState(null);
  const [error, setError] = useState(null);
  const [lang, setLang] = useState(() => localStorage.getItem('oj_lang') || 'cpp17');
  const [code, setCode] = useState('');
  const [toolStatus, setToolStatus] = useState({});
  const [phase, setPhase] = useState(null); // null | loading | compiling | running | saving
  const [mode, setMode] = useState(null);   // 'sample' | 'submit'
  const [tests, setTests] = useState([]);   // live per-test results
  const [summary, setSummary] = useState(null);
  const [expanded, setExpanded] = useState(null);
  const split = useSplitter(50);

  useEffect(() => {
    const url = contestId ? `/problems/${id}?contest_id=${contestId}` : `/problems/${id}`;
    api(url).then(setProblem).catch(setError);
  }, [id, contestId]);
  useEffect(() => subscribeStatus(setToolStatus), []);
  useEffect(() => { localStorage.setItem('oj_lang', lang); warmUp(lang).catch(() => {}); }, [lang]);

  // Load draft or template whenever problem/language changes
  useEffect(() => {
    if (!problem) return;
    setCode(localStorage.getItem(draftKey(problem.id, lang)) ?? TEMPLATES[lang](problem.io_filename));
  }, [problem, lang]);

  const onCodeChange = (v) => { setCode(v ?? ''); if (problem) localStorage.setItem(draftKey(problem.id, lang), v ?? ''); };

  const samples = problem
    ? (problem.samples.length ? problem.samples : (problem.sample_input || problem.sample_output)
      ? [{ id: 0, input_data: problem.sample_input, expected_output: problem.sample_output }] : [])
    : [];

  const runJudge = useCallback(async (which) => {
    setError(null); setSummary(null); setExpanded(null); setMode(which);
    let testSet = samples;
    try {
      if (which === 'submit') {
        setPhase('loading');
        try {
          const srv = await api('/submissions/judge', {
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
            compileError: srv.compile_output || '',
            verdictSource: 'server',
          });
          setTests(
            (srv.test_results || []).map((r) => ({
              verdict: r.verdict,
              timeMs: r.time_ms,
              stderr: r.stderr,
            }))
          );
          return;
        } catch (srvErr) {
          // Only fall back to browser WASM if server Docker judge is not configured (501)
          if (srvErr?.status !== 501) {
            throw srvErr;
          }
        }
        const testUrl = contestId ? `/problems/${problem.id}/judge-tests?contest_id=${contestId}` : `/problems/${problem.id}/judge-tests`;
        testSet = await api(testUrl);
      }
      setTests(testSet.map(() => ({ verdict: 'PENDING' })));
      const res = await judge({
        language: lang, source: code, tests: testSet, timeLimitMs: problem.time_limit_ms, ioFilename: problem.io_filename,
        onPhase: setPhase,
        onTest: (i, r) => setTests((prev) => { const n = [...prev]; n[i] = r; return n; }),
      });
      setSummary(res);
      if (which === 'submit') {
        setPhase('saving');
        await api('/submissions', {
          method: 'POST',
          body: {
            problem_id: problem.id,
            language: lang,
            source_code: code,
            verdict: res.verdict,
            execution_time_ms: res.timeMs,
            passed_tests: res.passed,
            total_tests: res.total,
            contest_id: contestId ? Number(contestId) : null,
          },
        });
      }
    } catch (e) { setError(e); }
    finally { setPhase(null); }
  }, [samples, problem, lang, code, contestId]);

  if (error && !problem) return <div className="p-6"><ErrorBox error={error} /></div>;
  if (!problem) return <div className="p-10 text-center"><Spinner /></div>;

  const busy = phase !== null;
  const ts = toolStatus[lang];
  const effLimit = Math.round(problem.time_limit_ms * (TIME_MULTIPLIER[lang] || 1));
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
      <div ref={split.ref} className="flex min-h-0 flex-1 flex-col lg:flex-row">
      {/* ---------------- Left: statement ---------------- */}
      <section className="min-h-0 overflow-y-auto border-slate-800 p-5 lg:border-r" style={{ flexBasis: `${split.pct}%` }}>
        <div className="mb-1 font-mono text-sm text-slate-500">{problem.code}</div>
        <h1 className="mb-2 text-2xl font-semibold text-slate-100">{problem.title}</h1>
        <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-400">
          <DifficultyLabel value={problem.difficulty} />
          <span>⏱ {problem.time_limit_ms} ms</span>
          <span>💾 {problem.memory_limit_mb} MB</span>
          <span>📄 {problem.io_filename
            ? <span className="font-mono text-amber-300">{problem.io_filename.toUpperCase()}.INP / {problem.io_filename.toUpperCase()}.OUT</span>
            : 'stdin / stdout'}</span>
          <Tags tags={problem.tags} />
        </div>
        <Markdown>{problem.statement_md}</Markdown>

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

        <div className="mt-8 pt-6 border-t border-slate-800">
          <CommentsSection problemId={problem.id} />
        </div>
      </section>

      <div onMouseDown={split.onMouseDown} className="hidden w-1 cursor-col-resize bg-slate-800 hover:bg-emerald-600 lg:block" />

      {/* ---------------- Right: IDE ---------------- */}
      <section className="flex min-h-[600px] min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 px-3 py-2">
          <select className="input w-auto" value={lang} onChange={(e) => setLang(e.target.value)} disabled={busy}>
            {LANGUAGES.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
          </select>
          <button className="btn-secondary" title={t('pdet_reset_confirm')} disabled={busy}
            onClick={() => { if (confirm(t('pdet_reset_confirm'))) onCodeChange(TEMPLATES[lang](problem.io_filename)); }}>↺</button>
          <span className="flex items-center gap-1.5 text-xs text-slate-400">
            {ts === 'loading' && <><Spinner className="h-3 w-3" /> {toolStatus.message || t('pdet_loading_toolchain')}</>}
            {ts === 'ready' && <span className="text-emerald-400">{t('pdet_toolchain_ready')}</span>}
            {ts === 'error' && <span className="text-rose-400">{t('pdet_toolchain_failed', { msg: toolStatus.message })}</span>}
          </span>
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
            theme={theme === 'white' ? 'light' : 'vs-dark'}
            language={LANGUAGES.find((l) => l.id === lang)?.monaco}
            value={code}
            onChange={onCodeChange}
            options={{ fontSize: 14, minimap: { enabled: false }, scrollBeyondLastLine: false, automaticLayout: true, tabSize: 4 }}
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
            <div className="mb-3 flex flex-wrap items-center gap-3 animate-pop-in">
              <VerdictBadge verdict={summary.verdict} verdictSource={summary.verdictSource} className="text-sm" />
              <span className="text-slate-300">
                {mode === 'submit' ? t('pdet_submission_res') : t('pdet_sample_res')}: {t('pdet_passed', { passed: summary.passed, total: summary.total })}
              </span>
              <span className="text-slate-500">max {summary.timeMs} ms</span>
              {mode === 'submit' && <Link to="/submissions" className="text-xs text-emerald-400">{t('pdet_view_subs')}</Link>}
            </div>
          )}
          {summary?.compileError && (
            <pre className="overflow-x-auto rounded-md border border-sky-900 bg-sky-950/30 p-3 font-mono text-xs text-sky-200">{summary.compileError}</pre>
          )}
          {!summary?.compileError && tests.length > 0 && (
            <div className="space-y-1">
              {tests.map((t, i) => (
                <div key={i}>
                  <button className="flex w-full items-center gap-3 rounded px-2 py-1 text-left hover:bg-slate-900"
                    onClick={() => setExpanded(expanded === i ? null : i)}>
                    <span className="w-16 text-xs text-slate-500">Test {i + 1}</span>
                    <VerdictBadge verdict={t.verdict} />
                    {t.timeMs != null && <span className="text-xs text-slate-500">{t.timeMs} ms{t.verdict === 'TLE' ? ` (limit ${effLimit})` : ''}</span>}
                    {mode === 'sample' && t.input !== undefined && <span className="ml-auto text-xs text-slate-600">{expanded === i ? '▲' : '▼'}</span>}
                  </button>
                  {expanded === i && (t.output !== undefined || t.stderr) && (
                    <div className="mt-1 mb-2 grid gap-2 px-2 md:grid-cols-3">
                      {(mode === 'sample' ? [['Input', t.input], ['Expected', t.expected], ['Your output', t.output]] : [['Your output', t.output]])
                        .map(([label, text]) => (
                          <div key={label}><div className="mb-1 text-xs text-slate-500">{label}</div>
                            <pre className="max-h-40 overflow-auto rounded bg-slate-900 p-2 font-mono text-xs">{text ?? ''}</pre></div>
                        ))}
                      {t.stderr && <div className="md:col-span-3"><div className="mb-1 text-xs text-slate-500">stderr</div>
                        <pre className="max-h-40 overflow-auto rounded bg-slate-900 p-2 font-mono text-xs text-rose-300">{t.stderr}</pre></div>}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
          {!phase && !summary && !tests.length && !error && (
            <p className="text-xs text-slate-500">
              {t('pdet_wasm_note', { lang: LANGUAGES.find((l) => l.id === lang)?.label, limit: effLimit })}
            </p>
          )}
        </div>
      </section>
    </div>
  </div>
  );
}
