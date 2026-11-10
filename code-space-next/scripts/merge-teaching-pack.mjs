import { readFile, realpath, rename, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { getBaseLesson } from '../src/content/curriculum.ts';
import { mergeTeachingPacks, parseTeachingPack } from '../src/model/teaching-pack.ts';

const args = process.argv.slice(2);
const replace = args.includes('--replace');
const paths = args.filter((arg) => arg !== '--replace');
if (paths.length !== 2) {
  throw new Error('用法：pnpm teaching:merge <助教导出的 JSON> <项目内教学内容 JSON> [--replace]');
}
const incomingPath = await realpath(resolve(paths[0]));
const targetPath = await realpath(resolve(paths[1]));
if (incomingPath === targetPath) throw new Error('导入文件和目标文件不能相同。');
const known = (language, id) => !!getBaseLesson(language, id);
const incoming = parseTeachingPack(JSON.parse(await readFile(incomingPath, 'utf8')), known);
const current = parseTeachingPack(JSON.parse(await readFile(targetPath, 'utf8')), known);
const result = mergeTeachingPacks(current, incoming, replace);
parseTeachingPack(result, known);
const temporary = `${targetPath}.${process.pid}.tmp`;
await writeFile(temporary, JSON.stringify(result, null, 2) + '\n', { encoding: 'utf8', flag: 'wx' });
await rename(temporary, targetPath);
console.log(
  `合入 ${incoming.lessons.length} 门课程；当前共有 ${result.lessons.length} 门课程的助教内容。请审阅后构建并发布。`
);
