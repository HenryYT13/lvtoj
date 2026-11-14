// Optional: self-host the wasm-clang toolchain under public/wasm-clang/ so students only hit your
// server (useful when GitHub Pages is slow/blocked). Then build with VITE_CLANG_BASE=/wasm-clang/
import { mkdir, writeFile } from 'node:fs/promises';
const BASE = 'https://binji.github.io/wasm-clang/';
const FILES = ['shared.js', 'memfs', 'clang', 'lld', 'sysroot.tar'];
await mkdir('public/wasm-clang', { recursive: true });
for (const f of FILES) {
  process.stdout.write(`Downloading ${f}… `);
  const res = await fetch(BASE + f);
  if (!res.ok) throw new Error(`${f}: HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await writeFile(`public/wasm-clang/${f}`, buf);
  console.log(`${(buf.length / 1e6).toFixed(1)} MB`);
}
console.log('Done. Build with: VITE_CLANG_BASE=/wasm-clang/ npm run build');
