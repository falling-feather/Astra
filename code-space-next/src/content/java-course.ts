import { basics } from './basics.ts';
import { javaMain as j, q, unit, type Course } from './course-types.ts';
import { javaExercises } from './java-exercises.ts';

const advanced = [
  unit({
    id: 'operators',
    title: '表达式、转换与数值范围',
    summary: '区分整数除法、溢出、逻辑短路与浮点显示。',
    prerequisites: ['types'],
    objectives: ['解释整数运算与转换时机', '使用短路保护后续求值'],
    sections: [
      [
        '运算先看操作数类型',
        '两个整数相除得到向零截断的整数商，(double)(7/2) 无法补回已经丢失的小数。需要小数时应先转换一个操作数。Java 的 int 为 32 位有符号整数，溢出按规定截断到低位；这与 C 有符号溢出未定义的规则不同。',
      ],
      [
        '逻辑短路也是执行选择',
        '&& 左侧为 false 时不计算右侧，|| 左侧为 true 时不计算右侧。& 与 | 也可用于布尔值，但不会像双符号版本那样短路。为了避免空引用访问或除零，应把前置有效性检查放在需要它的操作之前。',
      ],
    ],
    pitfalls: ['整数除法后再转 double 不会恢复小数。', '不要把 C 与 Java 的溢出规则混为一谈。'],
    observe: ['比较整数商与小数商，再检查条件保护的右侧是否执行。'],
    experiment: '将 denominator 改为 0，说明短路怎样避免右侧整数除法。',
    code: j(
      'int numerator = 7;\nint quotient = numerator / 2;\ndouble exact = (double) numerator / 2;\nint denominator = 2;\nboolean safe = denominator != 0 && numerator / denominator > 2;\nSystem.out.println(quotient + " " + exact + " " + safe);'
    ),
    expectedOutput: '3 3.5 true\n',
    quiz: [
      q(
        '计算 7 除以 2 的小数结果应写？',
        ['(double)7/2', '(double)(7/2)', '7/2'],
        0,
        '转换必须在除法前改变操作数类型，已经完成的整数除法不会因事后转换而恢复小数。'
      ),
      q(
        'false && expression 会计算右侧吗？',
        ['会', '不会', '取决于变量名'],
        1,
        'Java 的逻辑与具有短路规则，左侧为 false 时已能确定结果，不执行右侧。'
      ),
    ],
  }),
  unit({
    id: 'strings',
    title: 'String、不可变性与内容比较',
    summary: '把字符内容、对象身份和新字符串创建分开理解。',
    prerequisites: ['types'],
    view: 'memory',
    objectives: ['用 equals 比较内容', '解释字符串不可变与拼接结果'],
    sections: [
      [
        '引用身份与文本内容不同',
        'String 是引用类型，== 比较引用是否指向同一对象，equals 按字符串内容比较。字符串常量可能被共享，不能因某次 == 得到 true 就认为它比较内容。面对可能为 null 的变量，需要明确使用常量.equals 或 Objects.equals 等空值策略。',
      ],
      [
        '修改表达式通常产生新值',
        'String 不可变，toUpperCase、substring 或拼接会返回表示结果的字符串，原对象内容不被直接改写。大量循环拼接可考虑 StringBuilder。length 以 UTF-16 代码单元计数，不能一概视作用户看到的字符数量。',
      ],
    ],
    pitfalls: ['new String("Astra") 与字面量内容相同，不代表身份相同。'],
    observe: ['比较 a、b 的内容与对象编号，再观察 c 的新字符串。'],
    experiment: '令 b=a，比较 == 的变化，保持 equals 结果不变。',
    code: j(
      'String a = new String("Astra");\nString b = new String("Astra");\nString c = a.toUpperCase(Locale.ROOT);\nSystem.out.println((a == b) + " " + a.equals(b));\nSystem.out.println(a + " " + c);'
    ),
    expectedOutput: 'false true\nAstra ASTRA\n',
    quiz: [
      q(
        '比较两个 String 的文本内容通常使用？',
        ['equals', '==', '对象地址大小'],
        0,
        'equals 按 String 的内容语义比较，== 比较引用身份，二者不能因为常量共享而混同。'
      ),
      q(
        '调用 a.toUpperCase() 是否直接改写原 String？',
        ['会', '不会，String 不可变', '只改第一个字符'],
        1,
        'String 内容不可变，转换返回结果字符串，原引用所指文本保持原来的内容。'
      ),
    ],
  }),
  unit({
    id: 'switch',
    title: 'switch 语句与表达式',
    summary: '对有限选项匹配，理解传统贯穿和箭头分支。',
    prerequisites: ['branch'],
    objectives: ['识别 case 与 default', '区分箭头规则和传统冒号分支'],
    sections: [
      [
        '不同形式有不同控制规则',
        '传统冒号 case 可能继续贯穿，需要 break 等控制；箭头规则不会这样贯穿。Java 17 可以用 switch 表达式返回一个值，多语句分支可通过 yield 提供结果。作为表达式时需要保证所有合法情况都能产生结果。',
      ],
      [
        '选择结构应让覆盖清楚',
        '离散选项适合 switch，范围判断常更适合 if。Java 的 switch 可处理部分整数类型、枚举和字符串等，但不能把所有对象都当成任意匹配系统。Java 17 的预览特性不作为课程默认依赖，避免部署时额外开启实验开关。',
      ],
    ],
    pitfalls: ['不要把生成器 yield 与 Java switch 表达式 yield 混为一谈。'],
    observe: ['定位匹配的 case，核对结果赋值与未执行分支。'],
    experiment: '把 level 改为没有列出的值，观察 default。',
    code: j(
      'int level = 2;\nString label;\nswitch (level) {\n    case 1: label = "start"; break;\n    case 2: label = "practice"; break;\n    default: label = "review";\n}\nSystem.out.println(label);'
    ),
    expectedOutput: 'practice\n',
    quiz: [
      q(
        '传统冒号 case 没有 break 时可能发生？',
        ['贯穿后续代码', '自动重启 main', '自动创建线程'],
        0,
        '传统 switch 的 case 是入口标签，没有控制转移时可能继续执行后面的代码。'
      ),
      q(
        'switch 表达式的重要要求是？',
        ['覆盖需要的情况并产生结果', '只能输出而不能赋值', '必须使用预览模式'],
        0,
        '表达式用于提供值，因此必须满足语言的覆盖与结果规则；Java 17 已有正式的 switch 表达式。'
      ),
    ],
  }),
  unit({
    id: 'break-continue',
    title: '循环的局部退出与跳过',
    summary: '用明确的控制点表达搜索终止与筛选。',
    prerequisites: ['loops'],
    objectives: ['区分 break 与 continue', '解释最近循环的控制范围'],
    sections: [
      [
        'break 退出，continue 推进下一轮',
        'break 退出最近一层循环或 switch；continue 把控制送到最近循环下一轮。在 for 中仍会经过更新表达式，while 中则回到条件检查。更新写在 continue 之后可能被跳过，从而造成循环无法按预期推进。',
      ],
      [
        '保持任务意图直接可见',
        '搜索命中可以 break，不符合筛选条件可以 continue。Java 还提供带标签控制，但课程先优先使用小方法和返回值保持流程清楚。嵌套过深时，不应单靠更多标记把结构变得难以追踪。',
      ],
    ],
    pitfalls: ['continue 不是函数返回。'],
    observe: ['查看偶数被排除，以及到达 7 后不再访问后续值。'],
    experiment: '改变终止值，比较实际参与累加的元素。',
    code: j(
      'int sum = 0;\nfor (int i = 1; i <= 10; i++) {\n    if (i == 7) break;\n    if (i % 2 == 0) continue;\n    sum += i;\n}\nSystem.out.println(sum);'
    ),
    expectedOutput: '9\n',
    quiz: [
      q(
        'for 中 continue 后通常先到哪里？',
        ['更新表达式', '整个程序结尾', '重新初始化变量'],
        0,
        'for 的下一轮控制先执行更新部分，再判断条件，不会重新执行初始化。'
      ),
      q(
        'break 默认退出哪一层？',
        ['最近的循环或 switch', '所有调用', '所有嵌套循环'],
        0,
        '普通 break 的作用范围是最近的循环或 switch，外层是否继续由它自己的流程决定。'
      ),
    ],
  }),
  unit({
    id: 'recursion',
    title: '方法递归与调用栈',
    summary: '用基例、递减规模和逐层返回解释递归。',
    prerequisites: ['functions', 'branch'],
    objectives: ['构造可终止递归', '识别栈深度与数值范围'],
    sections: [
      [
        '递归需要一个进展证明',
        '方法可以调用自身，但每次调用应向可达基例推进。阶乘在 n<=1 时返回 1，其他情况等待 n−1 的结果。输入范围必须说明，不能让未考虑的负数或过大数使设计脱离契约。',
      ],
      [
        '调用栈保存各自局部状态',
        '每次调用拥有独立参数与返回位置，最深层先返回，再逐层合并结果。Java 不保证把尾递归优化为循环，大深度可能 StackOverflowError。阶乘还会很快超出 int 或 long 范围，深度安全与数值安全需分别考虑。',
      ],
    ],
    pitfalls: ['递归层数和整数溢出是不同限制。'],
    observe: ['检查每个 factorial 调用的 n 和返回次序。'],
    experiment: '将输入改为 0，说明基例与数学定义的对应。',
    code: 'public class Main {\n    static int factorial(int n) {\n        if (n <= 1) return 1;\n        return n * factorial(n - 1);\n    }\n    public static void main(String[] args) {\n        int answer = factorial(4);\n        System.out.println(answer);\n    }\n}',
    expectedOutput: '24\n',
    quiz: [
      q(
        '每次递归调用的局部参数通常？',
        ['各自独立', '总是同一静态字段', '自动写入文件'],
        0,
        '调用栈为每次调用保留自己的局部上下文，不能把不同层的同名形参合并。'
      ),
      q(
        'Java 是否保证尾递归自动变成常量栈空间？',
        ['保证', '不保证', '只要返回 int 就保证'],
        1,
        'Java 不提供这种通用保证，深度较大的问题应考虑迭代或显式栈，并验证资源需求。'
      ),
    ],
  }),
  unit({
    id: 'matrix',
    title: '二维数组与不规则行',
    summary: 'Java 的数组元素仍可以是数组，行长度不必相同。',
    prerequisites: ['arrays', 'nested'],
    view: 'memory',
    objectives: ['使用每行 length 遍历', '理解数组的数组引用结构'],
    sections: [
      [
        '二维数组是引用到数组的数组',
        'int[][] 的外层元素是 int[] 引用，各行可以独立创建，长度可以不同，也可能为 null。它不能直接等同于 C 连续二维数组的内存布局。访问 a[i][j] 先取得行引用，再访问该行下标。',
      ],
      [
        '边界应按当前行计算',
        '遍历不规则数组时，内层使用 a[i].length，而不是一律使用第一行长度。若契约允许 null 行，还需先处理空引用。数组长度固定，但行引用可以换成另一数组，因此逻辑形状与对象关系都应单独观察。',
      ],
    ],
    pitfalls: ['外层长度不是每行长度。'],
    observe: ['查看两行不同长度与实际累加次数。'],
    experiment: '加入空数组作为一行，再加入 null 行并明确处理策略。',
    code: j(
      'int[][] rows = {{1, 2}, {3, 4, 5}};\nint sum = 0;\nfor (int i = 0; i < rows.length; i++) {\n    for (int k = 0; k < rows[i].length; k++) sum += rows[i][k];\n}\nSystem.out.println(sum);'
    ),
    expectedOutput: '15\n',
    quiz: [
      q(
        'Java 的 int[][] 各行长度必须相同吗？',
        ['必须', '不必，它是数组的数组', '必须都为 1'],
        1,
        '外层元素引用独立行数组，因此可以有不同长度，甚至在契约允许时存在 null 行。'
      ),
      q(
        '内层遍历最合适的边界通常是？',
        ['rows[i].length', 'rows.length', 'rows[0] 的数值'],
        0,
        '当前行的实际长度决定其有效下标，使用外层或固定第一行长度可能越界或遗漏。'
      ),
    ],
  }),
  unit({
    id: 'classes',
    title: '类、对象与实例方法',
    summary: '把属性与操作组合成有状态的对象，而非只在 main 中堆语句。',
    prerequisites: ['functions', 'scope'],
    view: 'memory',
    minutes: 35,
    objectives: ['创建具有字段和方法的类', '区分对象与引用变量', '解释 this'],
    sections: [
      [
        '类定义结构，实例具有身份',
        '类声明字段和方法，new 创建实例并执行构造过程。Counter a 与 Counter b 是引用变量，可以指向不同对象，也可以共享一个对象。对象身份、字段内容与变量声明类型是三个不同层面的信息，追踪时应同时区分。',
      ],
      [
        '实例方法操作接收者状态',
        'a.add(2) 在 a 所指对象上调用方法，this 表示接收者。局部变量只在本次调用中有效，字段则属于对象，可被后续调用读取。把业务动作写成方法，为封装与状态约束建立基础，而不是仅仅换一种存变量的语法。',
      ],
    ],
    pitfalls: ['声明一个引用变量不等于已经创建对象。', 'null 没有可调用实例目标。'],
    observe: ['查看两个 Counter 的不同编号，再跟随 this 修改其中一个。'],
    experiment: '令 b=a，再调用 b.add，观察共享对象的结果。',
    code: j(
      'Counter a = new Counter(3);\nCounter b = new Counter(10);\na.add(2);\nSystem.out.println(a.value + " " + b.value);',
      'class Counter {\n    int value;\n    Counter(int value) { this.value = value; }\n    void add(int step) { this.value += step; }\n}'
    ),
    expectedOutput: '5 10\n',
    quiz: [
      q(
        'Counter a; 已经创建 Counter 对象了吗？',
        ['已经', '没有，只声明引用变量', '创建两个对象'],
        1,
        '声明引用只是建立变量，实际对象通常由 new 等机制创建，使用前还需满足初始化规则。'
      ),
      q(
        '实例方法中的 this 表示？',
        ['当前接收调用的对象', '所有对象共用的类名', '方法返回值'],
        0,
        'this 指向当前实例方法的接收者，用它可区分对象字段和同名局部参数。'
      ),
    ],
  }),
  unit({
    id: 'constructors',
    title: '构造器、this 与初始化顺序',
    summary: '让对象从创建开始就进入合法状态，理解构造器链。',
    prerequisites: ['classes'],
    view: 'memory',
    objectives: ['定义构造器和重载', '区分 this(...) 与 this.field'],
    sections: [
      [
        '构造器没有普通返回类型',
        '构造器名称与类名一致，用于建立实例初始状态，可以按参数列表重载。若显式声明构造器，不能继续假定编译器仍提供无参默认构造器。初始化参数应足以建立业务所需不变量，避免半初始化对象到处流转。',
      ],
      [
        '构造器链必须遵守调用规则',
        'Java 17 中显式 this(...) 或 super(...) 必须位于构造器首条语句。this(...) 委托同类其他构造器，super(...) 委托父类构造器，二者不是普通字段访问。先完成父类构造，再建立子类状态，避免构造过程中调用可重写方法依赖未初始化字段。',
      ],
    ],
    pitfalls: ['void Student(...) 是普通方法，不是构造器。'],
    observe: ['从无参构造器委托到带参数构造器，观察字段何时赋值。'],
    experiment: '增加第二个参数，并让无参构造器提供一组明确默认值。',
    code: j(
      'Student a = new Student();\nStudent b = new Student("Nova");\nSystem.out.println(a.name + " " + b.name);',
      'class Student {\n    String name;\n    Student() { this("Astra"); }\n    Student(String name) { this.name = name; }\n}'
    ),
    expectedOutput: 'Astra Nova\n',
    quiz: [
      q(
        '构造器应声明什么返回类型？',
        ['void', '类名', '不声明返回类型'],
        2,
        '构造器不具有普通方法的返回类型，写 void 会把它变成同名普通方法。'
      ),
      q(
        'Java 17 中显式 this(...) 应放哪里？',
        ['构造器首条语句', '任意位置', '只能在 main 中'],
        0,
        'Java 17 的构造器链要求显式委托调用位于构造器首条语句，不能先执行普通业务操作。'
      ),
    ],
  }),
  unit({
    id: 'encapsulation',
    title: '封装与对象不变量',
    summary: '通过私有字段和业务方法控制合法状态，而非机械添加 getter/setter。',
    prerequisites: ['constructors', 'branch'],
    view: 'memory',
    objectives: ['用 private 限制直接访问', '设计表达业务规则的方法'],
    sections: [
      [
        '封装保护的是一致性',
        'private 阻止普通外部代码直接访问字段，但封装的价值在于让状态变化遵循业务规则。账户余额不能为负时，deposit 与 withdraw 应检查各自前提。给每个字段机械提供任意 setter，可能重新打开本应关闭的非法路径。',
      ],
      [
        '失败需要可理解的接口',
        '操作可用返回值表示未完成，或对违反契约的输入抛异常，选择应一致清楚。读方法可返回必要视图，但若直接暴露内部可变容器，外部仍可绕过规则。接口应控制需要控制的变化，而不是只改变字段可见性。',
      ],
    ],
    pitfalls: ['private 加任意 setter 不自动构成好的封装。'],
    observe: ['调用 deposit 后只通过 balance() 读取，确认负金额不会修改状态。'],
    experiment: '增加 withdraw 方法，明确余额不足时返回值与状态。',
    code: j(
      'Account account = new Account(10);\naccount.deposit(5);\naccount.deposit(-2);\nSystem.out.println(account.balance());',
      'class Account {\n    private int balance;\n    Account(int initial) { this.balance = initial; }\n    void deposit(int amount) { if (amount >= 0) balance += amount; }\n    int balance() { return balance; }\n}'
    ),
    expectedOutput: '15\n',
    quiz: [
      q(
        '封装最重要的目标是？',
        ['维护对象合法状态与接口契约', '给每个字段生成 setter', '让代码文件更长'],
        0,
        '访问控制是手段，关键是让状态只能通过符合业务规则的接口变化并保持一致性。'
      ),
      q(
        '返回内部可变列表可能带来什么？',
        ['调用方绕过对象规则修改状态', '自动深复制', '保证线程安全'],
        0,
        '直接暴露内部可变容器可能使外部绕开业务方法，需决定是否返回只读视图或防御性复制。'
      ),
    ],
  }),
  unit({
    id: 'references',
    title: '引用、别名与按值传递',
    summary: 'Java 始终按值传参，引用值的副本仍能访问同一对象。',
    prerequisites: ['classes', 'functions'],
    view: 'memory',
    concept: 'references',
    minutes: 35,
    objectives: ['解释共享对象修改', '区分参数重新赋值与字段更新'],
    sections: [
      [
        '复制引用值不等于复制对象',
        'Box b=a 后，两变量保存相同引用值，指向同一 Box。修改 b.value 能被 a 观察到。Java 不向普通程序暴露可做地址算术的原始指针，图中对象编号只用于本次运行的身份识别，不是内存物理地址。',
      ],
      [
        '参数重新绑定不会替换调用方变量',
        '方法接收引用值的副本，可以通过它修改共同对象，却不能仅靠给形参赋新对象来替换调用方变量。基本类型同样按值传递，只是复制的是基本值。把它说成“对象按引用传递”会掩盖这两种动作的差异。',
      ],
    ],
    pitfalls: ['Java 没有一套“对象按引用、整数按值”的双重传参规则。'],
    observe: ['观察 mutate 的字段修改可见，而 rebind 的新对象不替换 a。'],
    experiment: '让方法返回新对象并由调用方接收，比较显式替换与参数重绑定。',
    code: 'class Box { int value; Box(int value) { this.value = value; } }\npublic class Main {\n    static void mutate(Box box) { box.value = 7; }\n    static void rebind(Box box) { box = new Box(99); }\n    public static void main(String[] args) {\n        Box a = new Box(3);\n        mutate(a);\n        rebind(a);\n        System.out.println(a.value);\n    }\n}',
    expectedOutput: '7\n',
    quiz: [
      q(
        'Java 对象参数传递的是？',
        ['引用值的副本', '调用方变量本身', '对象所有字段的深复制'],
        0,
        'Java 按值传递，引用类型参数得到引用值副本，因此可共享目标但不直接替换调用方变量。'
      ),
      q(
        '在方法里 box=new Box(99) 会自动替换调用方 a 吗？',
        ['会', '不会，只重新绑定形参', '取决于字段名'],
        1,
        '给形参重新赋值改变的是局部参数保存的引用，调用方变量不会因此自动改指向。'
      ),
    ],
  }),
  unit({
    id: 'static-final',
    title: 'static、final 与共享状态',
    summary: '区分类级成员、实例成员和引用不可重绑。',
    prerequisites: ['classes', 'references'],
    view: 'memory',
    objectives: ['识别静态字段共享', '解释 final 引用与对象可变性'],
    sections: [
      [
        'static 属于类级状态',
        '静态字段不随每个实例各复制一份，适合常量、共享计数或真正类级功能。实例字段属于具体对象。滥用可变静态状态会让测试与调用顺序耦合，不能为了在 main 中访问方便就把所有业务字段改成 static。',
      ],
      [
        'final 限制赋值，不自动冻结对象',
        'final 变量初始化后不能重新赋值；若保存对象引用，目标对象仍可能可变。static final 常用于常量，但把可变列表声明为 static final 并不会使列表内容不可修改。不可变设计还需控制字段类型与暴露方式。',
      ],
    ],
    pitfalls: ['final List 不等于不可变 List。'],
    observe: ['查看类上的 created 和实例 value，以及 final 列表内容更新。'],
    experiment: '尝试给 final 引用重新赋值，阅读编译诊断，再比较合法的内容修改。',
    code: j(
      'Counter a = new Counter();\nCounter b = new Counter();\nfinal List<Integer> values = new ArrayList<>();\nvalues.add(3);\nSystem.out.println(Counter.created + " " + values);',
      'class Counter {\n    static int created = 0;\n    Counter() { created++; }\n}'
    ),
    expectedOutput: '2 [3]\n',
    quiz: [
      q(
        'final 对象引用保证什么？',
        ['不能重新赋值该变量', '对象内部全部不可变', '所有方法只读'],
        0,
        'final 约束变量的赋值，不会递归冻结引用目标，目标是否可变由其类型与接口决定。'
      ),
      q(
        'static 字段通常属于？',
        ['类级共享状态', '每个方法临时独立状态', '每个实例必有独立副本'],
        0,
        '静态字段与类关联，多个实例访问的是类级状态，不能当作每实例独立存储。'
      ),
    ],
  }),
  unit({
    id: 'inheritance',
    title: '继承、重写与父类契约',
    summary: '让子类型满足父类型预期，保留可替换性。',
    prerequisites: ['encapsulation', 'constructors'],
    view: 'memory',
    objectives: ['使用 extends 与 @Override', '理解构造与方法查找'],
    sections: [
      [
        '继承不只是减少重复代码',
        '子类继承可访问成员并可重写实例方法，应该在父类接口预期内扩展行为。若调用父类型接口时子类突然要求更苛刻输入或破坏结果约定，虽然语法合法，设计仍可能不适合替换。拥有一个组件则通常适合组合。',
      ],
      [
        '父类状态先完成构造',
        '子类构造器先委托父类构造，super 可调用父类实现。private 字段不能在子类中直接访问，但父类方法仍可维护它们。@Override 能让编译器检查确实覆盖了兼容方法，避免拼写错误变成无意的新方法。',
      ],
    ],
    pitfalls: ['重载与重写不是同一个机制。'],
    observe: ['查看 Dog 的实际运行类型与继承字段，再跟随重写方法。'],
    experiment: '删掉 @Override 对应的方法名一致性，观察编译器怎样帮助发现错误。',
    code: j(
      'Dog dog = new Dog("Astra");\nSystem.out.println(dog.speak());',
      'class Animal {\n    final String name;\n    Animal(String name) { this.name = name; }\n    String speak() { return name + ": ..."; }\n}\nclass Dog extends Animal {\n    Dog(String name) { super(name); }\n    @Override String speak() { return name + ": woof"; }\n}'
    ),
    expectedOutput: 'Astra: woof\n',
    quiz: [
      q(
        '@Override 的价值之一是？',
        ['检查方法确实重写兼容父方法', '自动复制所有对象', '禁止所有继承'],
        0,
        '注解让编译器验证覆盖关系，可发现拼写或签名不匹配导致的意外新方法。'
      ),
      q(
        '继承关系应重点满足什么？',
        ['子类型可在预期契约内替换父类型', '字段越多越好', '所有父类方法都删除'],
        0,
        '好的继承要求可替换性，调用方按父类型契约使用时应仍获得符合预期的行为。'
      ),
    ],
  }),
  unit({
    id: 'polymorphism',
    title: '多态与动态方法分派',
    summary: '用同一接口操作不同对象，让行为随实际类型变化。',
    prerequisites: ['inheritance', 'references'],
    view: 'memory',
    minutes: 35,
    objectives: ['区分声明类型与运行类型', '解释重写方法的动态分派'],
    sections: [
      [
        '声明类型约束可用接口',
        'Animal pet=new Dog() 中 pet 的声明类型是 Animal，运行对象类型是 Dog。编译时根据声明类型检查能否调用方法，运行时对重写的实例方法选择实际对象的实现。这使流程可以依赖稳定抽象，而非每处判断具体类名。',
      ],
      [
        '动态分派不覆盖所有语言机制',
        '字段访问、static 方法、重载选择与实例方法重写有不同规则。重载通常在编译期根据静态类型选择签名，不能把所有同名访问都称为动态多态。需要子类特有操作时应重新审视接口，而不是到处强制转换。',
      ],
    ],
    pitfalls: ['实例方法重写与字段隐藏的规则不同。'],
    observe: ['查看 Shape 声明下的两个实际类型，以及同一 area 调用产生的不同实现。'],
    experiment: '增加第三种 Shape，使主循环不添加类型分支也能处理。',
    code: j(
      'Shape[] shapes = {new Square(3), new Rectangle(2, 4)};\nint total = 0;\nfor (Shape shape : shapes) total += shape.area();\nSystem.out.println(total);',
      'interface Shape { int area(); }\nclass Square implements Shape {\n    int side;\n    Square(int side) { this.side = side; }\n    public int area() { return side * side; }\n}\nclass Rectangle implements Shape {\n    int width, height;\n    Rectangle(int w, int h) { width = w; height = h; }\n    public int area() { return width * height; }\n}'
    ),
    expectedOutput: '17\n',
    quiz: [
      q(
        '重写实例方法的实现由什么决定？',
        ['实际对象类型', '引用变量名字', '只由声明顺序'],
        0,
        '编译时检查可调用接口，运行时重写实例方法根据实际对象类型进行动态分派。'
      ),
      q(
        '重载签名选择通常在哪个阶段决定？',
        ['编译期按静态类型', '总在运行时猜测', '由对象地址大小决定'],
        0,
        '重载与重写是不同机制，重载签名通常依据编译期类型规则选择，再可能发生该签名的重写分派。'
      ),
    ],
  }),
  unit({
    id: 'abstract',
    title: '抽象类与模板行为',
    summary: '保留共享状态和部分流程，把变化点交给子类。',
    prerequisites: ['inheritance', 'polymorphism'],
    view: 'memory',
    objectives: ['定义抽象方法', '区分抽象类与可实例化具体类'],
    sections: [
      [
        '抽象类可以提供部分实现',
        'abstract 类不能直接实例化，但可以有字段、构造器和已实现方法。抽象方法声明需要子类提供的行为，具体子类必须完成要求。它适合真正共享状态与部分流程的类型体系，不应只为了分类标签而创建空洞层级。',
      ],
      [
        '模板流程与变化点要清楚',
        '基类可定义统一流程，在其中调用抽象方法取得差异行为。若子类可以随意破坏流程，需考虑 final 或更小的接口边界。但抽象越多不意味着设计越好，简单组合在许多业务中更易维护。',
      ],
    ],
    pitfalls: ['抽象类可以有构造器，但不能直接 new 抽象类实例。'],
    observe: ['跟随 shared describe 流程进入子类提供的 value。'],
    experiment: '增加另一子类，保持 describe 的公共流程不变。',
    code: j(
      'Metric metric = new ConstantMetric(7);\nSystem.out.println(metric.describe());',
      'abstract class Metric {\n    abstract int value();\n    String describe() { return "value=" + value(); }\n}\nclass ConstantMetric extends Metric {\n    int amount;\n    ConstantMetric(int amount) { this.amount = amount; }\n    @Override int value() { return amount; }\n}'
    ),
    expectedOutput: 'value=7\n',
    quiz: [
      q(
        '抽象类能否包含已实现方法？',
        ['能', '不能', '只能包含常量'],
        0,
        '抽象类可同时包含字段、构造器、抽象方法与普通实现，用来表达部分共用行为。'
      ),
      q(
        '具体子类通常需要满足什么？',
        ['实现继承的抽象方法要求', '删除父类构造器', '禁止拥有字段'],
        0,
        '非抽象具体子类必须完成其抽象方法义务，才能作为可实例化类型使用。'
      ),
    ],
  }),
  unit({
    id: 'interfaces',
    title: '接口：面向能力编程',
    summary: '用小而明确的契约连接可替换实现。',
    prerequisites: ['polymorphism', 'abstract'],
    view: 'memory',
    objectives: ['实现接口并以接口类型引用', '理解 default 与多接口能力'],
    sections: [
      [
        '接口定义调用方所依赖的能力',
        '接口让调用方依赖需要的操作，而不是具体实现。一个类可以实现多个接口，适合表达可以保存、可以比较等能力。接口方法的输入输出与错误语义仍需说明，只有相同方法名并不足以证明业务可替换。',
      ],
      [
        '默认方法不等于随意共享状态',
        '接口可提供 default 和 static 方法等能力，default 可为实现提供通用行为，但冲突时需要明确解决。接口字段是常量语义，不适合存放每个对象的可变业务状态；需要状态时由实现类负责。',
      ],
    ],
    pitfalls: ['实现 public 接口方法时不能降低访问权限。'],
    observe: ['以 Store 类型引用 MemoryStore，跟随实际 save 实现。'],
    experiment: '新增另一个 Store 实现，让调用方保持不变。',
    code: j(
      'Store store = new MemoryStore();\nstore.save("Astra");\nSystem.out.println(store.size());',
      'interface Store {\n    void save(String text);\n    int size();\n}\nclass MemoryStore implements Store {\n    private final List<String> items = new ArrayList<>();\n    public void save(String text) { items.add(text); }\n    public int size() { return items.size(); }\n}'
    ),
    expectedOutput: '1\n',
    quiz: [
      q(
        '调用方依赖接口的主要好处是？',
        ['在契约内替换实现', '自动消除所有错误', '保证所有实现同样快'],
        0,
        '接口把调用需求与具体实现分开，只要实现满足行为契约，就可以替换而不改调用流程。'
      ),
      q(
        '接口字段适合保存每个实例的可变状态吗？',
        ['适合', '不适合，应由实例实现管理', '必须用来存余额'],
        1,
        '接口字段具有常量相关语义，不是每个实现对象的独立可变字段存储。'
      ),
    ],
  }),
  unit({
    id: 'composition',
    title: '组合与依赖注入',
    summary: '用显式构造参数连接对象，让职责边界可见。',
    prerequisites: ['interfaces', 'encapsulation'],
    view: 'memory',
    objectives: ['以对象字段表达拥有关系', '通过构造参数替换协作者'],
    sections: [
      [
        '对象可以委托而不继承',
        'Notes 需要 Store 的保存能力，它拥有一个 Store，而不是 Store 的子类型。组合把职责分给协作者，业务方法委托明确任务。避免为了复用少量代码而强行继承，造成调用方获得本不应暴露的方法。',
      ],
      [
        '依赖注入可以很直接',
        '把所需 Store 传入构造器就是一种依赖注入，不必先引入复杂框架。测试可传入内存实现，正式应用可换成另一实现，但外部契约应稳定。构造器应处理不允许的空依赖，防止运行很久后才遇到空引用。',
      ],
    ],
    pitfalls: ['依赖注入不是必须安装某个框架才能使用。'],
    observe: ['沿 notes.store 的引用找到实际保存记录的对象。'],
    experiment: '用只统计保存次数的测试实现替换 Store，验证业务调用。',
    code: j(
      'MemoryStore store = new MemoryStore();\nNotes notes = new Notes(store);\nnotes.add("pointer");\nSystem.out.println(store.size());',
      'interface Store { void save(String text); }\nclass MemoryStore implements Store {\n    final List<String> items = new ArrayList<>();\n    public void save(String text) { items.add(text); }\n    int size() { return items.size(); }\n}\nclass Notes {\n    private final Store store;\n    Notes(Store store) { this.store = Objects.requireNonNull(store); }\n    void add(String text) { store.save(text); }\n}'
    ),
    expectedOutput: '1\n',
    quiz: [
      q(
        'Notes 拥有 Store 更适合什么关系？',
        ['组合', '必须继承 Store', '同名静态字段'],
        0,
        '“拥有并使用一个协作者”通常用组合表达，继承则要求真实的可替换类型关系。'
      ),
      q(
        '用构造器传入依赖是否属于依赖注入？',
        ['是', '不是，必须有大型框架', '只对字符串成立'],
        0,
        '依赖注入的核心是由外部提供协作者，构造器传参已能直接表达这一方式。'
      ),
    ],
  }),
  unit({
    id: 'equals',
    title: 'equals、hashCode 与值对象',
    summary: '让业务相等与哈希容器保持一致，保留身份比较。',
    prerequisites: ['references', 'encapsulation'],
    view: 'memory',
    objectives: ['实现内容相等', '维护相等与哈希一致性'],
    sections: [
      [
        '业务相等需要明确字段规则',
        'Object 默认 equals 接近身份语义，值对象可以按相关字段重写。相等关系应满足自反、对称、传递等要求，并与 null 比较为 false。继承层次中新增字段可能让对称性难以维护，值对象设计应谨慎选择扩展方式。',
      ],
      [
        '相等对象必须具有相同哈希值',
        '重写 equals 时通常也要重写 hashCode，使相等对象在 HashSet、HashMap 中能正确协作。作为键的关键字段不应在加入容器后改变。不同对象哈希相同并不代表相等，哈希碰撞仍需 equals 区分。',
      ],
    ],
    pitfalls: ['只重写 equals 不重写 hashCode 会破坏哈希容器契约。'],
    observe: ['比较两个独立 Point 的 equals、== 与 HashSet 去重数量。'],
    experiment: '改变一个字段，检查相等结果和去重数量。',
    code: j(
      'Point a = new Point(2, 3);\nPoint b = new Point(2, 3);\nSet<Point> points = new HashSet<>();\npoints.add(a); points.add(b);\nSystem.out.println(a.equals(b) + " " + (a == b) + " " + points.size());',
      'final class Point {\n    final int x, y;\n    Point(int x, int y) { this.x = x; this.y = y; }\n    @Override public boolean equals(Object other) {\n        if (!(other instanceof Point)) return false;\n        Point p = (Point) other;\n        return x == p.x && y == p.y;\n    }\n    @Override public int hashCode() { return Objects.hash(x, y); }\n}'
    ),
    expectedOutput: 'true false 1\n',
    quiz: [
      q(
        '相等对象的 hashCode 应怎样？',
        ['相同', '必须不同', '由变量名决定'],
        0,
        '哈希容器契约要求相等对象具有相同哈希值，反过来哈希相同不保证对象相等。'
      ),
      q(
        '把可变字段用作哈希键的依据有什么风险？',
        ['修改后可能破坏查找定位', '自动深复制', '保证去重更快'],
        0,
        '键加入容器后若参与哈希或相等的状态改变，原有存储位置可能不再匹配新的查找规则。'
      ),
    ],
  }),
  unit({
    id: 'immutable',
    title: '不可变对象与防御性复制',
    summary: '控制状态外露，区分 final、只读视图与真正快照。',
    prerequisites: ['encapsulation', 'static-final', 'equals'],
    view: 'memory',
    objectives: ['设计不可变字段组合', '按需求复制可变输入'],
    sections: [
      [
        '不可变是对象设计的整体性质',
        '不可变对象在构造完成后可观察状态不再变化，需要限制字段更新、选择合适成员类型并防止子类破坏约束。final 引用只保证不重绑，若其列表仍可被外部修改，对象就不具备预期的不可变快照语义。',
      ],
      [
        '复制与只读视图有不同含义',
        'List.copyOf 创建不可修改列表，但元素若本身可变仍可能共享；unmodifiableList 常是对原列表的只读视图，底层变化可能仍可见。要明确需要外层快照还是递归独立数据，再决定防御性复制策略。',
      ],
    ],
    pitfalls: ['不可修改外层列表不保证元素深度不可变。'],
    observe: ['修改构造时传入的原列表，检查 Snapshot 的内容保持独立。'],
    experiment: '将元素换成可变对象，分析还需要哪些额外复制。',
    code: j(
      'List<String> source = new ArrayList<>(List.of("C"));\nSnapshot snapshot = new Snapshot(source);\nsource.add("Java");\nSystem.out.println(snapshot.items());',
      'final class Snapshot {\n    private final List<String> values;\n    Snapshot(List<String> input) { values = List.copyOf(input); }\n    List<String> items() { return values; }\n}'
    ),
    expectedOutput: '[C]\n',
    quiz: [
      q(
        'List.copyOf 对内部可变元素是否自动深复制？',
        ['是', '不是', '会自动转成字符串'],
        1,
        '它创建不可修改的外层列表，但元素引用仍可能共享，深度不可变需要额外设计。'
      ),
      q(
        'final List 字段足以证明对象不可变吗？',
        ['足以', '不足以，还要防止内容变化和外露', '只看字段数量'],
        1,
        'final 约束引用赋值，不限制目标内容；不可变性需要结合成员类型、构造和访问接口判断。'
      ),
    ],
  }),
  unit({
    id: 'generics',
    title: '泛型：复用与类型约束',
    summary: '用类型参数表达容器元素，避免不必要的强制转换。',
    prerequisites: ['interfaces', 'references'],
    view: 'memory',
    objectives: ['定义泛型类', '理解不变性与通配符方向'],
    sections: [
      [
        '类型参数保留调用处的约束',
        'Box<T> 使同一结构适用于不同引用类型，编译器据类型实参检查存入和取出。泛型通常不能直接使用基本类型，应使用 Integer 等包装类型。Java 泛型主要通过擦除实现，运行时并不为每个类型实参创建一套独立泛型类。',
      ],
      [
        '通配符表达读写边界',
        'List<Integer> 不能直接当作 List<Number>。? extends Number 适合把元素作为 Number 读取，但不能随意加入任意 Number；? super Integer 可接收 Integer，读取时只保证 Object。先看接口需要生产还是消费数据，再选边界。',
      ],
    ],
    pitfalls: ['List<Integer> 不是 List<Number> 的普通子类型。', '原始类型会丢失编译期类型检查能力。'],
    observe: ['观察 Box<String> 的声明类型与内部实际对象。'],
    experiment: '定义读取 ? extends Number 列表求和的方法，说明为何不向其中随意 add。',
    code: j(
      'Box<String> box = new Box<>("Astra");\nSystem.out.println(box.get());',
      'class Box<T> {\n    private final T value;\n    Box(T value) { this.value = value; }\n    T get() { return value; }\n}'
    ),
    expectedOutput: 'Astra\n',
    quiz: [
      q(
        'List<Integer> 能直接赋给 List<Number> 吗？',
        ['能', '不能，泛型通常不这样协变', '只能在空列表时'],
        1,
        '这种赋值会允许向整数列表加入其他 Number，因此 Java 泛型通常保持不变性。'
      ),
      q(
        '? extends Number 的主要使用方向是？',
        ['按 Number 读取', '任意写入所有 Number', '当作 int 数组'],
        0,
        'extends 通配符描述未知 Number 子类型，适合读取为上界，不能保证任意 Number 可写入。'
      ),
    ],
  }),
  unit({
    id: 'collections',
    title: 'List、泛型容器与遍历修改',
    summary: '从固定数组走向可扩展集合，选择合适的修改方式。',
    prerequisites: ['generics', 'traversal'],
    view: 'memory',
    objectives: ['使用 ArrayList 与 List 接口', '避免遍历期间的不当结构修改'],
    sections: [
      [
        '接口与实现分开选择',
        'List 表达有序、可重复的元素序列，ArrayList 是常见可扩展实现。get、set、add、remove 各有不同语义和成本，长度通过 size() 获取，不是数组 length。List.of 的结果不可修改，不能因为类型是 List 就假定能添加元素。',
      ],
      [
        '删除策略要配合遍历机制',
        '增强 for 中直接结构性修改普通 ArrayList 可能触发并发修改检查，即使没有多线程。可以使用 removeIf、合适迭代器 remove 或先收集再处理。选择方式应保证不遗漏元素，并让筛选意图清楚。',
      ],
    ],
    pitfalls: ['ArrayList<Integer>.remove(1) 通常按下标删除，而非删除数值 1。'],
    observe: ['查看扩容列表的内容变化与 removeIf 后剩余项。'],
    experiment: '加入连续多个负数，确认筛选不会跳过相邻项。',
    code: j(
      'List<Integer> values = new ArrayList<>(List.of(3, -1, 2, -4));\nvalues.removeIf(value -> value < 0);\nvalues.add(5);\nSystem.out.println(values);'
    ),
    expectedOutput: '[3, 2, 5]\n',
    quiz: [
      q(
        'List 的元素数用什么读取？',
        ['size()', 'length 字段', 'sizeof'],
        0,
        '集合接口通过 size() 提供元素数量，数组才有 length 字段，二者不是完全相同的结构。'
      ),
      q(
        'List.of(...) 得到的列表一定能 add 吗？',
        ['一定', '不能，它不可修改', '只看元素为整数'],
        1,
        'List 接口不保证所有实现可修改，List.of 创建不可修改列表，修改会失败。'
      ),
    ],
  }),
  unit({
    id: 'map-set',
    title: 'Map、Set 与稳定展示',
    summary: '用映射计数、用集合去重，并把排序作为独立展示规则。',
    prerequisites: ['collections', 'equals'],
    view: 'memory',
    objectives: ['使用 getOrDefault 计数', '理解哈希与有序实现的差别'],
    sections: [
      [
        '映射和集合解决不同任务',
        'Map 把键映射到值，Set 表示不重复成员。HashMap 与 HashSet 不保证按插入或排序顺序遍历；TreeMap 按比较规则维护键顺序，LinkedHashMap 可表达插入顺序。需要什么顺序应明确选择，不能依赖一次截图中的偶然顺序。',
      ],
      [
        '键的相等与稳定性影响正确性',
        '哈希容器依赖 equals/hashCode 协作，树结构还依赖比较规则。键在容器期间不宜改变参与定位的状态。频次统计可以用 getOrDefault 取得旧值再写回，新词与重复词需要不同的初始分支但可以用相同更新公式。',
      ],
    ],
    pitfalls: ['HashMap 的遍历顺序不是默认字典序。'],
    observe: ['查看计数更新，再观察 TreeMap 稳定按键展示。'],
    experiment: '将 TreeMap 换成 HashMap，讨论为什么自测不应依赖其显示顺序。',
    code: j(
      'Map<String, Integer> counts = new TreeMap<>();\nfor (String word : List.of("star", "moon", "star")) {\n    counts.put(word, counts.getOrDefault(word, 0) + 1);\n}\nSystem.out.println(counts);'
    ),
    expectedOutput: '{moon=1, star=2}\n',
    quiz: [
      q(
        '需要按键排序遍历时可选择？',
        ['TreeMap', '假定 HashMap 总有序', 'Object[] 随机放置'],
        0,
        'TreeMap 根据比较规则维护键顺序，HashMap 不提供这种排序遍历保证。'
      ),
      q(
        '哈希键在存入后修改定位相关字段可能？',
        ['破坏后续查找', '自动刷新所有桶', '总能提高性能'],
        0,
        '哈希位置与相等判断依赖键状态，改变这些状态可能让容器无法按原规则找到记录。'
      ),
    ],
  }),
  unit({
    id: 'exceptions',
    title: '异常、检查型错误与恢复边界',
    summary: '保留失败原因，在有能力处理的位置捕获。',
    prerequisites: ['functions', 'encapsulation'],
    objectives: ['使用 try-catch-finally', '区分检查型与非检查型异常'],
    sections: [
      [
        '抛出后沿调用链查找处理者',
        '异常中断当前正常路径，寻找匹配 catch。Java 的检查型异常通常需捕获或在方法签名声明 throws；RuntimeException 等非检查型异常不受同样的编译要求，但仍需要合理的业务处理。不要把所有错误简单转成默认成功值。',
      ],
      [
        '清理与恢复是不同职责',
        'catch 处理预期失败，finally 在退出结构时执行清理。finally 中 return 或再抛异常可能覆盖原结果，需谨慎。错误信息应帮助定位具体操作，不应吞掉异常后让学生误以为程序正常完成。',
      ],
    ],
    pitfalls: ['catch(Exception) 后完全忽略，会丢失重要诊断。'],
    observe: ['跟随 parseInt 失败进入 catch，再观察 finally。'],
    experiment: '将文本改为 "12"，比较成功路径与清理路径。',
    code: j(
      'String text = "bad";\ntry {\n    int value = Integer.parseInt(text);\n    System.out.println(value);\n} catch (NumberFormatException error) {\n    System.out.println("invalid integer");\n} finally {\n    System.out.println("checked");\n}'
    ),
    expectedOutput: 'invalid integer\nchecked\n',
    quiz: [
      q(
        '检查型异常通常要求什么？',
        ['捕获或声明 throws', '一律忽略', '转为静态字段'],
        0,
        '编译器要求调用方按检查型异常规则处理传播，捕获或声明让错误路径成为接口的一部分。'
      ),
      q(
        'finally 中 return 可能造成什么？',
        ['覆盖原返回值或异常传播', '自动修复错误', '仅改变注释'],
        0,
        'finally 的控制转移可能取代正在进行的返回或异常，通常应保持清理逻辑简单。'
      ),
    ],
  }),
  unit({
    id: 'resources',
    title: 'try-with-resources 与关闭顺序',
    summary: '让 AutoCloseable 资源按结构自动清理。',
    prerequisites: ['exceptions', 'interfaces'],
    objectives: ['使用资源声明结构', '解释逆序关闭与异常处理'],
    sections: [
      [
        '资源实现可关闭协议',
        'try-with-resources 管理实现 AutoCloseable 的资源，在离开代码块时调用 close。可以声明多个资源，关闭顺序与创建顺序相反。与手写 finally 相比，这种结构更直接地表达资源的使用范围与清理义务。',
      ],
      [
        '关闭失败不应掩盖正文失败',
        '若正文和关闭都抛异常，语言按规则保留主要异常并记录受抑制异常，便于诊断。课程使用内存中的 StringReader 展示资源结构，不依赖宿主个人文件。真实网络和文件资源还需考虑权限、编码和业务重试等具体契约。',
      ],
    ],
    pitfalls: ['资源关闭不代表业务操作一定成功。'],
    observe: ['查看 reader 在 try 块中的可用范围，以及块退出后的输出。'],
    experiment: '定义两个简单 AutoCloseable，打印关闭顺序，验证逆序规则。',
    code: j(
      'int first;\ntry (StringReader reader = new StringReader("Astra")) {\n    first = reader.read();\n    System.out.println((char) first);\n}\nSystem.out.println("closed");'
    ),
    expectedOutput: 'A\nclosed\n',
    quiz: [
      q(
        '多个资源通常按什么顺序关闭？',
        ['声明的逆序', '随机顺序', '永不关闭'],
        0,
        '资源按创建声明的相反顺序关闭，适合存在依赖关系的分层资源清理。'
      ),
      q(
        'try-with-resources 要求资源具备什么？',
        ['AutoCloseable 协议', '必须是数组', '必须有 main'],
        0,
        '结构依赖 AutoCloseable 的 close 协议来执行退出清理，不局限于文件类型。'
      ),
    ],
  }),
  unit({
    id: 'lambdas',
    title: 'Lambda 与函数式接口',
    summary: '把一小段行为作为参数，理解捕获约束。',
    prerequisites: ['interfaces', 'generics'],
    objectives: ['使用函数式接口接收行为', '说明 effectively final 捕获'],
    sections: [
      [
        'Lambda 提供接口实现的一种表达',
        '函数式接口具有一个抽象方法，Lambda 根据目标类型提供对应行为。标准库的 Predicate、Function、Consumer 等区分判断、转换与消费。Lambda 不是任意脱离类型的匿名代码，参数与结果仍由目标接口检查。',
      ],
      [
        '捕获的局部变量需要稳定绑定',
        'Lambda 使用的外层局部变量必须 final 或有效 final，不能在捕获前后随意重新赋值。若捕获对象引用，目标对象仍可变，但滥用可变外部状态会使流程难以推理。示例追踪显示调用边界，标准库内部步骤以原子操作呈现。',
      ],
    ],
    pitfalls: ['可捕获对象可变，不等于捕获的局部引用可任意重新赋值。'],
    observe: ['查看 factor 与实际 applyAsInt 的结果。'],
    experiment: '改成另一种 IntUnaryOperator，并保持调用代码不变。',
    code: 'import java.util.function.IntUnaryOperator;\npublic class Main {\n    public static void main(String[] args) {\n        int factor = 3;\n        IntUnaryOperator times = value -> value * factor;\n        int answer = times.applyAsInt(4);\n        System.out.println(answer);\n    }\n}',
    expectedOutput: '12\n',
    quiz: [
      q(
        'Lambda 的目标类型通常是？',
        ['函数式接口', '任意整数', '文件路径'],
        0,
        'Java Lambda 依据目标函数式接口获得参数与结果类型，不是没有类型约束的独立脚本。'
      ),
      q(
        '捕获外层局部变量通常要求？',
        ['final 或有效 final', '必须 static', '必须是字符串'],
        0,
        '稳定的局部绑定是捕获规则的重要条件；引用目标可变与引用变量能否重新赋值要区分。'
      ),
    ],
  }),
  unit({
    id: 'streams',
    title: 'Stream 数据流水线',
    summary: '把来源、筛选、映射与终止操作组成清晰的数据处理。',
    prerequisites: ['lambdas', 'collections'],
    objectives: ['组合 filter、map 与归约', '理解惰性与一次消费'],
    sections: [
      [
        '中间操作描述，终止操作触发',
        'Stream 流水线从数据源开始，经 filter 和 map 等中间操作描述处理，sum、collect 等终止操作触发消费。流不是另一个保存全部元素的 List，也不能把同一已消费流反复当成新流使用。',
      ],
      [
        '避免为了简洁隐藏副作用',
        '纯筛选和映射适合流，复杂状态更新可能普通循环更清楚。不要靠 peek 的副作用建立关键业务规则，也不要随意 parallel 就声称更快。教学回放展示用户语句边界，库内部流调度不会被伪装成逐条用户代码。',
      ],
    ],
    pitfalls: ['Stream 一般只能消费一次。'],
    observe: ['对照筛选后的偶数和平方结果，检查 sum。'],
    experiment: '用普通循环写出相同规则，比较可读性和中间状态。',
    code: j(
      'List<Integer> values = List.of(1, 2, 3, 4);\nint answer = values.stream()\n    .filter(value -> value % 2 == 0)\n    .mapToInt(value -> value * value)\n    .sum();\nSystem.out.println(answer);'
    ),
    expectedOutput: '20\n',
    quiz: [
      q(
        '哪个操作通常触发流消费？',
        ['sum 等终止操作', '只写 filter', '只取得 stream'],
        0,
        '中间操作建立处理描述，终止操作才请求并消费结果，形成完整执行流水线。'
      ),
      q(
        'parallel 是否自动保证更快？',
        ['保证', '不保证，取决于任务和开销', '保证更省内存'],
        1,
        '并行有调度与共享成本，还受任务规模和操作特性影响，不能仅凭使用并行接口承诺性能。'
      ),
    ],
  }),
  unit({
    id: 'records',
    title: 'record 与数据载体',
    summary: '用 Java 17 的记录类表达固定字段的值语义。',
    prerequisites: ['equals', 'immutable'],
    view: 'memory',
    objectives: ['声明记录组件', '理解浅层不可变与生成方法'],
    sections: [
      [
        'record 减少数据类样板',
        'record 为组件生成访问器、相等、哈希与表示等方法，适合以数据承载为主的类型。访问器通常是 x() 而非公开字段 x。记录类不能用作任意继承层级的基类，但可以实现接口，仍需根据职责选择普通类或记录类。',
      ],
      [
        '组件引用不可重绑不等于深度冻结',
        '记录组件对应字段具有 final 约束，若组件是可变列表，列表内容仍可能变化。需要快照时可在构造阶段进行防御性复制。组件类型与业务验证仍需清楚，自动生成方法不会替代输入合法性检查。',
      ],
    ],
    pitfalls: ['record 内含 List 不自动得到深度不可变对象。'],
    observe: ['比较两个相同组件的新记录的 equals 与身份。'],
    experiment: '添加校验构造器或列表组件，说明不可变边界。',
    code: j(
      'Point a = new Point(2, 3);\nPoint b = new Point(2, 3);\nSystem.out.println(a.x() + a.y());\nSystem.out.println(a.equals(b) + " " + (a == b));',
      'record Point(int x, int y) {}'
    ),
    expectedOutput: '5\ntrue false\n',
    quiz: [
      q(
        'record Point(int x,int y) 的常见访问器是？',
        ['x() 与 y()', '公开字段 x 与 y', 'get 所有字段的数组'],
        0,
        '记录组件生成同名访问器方法，调用形式为 x()，并非把私有组件字段直接公开。'
      ),
      q(
        'record 组件为可变列表时，内容会自动冻结吗？',
        ['会', '不会，还需防御性设计', '自动深复制三次'],
        1,
        '组件引用不可重绑不等于内部对象不可变，集合元素与外部别名都需要按业务设计。'
      ),
    ],
  }),
  unit({
    id: 'testing',
    title: '契约、边界与对象测试',
    summary: '让方法和对象行为可以复核，而非只凭默认演示判断。',
    prerequisites: ['encapsulation', 'exceptions', 'collections'],
    objectives: ['设计状态变化前后的检查', '区分 Java assert 与显式测试失败'],
    sections: [
      [
        '测试覆盖行为而非私有实现',
        '从公开方法的契约设计正常、边界和失败场景。账户测试可检查初始余额、合法入账和拒绝负金额后状态保持。不要仅验证私有字段的具体布局，否则重构实现会破坏并未改变业务行为的测试。',
      ],
      [
        '断言开关与正式测试工具',
        'Java 的 assert 默认可能关闭，需要启用参数，因此必须生效的演示检查可显式抛 AssertionError。正式工程常用 JUnit 等测试工具；当前页面提供多输入实际执行自测，并明确其覆盖范围，不把有限用例当作正式自动评分证明。',
      ],
    ],
    pitfalls: ['Java assert 不是默认总会执行的输入校验机制。'],
    observe: ['三条显式检查分别验证零、负数和正数规则。'],
    experiment: '故意写错 magnitude 分支，检查失败信息与之前状态是否保留。',
    code: 'public class Main {\n    static int magnitude(int n) { return n < 0 ? -n : n; }\n    static void check(boolean ok) {\n        if (!ok) throw new AssertionError("check failed");\n    }\n    public static void main(String[] args) {\n        check(magnitude(0) == 0);\n        check(magnitude(-5) == 5);\n        check(magnitude(7) == 7);\n        System.out.println("3 checks passed");\n    }\n}',
    expectedOutput: '3 checks passed\n',
    quiz: [
      q(
        'Java assert 默认是否一定开启？',
        ['一定', '不一定，通常需启用', '只由变量名决定'],
        1,
        'assert 受运行参数控制，不能拿可关闭的断言替代必须生效的外部输入校验。'
      ),
      q(
        '对象测试更应关注？',
        ['公开契约与可观察状态变化', '所有私有变量命名', '源码行数'],
        0,
        '测试公开行为能在保持业务语义的重构后继续有效，过度绑定内部布局会增加维护成本。'
      ),
    ],
  }),
  unit({
    id: 'project',
    title: '综合项目：课程成绩服务',
    summary: '用封装、映射与排序完成可测试的课程记录。',
    prerequisites: ['encapsulation', 'map-set', 'generics', 'testing'],
    view: 'memory',
    minutes: 45,
    objectives: ['以类管理唯一记录', '分离输入、业务计算与格式化', '处理空数据与更新'],
    sections: [
      [
        '先确定记录身份和更新规则',
        'GradeBook 使用姓名作唯一键，put 更新当前成绩，passed 按姓名排序输出及格者，average 计算当前唯一记录平均值。重复姓名是更新而非新增人数，及格线包含 60，这些都是业务契约而非界面装饰。',
      ],
      [
        '保持服务与展示边界',
        '业务类不直接读取 Scanner 或打印，可用构造数据独立测试；主程序只负责输入和输出。空簿平均值约定为 0.0，数值格式用固定 Locale 保证小数点稳定。真实账户保存、权限与教师评分仍属于后续后端范围。',
      ],
    ],
    pitfalls: ['不要用输入行数作更新后记录数。'],
    observe: ['查看 scores 映射和对象方法调用，比较输入顺序与输出顺序。'],
    experiment: '增加同名更新与全不及格场景，解释排序和平均值。',
    code: j(
      'GradeBook book = new GradeBook();\nbook.put("Astra", 80);\nbook.put("Nova", 50);\nSystem.out.println(book.passed());\nSystem.out.printf(Locale.ROOT, "%.2f%n", book.average());',
      'class GradeBook {\n    private final Map<String, Integer> scores = new TreeMap<>();\n    void put(String name, int score) { scores.put(name, score); }\n    List<String> passed() {\n        List<String> result = new ArrayList<>();\n        for (String name : scores.keySet()) if (scores.get(name) >= 60) result.add(name);\n        return result;\n    }\n    double average() {\n        if (scores.isEmpty()) return 0.0;\n        int total = 0;\n        for (int score : scores.values()) total += score;\n        return (double) total / scores.size();\n    }\n}'
    ),
    expectedOutput: '[Astra]\n65.00\n',
    quiz: [
      q(
        '同名更新后平均值分母应使用？',
        ['当前唯一记录数量', '累计输入行数', '固定为 100'],
        0,
        '本项目契约按姓名更新，人数应来自当前映射大小，而不是历史录入次数。'
      ),
      q(
        '为什么格式化指定 Locale.ROOT？',
        ['让小数点等输出规则稳定', '让所有浮点计算精确', '绕过输入验证'],
        0,
        'Locale 控制格式化的区域规则，指定统一区域有助于跨环境得到稳定可核对的文本。'
      ),
    ],
  }),
];
for (const lesson of advanced) {
  lesson.exercise = javaExercises[lesson.id];
  lesson.references = [{ title: 'dev.java 官方学习教程', url: 'https://dev.java/learn/' }];
}
export const javaCourse: Course = {
  language: 'java',
  title: 'Java · 从方法走向面向对象设计',
  description: '以类型、封装、继承、多态与接口为主线，连接集合、异常和可测试的对象协作。',
  outcomes: [
    '理解引用按值传递与动态分派',
    '设计保持不变量的对象',
    '用泛型与集合组织数据',
    '处理异常和资源并独立测试行为',
  ],
  lessons: [...basics('java'), ...advanced],
  chapters: [
    {
      id: 'start',
      title: '程序起点与类型',
      description: '入口、输入输出、表达式和字符串',
      icon: 'terminal',
      lessons: ['output', 'input', 'types', 'operators', 'strings'],
    },
    {
      id: 'control',
      title: '控制结构',
      description: '顺序、判断、循环与分支退出',
      icon: 'branch',
      lessons: ['sequence', 'branch', 'switch', 'loops', 'break-continue', 'nested', 'practice'],
    },
    {
      id: 'methods',
      title: '方法、作用域与数组',
      description: '参数、递归、遍历和二维结构',
      icon: 'function',
      lessons: ['functions', 'scope', 'recursion', 'arrays', 'traversal', 'matrix'],
    },
    {
      id: 'objects',
      title: '类与封装',
      description: '对象身份、构造、引用和状态约束',
      icon: 'layers',
      lessons: ['classes', 'constructors', 'encapsulation', 'references', 'static-final'],
    },
    {
      id: 'polymorphism',
      title: '继承、多态与接口',
      description: '可替换行为、抽象与组合协作',
      icon: 'code',
      lessons: ['inheritance', 'polymorphism', 'abstract', 'interfaces', 'composition'],
    },
    {
      id: 'values',
      title: '值语义与泛型容器',
      description: '相等、不可变、泛型与集合',
      icon: 'database',
      lessons: ['equals', 'immutable', 'generics', 'collections', 'map-set', 'records'],
    },
    {
      id: 'errors',
      title: '异常、资源与函数式表达',
      description: '错误边界、自动关闭、Lambda 和 Stream',
      icon: 'play',
      lessons: ['exceptions', 'resources', 'lambdas', 'streams'],
    },
    {
      id: 'project',
      title: '测试与综合项目',
      description: '契约驱动检查与课程成绩服务',
      icon: 'book',
      lessons: ['testing', 'project'],
    },
  ],
};
