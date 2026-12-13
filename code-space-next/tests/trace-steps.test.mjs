import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compactTrace } from '../src/model/trace-steps.ts';

const main = (sum) => ({
  id: 'main-0',
  name: 'main',
  kind: 'function',
  variables: [{ name: 'sum', type: 'int', value: sum }],
});

function snapshot(line, value, data = {}) {
  return {
    line,
    column: 0,
    source: '',
    phase: 'after',
    kind: 'statement',
    scopes: [main(value)],
    stdout: '',
    ...data,
  };
}

test('无可见变化的准备帧归并到结果，全部原始帧仍可定位', () => {
  const trace = compactTrace([
    snapshot(1, 0, { phase: 'before', kind: 'call' }),
    snapshot(2, 0, { phase: 'before' }),
    snapshot(2, 5),
    snapshot(3, 5, { phase: 'before' }),
    snapshot(3, 5, { phase: 'end', kind: 'end' }),
  ]);
  assert.deepEqual(
    trace.steps.map(({ from, to }) => [from, to]),
    [
      [0, 0],
      [1, 2],
      [3, 4],
    ]
  );
  assert.deepEqual(trace.byFrame, [0, 1, 1, 2, 2]);
  assert.deepEqual(compactTrace([]), { steps: [], byFrame: [] });
});

test('长循环保留首轮和退出条件，相同路径的后续变化含全部原始步骤', () => {
  const condition = (value, result) =>
    snapshot(2, value, {
      kind: 'condition',
      expression: { source: 'i <= 6', result },
    });
  const frames = [
    snapshot(1, 0, { kind: 'call', phase: 'before' }),
    ...Array.from({ length: 6 }, (_, i) => [
      condition(i, true),
      snapshot(3, i, { phase: 'before' }),
      snapshot(3, i + 1),
    ]).flat(),
    condition(6, false),
    snapshot(5, 6, { kind: 'return', returnValue: 6 }),
    snapshot(6, 6, { kind: 'output', stdout: '6\n' }),
    snapshot(7, 6, { phase: 'end', kind: 'end', stdout: '6\n' }),
  ];
  const { steps, byFrame } = compactTrace(frames);
  assert.deepEqual(
    steps.map(({ kind, to }) => [kind, to]),
    [
      ['start', 0],
      ['condition', 1],
      ['state', 3],
      ['repeat', 18],
      ['condition', 19],
      ['return', 20],
      ['output', 21],
      ['end', 22],
    ]
  );
  assert.equal(steps[3].repetitions, 5);
  assert.ok(byFrame.slice(4, 19).every((index) => index === 3));
});

test('引用、分支以及调用返回和异常保留独立快照，包括相同值的分支', () => {
  const frames = [
    snapshot(1, 0),
    snapshot(2, 0, { kind: 'condition', expression: { source: 'n == 0', result: true } }),
    snapshot(3, 0, {
      memory: {
        nodes: [],
        links: [{ from: 'p', field: 'value', to: 'tail', relation: 'points-to' }],
        note: '',
      },
    }),
    snapshot(4, 0, {
      kind: 'call',
      phase: 'before',
      scopes: [main(0), { id: 'child-0', name: 'child', variables: [] }],
    }),
    snapshot(5, 0, {
      kind: 'return',
      phase: 'before',
      scopes: [main(0), { id: 'child-0', name: 'child', variables: [] }],
    }),
    snapshot(5, 0, {
      kind: 'return',
      returnValue: 0,
      scopes: [main(0), { id: 'child-0', name: 'child', variables: [] }],
    }),
    snapshot(6, 0, { kind: 'exception', exception: { type: 'Error', message: 'example' } }),
    snapshot(7, 0, { phase: 'before' }),
  ];
  const { steps } = compactTrace(frames);
  assert.deepEqual(
    steps.map(({ kind, to }) => [kind, to]),
    [
      ['start', 0],
      ['condition', 1],
      ['relation', 2],
      ['call', 3],
      ['return', 5],
      ['exception', 6],
      ['last', 7],
    ]
  );
});
