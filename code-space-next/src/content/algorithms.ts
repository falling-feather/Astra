import type { AlgorithmId } from '../types.ts';

export interface AlgorithmQuiz {
  question: string;
  choices: string[];
  answer: number;
  explanation: string;
}
export interface AlgorithmTopic {
  name: string;
  group: '基础排序' | '分治排序' | '查找';
  family: 'sort' | 'search';
  requiresSorted: boolean;
  title: string;
  subtitle: string;
  overview: string;
  prerequisite: string;
  invariant: string;
  steps: [string, string, string];
  best: string;
  average: string;
  worst: string;
  space: string;
  stability: string;
  complexityNote: string;
  pitfalls: string[];
  experiment: { title: string; values: number[]; target?: number; observe: string };
  quiz: AlgorithmQuiz[];
  source: { title: string; url: string };
  pseudocode: string;
  counter: { label: string; field: 'swaps' | 'reductions' | 'writes' };
}

export const algorithmTopics: Record<AlgorithmId, AlgorithmTopic> = {
  bubble: {
    name: '冒泡排序',
    group: '基础排序',
    family: 'sort',
    requiresSorted: false,
    title: '较大的数，逐步走向右侧。',
    subtitle: '比较相邻元素，观察每一次交换。',
    overview: '沿数组逐对比较，让较大的元素向右移动。一轮结束后，一个最大的待排元素就到达了最终位置。',
    prerequisite: '数组下标、双层循环、交换两个值',
    invariant: '已经完成的每轮扫描，都会把待排部分的最大值放到右端；右侧已归位部分不再参与比较。',
    steps: ['比较相邻元素', '逆序时才交换', '缩短下一轮范围'],
    best: 'O(n)',
    average: 'O(n²)',
    worst: 'O(n²)',
    space: 'O(1)',
    stability: '稳定',
    complexityNote:
      '这里采用“整轮没有交换就结束”的优化。有序输入只需一轮扫描；逆序输入仍会产生二次量级的比较与交换。',
    pitfalls: [
      '相等时也交换，会破坏稳定性；本页只在左值严格大于右值时交换。',
      '内层循环不能访问 a[n]；每轮的右边界还会逐渐左移。',
    ],
    experiment: {
      title: '观察提前结束',
      values: [1, 2, 3, 4, 5],
      observe: '比较次数为 4、交换次数为 0；确认为什么不必继续扫描。',
    },
    quiz: [
      {
        question: '已升序的 5 个数，在本页实现中需要多少次比较？',
        choices: ['4 次', '10 次', '0 次'],
        answer: 0,
        explanation: '仍需检查 4 对相邻元素，才能确认这一轮没有交换并提前结束。',
      },
      {
        question: '相等元素保持原始先后次序，需要怎样处理？',
        choices: ['相等也交换', '只交换严格逆序的一对', '每轮反转数组'],
        answer: 1,
        explanation: '本页用严格大于判断；相等元素不会越过彼此。可打开“原始位置”观察。',
      },
      {
        question: '一轮扫描以后，可以确定什么？',
        choices: ['整个数组已排序', '所有较小值已在左端', '待排部分的最大值到了右端'],
        answer: 2,
        explanation: '整轮相邻比较把较大的数不断向右传递，所以右端的最大值可以退出下一轮。',
      },
    ],
    source: { title: '冒泡排序', url: 'https://oi-wiki.org/basic/bubble-sort/' },
    pseudocode:
      'for each round:\n    for each adjacent pair:\n        if left > right:\n            swap(left, right)\n    if no swap: stop',
    counter: { label: '交换', field: 'swaps' },
  },
  selection: {
    name: '选择排序',
    group: '基础排序',
    family: 'sort',
    requiresSorted: false,
    title: '先找到最小值，再把它放好。',
    subtitle: '比较、更新候选位置，最后才交换。',
    overview: '把数组分为已排与待排两部分。每轮扫描待排部分，找出一个最小值，再与当前待填位置交换。',
    prerequisite: '数组遍历、最小值下标、交换',
    invariant: '左侧已排前缀始终是当前最小的一批元素；本轮候选位置保存已扫描区域里的最小值。',
    steps: ['扫描待排部分', '更新最小值位置', '交换并扩展前缀'],
    best: 'O(n²)',
    average: 'O(n²)',
    worst: 'O(n²)',
    space: 'O(1)',
    stability: '不稳定（本页交换式实现）',
    complexityNote: '即使输入已经有序，每轮仍扫描剩余部分。n 个元素固定比较 n(n−1)/2 次，但交换最多 n−1 次。',
    pitfalls: [
      '更新最小值的位置不等于立即交换；扫描结束后才进行这一轮的交换。',
      '远距离交换可能改变相等元素的先后次序，不宜直接用于需要稳定性的场景。',
    ],
    experiment: {
      title: '找出稳定性的反例',
      values: [2, 2, 1],
      observe: '打开原始位置。第一次交换后，两个 2 的原始先后顺序会颠倒。',
    },
    quiz: [
      {
        question: '5 个数已经有序，选择排序仍要比较几次？',
        choices: ['4 次', '10 次', '5 次'],
        answer: 1,
        explanation: '扫描长度依次为 4、3、2、1，合计 10 次，输入有序也不会省去这些扫描。',
      },
      {
        question: '发现更小的元素后，应首先做什么？',
        choices: ['记住新的最小值位置', '立刻结束排序', '把整个数组反转'],
        answer: 0,
        explanation: '还需要检查剩余元素；候选下标暂时更新，真正交换发生在本轮末尾。',
      },
      {
        question: '交换式选择排序为什么可能不稳定？',
        choices: ['它没有循环', '它总是比较相邻元素', '远距离交换可能跨过相等元素'],
        answer: 2,
        explanation: '例如带原始身份的 [2₀, 2₁, 1₂]，首轮交换得到 [1₂, 2₁, 2₀]。',
      },
    ],
    source: { title: '选择排序', url: 'https://oi-wiki.org/basic/selection-sort/' },
    pseudocode:
      'for i from 0 to n - 2:\n    best = i\n    for j from i + 1 to n - 1:\n        if a[j] < a[best]: best = j\n    swap(a[i], a[best])',
    counter: { label: '交换', field: 'swaps' },
  },
  insertion: {
    name: '插入排序',
    group: '基础排序',
    family: 'sort',
    requiresSorted: false,
    title: '在有序的一侧，找到自己的位置。',
    subtitle: '把下一个元素，逐步插入左侧的有序部分。',
    overview: '从一个已排序的前缀开始，依次取下一个元素，让它向左越过比自己大的元素，直到找到合适位置。',
    prerequisite: '数组下标、循环条件、已有序的概念',
    invariant: '开始第 i 轮时，前 i 个元素已经有序；本轮只需把新元素插进去。',
    steps: ['取下一个元素', '向左比较并交换', '扩大有序前缀'],
    best: 'O(n)',
    average: 'O(n²)',
    worst: 'O(n²)',
    space: 'O(1)',
    stability: '稳定',
    complexityNote:
      '本页使用相邻交换式插入，便于跟踪元素身份。几乎有序时需要的移动很少；逆序时每个新元素都可能移到最左端。',
    pitfalls: [
      '读取 a[j−1] 之前先判断 j > 0，避免访问负下标。',
      '只有左值严格更大才继续移动；使用 >= 会改变相等元素的顺序。',
    ],
    experiment: {
      title: '比较有序与逆序',
      values: [1, 2, 3, 5, 4],
      observe: '只有最后一个元素需要向左移动，观察“几乎有序”怎样减少交换。',
    },
    quiz: [
      {
        question: '每轮开始时，哪一部分已经有序？',
        choices: ['右侧后缀', '左侧前缀', '只保证最后一个元素'],
        answer: 1,
        explanation: '插入排序不断扩大左侧有序区域，右侧仍等待处理。',
      },
      {
        question: '为什么几乎有序的数据适合插入排序？',
        choices: ['所有比较都被省略', '不需要保存数据', '多数元素只需少量向左移动'],
        answer: 2,
        explanation: '已经在合适位置附近的元素，很快就能停止内层循环。',
      },
      {
        question: 'j 为 0 时还能读取 a[j−1] 吗？',
        choices: ['不能，应先检查边界', '能，下标会自动回绕', '只在 C 中可以'],
        answer: 0,
        explanation: '这是访问数组左侧之外的位置；示例循环先检查 j > 0。',
      },
    ],
    source: { title: '插入排序', url: 'https://oi-wiki.org/basic/insertion-sort/' },
    pseudocode:
      'for i from 1 to n - 1:\n    j = i\n    while j > 0 and a[j - 1] > a[j]:\n        swap(a[j - 1], a[j])\n        j = j - 1',
    counter: { label: '交换', field: 'swaps' },
  },
  merge: {
    name: '归并排序',
    group: '分治排序',
    family: 'sort',
    requiresSorted: false,
    title: '让两段有序数据，合成更大的秩序。',
    subtitle: '先合并长度为 1 的段，再让段长逐轮倍增。',
    overview:
      '归并排序把排序任务分成小段。两段内部有序时，只需不断取两端当前较小者，就能合成一段更大的有序结果。',
    prerequisite: '有序序列、双指针、辅助数组',
    invariant: '每轮开始时，每个长度不超过 width 的段已分别有序；合并后得到长度不超过 2×width 的有序段。',
    steps: ['确定两段有序区域', '比较段首并放入临时区', '写回并扩大段长'],
    best: 'O(n log n)',
    average: 'O(n log n)',
    worst: 'O(n log n)',
    space: 'O(n)',
    stability: '稳定（相等时先取左段）',
    complexityNote:
      '本页采用自底向上的归并，段长按 1、2、4…增加。每层合并处理 O(n) 个元素，层数为 O(log n)；临时区需要 O(n) 空间。',
    pitfalls: [
      '两个值相等时优先取左段，才能保留原始先后顺序。',
      '末尾可能不足完整段长；当一段取完，另一段的剩余元素仍须全部写入临时区。',
    ],
    experiment: {
      title: '观察奇数长度的尾段',
      values: [7, 2, 5, 2, 1, 6, 3],
      observe: '关注末尾不足一段时的处理，以及相等的两个 2 在归并后的原始位置。',
    },
    quiz: [
      {
        question: '两段段首数值相等时，怎样保留稳定性？',
        choices: ['先取右段', '先取左段', '随机选择'],
        answer: 1,
        explanation: '左段的元素原本更靠前，相等时先取它就不会让两个相等元素逆序。',
      },
      {
        question: '标准辅助数组版本需要多少额外空间？',
        choices: ['O(1)', 'O(log n)', 'O(n)'],
        answer: 2,
        explanation: '合并时需要容纳与待合并段等长的结果；最大一段可以覆盖整个数组。',
      },
      {
        question: '某段已经取完，另一段还有元素，接下来呢？',
        choices: ['依次写入剩余元素', '丢弃剩余元素', '结束整个排序'],
        answer: 0,
        explanation: '剩余段自身有序，可以直接接到临时结果后面。',
      },
    ],
    source: { title: '归并排序', url: 'https://oi-wiki.org/basic/merge-sort/' },
    pseudocode:
      'width = 1\nwhile width < n:\n    for each two adjacent runs:\n        compare their heads\n        take smaller into buffer\n        copy buffer back\n    width = width * 2',
    counter: { label: '写回原数组', field: 'writes' },
  },
  linear: {
    name: '顺序查找',
    group: '查找',
    family: 'search',
    requiresSorted: false,
    title: '逐项检查，也是一种可靠的策略。',
    subtitle: '从左到右检查每一个候选位置，找到就停止。',
    overview: '把每个下标都视为一个候选答案，逐个检查该位置是否等于目标。它不要求数据事先有序。',
    prerequisite: '数组遍历、相等判断、返回下标',
    invariant: '检查位置 i 之前，所有更早的位置都已被排除；首次命中时，得到的就是最靠左的匹配。',
    steps: ['检查当前位置', '命中则返回下标', '未命中就继续'],
    best: 'O(1)',
    average: 'O(n)',
    worst: 'O(n)',
    space: 'O(1)',
    stability: '不适用；返回第一个匹配下标',
    complexityNote:
      '最好在首项命中；最坏要检查全部元素。一次查找不需要先排序，但重复查询时可以比较预处理与查询的总成本。',
    pitfalls: [
      '找不到时应返回 -1 等约定值，下标 0 本身是合法结果。',
      '本页在首次命中后停止；“找到任意一个”和“找到全部匹配”是不同的任务。',
    ],
    experiment: {
      title: '寻找重复值中的第一次命中',
      values: [4, 1, 4, 2, 4],
      target: 4,
      observe: '即使后面还有两个 4，也应在下标 0 停止。',
    },
    quiz: [
      {
        question: '顺序查找要求数组事先有序吗？',
        choices: ['必须升序', '必须降序', '不要求有序'],
        answer: 2,
        explanation: '逐项检查覆盖了全部候选位置，有序不是它的前置条件。',
      },
      {
        question: '在 [4,1,4] 中查找 4，本页返回什么？',
        choices: ['0', '2', '-1'],
        answer: 0,
        explanation: '从左到右首次命中在下标 0，后面的 4 不再参与检查。',
      },
      {
        question: '目标不在长度为 n 的数组中，需要检查几项？',
        choices: ['约 log n 项', 'n 项', '1 项'],
        answer: 1,
        explanation: '没有任何位置命中，必须把所有候选都排除才能判断不存在。',
      },
    ],
    source: { title: '枚举（逐项检查思路）', url: 'https://oi-wiki.org/basic/enumerate/' },
    pseudocode: 'for i from 0 to n - 1:\n    if a[i] == target:\n        return i\nreturn -1',
    counter: { label: '已排除位置', field: 'reductions' },
  },
  binary: {
    name: '二分查找',
    group: '查找',
    family: 'search',
    requiresSorted: true,
    title: '每一次判断，都让范围缩小一半。',
    subtitle: '在有序数组中，根据中间位置排除一半可能。',
    overview: '利用有序性判断目标还可能出现在哪一侧，每轮只保留仍可能包含目标的区间。',
    prerequisite: '升序数组、闭区间、整数中点',
    invariant: '如果目标存在，它必定仍在闭区间 [left,right] 内；每次失败的比较都会严格缩小这个区间。',
    steps: ['取区间中点', '比较并缩小范围', '命中或区间变空'],
    best: 'O(1)',
    average: 'O(log n)',
    worst: 'O(log n)',
    space: 'O(1)',
    stability: '不适用；重复值可能命中其中任意一个',
    complexityNote:
      '这里是迭代式闭区间查找。每轮大致减半，额外空间只保存几个下标；若原数据无序，排序的成本也要另算。',
    pitfalls: [
      '本页使用 left <= right，并更新为 mid±1；混用其他区间写法可能遗漏边界或无法结束。',
      '普通命中版不保证最左匹配；寻找首个或末个匹配需要不同的边界维护。',
    ],
    experiment: {
      title: '查找不存在的边界目标',
      values: [1, 3, 5, 7, 9],
      target: 0,
      observe: '目标小于最小值，观察 right 如何一直向左，最终使区间为空。',
    },
    quiz: [
      {
        question: '要在本页使用二分查找，输入应满足什么？',
        choices: ['元素必须互不相同', '数组已经升序', '长度必须是偶数'],
        answer: 1,
        explanation: '有序性让我们能够排除一半区间；重复值和奇数长度都可以处理。',
      },
      {
        question: 'a[mid] 小于目标时，闭区间 left 应更新成什么？',
        choices: ['mid', 'mid − 1', 'mid + 1'],
        answer: 2,
        explanation: 'mid 及其左侧都已经排除，新的候选应从 mid + 1 开始。',
      },
      {
        question: '数组包含重复目标时，普通二分保证返回最左下标吗？',
        choices: ['不保证', '总能保证', '只能返回最右下标'],
        answer: 0,
        explanation: '当前算法首次命中即返回；最左匹配需要在命中后继续向左收缩。',
      },
    ],
    source: { title: '二分', url: 'https://oi-wiki.org/basic/binary/' },
    pseudocode:
      'left = 0; right = n - 1\nwhile left <= right:\n    mid = left + (right - left) // 2\n    if a[mid] == target: return mid\n    if a[mid] < target: left = mid + 1\n    else: right = mid - 1\nreturn -1',
    counter: { label: '区间收缩', field: 'reductions' },
  },
};

export const algorithmGroups = ['基础排序', '分治排序', '查找'] as const;
export const oiWikiComplexity = 'https://oi-wiki.org/basic/complexity/';
