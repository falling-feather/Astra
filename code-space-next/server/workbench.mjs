import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { resolve4 } from 'node:dns/promises';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { homedir, networkInterfaces } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fullDomain, isPublicIPv4, updateCodeSpaceRecord } from './dns.mjs';
import { loadSettings, saveSettings } from './settings.mjs';

const token = randomBytes(24).toString('base64url');
const hostEntry = fileURLToPath(new URL('./windows-host.mjs', import.meta.url));
const caddyEntry = fileURLToPath(new URL('./caddy-wrapper.mjs', import.meta.url));
const html = await readFile(new URL('./workbench.html', import.meta.url));
const settingsDirectory = join(process.env.LOCALAPPDATA || homedir(), 'AstraCodeSpace');
const records = [];
let app, proxy, network, managerAddress, credentials, timer, savedSettings, publicPassword;
let syncing = false, busy = false, appReady = false;

function note(message) {
  records.push(`${new Date().toLocaleTimeString('zh-CN')}  ${message}`);
  if (records.length > 30) records.shift();
}

function runChild(entry, env = {}) {
  const child = spawn(process.execPath, [entry], {
    env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe', 'ipc'], windowsHide: true,
  });
  child.stderr.on('data', chunk => note(String(chunk).trim().slice(0, 600)));
  child.on('error', error => note(error.message));
  return child;
}

async function stopChild(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  await new Promise(resolve => {
    const timeout = setTimeout(() => { child.kill(); resolve(); }, 3000);
    child.once('exit', () => { clearTimeout(timeout); resolve(); });
    if (child.connected) child.disconnect(); else child.kill();
    timeout.unref();
  });
}

async function startApp(password) {
  const old = app;
  app = undefined;
  appReady = false;
  await stopChild(old);
  const child = runChild(hostEntry, {
    ASTRA_PORT: '5191',
    ASTRA_ORIGIN: password ? `https://${fullDomain}` : '',
    ASTRA_ACCESS_PASSWORD: password || '',
    ASTRA_OPEN_BROWSER: '',
  });
  app = child;
  child.once('exit', () => { if (app === child) { app = undefined; appReady = false; note('网站服务已停止。'); } });
  try {
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('网站启动超时，请检查 5191 端口。')), 15000);
      child.stdout.on('data', chunk => {
        if (String(chunk).includes('Astra Code Space:')) { clearTimeout(timeout); resolve(); }
      });
      child.once('error', error => { clearTimeout(timeout); reject(error); });
      child.once('exit', () => { clearTimeout(timeout); reject(new Error('网站启动失败，请检查 5191 端口是否被占用。')); });
    });
  } catch (error) {
    if (app === child) app = undefined;
    await stopChild(child);
    throw error;
  }
  appReady = true;
  note('网站已启动：http://127.0.0.1:5191/');
}

