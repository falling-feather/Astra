import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changesAt, stepOver } from '../src/model/trace-state.ts';
const f = (line, value, depth = 1) => ({
  line,
  phase: 'before',
  scopes: Array.from({ length: depth }, (_, i) => ({
    id: `s${i}`,
    name: `s${i}`,
    variables: [{ name: 'n', type: 'int', value }],
  })),
});
test('变化只与真正前一帧比较，来回跳转不会改变同一步的标记', () => {
  const frames = [f(1, 0), f(2, 1), f(3, 1), f(4, 2)];
  const first = changesAt(frames, 1);
  changesAt(frames, 3);
  changesAt(frames, 0);
  assert.deepEqual(changesAt(frames, 1), first);
  assert.equal(changesAt(frames, 2).size, 0);
  assert.deepEqual(first.get('s0:n'), { before: 0, after: 1 });
});
test('步过跳过实际更深的函数作用域', () => {
  const frames = [f(5, 3), f(2, 3, 2), f(3, 6, 2), f(6, 6)];
  assert.equal(stepOver(frames, 0), 3);
});
test('Java 新出现的类静态状态不增加函数调用深度', () => {
  const g = (id) => ({ id, name: id, kind: 'global', variables: [] });
  const frames = [f(5, 1), f(2, 1, 2), f(6, 2), f(7, 2)];
  frames[0].scopes.unshift(g('class-a'));
  for (const frame of frames.slice(1)) frame.scopes.unshift(g('class-a'), g('class-b'));
  assert.equal(stepOver(frames, 0), 2);
});
