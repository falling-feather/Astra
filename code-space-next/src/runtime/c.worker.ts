import { loadCompiler } from './clang.ts';
import { executeC, traceC } from './c-runner.ts';
import { compileRemotely } from './remote-compiler.ts';
import type { TraceFrame } from '../types.ts';
import { findPrecompiledProgram } from './precompiled.ts';
self.onmessage = async ({ data }) => {
  const progress = (message: string, executing = false) =>
    self.postMessage({ type: 'progress', message, phase: executing ? 'execute' : 'prepare' });
  try {
    const onFrame = (frame: TraceFrame) => self.postMessage({ type: 'frame', frame });
    let result;
    if (data.compileUrl) {
      result = await traceC(
        data,
        () => compileRemotely(data.compileUrl, 'c', data.code, progress),
        progress,
        onFrame
      );
    } else {
      progress('正在准备 C17 程序…');
      const program = import.meta.env?.VITE_ASTRA_BROWSER_ASSETS
        ? await findPrecompiledProgram(data.runtimeBase, 'c', data.code, data.maxFrames)
        : undefined;
      if (program) {
        result = await traceC(data, async () => program, progress, onFrame);
      } else {
        const compiler = await loadCompiler(data.runtimeBase, progress);
        result = await executeC(data, compiler.runClang, progress, onFrame);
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
