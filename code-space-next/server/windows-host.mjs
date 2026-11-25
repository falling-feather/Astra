import { fork, spawn } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, isAbsolute, relative, resolve, sep } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { matchesBasicAuth } from './authorization.mjs';

const port = Number(process.env.ASTRA_PORT ?? 5191);
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error('ASTRA_PORT must be a valid TCP port.');
const address = new URL(`http://127.0.0.1:${port}`);
const origins = new Map([[address.host, address.origin]]);
let publicHost;
if (process.env.ASTRA_ORIGIN) {
  const publicUrl = new URL(process.env.ASTRA_ORIGIN);
  if (publicUrl.protocol !== 'https:' || publicUrl.href !== `${publicUrl.origin}/`) {
    throw new Error('ASTRA_ORIGIN must be an HTTPS origin without a path.');
  }
  origins.set(publicUrl.host, publicUrl.origin);
  publicHost = publicUrl.host;
  if (!process.env.ASTRA_ACCESS_PASSWORD || process.env.ASTRA_ACCESS_PASSWORD.length < 12) {
    throw new Error('公网访问需要至少 12 个字符的口令。');
  }
}

const site = process.env.ASTRA_SITE_DIR
  ? resolve(process.env.ASTRA_SITE_DIR)
  : fileURLToPath(new URL('../site/', import.meta.url));
const workerEntry = new URL('./compiler-process.mjs', import.meta.url);
const codeLimit = 64 * 1024;
const bodyLimit = 6 * codeLimit + 1024;
const compileTimeout = 60_000;
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.wasm': 'application/wasm',
  '.py': 'text/plain; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

let child;
let active;

function finish(job, error, program) {
  if (job !== active) return;
  active = undefined;
  clearTimeout(job.timer);
  job.signal.removeEventListener('abort', job.abort);
  if (error) job.reject(error);
  else job.resolve(program);
}

function recycle(process, error) {
  if (child !== process) return;
  child = undefined;
  process.kill();
  if (active) finish(active, error);
}

function compilerProcess() {
  const process = fork(workerEntry, [], {
    execArgv: ['--max-old-space-size=512'],
    serialization: 'advanced',
    stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
  });
  process.on('message', (result) => {
    if (child !== process || !active) return;
    if (result?.program instanceof Uint8Array) finish(active, undefined, result.program);
    else finish(active, new RequestError(422, result?.error || '编译服务未生成可执行程序。'));
  });
  const unavailable = () => recycle(process, new RequestError(503, '编译进程已停止，请重试。'));
  process.on('error', unavailable);
  process.on('exit', unavailable);
  return process;
}

function compile(payload, signal) {
  if (active) throw new RequestError(429, '编译服务正在处理另一个任务，请稍后重试。');
  if (signal.aborted) throw new RequestError(400, '编译请求已取消。');
  const process = (child ??= compilerProcess());
  return new Promise((resolve, reject) => {
    const abort = () => recycle(process, new RequestError(400, '编译请求已取消。'));
    const timer = setTimeout(
      () => recycle(process, new RequestError(504, '编译超过 60 秒，已停止。')),
      compileTimeout
    );
    const job = { resolve, reject, timer, signal, abort };
    active = job;
    signal.addEventListener('abort', abort, { once: true });
    process.send(payload, (error) => {
      if (error && active === job) recycle(process, new RequestError(503, '编译进程连接失败，请重试。'));
    });
  });
}

function replyJson(response, status, error) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  response.end(JSON.stringify({ error }));
}

async function readCompileRequest(request) {
  if (request.headers['content-type']?.split(';')[0].trim() !== 'application/json') {
    throw new RequestError(415, '编译接口需要 JSON 请求。');
  }
  if (Number(request.headers['content-length']) > bodyLimit) {
    throw new RequestError(413, '编译请求过大。');
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > bodyLimit) throw new RequestError(413, '编译请求过大。');
    chunks.push(chunk);
  }
  let payload;
  try {
    payload = JSON.parse(Buffer.concat(chunks, size).toString('utf8'));
  } catch {
    throw new RequestError(400, '编译请求的 JSON 格式无效。');
  }
  if (
    !payload ||
    (payload.language !== 'c' && payload.language !== 'cpp') ||
    typeof payload.code !== 'string' ||
    !payload.code.trim() ||
    Object.keys(payload).length !== 2
  ) {
    throw new RequestError(400, '编译接口只接受 C 或 C++ 源码。');
  }
  if (Buffer.byteLength(payload.code) > codeLimit) throw new RequestError(413, '源码超过 64 KiB。');
  return { language: payload.language, code: payload.code };
}

