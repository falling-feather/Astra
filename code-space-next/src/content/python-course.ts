import { basics } from './basics.ts';
import { q, unit, type Course } from './course-types.ts';
import { pythonExercises } from './python-exercises.ts';

const advanced = [
  unit({
    id: 'operators',
    title: '运算、真值与短路',
    summary: '区分 /、//、% 与逻辑表达式返回的对象。',
    prerequisites: ['types'],
    objectives: ['解释整除向下取整', '理解 and/or 的短路和返回值'],
    sections: [
      [
        '整数与浮点数有不同运算约定',
        'Python 的 / 执行真除法，// 进行向下取整的整除，因此 -7//2 为 -4。余数与除数保持对应关系 a==(a//b)*b+a%b。整数可按需要扩展精度，但受可用内存与执行时间约束；浮点数仍有舍入误差。',
      ],
      [
        '逻辑运算不总是返回布尔值',
        'and 与 or 按真值短路，并返回某个操作数本身。空容器、空字符串、零和 None 通常是假值，但含义不同。使用 value or default 可能把合法的零也替换掉，是否需要默认值应依据具体契约判断。',
      ],
    ],
    pitfalls: ['负数整除与 C、Java 的向零截断不同。', 'is 不能代替数值相等比较。'],
    observe: ['同时检查两种除法、余数和 or 的结果类型。'],
    experiment: '将 a 改为 7，对照正负整数除法与余数。',
    code: 'a = -7\nprint(a / 2, a // 2, a % 2)\nvalue = 0 or 5\nprint(value)',
    expectedOutput: '-3.5 -4 1\n5\n',
    quiz: [
      q(
        '-7//2 的结果为？',
        ['-3', '-4', '3'],
        1,
        'Python 整除向负无穷取整，-3.5 向下取整得到 -4，与向零截断不同。'
      ),
      q(
        '0 or 5 返回什么？',
        ['False', 'True', '整数 5'],
        2,
        'or 在左侧是假值时返回右侧操作数，因此结果是整数 5，而非自动转换的布尔值。'
      ),
    ],
  }),
  unit({
    id: 'strings',
    title: '字符串、切片与格式化',
    summary: '用不可变文本处理索引、切片与显示格式。',
    prerequisites: ['types'],
    objectives: ['解释切片左闭右开', '理解字符串不可变'],
    sections: [
      [
        '切片创建所需区间的文本',
        '字符串是 Unicode 文本序列，索引与切片按语言的序列规则工作。s[start:stop:step] 以 stop 不包含的形式选择元素，可用负下标从末尾计数。字符串长度并不总等于人眼看到的字形数量，更不等于 UTF-8 字节数。',
      ],
      [
        '不可变与格式化分开理解',
        '字符串方法通常返回新字符串，不会原地改写原字符串。f-string 把表达式结果嵌入文本，可控制数字精度；格式化改变显示方式，不会使浮点数变成精确十进制。需要精确金额时应另选适当的数据表示。',
      ],
    ],
    pitfalls: ['s[0]="A" 不能修改字符串。', '切片终点不包含在结果内。'],
    observe: ['查看 title 保持原样，而 part 是新生成的切片。'],
    experiment: '比较 title[-2:]、title[:3] 与 title[::-1]。',
    code: 'title = "Astra"\npart = title[1:4]\nscore = 2 / 3\nprint(part, title[-1])\nprint(f"{score:.2f}")',
    expectedOutput: 'str a\n0.67\n',
    quiz: [
      q(
        '"Astra"[1:4] 得到？',
        ['str', 'stra', 'Astr'],
        0,
        '切片从下标 1 开始，到下标 4 之前结束，选中下标 1、2、3 三个字符。'
      ),
      q(
        '调用 s.upper() 会原地改变 s 吗？',
        ['会', '不会，返回新字符串', '只改变首字符'],
        1,
        '字符串不可变，upper 返回转换后的字符串，只有重新绑定名称才能让 s 指向新值。'
      ),
    ],
  }),
  unit({
    id: 'list-methods',
    title: '列表操作与可变性',
    summary: '区分原地操作、返回新列表与嵌套共享。',
    prerequisites: ['arrays', 'traversal'],
    view: 'memory',
    objectives: ['正确使用 append、extend、sort', '识别列表复制的层次'],
    sections: [
      [
        '方法的返回值需要单独确认',
        'append 把一个对象作为元素加入，extend 逐个加入可迭代对象的元素。sort 原地排序并返回 None，sorted 则创建新列表。不要因为一个方法改变了列表，就假定它返回改变后的列表。',
      ],
      [
        '容器保存的是对象引用',
        '列表可以包含不同类型对象，赋值并不复制列表内容。切片或 copy 创建浅复制，只复制外层容器的元素引用；嵌套列表仍可能共享内部对象。二维列表用 [[0]*m]*n 创建时，各行可能是同一个列表。',
      ],
    ],
    pitfalls: ['values=values.sort() 会把名称绑定到 None。', '重复同一内层列表不会创建独立行。'],
    observe: ['查看 append 与 extend 后元素层级，再比较排序返回值。'],
    experiment: '创建两层列表并浅复制，修改内层对象观察共享。',
    code: 'values = [3, 1]\nvalues.append(2)\nreturned = values.sort()\ncopy = values + [4]\nprint(values, returned)\nprint(copy)',
    expectedOutput: '[1, 2, 3] None\n[1, 2, 3, 4]\n',
    quiz: [
      q(
        'list.sort() 返回什么？',
        ['排好序的新列表', 'None', '原长度'],
        1,
        'sort 原地修改原列表，返回 None；需要新列表时应使用 sorted 或先复制。'
      ),
      q(
        '浅复制嵌套列表后，内层对象是否总是独立？',
        ['总独立', '不一定，内层引用可能共享', '禁止复制'],
        1,
        '浅复制只建立新的外层容器，元素若本身是可变对象，仍可被两边共同引用。'
      ),
    ],
  }),
  unit({
    id: 'tuple-unpack',
    title: '元组、解包与不可变边界',
    summary: '用结构化返回值和解包连接多个数据。',
    prerequisites: ['arrays'],
    objectives: ['使用元组解包', '区分容器不可变与内部对象可变'],
    sections: [
      [
        '逗号构成元组与多目标绑定',
        '元组常用于固定结构的记录或返回多个结果，逗号是构造元组的关键。解包要求元素数量与目标匹配，带星号的目标可接收中间剩余项。a,b=b,a 会先计算右侧，再按位置绑定左侧名称。',
      ],
      [
        '不可变只约束元组自己的位置',
        '元组不能替换某个位置的元素，但若该元素是列表，列表内容仍可修改。是否可哈希还取决于元素能否哈希，不能简单把“元组”当作“总能作为字典键”的同义词。',
      ],
    ],
    pitfalls: ['单元素元组需要逗号，例如 (3,)。'],
    observe: ['查看 a,b 交换后各自绑定，以及 head、middle、tail 的类型。'],
    experiment: '将被解包序列改成三个元素，检查带星号目标的结果。',
    code: 'a, b = 2, 7\na, b = b, a\nhead, *middle, tail = (1, 2, 3, 4)\nprint(a, b)\nprint(head, middle, tail)',
    expectedOutput: '7 2\n1 [2, 3] 4\n',
    quiz: [
      q(
        '(3) 与 (3,) 的区别是？',
        ['前者整数，后者单元素元组', '完全相同', '前者列表'],
        0,
        '括号可用于表达式分组，单元素元组需要尾随逗号来明确元组构造。'
      ),
      q(
        '元组里包含列表时，列表内容可修改吗？',
        ['不可以', '可以，元组位置仍不改变', '只能修改一次'],
        1,
        '元组不可变指位置引用不能替换，位置所指可变对象仍能按其自身规则修改。'
      ),
    ],
  }),
  unit({
    id: 'dicts',
    title: '字典、映射与计数',
    summary: '用键定位数据，建立频次表与记录索引。',
    prerequisites: ['loops', 'strings'],
    view: 'memory',
    objectives: ['以 get 处理缺失键', '区分键、值和键值对遍历'],
    sections: [
      [
        '映射回答“这个键对应什么”',
        '字典把可哈希键映射到值，适合索引、频次和具名记录。直接访问缺失键会抛 KeyError，get 可以提供默认值。字典按插入顺序迭代，但这不是按字母或数值排序；需要排序时应明确调用 sorted。',
      ],
      [
        '计数是一种状态更新模式',
        'counts[word]=counts.get(word,0)+1 先读旧次数，再存回新次数。键比较与哈希共同参与定位，列表等常见可变容器不能作为普通字典键。遍历字典期间不要直接改变键集合，可先收集待删除项再处理。',
      ],
    ],
    pitfalls: ['for x in dict 默认遍历键。', '缺失键与值为 None 的已有键是不同状态。'],
    observe: ['每个单词出现时观察对应计数，再查看排序后的输出。'],
    experiment: '增加一个新词和一个重复词，说明哪些键的值改变。',
    code: 'counts = {}\nfor word in "star moon star".split():\n    counts[word] = counts.get(word, 0) + 1\nfor word in sorted(counts):\n    print(word, counts[word])',
    expectedOutput: 'moon 1\nstar 2\n',
    quiz: [
      q(
        '遍历字典 d 默认得到什么？',
        ['键', '值', '自动排序的键值对'],
        0,
        '字典直接迭代产生键；值用 values，键值对用 items，排序必须另行明确。'
      ),
      q(
        'counts.get(word,0) 的作用是？',
        ['缺失时提供零作为初值', '删除这个键', '保证键按字母排序'],
        0,
        'get 在缺失键时返回默认值，不会因此自动插入；赋值语句随后才更新计数映射。'
      ),
    ],
  }),
  unit({
    id: 'sets',
    title: '集合、去重与成员判断',
    summary: '把“是否出现过”与元素顺序分开处理。',
    prerequisites: ['arrays', 'dicts'],
    objectives: ['使用交并差与成员测试', '理解集合不提供序列位置'],
    sections: [
      [
        '集合表达互不重复的成员',
        'set 适合去重、成员判断和集合运算。| 求并集，& 求交集，- 求差集。集合元素需要可哈希，空集合必须写 set()，因为 {} 构造的是字典。需要保持原顺序的去重任务还要另外设计顺序记录。',
      ],
      [
        '不要依赖当前显示的迭代顺序',
        '集合没有序列下标，也不承诺按插入或排序顺序展示。为了稳定输出与测试，可以把结果交给 sorted；排序只是展示策略，不会改变集合成员语义。是否选择集合，应看任务是否需要数量、顺序或重复项。',
      ],
    ],
    pitfalls: ['{} 是空字典，而不是空集合。'],
    observe: ['分别查看去重成员和交集，再用 sorted 输出稳定顺序。'],
    experiment: '保留重复次数的需求出现时，比较集合与计数字典的差别。',
    code: 'a = {1, 2, 2, 3}\nb = {2, 4}\nprint(sorted(a))\nprint(sorted(a & b), sorted(a | b))',
    expectedOutput: '[1, 2, 3]\n[2] [1, 2, 3, 4]\n',
    quiz: [
      q(
        '空集合应写为？',
        ['{}', 'set()', '[]'],
        1,
        '{} 表示空字典，set() 才创建空集合；这影响后续可用方法与成员语义。'
      ),
      q(
        '需要稳定排序输出集合时应？',
        ['依赖当前遍历顺序', '使用 sorted 得到排序序列', '按下标读取集合'],
        1,
        '集合本身不提供排序顺序保证，sorted 会产生明确的展示序列，便于复核输出。'
      ),
    ],
  }),
  unit({
    id: 'comprehensions',
    title: '推导式：映射与筛选',
    summary: '把数据来源、筛选条件和结果表达式明确分开。',
    prerequisites: ['list-methods', 'branch'],
    objectives: ['编写列表和字典推导式', '选择适合阅读的复杂度'],
    sections: [
      [
        '按生成顺序阅读推导式',
        '[x*x for x in values if x%2==0] 先从 values 取 x，再检查筛选条件，最后计算要收集的结果。映射表达式写在前面，但理解时应沿数据流阅读。字典推导式还需明确键冲突时后面的值会覆盖前面的值。',
      ],
      [
        '简洁不应损害可解释性',
        '简单映射和筛选适合推导式；多层副作用、复杂异常处理或难读条件更适合普通循环。推导式会立即构造结果列表，生成器表达式则惰性产生值，处理大量数据时内存行为不同。',
      ],
    ],
    pitfalls: ['筛选 if 与条件表达式的 if-else 位置不同。'],
    observe: ['先数出参与筛选的元素，再核对最终平方值。'],
    experiment: '将条件改为奇数；再改为所有元素映射并保留长度。',
    code: 'values = [-2, -1, 0, 3, 4]\nsquares = [x * x for x in values if x % 2 == 0]\nprint(squares)',
    expectedOutput: '[4, 0, 16]\n',
    quiz: [
      q(
        '推导式中末尾 if 的作用是？',
        ['筛选是否收集该元素', '保证保留原长度', '启动异常处理'],
        0,
        '末尾 if 过滤不符合条件的元素，因此结果长度可能小于原序列长度。'
      ),
      q(
        '列表推导式的结果何时构造？',
        ['立即构造列表', '第一次点击时间轴时', '从不保存元素'],
        0,
        '列表推导式立即求值得到新列表，惰性逐项生成需要使用生成器等其他机制。'
      ),
    ],
  }),
  unit({
    id: 'arguments',
    title: '参数绑定、默认值与可变陷阱',
    summary: '看清调用时绑定，及函数定义时只创建一次的默认对象。',
    prerequisites: ['functions', 'list-methods'],
    view: 'memory',
    objectives: ['区分位置参数与关键字参数', '避免可变默认值意外共享'],
    sections: [
      [
        '调用把实参绑定到形参名称',
        'Python 调用会把对象绑定到函数局部名称。参数重新赋值不改调用方名称，修改共享可变对象则可能被调用方看见。位置、关键字和可变参数提供不同的绑定方式，接口应保持常用调用清楚而非堆叠任意参数。',
      ],
      [
        '默认值在定义时计算一次',
        'def add(x,items=[]) 会让多个未提供 items 的调用共享同一个默认列表。若每次需要独立列表，使用 None 作为哨兵并在函数内创建。None 是否也是有效业务值，决定这种哨兵是否适合该接口。',
      ],
    ],
    pitfalls: ['可变默认参数不会在每次调用时自动重建。'],
    observe: ['对比两次 append_item 调用中各自建立的列表对象。'],
    experiment: '暂时改为 items=[]，连续调用两次观察共享，再恢复 None 方案。',
    code: 'def append_item(value, items=None):\n    if items is None:\n        items = []\n    items.append(value)\n    return items\n\na = append_item(1)\nb = append_item(2)\nprint(a, b)',
    expectedOutput: '[1] [2]\n',
    quiz: [
      q(
        '函数默认列表通常何时创建？',
        ['每次调用', '函数定义执行时', '打印时'],
        1,
        '默认参数表达式在定义执行时求值，多次省略该参数的调用会复用同一个默认对象。'
      ),
      q(
        '修改参数绑定的列表内容，调用方可能看到吗？',
        ['可能，因为可共享同一对象', '绝不可能', '只有列表为空时'],
        0,
        '参数名称可与调用方名称引用同一可变对象，对其内容的修改可以被其他别名观察到。'
      ),
    ],
  }),
  unit({
    id: 'alias-copy',
    title: '别名、浅复制与深复制',
    summary: '用真实对象图区分共享引用和独立对象。',
    prerequisites: ['list-methods', 'scope'],
    view: 'memory',
    concept: 'references',
    minutes: 35,
    objectives: ['用 is 判断对象身份', '解释浅复制的嵌套共享', '按需求选择复制层次'],
    sections: [
      [
        '赋值建立另一个绑定',
        'b=a 不复制列表；a 和 b 绑定同一个对象。a==b 比较相等语义，a is b 比较身份。空列表等对象内容相等但身份可不同。不要把整数或字符串驻留等实现优化当作 is 可用于值比较的依据。',
      ],
      [
        '浅复制新建外层，深复制递归处理',
        'a.copy() 创建新的外层列表，但里面的可变元素仍可能共享。copy.deepcopy 按协议递归复制并处理已见对象，代价和业务含义都需要评估。有些资源不适合复制；明确哪些部分应共享，比盲目深复制更重要。',
      ],
    ],
    pitfalls: ['相等不等于同一个对象。', 'del 名称只删除绑定，不保证对象立即消失。'],
    observe: ['先看 a、b 的同一编号，再看 shallow 外层独立但内层共享。'],
    experiment: '增加 deepcopy 版本，修改嵌套元素比较三份结果。',
    code: 'a = [[1], [2]]\nb = a\nshallow = a.copy()\nb[0].append(9)\nprint(a is b, a is shallow)\nprint(a, shallow)',
    expectedOutput: 'True False\n[[1, 9], [2]] [[1, 9], [2]]\n',
    quiz: [
      q(
        'b=a 对列表做了什么？',
        ['深复制', '绑定同一对象', '复制所有元素到新对象'],
        1,
        '普通赋值把名称绑定到现有对象，a 与 b 因此共享身份，而不是生成新列表。'
      ),
      q(
        '浅复制后内层列表仍共享，说明什么？',
        ['浅复制失败', '只复制外层容器，元素引用仍可共享', '所有复制都不可能独立'],
        1,
        '浅复制按设计只新建外层并复制元素引用，嵌套对象是否独立需要另行决定。'
      ),
    ],
  }),
  unit({
    id: 'recursion',
    title: '递归与问题规模',
    summary: '通过多个调用上下文观察递减与结果合并。',
    prerequisites: ['functions', 'branch'],
    objectives: ['设计可达的基例', '解释递归深度与返回链'],
    sections: [
      [
        '递归是一种任务分解',
        '把问题表示为更小的同类问题，再给最小情形直接答案。阶乘中的 n−1 保证非负输入逐渐到达基例。递归不是自动更高效，重复子问题可能带来大量重复计算，后续算法空间的动态规划会进一步讨论。',
      ],
      [
        '每次调用都有局部名称',
        '多个 fact 调用拥有不同的 n，最深层返回后，等待的乘法按调用栈向外完成。Python 有递归深度限制，也不应依赖尾调用优化。输入规模大时可能需要迭代或显式栈，同时仍须遵守算法本身的复杂度约束。',
      ],
    ],
    pitfalls: ['扩大递归限制不是修复无限递归的方法。'],
    observe: ['在 n=1 时看完整调用链，再沿 return 回到顶层。'],
    experiment: '将 fact 改为累加 1 到 n，先写清楚基例和递推式。',
    code: 'def fact(n):\n    if n <= 1:\n        return 1\n    return n * fact(n - 1)\n\nanswer = fact(4)\nprint(answer)',
    expectedOutput: '24\n',
    quiz: [
      q(
        'fact(n-1) 在本例中的作用是？',
        ['让问题规模靠近基例', '自动缓存结果', '删除调用栈'],
        0,
        '非负整数 n 每次减一会到达基例，这个进展保证递归有机会正常结束。'
      ),
      q(
        'Python 递归是否可以无限加深？',
        ['可以', '不可以，受深度和资源限制', '只要没有打印就可以'],
        1,
        '递归需要调用上下文并受解释器深度及资源限制，算法和输入规模必须适合这种实现。'
      ),
    ],
  }),
  unit({
    id: 'closures',
    title: '作用域、闭包与 nonlocal',
    summary: '让函数保留对外层绑定的访问，并明确更新的是哪一层。',
    prerequisites: ['scope', 'functions'],
    view: 'memory',
    objectives: ['解释闭包捕获的绑定', '使用 nonlocal 更新外层局部状态'],
    sections: [
      [
        '函数可以携带外层环境',
        '在外层函数里定义的内部函数，可在外层返回后继续访问需要的绑定，这称为闭包。闭包保存的不是把每个值永远冻结的照片，而是对相关绑定的访问。循环中创建多个闭包时，要留意它们可能共享同一个后续变化的变量。',
      ],
      [
        'nonlocal 指向外层函数绑定',
        '内部函数若要重新赋值到外层函数的名称，需要 nonlocal；global 则指向模块全局名称。两者不能混用。共享可变状态会让调用顺序重要，应将状态范围保持清楚，复杂业务也可以用类表达同样的职责。',
      ],
    ],
    pitfalls: ['闭包读取当前绑定，不自动冻结循环变量每轮的值。'],
    observe: ['调用计数器两次，检查同一个闭包环境中的 count。'],
    experiment: '创建两个 counter，比较各自状态是否独立。',
    code: 'def make_counter():\n    count = 0\n    def step():\n        nonlocal count\n        count += 1\n        return count\n    return step\n\ncounter = make_counter()\nprint(counter(), counter())',
    expectedOutput: '1 2\n',
    quiz: [
      q(
        'nonlocal 用于重新绑定哪一层名称？',
        ['外层函数已有绑定', '任意类字段', '只读内置名称'],
        0,
        'nonlocal 指定最近相关外层函数作用域中的已有绑定，和模块级 global 的目标不同。'
      ),
      q(
        '两个独立 make_counter() 调用的 count 通常？',
        ['各自独立', '天然全局共享', '总为零'],
        0,
        '每次外层调用建立独立环境，返回的闭包分别保留自己的状态，而不是共用一个模块变量。'
      ),
    ],
  }),
  unit({
    id: 'decorators',
    title: '装饰器：包装已有行为',
    summary: '用可调用对象组合功能，保持接口与返回值清楚。',
    prerequisites: ['closures', 'arguments'],
    objectives: ['理解 @decorator 的替换含义', '正确转发参数与返回值'],
    sections: [
      [
        '装饰器接收函数再返回可调用对象',
        '@trace 写在定义前，基本含义是把原函数交给 trace，再用其返回值绑定函数名。包装器可以在调用前后增加行为，也可以保留计数或缓存状态。它不是编译器凭空插入的特殊执行线程。',
      ],
      [
        '转发要保留业务结果',
        '通用包装器常用 *args、**kwargs 转发参数，并 return 原函数结果。functools.wraps 保留名称和文档等元信息，便于调试与帮助系统。装饰器不应悄悄改变接口契约或吞掉异常，除非这正是已说明的功能。',
      ],
    ],
    pitfalls: ['漏写 return 会让包装后的调用结果变为 None。'],
    observe: ['比较 wrapper 与原函数的调用层级，以及返回到 answer 的结果。'],
    experiment: '在包装器中加入调用次数，但保持结果与异常语义不变。',
    code: 'from functools import wraps\n\ndef doubled_result(function):\n    @wraps(function)\n    def wrapper(*args, **kwargs):\n        return 2 * function(*args, **kwargs)\n    return wrapper\n\n@doubled_result\ndef add(a, b):\n    return a + b\n\nanswer = add(2, 3)\nprint(answer)',
    expectedOutput: '10\n',
    quiz: [
      q(
        '@d 放在函数 f 定义前大致相当于？',
        ['f=d(f)', 'd=f+1', '立即无限调用 f'],
        0,
        '装饰器在定义后处理函数对象，并把返回的可调用对象重新绑定到原函数名称。'
      ),
      q(
        '包装器若漏写 return 原函数结果，会怎样？',
        ['自动保留结果', '通常返回 None', '自动抛 SyntaxError'],
        1,
        '普通函数执行到末尾返回 None，调用过内部函数并不会自动把其结果传给外部调用者。'
      ),
    ],
  }),
  unit({
    id: 'classes',
    title: '类、实例与 self',
    summary: '把数据与操作组织为对象，用状态变化理解方法调用。',
    prerequisites: ['functions', 'alias-copy'],
    view: 'memory',
    minutes: 35,
    objectives: ['定义类并创建独立实例', '解释 self 与属性', '区分初始化与创建'],
    sections: [
      [
        '类描述行为，实例承载各自状态',
        '执行 class 语句创建类对象，调用类通常创建并初始化实例。__init__ 为已经建立的实例设置初始属性，不应返回任意业务值。self 是方法第一个参数的惯用名称，指向本次调用所操作的实例，并非所有实例共用的全局对象。',
      ],
      [
        '方法通过实例关联状态',
        'counter.add(2) 把 counter 对应实例作为 self 传入方法。方法里的 self.value 与局部 value 不同，前者保存在实例中，可被后续方法调用访问。两个实例有不同身份和状态，多个名称也可以引用同一个实例。',
      ],
    ],
    pitfalls: ['__init__ 负责初始化，不是普通返回对象的工厂函数。', '方法局部变量不会自动成为实例属性。'],
    observe: ['查看 a 和 b 的不同实例编号，跟随 self 只修改 a。'],
    experiment: '令 b=a，再调用 b.add，比较两个名称是否共享变化。',
    code: 'class Counter:\n    def __init__(self, value):\n        self.value = value\n    def add(self, step):\n        self.value += step\n\na = Counter(3)\nb = Counter(10)\na.add(2)\nprint(a.value, b.value)',
    expectedOutput: '5 10\n',
    quiz: [
      q(
        'self 通常指向什么？',
        ['当前方法操作的实例', '所有实例共用的类', '一个固定整数'],
        0,
        '绑定方法调用把对应实例传入第一个参数，self 因此定位本次要读取或修改的实例。'
      ),
      q(
        '局部 value 与 self.value 是否自动相同？',
        ['是', '不是，分别是局部绑定与实例属性', '只看名字长度'],
        1,
        '局部名称属于调用作用域，self.value 是对象属性访问，两者有不同的存放与访问路径。'
      ),
    ],
  }),
  unit({
    id: 'instance-class',
    title: '实例属性与类属性',
    summary: '区分每个对象独有状态与类级共享配置。',
    prerequisites: ['classes'],
    view: 'memory',
    objectives: ['识别共享类属性', '避免把每实例容器写成类属性'],
    sections: [
      [
        '属性查找与赋值要分开看',
        '实例读取属性时可以找到类上的属性；普通实例赋值通常会建立或更新实例自己的属性，从而遮蔽同名类属性。类属性适合共享配置或统计，不应把它误当每个实例自动拥有的独立存储。',
      ],
      [
        '可变类属性尤其容易共享',
        '若在 class 体中写 items=[]，多个实例通过它访问的可能是同一个列表。每个实例应有独立列表时，在 __init__ 中写 self.items=[]。修改共享容器内容与给实例重新绑定同名属性，是两种不同动作。',
      ],
    ],
    pitfalls: ['在类体中创建的列表不是每个实例一份。'],
    observe: ['查看类上的 created 和每实例 items，确认两个列表身份不同。'],
    experiment: '将 items 移到类体，观察两个实例添加后是否混在一起。',
    code: 'class Notebook:\n    created = 0\n    def __init__(self):\n        self.items = []\n        Notebook.created += 1\n\na = Notebook()\nb = Notebook()\na.items.append("C")\nprint(a.items, b.items, Notebook.created)',
    expectedOutput: "['C'] [] 2\n",
    quiz: [
      q(
        '每个实例独立列表适合在哪里创建？',
        ['__init__ 中的 self.items=[]', '类体 items=[]', '只在 print 中'],
        0,
        '初始化时为每个新实例分别创建列表，能避免多个实例共用同一个可变类属性。'
      ),
      q(
        '读取到类属性后，对实例同名普通属性赋值通常会？',
        ['建立实例属性并遮蔽类属性', '删除整个类', '自动改所有实例'],
        0,
        '通常的实例属性赋值写入该实例自身，后续查找先得到它，类上的原属性仍可存在。'
      ),
    ],
  }),
  unit({
    id: 'properties',
    title: '属性、封装与验证',
    summary: '用 property 保持自然访问形式，同时约束状态变化。',
    prerequisites: ['classes', 'branch'],
    view: 'memory',
    objectives: ['使用 getter 与 setter', '在对象边界维护不变量'],
    sections: [
      [
        '封装的目标是保持合法状态',
        '封装不只是把字段加下划线，而是让对象的可观察行为与状态约束一致。Python 的单下划线是一种非公开约定，双下划线名称改写也不是安全隔离。应通过清晰接口表达允许的操作与失败行为。',
      ],
      [
        'property 将访问接到方法',
        'property 允许读取和赋值外观不变，内部执行 getter 或 setter。验证失败可以抛明确异常，成功后更新实际存储。观察器不应为了显示对象而随意调用 property，因为访问器可能有副作用；对象图只读取已保存状态。',
      ],
    ],
    pitfalls: ['下划线不是绝对禁止外部访问的安全机制。'],
    observe: ['比较 amount 的访问接口与 _amount 中的实际保存值。'],
    experiment: '给 amount 赋负数并捕获 ValueError，确认旧状态保留。',
    code: 'class Wallet:\n    def __init__(self, amount):\n        self.amount = amount\n    @property\n    def amount(self):\n        return self._amount\n    @amount.setter\n    def amount(self, value):\n        if value < 0:\n            raise ValueError("negative amount")\n        self._amount = value\n\nw = Wallet(5)\nw.amount = 8\nprint(w.amount)',
    expectedOutput: '8\n',
    quiz: [
      q(
        'property setter 适合做什么？',
        ['在更新对象状态前验证条件', '绕过所有方法调用', '隐藏浏览器密码'],
        0,
        'setter 可把赋值接入验证逻辑，保持对象不变量，失败时应有清楚且一致的行为。'
      ),
      q(
        '对象观察器应自动调用所有 property 吗？',
        ['应该', '不应该，可能产生副作用', '只要名称短就应该'],
        1,
        '属性访问器本质可执行代码，可能改变状态或抛异常，显示状态不应悄悄执行它们。'
      ),
    ],
  }),
  unit({
    id: 'inheritance',
    title: '继承、重写与 super',
    summary: '通过可替换行为理解继承，而非仅为了少写代码。',
    prerequisites: ['classes', 'properties'],
    view: 'memory',
    objectives: ['重写实例方法', '用 super 协作初始化', '解释实际对象决定的行为'],
    sections: [
      [
        '继承表达可替换的关系',
        '子类继承并可重写父类行为，调用会按对象类型和方法解析顺序寻找实现。若子类破坏父类接口的预期，代码复用并没有形成好的设计。先判断是否确实存在“是一种”的关系，拥有某个组件则通常更适合组合。',
      ],
      [
        'super 遵循方法解析顺序',
        'super 不是简单写死“调用某个父类对象”，它沿方法解析顺序继续寻找实现。单继承中常用来复用父类初始化，多继承中需要各类协作保持兼容参数。这里只用单继承建立清晰基础，不把多继承当作默认选择。',
      ],
    ],
    pitfalls: ['子类自定义 __init__ 后不会自动替你完成所有父类初始化。'],
    observe: ['查看 Dog 实例与父类关系，再跟随被重写的 speak。'],
    experiment: '增加另一种 Animal 子类，让同一调用代码输出不同声音。',
    code: 'class Animal:\n    def __init__(self, name):\n        self.name = name\n    def speak(self):\n        return "..."\n\nclass Dog(Animal):\n    def __init__(self, name):\n        super().__init__(name)\n    def speak(self):\n        return self.name + ": woof"\n\npet = Dog("Astra")\nprint(pet.speak())',
    expectedOutput: 'Astra: woof\n',
    quiz: [
      q(
        '子类重写方法后，实例调用通常执行？',
        ['实际类型按解析规则找到的实现', '总是父类版本', '随机版本'],
        0,
        '方法查找依据实际对象的类型和方法解析顺序，子类重写可提供新的可观察行为。'
      ),
      q(
        'super 主要依据什么继续查找？',
        ['方法解析顺序', '变量名字母顺序', '实例创建时间'],
        0,
        'super 沿当前类型体系的方法解析顺序协作查找，不是任意选择某个父类对象。'
      ),
    ],
  }),
  unit({
    id: 'composition',
    title: '组合与鸭子类型协作',
    summary: '让对象通过明确协议合作，降低继承耦合。',
    prerequisites: ['classes', 'inheritance'],
    view: 'memory',
    objectives: ['以持有对象实现组合', '用共同方法协议替换组件'],
    sections: [
      [
        '拥有组件与属于类型不同',
        '课程目录拥有一个存储组件，不意味着它是一种存储组件。组合把职责委托给内部对象，构造时注入所需依赖，就能替换实现而不修改业务流程。依赖关系应直接清楚，避免为简单任务堆叠没有实际需要的工厂和层次。',
      ],
      [
        '鸭子类型关注可用行为',
        'Python 常根据对象能否提供所需方法来协作，而不要求继承同一个具体类。这不代表没有契约：参数、返回值、副作用和错误仍需明确，类型提示或 Protocol 可进一步表达静态约束，但运行时不会自动证明其满足业务语义。',
      ],
    ],
    pitfalls: ['缺少显式继承不等于可以忽略接口约定。'],
    observe: ['沿 Service→store 的关系查看委托调用，确认数据由组件保存。'],
    experiment: '增加另一个提供 save 方法的组件，在不修改 Service 的情况下替换。',
    code: 'class MemoryStore:\n    def __init__(self):\n        self.items = []\n    def save(self, text):\n        self.items.append(text)\n\nclass Notes:\n    def __init__(self, store):\n        self.store = store\n    def add(self, text):\n        self.store.save(text)\n\nstore = MemoryStore()\nnotes = Notes(store)\nnotes.add("pointer")\nprint(store.items)',
    expectedOutput: "['pointer']\n",
    quiz: [
      q(
        '组合关系更接近哪种表述？',
        ['拥有并委托一个组件', '必须继承组件', '两个类名字相同'],
        0,
        '组合用对象引用持有协作对象并委托职责，适合“拥有一个”的关系，而非强行继承。'
      ),
      q(
        '鸭子类型是否意味着没有契约？',
        ['是', '不是，仍需约定行为和输入输出', '只有方法名重要'],
        1,
        '对象虽不必继承同一具体类，但所需方法的参数、结果和副作用仍需满足调用方预期。'
      ),
    ],
  }),
  unit({
    id: 'dunder',
    title: '数据模型与特殊方法',
    summary: '通过 __repr__、__len__ 与 __eq__ 让对象融入语言协议。',
    prerequisites: ['classes', 'tuple-unpack'],
    objectives: ['实现有意义的对象表示', '区分比较语义和对象身份'],
    sections: [
      [
        '特殊方法连接语言操作',
        'len(obj)、repr(obj) 和相等比较会按数据模型寻找特定方法。特殊方法应遵守协议：例如 __len__ 返回非负整数，__repr__ 提供有助调试的表示。不要仅因能重载就制造与用户预期不一致的运算含义。',
      ],
      [
        '相等与哈希需要协调',
        '__eq__ 可以定义业务值相等，不适用的比较可返回 NotImplemented 让语言继续协商。可哈希对象需要相等对象有相同哈希值，参与哈希的状态不应在作为键后改变。只实现相等并不自动意味着适合字典键。',
      ],
    ],
    pitfalls: ['__repr__ 不是自动调用所有属性的许可。'],
    observe: ['比较两个不同 Point 的 == 与 is，再查看格式化表示。'],
    experiment: '给 Point 增加一个字段，并重新决定哪些字段参与相等。',
    code: 'class Point:\n    def __init__(self, x, y):\n        self.x, self.y = x, y\n    def __repr__(self):\n        return f"Point({self.x}, {self.y})"\n    def __eq__(self, other):\n        if not isinstance(other, Point):\n            return NotImplemented\n        return (self.x, self.y) == (other.x, other.y)\n\na = Point(2, 3)\nb = Point(2, 3)\nprint(a, a == b, a is b)',
    expectedOutput: 'Point(2, 3) True False\n',
    quiz: [
      q(
        '定义 __eq__ 后，== 与 is 是否相同？',
        ['相同', '不同，值语义与身份仍分开', 'is 被删除'],
        1,
        '__eq__ 定义相等语义，但 is 始终比较是否同一对象，二者目的不同。'
      ),
      q(
        '相等的可哈希对象需要满足什么？',
        ['相同哈希值', '相同变量名', '相同创建时间'],
        0,
        '哈希容器依赖相等对象具有一致哈希值，参与哈希的状态也必须保持适合键的稳定性。'
      ),
    ],
  }),
  unit({
    id: 'dataclasses',
    title: 'dataclass 与记录对象',
    summary: '用显式字段减少样板，仍然理解默认值与不可变边界。',
    prerequisites: ['classes', 'instance-class', 'dunder'],
    view: 'memory',
    objectives: ['定义数据类字段', '用 default_factory 创建独立容器'],
    sections: [
      [
        '数据类自动生成常见方法',
        'dataclass 根据字段声明生成初始化、表示和相等等常见方法，适合以数据为主的记录。类型注解有助工具理解字段，但不会自动对所有运行时赋值做严格验证。需要业务约束时仍应设计方法或初始化后检查。',
      ],
      [
        '容器默认值用工厂产生',
        '每个实例独立的列表应使用 field(default_factory=list)。frozen 限制常规字段重新赋值，但不能把内部可变对象递归变成不可变。简化样板并不意味着可以省略对共享、相等和哈希语义的判断。',
      ],
    ],
    pitfalls: ['类型注解不自动等于运行时输入校验。'],
    observe: ['查看两个 Notebook 的独立 tags，确认只修改第一个。'],
    experiment: '加入 frozen=True，分析为什么内部列表的可变性需要另外考虑。',
    code: 'from dataclasses import dataclass, field\n\n@dataclass\nclass Notebook:\n    title: str\n    tags: list[str] = field(default_factory=list)\n\na = Notebook("C")\nb = Notebook("Python")\na.tags.append("memory")\nprint(a.title, a.tags, b.tags)',
    expectedOutput: "C ['memory'] []\n",
    quiz: [
      q(
        '独立列表默认值应使用？',
        ['field(default_factory=list)', '所有实例共用一个全局列表', '把列表写成字符串'],
        0,
        '工厂在每个实例初始化时创建新列表，避免把可变默认对象共享给多个实例。'
      ),
      q(
        'frozen 数据类是否保证嵌套列表也不可变？',
        ['保证', '不保证，它不递归冻结内部对象', '会自动换成元组'],
        1,
        'frozen 主要限制实例字段的常规重新赋值，内部可变对象仍遵守自身的修改规则。'
      ),
    ],
  }),
  unit({
    id: 'iterators',
    title: '可迭代对象与迭代器',
    summary: '区分可以开始遍历的容器与保存遍历进度的对象。',
    prerequisites: ['loops', 'classes'],
    objectives: ['理解 iter 与 next', '说明迭代器耗尽状态'],
    sections: [
      [
        '容器与遍历进度分开',
        '可迭代对象通过 iter 提供迭代器，迭代器用 next 产生下一个元素并保存进度。列表能反复创建新的迭代器，但一个迭代器消耗过的元素不会因为再次循环而自动回来。for 循环封装了这些协议步骤。',
      ],
      [
        '结束是协议的一部分',
        '迭代器耗尽时 next 抛 StopIteration，for 会把它视为正常结束。可给 next 传默认值来表达耗尽后的替代结果。自定义迭代器通常实现 __iter__ 和 __next__，而生成器能更简洁地实现许多逐项产出任务。',
      ],
    ],
    pitfalls: ['把同一迭代器遍历两次，第二次可能已经为空。'],
    observe: ['调用两次 next 后，list(it) 只收集剩余元素。'],
    experiment: '对同一列表重新 iter，比较新旧迭代器的状态。',
    code: 'values = [2, 4, 6]\nit = iter(values)\nfirst = next(it)\nsecond = next(it)\nrest = list(it)\nprint(first, second, rest)\nprint(next(it, "done"))',
    expectedOutput: '2 4 [6]\ndone\n',
    quiz: [
      q(
        '迭代器主要额外保存什么？',
        ['遍历进度', '列表所有元素的深复制', '源代码颜色'],
        0,
        '迭代器保存逐项访问的当前位置或生成状态，容器本身与某次遍历进度是不同概念。'
      ),
      q(
        '耗尽的迭代器再次遍历会自动重启吗？',
        ['会', '不会，应重新取得合适的迭代器', '仅整数会'],
        1,
        '迭代器通常维持耗尽状态，需要从可迭代对象重新取得迭代器才能开始新的遍历。'
      ),
    ],
  }),
  unit({
    id: 'generators',
    title: '生成器、yield 与惰性流水线',
    summary: '看见函数暂停、恢复与逐项产出，而非一次算完列表。',
    prerequisites: ['iterators', 'functions'],
    view: 'memory',
    objectives: ['区分 yield 与 return', '解释生成器局部状态在暂停后保留'],
    sections: [
      [
        '调用先创建可恢复的执行对象',
        '含 yield 的函数调用通常返回生成器对象，函数体在请求元素时才向前执行。yield 产出一个值并暂停，后续 next 从暂停处继续，局部状态得以保留。return 则结束生成器，不再提供普通元素。',
      ],
      [
        '惰性降低中间结果需求',
        '多步转换可以通过生成器逐项连接，避免为每一步建立整个列表。但一次性消费、异常出现的时机和资源保持时间都随之变化。观察时应按真实 next 请求跟踪暂停与恢复，不能把它画成普通函数一次执行完毕。',
      ],
    ],
    pitfalls: ['生成器只创建不消费时，函数体未必已经执行。'],
    observe: ['寻找 yield 暂停帧，以及下一次请求恢复的同一生成器状态。'],
    experiment: '只取第一个值，再检查剩余值何时才计算。',
    code: 'def squares(n):\n    for i in range(n):\n        yield i * i\n\nstream = squares(3)\nfirst = next(stream)\nrest = list(stream)\nprint(first, rest)',
    expectedOutput: '0 [1, 4]\n',
    quiz: [
      q(
        'yield 与 return 的区别是？',
        ['yield 暂停可恢复，return 结束', '完全一样', 'yield 只用于打印'],
        0,
        'yield 保存可恢复执行状态并产出元素，return 则结束该生成器或普通调用的执行。'
      ),
      q(
        '创建生成器后不请求元素，函数体一定跑完了吗？',
        ['一定', '不一定，通常尚未开始逐项执行', '自动并行跑完'],
        1,
        '生成器是惰性执行对象，通常在 next 或遍历消费时才运行到下一次暂停点。'
      ),
    ],
  }),
  unit({
    id: 'exceptions',
    title: '异常、捕获与清理',
    summary: '在明确失败位置恢复，保留有价值的错误信息。',
    prerequisites: ['functions', 'branch'],
    objectives: ['捕获具体异常', '区分 else 与 finally', '不吞掉未知错误'],
    sections: [
      [
        '异常沿调用链寻找处理者',
        '转换失败、索引越界或显式 raise 会中断当前正常路径，逐层寻找匹配 except。应尽量捕获预期的具体异常，并在合适的边界恢复。裸 except 会连系统退出等信号也截住，常使真实问题变得难以定位。',
      ],
      [
        '成功逻辑与清理逻辑分开',
        'else 在 try 正常完成时执行，finally 在离开这一结构时负责清理，通常无论成功还是异常都会经过。不要在 finally 用 return 覆盖原结果或异常。资源管理往往可用 with 更直接地表达。',
      ],
    ],
    pitfalls: ['catch 一切再忽略，会使程序看似成功而丢掉错误。'],
    observe: ['输入坏文本触发 ValueError，观察异常帧与 finally 的执行。'],
    experiment: '将 text 改成 "12"，比较 else 是否执行以及 finally 是否仍执行。',
    code: 'text = "bad"\ntry:\n    value = int(text)\nexcept ValueError:\n    print("invalid integer")\nelse:\n    print(value)\nfinally:\n    print("checked")',
    expectedOutput: 'invalid integer\nchecked\n',
    quiz: [
      q(
        'finally 通常负责什么？',
        ['离开结构时的清理', '只在成功时打印', '隐藏所有异常'],
        0,
        'finally 用于无论正常还是异常离开时的清理，不能把它等同于成功分支。'
      ),
      q(
        '读取整数转换失败时，更合适捕获？',
        ['ValueError', '所有 BaseException 并忽略', '只捕获 KeyError'],
        0,
        '根据操作预期捕获具体异常，使恢复有明确原因，未知错误应继续暴露而非被吞掉。'
      ),
    ],
  }),
  unit({
    id: 'context-managers',
    title: '上下文管理器与资源边界',
    summary: '用 with 表达进入、使用与退出，保持清理动作可靠。',
    prerequisites: ['exceptions', 'classes'],
    objectives: ['解释 __enter__ 与 __exit__', '避免意外抑制异常'],
    sections: [
      [
        'with 把资源生存期写进结构',
        '上下文管理器在进入时提供资源，在退出时执行清理。文件、锁或事务等不同对象可实现相同结构。as 绑定的是 __enter__ 返回的对象，不必恰好等于上下文管理器本身，因此应按接口而非名字猜测。',
      ],
      [
        '退出方法可以影响异常传播',
        '__exit__ 接收异常相关信息，返回真值会抑制异常。只有业务明确需要时才这样做，否则通常返回假值或 None 保留异常传播。清理逻辑与失败恢复要分开，以免错误在界面上被错误地显示为成功。',
      ],
    ],
    pitfalls: ['__exit__ 返回 True 会改变异常传播，不是普通完成标记。'],
    observe: ['观察 enter、body、exit 三个输出的先后顺序。'],
    experiment: '在 body 中 raise ValueError，比较退出清理与异常结果。',
    code: 'class Session:\n    def __enter__(self):\n        print("enter")\n        return self\n    def __exit__(self, kind, value, traceback):\n        print("exit")\n        return False\n\nwith Session() as session:\n    print("body")',
    expectedOutput: 'enter\nbody\nexit\n',
    quiz: [
      q(
        'with ... as value 中 value 取自？',
        ['__enter__ 的返回值', '固定字符串', '__exit__ 的异常参数'],
        0,
        'as 接收上下文管理器进入方法的返回值，该值可以是资源对象而非管理器自身。'
      ),
      q(
        '__exit__ 返回 True 对异常意味着？',
        ['通常抑制该异常', '重新执行正文', '什么也不影响'],
        0,
        '退出方法的真值表示异常已被处理，会影响传播，因此必须有明确恢复意图。'
      ),
    ],
  }),
  unit({
    id: 'files',
    title: '文本文件、编码与逐行读取',
    summary: '在隔离的虚拟目录中练习资源关闭和文本处理。',
    prerequisites: ['strings', 'context-managers'],
    objectives: ['使用 with 打开文件', '明确编码、模式与换行'],
    sections: [
      [
        '路径、模式和编码各有职责',
        'open 的路径定位文件，模式决定读写和截断行为，encoding 决定字节与文本的转换规则。文本课程明确使用 UTF-8。w 会截断原文件，a 用于追加；真正保存用户文件时需要尊重其已有内容。',
      ],
      [
        '逐行处理与隔离实验',
        'for line in file 可以逐行处理，不必一次读取全部内容。with 确保按资源协议退出。当前实验文件位于每次运行独立的虚拟目录，运行后可查看小型文本结果；这里的写入不会自动保存到个人磁盘或服务器账户。',
      ],
    ],
    pitfalls: ['readlines 或 read 会把全部内容读入内存。'],
    observe: ['在文件面板核对 notes.txt 内容，再逐行看列表形成。'],
    experiment: '追加第三行，比较 splitlines 与直接 read 的结果。',
    code: 'with open("notes.txt", "w", encoding="utf-8") as file:\n    file.write("C\\nPython\\n")\nwith open("notes.txt", encoding="utf-8") as file:\n    names = [line.strip() for line in file]\nprint(names)',
    expectedOutput: "['C', 'Python']\n",
    quiz: [
      q(
        '为什么显式写 encoding="utf-8"？',
        ['明确文本编解码规则', '让文件自动加密', '让文件无限大'],
        0,
        '编码决定字节与字符如何转换，显式约定可减少不同环境默认编码带来的差异。'
      ),
      q(
        'with 的主要资源价值是？',
        ['明确使用区间并在退出时清理', '保证内容永不出错', '自动上传个人文件'],
        0,
        'with 通过上下文管理协议安排退出清理，文件内容和业务正确性仍需要自行处理。'
      ),
    ],
  }),
  unit({
    id: 'json',
    title: 'JSON、记录与序列化边界',
    summary: '把结构化数据在文本与对象之间转换，并验证字段含义。',
    prerequisites: ['dicts', 'files', 'exceptions'],
    objectives: ['使用 loads 与 dumps', '区分语法解析和业务校验'],
    sections: [
      [
        'JSON 是跨环境的数据表示',
        'JSON 表示对象、数组、字符串、数字、布尔和 null 等有限结构。loads 从文本解析成 Python 数据，dumps 产生文本。自定义实例、集合和文件句柄不能不加设计就自动变成可靠 JSON，需要明确选择可序列化的记录字段。',
      ],
      [
        '解析成功仍需校验结构',
        '合法 JSON 可能缺字段、类型不符或成绩超出范围。应按应用契约检查字段，再执行计算。ensure_ascii=False 影响非 ASCII 字符的输出形式，不等于修改编码；保存到文本文件仍要明确编码。',
      ],
    ],
    pitfalls: ['不要使用 eval 解析外部 JSON。'],
    observe: ['比较 JSON 文本、解析后的列表字典和新生成的报告文本。'],
    experiment: '加入不及格记录，修改报告以统计及格人数。',
    code: 'import json\n\ntext = \'[{"name":"Astra","score":80},{"name":"Nova","score":60}]\'\nrecords = json.loads(text)\nreport = {"count": len(records), "total": sum(r["score"] for r in records)}\nprint(json.dumps(report, sort_keys=True))',
    expectedOutput: '{"count": 2, "total": 140}\n',
    quiz: [
      q(
        'JSON 解析成功是否保证业务字段有效？',
        ['保证', '不保证，还需结构与范围校验', '只要有大括号就有效'],
        1,
        '语法解析只证明符合 JSON 文法，字段是否存在、类型与业务范围仍需应用检查。'
      ),
      q(
        '解析外部 JSON 应用哪个工具？',
        ['json.loads', 'eval', '执行整段文本'],
        0,
        'json.loads 按 JSON 数据规则解析，eval 会执行表达式，语义和边界完全不同。'
      ),
    ],
  }),
  unit({
    id: 'modules',
    title: '模块、导入与程序入口',
    summary: '把可复用函数放入模块，区分导入和直接运行。',
    prerequisites: ['functions', 'files'],
    objectives: ['使用 import 组织命名空间', '解释 __name__ 与入口守卫'],
    sections: [
      [
        '模块是独立命名空间',
        '一个 Python 模块可包含定义和顶层语句，导入会按导入系统规则加载并绑定名称。使用 module.function 保留来源信息，避免星号导入造成名称混淆。已导入模块通常有缓存，因此不应把每次 import 都当作重新执行一份文件。',
      ],
      [
        '入口守卫分离演示与复用',
        'if __name__=="__main__" 让演示入口只在直接运行时执行，导入时主要提供定义。当前实验可以给出只读初始模块文件并导入，编辑器仍以 main.py 为入口。大型包、依赖发布与环境管理需要在正式工程工具中继续学习。',
      ],
    ],
    pitfalls: ['导入模块会执行其顶层代码，不只是读取声明。'],
    observe: ['查看 helper.py 初始文件，再运行入口调用其函数。'],
    experiment: '给 helper 增加另一个纯函数，在 main 中明确通过模块名调用。',
    files: { 'helper.py': 'def twice(value):\n    return value * 2\n' },
    code: 'import helper\n\ndef main():\n    answer = helper.twice(4)\n    print(answer)\n\nif __name__ == "__main__":\n    main()',
    expectedOutput: '8\n',
    quiz: [
      q(
        '__name__=="__main__" 的常见用途？',
        ['区分直接运行入口和被导入', '让所有代码自动并行', '禁止定义函数'],
        0,
        '入口守卫让脚本直接运行时执行演示流程，作为模块导入时则可复用其中定义。'
      ),
      q(
        '每次 import 都保证重新执行全部模块吗？',
        ['保证', '不保证，导入系统通常使用缓存', '从不执行顶层代码'],
        1,
        '首次加载通常执行模块顶层代码，后续导入常命中缓存，不能依赖重复 import 重置状态。'
      ),
    ],
  }),
  unit({
    id: 'testing',
    title: '测试、类型提示与可维护代码',
    summary: '用契约和边界测试说明行为，把类型提示作为辅助工具。',
    prerequisites: ['functions', 'exceptions', 'classes'],
    objectives: ['设计可复核的检查', '区分类型提示与运行时验证'],
    sections: [
      [
        '从函数契约推导检查',
        '为函数写清输入范围、输出意义和异常，再选择正常、边界与失败用例。纯计算函数容易用 assert 或 unittest 检查。assert 适合开发期假设，不要依赖它处理必须生效的外部输入验证，因为优化模式可关闭断言。',
      ],
      [
        '类型提示帮助阅读与工具分析',
        '注解可以描述参数和返回值，静态检查工具能发现一类问题，但 Python 不会因此自动验证所有运行时对象。小函数、明确命名和最小必要职责往往比复杂装饰与继承体系更能提高可维护性。',
      ],
    ],
    pitfalls: ['类型提示不是运行时强制转换。'],
    observe: ['三条独立断言分别验证负数、零和正数。'],
    experiment: '新增错误输入时的异常契约和对应测试，不要只添加更多普通正数。',
    code: 'def magnitude(value: int) -> int:\n    return -value if value < 0 else value\n\nassert magnitude(-4) == 4\nassert magnitude(0) == 0\nassert magnitude(7) == 7\nprint("3 checks passed")',
    expectedOutput: '3 checks passed\n',
    quiz: [
      q(
        '函数参数注解 int 自动强制转换传入值吗？',
        ['会', '不会，需另行校验或转换', '只转换字符串'],
        1,
        '类型注解主要服务阅读与静态工具，运行时不会自动完成任意输入转换或完整验证。'
      ),
      q(
        '外部输入校验能只依赖 assert 吗？',
        ['可以', '不应，因为断言可关闭且用途不同', '只有字典需要校验'],
        1,
        '必须生效的输入处理应写为正常业务逻辑，不能依赖可能被优化模式移除的断言。'
      ),
    ],
  }),
  unit({
    id: 'project',
    title: '综合项目：课程成绩簿',
    summary: '用类、字典和纯计算方法组织一份可测试的成绩记录。',
    prerequisites: ['classes', 'dicts', 'json', 'testing'],
    view: 'memory',
    minutes: 45,
    objectives: ['分离记录管理与界面输入', '定义更新和空数据规则', '验证统计方法'],
    sections: [
      [
        '围绕职责组织对象',
        'GradeBook 按姓名保存成绩，put 负责记录或更新，passed 查询及格者，average 计算平均值。字典保证同名记录只有一个当前值，排序仅用于稳定展示。接口先明确覆盖还是拒绝重复姓名，不能让数据结构选择悄悄改变业务含义。',
      ],
      [
        '把边界写成可测试契约',
        '空成绩簿平均值约定为 0.0，及格线包含 60。录入、统计与格式化分开，便于用内存数据、JSON 或其他入口复用同一规则。当前练习记录仅在本次运行中，不伪装成带账户同步和教师评分的完整教务系统。',
      ],
    ],
    pitfalls: ['重复姓名在本项目中是更新同一条记录，不是增加人数。'],
    observe: ['查看 book 对象中字典状态，再分别跟踪查询方法。'],
    experiment: '加入同名更新并设计测试，确认人数和平均值按更新后记录计算。',
    code: 'class GradeBook:\n    def __init__(self):\n        self.scores = {}\n    def put(self, name, score):\n        self.scores[name] = score\n    def passed(self):\n        return sorted(name for name, score in self.scores.items() if score >= 60)\n    def average(self):\n        if not self.scores:\n            return 0.0\n        return sum(self.scores.values()) / len(self.scores)\n\nbook = GradeBook()\nbook.put("Astra", 80)\nbook.put("Nova", 50)\nprint(book.passed())\nprint(f"{book.average():.2f}")',
    expectedOutput: "['Astra']\n65.00\n",
    quiz: [
      q(
        '同名 put 两次在此契约中表示？',
        ['更新同一记录', '总人数加二', '自动拒绝'],
        0,
        '本项目使用姓名作为唯一键并明确覆盖更新，因此统计必须依据更新后的唯一记录集合。'
      ),
      q(
        '空集合平均值应怎样处理？',
        ['遵循明确契约，避免除零', '直接除以零', '借用上次结果'],
        0,
        '空数据行为必须事先约定，本项目返回 0.0，不能任由除零或旧状态决定结果。'
      ),
    ],
  }),
];
for (const lesson of advanced) {
  lesson.exercise = pythonExercises[lesson.id];
  lesson.references = [{ title: 'Python 3.14 官方教程', url: 'https://docs.python.org/3.14/tutorial/' }];
}
export const pythonCourse: Course = {
  language: 'python',
  title: 'Python · 从表达走向对象协作',
  description: '从数据处理与函数，逐步建立对象模型、惰性迭代、资源管理与可测试项目。',
  outcomes: [
    '准确理解名称、对象与共享',
    '使用类、继承和组合组织行为',
    '编写生成器与上下文管理器',
    '处理文件、JSON 与可复用模块',
  ],
  lessons: [...basics('python'), ...advanced],
  chapters: [
    {
      id: 'start',
      title: '起步与表达',
      description: '输入输出、数据类型与文本',
      icon: 'terminal',
      lessons: ['output', 'input', 'types', 'operators', 'strings'],
    },
    {
      id: 'control',
      title: '程序结构',
      description: '顺序、判断、循环与组合流程',
      icon: 'branch',
      lessons: ['sequence', 'branch', 'loops', 'nested', 'practice'],
    },
    {
      id: 'containers',
      title: '容器与数据变换',
      description: '列表、元组、字典、集合与推导式',
      icon: 'array',
      lessons: ['arrays', 'traversal', 'list-methods', 'tuple-unpack', 'dicts', 'sets', 'comprehensions'],
    },
    {
      id: 'functions',
      title: '函数与绑定规则',
      description: '参数、作用域、别名、闭包与装饰器',
      icon: 'function',
      lessons: ['functions', 'scope', 'arguments', 'alias-copy', 'recursion', 'closures', 'decorators'],
    },
    {
      id: 'objects',
      title: '类与对象基础',
      description: '实例、类属性、封装与初始化',
      icon: 'layers',
      lessons: ['classes', 'instance-class', 'properties'],
    },
    {
      id: 'collaboration',
      title: '对象协作与数据模型',
      description: '继承、组合、特殊方法与数据类',
      icon: 'code',
      lessons: ['inheritance', 'composition', 'dunder', 'dataclasses'],
    },
    {
      id: 'iteration',
      title: '惰性执行与异常',
      description: '迭代器、生成器、异常与上下文',
      icon: 'play',
      lessons: ['iterators', 'generators', 'exceptions', 'context-managers'],
    },
    {
      id: 'project',
      title: '文件、模块与综合项目',
      description: '结构化数据、测试与成绩簿',
      icon: 'book',
      lessons: ['files', 'json', 'modules', 'testing', 'project'],
    },
  ],
};
