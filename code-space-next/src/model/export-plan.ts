export const maxGifFrames = 120;

export function wholeTraceRange(total: number) {
  const end = Math.max(1, total);
  return { start: 1, end, interval: Math.max(1, Math.ceil((end - 1) / (maxGifFrames - 1))) };
}

export function frameIndices(total: number, start: number, end: number, interval: number): number[] {
  if (
    ![total, start, end, interval].every(Number.isInteger) ||
    total < 1 ||
    start < 1 ||
    end > total ||
    start > end ||
    interval < 1
  )
    throw new Error('请选择有效的步骤范围和正整数间隔。');
  const frames: number[] = [];
  for (let index = start; index <= end; index += interval) {
    frames.push(index - 1);
    if (frames.length > maxGifFrames)
      throw new Error(`单个 GIF 最多 ${maxGifFrames} 帧，请缩小范围或增大间隔。`);
  }
  if (frames.at(-1) !== end - 1) frames.push(end - 1);
  if (frames.length > maxGifFrames)
    throw new Error(`单个 GIF 最多 ${maxGifFrames} 帧，请缩小范围或增大间隔。`);
  return frames;
}

export function fitExportSize(width: number, height: number, format: 'png' | 'gif' = 'gif') {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0)
    throw new Error('无法获取导出区域尺寸。');
  const scale =
    format === 'png' ? Math.min(2, 2400 / width, 1600 / height) : Math.min(1, 1400 / width, 1000 / height);
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}
