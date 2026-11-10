import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const [clockArgument, outputArgument] = process.argv.slice(2);
if (!clockArgument || !outputArgument) {
  throw new Error('用法：pnpm package:pages <天文钟源码目录> <新的输出目录>');
}

const project = fileURLToPath(new URL('../', import.meta.url));
const clock = resolve(clockArgument);
const output = resolve(outputArgument);
if (existsSync(output)) throw new Error(`输出目录已存在：${output}`);

const clockFiles = [
  'clock.css',
  'clock.js',
  'clock-atmosphere.js',
  'clock-gears.js',
  'assets/clock-face.webp',
];
for (const file of clockFiles) {
  if (!statSync(join(clock, file)).isFile()) throw new Error(`需要天文钟文件：${file}`);
}

const home = readFileSync(join(clock, 'index.html'), 'utf8');
const entries = home.match(/\bdata-stop="/g) ?? [];
const devLinks = /href="http:\/\/127\.0\.0\.1:5180\/(#\/[^"]+)"/g;
const links = [...home.matchAll(devLinks)];
if (!entries.length || links.length !== entries.length) {
  throw new Error('天文钟的课程入口与开发地址不匹配。');
}
const pagesHome = home.replace(devLinks, 'href="./study/$1"');

const env = {
  ...process.env,
  VITE_ASTRA_URL: 'https://falling-feather.github.io/Astra/',
  VITE_CODE_SPACE_HOME_URL: '../',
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
mkdirSync(join(output, 'assets'));
for (const file of clockFiles) copyFileSync(join(clock, file), join(output, file));
writeFileSync(join(output, 'index.html'), pagesHome, 'utf8');
writeFileSync(join(output, '.nojekyll'), '');
writeFileSync(
  join(output, 'README.md'),
  '# 星序 Astra · 代码空间\n\n此仓库提供代码空间的静态站点。天文钟是首页，学习页面位于 `study/`。第三方运行环境许可见 `study/runtime/licenses/`，前端依赖许可见 `study/THIRD-PARTY-NOTICES.md`。\n',
  'utf8'
);
console.log(`GitHub Pages 制品：${output}`);
