import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { RuntimeClient } from '../src/runtime/client.ts';
const previousWorker = globalThis.Worker,
  previousWindow = globalThis.window;
class FakeWorker {
  static instances = [];
  static deferred = false;
  static created;
  constructor(url) {
    this.url = String(url);
    this.terminated = false;
    this.requests = [];
    FakeWorker.instances.push(this);
    FakeWorker.created?.(this);
  }
  postMessage(data) {
    this.requests.push(data);
    if (!FakeWorker.deferred)
      queueMicrotask(() =>
        this.onmessage?.({ data: { type: 'result', result: { frames: [], stdout: 'done', elapsed: 1 } } })
      );
  }
  terminate() {
    this.terminated = true;
  }
}
globalThis.Worker = FakeWorker;
globalThis.window = { location: { href: 'http://127.0.0.1:5180/#/trace/java/functions' } };
after(() => {
  globalThis.Worker = previousWorker;
  globalThis.window = previousWindow;
});
const source = 'class Main{public static void main(String[] args){int n=1;}}';
test('completed Java runs reuse one JVM worker; leaving closes it', async () => {
  const client = new RuntimeClient(),
    start = FakeWorker.instances.length;
  assert.ifError((await client.run({ language: 'java', code: source, input: '' })).error);
  assert.ifError((await client.run({ language: 'java', code: source, input: '' })).error);
  assert.equal(FakeWorker.instances.length - start, 1);
  const worker = FakeWorker.instances.at(-1);
  assert.equal(worker.requests.length, 2);
  assert.equal(worker.terminated, false);
  client.cancel();
  assert.equal(worker.terminated, true);
});
test('cancelling an active compiled run retains received frames and terminates its worker', async () => {
  FakeWorker.deferred = true;
  let started;
  const created = new Promise((resolve) => {
    FakeWorker.created = resolve;
  });
  const client = new RuntimeClient(),
    pending = client.run({ language: 'java', code: source, input: '' });
  started = await created;
  started.onmessage({
    data: {
      type: 'frame',
      frame: {
        id: 0,
        line: 1,
        column: 0,
        phase: 'before',
        kind: 'statement',
        source: '',
        scopes: [],
        stdout: 'partial',
      },
    },
  });
  client.cancel();
  const result = await pending;
  assert.match(result.error, /停止/);
  assert.equal(result.stdout, 'partial');
  assert.equal(result.frames.length, 1);
  assert.equal(started.terminated, true);
  FakeWorker.deferred = false;
  FakeWorker.created = undefined;
});
test('switching runtime language closes the previous cached compiler', async () => {
  const client = new RuntimeClient();
  await client.run({ language: 'java', code: source, input: '' });
  const first = FakeWorker.instances.at(-1);
  await client.run({ language: 'cpp', code: 'int main(){int n=1;}', input: '' });
  assert.equal(first.terminated, true);
  assert.match(FakeWorker.instances.at(-1).url, /cpp\.worker/);
  client.cancel();
});
test('resetting an idle run preserves the warmed JVM until explicit cancellation', async () => {
  const client = new RuntimeClient();
  await client.run({ language: 'java', code: source, input: '' });
  const worker = FakeWorker.instances.at(-1);
  client.cancelActive();
  assert.equal(worker.terminated, false);
  await client.run({ language: 'java', code: source, input: '' });
  assert.equal(worker.requests.length, 2);
  client.cancel();
});
test('a failed idle worker is not reused for the next program', async () => {
  const client = new RuntimeClient();
  await client.run({ language: 'java', code: source, input: '' });
  const worker = FakeWorker.instances.at(-1);
  worker.onerror({});
  assert.equal(worker.terminated, true);
  await client.run({ language: 'java', code: source, input: '' });
  assert.notEqual(FakeWorker.instances.at(-1), worker);
  client.cancel();
});
test('compiler resources resolve within the deployed subdirectory', async () => {
  const client = new RuntimeClient(),
    previous = window.location.href;
  window.location.href = 'https://example.test/courses/code/#/trace/java/functions';
  try {
    await client.run({ language: 'java', code: source, input: '' });
    assert.equal(
      FakeWorker.instances.at(-1).requests[0].runtimeBase,
      'https://example.test/courses/code/runtime/'
    );
  } finally {
    client.cancel();
    window.location.href = previous;
  }
});
test('compiler preparation times out only after three minutes without progress', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  FakeWorker.deferred = true;
  const client = new RuntimeClient();
  try {
    const pending = client.run({ language: 'c', code: 'int main(void) { return 0; }', input: '' });
    const worker = FakeWorker.instances.at(-1);
    t.mock.timers.tick(179999);
    worker.onmessage({ data: { type: 'progress', phase: 'prepare', message: '正在加载 C 编译组件' } });
    t.mock.timers.tick(1);
    assert.equal(worker.terminated, false);
    t.mock.timers.tick(179999);
    assert.match((await pending).error, /连续 180 秒/);
    assert.equal(worker.terminated, true);
  } finally {
    FakeWorker.deferred = false;
    client.cancel();
  }
});
test('a fatal compiler worker preserves already streamed frames', async () => {
  FakeWorker.deferred = true;
  const created = new Promise((resolve) => {
    FakeWorker.created = resolve;
  });
  const client = new RuntimeClient();
  try {
    const pending = client.run({ language: 'java', code: source, input: '' });
    const worker = await created;
    worker.onmessage({
      data: {
        type: 'frame',
        frame: {
          id: 0,
          line: 1,
          column: 0,
          phase: 'before',
          kind: 'statement',
          source: '',
          scopes: [],
          stdout: 'partial',
        },
      },
    });
    worker.onmessage({
      data: {
        type: 'result',
        fatal: true,
        result: { frames: [], stdout: '', error: 'engine failed', elapsed: 1 },
      },
    });
    const result = await pending;
    assert.equal(result.frames.length, 1);
    assert.equal(result.stdout, 'partial');
    assert.equal(worker.terminated, true);
  } finally {
    FakeWorker.deferred = false;
    FakeWorker.created = undefined;
    client.cancel();
  }
});
