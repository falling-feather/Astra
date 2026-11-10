import { executeCpp, traceCpp } from './cpp-runner.ts';
import { loadCompiler } from './clang.ts';
import { compileRemotely } from './remote-compiler.ts';
import type { TraceFrame } from '../types.ts';
import { findPrecompiledProgram } from './precompiled.ts';

let compilerReady = false;
self.onmessage = async ({ data }) => {
  const progress = (message: string, executing = false) =>
    self.postMessage({ type: 'progress', message, phase: executing ? 'execute' : 'prepare' });
  try {
    const onFrame = (frame: TraceFrame) => self.postMessage({ type: 'frame', frame });
    let result;
    if (data.compileUrl) {
      result = await traceCpp(
        data,
        () => compileRemotely(data.compileUrl, 'cpp', data.code, progress),
        progress,
        onFrame
      );
    } else {
      progress('正在准备 C++17 程序…');
      const program = import.meta.env?.VITE_ASTRA_BROWSER_ASSETS
        ? await findPrecompiledProgram(data.runtimeBase, 'cpp', data.code, data.maxFrames)
        : undefined;
      if (program) {
        result = await traceCpp(data, async () => program, progress, onFrame);
      } else {
        progress(compilerReady ? '正在使用已准备的 C++ 编译组件。' : '正在准备完整 C++ 编译环境…');
        const compiler = await loadCompiler(data.runtimeBase, progress);
        compilerReady = true;
        result = await executeCpp(data, compiler.runClang, progress, onFrame);
      }
    }
    self.postMessage({ type: 'result', result });
  } catch (error) {
    self.postMessage({
      type: 'result',
      fatal: true,
      result: { frames: [], stdout: '', error: String(error), elapsed: 0 },
    });
  }
};
