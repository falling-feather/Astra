import { algorithmIds, type AlgorithmFrame, type AlgorithmId } from '../types.ts';

function predict(question: string, choices: Record<string, string>, answer: string) {
  return { question, choices: Object.entries(choices).map(([id, label]) => ({ id, label })), answer };
}

export function parseValues(text: string): number[] {
  const parts = text
    .trim()
    .split(/[,，\s]+/)
    .filter(Boolean);
  if (parts.length < 2 || parts.length > 20) throw new Error('请输入 2—20 个整数，以逗号或空格分隔。');
  if (parts.some((p) => !/^-?\d+$/.test(p))) throw new Error('每一项都需要是完整的整数，例如 5, 2, -3, 8。');
  const values = parts.map(Number);
  if (values.some((n) => !Number.isSafeInteger(n) || Math.abs(n) > 999))
    throw new Error('为了清楚展示，请使用 -999 到 999 之间的整数。');
  return values;
}
export function createAlgorithm(id: AlgorithmId, input: number[], target = 6): AlgorithmFrame[] {
  if (!(algorithmIds as readonly string[]).includes(id)) throw new Error('未注册的算法。');
  const a = [...input];
  const ids = input.map((_, i) => i);
  const frames: AlgorithmFrame[] = [];
  let comparisons = 0,
    swaps = 0,
    reductions = 0,
    writes = 0,
    round = 0;
  const add = (
    phase: AlgorithmFrame['phase'],
    title: string,
    explanation: string,
    active: number[] = [],
    extra: Partial<AlgorithmFrame> = {}
  ) => {
    frames.push({
      values: [...a],
      ids: [...ids],
      active: [...active],
      settled: [],
      phase,
      title,
      explanation,
      comparisons,
      swaps,
      reductions,
      writes,
      round,
      ...extra,
      ...(extra.auxiliary ? { auxiliary: { ...extra.auxiliary, values: [...extra.auxiliary.values] } } : {}),
    });
  };
  if (id === 'linear') {
    add('start', '逐项检查候选位置', `从左到右寻找 ${target}，不要求数组有序。`, [], {
      target,
      range: [0, a.length - 1],
    });
    for (let i = 0; i < a.length; i++) {
      round++;
      comparisons++;
      const hit = a[i] === target;
      add(
        'compare',
        `${a[i]} = ${target} → ${hit}`,
        hit ? '当前元素与目标相等，下一步返回这个下标。' : '这个位置不匹配，下一步继续检查右侧。',
        [i],
        {
          target,
          range: [i, a.length - 1],
          prediction: predict(
            '这次比较以后，应该怎样继续？',
            { found: '返回当前下标', next: '继续向右检查' },
            hit ? 'found' : 'next'
          ),
        }
      );
      if (hit) {
        add('found', `首次命中在下标 ${i}`, `从左到右首次找到 ${target}，无需继续扫描。`, [i], {
          target,
          range: [i, i],
        });
        return frames;
      }
      reductions++;
      if (i + 1 < a.length)
        add('range', '继续下一个位置', `下标 0 到 ${i} 已排除。`, [], {
          target,
          range: [i + 1, a.length - 1],
        });
    }
    add('end', '数组中没有这个数', `已检查全部 ${a.length} 个位置，返回 -1。`, [], { target });
    return frames;
  }
  if (id === 'binary') {
    if (a.some((n, i) => i > 0 && a[i - 1] > n))
      throw new Error('二分查找需要升序数组，请先排序或选择升序示例。');
    let lo = 0,
      hi = a.length - 1;
    add('start', '从一个有序数组开始', `寻找 ${target}，每次排除不可能包含目标的一半。`, [], {
      target,
      range: [lo, hi],
    });
    while (lo <= hi) {
      round++;
      comparisons++;
      const mid = Math.floor((lo + hi) / 2);
      add(
        'compare',
        `检查中间位置 [${mid}]`,
        `${a[mid]} ${a[mid] === target ? '=' : a[mid] < target ? '<' : '>'} ${target}。${a[mid] === target ? '已经找到目标。' : a[mid] < target ? '目标只可能在右半区。' : '目标只可能在左半区。'}`,
        [mid],
        {
          range: [lo, hi],
          target,
          prediction: predict(
            '下一步应该怎样处理搜索区间？',
            { left: '保留左半区', right: '保留右半区', found: '返回当前下标' },
            a[mid] === target ? 'found' : a[mid] < target ? 'right' : 'left'
          ),
        }
      );
      if (a[mid] === target) {
        add('found', `在下标 ${mid} 找到 ${target}`, '命中目标，搜索结束。', [mid], {
          range: [mid, mid],
          target,
        });
        return frames;
      }
      if (a[mid] < target) lo = mid + 1;
      else hi = mid - 1;
      reductions++;
      if (lo <= hi)
        add('range', '缩小搜索范围', `现在只需要检查 [${lo}] 到 [${hi}]。`, [], { range: [lo, hi], target });
    }
    add('end', '数组中没有这个数', `搜索区间已经为空，${target} 不在当前数组中。`, [], { target });
    return frames;
  }
  if (id === 'selection') {
    add('start', '先确定最小值的位置', '左侧逐渐形成有序前缀，每轮扫描剩余部分。');
    for (let i = 0; i < a.length - 1; i++) {
      round++;
      let best = i;
      const settled = Array.from({ length: i }, (_, k) => k);
      add('choose', `本轮先把 [${i}] 作为候选`, '扫描时先更新最小值位置，扫描结束后才交换。', [i], {
        minimum: best,
        settled,
      });
      for (let j = i + 1; j < a.length; j++) {
        comparisons++;
        const smaller = a[j] < a[best];
        add(
          'compare',
          `${a[j]} < ${a[best]} → ${smaller}`,
          smaller ? '发现更小的元素，下一步更新候选位置。' : '当前候选更小或相等，保持候选位置。',
          [best, j],
          {
            minimum: best,
            settled,
            prediction: predict(
              '需要更新最小值的候选位置吗？',
              { update: '改为新位置', keep: '保持原候选' },
              smaller ? 'update' : 'keep'
            ),
          }
        );
        if (smaller) {
          best = j;
          add('choose', `最小值候选移到 [${j}]`, `目前扫描到的最小值为 ${a[j]}，尚未交换。`, [j], {
            minimum: best,
            settled,
          });
        }
      }
      if (best !== i) {
        [a[i], a[best]] = [a[best], a[i]];
        [ids[i], ids[best]] = [ids[best], ids[i]];
        swaps++;
        add('swap', `把本轮最小值放到 [${i}]`, '这次可能是远距离交换，注意相等元素的原始位置。', [i, best], {
          settled: [...settled, i],
          minimum: i,
        });
      } else
        add('choose', '当前位置已经是本轮最小值', '不需要交换，有序前缀继续增长。', [i], {
          settled: [...settled, i],
          minimum: i,
        });
    }
    add('end', '排序完成', `共比较 ${comparisons} 次、交换 ${swaps} 次。`, [], {
      settled: a.map((_, i) => i),
    });
    return frames;
  }
  if (id === 'merge') {
    add('start', '从长度为 1 的有序段开始', '每轮把相邻两段合并，段长按 1、2、4…增长。');
    for (let width = 1; width < a.length; width *= 2) {
      round++;
      for (let lo = 0; lo + width < a.length; lo += width * 2) {
        const mid = lo + width,
          hi = Math.min(lo + width * 2, a.length);
        let left = lo,
          right = mid,
          k = 0;
        const buffer: (number | null)[] = Array(hi - lo).fill(null),
          bufferIds: number[] = [];
        const state = () => ({
          auxiliary: { start: lo, values: buffer },
          mergeBounds: [lo, mid, hi] as [number, number, number],
        });
        add(
          'divide',
          `合并 [${lo}, ${mid - 1}] 与 [${mid}, ${hi - 1}]`,
          '两段已经分别有序，接下来比较两端当前尚未取出的首元素。',
          [lo, mid],
          state()
        );
        const take = (position: number) => {
          buffer[k++] = a[position];
          bufferIds.push(ids[position]);
          add(
            'write',
            `将 ${a[position]} 放入临时区`,
            '原数组暂时保留，临时区填满后再整体写回。',
            [position],
            state()
          );
        };
        while (left < mid && right < hi) {
          comparisons++;
          const takeLeft = a[left] <= a[right];
          add(
            'compare',
            `${a[left]} ≤ ${a[right]} → ${takeLeft}`,
            takeLeft ? '取左段首元素；相等时这样处理可以保持稳定性。' : '右段首元素更小，先取右侧。',
            [left, right],
            {
              ...state(),
              prediction: predict(
                '哪个段的当前首元素应进入临时区？',
                { left: '取左段', right: '取右段' },
                takeLeft ? 'left' : 'right'
              ),
            }
          );
          if (takeLeft) take(left++);
          else take(right++);
        }
        while (left < mid) take(left++);
        while (right < hi) take(right++);
        a.splice(lo, hi - lo, ...(buffer as number[]));
        ids.splice(lo, hi - lo, ...bufferIds);
        writes += hi - lo;
        add(
          'merge',
          `写回有序段 [${lo}, ${hi - 1}]`,
          '临时区已经有序，现在将这一整段写回原数组。',
          Array.from({ length: hi - lo }, (_, i) => lo + i),
          state()
        );
      }
    }
    add('end', '归并排序完成', `共比较 ${comparisons} 次、向原数组写回 ${writes} 个元素。`, [], {
      settled: a.map((_, i) => i),
    });
    return frames;
  }
  add(
    'start',
    id === 'bubble' ? '从左向右，比较相邻元素' : '把当前元素插入有序部分',
    '点击下一步，先观察，再预测即将发生的变化。'
  );
  if (id === 'bubble') {
    for (let end = a.length - 1; end > 0; end--) {
      round++;
      let moved = false;
      for (let j = 0; j < end; j++) {
        comparisons++;
        const shouldSwap = a[j] > a[j + 1];
        const next = [...a];
        if (shouldSwap) [next[j], next[j + 1]] = [next[j + 1], next[j]];
        add(
          'compare',
          `${a[j]} > ${a[j + 1]} → ${shouldSwap}`,
          shouldSwap ? '左侧更大，下一步交换这两个元素。' : '顺序已经合适，继续向右比较。',
          [j, j + 1],
          {
            settled: a.map((_, i) => i).filter((i) => i > end),
            next,
            prediction: predict(
              '这两个相邻元素需要交换吗？',
              { swap: '需要交换', keep: '保持顺序' },
              shouldSwap ? 'swap' : 'keep'
            ),
          }
        );
        if (shouldSwap) {
          [a[j], a[j + 1]] = [a[j + 1], a[j]];
          [ids[j], ids[j + 1]] = [ids[j + 1], ids[j]];
          swaps++;
          moved = true;
          add('swap', '交换相邻元素', `较大的 ${a[j + 1]} 向右移动到 [${j + 1}]。`, [j, j + 1], {
            settled: a.map((_, i) => i).filter((i) => i > end),
          });
        }
      }
      if (!moved) break;
    }
  } else {
    for (let i = 1; i < a.length; i++) {
      round++;
      let j = i;
      while (j > 0) {
        comparisons++;
        const move = a[j - 1] > a[j];
        const next = [...a];
        if (move) [next[j - 1], next[j]] = [next[j], next[j - 1]];
        add(
          'compare',
          `把 ${a[j]} 与左侧 ${a[j - 1]} 比较`,
          move ? '当前元素更小，继续向左找到合适的位置。' : '当前位置已经合适，这一轮结束。',
          [j - 1, j],
          {
            next,
            prediction: predict(
              '当前元素还需要向左移动吗？',
              { move: '继续向左', keep: '停止本轮' },
              move ? 'move' : 'keep'
            ),
          }
        );
        if (!move) break;
        [a[j - 1], a[j]] = [a[j], a[j - 1]];
        [ids[j - 1], ids[j]] = [ids[j], ids[j - 1]];
        swaps++;
        add('move', '向左插入一个位置', '左侧仍保持有序，继续检查前一个元素。', [j - 1, j]);
        j--;
      }
    }
  }
  add('end', '排序完成', `共进行了 ${comparisons} 次比较、${swaps} 次相邻交换。`, [], {
    settled: a.map((_, i) => i),
  });
  return frames;
}
