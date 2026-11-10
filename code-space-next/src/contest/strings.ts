import type { TextInput, TrieInput, Recorder, ContestResult, ScenePanel } from './types.ts';
export function solveKMP(input: TextInput, r: Recorder): ContestResult {
  const text = Array.from(input.text),
    pattern = Array.from(input.pattern),
    pi = Array(pattern.length).fill(0) as number[],
    matches: number[] = [];
  let checks = 0;
  const build = (phase: string, title: string, explanation: string, i: number, j: number) =>
    r.add({
      phase,
      title,
      explanation,
      metrics: [
        { label: '字符比较', value: checks },
        { label: '当前匹配长度', value: j },
      ],
      panels: [
        { kind: 'row', title: '模式串字符', values: pattern, indexBase: 0, active: [i, j] },
        { kind: 'row', title: '前缀函数 pi[i]', values: pi, indexBase: 0, active: [i] },
      ],
    });
  for (let i = 1; i < pattern.length; i++) {
    let j = pi[i - 1];
    while (j > 0 && pattern[i] !== pattern[j]) {
      checks++;
      build(
        'failure',
        `前缀长度从 ${j} 回退到 ${pi[j - 1]}`,
        '利用已经计算过的前缀函数，尝试更短的相同前后缀。',
        i,
        j
      );
      j = pi[j - 1];
    }
    checks++;
    if (pattern[i] === pattern[j]) j++;
    pi[i] = j;
    build(
      'prefix',
      `pi[${i}] = ${j}`,
      '它表示以该位置结尾的前缀中，最长相同真前后缀的长度。',
      i,
      Math.max(0, j - 1)
    );
  }
  let j = 0;
  const scan = (phase: string, title: string, explanation: string, i: number, offset: number, activeJ = j) =>
    r.add({
      phase,
      title,
      explanation,
      metrics: [
        { label: '已命中', value: matches.length },
        { label: '字符比较', value: checks },
      ],
      panels: [
        {
          kind: 'strings',
          title: '文本与模式对齐（下标从 0 开始）',
          text,
          pattern,
          offset,
          textActive: i,
          patternActive: activeJ,
          matches,
          caption: '模式失配时只回退 j，文本指针 i 不回头。',
        },
        {
          kind: 'row',
          title: '前缀函数',
          values: pi,
          indexBase: 0,
          active: activeJ >= 0 && activeJ < pi.length ? [activeJ] : [],
        },
        { kind: 'row', title: '已经找到的起始下标', values: matches },
      ],
    });
  scan('start', '前缀函数准备完成', '开始扫描文本，继续复用模式串内部的重复信息。', 0, 0);
  for (let i = 0; i < text.length; i++) {
    while (j > 0 && text[i] !== pattern[j]) {
      checks++;
      const old = j;
      j = pi[j - 1];
      scan('fallback', `匹配长度 ${old} → ${j}`, '保留已知的重复前后缀，文本位置不回退。', i, i - j);
    }
    checks++;
    const same = text[i] === pattern[j];
    scan(
      'compare',
      `比较文本[${i}] 与模式[${j}]`,
      same ? '字符相同，匹配长度将增加。' : '匹配长度为 0，继续下一个文本字符。',
      i,
      i - j
    );
    r.frames[r.frames.length - 1].prediction = {
      question: '当前两个字符是否匹配？',
      choices: [
        { id: 'same', label: '相同，延长匹配' },
        { id: 'different', label: '不同，继续处理' },
      ],
      answer: same ? 'same' : 'different',
    };
    if (same) j++;
    if (j === pattern.length) {
      matches.push(i - pattern.length + 1);
      scan(
        'found',
        `在下标 ${matches.at(-1)} 找到一个匹配`,
        '记录后仍继续查找，重叠的匹配也不会遗漏。',
        i,
        i - pattern.length + 1,
        pattern.length - 1
      );
      j = pi[j - 1];
    }
  }
  scan(
    'end',
    matches.length ? `找到 ${matches.length} 个匹配` : '文本中没有匹配',
    '输出全部匹配起点，无匹配时输出 -1。',
    text.length,
    Math.max(0, text.length - j),
    -1
  );
  return {
    frames: r.frames,
    output: matches.length ? matches.join(' ') : '-1',
    summary: '所有匹配的起始下标',
    result: { positions: matches, prefix: pi },
  };
}
interface TrieNode {
  id: number;
  parent?: number;
  char: string;
  children: Record<string, number>;
  end: number;
}
export function solveTrie(input: TrieInput, r: Recorder): ContestResult {
  const nodes: TrieNode[] = [{ id: 0, char: '根', children: {}, end: 0 }],
    path: number[] = [0];
  let inserted = 0;
  const add = (phase: string, title: string, explanation: string, current = 0) =>
    r.add({
      phase,
      title,
      explanation,
      metrics: [
        { label: '节点数', value: nodes.length },
        { label: '已插入单词', value: inserted },
      ],
      panels: [
        {
          kind: 'tree',
          title: '共享前缀的字典树',
          nodes: nodes.map((node) => ({
            id: `t${node.id}`,
            label: node.char,
            parent: node.parent === undefined ? undefined : `t${node.parent}`,
            terminal: node.end > 0,
            detail: node.end ? `结尾 ×${node.end}` : '',
            state: node.id === current ? 'current' : path.includes(node.id) ? 'chosen' : undefined,
          })),
          edges: nodes
            .filter((node) => node.parent !== undefined)
            .map((node) => ({
              id: `t${node.parent}-${node.id}`,
              from: `t${node.parent}`,
              to: `t${node.id}`,
              directed: true,
              state: path.includes(node.id) ? 'chosen' : undefined,
            })),
        },
        { kind: 'row', title: '待插入的单词', values: input.words },
        { kind: 'row', title: '当前路径节点', values: path },
      ],
    });
  add('start', '从一个根节点开始', '路径表示前缀；只有结尾标记才能证明完整单词存在。');
  for (const word of input.words) {
    let cur = 0;
    path.splice(0, path.length, 0);
    for (const char of word) {
      if (nodes[cur].children[char] === undefined) {
        const id = nodes.length;
        nodes[cur].children[char] = id;
        nodes.push({ id, parent: cur, char, children: {}, end: 0 });
        cur = id;
        path.push(cur);
        add('create', `创建字符 ${char} 的分支`, '缺少的前缀路径才新建，已有路径直接共享。', cur);
      } else {
        cur = nodes[cur].children[char];
        path.push(cur);
        add('reuse', `复用字符 ${char} 的分支`, '多个单词可以共享同一个前缀。', cur);
      }
    }
    nodes[cur].end++;
    inserted++;
    add('terminal', `标记完整单词 ${word}`, '重复插入会增加结尾计数，不会把整条路径重复新建。', cur);
  }
  let cur = 0,
    missing = false;
  path.splice(0, path.length, 0);
  for (const char of input.query) {
    const next = nodes[cur].children[char];
    if (next === undefined) {
      missing = true;
      add('missing', `缺少下一字符 ${char}`, '这条路径不存在，完整单词和此前缀都不存在。', cur);
      break;
    }
    cur = next;
    path.push(cur);
    add('query', `沿字符 ${char} 向下`, '走到路径末尾以后，还需要检查结尾标记。', cur);
  }
  const status = missing ? 'NONE' : nodes[cur].end > 0 ? 'WORD' : 'PREFIX';
  add(
    'end',
    status === 'WORD'
      ? '查询到完整单词'
      : status === 'PREFIX'
        ? '只有前缀，没有完整单词'
        : '没有这条前缀路径',
    `模板输出 ${status}；WORD、PREFIX、NONE 表达不同的查询结果。`,
    cur
  );
  return {
    frames: r.frames,
    output: status,
    summary: '字典树查询状态',
    result: {
      status,
      nodes: nodes.map((node) => ({
        id: node.id,
        parent: node.parent ?? -1,
        char: node.char,
        end: node.end,
      })),
    },
  };
}
