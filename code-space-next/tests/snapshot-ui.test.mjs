import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

test('运行后开放导出；范围无效或快照过期时不会生成文件', async () => {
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
  ];
  const previous = new Map(globals.map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  const frames = [
    {
      id: 0,
      line: 1,
      column: 1,
      phase: 'before',
      kind: 'statement',
      source: 'int x = 1;',
      scopes: [{ id: 'main', name: 'main', variables: [{ name: 'x', type: 'int', value: 1 }] }],
      stdout: '',
    },
    { id: 1, line: 2, column: 1, phase: 'end', kind: 'end', source: 'return 0;', scopes: [], stdout: '1\n' },
  ];
  class TestWorker {
    postMessage() {
      queueMicrotask(() =>
        this.onmessage?.({ data: { type: 'result', result: { frames, stdout: '1\n', elapsed: 1 } } })
      );
    }
    terminate() {}
  }
  try {
    for (const key of globals) {
      const value =
        key === 'window'
          ? window
          : key === 'Worker'
            ? TestWorker
            : typeof window[key] === 'function' &&
                ['getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame'].includes(key)
              ? window[key].bind(window)
              : window[key];
      Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    }
    const { mountExecution } = await import('../src/ui/execution.ts');
    const root = window.document.createElement('main');
    window.document.body.append(root);
    const execution = mountExecution(root, {
      language: 'c',
      lesson: 'export-test',
      code: 'int x = 1;\nreturn 0;',
      input: '',
    });
    assert.equal(root.querySelector('[data-act="export-current"]').disabled, true);
    await execution.run();
    assert.equal(root.querySelector('[data-act="export-current"]').disabled, false);
    assert.equal(root.querySelector('[data-act="export-gif"]').disabled, false);
    assert.equal(root.querySelector('.export-end').value, '2');
    root.querySelector('.export-start').value = '2';
    root.querySelector('.export-end').value = '1';
    root.querySelector('[data-act="export-gif"]').click();
    assert.match(root.querySelector('.export-status').textContent, /范围/);
    const input = root.querySelector('.stdin');
    input.value = 'changed';
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
    assert.equal(root.querySelector('[data-act="export-current"]').disabled, true);
    assert.equal(root.querySelector('[data-act="export-gif"]').disabled, true);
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
