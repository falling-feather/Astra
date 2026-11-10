interface Program {
  language: 'c' | 'cpp';
  code: string;
  maxFrames: number;
  file: string;
}

let registry: { url: string; promise: Promise<{ programs: Program[] }> } | undefined;
const binaries = new Map<string, Promise<Uint8Array>>();

export async function findPrecompiledProgram(
  base: string,
  language: 'c' | 'cpp',
  code: string,
  maxFrames = 1800,
  networkFetch: typeof fetch = globalThis.fetch.bind(globalThis)
): Promise<Uint8Array | undefined> {
  const url = new URL('precompiled/index.json', base).href;
  if (registry?.url !== url) {
    const promise = networkFetch(url, { cache: 'no-cache' }).then(async (response) => {
      if (!response.ok) throw new Error('内置课例未能载入，请稍后重试。');
      return (await response.json()) as { programs: Program[] };
    });
    registry = { url, promise };
    promise.catch(() => {
      if (registry?.promise === promise) registry = undefined;
    });
  }
  const manifest = await registry.promise;
  const program = manifest.programs.find(
    (entry) =>
      entry.language === language &&
      entry.code === code &&
      (language === 'c' || entry.maxFrames === maxFrames)
  );
  if (!program) return undefined;
  const file = new URL(program.file, url).href;
  let binary = binaries.get(file);
  if (!binary) {
    binary = networkFetch(file, { cache: 'force-cache' }).then(async (response) => {
      if (!response.ok) throw new Error('课例编译产物未能载入，请稍后重试。');
      return new Uint8Array(await response.arrayBuffer());
    });
    binaries.set(file, binary);
    const current = binary;
    binary.catch(() => {
      if (binaries.get(file) === current) binaries.delete(file);
    });
  }
  return binary;
}
