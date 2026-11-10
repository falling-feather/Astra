import type { PrefixInput, IntervalInput, MathInput, Recorder, ContestResult, ScenePanel } from './types.ts';
export function solvePrefix(input: PrefixInput, r: Recorder): ContestResult {
  const a = input.values,
    p: (number | null)[] = Array(a.length + 1).fill(null),
    answers: number[] = [];
  p[0] = 0;
  const panels = (
    active?: number,
    chosen: number[] = [],
    pActive: number[] = [],
    formula?: ScenePanel
  ): ScenePanel[] => [
    {
      kind: 'row',
      title: '原数组 a（下标从 0 开始）',
      values: a,
      indexBase: 0,
      active: active === undefined ? [] : [active],
      chosen,
    },
    {
      kind: 'row',
      title: 'p[k] 是前 k 项之和，p[0] = 0',
      values: p.map((v) => (v === null ? '·' : v)),
      indexBase: 0,
      active: pActive,
    },
    ...(formula ? [formula] : []),
    { kind: 'row', title: '已回答的查询', values: answers },
  ];
  r.add({
    phase: 'start',
    title: '先预处理前缀和',
    explanation: '用一个额外的 p[0]，统一处理从下标 0 开始的查询。',
    metrics: [],
    panels: panels(),
  });
  for (let i = 0; i < a.length; i++) {
    p[i + 1] = p[i]! + a[i];
    r.add({
      phase: 'build',
      title: `p[${i + 1}] = ${p[i + 1]}`,
      explanation: '前 i 项的和，再加上第 i 项。',
      metrics: [{ label: '已预处理', value: i + 1 }],
      panels: panels(i, [], [i, i + 1], {
        kind: 'formula',
        title: '前缀递推',
        expression: `p[${i}] + a[${i}] = ${p[i]} + ${a[i]}`,
        result: String(p[i + 1]),
      }),
    });
  }
  for (const [l, h] of input.queries) {
    const answer = p[h + 1]! - p[l]!;
    answers.push(answer);
    r.add({
      phase: 'query',
      title: `区间 [${l},${h}] 的和为 ${answer}`,
      explanation: '右端点包含在区间里，因此要用 p[r+1] − p[l]。',
      metrics: [{ label: '已回答', value: answers.length }],
      panels: panels(
        undefined,
        Array.from({ length: h - l + 1 }, (_, i) => l + i),
        [l, h + 1],
        {
          kind: 'formula',
          title: '闭区间查询',
          expression: `p[${h + 1}] − p[${l}] = ${p[h + 1]} − ${p[l]}`,
          result: String(answer),
        }
      ),
    });
  }
  r.add({
    phase: 'end',
    title: '全部区间查询完成',
    explanation: '静态前缀只预处理一次；每次闭区间查询都使用 p[r+1] − p[l]。',
    metrics: [{ label: '已回答查询', value: answers.length }],
    panels: panels(),
  });
  return {
    frames: r.frames,
    output: answers.join(' '),
    summary: '依次查询的区间和',
    result: { prefix: p, answers },
  };
}
export function solveIntervals(input: IntervalInput, r: Recorder): ContestResult {
  const items = [...input.intervals].sort((a, b) => a.end - b.end || a.start - b.start || a.id - b.id),
    selected: number[] = [],
    rejected: number[] = [];
  let last = -Infinity;
  const add = (phase: string, title: string, explanation: string, current?: number) =>
    r.add({
      phase,
      title,
      explanation,
      metrics: [
        { label: '已选活动', value: selected.length },
        { label: '上次结束', value: Number.isFinite(last) ? last : '—' },
      ],
      panels: [
        {
          kind: 'intervals',
          title: '候选按结束时间排序（区间允许首尾相接）',
          items,
          current,
          selected,
          rejected,
          caption: '采用 [开始,结束) 半开区间，开始时间等于上次结束时间时可以接续。',
        },
        { kind: 'row', title: '已选活动的原始编号', values: selected },
      ],
    });
  add('start', '先按结束时间从早到晚排序', '尽早结束，可以给后续活动留下更多空间。');
  for (const item of items) {
    const take = item.start >= last;
    add(
      'inspect',
      `考虑活动 ${item.id}：[${item.start},${item.end})`,
      take ? '开始时间不早于上次结束，可以选择。' : '和上一次选中的活动有重叠，跳过。',
      item.id
    );
    r.frames[r.frames.length - 1].prediction = {
      question: '应该接受这项活动吗？',
      choices: [
        { id: 'take', label: '接受' },
        { id: 'skip', label: '跳过冲突' },
      ],
      answer: take ? 'take' : 'skip',
    };
    if (take) {
      selected.push(item.id);
      last = item.end;
      add('accept', '接受当前活动', '更新最后结束时间，再看下一个候选。', item.id);
    } else {
      rejected.push(item.id);
      add('reject', '跳过冲突活动', '保持之前已经选择的方案。', item.id);
    }
  }
  add(
    'end',
    `最多选择 ${selected.length} 项活动`,
    '这里优化活动数量，不适用于活动有不同收益时直接求最大收益。'
  );
  return {
    frames: r.frames,
    output: String(selected.length),
    summary: '最多互不重叠活动数量',
    result: { count: selected.length, selected },
  };
}
export function solveMath(id: 'gcd' | 'fast-power' | 'sieve', input: MathInput, r: Recorder): ContestResult {
  if (id === 'gcd') {
    let a = Math.abs(input.a),
      b = Math.abs(input.b);
    const history: (string | number)[][] = [];
    while (b !== 0) {
      const q = Math.floor(a / b),
        rem = a % b;
      history.push([a, b, q, rem]);
      r.add({
        phase: 'divide',
        title: `${a} = ${q} × ${b} + ${rem}`,
        explanation: 'gcd(a,b) 与 gcd(b,a mod b) 相同，用余数缩小问题。',
        metrics: [{ label: '取模轮数', value: history.length }],
        panels: [
          {
            kind: 'formula',
            title: '本轮带余除法',
            expression: `${a} = ${q} × ${b} + ${rem}`,
            result: `下一轮 (${b}, ${rem})`,
          },
          {
            kind: 'table',
            title: '辗转相除记录',
            columns: ['a', 'b', '商', '余数'],
            rows: history,
            activeRow: history.length - 1,
          },
        ],
      });
      [a, b] = [b, rem];
    }
    r.add({
      phase: 'end',
      title: `最大公约数为 ${a}`,
      explanation: '第二个数为 0 时，第一个数就是结果。本示例约定 gcd(0,0)=0。',
      metrics: [{ label: '结果', value: a }],
      panels: [
        { kind: 'formula', title: '终止条件', expression: `gcd(${a}, 0)`, result: String(a) },
        { kind: 'table', title: '计算记录', columns: ['a', 'b', '商', '余数'], rows: history },
      ],
    });
    return { frames: r.frames, output: String(a), summary: '最大公约数', result: a };
  }
  if (id === 'fast-power') {
    const mod = BigInt(input.mod);
    let base = BigInt(input.a) % mod,
      power = input.b,
      answer = 1n % mod,
      bit = 0;
    const bits = input.b.toString(2).split(''),
      history: (string | number)[][] = [];
    const add = (phase: string, title: string, explanation: string, formula?: ScenePanel) =>
      r.add({
        phase,
        title,
        explanation,
        metrics: [
          { label: '剩余指数', value: power },
          { label: '当前结果', value: answer.toString() },
        ],
        panels: [
          {
            kind: 'row',
            title: '指数二进制（高位在左，从右侧低位处理）',
            values: bits,
            active: power > 0 ? [bits.length - 1 - bit] : [],
          },
          {
            kind: 'table',
            title: '运算状态',
            columns: ['轮次', '当前底数', '本轮低位', '累计结果'],
            rows: history,
          },
          ...(formula ? [formula] : []),
        ],
      });
    add('start', '把指数拆成二进制位', '需要时乘入当前底数，每轮底数平方，指数减半。');
    while (power > 0) {
      const low = power % 2;
      history.push([bit, base.toString(), low, answer.toString()]);
      add('bit', `检查第 ${bit} 个低位：${low}`, '低位为 1 才乘入结果。');
      r.frames[r.frames.length - 1].prediction = {
        question: '这一位是否需要乘入结果？',
        choices: [
          { id: 'multiply', label: '需要乘入' },
          { id: 'skip', label: '跳过乘入' },
        ],
        answer: low ? 'multiply' : 'skip',
      };
      if (low) {
        const before = answer;
        answer = (answer * base) % mod;
        add('multiply', '更新累计结果', '每次乘法后都取模，模型使用精确整数运算。', {
          kind: 'formula',
          title: '乘入这一位',
          expression: `(${before} × ${base}) mod ${mod}`,
          result: answer.toString(),
        });
      }
      const before = base;
      base = (base * base) % mod;
      power = Math.floor(power / 2);
      add('square', '底数平方，指数减半', '准备处理下一位。', {
        kind: 'formula',
        title: '准备下一位的底数',
        expression: `(${before} × ${before}) mod ${mod}`,
        result: base.toString(),
      });
      bit++;
    }
    add('end', `模幂结果为 ${answer}`, '指数为 0 时，结果按乘法单位元 1 取模；模数为 1 时结果为 0。');
    return {
      frames: r.frames,
      output: answer.toString(),
      summary: '精确模幂结果',
      result: answer.toString(),
    };
  }
  const n = input.limit,
    composite = Array(n + 1).fill(false) as boolean[];
  composite[0] = composite[1] = true;
  let writes = 0,
    visits = 0;
  const add = (
    phase: string,
    title: string,
    explanation: string,
    current?: number,
    marked?: number,
    complete = false
  ) =>
    r.add({
      phase,
      title,
      explanation,
      metrics: [
        { label: '标记合数', value: writes },
        { label: '访问倍数', value: visits },
      ],
      panels: [
        {
          kind: 'sieve',
          title: `筛选 2—${n} 的素数`,
          limit: n,
          composite,
          current,
          marked,
          complete,
          caption: '未标记的数先作为候选；筛选完成后，剩下的候选就是素数。',
        },
      ],
    });
  add('start', '0 和 1 不是素数', '从 2 开始，跳过已被较小因子筛掉的数。');
  for (let p = 2; p * p <= n; p++) {
    if (composite[p]) continue;
    add('prime', `使用素数 ${p} 作为筛因子`, `从 ${p}² = ${p * p} 开始；更小倍数已被较小因子处理。`, p);
    for (let k = p * p; k <= n; k += p) {
      visits++;
      if (!composite[k]) {
        composite[k] = true;
        writes++;
        add('mark', `标记 ${k} 为合数`, `${k} 是 ${p} 的倍数。`, p, k);
      } else add('skip', `${k} 已被标记`, '无需重复写入标记。', p, k);
    }
  }
  const primes = Array.from({ length: n - 1 }, (_, i) => i + 2).filter((i) => !composite[i]);
  add(
    'end',
    `找到 ${primes.length} 个素数`,
    '所有未被标记的候选都已确认是素数。',
    undefined,
    undefined,
    true
  );
  return { frames: r.frames, output: primes.join(' '), summary: '筛选得到的素数', result: primes };
}
