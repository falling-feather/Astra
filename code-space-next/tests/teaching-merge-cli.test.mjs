import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rmdir, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

test('人工合入会保留已有课程，冲突时不改写，明确替换后生效', async () => {
  const project = fileURLToPath(new URL('../', import.meta.url));
  const script = fileURLToPath(new URL('../scripts/merge-teaching-pack.mjs', import.meta.url));
  const folder = await mkdtemp(join(project, '.tmp-teaching-'));
  const target = join(folder, '教学内容.json'),
    incoming = join(folder, '助教导出.json');
  const lesson = {
    language: 'c',
    lessonId: 'output',
    sections: [{ title: '第一节', body: '第一版' }],
    examples: [],
  };
  const pack = (lessons) => JSON.stringify({ format: 'astra-teaching-pack', version: 1, lessons });
  const run = (...extra) =>
    spawnSync(process.execPath, ['--experimental-strip-types', script, incoming, target, ...extra], {
      cwd: project,
      encoding: 'utf8',
      windowsHide: true,
    });
  try {
    await writeFile(target, pack([]), 'utf8');
    await writeFile(incoming, pack([lesson]), 'utf8');
    assert.equal(run().status, 0);
    const first = await readFile(target, 'utf8');
    assert.equal(JSON.parse(first).lessons[0].sections[0].body, '第一版');
    await writeFile(incoming, pack([{ ...lesson, sections: [{ title: '第一节', body: '第二版' }] }]), 'utf8');
    const conflict = run();
    assert.notEqual(conflict.status, 0);
    assert.match(conflict.stderr, /冲突/);
    assert.equal(await readFile(target, 'utf8'), first);
    assert.equal(run('--replace').status, 0);
    assert.equal(JSON.parse(await readFile(target, 'utf8')).lessons[0].sections[0].body, '第二版');
  } finally {
    await unlink(target).catch(() => {});
    await unlink(incoming).catch(() => {});
    await rmdir(folder);
  }
});
