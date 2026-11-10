import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAlgorithm, parseValues } from '../src/model/algorithms.ts';

test('排序步骤来自输入，比较和交换分开且最终结果正确', () => {
  for (const id of ['bubble', 'insertion']) {
    const input = [5, 2, 8, 1, 6];
    const frames = createAlgorithm(id, input);
    assert.deepEqual(input, [5, 2, 8, 1, 6]);
    assert.deepEqual(frames.at(-1).values, [1, 2, 5, 6, 8]);
    assert.equal(frames.at(-1).phase, 'end');
    assert.ok(frames.some((f) => f.phase === 'compare'));
    const saved = JSON.stringify(frames[1]);
    frames.at(-1).values[0] = -999;
    assert.equal(JSON.stringify(frames[1]), saved);
  }
});
test('冒泡排序第一轮的比较值与实际交换后的数组一致', () => {
  const frames = createAlgorithm('bubble', [5, 2, 8, 1, 6]);
  const comparisons = frames.filter((f) => f.phase === 'compare' && f.round === 1);
  assert.deepEqual(
    comparisons.map((f) => f.active.map((i) => f.values[i])),
    [
      [5, 2],
      [5, 8],
      [8, 1],
      [8, 6],
    ]
  );
  assert.equal(comparisons[0].swaps, 0);
  assert.deepEqual(comparisons[0].next, [2, 5, 8, 1, 6]);
});
test('二分查找命中与未命中、负数和重复值都有有限轨迹', () => {
  for (const target of [-3, 4, 9]) {
    const frames = createAlgorithm('binary', [-3, 0, 4, 4, 8], target);
    assert.ok(frames.length < 15);
    assert.equal(
      frames.some((f) => f.phase === 'found'),
      target !== 9
    );
  }
  assert.throws(() => createAlgorithm('binary', [4, 2], 2), /升序/);
});
test('数据校验拒绝不完整数值、无限值和过长输入', () => {
  assert.deepEqual(parseValues('5， -2 8, 1'), [5, -2, 8, 1]);
  for (const value of ['', '3x, 2', 'Infinity, 2', '1e99, 3', Array(21).fill(1).join(',')])
    assert.throws(() => parseValues(value));
});

test('新增排序保留每个元素的身份，包含负数、重复值和奇数长度', () => {
  for (const id of ['selection', 'merge'])
    for (const input of [
      [5, 2, 8, 1, 6],
      [-3, 0, -3, 2, 1],
      [7, 2, 5, 2, 1, 6, 3],
    ]) {
      const frames = createAlgorithm(id, input);
      assert.deepEqual(
        frames.at(-1).values,
        [...input].sort((a, b) => a - b)
      );
      for (const frame of frames) {
        assert.deepEqual(
          [...frame.ids].sort((a, b) => a - b),
          input.map((_, i) => i)
        );
        assert.deepEqual(
          frame.values,
          frame.ids.map((i) => input[i])
        );
      }
    }
});
test('选择排序固定比较次数，交换式实现能展示不稳定性', () => {
  for (const input of [
    [1, 2, 3, 4, 5],
    [5, 4, 3, 2, 1],
  ]) {
    const last = createAlgorithm('selection', input).at(-1);
    assert.equal(last.comparisons, 10);
    assert.ok(last.swaps <= 4);
  }
  const last = createAlgorithm('selection', [2, 2, 1]).at(-1);
  assert.deepEqual(last.ids, [2, 1, 0]);
});
test('归并相等时先取左段，临时区不会污染之前的快照', () => {
  const frames = createAlgorithm('merge', [2, 1, 2, 1, 2]);
  assert.deepEqual(frames.at(-1).ids, [1, 3, 0, 2, 4]);
  const filled = frames.filter((f) => f.auxiliary?.values.some((v) => v !== null));
  assert.ok(filled.length > 0);
  const earlier = JSON.stringify(filled[0].auxiliary);
  filled.at(-1).auxiliary.values[0] = 999;
  assert.equal(JSON.stringify(filled[0].auxiliary), earlier);
  assert.ok(frames.at(-1).writes > 0);
});
test('顺序查找不要求有序并返回第一个匹配，找不到时排除所有位置', () => {
  const hit = createAlgorithm('linear', [4, 1, 4, 2], 4).at(-1);
  assert.equal(hit.phase, 'found');
  assert.deepEqual(hit.active, [0]);
  const miss = createAlgorithm('linear', [4, 1, 4, 2], 9).at(-1);
  assert.equal(miss.comparisons, 4);
  assert.equal(miss.reductions, 4);
});
test('每次比较提供与算法实际下一步一致的预测问题', () => {
  for (const id of ['bubble', 'selection', 'insertion', 'merge', 'linear', 'binary']) {
    const input = id === 'binary' ? [1, 2, 5, 6, 8] : [5, 2, 8, 1, 6];
    const frames = createAlgorithm(id, input, 6);
    for (const frame of frames.filter((f) => f.phase === 'compare')) {
      assert.ok(frame.prediction);
      assert.ok(frame.prediction.choices.some((c) => c.id === frame.prediction.answer));
    }
  }
});
