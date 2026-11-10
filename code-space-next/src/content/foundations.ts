import type { Language } from '../types.ts';

export const languageNames: Record<Language, string> = {
  c: 'C',
  python: 'Python',
  java: 'Java',
  javascript: 'JavaScript',
  cpp: 'C++17',
};
export const languageFiles: Record<Language, string> = {
  c: 'main.c',
  python: 'main.py',
  java: 'Main.java',
  javascript: 'main.js',
  cpp: 'main.cpp',
};
export type FoundationId =
  | 'output'
  | 'input'
  | 'types'
  | 'sequence'
  | 'branch'
  | 'loops'
  | 'nested'
  | 'functions'
  | 'scope'
  | 'arrays'
  | 'traversal'
  | 'practice';
export interface FoundationLesson {
  id: FoundationId;
  title: string;
  short: string;
  summary: string;
  goal: string;
  minutes: number;
  question: string;
  experiment: string;
  explanation: string;
  input: string;
  codes: Record<Language, string>;
  distinctions: Record<'c' | 'python' | 'java', string>;
}
const cMain = (body: string, extra = '') =>
  `#include <stdio.h>\n\n${extra}${extra ? '\n' : ''}int main(void) {\n${body
    .split('\n')
    .map((s) => `    ${s}`)
    .join('\n')}\n    return 0;\n}`;
const cppMain = (body: string, extra = '') =>
  `#include <bits/stdc++.h>\nusing namespace std;\n\n${extra}${extra ? '\n' : ''}int main() {\n${body
    .split('\n')
    .map((s) => '    ' + s)
    .join('\n')}\n    return 0;\n}`;
const javaMain = (body: string, extra = '') =>
  `import java.util.Scanner;\n\npublic class Main {\n${extra ? extra + '\n' : ''}    public static void main(String[] args) {\n${body
    .split('\n')
    .map((s) => `        ${s}`)
    .join('\n')}\n    }\n}`;