async function serveFile(request, response, url) {
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    throw new RequestError(400, '路径格式无效。');
  }
  let file = resolve(site, `.${pathname}`);
  const scoped = relative(site, file);
  if (scoped === '..' || scoped.startsWith(`..${sep}`) || isAbsolute(scoped) || pathname.includes('\0')) {
    throw new RequestError(404, '页面不存在。');
  }
  let info = await stat(file);
  if (info.isDirectory()) {
    if (!url.pathname.endsWith('/')) {
      response.writeHead(308, { Location: `${url.pathname}/${url.search}` }).end();
      return;
    }
    file = resolve(file, 'index.html');
    info = await stat(file);
  }
  if (!info.isFile()) throw new RequestError(404, '页面不存在。');
  const lastModified = info.mtime.toUTCString();
  const cache = { 'Cache-Control': 'no-cache', 'Last-Modified': lastModified };
  if (Date.parse(request.headers['if-modified-since']) >= Date.parse(lastModified)) {
    response.writeHead(304, cache).end();
    return;
  }
  response.writeHead(200, {
    ...cache,
    'Content-Type': types[extname(file)] || 'application/octet-stream',
    'Content-Length': info.size,
  });
  if (request.method === 'HEAD') response.end();
  else await pipeline(createReadStream(file), response);
}

const server = createServer({ headersTimeout: 10000, requestTimeout: 30000 }, async (request, response) => {
  response.setHeader('X-Content-Type-Options', 'nosniff');
  try {
    const origin = origins.get(request.headers.host?.toLowerCase());
    if (!origin) throw new RequestError(421, '此主机名尚未配置。');
    if (request.headers.host?.toLowerCase() === publicHost &&
        !matchesBasicAuth(request.headers.authorization, process.env.ASTRA_ACCESS_PASSWORD)) {
      response.writeHead(401, {
        'WWW-Authenticate': 'Basic realm="Astra Code Space", charset="UTF-8"',
        'Cache-Control': 'no-store',
      });
      response.end('Authentication required.');
      return;
    }
    if (!request.url?.startsWith('/') || request.url.startsWith('//')) {
      throw new RequestError(400, '请求路径无效。');
    }
    const url = new URL(request.url, address);
    if (url.origin !== address.origin) throw new RequestError(400, '请求路径无效。');
    if (url.pathname === '/api/compile') {
      if (request.method !== 'POST') throw new RequestError(405, '编译接口只接受 POST。');
      if (request.headers.origin && request.headers.origin !== origin) {
        throw new RequestError(403, '编译接口只接受同站请求。');
      }
      const controller = new AbortController();
      response.once('close', () => {
        if (!response.writableEnded) controller.abort();
      });
      const payload = await readCompileRequest(request);
      const program = await compile(payload, controller.signal);
      response.writeHead(200, {
        'Content-Type': 'application/wasm',
        'Content-Length': program.byteLength,
        'Cache-Control': 'no-store',
      });
      response.end(program);
      return;
    }
    if (request.method !== 'GET' && request.method !== 'HEAD')
      throw new RequestError(405, '请求方法不可用。');
    await serveFile(request, response, url);
  } catch (error) {
    if (response.destroyed) return;
    if (response.headersSent) {
      response.destroy();
      return;
    }
    request.resume();
    if (error instanceof RequestError) replyJson(response, error.status, error.message);
    else if (error.code === 'ENOENT' || error.code === 'ENOTDIR') replyJson(response, 404, '页面不存在。');
    else {
      console.error(error.message);
      replyJson(response, 500, '本机服务无法完成请求。');
    }
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Astra Code Space: ${address.href}`);
  if (
    process.platform === 'win32' &&
    process.env.ASTRA_OPEN_BROWSER === '1' &&
    process.env.ASTRA_NO_BROWSER !== '1'
  ) {
    const browser = spawn('rundll32.exe', ['url.dll,FileProtocolHandler', address.href], {
      detached: true, stdio: 'ignore', windowsHide: true,
    });
    browser.on('error', () => console.error('请手动打开：' + address.href));
    browser.unref();
  }
});

function shutdown() {
  if (child) recycle(child, new RequestError(503, '编译服务正在关闭。'));
  server.close();
  server.closeAllConnections();
}

process.once('disconnect', shutdown);
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
