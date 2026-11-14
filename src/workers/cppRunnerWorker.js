/* eslint-disable no-restricted-globals */
/**
 * C++ RUNNER worker (disposable).
 *
 * Executes a compiled WASI binary produced by cppWorker.js. This worker is the one the coordinator
 * terminates on TLE; respawning it is cheap (only the tiny memfs module + user binary are compiled,
 * both from memory / Cache API — no clang download).
 *
 * Each test case gets a BRAND-NEW in-memory file system, so <io>.inp / <io>.out can never leak
 * between test cases.
 *
 * Protocol:
 *   { type: 'init', base }                         -> { type: 'ready' }
 *   { type: 'load', wasm: ArrayBuffer }             -> { type: 'loaded' }
 *   { type: 'run', id, input, ioFilename }          -> { type: 'started', id } then
 *                                                      { type: 'result', id, status: 'OK'|'RTE', output, stderr, timeMs }
 */

const CACHE_NAME = 'lvtoj-toolchain-v1';
const OUTPUT_LIMIT = 64 * 1024 * 1024;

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
    }
  }
  const res = await fetch(url, { mode: 'cors' });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res;
}

let WC = null;          // { MemFS, App, ProcExit }
let memfsModule = null; // compiled memfs.wasm
let userModule = null;  // compiled user program
let CaptureFS = null;
let RunnerApp = null;

async function init(base) {
  const src = await (await cachedFetch(base + 'shared.js')).text();
  (0, eval)(src.replace(/return API;\s*\}\)\(\);\s*$/, 'return { API, MemFS, App, ProcExit };\n})();') + '\n;self.__WC = API;');
  WC = self.__WC;
  memfsModule = await WebAssembly.compile(await (await cachedFetch(base + 'memfs')).arrayBuffer());

  // MemFS subclass that separates stdout / stderr and keeps raw bytes (UTF-8 safe).
  CaptureFS = class extends WC.MemFS {
    constructor() {
      super({ compileStreaming: async () => memfsModule, hostWrite: (s) => { this.errText += s; }, memfsFilename: 'memfs' });
      this.out = []; this.err = []; this.errText = ''; this.total = 0;
    }
    host_write(fd, iovs, iovsLen, nwrittenOut) {
      const m = this.hostMem_;
      m.check();
      let size = 0;
      for (let i = 0; i < iovsLen; i++) {
        const buf = m.read32(iovs); const len = m.read32(iovs + 4); iovs += 8;
        (fd === 2 ? this.err : this.out).push(m.u8.slice(buf, buf + len));
        size += len;
      }
      this.total += size;
      if (this.total > OUTPUT_LIMIT) throw new Error('Output limit exceeded');
      m.write32(nwrittenOut, size);
      return 0;
    }
    readFile(path) {
      try {
        this.mem.check();
        this.mem.write(this.exports.GetPathBuf(), path);
        const inode = this.exports.FindNode(path.length);
        if (!inode || inode < 0) return null;
        const addr = this.exports.GetFileNodeAddress(inode);
        const size = this.exports.GetFileNodeSize(inode);
        return new Uint8Array(this.mem.buffer, addr, size).slice();
      } catch { return null; }
    }
  };

  // Robust WASI Application runner supporting fd_renumber (freopen) and missing syscall stubs
  RunnerApp = class {
    constructor(module, memfs, name = 'main') {
      this.memfs = memfs;
      const fdMap = new Map();
      const remap = (fd) => (fdMap.has(fd) ? fdMap.get(fd) : fd);
      const raw = memfs.exports;

      const wrapped = { ...raw };
      wrapped.fd_read = (fd, iovs, iovsLen, nread) => raw.fd_read(remap(fd), iovs, iovsLen, nread);
      wrapped.fd_write = (fd, iovs, iovsLen, nwritten) => raw.fd_write(remap(fd), iovs, iovsLen, nwritten);
      wrapped.fd_seek = (fd, oLow, oHigh, whence, newOffset) => raw.fd_seek(remap(fd), oLow, oHigh, whence, newOffset);
      wrapped.fd_fdstat_get = (fd, stat) => raw.fd_fdstat_get(remap(fd), stat);
      wrapped.fd_fdstat_set_flags = (fd, flags) => raw.fd_fdstat_set_flags(remap(fd), flags);
      wrapped.fd_close = (fd) => {
        const real = remap(fd);
        fdMap.delete(fd);
        return raw.fd_close(real);
      };
      wrapped.fd_renumber = (fromFd, toFd) => {
        if (fdMap.has(toFd)) {
          try { raw.fd_close(fdMap.get(toFd)); } catch {}
        }
        fdMap.set(toFd, fromFd);
        return 0;
      };
      wrapped.sched_yield = () => 0;
      wrapped.clock_res_get = () => 0;
      wrapped.fd_sync = () => 0;
      wrapped.fd_datasync = () => 0;
      wrapped.fd_advise = () => 0;
      wrapped.fd_tell = () => 0;

      const wasi_unstable = {
        proc_exit: (code) => { throw new WC.ProcExit(code); },
        environ_sizes_get: (countOut, bufSizeOut) => {
          this.mem.check();
          this.mem.write32(countOut, 0);
          this.mem.write32(bufSizeOut, 0);
          return 0;
        },
        environ_get: () => 0,
        args_sizes_get: (argcOut, argvBufSizeOut) => {
          this.mem.check();
          this.mem.write32(argcOut, 1);
          this.mem.write32(argvBufSizeOut, name.length + 1);
          return 0;
        },
        args_get: (argv, argvBuf) => {
          this.mem.check();
          this.mem.write32(argv, argvBuf);
          this.mem.writeStr(argvBuf, name);
          return 0;
        },
        random_get: () => 0,
        clock_time_get: (_clockId, _precision, timeOut) => {
          this.mem.check();
          const nowNs = BigInt(Math.round(performance.now() * 1e6));
          this.mem.write64(timeOut, Number(nowNs & 0xFFFFFFFFn), Number(nowNs >> 32n));
          return 0;
        },
        poll_oneoff: () => 0,
        ...wrapped,
      };

      const env = {};
      const imports = WebAssembly.Module.imports(module);
      for (const imp of imports) {
        if (imp.module === 'env' && !(imp.name in env)) {
          env[imp.name] = () => 0;
        }
        if (imp.module === 'wasi_unstable' && !(imp.name in wasi_unstable)) {
          wasi_unstable[imp.name] = () => 0;
        }
      }

      this.ready = WebAssembly.instantiate(module, { wasi_unstable, env }).then((instance) => {
        this.instance = instance;
        this.exports = this.instance.exports;
        this.mem = new (memfs.mem.constructor)(this.exports.memory);
        this.memfs.hostMem = this.mem;
      });
    }

    async run() {
      await this.ready;
      try {
        this.exports._start();
      } catch (ex) {
        if (ex instanceof WC.ProcExit && ex.code === 0) return false;
        throw ex;
      }
    }
  };
}

