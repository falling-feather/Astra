import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';

test('本机开发代理保留同源 Host、Origin 和登录 Cookie', async () => {
  const requests = [];
  const upstream = createHttpServer(async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    requests.push({ url: request.url, headers: request.headers, body: Buffer.concat(chunks).toString() });
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify({ answer: '检查指针。' }));
  });
  await new Promise((resolve) => upstream.listen(0, '127.0.0.1', resolve));
  const oldTarget = process.env.ASTRA_DEV_API_TARGET;
  process.env.ASTRA_DEV_API_TARGET = `http://127.0.0.1:${upstream.address().port}`;
  let vite;
  try {
    vite = await createViteServer({
      configFile: fileURLToPath(new URL('../vite.config.js', import.meta.url)),
      root: fileURLToPath(new URL('../', import.meta.url)),
      server: { host: '127.0.0.1', port: 0, strictPort: true },
      logLevel: 'silent',
    });
    await vite.listen();
    const port = vite.httpServer.address().port;
    const origin = `http://127.0.0.1:${port}`;
    const response = await fetch(`${origin}/api/ai-tutor/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: origin, Cookie: 'astra_session=test-cookie' },
      body: JSON.stringify({ message: '检查', code_context: { language: 'c', code: 'int x;' } }),
    });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).answer, '检查指针。');
    assert.equal(requests[0].url, '/api/ai-tutor/chat');
    assert.equal(requests[0].headers.host, `127.0.0.1:${port}`);
    assert.equal(requests[0].headers.origin, origin);
    assert.equal(requests[0].headers.cookie, 'astra_session=test-cookie');
    assert.equal(JSON.parse(requests[0].body).code_context.code, 'int x;');
  } finally {
    if (vite) await vite.close();
    await new Promise((resolve) => upstream.close(resolve));
    if (oldTarget === undefined) delete process.env.ASTRA_DEV_API_TARGET;
    else process.env.ASTRA_DEV_API_TARGET = oldTarget;
  }
});

test('开发代理拒绝非本机地址', async () => {
  const oldTarget = process.env.ASTRA_DEV_API_TARGET;
  process.env.ASTRA_DEV_API_TARGET = 'https://example.test';
  try {
    await assert.rejects(
      createViteServer({
        configFile: fileURLToPath(new URL('../vite.config.js', import.meta.url)),
        root: fileURLToPath(new URL('../', import.meta.url)),
        logLevel: 'silent',
      }),
      /必须是本机 HTTP 地址/
    );
  } finally {
    if (oldTarget === undefined) delete process.env.ASTRA_DEV_API_TARGET;
    else process.env.ASTRA_DEV_API_TARGET = oldTarget;
  }
});
