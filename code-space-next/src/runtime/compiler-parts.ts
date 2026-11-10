interface CompilerPart {
  url: string;
  bytes: number;
  compressedBytes: number;
}

interface CompilerFile {
  bytes: number;
  type: string;
  parts: CompilerPart[];
}

interface CompilerManifest {
  version: string;
  files: Record<string, CompilerFile>;
}

async function decodePart(response: Response, part: CompilerPart): Promise<Uint8Array<ArrayBuffer>> {
  if (!response.body) throw new Error('编译器分片为空。');
  const body = response.body.pipeThrough(new DecompressionStream('gzip'));
  const bytes = new Uint8Array(await new Response(body).arrayBuffer());
  if (bytes.byteLength !== part.bytes) throw new Error('编译器分片长度不正确。');
  return bytes;
}

async function downloadPart(
  url: string,
  part: CompilerPart,
  networkFetch: typeof fetch,
  signal: AbortSignal,
  received: (bytes: number) => void
): Promise<Uint8Array<ArrayBuffer>> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal.addEventListener('abort', abort, { once: true });
  let idle = setTimeout(abort, 30000);
  try {
    if (signal.aborted) throw new Error('分片下载已停止。');
    const response = await networkFetch(url, { signal: controller.signal, cache: 'force-cache' });
    if (!response.ok || !response.body) throw new Error(`分片请求失败（HTTP ${response.status}）。`);
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const item = await reader.read();
      if (item.done) break;
      clearTimeout(idle);
      idle = setTimeout(abort, 30000);
      size += item.value.byteLength;
      if (size > part.compressedBytes) throw new Error('分片传输长度超出清单。');
      chunks.push(item.value);
      received(size);
    }
    if (size !== part.compressedBytes) throw new Error('分片下载未完成。');
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return bytes;
  } finally {
    controller.abort();
    clearTimeout(idle);
    signal.removeEventListener('abort', abort);
  }
}

export async function prepareCompilerParts(
  base: string,
  version: string,
  progress: (message: string) => void,
  networkFetch: typeof fetch = globalThis.fetch.bind(globalThis)
): Promise<typeof fetch> {
  const root = new URL('cpp-toolchain/', base);
  const response = await networkFetch(new URL('parts.json', root), { cache: 'no-cache' });
  if (!response.ok) throw new Error('编译器分片清单未能载入，请刷新页面后重试。');
  const manifest = (await response.json()) as CompilerManifest;
  if (manifest.version !== version) throw new Error('编译环境已更新，请刷新页面后重试。');
  const parts = new Map<string, CompilerPart>();
  for (const file of Object.values(manifest.files)) {
    for (const part of file.parts) parts.set(new URL(part.url, root).href, part);
  }
  const memory = new Map<string, Uint8Array<ArrayBuffer>>();
  let cache: Cache | undefined;
  let canWrite = true;
  try {
    if (globalThis.caches) cache = await caches.open('astra-clang-parts-v1');
  } catch (error) {
    console.warn('编译器分片缓存无法打开', error);
  }
  if (!cache) progress('浏览器暂存不可用，编译器分片将保留到本次页面关闭。');
  const completed = new Set<string>();
  let lastReport = 0;
  function report(receiving = '') {
    const now = performance.now();
    if (receiving && now - lastReport < 350) return;
    lastReport = now;
    progress(`准备 C/C++ 编译环境：${completed.size} / ${parts.size} 片已就绪${receiving}`);
  }

  const download = new AbortController();
  async function loadPart(url: string, part: CompilerPart): Promise<Uint8Array<ArrayBuffer>> {
    const temporary = memory.get(url);
    if (temporary) return decodePart(new Response(temporary), part);
    if (cache) {
      const stored = await cache.match(url);
      if (stored) {
        try {
          return await decodePart(stored, part);
        } catch (error) {
          console.warn('正在替换无效的编译器分片', error);
          await cache.delete(url);
        }
      }
    }
    let failure: unknown;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      if (download.signal.aborted) throw new Error('分片下载已停止。');
      try {
        const encoded = await downloadPart(url, part, networkFetch, download.signal, (size) =>
          report(`，当前分片已接收 ${Math.round(size / 1024)} KiB`)
        );
        const bytes = await decodePart(new Response(encoded), part);
        if (cache && canWrite) {
          try {
            await cache.put(url, new Response(encoded));
          } catch (error) {
            canWrite = false;
            console.warn('编译器分片缓存无法继续写入', error);
            memory.set(url, encoded);
          }
        } else memory.set(url, encoded);
        return bytes;
      } catch (error) {
        failure = error;
      }
    }
    throw failure;
  }

  const pending = [...parts];
  let cursor = 0;
  report();
  const workers = Array.from({ length: Math.min(3, pending.length) }, async () => {
    try {
      while (cursor < pending.length) {
        const [url, part] = pending[cursor++];
        await loadPart(url, part);
        completed.add(url);
        report();
      }
    } catch (error) {
      download.abort();
      throw error;
    }
  });
  const results = await Promise.allSettled(workers);
  const failed = results.find((result) => result.status === 'rejected');
  if (failed) {
    throw new Error(
      `编译器分片未能下载完成，已有 ${completed.size} / ${parts.size} 片就绪。再次运行可复用已保存的分片。`
    );
  }
  report();

  return async (input, init) => {
    const url = input instanceof Request ? new URL(input.url) : new URL(String(input), root);
    const name =
      url.origin === root.origin && url.pathname.startsWith(root.pathname)
        ? url.pathname.slice(root.pathname.length)
        : '';
    const file = manifest.files[name];
    if (!file) return networkFetch(input, init);
    let index = 0;
    const stream = new ReadableStream<Uint8Array>({
      async pull(controller) {
        try {
          if (index >= file.parts.length) {
            controller.close();
            return;
          }
          const part = file.parts[index++];
          controller.enqueue(await loadPart(new URL(part.url, root).href, part));
        } catch (error) {
          controller.error(error);
        }
      },
    });
    return new Response(stream, {
      headers: { 'Content-Type': file.type, 'Content-Length': String(file.bytes) },
    });
  };
}
