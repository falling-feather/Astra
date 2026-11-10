import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer, request } from 'node:http';
import { fileURLToPath } from 'node:url';

const project = fileURLToPath(new URL('../', import.meta.url));
const host = fileURLToPath(new URL('../server/windows-host.mjs', import.meta.url));
const manager = fileURLToPath(new URL('../server/workbench.mjs', import.meta.url));

function http(port, path, headers = {}, method = 'GET') {
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, path, method, headers }, res => {
      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString() }));
    });
    req.on('error', reject);
    req.end();
  });
}

test('服务端本机可用，公网域名必须通过访问口令及同源校验', async t => {
  const probe = createServer();
  await new Promise(resolve => probe.listen(0, '127.0.0.1', resolve));
  const port = probe.address().port;
  await new Promise(resolve => probe.close(resolve));
  const password = 'test-password-123';
  const child = spawn(process.execPath, [host], {
    env: { ...process.env, ASTRA_PORT: String(port), ASTRA_ORIGIN: 'https://codespace.fallingfeather.cn',
      ASTRA_ACCESS_PASSWORD: password, ASTRA_SITE_DIR: project, ASTRA_OPEN_BROWSER: '' },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  t.after(() => child.kill());
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('服务未启动')), 10000);
    child.stdout.on('data', chunk => { if (String(chunk).includes('Astra Code Space:')) { clearTimeout(timer); resolve(); } });
    child.once('error', reject);
    child.once('exit', code => { clearTimeout(timer); reject(new Error(`服务提前退出 ${code}`)); });
  });
  const local = await http(port, '/server/workbench.html');
  assert.equal(local.status, 200);
  assert.match(local.body, /开服工作台/);
  const hostHeader = { Host: 'codespace.fallingfeather.cn' };
  const blocked = await http(port, '/server/workbench.html', hostHeader);
  assert.equal(blocked.status, 401);
  const authorization = 'Basic ' + Buffer.from(`astra:${password}`).toString('base64');
  assert.equal((await http(port, '/server/workbench.html', { ...hostHeader, Authorization: authorization })).status, 200);
  assert.equal((await http(port, '/api/compile', { ...hostHeader, Authorization: authorization, Origin: 'https://other.example' }, 'POST')).status, 403);
  assert.equal((await http(port, '/server/workbench.html', { Host: 'other.example' })).status, 421);
});

test('工作台启动本机服务，只接受携带会话密钥的管理请求', async t => {
  const child = spawn(process.execPath, [manager], {
    env: { ...process.env, ASTRA_SITE_DIR: project, ASTRA_NO_BROWSER: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  t.after(() => child.kill());
  const url = await new Promise((resolve, reject) => {
    let text = '';
    const timer = setTimeout(() => reject(new Error('工作台未启动')), 10000);
    child.stdout.on('data', chunk => {
      text += chunk;
      const match = text.match(/http:\/\/127\.0\.0\.1:\d+\/#([A-Za-z0-9_-]+)/);
      if (match) { clearTimeout(timer); resolve(new URL(match[0])); }
    });
    child.once('error', reject);
    child.once('exit', code => { clearTimeout(timer); reject(new Error(`工作台提前退出 ${code}`)); });
  });
  const port = Number(url.port);
  assert.equal((await http(port, '/')).status, 200);
  assert.equal((await http(port, '/api/status')).status, 403);
  assert.equal((await http(port, '/api/status', { 'X-Astra-Token': url.hash.slice(1), Host: 'other.example' })).status, 400);
  let status;
  for (let i = 0; i < 40; i++) {
    const response = await http(port, '/api/status', { 'X-Astra-Token': url.hash.slice(1) });
    assert.equal(response.status, 200);
    status = JSON.parse(response.body);
    if (status.local) break;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.equal(status.local, true);
  assert.equal(status.publicProcess, false);
  assert.equal((await http(5191, '/server/workbench.html')).status, 200);
});
