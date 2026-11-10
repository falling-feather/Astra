export interface CompilerTree {
  [name: string]: CompilerTree | string | Uint8Array;
}
export type Compile = (
  args: string[],
  files: CompilerTree,
  options: {
    stderr: (bytes: Uint8Array | null) => void;
    stdout?: (bytes: Uint8Array | null) => void;
    fetchProgress?: (event: { totalLength: number; doneLength: number }) => void;
  }
) => Promise<CompilerTree | undefined>;
let compiler: Promise<{ runClang: Compile }> | undefined;
export function loadCompiler(
  base: string,
  progress: (message: string) => void = () => {}
): Promise<{ runClang: Compile }> {
  if (compiler) return compiler;
  const url = new URL('cpp-toolchain/bundle.js', base).href;
  const request = (async () => {
    if (import.meta.env?.VITE_ASTRA_BROWSER_ASSETS) {
      // The override is confined to this C/C++ Worker and only intercepts compiler asset URLs.
      globalThis.fetch = await prepareCompilerParts(base, import.meta.env.VITE_ASTRA_CLANG_VERSION, progress);
    }
    return import(/* @vite-ignore */ url) as Promise<{ runClang: Compile }>;
  })();
  compiler = request;
  request.catch(() => {
    if (compiler === request) compiler = undefined;
  });
  return request;
}
import { prepareCompilerParts } from './compiler-parts.ts';
