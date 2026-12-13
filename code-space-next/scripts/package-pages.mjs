import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// 旧的 Windows 打包脚本与已有流水线在输出目录之前传入了天文钟目录。
const args = process.argv.slice(2);
if (args.length !== 1 && args.length !== 2) throw new Error('用法：pnpm package:pages <新的输出目录>');
const project = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(args.at(-1));
if (existsSync(output)) throw new Error(`输出目录已存在：${output}`);

const env = {
  ...process.env,
  VITE_ASTRA_URL: 'https://falling-feather.github.io/Astra/',
  VITE_CODE_SPACE_HOME_URL: '#/',
};

function runTool(file, args) {
  const result = spawnSync(process.execPath, [join(project, 'node_modules', file), ...args], {
    cwd: project,
    env,
    stdio: 'inherit',
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`构建步骤失败：${file}`);
}

runTool('typescript/bin/tsc', ['--noEmit']);
const validation = spawnSync(
  process.execPath,
  ['--experimental-strip-types', join(project, 'scripts/validate-teaching-pack.mjs')],
  { cwd: project, env, stdio: 'inherit' }
);
if (validation.error) throw validation.error;
if (validation.status !== 0) throw new Error('教学内容包校验失败。');
if (!env.VITE_ASTRA_COMPILE_URL) {
  const prepared = spawnSync(
    process.execPath,
    ['--experimental-strip-types', join(project, 'scripts/prepare-browser-runtime.mjs')],
    {
      cwd: project,
      env,
      stdio: 'inherit',
    }
  );
  if (prepared.error) throw prepared.error;
  if (prepared.status !== 0) throw new Error('浏览器课例与编译器分片生成失败。');
}
mkdirSync(output);
runTool('vite/bin/vite.js', ['build', '--outDir', join(output, 'study')]);
// 旧书签和分享链接仍位于 study/，站点根地址也进入同一个应用。
writeFileSync(
  join(output, 'index.html'),
  `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>星序 · 代码空间</title><script>location.replace('./study/' + location.search + (location.hash || '#/'))</script><a href="./study/">进入代码空间</a></html>`,
  'utf8'
);
writeFileSync(join(output, '.nojekyll'), '');
writeFileSync(
  join(output, 'README.md'),
  '# 星序 Astra · 代码空间\n\n此仓库提供代码空间的静态站点。星盘和学习页面统一位于 `study/`。第三方运行环境许可见 `study/runtime/licenses/`，前端依赖许可见 `study/THIRD-PARTY-NOTICES.md`。\n',
  'utf8'
);
console.log(`GitHub Pages 制品：${output}`);
