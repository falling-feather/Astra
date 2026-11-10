import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

test('侧栏只在学生发送时读取当前代码，代码改变后标明建议已过期', async () => {
  const window = new Window({ url: 'https://example.test/study/#/trace/c/output' });
  const keys = [
    'window',
    'document',
    'HTMLElement',
    'HTMLButtonElement',
    'HTMLTextAreaElement',
    'HTMLInputElement',
    'Element',
    'fetch',
  ];
  const previous = new Map(keys.map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  const requests = [];
  let answer;
  let code = 'int main(void) { return 0; }';
  const fetcher = async (url, init) => {
    requests.push({ url, init });
    if (url.endsWith('/config')) return Response.json({ enabled: true });
    return new Promise((resolve) => {
      answer = resolve;
    });
  };
  try {
    for (const key of keys) {
      const value = key === 'window' ? window : key === 'fetch' ? fetcher : window[key];
      Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    }
    const root = window.document.createElement('div');
    root.innerHTML = '<div class="execution-main"><button data-ai-toggle>AI 助教</button></div>';
    window.document.body.append(root);
    const { mountCodeTutor } = await import('../src/ui/code-ai.ts');
    const tutor = mountCodeTutor(root, () => ({ language: 'c', code, diagnostic: '运行错误' }));
    assert.equal(requests.length, 0);
    root.querySelector('[data-ai-toggle]').click();
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.equal(requests.length, 1);
    assert.equal(root.querySelector('[data-ai-toggle]').getAttribute('aria-expanded'), 'true');
    root.querySelector('[data-ai-question]').value = '这个错误在哪里？';
    root
      .querySelector('[data-ai-form]')
      .dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((resolve) => setTimeout(resolve, 10));
    assert.equal(requests.length, 2);
    const payload = JSON.parse(requests[1].init.body);
    assert.equal(payload.code_context.code, code);
    assert.equal(payload.code_context.diagnostic, '运行错误');
    code = 'int main(void) { return 1; }';
    answer(Response.json({ answer: '检查返回值。', provider: 'deepseek', model: 'model' }));
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.match(root.querySelector('.code-ai-messages').textContent, /检查返回值/);
    assert.match(root.querySelector('.code-ai-status').textContent, /代码已改变/);
    assert.equal(code, 'int main(void) { return 1; }');
    root.querySelector('[data-ai-close]').click();
    assert.equal(root.querySelector('[data-ai-toggle]').getAttribute('aria-expanded'), 'false');
    tutor.dispose();
  } finally {
    await window.happyDOM.close();
    for (const key of keys) {
      const descriptor = previous.get(key);
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
});
