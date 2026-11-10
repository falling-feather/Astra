import { executeWasi } from './wasi.ts';
import type { Compile } from './clang.ts';
export type { Compile } from './clang.ts';
import { standardHeader, traceHeader } from './cpp-support.ts';
import type { TraceFrame, TraceResult } from '../types.ts';

export interface CppRequest {
  code: string;
  prepared: string;
  input: string;
  maxFrames?: number;
  files?: Record<string, string>;
}
export async function compileCpp(
  request: Pick<CppRequest, 'code' | 'prepared' | 'maxFrames'>,
  compile: Compile,
  progress: (message: string) => void = () => {}
): Promise<Uint8Array> {
  const diagnostics: string[] = [];
  const limit = Math.min(request.maxFrames || 1800, 2500);
  try {
    progress('正在编译 C++17 程序。');
    const files = await compile(
      [
        'clang++',
        '-std=gnu++17',
        '-O0',
        '-fno-exceptions',
        `-DASTRA_MAX_FRAMES=${limit}`,
        '-I.',
        'main.cpp',
        '-Wl,--max-memory=268435456',
        '-o',
        'program.wasm',
      ],
      { 'main.cpp': request.prepared, 'astra-trace.hpp': traceHeader, bits: { 'stdc++.h': standardHeader } },
      {
        stderr: (bytes) => {
          if (bytes) diagnostics.push(new TextDecoder().decode(bytes));
        },
        fetchProgress: (e) =>
          progress(
            `正在加载 C++ 编译组件：${Math.round(e.doneLength / 1048576)} / ${Math.round(e.totalLength / 1048576)} MB`
          ),
      }
    );
    const wasm = files?.['program.wasm'];
    if (!(wasm instanceof Uint8Array)) throw new Error(diagnostics.join('') || '编译器没有生成可执行程序。');
    return wasm;
  } catch (error) {
    if (!diagnostics.length) throw error;
    const originalDiagnostics: string[] = [];
    let message = diagnostics.join('');
    try {
      const original = await compile(
        ['clang++', '-std=gnu++17', '-fno-exceptions', '-I.', 'main.cpp', '-o', 'original.wasm'],
        { 'main.cpp': request.code, bits: { 'stdc++.h': standardHeader } },
        {
          stderr: (bytes) => {
            if (bytes) originalDiagnostics.push(new TextDecoder().decode(bytes));
          },
        }
      );
      if (original?.['original.wasm'] instanceof Uint8Array) {
        message = '原始程序可以编译，但当前追踪探针还不能处理这段用法。\n' + message;
      }
    } catch {
      message = originalDiagnostics.join('') || message;
    }
    throw new Error(message.slice(0, 14000));
  }
}

export function executeCpp(
  request: CppRequest,
  compile: Compile,
  progress: (message: string, executing?: boolean) => void = () => {},
  onFrame: (frame: TraceFrame) => void = () => {}
): Promise<TraceResult> {
  return traceCpp(request, () => compileCpp(request, compile, progress), progress, onFrame);
}

export async function traceCpp(
  request: Omit<CppRequest, 'prepared'>,
  prepare: () => Promise<Uint8Array>,
  progress: (message: string, executing?: boolean) => void = () => {},
  onFrame: (frame: TraceFrame) => void = () => {}
): Promise<TraceResult> {
  const started = performance.now(),
    frames: TraceFrame[] = [],
    lines = request.code.split('\n'),
    limit = Math.min(request.maxFrames || 1800, 2500);
  let stdout = '',
    stderr = '',
    pending = '',
    last: TraceFrame | undefined;
  const stdoutDecoder = new TextDecoder(),
    stderrDecoder = new TextDecoder();
  function readTrace(line: string, newline = true) {
    const prefix = '\x1eASTRA_TRACE:';
    const marker = line.indexOf(prefix);
    if (marker < 0) {
      stderr += line + (newline ? '\n' : '');
      return;
    }
    stderr += line.slice(0, marker);
    const record = JSON.parse(line.slice(marker + prefix.length));
    const frame: TraceFrame = {
      ...record,
      id: frames.length,
      line: Math.max(1, Math.min(lines.length, record.line)),
      column: 0,
      source: (lines[record.line - 1] || '').trim(),
      stdout,
      stderr,
    };
    frames.push(frame);
    last = frame;
    onFrame(frame);
  }
  try {
    const wasm = await prepare();
    progress('正在运行 C++ 程序并采集实际状态。', true);
    const execution = await executeWasi(wasm, {
      input: request.input,
      files: request.files,
      stdout: (bytes) => {
        stdout += stdoutDecoder.decode(bytes, { stream: true });
        if (stdout.length > 32000) throw new Error('标准输出达到 32000 字符上限。');
      },
      stderr: (bytes) => {
        pending += stderrDecoder.decode(bytes, { stream: true });
        let end;
        while ((end = pending.indexOf('\n')) >= 0) {
          readTrace(pending.slice(0, end));
          pending = pending.slice(end + 1);
        }
        if (pending.length > 1000000) throw new Error('单步数据过大，请缩小数组或对象。');
      },
    });
    const exit = execution.exit;
    stdout += stdoutDecoder.decode();
    pending += stderrDecoder.decode();
    if (pending) readTrace(pending, false);
    if (exit === 77) throw new Error(`达到 ${limit} 个可视化步骤上限，请缩小输入或检查循环条件。`);
    if (exit !== 0) throw new Error(`程序以状态码 ${exit} 退出。`);
    if (last && frames.length < limit) {
      const end: TraceFrame = { ...last, id: frames.length, phase: 'end', kind: 'end', stdout };
      frames.push(end);
      onFrame(end);
    }
    return {
      frames,
      stdout,
      files: execution.files,
      ...(stderr ? { stderr } : {}),
      elapsed: Math.round(performance.now() - started),
    };
  } catch (error) {
    stdout += stdoutDecoder.decode();
    pending += stderrDecoder.decode();
    if (pending) {
      const marker = pending.indexOf('\x1eASTRA_TRACE:');
      stderr += marker < 0 ? pending : pending.slice(0, marker);
      pending = '';
    }
    return {
      frames,
      stdout,
      ...(stderr ? { stderr } : {}),
      error: (error instanceof Error ? error.message : String(error)).slice(0, 14000),
      elapsed: Math.round(performance.now() - started),
    };
  }
}
