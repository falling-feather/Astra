import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { executeC } from '../../src/runtime/c-runner.ts';

const vendor = new URL('../../../codevis/vendor/', import.meta.url);
const files = {
  'acorn.js': 'js-interpreter/45d00b0c86e48cca1bb3af0f711bc4c0d626c359/acorn.js',
  'interpreter.js': 'js-interpreter/45d00b0c86e48cca1bb3af0f711bc4c0d626c359/interpreter.js',
};
let python, pythonRunner;
export async function trace(language, code, input = '', maxFrames = 1600) {
  if (language === 'c') {
    const { runClang } = await import('@yowasp/clang');
    return executeC({ language, code, input, maxFrames }, runClang);
  }
  if (language === 'python') {
    if (!python) {
      const { loadPyodide } = await import('pyodide');
      python = await loadPyodide();
      python.globals.set(
        'source_text',
        readFileSync(new URL('../../src/runtime/python-tracer.py', import.meta.url), 'utf8')
      );
      python.runPython(
        'import types\n_astra_tests=types.ModuleType("_astra_tests")\nexec(source_text,_astra_tests.__dict__)'
      );
      pythonRunner = python.runPython('_astra_tests.trace_json');
    }
    const result = JSON.parse(pythonRunner(code, input, maxFrames));
    if (!result.error) delete result.error;
    return result;
  }
  let result;
  const context = { console, setTimeout, clearTimeout, performance, TextEncoder, TextDecoder };
  context.self = context;
  context.postMessage = (value) => {
    result = JSON.parse(JSON.stringify(value));
  };
  const ctx = vm.createContext(context);
  context.importScripts = (...urls) => {
    for (const url of urls) {
      const name = new URL(url).pathname.split('/').pop();
      assert.ok(files[name], 'only audited local runtime files can be loaded');
      vm.runInContext(readFileSync(fileURLToPath(new URL(files[name], vendor)), 'utf8'), ctx);
    }
  };
  vm.runInContext(readFileSync(new URL('../../src/runtime/trace.worker.js', import.meta.url), 'utf8'), ctx);
  await context.onmessage({
    data: { language, code, input, runtimeBase: 'http://localhost/runtime/', maxFrames },
  });
  return result;
}
