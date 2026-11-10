import { instrumentC, type CNode } from './c-instrument.ts';
import { CMemory } from './c-memory.ts';
import { cTraceHeader } from './c-support.ts';
import { executeWasi } from './wasi.ts';
import type { Compile } from './clang.ts';
import type { RunRequest, TraceFrame, TraceResult } from '../types.ts';
export async function compileC(
  code: string,
  compile: Compile,
  progress: (message: string) => void = () => {}
): Promise<Uint8Array> {
  const diagnostics: string[] = [];
  let dump = '';
  try {
    progress('正在分析 C17 程序的类型、作用域与内存访问…');
    await compile(
      ['clang', '-std=c17', '-Xclang', '-ast-dump=json', '-fsyntax-only', 'main.c'],
      { 'main.c': code },
      {
        stdout: (bytes) => {
          if (bytes) dump += new TextDecoder().decode(bytes);
        },
        stderr: (bytes) => {
          if (bytes) diagnostics.push(new TextDecoder().decode(bytes));
        },
        fetchProgress: (e) =>
          progress(
            `正在加载 C 编译组件：${Math.round(e.doneLength / 1048576)} / ${Math.round(e.totalLength / 1048576)} MiB`
          ),
      }
    );
    const prepared = instrumentC(code, JSON.parse(dump) as CNode);
    dump = '';
    diagnostics.length = 0;
    progress('正在编译 C17 内存观察探针…');
    const result = await compile(
      ['clang', '-std=c17', '-O0', '-I.', 'main.c', '-Wl,--max-memory=268435456', '-o', 'program.wasm'],
      { 'main.c': prepared, 'astra-c.h': cTraceHeader },
      {
        stderr: (bytes) => {
          if (bytes) diagnostics.push(new TextDecoder().decode(bytes));
        },
      }
    );
    const binary = result?.['program.wasm'];
    if (!(binary instanceof Uint8Array)) throw new Error('C 编译没有生成可执行文件。');
    return binary;
  } catch (error) {
    if (diagnostics.length) throw new Error(diagnostics.join('').slice(0, 18000));
    throw error;
  }
}

export function executeC(
  request: RunRequest & { maxFrames?: number },
  compile: Compile,
  progress: (message: string, executing?: boolean) => void = () => {},
  receive: (frame: TraceFrame) => void = () => {}
): Promise<TraceResult> {
  return traceC(request, () => compileC(request.code, compile, progress), progress, receive);
}

export async function traceC(
  request: RunRequest & { maxFrames?: number },
  prepare: () => Promise<Uint8Array>,
  progress: (message: string, executing?: boolean) => void = () => {},
  receive: (frame: TraceFrame) => void = () => {}
): Promise<TraceResult> {
  const start = performance.now();
  let stdout = '',
    stderr = '';
  const outDecoder = new TextDecoder(),
    errDecoder = new TextDecoder();
  const state = new CMemory(request.code, () => ({ stdout, stderr }), request.maxFrames || 1800, receive);
  try {
    const binary = await prepare();
    progress('正在执行 C 程序，采集真实地址与指针关系…', true);
    const execution = await executeWasi(binary, {
      input: request.input,
      files: request.files,
      imports: { astra: state.imports },
      ready: (memory) => state.attach(memory),
      stdout: (bytes) => {
        stdout += outDecoder.decode(bytes, { stream: true });
        if (stdout.length > 32000) throw new Error('标准输出达到 32000 字符上限。');
      },
      stderr: (bytes) => {
        stderr += errDecoder.decode(bytes, { stream: true });
        if (stderr.length > 32000) throw new Error('标准错误达到上限。');
      },
    });
    stdout += outDecoder.decode();
    stderr += errDecoder.decode();
    if (execution.exit !== 0) throw new Error(`C 程序以状态码 ${execution.exit} 退出。`);
    state.finish();
    return {
      frames: state.frames,
      stdout,
      stderr,
      files: execution.files,
      elapsed: Math.round(performance.now() - start),
    };
  } catch (error) {
    return {
      frames: state.frames,
      stdout,
      stderr,
      error: error instanceof Error ? error.message : String(error),
      elapsed: Math.round(performance.now() - start),
    };
  }
}
