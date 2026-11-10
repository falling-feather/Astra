import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const [clockArgument, outputArgument] = process.argv.slice(2);
if (!clockArgument || !outputArgument) {
  throw new Error('用法：pnpm package:windows <天文钟源码目录> <新的输出目录>');
}
if (process.platform !== 'win32' || process.arch !== 'x64') {
  throw new Error('请使用 Windows x64 的 Node 在 Windows 打包机上生成此安装包。');
}

const project = fileURLToPath(new URL('../', import.meta.url));
const clock = realpathSync(resolve(clockArgument));
const requested = resolve(outputArgument);
const output = join(realpathSync(dirname(requested)), basename(requested));
const nodeLicense = realpathSync(join(dirname(process.execPath), 'LICENSE'));
if (!process.env.ASTRA_CADDY_EXE || !process.env.ASTRA_CADDY_LICENSE) {
  throw new Error('请设置 ASTRA_CADDY_EXE 和 ASTRA_CADDY_LICENSE 指向官方 Caddy 与许可文件。');
}
const caddyBinary = realpathSync(process.env.ASTRA_CADDY_EXE);
const caddyLicense = realpathSync(process.env.ASTRA_CADDY_LICENSE);
mkdirSync(output);

const site = join(output, 'site');
const web = spawnSync(process.execPath, [join(project, 'scripts/package-pages.mjs'), clock, site], {
  cwd: project,
  env: { ...process.env, VITE_ASTRA_COMPILE_URL: '../api/compile' },
  stdio: 'inherit',
});
if (web.error) throw web.error;
if (web.status !== 0) throw new Error('站点构建失败。');

const publicCompilerPath = join('site', 'study', 'runtime', 'cpp-toolchain');
const compilerSource = realpathSync(join(output, publicCompilerPath));
if (relative(output, compilerSource) !== publicCompilerPath) throw new Error('编译器位置与制品结构不一致。');
const privateCompiler = join(output, 'compiler');
renameSync(compilerSource, privateCompiler);
renameSync(join(privateCompiler, 'bundle.js'), join(privateCompiler, 'bundle.mjs'));

const host = join(output, 'host');
await build({
  configFile: false,
  root: project,
  publicDir: false,
  ssr: { noExternal: true },
  build: {
    ssr: join(project, 'server', 'compiler-process.mjs'),
    outDir: host,
    emptyOutDir: false,
    target: 'node24',
    rolldownOptions: { output: { entryFileNames: 'compiler-process.mjs' } },
  },
});
for (const file of ['windows-host.mjs', 'authorization.mjs', 'dns.mjs', 'caddy-wrapper.mjs', 'workbench.mjs', 'workbench.html', 'settings.mjs', 'settings-crypto.ps1']) {
  copyFileSync(join(project, 'server', file), join(host, file));
}
const node = join(output, 'node');
mkdirSync(node);
copyFileSync(process.execPath, join(node, 'node.exe'));
copyFileSync(nodeLicense, join(node, 'LICENSE'));
for (const file of ['Start-Code-Space.cmd', 'Start-Workbench.cmd']) {
  const script = readFileSync(join(project, 'server', file), 'utf8').replace(/\r?\n/g, '\r\n');
  writeFileSync(join(output, file), script, 'utf8');
}
writeFileSync(join(output, 'README.txt'), `\uFEFF${readFileSync(join(project, 'server', 'README.md'), 'utf8')}`, 'utf8');
mkdirSync(join(output, 'caddy'));
copyFileSync(caddyBinary, join(output, 'caddy', 'caddy.exe'));
copyFileSync(caddyLicense, join(output, 'caddy', 'LICENSE'));
console.log(`Windows x64 制品：${output}`);
