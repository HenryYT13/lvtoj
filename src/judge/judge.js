/**
 * Judge coordinator (main thread).
 *
 *  - cppWorker.js        persistent compiler (never killed on TLE)
 *  - cppRunnerWorker.js  disposable executor   (killed on TLE, respawned + pre-warmed)
 *  - pyodideWorker.js    disposable Python VM  (killed on TLE, respawned + pre-warmed)
 *
 * The TLE timer starts only when the worker reports `started` (i.e. after toolchain init and
 * per-test FS setup), so slow first-time downloads never cause false TLEs.
 */

export const CLANG_BASE = import.meta.env.VITE_CLANG_BASE || 'https://binji.github.io/wasm-clang/';
export const PYODIDE_BASE = import.meta.env.VITE_PYODIDE_BASE || 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';

/** Wall-clock multipliers (WASM / Pyodide are slower than native judges). */
export const TIME_MULTIPLIER = { cpp17: 1.5, python3: 3 };

export const LANGUAGES = [
  { id: 'cpp17', label: 'C++17', monaco: 'cpp' },
  { id: 'python3', label: 'Python 3', monaco: 'python' },
];

// ---------------------------------------------------------------------------------------------
// Status broadcasting for loading indicators
// ---------------------------------------------------------------------------------------------
const listeners = new Set();
const state = { cpp17: 'idle', python3: 'idle', message: '' };
function setStatus(lang, s, message = '') {
  state[lang] = s;
  state.message = message;
  listeners.forEach((fn) => fn({ ...state }));
}
export function subscribeStatus(fn) {
  listeners.add(fn);
  fn({ ...state });
  return () => listeners.delete(fn);
}

// ---------------------------------------------------------------------------------------------
// A worker slot that can be killed and transparently respawned
// ---------------------------------------------------------------------------------------------
class WorkerSlot {
  constructor(name, factory, base, lang) {
    this.name = name;
    this.factory = factory;
    this.base = base;
    this.lang = lang;
    this.worker = null;
    this.ready = null;
    this.handler = null; // current message handler
  }

  /** Returns a promise that resolves once the worker answered `ready`. */
  ensure() {
    if (this.ready) return this.ready;
    const w = this.factory();
    this.worker = w;
    this.ready = new Promise((resolve, reject) => {
      w.onmessage = (e) => {
        const m = e.data;
        if (m.type === 'status') return setStatus(this.lang, 'loading', m.message);
        if (m.type === 'ready') { w.onmessage = (ev) => this.handler && this.handler(ev.data); resolve(w); return; }
        if (m.type === 'error') reject(new Error(m.message));
      };
      w.onerror = (e) => reject(new Error(e.message || `${this.name} failed to start`));
      w.postMessage({ type: 'init', base: this.base });
    });
    this.ready.catch(() => this.kill(false));
    return this.ready;
  }

  /** Terminate the worker; optionally pre-warm a fresh one in the background. */
  kill(respawn = true) {
    if (this.worker) this.worker.terminate();
    this.worker = null;
    this.ready = null;
    this.handler = null;
    if (respawn) this.ensure().catch(() => {});
  }

  /**
   * Send a message and wait for a terminal reply. If `timeoutMs` is given the timer starts when the
   * worker posts `started`; on expiry the worker is terminated + respawned and `{ type: 'tle' }`
   * is resolved.
   */
  async request(msg, { transfer = [], timeoutMs = null, done = () => true } = {}) {
    const w = await this.ensure();
    return new Promise((resolve) => {
      let timer = null;
      const finish = (v) => { clearTimeout(timer); this.handler = null; w.onerror = null; resolve(v); };
      this.handler = (m) => {
        if (m.type === 'started') {
          if (timeoutMs) timer = setTimeout(() => { this.kill(true); finish({ type: 'tle' }); }, timeoutMs);
          return;
        }
        if (m.type === 'status') return;
        if (done(m)) finish(m);
      };
      w.onerror = (e) => { e.preventDefault?.(); this.kill(true); finish({ type: 'error', message: e.message || 'Worker crashed (out of memory?)' }); };
      w.postMessage(msg, transfer);
    });
  }
}

const cppCompiler = new WorkerSlot('cpp-compiler',
  () => new Worker(new URL('../workers/cppWorker.js', import.meta.url)), CLANG_BASE, 'cpp17');
const cppRunner = new WorkerSlot('cpp-runner',
  () => new Worker(new URL('../workers/cppRunnerWorker.js', import.meta.url)), CLANG_BASE, 'cpp17');
const pyWorker = new WorkerSlot('pyodide',
  () => new Worker(new URL('../workers/pyodideWorker.js', import.meta.url)), PYODIDE_BASE, 'python3');

