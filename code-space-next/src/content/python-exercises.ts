import type { Exercise } from './course-types.ts';
export const pythonExercises: Record<string, Exercise> = {
  classes: {
    id: 'account-deposit',
    revision: 1,
    title: '让账户自己管理余额',
    task: '输入初始非负余额 balance 和整数 amount，各占一行。补全 Account.deposit：非负金额累加，负金额忽略。输出最终余额。',
    constraints: '0≤balance≤1000，−1000≤amount≤1000。',
    starter:
      'class Account:\n    def __init__(self, balance):\n        self.balance = balance\n    def deposit(self, amount):\n        # 非负才更新余额\n        pass\n\naccount = Account(int(input()))\naccount.deposit(int(input()))\nprint(account.balance)',
    solution:
      'class Account:\n    def __init__(self, balance):\n        self.balance = balance\n    def deposit(self, amount):\n        if amount >= 0:\n            self.balance += amount\n\naccount = Account(int(input()))\naccount.deposit(int(input()))\nprint(account.balance)',
    hints: ['方法通过 self.balance 修改当前实例。', '先验证 amount，再更新；负数保持原状态。'],
    explanation: '余额属于对象状态，入账规则由方法维护。负数用例确保接口不会无意减少余额。',
    cases: [
      { name: '正常入账', input: '100\n25', output: '125\n' },
      { name: '零金额', input: '0\n0', output: '0\n' },
      { name: '拒绝负数', input: '50\n-20', output: '50\n' },
    ],
  },
  dicts: {
    id: 'word-frequency',
    revision: 1,
    title: '稳定输出词频',
    task: '读取一行由空格分隔的英文单词，按字典序输出每个不同单词及次数，各占一行。空行不输出任何内容。',
    constraints: '最多 12 个小写 ASCII 单词；不含标点。',
    starter: 'words = input().split()\ncounts = {}\n# 计数，再按排序后的键输出\n',
    solution:
      'words = input().split()\ncounts = {}\nfor word in words:\n    counts[word] = counts.get(word, 0) + 1\nfor word in sorted(counts):\n    print(word, counts[word])',
    hints: ['缺失键计数从零开始。', '先完成计数，再 sorted(counts) 产生稳定的键顺序。'],
    explanation: '字典保存频次，排序负责展示；两者职责不同，不能依赖输入顺序恰好等于字典序。',
    cases: [
      { name: '空行', input: '\n', output: '' },
      { name: '单个单词', input: 'star', output: 'star 1\n' },
      { name: '乱序重复', input: 'b a b c a b', output: 'a 2\nb 3\nc 1\n' },
    ],
  },
  comprehensions: {
    id: 'even-squares',
    revision: 1,
    title: '筛选偶数再映射平方',
    task: '读取一行整数，保持原顺序，仅输出其中偶数的平方，以一个空格分隔。没有结果时输出空行。',
    constraints: '最多 12 个整数，每值在 −20 到 20。',
    starter: 'values = list(map(int, input().split()))\n# 生成结果并输出\n',
    solution:
      'values = list(map(int, input().split()))\nresult = [x * x for x in values if x % 2 == 0]\nprint(" ".join(map(str, result)))',
    hints: ['负偶数仍满足 x%2==0。', 'join 需要字符串序列，空序列产生空文本。'],
    explanation: '筛选条件决定保留哪些输入，映射表达式决定保留下来的项变成什么，顺序按原输入保留。',
    cases: [
      { name: '全奇数', input: '1 3 -5', output: '\n' },
      { name: '含零', input: '0 2 4', output: '0 4 16\n' },
      { name: '正负混合', input: '-4 3 -2 5 6', output: '16 4 36\n' },
    ],
  },
  generators: {
    id: 'squares-stream',
    revision: 1,
    title: '逐项生成平方数',
    task: '读入 n，补全生成器 squares(n)，依次 yield 从 0 到 n−1 的平方。输出用空格分隔的一行。',
    constraints: '0≤n≤10；自测核对输出，另需用回放观察 yield。',
    starter:
      'def squares(n):\n    # 逐项 yield 平方\n    yield from ()\n\nn = int(input())\nprint(" ".join(map(str, squares(n))))',
    solution:
      'def squares(n):\n    for i in range(n):\n        yield i * i\n\nn = int(input())\nprint(" ".join(map(str, squares(n))))',
    hints: ['range(n) 不包含 n。', '每轮 yield 一个值，而非 return 一个固定值后退出。'],
    explanation: '生成器把产出与消费分开。零长度、单项与多项检查边界；执行回放还应体现每次暂停和恢复。',
    cases: [
      { name: '零项', input: '0', output: '\n' },
      { name: '一项', input: '1', output: '0\n' },
      { name: '五项', input: '5', output: '0 1 4 9 16\n' },
    ],
  },
  json: {
    id: 'json-pass-count',
    revision: 1,
    title: '读取 JSON 生成及格报告',
    task: '读取虚拟文件 scores.json，其中是成绩整数列表。输出 >=60 的人数，并把相同人数写入 report.txt，末尾换行。',
    constraints: '最多 10 个合法成绩，范围 0..100；JSON 保证语法和结构合法。',
    starter: 'import json\n\n# 读取 scores.json，统计并输出，生成 report.txt\n',
    solution:
      'import json\n\nwith open("scores.json", encoding="utf-8") as file:\n    scores = json.load(file)\ncount = sum(score >= 60 for score in scores)\nprint(count)\nwith open("report.txt", "w", encoding="utf-8") as file:\n    file.write(str(count) + "\\n")',
    hints: ['json.load 接受打开的文件对象。', '及格包含 60；用 with 写出报告并确保退出时关闭。'],
    explanation: '检查同时核对标准输出与生成的虚拟文件，避免只打印正确结果却遗漏保存报告。',
    cases: [
      {
        name: '空记录',
        input: '',
        files: { 'scores.json': '[]' },
        output: '0\n',
        expectedFiles: { 'report.txt': '0\n' },
      },
      {
        name: '临界成绩',
        input: '',
        files: { 'scores.json': '[59,60,61]' },
        output: '2\n',
        expectedFiles: { 'report.txt': '2\n' },
      },
      {
        name: '全及格',
        input: '',
        files: { 'scores.json': '[80,100]' },
        output: '2\n',
        expectedFiles: { 'report.txt': '2\n' },
      },
    ],
  },
  project: {
    id: 'gradebook-report',
    revision: 1,
    title: '完成成绩簿的更新与统计',
    task: '第一行输入记录数 n，随后 n 行每行 name score。同名记录覆盖旧成绩。输出及格姓名（字典序、空格分隔），再输出两位小数平均分。空成绩簿第一行为空、平均分 0.00。',
    constraints: '0≤n≤8；name 是 ASCII 单词，score 在 0..100。',
    starter:
      'class GradeBook:\n    def __init__(self):\n        self.scores = {}\n    def put(self, name, score):\n        # 更新记录\n        pass\n    def passed(self):\n        return []\n    def average(self):\n        return 0.0\n\nbook = GradeBook()\nfor _ in range(int(input())):\n    name, score = input().split()\n    book.put(name, int(score))\nprint(" ".join(book.passed()))\nprint(f"{book.average():.2f}")',
    solution:
      'class GradeBook:\n    def __init__(self):\n        self.scores = {}\n    def put(self, name, score):\n        self.scores[name] = score\n    def passed(self):\n        return sorted(name for name, score in self.scores.items() if score >= 60)\n    def average(self):\n        return sum(self.scores.values()) / len(self.scores) if self.scores else 0.0\n\nbook = GradeBook()\nfor _ in range(int(input())):\n    name, score = input().split()\n    book.put(name, int(score))\nprint(" ".join(book.passed()))\nprint(f"{book.average():.2f}")',
    hints: ['字典按姓名更新，人数是唯一键的数量。', '空数据先处理，再除以人数；排序只用于输出姓名。'],
    explanation: '同名更新会影响最终平均值但不增加唯一人数。对象方法只处理数据，输入输出留在主流程。',
    cases: [
      { name: '空簿', input: '0', output: '\n0.00\n' },
      { name: '一般记录', input: '3\nNova 50\nAstra 80\nLuna 60', output: 'Astra Luna\n63.33\n' },
      { name: '同名更新', input: '3\nAstra 20\nNova 100\nAstra 80', output: 'Astra Nova\n90.00\n' },
    ],
  },
};
