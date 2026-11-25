import { fitExportSize } from '../model/export-plan.ts';

export interface CaptureSize {
  sourceWidth: number;
  sourceHeight: number;
  width: number;
  height: number;
}

export function captureSize(element: HTMLElement, format: 'png' | 'gif'): CaptureSize {
  const bounds = element.getBoundingClientRect();
  const sourceWidth = Math.round(bounds.width),
    sourceHeight = Math.round(bounds.height);
  return { sourceWidth, sourceHeight, ...fitExportSize(sourceWidth, sourceHeight, format) };
}

export async function captureCanvas(element: HTMLElement, size: CaptureSize, signal: AbortSignal) {
  signal.throwIfAborted();
  const { toCanvas } = await import('html-to-image');
  signal.throwIfAborted();
  const canvas = await toCanvas(element, {
    width: size.sourceWidth,
    height: size.sourceHeight,
    canvasWidth: size.width,
    canvasHeight: size.height,
    pixelRatio: 1,
    skipFonts: true,
    backgroundColor: '#09121f',
  });
  signal.throwIfAborted();
  return canvas;
}

export async function pngBlob(canvas: HTMLCanvasElement, signal: AbortSignal): Promise<Blob> {
  signal.throwIfAborted();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  signal.throwIfAborted();
  if (!blob) throw new Error('浏览器未能生成图片。');
  return blob;
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export class GifWorker {
  private readonly worker = new Worker(new URL('./gif.worker.ts', import.meta.url), { type: 'module' });
  private request(
    message: unknown,
    transfer: Transferable[],
    signal: AbortSignal
  ): Promise<Record<string, unknown>> {
    signal.throwIfAborted();
    return new Promise((resolve, reject) => {
      const finish = () => {
        clearTimeout(timeout);
        signal.removeEventListener('abort', abort);
        this.worker.onmessage = null;
        this.worker.onerror = null;
      };
      const abort = () => {
        finish();
        this.close();
        reject(signal.reason || new DOMException('已取消', 'AbortError'));
      };
      const timeout = setTimeout(() => {
        finish();
        this.close();
        reject(new Error('GIF 编码超时。'));
      }, 60000);
      signal.addEventListener('abort', abort, { once: true });
      this.worker.onmessage = ({ data }) => {
        finish();
        if (data?.type === 'error') reject(new Error(data.message || 'GIF 编码失败。'));
        else resolve(data);
      };
      this.worker.onerror = () => {
        finish();
        reject(new Error('GIF 编码组件无法加载。'));
      };
      try {
        this.worker.postMessage(message, transfer);
      } catch (error) {
        finish();
        reject(error);
      }
    });
  }
  async start(width: number, height: number, delay: number, signal: AbortSignal) {
    await this.request({ type: 'start', width, height, delay }, [], signal);
  }
  async add(pixels: Uint8ClampedArray<ArrayBuffer>, signal: AbortSignal) {
    await this.request({ type: 'frame', pixels: pixels.buffer }, [pixels.buffer], signal);
  }
  async finish(signal: AbortSignal): Promise<Blob> {
    const result = await this.request({ type: 'finish' }, [], signal);
    if (!(result.bytes instanceof ArrayBuffer)) throw new Error('GIF 编码结果无效。');
    return new Blob([result.bytes], { type: 'image/gif' });
  }
  close() {
    this.worker.terminate();
  }
}