async function checkNetwork() {
  const local = Object.values(networkInterfaces()).flat().filter(x => x && x.family === 'IPv4' && !x.internal).map(x => x.address);
  let external = '', dns = [], problem = '';
  try {
    const response = await fetch('https://api.ipify.org?format=json', { signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error('IP 查询服务不可用');
    const data = await response.json();
    if (!isPublicIPv4(data.ip)) throw new Error('检测到的地址不是公网 IPv4');
    external = data.ip;
  } catch (error) { problem = error.message; }
  try { dns = await resolve4(fullDomain); } catch { /* 未配置解析时显示空列表 */ }
  network = { local, external, dns, problem };
  return network;
}

async function syncDns() {
  if (!credentials || syncing) return;
  syncing = true;
  try {
    const current = await checkNetwork();
    if (!current.external) throw new Error('未检测到出口公网 IPv4，不能更新解析。');
    const result = await updateCodeSpaceRecord(credentials, current.external);
    note(`DNS 同步：${result === 'unchanged' ? '地址未变化' : result === 'created' ? '已新增 codespace A 记录' : '已更新 codespace A 记录'}。`);
    return current;
  } finally { syncing = false; }
}

function scheduleDns() {
  clearInterval(timer);
  timer = setInterval(() => syncDns().catch(error => note(`动态解析失败：${error.message}`)), 5 * 60 * 1000);
  timer.unref();
}

async function startPublic(password) {
  if (proxy) throw new Error('公网服务已启动。');
  if (typeof password !== 'string' || password.length < 12 || password.length > 128 || password.includes(':')) {
    throw new Error('请使用 12—128 个字符，且不含冒号的口令。');
  }
  await startApp(password);
  const child = runChild(caddyEntry);
  proxy = child;
  child.stdout.on('data', chunk => note(String(chunk).trim().slice(0, 600)));
  child.once('exit', () => { if (proxy === child) { proxy = undefined; publicPassword = undefined; note('HTTPS 代理已停止。'); } });
  await new Promise(resolve => setTimeout(resolve, 1500));
  if (proxy !== child || child.exitCode !== null) throw new Error('HTTPS 代理没有启动，请检查 80/443 端口和日志。');
  publicPassword = password;
  note('HTTPS 代理进程已启动。公网可达性仍需其他网络验证。');
}

function status() {
  return {
    local: appReady, publicProcess: Boolean(proxy), network,
    dynamicDns: Boolean(credentials), autoSaved: Boolean(savedSettings), publicPassword, records,
  };
}

async function action(path, body) {
  if (path === '/api/network') return { network: await checkNetwork() };
  if (path === '/api/dns-stop') {
    credentials = undefined; clearInterval(timer); timer = undefined;
    if (savedSettings) {
      const withoutDns = { enabled: true, password: savedSettings.password };
      await saveSettings(settingsDirectory, withoutDns);
      savedSettings = withoutDns;
    }
    note('动态解析已停止，DNS 凭据已从本次工作台内存清除。');
    return status();
  }
  if (path === '/api/dns-sync') {
    if (typeof body.id !== 'string' || typeof body.secret !== 'string') throw new Error('请输入 DNS 凭据。');
    credentials = { id: body.id.trim(), secret: body.secret.trim() };
    try { await syncDns(); }
    catch (error) { credentials = undefined; throw error; }
    scheduleDns();
    return status();
  }
  if (path === '/api/public') {
    await startPublic(String(body.password || ''));
    return status();
  }
  if (path === '/api/auto-save') {
    if (!proxy || !publicPassword) throw new Error('请先启动公网代理，再保存自动开服设置。');
    const value = { enabled: true, password: publicPassword, ...(credentials ? { dns: credentials } : {}) };
    await saveSettings(settingsDirectory, value);
    savedSettings = value;
    note('已为当前 Windows 用户加密保存自动开服设置。');
    return status();
  }
  if (path === '/api/auto-disable') {
    await saveSettings(settingsDirectory, { enabled: false });
    savedSettings = undefined;
    note('已取消下次自动开服。当前运行状态不变。');
    return status();
  }
  if (path === '/api/local') {
    if (savedSettings) {
      await saveSettings(settingsDirectory, { enabled: false });
      savedSettings = undefined;
    }
    credentials = undefined; clearInterval(timer); timer = undefined;
    const old = proxy;
    proxy = undefined; publicPassword = undefined;
    await stopChild(old);
    await startApp();
    return status();
  }
  throw new Error('未知操作。');
}

const server = createServer(async (request, response) => {
  const expectedHost = managerAddress?.host;
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('Referrer-Policy', 'no-referrer');
  response.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'");
  try {
    if (!expectedHost || request.headers.host !== expectedHost) throw new Error('主机名无效');
    const url = new URL(request.url, managerAddress);
    if (url.pathname === '/' && request.method === 'GET') {
      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(html);
      return;
    }
    if (request.headers['x-astra-token'] !== token ||
        (request.headers.origin && request.headers.origin !== managerAddress.origin)) {
      response.writeHead(403).end('Forbidden'); return;
    }
    if (url.pathname === '/api/status' && request.method === 'GET') {
      response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(status())); return;
    }
    if (request.method !== 'POST') { response.writeHead(404).end(); return; }
    if (busy) throw new Error('正在处理上一项操作，请稍候。');
    let raw = '';
    for await (const chunk of request) { raw += chunk; if (raw.length > 8192) throw new Error('请求过大。'); }
    const body = raw ? JSON.parse(raw) : {};
    busy = true;
    try {
      const result = await action(url.pathname, body);
      response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(result));
    } finally { busy = false; }
  } catch (error) {
    response.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify({ error: error.message }));
  }
});

server.listen(0, '127.0.0.1', async () => {
  managerAddress = new URL(`http://127.0.0.1:${server.address().port}`);
  const url = `${managerAddress.href}#${token}`;
  console.log('工作台已启动，请保持此窗口开启。');
  console.log(url);
  if (process.env.ASTRA_NO_BROWSER !== '1') {
    const browser = spawn('rundll32.exe', ['url.dll,FileProtocolHandler', url], { detached: true, stdio: 'ignore', windowsHide: true });
    browser.on('error', () => note('未能自动打开浏览器，请复制窗口中的工作台地址。'));
    browser.unref();
  }
  busy = true;
  try {
    await startApp();
    savedSettings = await loadSettings(settingsDirectory);
    if (savedSettings) {
      if (savedSettings.dns) {
        credentials = savedSettings.dns;
        scheduleDns();
        void syncDns().catch(error => note(`动态解析失败：${error.message}`));
      }
      await startPublic(savedSettings.password);
      note('已恢复本机保存的自动开服设置。');
    }
  } catch (error) {
    note(error.message);
    if (!appReady) try { await startApp(); } catch (startError) { note(startError.message); }
  } finally { busy = false; }
});

function shutdown() {
  credentials = undefined; clearInterval(timer);
  if (app?.connected) app.disconnect();
  if (proxy?.connected) proxy.disconnect();
  server.close();
}
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
