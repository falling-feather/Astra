import type { TraceResult } from '../types.ts';
type PythonRunner = (
  code: string,
  input: string,
  maxFrames: number,
  push: (frame: string) => void,
  files: string
) => string;
interface PythonRuntime {
  globals: { set: (name: string, value: unknown) => void };
  runPythonAsync: (code: string) => Promise<unknown>;
}
let ready:
  | Promise<
      (code: string, input: string, maxFrames: number, push: (frame: string) => void, files: string) => string
    >
  | undefined;
async function initialize(base: string, progress: (message: string) => void): Promise<PythonRunner> {
  progress('正在准备 CPython 浏览器运行环境，首次按需加载。');
  const url = new URL('python/pyodide.mjs', base).href;
  const { loadPyodide } = (await import(/* @vite-ignore */ url)) as {
    loadPyodide: (options: { indexURL: string }) => Promise<PythonRuntime>;
  };
  const python = await loadPyodide({ indexURL: new URL('python/', base).href });
  const response = await fetch(new URL('python-tracer.py', base));
  if (!response.ok) throw new Error('Python 追踪组件未能载入。');
  python.globals.set('_astra_helper_source', await response.text());
  await python.runPythonAsync(
    'import types\n_astra_runtime=types.ModuleType("_astra_runtime")\nexec(compile(_astra_helper_source,"<astra-runtime>","exec"),_astra_runtime.__dict__)\ndel _astra_helper_source'
  );
  const runner = await python.runPythonAsync('_astra_runtime.trace_json');
  if (typeof runner !== 'function') throw new Error('Python 追踪入口不是可调用对象。');
  return runner as PythonRunner;
}
self.onmessage = async ({ data }) => {
  const progress = (message: string) => self.postMessage({ type: 'progress', message });
  try {
    const run = await (ready ||= initialize(data.runtimeBase, progress));
    self.postMessage({
      type: 'progress',
      phase: 'execute',
      message: '正在 CPython 中运行并采集对象与调用状态…',
    });
    const result = JSON.parse(
      run(
        data.code,
        data.input || '',
        data.maxFrames || 1800,
        (frame) => self.postMessage({ type: 'frame', frame: JSON.parse(frame) }),
        JSON.stringify(data.files || {})
      )
    ) as TraceResult;
    if (!result.error) delete result.error;
    self.postMessage({ type: 'result', result });
  } catch (error) {
    self.postMessage({
      type: 'result',
      fatal: true,
      result: { frames: [], stdout: '', error: String(error), elapsed: 0 },
    });
  }
};
