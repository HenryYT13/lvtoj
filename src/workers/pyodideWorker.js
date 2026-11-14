/* eslint-disable no-restricted-globals */
/**
 * Python 3 worker (Pyodide). Disposable: terminated on TLE and respawned by the coordinator.
 * Pyodide's assets are cached by the browser HTTP cache + our service worker (public/sw.js),
 * so a respawn only re-instantiates (~1-2 s), it does not re-download.
 *
 * Protocol:
 *   { type: 'init', base }                    -> { type: 'ready' }
 *   { type: 'prepare', source }               -> { type: 'prepared' } | { type: 'ce', message }
 *   { type: 'run', id, input, ioFilename }    -> { type: 'started', id } then
 *                                               { type: 'result', id, status, output, stderr, timeMs }
 */

let pyodide = null;

const HARNESS = `
import sys, io, os, gc, traceback, builtins

def _lvtoj_compile(src):
    global _lvtoj_code
    try:
        _lvtoj_code = compile(src, "solution.py", "exec")
        return ""
    except SyntaxError:
        return "".join(traceback.format_exception_only(*sys.exc_info()[:2]))

def _lvtoj_clean():
    for f in os.listdir("/judge"):
        p = os.path.join("/judge", f)
        if os.path.isfile(p):
            os.remove(p)

def _lvtoj_exec(data):
    os.chdir("/judge")
    stdin = io.TextIOWrapper(io.BytesIO(data.encode("utf-8")), encoding="utf-8")
    out_b = io.BytesIO()
    stdout = io.TextIOWrapper(out_b, encoding="utf-8")
    err = io.StringIO()
    saved = sys.stdin, sys.stdout, sys.stderr
    sys.stdin, sys.stdout, sys.stderr = stdin, stdout, err
    ns = {"__name__": "__main__", "__builtins__": builtins}
    status = "OK"
    try:
        exec(_lvtoj_code, ns)
    except SystemExit as e:
        if e.code not in (None, 0):
            status = "RTE"
            err.write("SystemExit: %s\\n" % (e.code,))
    except BaseException:
        status = "RTE"
        traceback.print_exc(file=err)
    finally:
        try:
            sys.stdout.flush(); stdout.flush()
        except Exception:
            pass
        sys.stdin, sys.stdout, sys.stderr = saved
        ns.clear()
        gc.collect()  # finalises unclosed file objects -> flushes <io>.out
    return status, out_b.getvalue().decode("utf-8", "replace"), err.getvalue()[-4000:]
`;

async function init(base) {
  importScripts(base + 'pyodide.js');
  pyodide = await self.loadPyodide({ indexURL: base });
  pyodide.FS.mkdirTree('/judge');
  pyodide.runPython(HARNESS);
}

const ioNames = (io, ext) => [...new Set([`${io}.${ext}`, `${io}.${ext.toUpperCase()}`, `${io.toUpperCase()}.${ext.toUpperCase()}`, `${io.toLowerCase()}.${ext}`])];

function exists(path) {
  try { pyodide.FS.stat(path); return true; } catch { return false; }
}

function run(id, input, ioFilename) {
  const FS = pyodide.FS;
  pyodide.globals.get('_lvtoj_clean')();
  // 1. Setup
  if (ioFilename) for (const n of ioNames(ioFilename, 'inp')) FS.writeFile(`/judge/${n}`, input);

  // 2. Execute
  self.postMessage({ type: 'started', id });
  const t0 = performance.now();
  const res = pyodide.globals.get('_lvtoj_exec')(input);
  const timeMs = Math.round(performance.now() - t0);
  const [status, stdout, stderr] = res.toJs();
  res.destroy();

  // 4. Output extraction
  let output = stdout;
  if (ioFilename) {
    for (const n of ioNames(ioFilename, 'out')) {
      if (exists(`/judge/${n}`)) { output = FS.readFile(`/judge/${n}`, { encoding: 'utf8' }); break; }
    }
  }
  // 5. Cleanup
  pyodide.globals.get('_lvtoj_clean')();
  self.postMessage({ type: 'result', id, status, output, stderr, timeMs });
}

self.onmessage = async (e) => {
  const msg = e.data;
  try {
    if (msg.type === 'init') { await init(msg.base); self.postMessage({ type: 'ready' }); }
    else if (msg.type === 'prepare') {
      const err = pyodide.globals.get('_lvtoj_compile')(msg.source);
      self.postMessage(err ? { type: 'ce', message: err } : { type: 'prepared' });
    } else if (msg.type === 'run') run(msg.id, msg.input, msg.ioFilename);
  } catch (err) {
    self.postMessage({ type: 'error', id: msg.id, message: String(err && err.message ? err.message : err) });
  }
};
