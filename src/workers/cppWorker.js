/* eslint-disable no-restricted-globals */
/**
 * C++17 COMPILER worker (persistent).
 *
 * Uses binji's wasm-clang (clang 8 + wasm-ld + wasi libc/libc++ sysroot), loaded from `base`
 * (default https://binji.github.io/wasm-clang/ — or self-hosted via `npm run fetch-toolchain`).
 *
 * This worker only compiles + links. It never runs user code, so it is NEVER killed on TLE and
 * the ~30 MB clang module stays compiled in memory for the whole session.
 *
 * Protocol (main -> worker):
 *   { type: 'init', base }                       -> { type: 'ready' } | { type: 'error', message }
 *   { type: 'compile', id, source }              -> { type: 'compiled', id, wasm: ArrayBuffer, ms }
 *                                                 | { type: 'ce', id, message }
 * Progress: { type: 'status', message }
 */

const CACHE_NAME = 'lvtoj-toolchain-v1';

/** Cache-first fetch backed by the Cache API (persists across reloads; falls back to plain fetch). */
async function cachedFetch(url) {
  if (self.caches) {
    try {
      const cache = await caches.open(CACHE_NAME);
      const hit = await cache.match(url);
      if (hit) return hit;
      const res = await fetch(url, { mode: 'cors' });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      await cache.put(url, res.clone());
      return res;
    } catch (e) {
      if (String(e.message).startsWith('HTTP')) throw e;
      // Cache API unavailable (e.g. insecure context) -> fall through.
    }
  }
  const res = await fetch(url, { mode: 'cors' });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res;
}

/** Evaluate wasm-clang's shared.js and expose its internal classes. */
async function loadWasmClang(base) {
  const src = await (await cachedFetch(base + 'shared.js')).text();
  const patched = src.replace(/return API;\s*\}\)\(\);\s*$/, 'return { API, MemFS, App, ProcExit };\n})();')
    + '\n;self.__WC = API;';
  (0, eval)(patched);
  if (!self.__WC || !self.__WC.API) throw new Error('Failed to load wasm-clang shared.js');
  return self.__WC;
}

const status = (message) => self.postMessage({ type: 'status', message });
// eslint-disable-next-line no-control-regex
const stripAnsi = (s) => s.replace(/\x1b\[[0-9;]*m/g, '');

// Most Vietnamese students write #include <bits/stdc++.h>; libc++ has no such header.
// Note: csetjmp is omitted because WASI sysroot does not support setjmp/longjmp.
const BITS_STDCPP = [
  'cassert', 'cctype', 'cerrno', 'cfloat', 'climits', 'cmath', 'cstdarg', 'cstddef',
  'cstdint', 'cstdio', 'cstdlib', 'cstring', 'ctime', 'algorithm', 'array', 'bitset',
  'chrono', 'complex', 'deque', 'functional', 'iomanip', 'ios', 'iosfwd', 'iostream',
  'istream', 'iterator', 'limits', 'list', 'map', 'memory', 'numeric', 'optional',
  'ostream', 'queue', 'random', 'ratio', 'set', 'sstream', 'stack', 'string',
  'string_view', 'tuple', 'type_traits', 'unordered_map', 'unordered_set', 'utility',
  'valarray', 'variant', 'vector', 'fstream',
].map((h) => `#include <${h}>`).join('\n');

function preprocess(source) {
  return source.replace(/^[ \t]*#[ \t]*include[ \t]*<bits\/stdc\+\+\.h>[^\n]*$/gm, BITS_STDCPP + '\n#line 2');
}

let api = null;
let readyPromise = null;
let log = '';
let counter = 0;

function init(base) {
  if (readyPromise) return readyPromise;
  readyPromise = (async () => {
    status('Downloading C++ toolchain (first time ~35 MB, cached afterwards)…');
    const { API } = await loadWasmClang(base);
    api = new API({
      readBuffer: async (name) => (await cachedFetch(base + name)).arrayBuffer(),
      compileStreaming: async (name) => WebAssembly.compile(await (await cachedFetch(base + name)).arrayBuffer()),
      hostWrite: (s) => { log += s; },
      clang: 'clang', lld: 'lld', sysroot: 'sysroot.tar', memfs: 'memfs',
    });
    api.clangCommonArgs = api.clangCommonArgs.filter((a) => a !== '-fcolor-diagnostics');
    status('Unpacking sysroot…');
    await api.ready;
    status('Compiling clang…');
    await api.getModule(api.clangFilename);
    status('Compiling linker…');
    await api.getModule(api.lldFilename);
    status('C++ ready');
  })();
  readyPromise.catch(() => { readyPromise = null; });
  return readyPromise;
}

function cleanLog(raw) {
  return stripAnsi(raw)
    .split('\n')
    .filter((l) => !l.startsWith('> ') && !/^Error: process exited with code/.test(l) && !/^\s*done\.\s*$/.test(l))
    .join('\n')
    .replace(/main\d+\.cc/g, 'main.cpp')
    .trim();
}

async function compile(id, source) {
  await readyPromise;
  const n = ++counter; // unique names: no stale objects between compiles
  const input = `main${n}.cc`, obj = `main${n}.o`, wasm = `main${n}.wasm`;
  const t0 = performance.now();
  log = '';
  try {
    api.memfs.addFile(input, preprocess(source));
    const clang = await api.getModule(api.clangFilename);
    await api.run(clang, 'clang', '-cc1', '-emit-obj', ...api.clangCommonArgs,
      '-std=c++17', '-O2', '-o', obj, '-x', 'c++', input);
  } catch (e) {
    self.postMessage({ type: 'ce', id, message: cleanLog(log) || String(e.message || e) });
    return;
  }
  try {
    log = '';
    await api.link(obj, wasm);
  } catch (e) {
    self.postMessage({ type: 'ce', id, message: 'Linker error:\n' + (cleanLog(log) || String(e.message || e)) });
    return;
  }
  const bytes = api.memfs.getFileContents(wasm).slice(); // copy out of memfs memory
  self.postMessage({ type: 'compiled', id, wasm: bytes.buffer, ms: Math.round(performance.now() - t0) }, [bytes.buffer]);
}

self.onmessage = async (e) => {
  const msg = e.data;
  try {
    if (msg.type === 'init') {
      await init(msg.base);
      self.postMessage({ type: 'ready' });
    } else if (msg.type === 'compile') {
      await compile(msg.id, msg.source);
    }
  } catch (err) {
    self.postMessage({ type: 'error', id: msg.id, message: String(err && err.message ? err.message : err) });
  }
};
