import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { copyFile, link, mkdir, mkdtemp, readFile, rmdir, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const exec = promisify(execFile);

test('Windows 命令解释器能运行两个启动脚本并定位自带 Node', { skip: process.platform !== 'win32' }, async () => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const fixture = await mkdtemp(join(root, '.tmp-launchers-'));
  const nodeDir = join(fixture, 'node'), hostDir = join(fixture, 'host');
  const nodeExe = join(nodeDir, 'node.exe');
  const cmdFiles = ['Start-Code-Space.cmd', 'Start-Workbench.cmd'];
  const hostFiles = ['windows-host.mjs', 'workbench.mjs'];
  await mkdir(nodeDir); await mkdir(hostDir);
  try {
    try { await link(process.execPath, nodeExe); }
    catch { await copyFile(process.execPath, nodeExe); }
    for (const name of cmdFiles) {
      const source = join(root, 'server', name);
      const script = await readFile(source, 'utf8');
      assert.doesNotMatch(script, /(?<!\r)\n/, 'cmd 脚本必须使用 CRLF');
      await copyFile(source, join(fixture, name));
    }
    await writeFile(join(hostDir, hostFiles[0]), "console.log('LOCAL:' + process.env.ASTRA_OPEN_BROWSER);\n");
    await writeFile(join(hostDir, hostFiles[1]), "console.log('WORKBENCH');\n");
    const local = await exec('cmd.exe', ['/d', '/c', join(fixture, cmdFiles[0])], { windowsHide: true });
    const manager = await exec('cmd.exe', ['/d', '/c', join(fixture, cmdFiles[1])], { windowsHide: true });
    assert.match(local.stdout, /LOCAL:1/);
    assert.match(manager.stdout, /WORKBENCH/);
  } finally {
    for (const name of cmdFiles) await unlink(join(fixture, name)).catch(() => {});
    for (const name of hostFiles) await unlink(join(hostDir, name)).catch(() => {});
    await unlink(nodeExe).catch(() => {});
    await rmdir(nodeDir); await rmdir(hostDir); await rmdir(fixture);
  }
});
