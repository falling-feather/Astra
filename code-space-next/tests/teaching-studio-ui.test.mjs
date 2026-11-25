import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

test('助教可以编辑课文、试运行例子、导出内容包并再次导入', async () => {
  const window = new Window({ url: 'https://example.test/study/#/assistant' });
  const globals = [
    'window',
    'document',
    'HTMLInputElement',
    'HTMLTextAreaElement',
    'HTMLSelectElement',
    'Blob',
    'URL',
    'Worker',
  ];
  const previous = new Map(globals.map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  let exported,
    request,
    downloads = 0;
  class TestWorker {
    postMessage(message) {
      request = message;
      queueMicrotask(() =>
        this.onmessage?.({
          data: {
            type: 'result',
            result: {
              frames: [],
              stdout: 'Hello, Astra!\n',
              elapsed: 1,
            },
          },
        })
      );
    }
    terminate() {}
  }
  try {
    for (const key of [
      'window',
      'document',
      'HTMLInputElement',
      'HTMLTextAreaElement',
      'HTMLSelectElement',
      'Blob',
      'URL',
    ]) {
      Object.defineProperty(globalThis, key, {
        configurable: true,
        writable: true,
        value: key === 'window' ? window : window[key],
      });
    }
    Object.defineProperty(globalThis, 'Worker', { configurable: true, writable: true, value: TestWorker });
    window.URL.createObjectURL = (blob) => {
      exported = blob;
      return 'blob:astra-test';
    };
    window.URL.revokeObjectURL = () => {};
    window.HTMLAnchorElement.prototype.click = () => {
      downloads++;
    };
    window.confirm = () => true;
    const { mountAssistant } = await import('../src/views/assistant.ts');
    const root = window.document.createElement('main');
    window.document.body.append(root);
    const dispose = mountAssistant(root);
    assert.match(root.textContent, /操作指南/);
    const body = root.querySelector('[data-section="0"][data-field="body"]');
    body.value = '观察程序如何输出结果。';
    body.dispatchEvent(new window.Event('input', { bubbles: true }));
    assert.match(root.querySelector('.studio-preview-body').textContent, /观察程序如何输出结果/);
    root.querySelector('[data-studio-action="add-example"]').click();
    assert.match(root.querySelector('[data-example="0"][data-field="code"]').value, /Hello, Astra!/);
    root.querySelector('[data-studio-action="run"]').click();
    await new Promise((resolve) => setTimeout(resolve, 30));
    assert.match(root.querySelector('[data-run-status="0"]').textContent, /输出与预期一致/);
    assert.equal(request.language, 'c');
    assert.match(request.code, /Hello, Astra!/);
    const exampleTitle = root.querySelector('[data-example="0"][data-field="title"]');
    exampleTitle.value = '输出一条欢迎语';
    exampleTitle.dispatchEvent(new window.Event('input', { bubbles: true }));
    assert.match(root.querySelector('[data-run-status="0"]').textContent, /输出与预期一致/);
    const expected = root.querySelector('[data-example="0"][data-field="expectedOutput"]');
    expected.value = 'Another output';
    expected.dispatchEvent(new window.Event('input', { bubbles: true }));
    assert.match(root.querySelector('[data-run-status="0"]').textContent, /重新试运行/);
    assert.equal(root.querySelector('[data-run-output="0"]').hidden, true);
    root.querySelector('[data-studio-action="run"]').click();
    await new Promise((resolve) => setTimeout(resolve, 30));
    assert.match(root.querySelector('[data-run-status="0"]').textContent, /输出与预期不同/);
    assert.match(root.querySelector('[data-run-output="0"]').textContent, /Hello, Astra!/);
    root.querySelector('[data-studio-action="export"]').click();
    assert.equal(downloads, 1);
    const json = await exported.text();
    const pack = JSON.parse(json);
    assert.equal(pack.lessons[0].sections[0].body, '观察程序如何输出结果。');
    assert.equal(pack.lessons[0].examples.length, 1);
    const file = new window.File([json], 'teaching.json', { type: 'application/json' });
    const transfer = new window.DataTransfer();
    transfer.items.add(file);
    const chooser = root.querySelector('[data-file-import]');
    chooser.files = transfer.files;
    chooser.dispatchEvent(new window.Event('change', { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 30));
    assert.match(root.querySelector('.studio-message').textContent, /已导入 1 门课程/);
    assert.equal(root.querySelector('[data-section="0"][data-field="body"]').value, '观察程序如何输出结果。');
    dispose();
  } finally {
    await window.happyDOM.close();
    for (const key of globals) {
      const descriptor = previous.get(key);
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
});
