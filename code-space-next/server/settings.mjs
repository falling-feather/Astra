import { spawn } from 'node:child_process';
import { access, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const helper = fileURLToPath(new URL('./settings-crypto.ps1', import.meta.url));

async function crypt(mode, path, input = '') {
  return new Promise((resolve, reject) => {
    const child = spawn('powershell.exe', [
      '-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
      '-File', helper, '-Mode', mode, '-Path', path,
    ], { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    let output = '', error = '';
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', data => { output += data; });
    child.stderr.on('data', data => { error += data; });
    child.once('error', reject);
    child.once('exit', code => code === 0 ? resolve(output) : reject(new Error(`Windows 加密设置失败：${error.slice(0, 300)}`)));
    child.stdin.on('error', () => {});
    child.stdin.end(input);
  });
}

function filename(directory) { return join(directory, 'hosting-settings.dat'); }

export async function loadSettings(directory) {
  try { await access(filename(directory)); }
  catch (error) { if (error.code === 'ENOENT') return undefined; throw error; }
  const value = JSON.parse(await crypt('read', filename(directory)));
  if (value?.enabled !== true) return undefined;
  if (typeof value.password !== 'string' || value.password.length < 12 || value.password.includes(':')) {
    throw new Error('已保存的公网口令无效，请重新配置。');
  }
  if (value.dns && (typeof value.dns.id !== 'string' || typeof value.dns.secret !== 'string')) {
    throw new Error('已保存的 DNS 设置无效，请重新配置。');
  }
  return value;
}

export async function saveSettings(directory, value) {
  await mkdir(directory, { recursive: true });
  await crypt('write', filename(directory), JSON.stringify(value));
}
