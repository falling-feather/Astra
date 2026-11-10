import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

test('程序运行区的 AI 侧栏发送当前代码与本次有效诊断', async () => {
  const window = new Window({ url: 'https://example.test/study/#/trace/c/output' });
  const globals = [
    'window',
    'document',
    'navigator',
    'HTMLElement',
    'HTMLButtonElement',
    'HTMLTextAreaElement',
    'HTMLInputElement',
    'HTMLSelectElement',
    'HTMLFieldSetElement',
    'Element',
    'Node',
    'MutationObserver',
    'ResizeObserver',
    'getComputedStyle',
    'requestAnimationFrame',
    'cancelAnimationFrame',
    'localStorage',
    'Worker',
    'fetch',
  ];
  const previous = new Map(globals.map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  const requests = [];
  class TestWorker {
    postMessage() {
      queueMicrotask(() =>
        this.onmessage?.({
          data: {
            type: 'result',
            result: {
              frames: [],
              stdout: '',
              error: '第 2 行：空指针',
              elapsed: 1,
            },
          },
        })
      );
    }
    terminate() {}
  }
  const fetcher = async (url, init) => {
    requests.push({ url, init });
    return url.endsWith('/config')
      ? Response.json({ enabled: true })
      : Response.json({ answer: '先检查指针是否为空。', provider: 'deepseek', model: 'model' });
  };
  try {
    for (const key of globals) {
      const value =
        key === 'window'
          ? window
          : key === 'Worker'
            ? TestWorker
            : key === 'fetch'
              ? fetcher
              : typeof window[key] === 'function' &&
                  ['getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame'].includes(key)
                ? window[key].bind(window)
                : window[key];
      Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    }
    const { mountExecution } = await import('../src/ui/execution.ts');
    const root = window.document.createElement('main');
    window.document.body.append(root);
    const code = 'int main(void) { int *p = 0; return *p; }';
    const execution = mountExecution(root, { language: 'c', lesson: 'ai-test', code, input: '' });
    await execution.run();
    assert.equal(requests.length, 0);
    root.querySelector('[data-ai-toggle]').click();
    await new Promise((resolve) => setTimeout(resolve, 20));
    root.querySelector('[data-ai-question]').value = '为什么会出错？';
    root
      .querySelector('[data-ai-form]')
      .dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((resolve) => setTimeout(resolve, 20));
    const payload = JSON.parse(requests.find((item) => item.url.endsWith('/chat')).init.body);
    assert.deepEqual(payload.code_context, { language: 'c', code, diagnostic: '第 2 行：空指针' });
    assert.match(root.querySelector('.code-ai-messages').textContent, /先检查指针是否为空/);
    const panel = root.querySelector('.code-ai-panel');
    const priorInert = panel.inert;
    root.querySelector('[data-act="export-current"]').click();
    for (
      let attempt = 0;
      attempt < 40 && !root.querySelector('.export-status').textContent.includes('导出失败');
      attempt++
    ) {
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    assert.match(root.querySelector('.export-status').textContent, /导出失败/);
    assert.equal(panel.inert, priorInert);
    assert.equal(root.querySelector('[data-ai-toggle]').disabled, false);
    execution.dispose();
  } finally {
    await window.happyDOM.close();
    for (const key of globals) {
      const descriptor = previous.get(key);
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
});