const distinctions = {
  c: '变量有明确的静态类型；查看实际作用域中的类型和值。',
  python: '名称绑定到对象；观察运行时的值及其类型。',
  java: '局部变量具有静态类型；方法与类共同组织程序。',
};
export const foundationLessons: FoundationLesson[] = [
  {
    id: 'output',
    title: '第一次与程序对话',
    short: '认识输出',
    summary: '让一句话从代码走进输出窗口。',
    goal: '区分源代码与标准输出，认识程序的执行入口。',
    minutes: 6,
    question: '输出窗口会出现哪一句话？',
    experiment: '把问候语改成自己的句子，再运行一次。',
    explanation: '输出语句把值交给标准输出。引号界定字符串本身，不会跟着内容一起输出。',
    input: '',
    codes: {
      cpp: cppMain('cout << "Hello, Astra!\\n";'),
      c: cMain('printf("Hello, Astra!\\n");'),
      python: 'print("Hello, Astra!")',
      java: javaMain('System.out.println("Hello, Astra!");'),
      javascript: 'print("Hello, Astra!");',
    },
    distinctions: {
      c: '从 main 进入程序，printf 负责格式化输出，\\n 表示换行。',
      python: 'print() 输出内容并默认换行，不需要书写 main 入口。',
      java: '执行从 main 方法开始，System.out.println 输出并换行。',
    },
  },
  {
    id: 'input',
    title: '让程序读懂你的输入',
    short: '读取一个整数',
    summary: '输入文本，转换成整数，再存入变量。',
    goal: '理解标准输入、数值转换和变量之间的关系。',
    minutes: 10,
    question: '输入 18 后，变量 age 中会存下什么？',
    experiment: '将标准输入改为 27，观察 age 和输出如何一起改变。',
    explanation:
      '标准输入提供文本。读取整数需要按规则转换；C 的 %d、Python 的 int() 和 Java 的 nextInt() 以不同方式完成这个任务。',
    input: '18',
    codes: {
      cpp: cppMain('int age = 0;\nif (!(cin >> age)) return 1;\ncout << age << "\\n";'),
      c: cMain('int age;\nif (scanf("%d", &age) != 1) return 1;\nprintf("%d\\n", age);'),
      python: 'age = int(input())\nprint(age)',
      java: javaMain(
        'Scanner sc = new Scanner(System.in);\nint age = sc.nextInt();\nSystem.out.println(age);'
      ),
      javascript: 'var age = parseInt(input(), 10);\nprint(age);',
    },
    distinctions: {
      c: '先声明 int age，再用 %d 读取整数；&age 提供接收数据的位置。',
      python: 'input() 首先得到字符串，再通过 int() 显式转为整数。',
      java: 'Scanner 从 System.in 读取，nextInt() 转换下一个整数。',
    },
  },
  {
    id: 'types',
    title: '数据怎样住进变量',
    short: '变量与类型',
    summary: '给值取名字，也认识值的类型。',
    goal: '识别整数与小数，观察初始化后的变量状态。',
    minutes: 10,
    question: 'age 与 height 分别保存哪一种数据？',
    experiment: '把 age 改为 21，保持 height 不变，观察哪些数据发生变化。',
    explanation:
      '类型决定数据能够怎样表示与运算。静态类型语言在声明处约束类型，Python 在运行时确定对象类型。',
    input: '',
    codes: {
      cpp: cppMain(
        'int age = 18;\ndouble height = 1.65;\ncout << age << " " << fixed << setprecision(2) << height << "\\n";'
      ),
      c: cMain('int age = 18;\ndouble height = 1.65;\nprintf("%d %.2f\\n", age, height);'),
      python: 'age = 18\nheight = 1.65\nprint(age, height)',
      java: javaMain('int age = 18;\ndouble height = 1.65;\nSystem.out.println(age + " " + height);'),
      javascript: 'var age = 18;\nvar height = 1.65;\nprint(age, height);',
    },
    distinctions,
  },
  {
    id: 'sequence',
    title: '顺序，决定结果',
    short: '顺序结构',
    summary: '一条语句的结果，会成为下一条语句的起点。',
    goal: '区分赋值前后的状态，逐步跟踪计算过程。',
    minutes: 8,
    question: 'score 先为 2，再增加 3，最后输出多少？',
    experiment: '交换两条赋值语句，先预测结果，再运行检验。',
    explanation: '程序按顺序执行。赋值使用当前已经存在的值，执行后，新的值会影响后续语句。',
    input: '',
    codes: {
      cpp: cppMain('int score = 2;\nscore = score + 3;\ncout << score << "\\n";'),
      c: cMain('int score = 2;\nscore = score + 3;\nprintf("%d\\n", score);'),
      python: 'score = 2\nscore = score + 3\nprint(score)',
      java: javaMain('int score = 2;\nscore = score + 3;\nSystem.out.println(score);'),
      javascript: 'var score = 2;\nscore = score + 3;\nprint(score);',
    },
    distinctions,
  },
  {
    id: 'branch',
    title: '让程序做一次选择',
    short: '条件分支',
    summary: '一次真假判断，选择不同的执行路径。',
    goal: '看到条件的求值，以及实际进入的分支。',
    minutes: 12,
    question: 'score 为 72 时，程序会输出 pass 还是 retry？',
    experiment: '将 score 改成 59，再改成 60，检查边界处的路径。',
    explanation: 'if 检查条件是否成立。只有选中的分支会执行；边界值 60 能帮助我们区分 >= 与 >。',
    input: '',
    codes: {
      cpp: cppMain(
        'int score = 72;\nif (score >= 60) {\n    cout << "pass\\n";\n} else {\n    cout << "retry\\n";\n}'
      ),
      c: cMain(
        'int score = 72;\nif (score >= 60) {\n    printf("pass\\n");\n} else {\n    printf("retry\\n");\n}'
      ),
      python: 'score = 72\nif score >= 60:\n    print("pass")\nelse:\n    print("retry")',
      java: javaMain(
        'int score = 72;\nif (score >= 60) {\n    System.out.println("pass");\n} else {\n    System.out.println("retry");\n}'
      ),
      javascript: 'var score = 72;\nif (score >= 60) {\n  print("pass");\n} else {\n  print("retry");\n}',
    },
    distinctions,
  },
  {
    id: 'loops',
    title: '循环与边界',
    short: '循环与边界',
    summary: '判断何时继续，也理解为什么结束。',
    goal: '跟踪条件、循环体与再次判断，解释一次边界变化。',
    minutes: 15,
    question: 'count 从 0 开始，循环结束后会变成多少？',
    experiment: '将 < 3 改为 <= 3，预测新的结果，并与上一次运行比较。',
    explanation:
      'while 在每一轮开始前检查条件。条件为假时不会再次进入循环体。< 与 <= 的差别，会改变边界值是否参与循环。',
    input: '',
    codes: {
      cpp: cppMain('int count = 0;\nwhile (count < 3) {\n    count += 1;\n}\ncout << count << "\\n";'),
      c: cMain('int count = 0;\nwhile (count < 3) {\n    count += 1;\n}\nprintf("%d\\n", count);'),
      python: 'count = 0\nwhile count < 3:\n    count += 1\nprint(count)',
      java: javaMain('int count = 0;\nwhile (count < 3) {\n    count += 1;\n}\nSystem.out.println(count);'),
      javascript: 'var count = 0;\nwhile (count < 3) {\n  count += 1;\n}\nprint(count);',
    },
    distinctions,
  },
  {
    id: 'nested',
    title: '两层循环，怎样前进',
    short: '嵌套循环',
    summary: '观察外层与内层循环的配合。',
    goal: '解释为什么 3 轮外循环与 2 轮内循环会累加 6 次。',
    minutes: 15,
    question: 'total 最终是 3、5，还是 6？',
    experiment: '把内层次数从 2 改为 4，比较 total 的变化。',
    explanation:
      '每次外层循环开始，内层循环都会重新从自己的起点执行。跟踪 i、j 和 total，能看清每一次累加属于哪一轮。',
    input: '',
    codes: {
      cpp: cppMain(
        'int total = 0;\nfor (int i = 0; i < 3; i++) {\n    for (int j = 0; j < 2; j++) {\n        total += 1;\n    }\n}\ncout << total << "\\n";'
      ),
      c: cMain(
        'int total = 0;\nfor (int i = 0; i < 3; i++) {\n    for (int j = 0; j < 2; j++) {\n        total += 1;\n    }\n}\nprintf("%d\\n", total);'
      ),
      python: 'total = 0\nfor i in range(3):\n    for j in range(2):\n        total += 1\nprint(total)',
      java: javaMain(
        'int total = 0;\nfor (int i = 0; i < 3; i++) {\n    for (int j = 0; j < 2; j++) total++;\n}\nSystem.out.println(total);'
      ),
      javascript:
        'var total = 0;\nfor (var i = 0; i < 3; i++) {\n  for (var j = 0; j < 2; j++) {\n    total++;\n  }\n}\nprint(total);',
    },
    distinctions,
  },
  {
    id: 'functions',
    title: '函数与返回值',
    short: '函数与返回值',
    summary: '跟随一个值，进入函数，再回到调用处。',
    goal: '分清实参、形参、函数作用域和返回值。',
    minutes: 15,
    question: 'n 是 3，twice(n) 会把什么交还给 result？',
    experiment: '把 n 改成 5，在调用处步入函数，再观察返回后的 result。',
    explanation:
      '调用函数时，实参的值传给形参。函数拥有自己的作用域；return 将结果交回调用处，调用方再完成赋值。',
    input: '',
    codes: {
      cpp: cppMain(
        'int n = 3;\nint result = twice(n);\ncout << result << "\\n";',
        'int twice(int value) {\n    return value * 2;\n}\n'
      ),
      c: cMain(
        'int n = 3;\nint result = twice(n);\nprintf("%d\\n", result);',
        'int twice(int value) {\n    return value * 2;\n}\n'
      ),
      python: 'def twice(value):\n    return value * 2\n\nn = 3\nresult = twice(n)\nprint(result)',
      java: javaMain(
        'int n = 3;\nint result = twice(n);\nSystem.out.println(result);',
        '    static int twice(int value) {\n        return value * 2;\n    }'
      ),
      javascript:
        'function twice(value) {\n  return value * 2;\n}\nvar n = 3;\nvar result = twice(n);\nprint(result);',
    },
    distinctions,
  },
  {
    id: 'scope',
    title: '同一个名字，不同的空间',
    short: '作用域',
    summary: '观察函数内部的改变是否影响调用方。',
    goal: '区分两个作用域中的同名值，解释参数与返回值。',
    minutes: 12,
    question: '函数内部加一以后，调用方的 n 会变吗？',
    experiment: '让函数加 2，再比较 n 与 result。',
    explanation:
      '这个例子传递整数值。函数内对形参重新赋值，不会把调用方的整数变量一起改掉。返回值需要由调用方接收。',
    input: '',
    codes: {
      cpp: cppMain(
        'int n = 10;\nint result = addOne(n);\ncout << n << " " << result << "\\n";',
        'int addOne(int n) {\n    n = n + 1;\n    return n;\n}\n'
      ),
      c: cMain(
        'int n = 10;\nint result = addOne(n);\nprintf("%d %d\\n", n, result);',
        'int addOne(int n) {\n    n = n + 1;\n    return n;\n}\n'
      ),
      python: 'def add_one(n):\n    n = n + 1\n    return n\n\nn = 10\nresult = add_one(n)\nprint(n, result)',
      java: javaMain(
        'int n = 10;\nint result = addOne(n);\nSystem.out.println(n + " " + result);',
        '    static int addOne(int n) {\n        return n + 1;\n    }'
      ),
      javascript:
        'function addOne(n) {\n  n = n + 1;\n  return n;\n}\nvar n = 10;\nvar result = addOne(n);\nprint(n, result);',
    },
    distinctions,
  },
  {
    id: 'arrays',
    title: '给一组数据排好位置',
    short: '数组与下标',
    summary: '一组数据，用下标找到其中一项。',
    goal: '理解从 0 开始的下标，区分位置与数值。',
    minutes: 12,
    question: 'values[2] 对应第三个元素，它是多少？',
    experiment: '将下标改为 0、1 或 4，观察读取到的值。',
    explanation:
      '下标表示位置。长度为 5 的这组数据，有效下标从 0 到 4。超出范围时，各语言的行为并不相同，不能依赖越界结果。',
    input: '',
    codes: {
      cpp: cppMain(
        'vector<int> values = {5, 2, 8, 1, 6};\nint chosen = values[2];\ncout << chosen << "\\n";'
      ),
      c: cMain('int values[5] = {5, 2, 8, 1, 6};\nint chosen = values[2];\nprintf("%d\\n", chosen);'),
      python: 'values = [5, 2, 8, 1, 6]\nchosen = values[2]\nprint(chosen)',
      java: javaMain('int[] values = {5, 2, 8, 1, 6};\nint chosen = values[2];\nSystem.out.println(chosen);'),
      javascript: 'var values = [5, 2, 8, 1, 6];\nvar chosen = values[2];\nprint(chosen);',
    },
    distinctions,
  },
  {
    id: 'traversal',
    title: '沿着数组，逐项累加',
    short: '遍历与累加',
    summary: '把下标、当前元素和累计值联系起来。',
    goal: '解释 total 每次更新时使用了哪一个元素。',
    minutes: 15,
    question: '5、2、8、1、6 的总和是多少？',
    experiment: '修改数组中的一个值，预测总和增加了多少。',
    explanation:
      '遍历让程序依次访问每一个元素。累计变量保留之前的结果，再加入当前元素。观察下标和 total，就能解释每一次更新。',
    input: '',
    codes: {
      cpp: cppMain(
        'vector<int> values = {5, 2, 8, 1, 6};\nint total = 0;\nfor (int i = 0; i < static_cast<int>(values.size()); i++) {\n    total += values[i];\n}\ncout << total << "\\n";'
      ),
      c: cMain(
        'int values[5] = {5, 2, 8, 1, 6};\nint total = 0;\nfor (int i = 0; i < 5; i++) {\n    total += values[i];\n}\nprintf("%d\\n", total);'
      ),
      python: 'values = [5, 2, 8, 1, 6]\ntotal = 0\nfor value in values:\n    total += value\nprint(total)',
      java: javaMain(
        'int[] values = {5, 2, 8, 1, 6};\nint total = 0;\nfor (int value : values) total += value;\nSystem.out.println(total);'
      ),
      javascript:
        'var values = [5, 2, 8, 1, 6];\nvar total = 0;\nfor (var i = 0; i < values.length; i++) {\n  total += values[i];\n}\nprint(total);',
    },
    distinctions,
  },
  {
    id: 'practice',
    title: '从输入走到结果',
    short: '综合小实验',
    summary: '把输入、变量和循环串成一个完整程序。',
    goal: '用标准输入决定循环次数，解释最后的结果。',
    minutes: 18,
    question: '输入 4，程序会执行几次加一？',
    experiment: '分别输入 0、1 和 5，比较轨迹中循环体执行的次数。',
    explanation:
      '这一课组合之前的输入转换、变量初始化、条件判断和重复执行。先用小输入验证边界，再查看完整运行。',
    input: '4',
    codes: {
      cpp: cppMain(
        'int target = 0;\nif (!(cin >> target)) return 1;\nint count = 0;\nwhile (count < target) {\n    count++;\n}\ncout << count << "\\n";'
      ),
      c: cMain(
        'int target;\nif (scanf("%d", &target) != 1) return 1;\nint count = 0;\nwhile (count < target) {\n    count++;\n}\nprintf("%d\\n", count);'
      ),
      python: 'target = int(input())\ncount = 0\nwhile count < target:\n    count += 1\nprint(count)',
      java: javaMain(
        'Scanner sc = new Scanner(System.in);\nint target = sc.nextInt();\nint count = 0;\nwhile (count < target) count++;\nSystem.out.println(count);'
      ),
      javascript:
        'var target = parseInt(input(), 10);\nvar count = 0;\nwhile (count < target) {\n  count++;\n}\nprint(count);',
    },
    distinctions,
  },
];
