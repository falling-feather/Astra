import * as module from 'gifenc';

const gifenc = (module as { GIFEncoder?: typeof module.GIFEncoder }).GIFEncoder ? module : module.default;

export class GifSequenceEncoder {
  private readonly encoder = gifenc.GIFEncoder();
  private readonly width: number;
  private readonly height: number;
  private readonly delay: number;
  private count = 0;
  private finished = false;
  constructor(width: number, height: number, delay: number) {
    if (
      !Number.isInteger(width) ||
      !Number.isInteger(height) ||
      width < 1 ||
      height < 1 ||
      width > 65535 ||
      height > 65535
    )
      throw new Error('GIF 图像尺寸无效。');
    if (!Number.isFinite(delay) || delay < 10 || delay > 60000) throw new Error('GIF 步骤时长无效。');
    this.width = width;
    this.height = height;
    this.delay = delay;
  }
  add(rgba: Uint8Array | Uint8ClampedArray) {
    if (this.finished || rgba.length !== this.width * this.height * 4)
      throw new Error('GIF 图像帧尺寸不一致。');
    const palette = gifenc.quantize(rgba, 256);
    const indices = gifenc.applyPalette(rgba, palette);
    this.encoder.writeFrame(indices, this.width, this.height, { palette, delay: this.delay, repeat: 0 });
    this.count++;
  }
  finish(): Uint8Array {
    if (this.finished || !this.count) throw new Error('GIF 没有可导出的帧。');
    this.finished = true;
    this.encoder.finish();
    return this.encoder.bytes();
  }
}