/** Start downloading/initialising a toolchain ahead of time (e.g. when the IDE opens). */
export async function warmUp(lang) {
  if (state[lang] === 'ready') return;
  setStatus(lang, 'loading', lang === 'cpp17' ? 'Loading C++ toolchain…' : 'Loading Python (Pyodide)…');
  try {
    if (lang === 'cpp17') await Promise.all([cppCompiler.ensure(), cppRunner.ensure()]);
    else await pyWorker.ensure();
    setStatus(lang, 'ready', '');
  } catch (e) {
    setStatus(lang, 'error', e.message);
    throw e;
  }
}

// ---------------------------------------------------------------------------------------------
// Output comparison
// ---------------------------------------------------------------------------------------------
export function normalizeOutput(s) {
  const lines = String(s ?? '').replace(/\r\n?/g, '\n').split('\n').map((l) => l.replace(/\s+$/, ''));
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  return lines.join('\n');
}
export const outputsMatch = (a, b) => normalizeOutput(a) === normalizeOutput(b);

// ---------------------------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------------------------
let reqId = 0;

/**
 * Judge `source` against `tests`.
 * @param {object} p
 * @param {'cpp17'|'python3'} p.language
 * @param {string} p.source
 * @param {{input_data:string, expected_output:string}[]} p.tests
 * @param {number} p.timeLimitMs
 * @param {string|null} p.ioFilename
 * @param {(i:number, r:object)=>void} [p.onTest]   live per-test callback
 * @param {(phase:string)=>void} [p.onPhase]       'loading' | 'compiling' | 'running'
 * @returns {Promise<{verdict, passed, total, timeMs, compileError?, results}>}
 */
export async function judge({ language, source, tests, timeLimitMs, ioFilename, onTest, onPhase }) {
  const total = tests.length;
  const limit = Math.round(timeLimitMs * (TIME_MULTIPLIER[language] || 1));
  const io = ioFilename ? ioFilename.trim() : null;

  onPhase?.('loading');
  await warmUp(language);

  // ---- compile / prepare ----
  onPhase?.('compiling');
  let prepare; // re-run after each respawn of the disposable worker
  let slot;
  if (language === 'cpp17') {
    const r = await cppCompiler.request({ type: 'compile', id: ++reqId, source },
      { done: (m) => ['compiled', 'ce', 'error'].includes(m.type) });
    if (r.type === 'ce') return { verdict: 'CE', passed: 0, total, timeMs: 0, compileError: r.message, results: [] };
    if (r.type === 'error') throw new Error(r.message);
    const wasm = r.wasm;
    slot = cppRunner;
    prepare = async () => {
      const copy = wasm.slice(0);
      const x = await cppRunner.request({ type: 'load', wasm: copy }, { transfer: [copy], done: (m) => ['loaded', 'error'].includes(m.type) });
      if (x.type === 'error') throw new Error(x.message);
    };
  } else {
    slot = pyWorker;
    let ce = null;
    prepare = async () => {
      const x = await pyWorker.request({ type: 'prepare', source }, { done: (m) => ['prepared', 'ce', 'error'].includes(m.type) });
      if (x.type === 'ce') ce = x.message;
      if (x.type === 'error') throw new Error(x.message);
    };
    await prepare();
    if (ce) return { verdict: 'CE', passed: 0, total, timeMs: 0, compileError: ce, results: [] };
  }

  // ---- run tests ----
  onPhase?.('running');
  const results = [];
  let passed = 0, maxTime = 0, verdict = 'AC', needPrepare = language === 'cpp17';
  for (let i = 0; i < total; i++) {
    const t = tests[i];
    onTest?.(i, { verdict: 'RUNNING' });
    if (needPrepare) { await prepare(); needPrepare = false; }
    const r = await slot.request({ type: 'run', id: ++reqId, input: t.input_data ?? '', ioFilename: io },
      { timeoutMs: limit, done: (m) => ['result', 'error'].includes(m.type) });

    let res;
    if (r.type === 'tle') {
      res = { verdict: 'TLE', timeMs: limit };
      needPrepare = true; // fresh worker -> reload binary / re-compile script
    } else if (r.type === 'error') {
      res = { verdict: 'RTE', timeMs: 0, stderr: r.message };
      needPrepare = true;
    } else if (r.status !== 'OK') {
      res = { verdict: 'RTE', timeMs: r.timeMs, stderr: r.stderr, output: r.output };
    } else {
      const ok = outputsMatch(r.output, t.expected_output);
      res = { verdict: ok ? 'AC' : 'WA', timeMs: r.timeMs, output: r.output, stderr: r.stderr };
    }
    if (res.timeMs > limit && res.verdict !== 'TLE') res.verdict = 'TLE';
    res.input = t.input_data;
    res.expected = t.expected_output;
    if (res.verdict === 'AC') passed++;
    else if (verdict === 'AC') verdict = res.verdict;
    maxTime = Math.max(maxTime, res.timeMs || 0);
    results.push(res);
    onTest?.(i, res);
  }
  return { verdict: total ? verdict : 'AC', passed, total, timeMs: maxTime, results };
}
