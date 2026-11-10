import type { RunRequest, TraceResult, TraceFrame } from '../types.ts';

const preparationTimeout = 180000;
const preparationTimeoutMessage = '编译组件准备或编译连续 180 秒没有进展，已停止。请检查网络后重试。';

export class RuntimeClient {
  private worker: Worker | null = null;
  private timeout: ReturnType<typeof setTimeout> | null = null;
  private stop: (() => void) | null = null;
  private generation = 0;
  private cached: { language: RunRequest['language']; worker: Worker } | null = null;

  cancel() {
    this.cancelActive();
    this.cached?.worker.terminate();
    this.cached = null;
  }
  cancelActive() {
    this.stop?.();
    this.generation++;
  }
  run(request: RunRequest, onProgress?: (message: string) => void): Promise<TraceResult> {
    this.cancelActive();
    const generation = this.generation;
    return new Promise((resolve) => {
      const started = performance.now(),
        frames: TraceFrame[] = [];
      let settled = false,
        executing = false;
      const compiled = request.language !== 'javascript';
      const finish = (result: TraceResult, keepWarm = false) => {
        if (settled || generation !== this.generation) return;
        settled = true;
        if (this.worker) {
          if (keepWarm && compiled) this.cached = { language: request.language, worker: this.worker };
          else this.worker.terminate();
        }
        this.worker = null;
        if (this.timeout) clearTimeout(this.timeout);
        this.timeout = null;
        this.stop = null;
        if (result.error && !result.frames.length && frames.length)
          result = {
            ...result,
            frames,
            stdout: result.stdout || frames.at(-1)?.stdout || '',
            stderr: result.stderr || frames.at(-1)?.stderr,
          };
        resolve(result);
      };
      const fail = (error: string) =>
        finish({
          frames,
          stdout: frames.at(-1)?.stdout || '',
          stderr: frames.at(-1)?.stderr,
          error,
          elapsed: Math.round(performance.now() - started),
        });
      const deadline = (milliseconds: number, message: string) => {
        if (this.timeout) clearTimeout(this.timeout);
        this.timeout = setTimeout(() => fail(message), milliseconds);
      };
      this.stop = () => fail('本次运行已停止。');
      deadline(
        compiled ? preparationTimeout : 8000,
        compiled ? preparationTimeoutMessage : '运行超过 8 秒，已停止。请检查输入或循环条件。'
      );
      void (async () => {
        let prepared: { code: string; className: string } | undefined;
        const compileEndpoint =
          request.language === 'c' || request.language === 'cpp'
            ? import.meta.env?.VITE_ASTRA_COMPILE_URL
            : undefined;
        if ((request.language === 'cpp' && !compileEndpoint) || request.language === 'java') {
          onProgress?.('正在分析语法，准备实际执行探针…');
          const { instrument } = await import('./instrument.ts');
          if (settled) return;
          prepared = instrument(request.language, request.code);
        }
        if (settled || generation !== this.generation) return;
        if (this.cached && this.cached.language !== request.language) {
          this.cached.worker.terminate();
          this.cached = null;
        }
        const worker =
          this.cached?.worker ||
          (request.language === 'c'
            ? new Worker(new URL('./c.worker.ts', import.meta.url), { type: 'module' })
            : request.language === 'python'
              ? new Worker(new URL('./python.worker.ts', import.meta.url), { type: 'module' })
              : request.language === 'cpp'
                ? new Worker(new URL('./cpp.worker.ts', import.meta.url), { type: 'module' })
                : request.language === 'java'
                  ? new Worker(new URL('./java.worker.js', import.meta.url))
                  : new Worker(new URL('./trace.worker.js', import.meta.url)));
        this.cached = null;
        this.worker = worker;
        worker.onmessage = ({ data }) => {
          if (settled || generation !== this.generation) return;
          if (data.type === 'progress') {
            onProgress?.(String(data.message));
            if (data.phase === 'execute' && !executing) {
              executing = true;
              deadline(8000, '程序执行超过 8 秒，已停止并保留已采集的步骤。');
            } else if (compiled && data.phase === 'prepare' && !executing) {
              deadline(preparationTimeout, preparationTimeoutMessage);
            }
            return;
          }
          if (data.type === 'frame') {
            frames.push(data.frame as TraceFrame);
            if (!executing) {
              executing = true;
              deadline(8000, '程序执行超过 8 秒，已停止并保留已采集的步骤。');
              onProgress?.('正在采集运行状态…');
            }
            return;
          }
          finish((data.type === 'result' ? data.result : data) as TraceResult, compiled && !data.fatal);
        };
        worker.onerror = () => {
          if (settled) {
            if (this.cached?.worker === worker) {
              worker.terminate();
              this.cached = null;
            }
            return;
          }
          fail('运行组件未能载入，请检查网络或刷新后重试。');
        };
        worker.postMessage({
          ...request,
          prepared: prepared?.code,
          className: prepared?.className,
          ...(compileEndpoint ? { compileUrl: new URL(compileEndpoint, window.location.href).href } : {}),
          runtimeBase: new URL(`${import.meta.env?.BASE_URL || './'}runtime/`, window.location.href).href,
          maxFrames: 1800,
        });
      })().catch((error) => fail(error instanceof Error ? error.message : String(error)));
    });
  }
}
