declare module 'gifenc' {
  type Color = number[];
  interface Encoder {
    writeFrame(
      index: Uint8Array,
      width: number,
      height: number,
      options: { palette: Color[]; delay: number; repeat: number }
    ): void;
    finish(): void;
    bytes(): Uint8Array;
  }
  export function GIFEncoder(): Encoder;
  export function quantize(data: Uint8Array | Uint8ClampedArray, colors: number): Color[];
  export function applyPalette(data: Uint8Array | Uint8ClampedArray, palette: Color[]): Uint8Array;
  const api: { GIFEncoder: typeof GIFEncoder; quantize: typeof quantize; applyPalette: typeof applyPalette };
  export default api;
}
