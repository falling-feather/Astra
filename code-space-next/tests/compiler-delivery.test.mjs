import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { gzipSync } from 'node:zlib';
import { prepareCompilerParts } from '../src/runtime/compiler-parts.ts';
import { findPrecompiledProgram } from '../src/runtime/precompiled.ts';

const previousCaches = globalThis.caches;
afterEach(() => {
  globalThis.caches = previousCaches;
});

function memoryCache(records) {
  return {
    async match(key) {
      return records.get(String(key))?.clone();
    },
    async put(key, response) {
      records.set(String(key), new Response(await response.arrayBuffer()));
    },
    async delete(key) {
      return records.delete(String(key));
    },
  };
}

test('a failed compiler preparation keeps completed parts for the next attempt', async () => {
  const root = 'https://example.test/runtime/';
  const raw = [Uint8Array.of(1, 2, 3), Uint8Array.of(4, 5), Uint8Array.of(6, 7, 8, 9)];
  const encoded = raw.map((bytes) => gzipSync(bytes));
  const parts = raw.map((bytes, index) => ({
    url: `parts/${index}.bin`,
    bytes: bytes.length,
    compressedBytes: encoded[index].length,
  }));
  const manifest = {
    version: 'test',
    files: {
      'llvm.core.wasm': { bytes: 9, type: 'application/wasm', parts },
    },
  };
  const records = new Map();
  const hits = new Map();
  globalThis.caches = { open: async () => memoryCache(records) };
  let fail = true;
  const fetcher = async (input) => {
    const url = String(input);
    if (url.includes('parts.json')) return Response.json(manifest);
    const index = parts.findIndex((part) => url.endsWith(part.url));
    if (index < 0) return new Response('other');
    hits.set(index, (hits.get(index) || 0) + 1);
    if (index === 1 && fail) return new Response('unavailable', { status: 503 });
    return new Response(encoded[index]);
  };
  await assert.rejects(
    prepareCompilerParts(root, 'test', () => {}, fetcher),
    /分片/
  );
  assert.ok(records.has(new URL('cpp-toolchain/parts/0.bin', root).href));
  assert.ok(records.has(new URL('cpp-toolchain/parts/2.bin', root).href));
  fail = false;
  const cachedFetch = await prepareCompilerParts(root, 'test', () => {}, fetcher);
  const response = await cachedFetch(new URL('cpp-toolchain/llvm.core.wasm', root));
  assert.equal(response.headers.get('content-type'), 'application/wasm');
  assert.deepEqual(
    new Uint8Array(await response.arrayBuffer()),
    Uint8Array.from(raw.flatMap((bytes) => [...bytes]))
  );
  assert.equal(hits.get(0), 1);
  assert.equal(hits.get(2), 1);
  assert.equal((await cachedFetch('https://other.test/file')).status, 200);
});

test('corrupt cached compiler parts are replaced before they reach WebAssembly', async () => {
  const root = 'https://corrupt.test/runtime/';
  const bytes = Uint8Array.of(0, 97, 115, 109);
  const encoded = gzipSync(bytes);
  const key = new URL('cpp-toolchain/parts/fixed.bin', root).href;
  const records = new Map([[key, new Response('broken')]]);
  globalThis.caches = { open: async () => memoryCache(records) };
  let downloads = 0;
  const fetcher = async (input) => {
    if (String(input).includes('parts.json'))
      return Response.json({
        version: 'test',
        files: {
          'llvm.core.wasm': {
            bytes: 4,
            type: 'application/wasm',
            parts: [{ url: 'parts/fixed.bin', bytes: 4, compressedBytes: encoded.length }],
          },
        },
      });
    downloads += 1;
    return new Response(encoded);
  };
  const cachedFetch = await prepareCompilerParts(root, 'test', () => {}, fetcher);
  assert.deepEqual(
    new Uint8Array(await (await cachedFetch(new URL('cpp-toolchain/llvm.core.wasm', root))).arrayBuffer()),
    bytes
  );
  assert.equal(downloads, 1);
});

test('precompiled programs match the entire source and trace limit, while inputs remain independent', async () => {
  const root = 'https://precompiled.test/runtime/';
  const code = 'int main(void) { return 0; }';
  const program = Uint8Array.of(0, 97, 115, 109, 1, 0, 0, 0);
  let downloads = 0;
  const fetcher = async (input) => {
    if (String(input).endsWith('index.json'))
      return Response.json({
        programs: [{ language: 'cpp', code, maxFrames: 1800, file: 'test.wasm' }],
      });
    downloads += 1;
    return new Response(program, { headers: { 'Content-Type': 'application/wasm' } });
  };
  assert.equal(await findPrecompiledProgram(root, 'cpp', code + ' ', 1800, fetcher), undefined);
  assert.equal(await findPrecompiledProgram(root, 'cpp', code, 20, fetcher), undefined);
  assert.equal(downloads, 0);
  assert.deepEqual(await findPrecompiledProgram(root, 'cpp', code, 1800, fetcher), program);
});
