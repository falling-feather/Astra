import { build, preview } from 'vite';
import parent from '../vite.config.js';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const root = fileURLToPath(new URL('./', import.meta.url));
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const args = process.argv.slice(2);
const port = 18626;
if (args.includes('--build') || !existsSync(new URL('./dist/index.html', import.meta.url))) {
  if (!existsSync('.tmp-browser-runtime/precompiled.json')) {
    const prepare = spawnSync(process.execPath, ['scripts/prepare-browser-runtime.mjs'], {
      stdio: 'inherit',
    });
    if (prepare.status !== 0) throw new Error('无法构建原项目的浏览器运行时。');
  }
  delete process.env.VITE_ASTRA_COMPILE_URL;
  const config = parent({ command: 'build', mode: 'production' });
  await build({
    ...config,
    root,
    configFile: false,
    logLevel: 'warn',
    build: { ...config.build, reportCompressedSize: false, chunkSizeWarningLimit: 1500 },
  });
  console.log('已生成代码空间样板。');
}
if (!args.includes('--build')) {
  const url = `http://127.0.0.1:${port}/`;
  if (args.includes('--open')) {
    const prior = await fetch(url, { signal: AbortSignal.timeout(1200) }).catch(() => null);
    if (prior?.headers.get('x-code-space') === 'starlight') {
      spawnSync('rundll32.exe', ['url.dll,FileProtocolHandler', url]);
      process.exit();
    }
  }
  const server = await preview({
    root,
    configFile: false,
    preview: {
      host: '127.0.0.1',
      port,
      strictPort: true,
      open: args.includes('--open'),
      headers: { 'X-Code-Space': 'starlight', 'Cache-Control': 'no-cache' },
    },
  });
  server.printUrls();
}
