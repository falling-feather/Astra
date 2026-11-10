import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { resolveConfig } from 'vite';
import { join, resolve } from 'node:path';

test('开发服务预先优化 C/C++ 运行依赖，避免试运行时触发页面重载', async () => {
  const config = await resolveConfig(
    {
      root: fileURLToPath(new URL('../', import.meta.url)),
      configFile: fileURLToPath(new URL('../vite.config.js', import.meta.url)),
      logLevel: 'silent',
    },
    'serve'
  );
  for (const dependency of ['@bjorn3/browser_wasi_shim', 'html-to-image', 'gifenc']) {
    assert.ok(config.optimizeDeps.include.includes(dependency), dependency);
  }
  assert.notEqual(resolve(config.cacheDir), join(config.root, 'node_modules', '.vite'));
  assert.match(config.cacheDir, new RegExp(`vite-astra-${process.pid}$`));
});
