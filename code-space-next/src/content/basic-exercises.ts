import { cMain, javaMain, type CourseLanguage, type Exercise } from './course-types.ts';

export function basicExercises(language: CourseLanguage): Record<string, Exercise> {
  const wrap = (c: string, p: string, j: string) =>
    language === 'c' ? cMain(c) : language === 'python' ? p : javaMain(j);
  const cases = (rows: [string, string, string][]) =>
    rows.map(([name, input, output]) => ({ name, input, output }));
  return {
    input: {
      id: 'double-input',
      revision: 1,
      title: '读入，再翻倍',
      task: '读入一个整数 n，输出 2 × n，末尾换行。输入不会包含提示词，输出也不要添加提示词。',
      constraints: '−1000 ≤ n ≤ 1000；标准输入只有一个整数。',
      starter: wrap(
        'int n = 0;\n/* 读取 n，并输出它的两倍 */',
        '# 读入整数 n，再输出两倍\n',
        'Scanner sc = new Scanner(System.in);\n// 读取 n，并输出它的两倍'
      ),
      solution: wrap(
        'int n = 0;\nif (scanf("%d", &n) != 1) return 1;\nprintf("%d\\n", 2 * n);',
        'n = int(input())\nprint(2 * n)',
        'Scanner sc = new Scanner(System.in);\nint n = sc.nextInt();\nSystem.out.println(2 * n);'
      ),
      hints: ['先把标准输入里的文本转换为整数。', '乘法的结果交给输出语句，不要输出字符串 "2*n"。'],
      explanation: '输入、计算和输出是三个步骤。负数与零验证程序是否真的使用输入，而不是写死示例答案。',
      cases: cases([
        ['正整数', '7', '14\n'],
        ['零', '0', '0\n'],
        ['负整数', '-8', '-16\n'],
      ]),
    },
    branch: {
      id: 'grade-boundary',
      revision: 1,
      title: '在及格线做判断',
      task: '读入整数成绩 score。大于等于 60 输出 pass，否则输出 retry。只输出这一行。',
      constraints: '0 ≤ score ≤ 100；恰好 60 分属于 pass。',
      starter: wrap(
        'int score = 0;\nscanf("%d", &score);\n/* 根据 score 判断 */',
        'score = int(input())\n# 根据 score 判断\n',
        'Scanner sc = new Scanner(System.in);\nint score = sc.nextInt();\n// 根据 score 判断'
      ),
      solution: wrap(
        'int score = 0;\nscanf("%d", &score);\nif (score >= 60) printf("pass\\n");\nelse printf("retry\\n");',
        'score = int(input())\nif score >= 60:\n    print("pass")\nelse:\n    print("retry")',
        'Scanner sc = new Scanner(System.in);\nint score = sc.nextInt();\nif (score >= 60) System.out.println("pass");\nelse System.out.println("retry");'
      ),
      hints: ['先写清楚：60 分应该进入哪个分支？', '条件需要包含等号。两个输出分支互斥。'],
      explanation: '59、60、100 覆盖不及格、临界值和高分，能暴露把 >= 写成 > 的问题。',
      cases: cases([
        ['低于边界', '59', 'retry\n'],
        ['恰好及格', '60', 'pass\n'],
        ['满分', '100', 'pass\n'],
      ]),
    },
    loops: {
      id: 'sum-range',
      revision: 1,
      title: '累加 1 到 n',
      task: '读入非负整数 n，使用循环计算从 1 到 n 的整数和。n 为 0 时输出 0。',
      constraints: '0 ≤ n ≤ 30；练习目标是理解循环，页面只核对输出，不检查是否使用循环。',
      starter: wrap(
        'int n = 0, total = 0;\nscanf("%d", &n);\n/* 累加 1 到 n */\nprintf("%d\\n", total);',
        'n = int(input())\ntotal = 0\n# 累加 1 到 n\nprint(total)',
        'Scanner sc = new Scanner(System.in);\nint n = sc.nextInt();\nint total = 0;\n// 累加 1 到 n\nSystem.out.println(total);'
      ),
      solution: wrap(
        'int n = 0, total = 0;\nscanf("%d", &n);\nfor (int i = 1; i <= n; i++) total += i;\nprintf("%d\\n", total);',
        'n = int(input())\ntotal = 0\nfor i in range(1, n + 1):\n    total += i\nprint(total)',
        'Scanner sc = new Scanner(System.in);\nint n = sc.nextInt();\nint total = 0;\nfor (int i = 1; i <= n; i++) total += i;\nSystem.out.println(total);'
      ),
      hints: [
        '累计值从 0 开始；每一轮把当前整数加入累计值。',
        '检查终止边界是否把 n 自己算进去了，且 n=0 时循环应执行零轮。',
      ],
      explanation:
        '循环不变式：处理 i 之前，total 保存 1 到 i−1 的和。循环结束后，已经包含 1 到 n 的全部项。',
      cases: cases([
        ['空区间', '0', '0\n'],
        ['单项', '1', '1\n'],
        ['一般输入', '10', '55\n'],
      ]),
    },
    functions: {
      id: 'absolute-function',
      revision: 1,
      title: '把绝对值封装为函数',
      task: '补全 magnitude 函数，返回整数 x 的绝对值。主程序读入 x 并输出 magnitude(x)。',
      constraints: '−1000 ≤ x ≤ 1000；不涉及最小有符号整数取负溢出。',
      starter:
        language === 'c'
          ? cMain(
              'int x = 0;\nscanf("%d", &x);\nprintf("%d\\n", magnitude(x));',
              'int magnitude(int x) {\n    /* 返回绝对值 */\n    return 0;\n}'
            )
          : language === 'python'
            ? 'def magnitude(x):\n    # 返回绝对值\n    return 0\n\nx = int(input())\nprint(magnitude(x))'
            : 'import java.util.*;\npublic class Main {\n    static int magnitude(int x) {\n        // 返回绝对值\n        return 0;\n    }\n    public static void main(String[] args) {\n        int x = new Scanner(System.in).nextInt();\n        System.out.println(magnitude(x));\n    }\n}',
      solution:
        language === 'c'
          ? cMain(
              'int x = 0;\nscanf("%d", &x);\nprintf("%d\\n", magnitude(x));',
              'int magnitude(int x) {\n    if (x < 0) return -x;\n    return x;\n}'
            )
          : language === 'python'
            ? 'def magnitude(x):\n    if x < 0:\n        return -x\n    return x\n\nx = int(input())\nprint(magnitude(x))'
            : 'import java.util.*;\npublic class Main {\n    static int magnitude(int x) {\n        if (x < 0) return -x;\n        return x;\n    }\n    public static void main(String[] args) {\n        int x = new Scanner(System.in).nextInt();\n        System.out.println(magnitude(x));\n    }\n}',
      hints: ['负数需要改变符号；非负数保持原值。', '函数要 return 计算结果，主程序负责输出。'],
      explanation: '函数返回的是数据。把输入输出留在 main 或顶层，计算函数更容易独立测试和复用。',
      cases: cases([
        ['负数', '-9', '9\n'],
        ['零', '0', '0\n'],
        ['正数', '12', '12\n'],
      ]),
    },
    traversal: {
      id: 'maximum-negative',
      revision: 1,
      title: '在一组数中寻找最大值',
      task: '输入第一行是 n，第二行是 n 个整数。输出最大值。必须正确处理全为负数的数组。',
      constraints: '1 ≤ n ≤ 10；每个整数在 −1000 到 1000 之间。',
      starter: wrap(
        'int n = 0, values[10] = {0};\nscanf("%d", &n);\nfor (int i = 0; i < n; i++) scanf("%d", &values[i]);\n/* 计算并输出最大值 */',
        'n = int(input())\nvalues = list(map(int, input().split()))\n# 计算并输出最大值\n',
        'Scanner sc = new Scanner(System.in);\nint n = sc.nextInt();\nint[] values = new int[n];\nfor (int i = 0; i < n; i++) values[i] = sc.nextInt();\n// 计算并输出最大值'
      ),
      solution: wrap(
        'int n = 0, values[10] = {0};\nscanf("%d", &n);\nfor (int i = 0; i < n; i++) scanf("%d", &values[i]);\nint best = values[0];\nfor (int i = 1; i < n; i++) if (values[i] > best) best = values[i];\nprintf("%d\\n", best);',
        'n = int(input())\nvalues = list(map(int, input().split()))\nbest = values[0]\nfor value in values[1:n]:\n    if value > best:\n        best = value\nprint(best)',
        'Scanner sc = new Scanner(System.in);\nint n = sc.nextInt();\nint[] values = new int[n];\nfor (int i = 0; i < n; i++) values[i] = sc.nextInt();\nint best = values[0];\nfor (int i = 1; i < n; i++) if (values[i] > best) best = values[i];\nSystem.out.println(best);'
      ),
      hints: [
        '不要把最大值初始化为 0，全负数时会出错。',
        '用第一个元素初始化 best，再从第二个元素开始比较。',
      ],
      explanation:
        '处理第 i 个元素前，best 是已处理前缀的最大值。非空条件保证 values[0] 存在，空数组需要另行设计契约。',
      cases: cases([
        ['单元素', '1\n-5', '-5\n'],
        ['全为负数', '4\n-7 -2 -9 -3', '-2\n'],
        ['含重复最大值', '5\n3 8 2 8 0', '8\n'],
      ]),
    },
  };
}
