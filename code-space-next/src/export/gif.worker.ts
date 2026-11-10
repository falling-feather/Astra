import { GifSequenceEncoder } from './gif-encoder.ts';

type Message =
  | { type: 'start'; width: number; height: number; delay: number }
  | { type: 'frame'; pixels: ArrayBuffer }
  | { type: 'finish' };

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<Message>) => void) | null;
  postMessage: (message: unknown, transfer?: Transferable[]) => void;
};
let encoder: GifSequenceEncoder | undefined;
scope.onmessage = ({ data }) => {
  try {
    if (data.type === 'start') {
      encoder = new GifSequenceEncoder(data.width, data.height, data.delay);
      scope.postMessage({ type: 'ready' });
    } else if (data.type === 'frame') {
      if (!encoder) throw new Error('GIF 编码尚未准备。');
      encoder.add(new Uint8ClampedArray(data.pixels));
      scope.postMessage({ type: 'frame' });
    } else {
      if (!encoder) throw new Error('GIF 编码尚未准备。');
      const bytes = Uint8Array.from(encoder.finish());
      encoder = undefined;
      scope.postMessage({ type: 'done', bytes: bytes.buffer }, [bytes.buffer]);
    }
  } catch (error) {
    scope.postMessage({ type: 'error', message: error instanceof Error ? error.message : String(error) });
  }
};
