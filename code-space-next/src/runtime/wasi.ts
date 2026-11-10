import {
  WASI,
  WASIProcExit,
  File,
  OpenFile,
  ConsoleStdout,
  PreopenDirectory,
  Directory,
} from '@bjorn3/browser_wasi_shim';
export interface WasiOptions {
  input: string;
  files?: Record<string, string>;
  imports?: WebAssembly.Imports;
  ready?: (memory: WebAssembly.Memory) => void;
  stdout: (bytes: Uint8Array) => void;
  stderr: (bytes: Uint8Array) => void;
}
export async function executeWasi(
  bytes: Uint8Array,
  options: WasiOptions
): Promise<{ exit: number; files: Record<string, string> }> {
  const contents = new Map<string, File | Directory>();
  for (const [name, text] of Object.entries(options.files || {})) {
    const parts = name.replaceAll('\\', '/').split('/');
    if (parts.some((p) => !p || p === '..') || name.startsWith('/'))
      throw new Error('虚拟文件路径必须位于当前实验目录。');
    let parent = contents;
    for (const part of parts.slice(0, -1)) {
      let dir = parent.get(part);
      if (!dir) {
        dir = new Directory(new Map());
        parent.set(part, dir);
      }
      if (!(dir instanceof Directory)) throw new Error('虚拟文件路径冲突。');
      parent = dir.contents as Map<string, File | Directory>;
    }
    parent.set(parts.at(-1)!, new File(new TextEncoder().encode(text)));
  }
  const wasi = new WASI(
    ['program'],
    ['PWD=/'],
    [
      new OpenFile(new File(new TextEncoder().encode(options.input))),
      new ConsoleStdout(options.stdout),
      new ConsoleStdout(options.stderr),
      new PreopenDirectory('/', contents),
    ]
  );
  const module = await WebAssembly.compile(bytes as Uint8Array<ArrayBuffer>),
    instance = await WebAssembly.instantiate(module, {
      ...options.imports,
      wasi_snapshot_preview1: wasi.wasiImport,
    });
  const memory = instance.exports.memory;
  if (!(memory instanceof WebAssembly.Memory)) throw new Error('程序未导出内存。');
  options.ready?.(memory);
  let exit = 0;
  try {
    exit = wasi.start(instance as Parameters<WASI['start']>[0]);
  } catch (error) {
    if (error instanceof WASIProcExit) exit = error.code;
    else throw error;
  }
  const files: Record<string, string> = {};
  function collect(entries: Map<string, File | Directory>, prefix = '') {
    for (const [name, file] of entries) {
      if (Object.keys(files).length >= 16) return;
      if (file instanceof File && file.data.length <= 32000)
        files[prefix + name] = new TextDecoder().decode(file.data);
      else if (file instanceof Directory)
        collect(file.contents as Map<string, File | Directory>, prefix + name + '/');
    }
  }
  collect(contents);
  return { exit, files };
}
