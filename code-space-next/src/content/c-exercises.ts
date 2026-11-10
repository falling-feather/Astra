import { cMain as c, type Exercise } from './course-types.ts';
export const cExercises: Record<string, Exercise> = {
  'pointer-parameters': {
    id: 'pointer-swap',
    revision: 1,
    title: '用指针交换输入的两个整数',
    task: '读取两个整数 a、b，补全 swap(int*,int*)，交换后输出 a b。主程序必须调用 swap；自测核对实际输出，不以关键词判断实现。',
    constraints: '−1000 ≤ a,b ≤ 1000；允许两值相同。',
    starter: c(
      'int a = 0, b = 0;\nscanf("%d %d", &a, &b);\nswap(&a, &b);\nprintf("%d %d\\n", a, b);',
      'void swap(int *a, int *b) {\n    /* 修改指针所指的两个整数 */\n}'
    ),
    solution: c(
      'int a = 0, b = 0;\nscanf("%d %d", &a, &b);\nswap(&a, &b);\nprintf("%d %d\\n", a, b);',
      'void swap(int *a, int *b) {\n    int saved = *a;\n    *a = *b;\n    *b = saved;\n}'
    ),
    hints: ['先保存 *a，而不是保存 a。', '交换的是目标对象的值；交换本地指针变量不会改调用方整数。'],
    explanation: '参数复制地址值，解引用定位调用方两个整数。临时整数保留第一次写入之前的原值。',
    cases: [
      { name: '普通正数', input: '2 9', output: '9 2\n' },
      { name: '一正一负', input: '-3 7', output: '7 -3\n' },
      { name: '相等值', input: '5 5', output: '5 5\n' },
    ],
  },
  strings: {
    id: 'digit-count',
    revision: 1,
    title: '扫描字符，统计数字',
    task: '读取一行长度不超过 60 的 ASCII 文本，输出其中数字字符 0 到 9 的数量。空行输出 0。',
    constraints: '输入可含空格；换行不算内容；使用容量 64 的字符数组。',
    starter: c(
      'char text[64] = {0};\nif (!fgets(text, sizeof text, stdin)) return 1;\nint count = 0;\n/* 遍历到零字符并统计数字 */\nprintf("%d\\n", count);'
    ),
    solution: c(
      "char text[64] = {0};\nif (!fgets(text, sizeof text, stdin)) return 1;\nint count = 0;\nfor (size_t i = 0; text[i] != '\\0'; i++) {\n    if (text[i] >= '0' && text[i] <= '9') count++;\n}\nprintf(\"%d\\n\", count);"
    ),
    hints: ['以零字符作为遍历结束条件。', "ASCII 数字字符从 '0' 到 '9' 连续排列；两个边界都要包含。"],
    explanation:
      'fgets 保留可容纳的换行，换行不是数字因此不会被计数。空行、全数字和混合文本共同检查边界与筛选条件。',
    cases: [
      { name: '空行', input: '\n', output: '0\n' },
      { name: '数字边界', input: '0123456789\n', output: '10\n' },
      { name: '混合文本', input: 'A1 B20 x9!\n', output: '4\n' },
    ],
  },
  'dynamic-memory': {
    id: 'heap-average',
    revision: 1,
    title: '动态数组的总和',
    task: '输入 n，随后输入 n 个整数；动态申请数组，读取后求和输出，最后释放。n=0 时输出 0，不申请零大小存储。',
    constraints: '0 ≤ n ≤ 10；每个值在 −100 到 100。自测核对结果，仍需在内存视图中检查释放。',
    starter: c('int n = 0;\nscanf("%d", &n);\n/* 处理 n=0，再申请、读取、求和、释放 */'),
    solution: c(
      'int n = 0;\nscanf("%d", &n);\nif (n == 0) { printf("0\\n"); return 0; }\nint *values = malloc((size_t)n * sizeof *values);\nif (!values) return 1;\nint total = 0;\nfor (int i = 0; i < n; i++) {\n    scanf("%d", &values[i]);\n    total += values[i];\n}\nprintf("%d\\n", total);\nfree(values);'
    ),
    hints: [
      '零元素单独处理，避免依赖零大小申请规则。',
      '申请 n*sizeof *values，检查成功后才能写入；每条正常路径都应结束所有权。',
    ],
    explanation:
      '动态数组大小由运行时输入决定。按顺序写入并累加，读取前已经初始化；释放是资源契约的一部分，不能只根据输出判断。',
    cases: [
      { name: '空数组', input: '0', output: '0\n' },
      { name: '单个负数', input: '1\n-5', output: '-5\n' },
      { name: '正负混合', input: '4\n3 -2 7 0', output: '8\n' },
    ],
  },
  'linked-list': {
    id: 'linked-total',
    revision: 1,
    title: '沿链表求和并清理',
    task: '读取 n 和 n 个整数，创建单向链表，输出节点值之和，最后释放全部节点。可以头插，求和不依赖输入顺序。',
    constraints: '0 ≤ n ≤ 8；每值在 −100 到 100。',
    starter: c(
      'int n = 0;\nscanf("%d", &n);\nstruct Node *head = NULL;\n/* 创建、遍历、释放链表 */',
      'struct Node { int value; struct Node *next; };'
    ),
    solution: c(
      'int n = 0;\nscanf("%d", &n);\nstruct Node *head = NULL;\nfor (int i = 0; i < n; i++) {\n    int value = 0;\n    scanf("%d", &value);\n    struct Node *node = malloc(sizeof *node);\n    if (!node) {\n        while (head) { struct Node *next = head->next; free(head); head = next; }\n        return 1;\n    }\n    node->value = value;\n    node->next = head;\n    head = node;\n}\nint sum = 0;\nfor (struct Node *p = head; p; p = p->next) sum += p->value;\nprintf("%d\\n", sum);\nwhile (head) {\n    struct Node *next = head->next;\n    free(head);\n    head = next;\n}',
      'struct Node { int value; struct Node *next; };'
    ),
    hints: [
      '头插时，先让新节点 next 指向旧 head，再更新 head。',
      '清理先保存 next；不要 free(head) 后再访问 head->next。',
    ],
    explanation:
      '头插让逻辑顺序反转，但求和不受影响。空链表、单节点和多个正负节点分别检验终止条件、连接和累计。',
    cases: [
      { name: '空链表', input: '0', output: '0\n' },
      { name: '单节点', input: '1\n7', output: '7\n' },
      { name: '多个节点', input: '4\n2 -3 5 1', output: '5\n' },
    ],
  },
  'function-pointers': {
    id: 'callback-transform',
    revision: 1,
    title: '用回调选择平方或立方',
    task: '输入 mode 和 x。mode 为 2 时输出 x 的平方，为 3 时输出立方。通过类型为 int(*)(int) 的回调选择运算。',
    constraints: 'mode∈{2,3}，−10 ≤ x ≤ 10；自测不会检查代码关键词。',
    starter: c(
      'int mode = 0, x = 0;\nscanf("%d %d", &mode, &x);\n/* 选择函数指针并输出调用结果 */',
      'int square(int x) { return x * x; }\nint cube(int x) { return x * x * x; }'
    ),
    solution: c(
      'int mode = 0, x = 0;\nscanf("%d %d", &mode, &x);\nint (*operation)(int) = mode == 2 ? square : cube;\nprintf("%d\\n", operation(x));',
      'int square(int x) { return x * x; }\nint cube(int x) { return x * x * x; }'
    ),
    hints: ['两个函数签名应兼容。', '选择函数的地址，而不是先计算某一个固定函数的结果。'],
    explanation: '选择策略与执行策略分开。回调变量保存可调用目标，实际参数在调用时传入。',
    cases: [
      { name: '负数平方', input: '2 -3', output: '9\n' },
      { name: '正数立方', input: '3 4', output: '64\n' },
      { name: '零', input: '3 0', output: '0\n' },
    ],
  },
  'file-records': {
    id: 'file-sum',
    revision: 1,
    title: '统计虚拟数据文件',
    task: '从虚拟文件 numbers.txt 逐行读取整数，输出总和。文件可能为空。不要从标准输入读取这些数。',
    constraints: '每行一个合法整数；最多 10 行，每值绝对值不超过 100。',
    starter: c('FILE *file = fopen("numbers.txt", "r");\nif (!file) return 1;\n/* 按行读取、求和、关闭 */'),
    solution: c(
      'FILE *file = fopen("numbers.txt", "r");\nif (!file) return 1;\nchar line[64] = {0};\nlong sum = 0;\nwhile (fgets(line, sizeof line, file)) sum += strtol(line, NULL, 10);\nfclose(file);\nprintf("%ld\\n", sum);'
    ),
    hints: ['fgets 返回 NULL 表示当前没有读到下一行。', '每次测试有独立虚拟文件；空文件的和应为 0。'],
    explanation:
      '本题输入契约已保证整数合法，重点是文件循环与资源关闭。更宽松的真实输入还需结束指针和范围校验。',
    cases: [
      { name: '空文件', input: '', files: { 'numbers.txt': '' }, output: '0\n' },
      { name: '单行', input: '', files: { 'numbers.txt': '-8\n' }, output: '-8\n' },
      { name: '多行', input: '', files: { 'numbers.txt': '10\n-2\n7\n' }, output: '15\n' },
    ],
  },
  project: {
    id: 'score-report',
    revision: 1,
    title: '输出一份成绩统计',
    task: '读入 n 和 n 个成绩，输出最低分、最高分与两位小数的平均分，三个结果以一个空格分隔。',
    constraints: '1 ≤ n ≤ 10；0 ≤ 成绩 ≤ 100；格式例：60 100 80.00。',
    starter: c(
      'int n = 0, values[10] = {0};\nscanf("%d", &n);\nfor (int i = 0; i < n; i++) scanf("%d", &values[i]);\n/* 统计并输出 */'
    ),
    solution: c(
      'int n = 0, values[10] = {0};\nscanf("%d", &n);\nfor (int i = 0; i < n; i++) scanf("%d", &values[i]);\nint low = values[0], high = values[0], total = 0;\nfor (int i = 0; i < n; i++) {\n    total += values[i];\n    if (values[i] < low) low = values[i];\n    if (values[i] > high) high = values[i];\n}\nprintf("%d %d %.2f\\n", low, high, (double)total / n);'
    ),
    hints: ['最小值与最大值都从首元素开始。', '平均值使用 (double)total/n；用 %.2f 控制两位小数显示。'],
    explanation: '非空契约保证首元素存在。单元素检查初始化，一般输入检查统计，零分检查数值边界。',
    cases: [
      { name: '单人成绩', input: '1\n75', output: '75 75 75.00\n' },
      { name: '普通班组', input: '3\n60 80 100', output: '60 100 80.00\n' },
      { name: '含零分', input: '4\n0 1 2 3', output: '0 3 1.50\n' },
    ],
  },
};
