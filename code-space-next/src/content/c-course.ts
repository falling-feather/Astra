import { basics } from './basics.ts';
import { cMain as c, q, unit, type Course } from './course-types.ts';
import { cExercises } from './c-exercises.ts';

const advanced = [
  unit({
    id: 'operators',
    title: '运算、逻辑与短路求值',
    summary: '区分整数除法、比较和逻辑运算，理解求值是否发生。',
    prerequisites: ['types'],
    objectives: ['解释整数除法与余数', '利用短路保护后续操作'],
    sections: [
      [
        '运算由操作数类型共同决定',
        '两个整数相除得到整数商，小数部分向零截断；余数与被除数同号。需要小数结果时应在除法发生之前转换操作数。括号可以表达分组，但不要把优先级、结合方向与操作数求值顺序混为一谈。',
      ],
      [
        '短路是控制流程的一部分',
        '&& 左侧为假时不求右侧，|| 左侧为真时不求右侧。可以先检查分母不为零，再执行除法。按位 & 与逻辑 && 具有不同语义；避免在同一表达式中无序地多次修改同一个标量对象。',
      ],
    ],
    pitfalls: ['7/2 已经得到整数 3，再转为 double 也无法恢复 3.5。', '不要编写 i++ + i++ 这样的未定义行为。'],
    observe: ['对比整除与浮点除法，观察短路后的 safe。'],
    experiment: '把 denominator 改为 0，说明右侧除法为什么不执行。',
    code: c(
      'int numerator = 7;\nint quotient = numerator / 2;\ndouble exact = (double)numerator / 2;\nint denominator = 2;\nint safe = denominator != 0 && numerator / denominator > 2;\nprintf("%d %.1f %d\\n", quotient, exact, safe);'
    ),
    expectedOutput: '3 3.5 1\n',
    quiz: [
      q(
        '得到 7 除以 2 的小数结果应写？',
        ['(double)(7/2)', '(double)7/2', '7/2'],
        1,
        '转换必须发生在除法之前；整数除法已丢弃小数部分，事后转换不会补回它。'
      ),
      q(
        '0 && expression 中右侧会执行吗？',
        ['会', '不会', '只执行一半'],
        1,
        '逻辑与具有短路规则，左侧为假时结果已确定，因此不会计算右侧表达式。'
      ),
    ],
  }),
  unit({
    id: 'conversions',
    title: '类型转换与数值边界',
    summary: '识别整数提升、显式转换和取值范围，减少“看似正确”的数值错误。',
    prerequisites: ['operators'],
    objectives: ['区分转换与显示格式', '认识有符号溢出及无符号回绕'],
    sections: [
      [
        '转换可能丢失信息',
        '从浮点数转换为整数会向零截断，前提是截断后的值能由目标整数类型表示；超出范围不可依赖。由窄类型转换为宽类型通常用于扩大可表达范围，但混合有符号和无符号运算可能使比较产生意外结果。',
      ],
      [
        '范围是接口的一部分',
        'C 不保证 int 在所有平台都是相同位数，标准头 limits.h 描述实现范围。本工作台的地址来自 Wasm 线性内存。无符号运算按模回绕，而有符号整数溢出属于未定义行为，不能当成可移植算法。',
      ],
    ],
    pitfalls: ['printf 的格式必须与实参类型匹配。', '不应把当前浏览器中的类型大小假定为所有 C 平台的规则。'],
    observe: ['检查转换前后的类型与值，验证 -3.8 向零截断。'],
    experiment: '将 x 改成 3.8，再改成 -0.8，观察截断方向。',
    code: c(
      'double x = -3.8;\nint whole = (int)x;\nunsigned int u = 0;\nu = u - 1;\nprintf("%d %d\\n", whole, u > 0);'
    ),
    expectedOutput: '-3 1\n',
    quiz: [
      q(
        '(int)-3.8 的结果为？',
        ['-4', '-3', '4'],
        1,
        '在结果可表示的条件下，浮点转整数丢弃小数部分，方向是向零而不是向下取整。'
      ),
      q(
        '有符号整数溢出可以用作稳定回绕吗？',
        ['可以', '不可以，属于未定义行为', '等同于字符串拼接'],
        1,
        'C 的有符号整数溢出是未定义行为；无符号模运算的规定不能直接套到有符号整数。'
      ),
    ],
  }),
  unit({
    id: 'switch',
    title: 'switch、多分支与贯穿',
    summary: '为离散选项选择路径，理解 case 标签与 break。',
    prerequisites: ['branch'],
    objectives: ['编写离散整数分支', '识别贯穿执行与 default'],
    sections: [
      [
        '标签决定从哪里进入',
        'switch 计算一次控制表达式，再跳到匹配的 case；无匹配时可进入 default。case 是进入位置的标签，不是自动隔离的独立分支。传统 C switch 主要处理整数或枚举值，不能直接以字符串内容作为 case。',
      ],
      [
        'break 决定在哪里离开',
        '若一个 case 的末尾没有 break 或 return，控制会继续执行后续代码，这称为贯穿。有意共享处理逻辑可以利用它，但必须让意图清晰。没有匹配且没有 default 时，整个 switch 不执行任何分支。',
      ],
    ],
    pitfalls: ['漏写 break 可能导致多个分支连续执行。'],
    observe: ['定位 case 2 进入点，再观察 break 后跳到哪里。'],
    experiment: '移除 case 2 后的 break，预测输出是否包含 default 的变化。',
    code: c(
      'int option = 2;\nint credits = 0;\nswitch (option) {\ncase 1: credits = 1; break;\ncase 2: credits = 3; break;\ndefault: credits = -1;\n}\nprintf("%d\\n", credits);'
    ),
    expectedOutput: '3\n',
    quiz: [
      q(
        'C 的 case 执行后默认会自动退出 switch 吗？',
        ['会', '不会，需要显式控制', '只看缩进'],
        1,
        'case 只是标签，执行会继续向下；需要 break、return 等控制转移来结束当前路径。'
      ),
      q(
        'default 的作用是？',
        ['处理无 case 匹配的情况', '每次都先执行', '只声明变量'],
        0,
        'default 是无匹配标签时的备选入口，没有它也合法，但无匹配时不会执行分支代码。'
      ),
    ],
  }),
  unit({
    id: 'break-continue',
    title: '提前终止与跳过本轮',
    summary: '用 break 和 continue 组织搜索、筛选与循环退出。',
    prerequisites: ['loops'],
    objectives: ['区分退出循环与跳过本轮', '解释 for 的更新表达式何时执行'],
    sections: [
      [
        '两个关键字改变不同的边界',
        'break 离开最近的一层循环或 switch；continue 跳到最近循环的下一轮控制点。对 for 而言，continue 仍会经过更新表达式，再进行条件判断。对 while 则直接回到条件检查，更新放置不当可能导致停滞。',
      ],
      [
        '局部控制必须服务于清晰任务',
        '在搜索中找到目标后可以 break，在筛选中排除一项可以 continue。嵌套循环里的 break 只退出最近一层；如果需要结束整个函数，可以返回结果，避免设置难以理解的多重状态标记。',
      ],
    ],
    pitfalls: ['continue 不会退出整个循环。'],
    observe: ['偶数被跳过，i 到达 7 时整个循环结束。'],
    experiment: '把终止值改为 9，先预测参与求和的奇数。',
    code: c(
      'int total = 0;\nfor (int i = 1; i <= 10; i++) {\n    if (i == 7) break;\n    if (i % 2 == 0) continue;\n    total += i;\n}\nprintf("%d\\n", total);'
    ),
    expectedOutput: '9\n',
    quiz: [
      q(
        'continue 在 for 循环中通常接着执行什么？',
        ['更新表达式', '函数返回', '整个程序退出'],
        0,
        'for 的 continue 转到更新部分，然后再检查条件；while 的控制点则有所不同。'
      ),
      q(
        '嵌套循环里的 break 默认退出几层？',
        ['全部', '最近一层', '零层'],
        1,
        'break 退出最近的循环或 switch，外层循环是否继续取决于外层自己的控制流程。'
      ),
    ],
  }),
  unit({
    id: 'recursion',
    title: '递归：分解、终止与返回',
    summary: '用调用栈解释规模缩小和返回值的逐层合并。',
    prerequisites: ['functions', 'branch'],
    objectives: ['写出基例与递归关系', '区分多次调用的局部变量'],
    sections: [
      [
        '递归需要能到达的基例',
        '函数可以调用自身，但每次都要朝更小的问题推进。阶乘以 n<=1 为基例，其他情况计算 n×fact(n−1)。只有基例而没有朝它前进，或者输入契约不包含负数处理，仍可能使递归无法结束。',
      ],
      [
        '等待中的乘法保存在调用上下文',
        'fact(4) 需要等待 fact(3)，后者又等待 fact(2)。每次调用有自己的 n 和返回位置。达到基例后，返回值逐层向外合并；递归深度会消耗调用栈，因此应控制输入规模而不是无限扩展。',
      ],
    ],
    pitfalls: ['不要把所有层的 n 看成一个全局变量。', '阶乘增长很快，会先遇到整数范围限制。'],
    observe: ['在调用最深时查看多个 fact 作用域，再沿返回方向观察结果。'],
    experiment: '将 n 改为 0，说明为什么应返回 1。',
    code: c(
      'int answer = fact(4);\nprintf("%d\\n", answer);',
      'int fact(int n) {\n    if (n <= 1) return 1;\n    return n * fact(n - 1);\n}'
    ),
    expectedOutput: '24\n',
    quiz: [
      q(
        '递归必须具备哪一组条件？',
        ['基例与向基例推进', '只能有全局变量', '每层都打印'],
        0,
        '可达的终止条件与递减的问题规模共同保证递归能结束，二者不能只保留一个。'
      ),
      q(
        'fact(4) 和 fact(3) 的形参 n 是同一对象吗？',
        ['是', '不是，各调用独立', '取决于输出格式'],
        1,
        '每次函数调用建立自己的形参对象和局部状态，调用栈用来保存这些不同层次。'
      ),
    ],
  }),
  unit({
    id: 'strings',
    title: '字符数组、结束符与容量',
    summary: '区分字符串长度与数组容量，安全地读取和修改字符。',
    prerequisites: ['arrays', 'traversal'],
    objectives: ['说明结尾零字符的作用', '按容量约束字符串写入'],
    sections: [
      [
        '字符串由字符与结束符组成',
        'C 字符串是以零字符结尾的字符序列。char name[]="Astra" 会为五个可见字符和一个结束符分配空间。strlen 统计结束符之前的字符数量，sizeof 对数组表达的是整块存储大小，两者回答的问题不同。',
      ],
      [
        '容量决定能写入多少内容',
        '字符数组可修改，字符串字面量不可修改。读取单词时可限制 scanf 的字段宽度，整行可使用 fgets 并处理换行。任何复制都要确保目标容量足够，包括最后的零字符；只检查可见字符数是不够的。',
      ],
    ],
    pitfalls: ['字符串字面量不能通过 char* 去修改。', '容量需要为结束符额外预留一个位置。'],
    observe: ['对比 strlen 与 sizeof，查看字符修改只影响一项。'],
    experiment: '把首字母改成小写，说明长度与容量为什么不变。',
    code: c(
      'char name[] = "Astra";\nname[0] = \'a\';\nprintf("%s %zu %zu\\n", name, strlen(name), sizeof name);'
    ),
    expectedOutput: 'astra 5 6\n',
    quiz: [
      q(
        'char s[]="abc" 至少需要几个 char？',
        ['3', '4', '2'],
        1,
        '三个可见字符后面还需要一个零字符作为 C 字符串结束标记，因此共四个 char。'
      ),
      q(
        'strlen 与数组 sizeof 总是一样吗？',
        ['是', '不是，一个数内容长度，一个数存储字节', '只在有空格时不同'],
        1,
        'strlen 扫描结束符之前的内容，sizeof 数组得到整体容量字节，两者语义不同。'
      ),
    ],
  }),
  unit({
    id: 'matrix',
    title: '二维数组与行主序',
    summary: '把嵌套数组与二维下标对应到实际连续存储。',
    prerequisites: ['arrays', 'nested'],
    objectives: ['遍历二维数组', '理解每行元素的连续性'],
    sections: [
      [
        '二维数组是数组的数组',
        'int a[2][3] 包含两行，每行是三个 int 的数组。a[i][j] 先选择第 i 行，再选择该行第 j 个元素。C 采用行主序：同一行的元素相邻，各行按顺序排列；两个下标都必须分别满足边界。',
      ],
      [
        '函数参数需要描述行的形状',
        '将二维数组传入函数时，编译器需要知道每行包含多少元素，才能计算下一行的位置。int (*p)[3] 是指向三元素数组的指针，并非 int**。把这两种指针混用会破坏地址计算规则。',
      ],
    ],
    pitfalls: ['连续二维数组不能随意转换为 int**。'],
    observe: ['按行查看每次 sum 更新对应的 a[i][j]。'],
    experiment: '把求和改成每一行分别输出，验证行与列下标。',
    code: c(
      'int a[2][3] = {{1, 2, 3}, {4, 5, 6}};\nint sum = 0;\nfor (int i = 0; i < 2; i++) {\n    for (int j = 0; j < 3; j++) sum += a[i][j];\n}\nprintf("%d\\n", sum);'
    ),
    expectedOutput: '21\n',
    quiz: [
      q(
        'int a[2][3] 的 a[1][2] 是第几行第几列？',
        ['第一行第二列', '第二行第三列', '第三行第二列'],
        1,
        '数组下标从零开始，行下标 1 表示第二行，列下标 2 表示第三列。'
      ),
      q(
        'int (*p)[3] 的 p+1 跨过什么？',
        ['一个 char', '一整行三个 int', '一个指针变量'],
        1,
        'p 指向包含三个 int 的数组，因此加一跨越一个完整目标数组，而非单个 int。'
      ),
    ],
  }),
  unit({
    id: 'pointers',
    title: '指针：地址、指向与解引用',
    summary: '把变量自身、变量的地址和指针指向的值分开看清。',
    prerequisites: ['types', 'scope'],
    view: 'memory',
    concept: 'references',
    minutes: 35,
    objectives: ['用 & 获取有效对象地址', '用 * 访问目标对象', '区分 p 与 *p'],
    sections: [
      [
        '指针也有自己的存储位置',
        'int value=3 创建一个整数对象，int *p=&value 创建另一个保存地址的对象。value、&value、p、&p 与 *p 分别描述值、地址、保存的目标地址、指针自己的地址和目标的值。图中箭头表示指向关系，不代表复制了整个整数。',
      ],
      [
        '解引用需要有效目标',
        '*p=7 会写入 p 当前指向的整数，因此 value 也变成 7。解引用的前提包括非空、目标生存期仍在、对齐和类型访问合法。指针未初始化时没有可靠目标；观察到一个地址数字也不能证明访问合法。',
      ],
    ],
    pitfalls: [
      'int *p, q 中只有 p 是指针。',
      'p=... 改指向，*p=... 改目标内容。',
      'NULL 可作无目标标记，但不能解引用。',
    ],
    observe: [
      '找到 p 的地址与其保存的目标地址，沿箭头定位 value。',
      '在 *p=7 前后比较 value，说明两个对象为何同步可见。',
    ],
    experiment: '增加另一个整数 other，把 p 改为 &other，再通过 *p 赋值。',
    code: c('int value = 3;\nint *p = &value;\n*p = 7;\nprintf("%d %d\\n", value, *p);'),
    expectedOutput: '7 7\n',
    quiz: [
      q(
        'p=&value 后，*p=7 改变了什么？',
        ['只改变 p 的地址', 'value 对象的内容', '创建新整数'],
        1,
        'p 保存 value 的地址，解引用得到同一个目标对象，因此写 *p 会改变 value。'
      ),
      q(
        '&p 与 p 的含义相同吗？',
        ['相同', '不同，分别为指针自身地址与目标地址', '都等于目标整数'],
        1,
        '指针本身也是对象；&p 定位指针对象，p 保存它所指对象的地址，两者必须区分。'
      ),
    ],
  }),
  unit({
    id: 'pointer-parameters',
    title: '传址修改：指针参数与交换',
    summary: 'C 仍然按值传参，复制的地址让函数能够访问调用方对象。',
    prerequisites: ['pointers', 'functions'],
    view: 'memory',
    objectives: ['用指针参数修改调用方对象', '准确解释 C 的按值传递'],
    sections: [
      [
        '传入的是地址值的副本',
        '调用 swap(&a,&b) 时，a 与 b 的地址值被复制到形参。C 不会因此变成另一套“按引用传递”规则。形参指针自身可以重新赋值，但调用方的指针对象不会自动被改写；通过解引用则能访问同一个目标。',
      ],
      [
        '用临时变量保护交换过程',
        '若直接先把 *a 赋为 *b，原来的 *a 就丢失了。先保存临时值，再完成两次写入。函数接口应写明要求两个参数是有效的 int 对象地址，是否允许相同地址，以及是否需要处理空指针。',
      ],
    ],
    pitfalls: ['交换两个形参指针变量本身，不等于交换调用方整数。'],
    observe: ['在 swap 调用内，追踪两个指针分别指向 main 的哪一个整数。'],
    experiment: '让两个参数都传 &a，解释函数为什么仍保持 a 原值。',
    code: c(
      'int a = 2, b = 9;\nswap(&a, &b);\nprintf("%d %d\\n", a, b);',
      'void swap(int *a, int *b) {\n    int saved = *a;\n    *a = *b;\n    *b = saved;\n}'
    ),
    expectedOutput: '9 2\n',
    quiz: [
      q(
        'C 的指针参数传递方式是？',
        ['按地址值进行按值传递', '自动按引用传递', '复制全部目标内存'],
        0,
        '形参拿到地址值的副本；多个指针可通过同一地址访问同一对象，但传参本身仍是按值传递。'
      ),
      q(
        'swap 中保存临时值是为了？',
        ['防止原值被覆盖后丢失', '改变类型大小', '强制内联'],
        0,
        '第一次写入会覆盖一个原值，临时变量保存它以便完成交换的第二次写入。'
      ),
    ],
  }),
  unit({
    id: 'pointer-arithmetic',
    title: '指针运算与数组边界',
    summary: '按元素前进，而不是随意相加地址数字。',
    prerequisites: ['pointers', 'arrays'],
    view: 'memory',
    objectives: ['解释 p+1 的步长', '区分尾后指针与可解引用指针'],
    sections: [
      [
        '步长由目标类型决定',
        '指向 int 元素的指针加一，会移动一个 int 元素的距离。a[i] 在适当上下文下等价于 *(a+i)。同一数组内两个元素指针相减得到元素间距，结果类型是 ptrdiff_t；它不是随意两个地址的通用距离。',
      ],
      [
        '允许形成尾后，不允许读取尾后',
        '可以形成数组最后一个元素之后的指针，常用于循环终点，但不能解引用该指针。指针运算必须留在同一数组及允许的尾后范围内。一个地址碰巧落在其他对象附近，并不能使越界访问合法。',
      ],
    ],
    pitfalls: ['尾后地址能用于边界比较，不能当作额外元素。'],
    observe: ['观察 p 指向数组第二项，再查看 p+1 指向第三项。'],
    experiment: '形成 end=a+3；先比较 p 与 end，再思考为什么不能读取 *end。',
    code: c('int a[3] = {4, 7, 9};\nint *p = a + 1;\nprintf("%d %td\\n", *(p + 1), p - a);'),
    expectedOutput: '9 1\n',
    quiz: [
      q(
        'int* p 加一通常跨越多少字节？',
        ['总是一个字节', 'sizeof(int) 个字节', 'sizeof(p) 个字节'],
        1,
        '指针算术以目标元素为单位，int* 的步长由 sizeof(int) 决定，而非指针自身大小。'
      ),
      q(
        'a+长度 可以解引用吗？',
        ['可以', '不可以，它是尾后指针', '只要地址非零就可以'],
        1,
        '尾后指针可形成并用于范围控制，但没有对应数组元素，解引用不合法。'
      ),
    ],
  }),
  unit({
    id: 'array-pointers',
    title: '数组不是指针：退化与参数',
    summary: '比较 sizeof、数组形参调整和指向数组的指针。',
    prerequisites: ['pointer-arithmetic', 'matrix'],
    view: 'memory',
    objectives: ['区分数组对象与指针对象', '显式传递数组长度'],
    sections: [
      [
        '数组表达式常转为首元素指针',
        '数组本体保存连续元素，指针对象保存地址。多数表达式中数组会转换为首元素指针，但 sizeof 数组和 &数组 等上下文保留数组信息。因此不能把“经常转换”理解为“数组就是指针”。',
      ],
      [
        '形参数组写法会调整为指针',
        '函数参数里的 int a[] 会被调整为 int*，函数无法仅靠 sizeof a 找回调用方数组长度。应另传长度，或采用明确的固定形状接口。二维数组还要保留行宽，才能正确计算跨行地址。',
      ],
    ],
    pitfalls: ['在数组形参上使用 sizeof 不能计算调用方数组元素数。'],
    observe: ['比较主函数中的 sizeof a，与函数显式收到的 n。'],
    experiment: '改变数组长度，同时更新传入 n；检查函数访问是否仍受边界约束。',
    code: c(
      'int a[] = {3, 5, 7};\nsize_t n = sizeof a / sizeof a[0];\nprintf("%zu %d\\n", n, total(a, n));',
      'int total(const int a[], size_t n) {\n    int sum = 0;\n    for (size_t i = 0; i < n; i++) sum += a[i];\n    return sum;\n}'
    ),
    expectedOutput: '3 15\n',
    quiz: [
      q(
        '函数形参 int a[] 在参数类型上等价于？',
        ['int* a', '整个数组值复制', 'int** a'],
        0,
        '数组形式的形参会被调整为指向元素的指针，数组内容不会自动整体复制。'
      ),
      q(
        '通用数组处理函数通常还需要什么？',
        ['长度或边界信息', '数组变量的拼写', '显示器宽度'],
        0,
        '首元素指针本身不携带可用元素数量，安全遍历需要另传长度或明确边界契约。'
      ),
    ],
  }),
  unit({
    id: 'double-pointers',
    title: '二级指针：修改一个指针',
    summary: '当函数需要改变调用方的指向时，传入指针对象的地址。',
    prerequisites: ['pointer-parameters'],
    view: 'memory',
    objectives: ['读懂 int** 的两级指向', '用指针的地址更新调用方指针'],
    sections: [
      [
        '每一级解引用对应一个对象',
        'int** pp 指向一个 int* 对象；*pp 访问该指针对象，**pp 再访问其目标整数。二级指针不是“更强的普通指针”，而是目标类型不同。应逐级写清 pp、*pp 与 **pp 分别指向或表示什么。',
      ],
      [
        '输出参数需要定位调用方容器',
        '函数若只接收 int* p，对 p 重新赋值只改本地副本。传入 &p 后，函数可用 *out=target 改调用方的 p。动态创建链表头、返回分配对象等接口常用该思路，同时应明确失败时指针保持何种状态。',
      ],
    ],
    pitfalls: ['int** 不能替代任意二维数组指针。'],
    observe: ['沿 out→p→b 的两级箭头，解释重新定位发生在哪个对象。'],
    experiment: '将 target 改为 &a，比较 p 的目标和 a、b 的数值。',
    code: c(
      'int a = 3, b = 8;\nint *p = &a;\nredirect(&p, &b);\nprintf("%d %d\\n", *p, a);',
      'void redirect(int **out, int *target) {\n    *out = target;\n}'
    ),
    expectedOutput: '8 3\n',
    quiz: [
      q(
        '想改变调用方 int* p 的指向，传入什么？',
        ['p 保存的整数', '&p', '*p'],
        1,
        '需要传入指针对象本身的地址，函数才能通过解引用写回调用方的指针。'
      ),
      q(
        '若 pp 类型为 int**，*pp 的类型是？',
        ['int', 'int*', 'int***'],
        1,
        '一次解引用移除一层指针，得到 int* 对象，再解引用一次才到 int 目标。'
      ),
    ],
  }),
  unit({
    id: 'dynamic-memory',
    title: '动态内存：申请、初始化、释放',
    summary: '观察堆块的独立生存期，并为分配失败与释放负责。',
    prerequisites: ['pointer-arithmetic'],
    view: 'memory',
    minutes: 35,
    objectives: ['按元素大小申请动态数组', '处理失败与未初始化状态', '解释 free 后别名失效'],
    sections: [
      [
        'malloc 分配存储，不初始化内容',
        'malloc 返回一块满足大小要求的存储，失败时返回空指针。使用 sizeof *p 能把大小与目标类型联系起来。成功申请后仍要初始化元素；calloc 将分配区域的字节置零，但不能据此泛化所有复杂对象的语义。',
      ],
      [
        '所有权需要明确的结束动作',
        '动态内存不会随着创建它的函数返回自动释放。代码要明确谁负责 free，并确保只释放有效分配基址一次。free(p) 不会自动清空其他别名；释放后继续通过任何别名访问同一块存储都不合法。',
      ],
    ],
    pitfalls: ['申请成功不等于元素已有确定值。', 'free 后令 p=NULL 只清空这个变量，其他别名仍可能悬垂。'],
    observe: ['找到 malloc 后新出现的堆块、逐项初始化与最终释放标记。'],
    experiment: '在释放前增加 alias=p，观察释放后两个指针为何都不能再解引用。',
    code: c(
      'int *a = malloc(3 * sizeof *a);\nif (a == NULL) return 1;\nfor (int i = 0; i < 3; i++) a[i] = i + 1;\nprintf("%d\\n", a[0] + a[1] + a[2]);\nfree(a);\na = NULL;'
    ),
    expectedOutput: '6\n',
    quiz: [
      q(
        'malloc 成功后的 int 元素是否自动为零？',
        ['是', '不是，仍需初始化', '一定等于地址'],
        1,
        'malloc 只提供存储，不保证初始内容；必须先写入确定值，再读取这些元素。'
      ),
      q(
        'free(p) 后其他别名指针是否仍可读取旧对象？',
        ['可以', '不可以，目标生存期已经结束', '只有第一个元素可以'],
        1,
        '释放结束整块动态对象的生存期，所有指向它的别名都失去合法访问目标。'
      ),
    ],
  }),
  unit({
    id: 'realloc',
    title: 'realloc：扩容与失败保护',
    summary: '用临时指针接收结果，保留原数据和失败时的所有权。',
    prerequisites: ['dynamic-memory', 'double-pointers'],
    view: 'memory',
    objectives: ['正确处理 realloc 成功与失败', '为新增区域初始化'],
    sections: [
      [
        '扩容可能搬迁到新地址',
        'realloc 会尝试调整分配大小，成功时保留新旧较小大小范围内的内容，可能使用新地址。新增字节没有自动初始化。成功后应只使用返回的新指针，不再依赖旧地址或旧别名。',
      ],
      [
        '先检查结果，再更新所有者',
        '直接写 p=realloc(p,...) 在失败返回 NULL 时会丢失原分配地址，造成泄漏。使用临时变量，失败时仍由原 p 负责释放。这里约定申请正大小，避免不同标准版本中零大小行为的额外差异。',
      ],
    ],
    pitfalls: ['扩容后原来的元素数量不等于新容量，新增元素必须另行初始化。'],
    observe: ['比较扩容前后分配块，查看保留下来的第一项。'],
    experiment: '将新容量改为五，初始化所有新增项后再遍历求和。',
    code: c(
      'int *a = malloc(2 * sizeof *a);\nif (!a) return 1;\na[0] = 4; a[1] = 5;\nint *grown = realloc(a, 3 * sizeof *a);\nif (!grown) { free(a); return 1; }\na = grown;\na[2] = 6;\nprintf("%d\\n", a[0] + a[1] + a[2]);\nfree(a);'
    ),
    expectedOutput: '15\n',
    quiz: [
      q(
        '为什么不直接 p=realloc(p,n)？',
        ['失败可能丢掉原分配地址', '会禁止扩容', '一定更慢'],
        0,
        '失败时 realloc 返回空指针而原分配仍有效，直接覆盖 p 会失去释放原块所需的地址。'
      ),
      q(
        '扩容新增区域的内容是？',
        ['自动全零', '未确定，需初始化', '自动复制最后一项'],
        1,
        'realloc 只保证保留原有范围的内容，新增区域不能在未初始化前作为确定值读取。'
      ),
    ],
  }),
  unit({
    id: 'lifetime',
    title: '生存期、悬垂与内存错误',
    summary: '把作用域、对象生存期和所有权分别说明。',
    prerequisites: ['dynamic-memory', 'scope'],
    view: 'memory',
    objectives: ['识别局部对象逃逸与释放后访问', '避免重复释放与越界'],
    sections: [
      [
        '名字不可见与对象结束不是同一件事',
        '作用域决定源码中能否用名称访问，生存期决定对象是否仍存在。自动局部对象通常在离开其块时结束，动态分配对象持续到释放。返回局部变量的地址不会延长局部对象生存期，调用方得到的是悬垂指针。',
      ],
      [
        '错误应通过规则而不是碰巧结果识别',
        '释放后读到“原来的值”仍是非法访问，越界没有崩溃也不代表正确。应在设计时明确所有者、有效区间和释放点。本工作台会标记已登记分配的部分越界与生存期错误，但不是覆盖全部未定义行为的完整检测器。',
      ],
    ],
    pitfalls: ['不要返回自动局部数组或变量的地址。', '同一分配不能释放两次。'],
    observe: ['观察 free 后堆块进入已释放状态，指针置空只改变指针变量。'],
    experiment: '在一次临时实验里增加释放后读取，查看诊断；修复后重新运行。',
    code: c(
      'int *owner = malloc(sizeof *owner);\nif (!owner) return 1;\n*owner = 9;\nprintf("%d\\n", *owner);\nfree(owner);\nowner = NULL;\nprintf("%d\\n", owner == NULL);'
    ),
    expectedOutput: '9\n1\n',
    quiz: [
      q(
        '返回局部 int x 的 &x 能延长 x 的生存期吗？',
        ['能', '不能', '只要加 static_cast 就能'],
        1,
        '取地址不改变自动对象生存期；函数返回后该局部对象已结束，不能通过悬垂指针访问。'
      ),
      q(
        '越界读取没有崩溃说明什么？',
        ['一定正确', '不能证明合法', '可以放心提交'],
        1,
        '未定义行为可能暂时看似正常、产生错误结果或崩溃，是否崩溃不是合法性的依据。'
      ),
    ],
  }),
  unit({
    id: 'const-pointers',
    title: 'const 与只读接口',
    summary: '区分不能改目标、不能改指向与两者都不能改。',
    prerequisites: ['pointers', 'array-pointers'],
    view: 'memory',
    objectives: ['读懂 const int* 与 int* const', '为只读数组参数表达约束'],
    sections: [
      [
        '限定的是哪一个对象',
        'const int *p 表示不能通过 p 修改目标整数，p 本身仍可重新指向；int *const p 表示指针对象不可重新赋值，但可通过它修改非 const 的目标。const int *const p 同时施加两层限制。',
      ],
      [
        '只读访问不是深度不可变保证',
        '只读参数能表达函数不应通过该路径修改数据，但其他合法别名仍可能改变原本非 const 的对象。不能用强制转换去修改真正定义为 const 的对象。接口注释还应说明长度、空指针与所有权等 const 无法表达的条件。',
      ],
    ],
    pitfalls: ['const int* 限制访问路径，不会复制数据。'],
    observe: ['只读 p 读取到 value 被另一条合法路径修改后的新值。'],
    experiment: '尝试通过 p 写入，阅读编译诊断，再恢复合法代码。',
    code: c(
      'int value = 3;\nconst int *read_only = &value;\nint *const fixed = &value;\n*fixed = 5;\nprintf("%d\\n", *read_only);'
    ),
    expectedOutput: '5\n',
    quiz: [
      q(
        'const int* p 允许哪一种操作？',
        ['通过 *p 修改目标', '让 p 改指向另一个有效 int', '修改真正 const 对象'],
        1,
        'const 限制通过 p 写目标，指针变量本身未被 const 限定，因此可重新指向。'
      ),
      q(
        'int* const p 中不能改的是什么？',
        ['p 自身的指向', '目标 int 的所有内容', '所有别名'],
        0,
        'const 位于指针这一层，p 必须初始化且不能重新赋值，目标若非 const 仍可修改。'
      ),
    ],
  }),
  unit({
    id: 'structs',
    title: '结构体：把相关数据组织起来',
    summary: '用命名字段描述记录，理解结构体赋值与成员访问。',
    prerequisites: ['types', 'arrays'],
    view: 'memory',
    objectives: ['定义结构体并初始化字段', '区分值复制与指针成员共享'],
    sections: [
      [
        '字段表达一条记录的结构',
        '结构体把不同类型的相关成员组织为一种类型，使用点运算符访问成员。成员的顺序与可能的填充共同影响 sizeof，不能简单把各字段大小相加当作可移植的结构体总大小。',
      ],
      [
        '结构体赋值复制成员的值',
        'Point b=a 会得到独立结构体对象，修改 b.x 不改变 a.x。但若字段本身是指针，复制的是地址值而非所指内容，两个结构体仍可能共享同一个动态对象。值复制与深复制必须结合字段类型判断。',
      ],
    ],
    pitfalls: ['结构体可能有填充字节。', '不能用 == 直接比较一般 C 结构体。'],
    observe: ['观察 a 与 b 的独立字段，修改 b.x 后 a.x 保持不变。'],
    experiment: '为结构体增加一个 int* 字段，比较复制字段与复制目标的区别。',
    code: c(
      'struct Point a = {2, 3};\nstruct Point b = a;\nb.x = 8;\nprintf("%d %d\\n", a.x, b.x);',
      'struct Point { int x; int y; };'
    ),
    expectedOutput: '2 8\n',
    quiz: [
      q(
        '结构体赋值后，普通 int 字段属于？',
        ['两个独立结构体各自的字段', '同一全局字段', '自动引用'],
        0,
        '结构体赋值复制字段值，两个独立结构体的普通数值字段可以分别修改。'
      ),
      q(
        '结构体含指针时，普通赋值会复制目标内容吗？',
        ['一定深复制', '只复制指针值，不自动深复制', '禁止一切赋值'],
        1,
        '指针字段也是一个值，复制它得到相同目标地址，不会自动申请或复制目标对象。'
      ),
    ],
  }),
  unit({
    id: 'struct-pointers',
    title: '结构体指针与箭头运算符',
    summary: '用 -> 访问记录，并通过函数修改同一个结构体。',
    prerequisites: ['structs', 'pointer-parameters'],
    view: 'memory',
    objectives: ['说明 p->field 与 (*p).field 的关系', '按地址更新记录'],
    sections: [
      [
        '箭头把解引用与字段选择合并',
        'p->x 等价于 (*p).x，要求 p 指向有效结构体对象。括号很重要，因为字段选择与一元解引用的优先级不同。结构体指针只是访问路径，结构体本身仍可以位于自动存储区、静态区或动态分配区。',
      ],
      [
        '把更新意图放进函数接口',
        '函数接收 struct Point* 后可更新调用方记录；只读函数可接收 const struct Point*。用函数名表达业务动作，比让各处任意改字段更容易维护。空指针是否允许应在契约中明确，不能因为存在箭头语法就省略有效性检查。',
      ],
    ],
    pitfalls: ['p.x 适用于结构体对象，p->x 适用于结构体指针。'],
    observe: ['在 move 中沿 p 定位 main 中的 point，观察两个字段更新。'],
    experiment: '将 move 参数改为结构体值，比较调用方是否仍改变。',
    code: c(
      'struct Point point = {1, 2};\nmove(&point, 3);\nprintf("%d %d\\n", point.x, point.y);',
      'struct Point { int x; int y; };\nvoid move(struct Point *p, int delta) {\n    p->x += delta;\n    p->y += delta;\n}'
    ),
    expectedOutput: '4 5\n',
    quiz: [
      q(
        'p->x 等价于哪一种写法？',
        ['(*p).x', '*(p.x)', '&p.x'],
        0,
        '箭头先解引用结构体指针，再选择字段，需要用括号表达 (*p).x 的正确分组。'
      ),
      q(
        '只读结构体参数更适合声明为？',
        ['const struct Point*', 'struct Point** 必须', 'void* 且随意修改'],
        0,
        'const 指向结构体的参数表达不通过该访问路径修改字段的意图，同时保留静态类型信息。'
      ),
    ],
  }),
  unit({
    id: 'linked-list',
    title: '链表：节点、连接与释放顺序',
    summary: '让结构体中的指针连接记录，并安全地遍历和释放。',
    prerequisites: ['struct-pointers', 'dynamic-memory'],
    view: 'memory',
    minutes: 40,
    objectives: ['构建单向链表', '遍历节点并保留释放后的下一跳'],
    sections: [
      [
        '节点不要求连续排列',
        '单向链表节点包含数据与 next 指针，最后一个节点的 next 为 NULL。链表的逻辑顺序由指针关系决定，而不是由地址大小或内存相邻关系决定。插入节点需要修改连接，不能只创建一个孤立节点就认为已经插入。',
      ],
      [
        '释放当前节点前先保存下一跳',
        '遍历时通过 current=current->next 前进；清理时要先保存 next，再 free(current)，因为释放后读取 current->next 已经不合法。整个链表的所有权与是否允许共享节点必须明确，否则容易重复释放或漏掉节点。',
      ],
    ],
    pitfalls: ['释放后再读取 next 是释放后访问。', '链表不天然比数组更快，遍历有额外指针开销。'],
    observe: ['沿 head 的箭头检查两个节点的逻辑顺序；释放时观察先保存的 next。'],
    experiment: '增加第三个节点，先画出连接，再写代码修改 next。',
    code: c(
      'struct Node *head = malloc(sizeof *head);\nstruct Node *tail = malloc(sizeof *tail);\nif (!head || !tail) { free(head); free(tail); return 1; }\nhead->value = 3; head->next = tail;\ntail->value = 8; tail->next = NULL;\nint sum = 0;\nfor (struct Node *p = head; p != NULL; p = p->next) sum += p->value;\nprintf("%d\\n", sum);\nwhile (head != NULL) {\n    struct Node *next = head->next;\n    free(head);\n    head = next;\n}',
      'struct Node { int value; struct Node *next; };'
    ),
    expectedOutput: '11\n',
    quiz: [
      q(
        '链表的逻辑顺序取决于？',
        ['next 的连接关系', '节点地址从小到大', '变量声明顺序'],
        0,
        '链表由链接字段描述逻辑次序，节点可以分散分配，地址顺序不能替代连接关系。'
      ),
      q(
        '清理链表时应先做什么？',
        ['free 后读 next', '保存 next，再释放当前节点', '释放头指针变量'],
        1,
        '必须在当前节点仍有效时保存下一跳，释放后再读成员属于非法的生存期访问。'
      ),
    ],
  }),
  unit({
    id: 'function-pointers',
    title: '函数指针与回调策略',
    summary: '把“要执行哪一种操作”作为函数参数。',
    prerequisites: ['functions', 'pointers'],
    view: 'memory',
    objectives: ['声明类型匹配的函数指针', '以回调分离遍历与处理策略'],
    sections: [
      [
        '函数地址也需要类型约束',
        'int (*op)(int) 表示指向接收 int、返回 int 的函数的指针。括号把 op 绑定为指针；int *op(int) 则是返回 int* 的函数。通过函数指针调用时，实际函数类型必须兼容，不能随意强制转换后调用。',
      ],
      [
        '回调让流程与策略分离',
        'apply 接收一个操作函数，把参数交给该函数计算。调用方可以选择 square 或其他兼容函数，而不必修改 apply 的流程。这是排序比较器、事件处理与遍历访问器常见的组织方式，接口必须说明参数与副作用约束。',
      ],
    ],
    pitfalls: ['函数指针的参数和返回类型必须兼容。'],
    observe: ['在 apply 内查看 op 对应的函数，再跟随实际 square 调用。'],
    experiment: '新增 cube 函数并替换回调，保持 apply 不变。',
    code: c(
      'int answer = apply(4, square);\nprintf("%d\\n", answer);',
      'int square(int n) { return n * n; }\nint apply(int value, int (*op)(int)) {\n    return op(value);\n}'
    ),
    expectedOutput: '16\n',
    quiz: [
      q(
        'int (*op)(int) 声明的是？',
        ['函数指针', '整数指针数组', '返回指针的函数'],
        0,
        '括号把 op 与 * 结合，随后 (int) 描述目标函数参数，整体是函数指针类型。'
      ),
      q(
        '回调的主要价值是？',
        ['分离公共流程与可替换策略', '绕过所有类型检查', '保证运行更快'],
        0,
        '回调用兼容函数替换局部策略，而公共控制流程保持稳定；它不自动承诺性能提升。'
      ),
    ],
  }),
  unit({
    id: 'typedef-enum',
    title: '类型别名与枚举状态',
    summary: '用有意义的名字描述类型和有限状态。',
    prerequisites: ['structs', 'switch'],
    objectives: ['区分 typedef 与新类型', '以枚举替代无说明数字'],
    sections: [
      [
        'typedef 为既有类型提供名字',
        'typedef 可以简化结构体或函数指针的类型书写，它提供类型别名，并不因此创建具有不同语义的全新独立类型。别名应帮助读者理解业务角色，过度隐藏指针层级会使所有权和修改意图更难判断。',
      ],
      [
        '枚举为离散状态命名',
        '枚举常用于状态机、选项和返回码，让 Ready、Running 这样的名称替代散落的数字。使用 switch 处理状态时要考虑所有有效情况和异常输入。枚举名称可读性更好，但仍需约束整数转换与外部数据校验。',
      ],
    ],
    pitfalls: ['typedef 不等于运行时创建对象。'],
    observe: ['跟随枚举状态进入 switch，观察 typedef 定义的记录成员。'],
    experiment: '增加 PAUSED 状态，为它添加明确处理分支。',
    code: c(
      'Task task = {RUNNING, 3};\nswitch (task.state) {\ncase READY: printf("ready\\n"); break;\ncase RUNNING: printf("running %d\\n", task.step); break;\n}',
      'enum State { READY, RUNNING };\ntypedef struct { enum State state; int step; } Task;'
    ),
    expectedOutput: 'running 3\n',
    quiz: [
      q(
        'typedef 主要做什么？',
        ['给既有类型起别名', '创建堆对象', '执行条件分支'],
        0,
        'typedef 在编译层面提供类型名字，不会在运行时分配业务对象或执行某个操作。'
      ),
      q(
        '枚举代替散落数字的好处是？',
        ['状态意图更清楚', '自动校验所有外部整数', '消除所有 default'],
        0,
        '枚举名称使有限状态更可读，但外部输入转换和状态覆盖仍需程序自行处理。'
      ),
    ],
  }),
  unit({
    id: 'bitwise',
    title: '位运算与标志集合',
    summary: '用掩码表示独立开关，并用无符号值减少歧义。',
    prerequisites: ['operators', 'typedef-enum'],
    objectives: ['使用 & | ^ 和移位', '完成置位、清位与检测'],
    sections: [
      [
        '一位表达一个独立状态',
        '位掩码把多个布尔开关放入一个无符号整数。用 | 设置某些位，用 & 检测，用 &~mask 清除，用 ^ 翻转。逻辑 && 和按位 & 的结果与求值规则不同，不能只因符号相近而互换。',
      ],
      [
        '移位必须遵守宽度约束',
        '移位次数必须非负并小于左操作数提升后的位宽。使用无符号类型和合适的常量后缀，能减少有符号移位的复杂规则。掩码适合独立可组合标志，互斥状态则通常更适合枚举。',
      ],
    ],
    pitfalls: ['不能用 flags && mask 代替检测某一位。'],
    observe: ['查看设置 READ 和 WRITE 后，再清除 WRITE 的结果。'],
    experiment: '增加 EXEC=4 标志，完成设置、检测与清除。',
    code: c(
      'unsigned int read_flag = 1u, write_flag = 2u;\nunsigned int flags = 0u;\nflags |= read_flag | write_flag;\nflags &= ~write_flag;\nprintf("%u %d\\n", flags, (flags & read_flag) != 0);'
    ),
    expectedOutput: '1 1\n',
    quiz: [
      q(
        '清除 mask 中指定的位通常写？',
        ['flags &= ~mask', 'flags |= mask', 'flags &&= mask'],
        0,
        '按位取反掩码使目标位为零，随后与原标志相与即可清除对应位并保留其他位。'
      ),
      q(
        '移位次数等于类型位宽是否合法？',
        ['合法', '不合法', '只在奇数时合法'],
        1,
        '移位次数必须小于提升后左操作数的位宽，等于或超过位宽不符合 C 的规则。'
      ),
    ],
  }),
  unit({
    id: 'files',
    title: '文件流与资源关闭',
    summary: '把标准输入输出的思想扩展到独立文件。',
    prerequisites: ['strings', 'pointers'],
    objectives: ['检查 fopen 返回值', '配对打开与关闭并选择模式'],
    sections: [
      [
        '文件流是有状态的资源',
        'fopen 根据路径与模式打开流，失败返回 NULL。w 模式会创建或截断文本文件，r 只读取已有文件，a 在末尾追加。FILE* 应看作标准库管理的资源句柄，不应自己解引用内部成员或用 free 代替 fclose。',
      ],
      [
        '检查读写结果与关闭时机',
        '读取、写入与关闭都可能失败，真实应用需要按业务处理。示例在当前实验的虚拟文件目录中写入和读取，不会自动修改电脑上的个人文件。资源使用结束后及时 fclose，避免句柄泄漏与缓冲内容未提交。',
      ],
    ],
    pitfalls: ['w 模式会截断原内容。', 'fclose 与 free 处理的资源类型不同。'],
    observe: ['运行后在虚拟文件面板查看 note.txt，再核对从文件读回的内容。'],
    experiment: '改为 a 模式并在同一次程序中追加两行，再读取完整内容。',
    code: c(
      'FILE *out = fopen("note.txt", "w");\nif (!out) return 1;\nfprintf(out, "%s\\n", "Astra");\nfclose(out);\nFILE *in = fopen("note.txt", "r");\nif (!in) return 1;\nchar text[32] = {0};\nif (fgets(text, sizeof text, in)) printf("%s", text);\nfclose(in);'
    ),
    expectedOutput: 'Astra\n',
    quiz: [
      q(
        'fopen 失败通常返回？',
        ['NULL', '空字符串', '整数 1 的地址'],
        0,
        '文件打开失败时返回空指针，必须检查后才能把它交给需要有效流的库函数。'
      ),
      q(
        'fopen(path,"w") 对已有内容的影响是？',
        ['保留并只读', '通常截断后写入', '自动合并旧行'],
        1,
        'w 是写入模式，成功打开已有文件时会截断原内容，不能用它代替追加模式。'
      ),
    ],
  }),
  unit({
    id: 'file-records',
    title: '文本记录、解析与错误路径',
    summary: '按行读取记录，分清读取成功与转换成功。',
    prerequisites: ['files', 'loops'],
    objectives: ['用 fgets 遍历文本记录', '认识 strtol 的结束位置校验'],
    sections: [
      [
        '读取一行不代表数据有效',
        'fgets 返回一行文本，仍需把它解析成业务值。strtol 可通过 end 指针表明停止转换的位置；真实输入还应检查范围、尾部字符和过长行。把读取失败、格式错误与业务范围错误分开，便于给出准确反馈。',
      ],
      [
        '契约决定简化的边界',
        '示例虚拟文件每行只有一个范围内的整数，用 strtol 转换后累加，并拒绝没有任何数字的行。更严格的课程项目可以继续检查尾部空白与溢出。不能因为当前示例格式规整，就把部分校验描述为完整输入验证。',
      ],
    ],
    pitfalls: ['atoi 无法清晰区分零与转换失败。'],
    observe: ['查看每次 line 读取和 total 更新，检查文件结束后的退出。'],
    experiment: '在文件里插入 bad 一行，观察错误路径，再恢复为合法整数。',
    files: { 'scores.txt': '10\n20\n30\n' },
    code: c(
      'FILE *file = fopen("scores.txt", "r");\nif (!file) return 1;\nchar line[64] = {0};\nlong total = 0;\nwhile (fgets(line, sizeof line, file)) {\n    char *end = NULL;\n    long value = strtol(line, &end, 10);\n    if (end == line) { fclose(file); return 1; }\n    total += value;\n}\nfclose(file);\nprintf("%ld\\n", total);'
    ),
    expectedOutput: '60\n',
    quiz: [
      q(
        'fgets 成功是否保证这一行是有效整数？',
        ['保证', '不保证，还需解析和校验', '只要有换行就保证'],
        1,
        '读取只解决文本获取，文本能否转换、是否越界以及是否符合业务范围都需要另行判断。'
      ),
      q(
        'strtol 的 end==输入起点通常表示？',
        ['没有读到任何数字', '整数一定为零', '已经解析完所有行'],
        0,
        '未发生数字转换时结束指针停在起点，这与成功解析出数值零是不同情况。'
      ),
    ],
  }),
  unit({
    id: 'preprocessor',
    title: '预处理、宏与头文件',
    summary: '区分文本替换、类型检查和函数调用。',
    prerequisites: ['functions', 'operators'],
    objectives: ['说明 include 与宏常量', '避免带副作用的宏参数'],
    sections: [
      [
        '预处理发生在编译分析之前',
        'include 将声明引入当前翻译单元，define 按预处理规则替换记号。宏不是拥有独立参数对象的函数，不提供通常的类型检查。条件编译可以选择平台相关内容，头文件保护可避免重复包含定义。',
      ],
      [
        '优先让表达式只求值一次',
        '函数式宏可能多次使用实参，若实参有自增、输入等副作用，就可能产生非预期行为。括号能改善分组却不能消除多次求值。简单常量或条件编译适合宏，普通计算通常更适合类型明确的函数。',
      ],
    ],
    pitfalls: ['宏不是函数，不能假定实参只执行一次。'],
    observe: ['源码中的 LIMIT 在编译后表现为循环边界常量。'],
    experiment: '修改 LIMIT 并重新运行；比较预处理常量与运行时变量。',
    code: '#include <stdio.h>\n#define LIMIT 3\nint main(void) {\n    int total = 0;\n    for (int i = 1; i <= LIMIT; i++) total += i;\n    printf("%d\\n", total);\n    return 0;\n}',
    expectedOutput: '6\n',
    quiz: [
      q(
        '给函数式宏实参传 i++ 的主要风险是？',
        ['实参可能被重复求值', '一定产生语法错误', '自动创建线程'],
        0,
        '宏展开可能把参数出现多次，带副作用的实参因此被执行多次，括号不能解决该问题。'
      ),
      q(
        '头文件中的函数声明主要帮助什么？',
        ['让编译器检查调用类型', '直接执行函数体', '替代所有链接步骤'],
        0,
        '声明告诉编译器函数的接口类型；提供声明不等于已经提供实现或完成链接。'
      ),
    ],
  }),
  unit({
    id: 'modularity',
    title: '接口、实现与多文件组织',
    summary: '从单个 main 走向有清晰职责的 C 模块。',
    prerequisites: ['functions', 'preprocessor', 'const-pointers'],
    objectives: ['区分声明、定义与调用', '用参数契约组织计算模块'],
    sections: [
      [
        '头文件公开接口，源文件提供实现',
        '常见工程把可复用函数声明放在头文件，定义放在对应源文件，main 只组织流程。声明说明参数与返回类型，定义提供函数体，链接阶段再把调用与实现连接起来。头文件不应随意定义会导致重复符号的全局对象。',
      ],
      [
        '本课先在一个翻译单元观察接口',
        '当前编辑器编译单份 main.c，示例用前置声明展示相同的接口边界；真正拆成多个 .c 需要在构建命令中编译并链接全部源文件。参数要说明长度、只读与错误约定，让实现可独立测试，而不是只把长文件机械切成几段。',
      ],
    ],
    pitfalls: ['声明存在不代表链接时一定有定义。', '本工作台当前不提供任意多文件 C 构建配置。'],
    observe: ['先看到函数声明，再跟随 main 调入后方的函数定义。'],
    experiment: '将计算逻辑写成 total.h 的声明与 total.c 的实现草稿，说明各自职责。',
    code: '#include <stdio.h>\n#include <stddef.h>\nint total(const int *values, size_t n);\nint main(void) {\n    int values[] = {2, 4, 6};\n    printf("%d\\n", total(values, 3));\n    return 0;\n}\nint total(const int *values, size_t n) {\n    int answer = 0;\n    for (size_t i = 0; i < n; i++) answer += values[i];\n    return answer;\n}',
    expectedOutput: '12\n',
    quiz: [
      q(
        '声明与定义的区别是？',
        ['声明说明接口，定义提供实体或函数体', '完全没有区别', '声明只在运行时出现'],
        0,
        '函数声明提供可调用的类型信息，定义给出实现；工程中还需正确完成编译和链接。'
      ),
      q(
        '本课单文件示例说明了什么？',
        ['已经支持任意构建系统', '接口与实现的职责边界', 'C 不需要链接'],
        1,
        '示例在一个翻译单元中演示接口边界，不能据此声称工作台具备完整多文件构建系统。'
      ),
    ],
  }),
  unit({
    id: 'testing',
    title: '断言、边界与错误定位',
    summary: '把“我觉得对”变成可以复核的输入输出与状态证据。',
    prerequisites: ['functions', 'arrays', 'lifetime'],
    objectives: ['设计正常、边界与失败用例', '区分编译错误、运行错误和逻辑错误'],
    sections: [
      [
        '测试应来自契约与风险',
        '从输入范围、空或单元素、临界值、重复值和非法条件推导用例。输出正确只是证据之一，还应解释中间状态、内存生存期和复杂度。不能用与实现完全相同的错误公式生成所谓独立预期答案。',
      ],
      [
        '定位时缩小问题而不是添加猜测',
        '先看编译诊断，再用最小输入复现错误，逐步检查首次偏离预期的状态。assert 可表达开发期内部不变量，但不能代替处理不可信输入；关闭断言后仍需要程序按接口契约正确运行。',
      ],
    ],
    pitfalls: ['有限用例通过不是全输入正确性的证明。'],
    observe: ['查看零、正负值三个检查如何独立调用同一个计算函数。'],
    experiment: '故意把 abs_value 的负数分支写错，找到哪条检查首先失败。',
    code: c(
      'int checks = 0;\nchecks += abs_value(0) == 0;\nchecks += abs_value(-5) == 5;\nchecks += abs_value(7) == 7;\nprintf("%d/3\\n", checks);',
      'int abs_value(int n) { return n < 0 ? -n : n; }'
    ),
    expectedOutput: '3/3\n',
    quiz: [
      q(
        '测试预期结果应该主要依据什么？',
        ['输入输出契约与独立分析', '把实现公式原样复制', '界面是否有动画'],
        0,
        '独立依据契约分析预期值，才可能发现实现错误；复制相同公式会复制相同缺陷。'
      ),
      q(
        'assert 能完全替代外部输入校验吗？',
        ['能', '不能，断言可能被关闭且用途不同', '只在网页上能'],
        1,
        '断言用于内部假设检查，外部输入错误需要明确业务处理，不能依赖可关闭的断言。'
      ),
    ],
  }),
  unit({
    id: 'project',
    title: '综合项目：成绩记录与统计',
    summary: '围绕明确输入契约，组合数组、函数和统计规则。',
    prerequisites: ['structs', 'traversal', 'functions', 'testing'],
    minutes: 45,
    objectives: ['拆分输入、存储与计算', '解释平均值及边界处理', '用多组数据验证统计'],
    sections: [
      [
        '先设计数据与函数边界',
        '项目读取一组成绩，存入数组，计算总分、最低分、最高分与平均分。先约定人数范围和成绩范围，再决定数据结构。统计函数不直接读标准输入，可以复用于文件输入或其他界面，也更容易针对边界测试。',
      ],
      [
        '把正确性与资源规则一起验收',
        '单人成绩应使最低分与最高分相同；全零不应发生除零；一般输入需要浮点除法计算平均值。若改成动态数组，还要检查申请失败与释放。课程中的多用例自测验证指定输入，不等同于覆盖全部需求的生产考试系统。',
      ],
    ],
    pitfalls: ['平均值的除法要在计算前转成浮点。', '人数为零时需单独设计输出，不应直接除以零。'],
    observe: ['跟踪输入数组与统计过程中 best、total 的更新。'],
    experiment: '为统计结果增加低于 60 分的人数，并补上全及格和全不及格测试。',
    code: c(
      'int values[] = {60, 80, 100};\nint total = 0, low = values[0], high = values[0];\nfor (int i = 0; i < 3; i++) {\n    total += values[i];\n    if (values[i] < low) low = values[i];\n    if (values[i] > high) high = values[i];\n}\nprintf("%d %d %.2f\\n", low, high, (double)total / 3);'
    ),
    expectedOutput: '60 100 80.00\n',
    quiz: [
      q(
        '计算 int total / int count 后再转 double 会怎样？',
        ['可能已经丢失小数', '保证精确平均值', '自动补回小数'],
        0,
        '两个整数先除会产生整数商，必须在除法前让操作数成为浮点类型才能保留小数部分。'
      ),
      q(
        '统计函数与读取输入分开有什么益处？',
        ['可以独立测试和复用', '保证零缺陷', '不再需要输入契约'],
        0,
        '将计算与输入输出分离，使同一规则可用于多种入口，并可直接用构造数据测试。'
      ),
    ],
  }),
];
for (const lesson of advanced) {
  lesson.exercise = cExercises[lesson.id];
  lesson.references = [
    {
      title: 'GNU C 语言入门与参考手册',
      url: 'https://www.gnu.org/software/c-intro-and-ref/manual/html_node/',
    },
  ];
}
export const cCourse: Course = {
  language: 'c',
  title: 'C · 从程序结构走向内存模型',
  description: '沿着类型、控制流程、函数、指针与资源管理，建立可解释、可测试的 C 程序。',
  outcomes: [
    '理解按值传递与指针访问',
    '管理动态内存和文件资源',
    '用结构体组织记录与链表',
    '编写有契约和测试的模块',
  ],
  lessons: [...basics('c'), ...advanced],
  chapters: [
    {
      id: 'start',
      title: '程序起点与数据',
      description: '入口、输入输出、类型与求值规则',
      icon: 'terminal',
      lessons: ['output', 'input', 'types', 'operators', 'conversions'],
    },
    {
      id: 'control',
      title: '程序结构与边界',
      description: '顺序、分支、循环与可控的退出',
      icon: 'branch',
      lessons: ['sequence', 'branch', 'switch', 'loops', 'break-continue', 'nested'],
    },
    {
      id: 'functions',
      title: '函数、作用域与递归',
      description: '独立状态、参数契约与调用栈',
      icon: 'function',
      lessons: ['functions', 'scope', 'recursion'],
    },
    {
      id: 'arrays',
      title: '数组、字符串与矩阵',
      description: '连续数据、容量、下标与遍历',
      icon: 'array',
      lessons: ['arrays', 'traversal', 'strings', 'matrix', 'practice'],
    },
    {
      id: 'pointers',
      title: '指针与地址关系',
      description: '从一次解引用到数组参数和二级指针',
      icon: 'layers',
      lessons: [
        'pointers',
        'pointer-parameters',
        'pointer-arithmetic',
        'array-pointers',
        'double-pointers',
        'const-pointers',
      ],
    },
    {
      id: 'memory',
      title: '动态内存与生存期',
      description: '申请、扩容、所有权与错误诊断',
      icon: 'database',
      lessons: ['dynamic-memory', 'realloc', 'lifetime'],
    },
    {
      id: 'records',
      title: '结构体与连接结构',
      description: '记录、链表、回调与状态表示',
      icon: 'code',
      lessons: ['structs', 'struct-pointers', 'linked-list', 'function-pointers', 'typedef-enum', 'bitwise'],
    },
    {
      id: 'engineering',
      title: '文件、模块与综合实践',
      description: '资源、接口、测试与一个完整小项目',
      icon: 'book',
      lessons: ['files', 'file-records', 'preprocessor', 'modularity', 'testing', 'project'],
    },
  ],
};
