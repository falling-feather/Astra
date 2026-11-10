import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { runClang } from '@yowasp/clang';
import { publishedTeachingPack, traceExamples } from '../src/content/curriculum.ts';
import { compileC } from '../src/runtime/c-runner.ts';
import { compileCpp } from '../src/runtime/cpp-runner.ts';
import { instrument } from '../src/runtime/instrument.ts';

const project = fileURLToPath(new URL('../', import.meta.url));
const output = join(project, '.tmp-browser-runtime');
const toolchain = join(project, 'node_modules/@yowasp/clang/gen');
const version = JSON.parse(readFileSync(join(toolchain, '../package.json'), 'utf8')).version;
mkdirSync(join(output, 'parts'), { recursive: true });
mkdirSync(join(output, 'programs'), { recursive: true });

const partSize = 1024 * 1024;
const delivery = { version, files: {} };
for (const name of readdirSync(toolchain).sort()) {
  const source = join(toolchain, name);
  if (!/\.(wasm|tar)$/.test(name) || statSync(source).size <= partSize) continue;
  const bytes = readFileSync(source);
  const parts = [];
  for (let offset = 0; offset < bytes.length; offset += partSize) {
    const raw = bytes.subarray(offset, offset + partSize);
    const compressed = gzipSync(raw, { level: 9 });
    // Content-addressed parts can be reused safely across interrupted downloads and releases.
    const id = createHash('sha256').update(compressed).digest('hex');
    const file = `${id}.bin`;
    if (!existsSync(join(output, 'parts', file))) writeFileSync(join(output, 'parts', file), compressed);
    parts.push({ url: `parts/${file}`, bytes: raw.length, compressedBytes: compressed.length });
  }
  delivery.files[name] = {
    bytes: bytes.length,
    type: name.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream',
    parts,
  };
}
writeFileSync(join(output, 'parts.json'), JSON.stringify(delivery), 'utf8');

const compilerSources = join(project, 'src/runtime');
const signature = createHash('sha256').update(version);
for (const name of readdirSync(compilerSources).sort()) {
  if (/\.(ts|js)$/.test(name)) signature.update(name).update(readFileSync(join(compilerSources, name)));
}
const compilerRevision = signature.digest('hex');
const programs = [];
const seen = new Set();
for (const language of ['c', 'cpp']) {
  const supplements =
    language === 'c'
      ? publishedTeachingPack.lessons
          .filter((lesson) => lesson.language === 'c')
          .flatMap((lesson) => lesson.examples)
      : [];
  for (const example of [...traceExamples(language), ...supplements]) {
    const key = createHash('sha256')
      .update(JSON.stringify({ compilerRevision, language, code: example.code, maxFrames: 1800 }))
      .digest('hex');
    if (seen.has(key)) continue;
    seen.add(key);
    const file = `${key}.wasm`;
    const target = join(output, 'programs', file);
    if (!existsSync(target)) {
      console.log(`Preparing ${language}/${example.id}`);
      const binary =
        language === 'c'
          ? await compileC(example.code, runClang)
          : await compileCpp(
              { code: example.code, prepared: instrument('cpp', example.code).code, maxFrames: 1800 },
              runClang
            );
      writeFileSync(target, binary);
    }
    if (!WebAssembly.validate(readFileSync(target)))
      throw new Error(`Invalid precompiled program: ${language}/${example.id}`);
    programs.push({ language, code: example.code, maxFrames: 1800, file });
  }
}
writeFileSync(join(output, 'precompiled.json'), JSON.stringify({ programs }), 'utf8');
const uniqueParts = new Map(
  Object.values(delivery.files)
    .flatMap((file) => file.parts)
    .map((part) => [part.url, part])
);
const transferBytes = [...uniqueParts.values()].reduce((total, part) => total + part.compressedBytes, 0);
console.log(
  `Browser runtime ready: ${programs.length} programs, ${uniqueParts.size} resumable parts, ${(transferBytes / 1048576).toFixed(1)} MiB compressed.`
);
