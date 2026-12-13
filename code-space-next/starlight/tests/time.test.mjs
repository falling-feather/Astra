import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { clockDelta, predict, timeline, findVariableChange, cleanPack, example } from '../model.ts';
import { traceC } from '../../src/runtime/c-runner.ts';
import { solveContest } from '../../src/contest/solve.ts';
import { parseContestInput } from '../../src/contest/input.ts';
import { emptyTeachingPack } from '../../src/model/teaching-pack.ts';

test('跨过十二点的拨盘使用最近方向，拖动一周为十二小时', () => {
  assert.equal(Math.round(clockDelta((179 * Math.PI) / 180, (-179 * Math.PI) / 180)), 240000);
  assert.equal(Math.round(clockDelta((-179 * Math.PI) / 180, (179 * Math.PI) / 180)), -240000);
  assert.equal(clockDelta(0, Math.PI / 2), 10800000);
});
test('运行真实课例，返回与写入分两步，展开原始帧和收拢保持位置', async () => {
  const base = new URL('../../.tmp-browser-runtime/', import.meta.url);
  const { programs } = JSON.parse(await readFile(new URL('precompiled.json', base), 'utf8'));
  const p = programs.find((p) => p.language === 'c' && p.code === example.code);
  const result = await traceC({ language: 'c', code: example.code, input: '' }, () =>
    readFile(new URL('programs/' + p.file, base))
  );
  assert.equal(result.stdout.trim(), '6');
  const frames = result.frames;
  const t = timeline(frames, false),
    main = frames[0].scopes[0].id;
  const ret = t.steps.find((s) => frames[s.to].returnValue === 6);
  const next = findVariableChange(frames, ret.to, main, 'result', 1);
  assert.equal(frames[next].scopes[0].variables.find((v) => v.name === 'result').value, 6);
  assert.equal(findVariableChange(frames, next, main, 'n', -1), 2);
  assert.equal(findVariableChange(frames, next, main, 'n', 1), -1);
  assert.equal(t.byFrame[ret.from], t.byFrame[ret.to]);
  assert.equal(timeline(frames, true).byFrame[ret.from], ret.from);
});
test('预测前不泄露所求格的值或解释，回答后揭晓且不覆盖原始数据', () => {
  const input = parseContestInput('knapsack', { capacity: '7', items: '2 3;3 4;4 5;5 8' });
  const frame = solveContest('knapsack', input).frames.at(-2);
  const shown = predict(frame, true, undefined);
  assert.equal(shown.panels.find((p) => p.kind === 'matrix').values[4][7], null);
  assert.ok(!JSON.stringify(shown).includes('11'));
  assert.equal(predict(frame, true, 'take').panels.find((p) => p.kind === 'matrix').values[4][7], 11);
  assert.equal(frame.panels.find((p) => p.kind === 'matrix').values[4][7], 11);
});
test('图遍历预测先给出动作问题，提交后再解释', () => {
  const frame = solveContest(
    'dfs',
    parseContestInput('dfs', { n: '3', direction: 'undirected', edges: '0 1;1 2' })
  ).frames[1];
  assert.ok(!predict(frame, true, undefined).explanation.includes('递归进入'));
  assert.match(predict(frame, true, 'enter').explanation, /递归进入/);
});
test('助教包只编辑本课且保留原有课例，避免错误覆盖', () => {
  const pack = cleanPack();
  assert.equal(pack.lessons[0].lessonId, 'functions');
  assert.ok(pack.lessons[0].examples.length > 0);
  assert.throws(() => cleanPack(emptyTeachingPack()));
  assert.throws(() => cleanPack({ ...pack, lessons: [{ ...pack.lessons[0], language: 'python' }] }));
});
