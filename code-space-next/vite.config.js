import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Both the old site and this workbench use the same audited vendor originals.
const vendor = new URL('../codevis/vendor/', import.meta.url);
const browserRuntime = new URL('.tmp-browser-runtime/', import.meta.url);
const clangVersion = JSON.parse(
  readFileSync(new URL('node_modules/@yowasp/clang/package.json', import.meta.url), 'utf8')
).version;
const assets = new Map([
  ['acorn.js', 'js-interpreter/45d00b0c86e48cca1bb3af0f711bc4c0d626c359/acorn.js'],
  ['interpreter.js', 'js-interpreter/45d00b0c86e48cca1bb3af0f711bc4c0d626c359/interpreter.js'],
  ['LICENSE-js-interpreter.txt', 'js-interpreter/45d00b0c86e48cca1bb3af0f711bc4c0d626c359/LICENSE'],
]);
const compiledAssets = new Map([
  ...['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json'].map(
    (name) => [`python/${name}`, new URL(`node_modules/pyodide/${name}`, import.meta.url)]
  ),
  ['python-tracer.py', new URL('src/runtime/python-tracer.py', import.meta.url)],
  ...[
    'bundle.js',
    'llvm-resources.tar',
    'llvm.core.wasm',
    'llvm.core2.wasm',
    'llvm.core3.wasm',
    'llvm.core4.wasm',
  ].map((name) => [
    `cpp-toolchain/${name}`,
    new URL(`node_modules/@yowasp/clang/gen/${name}`, import.meta.url),
  ]),
  ['astra-trace.jar', new URL('runtime/astra-trace.jar', import.meta.url)],
  ...[
    'yowasp-clang-LICENSE.txt',
    'yowasp-runtime-LICENSE.txt',
    'llvm-LICENSE.txt',
    'wasi-libc-LICENSE.txt',
    'wasi-shim-LICENSE-MIT.txt',
    'wasi-shim-LICENSE-APACHE.txt',
    'pyodide-LICENSE.txt',
    'cpython-LICENSE.txt',
    'gifenc-LICENSE.txt',
    'html-to-image-LICENSE.txt',
  ].map((name) => [`licenses/${name}`, new URL(`runtime/licenses/${name}`, import.meta.url)]),
]);
function runtimeAssets(optimized) {
  return {
    name: 'astra-audited-runtime-assets',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const pathname = new URL(req.url || '/', 'http://localhost').pathname;
        if (!pathname.startsWith('/runtime/')) return next();
        const name = pathname.slice('/runtime/'.length);
        const original = assets.get(name);
        const source = original ? new URL(original, vendor) : compiledAssets.get(name);
        if (!source) {
          res.statusCode = 404;
          res.end('Runtime asset not found');
          return;
        }
        res.setHeader(
          'Content-Type',
          /\.m?js$/.test(name)
            ? 'application/javascript; charset=utf-8'
            : name.endsWith('.wasm')
              ? 'application/wasm'
              : /\.(jar|tar|zip)$/.test(name)
                ? 'application/octet-stream'
                : 'text/plain; charset=utf-8'
        );
        res.end(readFileSync(fileURLToPath(source)));
      });
    },
    generateBundle() {
      const delivery = optimized
        ? JSON.parse(readFileSync(new URL('parts.json', browserRuntime), 'utf8'))
        : undefined;
      for (const [name, source] of assets) {
        this.emitFile({
          type: 'asset',
          fileName: `runtime/${name}`,
          source: readFileSync(fileURLToPath(new URL(source, vendor))),
        });
      }
      for (const [name, source] of compiledAssets) {
        if (
          delivery &&
          name.startsWith('cpp-toolchain/') &&
          Object.hasOwn(delivery.files, name.slice('cpp-toolchain/'.length))
        )
          continue;
        this.emitFile({
          type: 'asset',
          fileName: `runtime/${name}`,
          source: readFileSync(fileURLToPath(source)),
        });
      }
      if (delivery) {
        this.emitFile({
          type: 'asset',
          fileName: 'runtime/cpp-toolchain/parts.json',
          source: JSON.stringify(delivery),
        });
        const files = new Set(
          Object.values(delivery.files).flatMap((file) => file.parts.map((part) => part.url))
        );
        for (const file of files) {
          this.emitFile({
            type: 'asset',
            fileName: `runtime/cpp-toolchain/${file}`,
            source: readFileSync(new URL(file, browserRuntime)),
          });
        }
        const registry = readFileSync(new URL('precompiled.json', browserRuntime), 'utf8');
        this.emitFile({ type: 'asset', fileName: 'runtime/precompiled/index.json', source: registry });
        for (const program of JSON.parse(registry).programs) {
          this.emitFile({
            type: 'asset',
            fileName: `runtime/precompiled/${program.file}`,
            source: readFileSync(new URL(`programs/${program.file}`, browserRuntime)),
          });
        }
      }
    },
  };
}
export default defineConfig(({ command }) => {
  const optimized = command === 'build' && !process.env.VITE_ASTRA_COMPILE_URL;
  const rawApiTarget = process.env.ASTRA_DEV_API_TARGET;
  let apiTarget;
  if (command === 'serve' && rawApiTarget) {
    const parsed = new URL(rawApiTarget);
    if (
      parsed.protocol !== 'http:' ||
      !['127.0.0.1', 'localhost', '[::1]'].includes(parsed.hostname) ||
      parsed.username ||
      parsed.password ||
      parsed.pathname !== '/' ||
      parsed.search ||
      parsed.hash
    )
      throw new Error('ASTRA_DEV_API_TARGET 必须是本机 HTTP 地址，例如 http://127.0.0.1:8000。');
    apiTarget = parsed.origin;
  }
  return {
    base: './',
    ...(command === 'serve' ? { cacheDir: `node_modules/.vite-astra-${process.pid}` } : {}),
    ...(apiTarget ? { server: { proxy: { '/api': { target: apiTarget, changeOrigin: false } } } } : {}),
    optimizeDeps: { include: ['@bjorn3/browser_wasi_shim', 'html-to-image', 'gifenc'] },
    define: {
      'import.meta.env.VITE_ASTRA_BROWSER_ASSETS': JSON.stringify(optimized),
      'import.meta.env.VITE_ASTRA_CLANG_VERSION': JSON.stringify(clangVersion),
    },
    plugins: [runtimeAssets(optimized)],
    build: { target: 'es2022', license: { fileName: 'THIRD-PARTY-NOTICES.md' } },
    worker: { format: 'iife' },
  };
});
