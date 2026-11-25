import test from 'node:test';
import assert from 'node:assert/strict';
import { decompressFrames, parseGIF } from 'gifuct-js';
import { frameIndices, fitExportSize, wholeTraceRange } from '../src/model/export-plan.ts';
import { GifSequenceEncoder } from '../src/export/gif-encoder.ts';
import { GifWorker } from '../src/export/capture.ts';

test('按用户选择的区间和间隔导出，包括区间最后一步', () => {
  assert.deepEqual(frameIndices(10, 2, 8, 2), [1, 3, 5, 7]);
  assert.deepEqual(frameIndices(10, 1, 8, 3), [0, 3, 6, 7]);
  assert.throws(() => frameIndices(5, 4, 2, 1), /范围/);
  assert.throws(() => frameIndices(121, 1, 121, 1), /120/);
});

test('长轨迹默认覆盖第一步和最后一步，并且不超过 GIF 帧上限', () => {
  for (const total of [1, 119, 120, 121, 238, 239, 240, 2500]) {
    const { start, end, interval } = wholeTraceRange(total);
    const indices = frameIndices(total, start, end, interval);
    assert.equal(indices[0], 0);
    assert.equal(indices.at(-1), total - 1);
    assert.ok(indices.length <= 120);
    if (total <= 120) assert.equal(indices.length, total);
    else assert.throws(() => frameIndices(total, start, end, interval - 1), /120/);
  }
});

test('图像按容器比例缩小，不改变宽高比', () => {
  assert.deepEqual(fitExportSize(800, 500), { width: 800, height: 500 });
  assert.deepEqual(fitExportSize(2800, 1400), { width: 1400, height: 700 });
  assert.deepEqual(fitExportSize(800, 500, 'png'), { width: 1600, height: 1000 });
  assert.deepEqual(fitExportSize(1800, 1800, 'png'), { width: 1600, height: 1600 });
  assert.throws(() => fitExportSize(0, 100), /尺寸/);
});

test('实际 GIF 文件可由独立解码器读取，帧次序和时间正确', () => {
  const red = Uint8ClampedArray.from([255, 0, 0, 255, 255, 0, 0, 255, 255, 0, 0, 255, 255, 0, 0, 255]);
  const blue = Uint8ClampedArray.from([0, 0, 255, 255, 0, 0, 255, 255, 0, 0, 255, 255, 0, 0, 255, 255]);
  const encoder = new GifSequenceEncoder(2, 2, 500);
  encoder.add(red);
  encoder.add(blue);
  const bytes = encoder.finish();
  const frames = decompressFrames(
    parseGIF(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)),
    true
  );
  assert.equal(frames.length, 2);
  assert.deepEqual([...frames[0].patch.slice(0, 4)], [255, 0, 0, 255]);
  assert.deepEqual([...frames[1].patch.slice(0, 4)], [0, 0, 255, 255]);
  assert.equal(frames[0].delay, 500);
  assert.equal(frames[1].delay, 500);
});

test('取消导出会结束编码工作线程并停止等待', async () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'Worker');
  let worker;
  class WaitingWorker {
    constructor() {
      worker = this;
    }
    postMessage() {}
    terminate() {
      this.terminated = true;
    }
  }
  Object.defineProperty(globalThis, 'Worker', { configurable: true, writable: true, value: WaitingWorker });
  try {
    const encoder = new GifWorker();
    const controller = new AbortController();
    const result = encoder.start(2, 2, 500, controller.signal);
    controller.abort();
    await assert.rejects(result, { name: 'AbortError' });
    assert.equal(worker.terminated, true);
  } finally {
    if (previous) Object.defineProperty(globalThis, 'Worker', previous);
    else delete globalThis.Worker;
  }
});