const enc = new TextEncoder();
const dec = new TextDecoder();
const toBinaryString = (s) => { const b = enc.encode(s); let r = ''; for (let i = 0; i < b.length; i += 8192) r += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return r; };
const concat = (chunks) => { let n = 0; for (const c of chunks) n += c.length; const o = new Uint8Array(n); let p = 0; for (const c of chunks) { o.set(c, p); p += c.length; } return o; };
const ioNames = (io, ext) => [...new Set([`${io}.${ext}`, `${io}.${ext.toUpperCase()}`, `${io.toUpperCase()}.${ext.toUpperCase()}`, `${io.toLowerCase()}.${ext}`])];

async function run(id, input, ioFilename) {
  const fs = new CaptureFS();
  await fs.ready;
  const bin = toBinaryString(input);

  // 1. Setup: file input (all common casings) AND stdin
  if (ioFilename) for (const name of ioNames(ioFilename, 'inp')) fs.addFile(name, bin);
  fs.setStdinStr(bin);

  const app = new RunnerApp(userModule, fs, 'main');
  await app.ready;

  // 2. Execute
  self.postMessage({ type: 'started', id });
  const t0 = performance.now();
  let status = 'OK';
  try {
    await app.run();
  } catch (e) {
    status = 'RTE';
    if (!(e instanceof WC.ProcExit)) fs.errText += `\n${e && e.message ? e.message : e}`;
  }
  const timeMs = Math.round(performance.now() - t0);

  // 4. Output extraction: <io>.out if it exists, else stdout
  let outBytes = null;
  if (ioFilename) for (const name of ioNames(ioFilename, 'out')) { outBytes = fs.readFile(name); if (outBytes) break; }
  const output = dec.decode(outBytes || concat(fs.out));
  const stderr = (dec.decode(concat(fs.err)) + fs.errText).slice(0, 4000);

  // 5. Cleanup: the whole per-test FS is dropped (fs goes out of scope) -> nothing leaks.
  self.postMessage({ type: 'result', id, status, output, stderr, timeMs });
}

self.onmessage = async (e) => {
  const msg = e.data;
  try {
    if (msg.type === 'init') { await init(msg.base); self.postMessage({ type: 'ready' }); }
    else if (msg.type === 'load') { userModule = await WebAssembly.compile(msg.wasm); self.postMessage({ type: 'loaded' }); }
    else if (msg.type === 'run') { await run(msg.id, msg.input, msg.ioFilename); }
  } catch (err) {
    self.postMessage({ type: 'error', id: msg.id, message: String(err && err.message ? err.message : err) });
  }
};
