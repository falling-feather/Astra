import { javaMain as j, type Exercise } from './course-types.ts';
export const javaExercises: Record<string, Exercise> = {
  encapsulation: {
    id: 'encapsulated-account',
    revision: 1,
    title: '把余额规则放进对象',
    task: '读取初始余额和入账金额。Account.deposit 仅接受非负金额，负数不修改状态。输出 balance() 的结果。',
    constraints: '0≤initial≤1000，−1000≤amount≤1000。',
    starter: j(
      'Scanner sc = new Scanner(System.in);\nAccount account = new Account(sc.nextInt());\naccount.deposit(sc.nextInt());\nSystem.out.println(account.balance());',
      'class Account {\n    private int balance;\n    Account(int initial) { balance = initial; }\n    void deposit(int amount) {\n        // 非负金额才能更新\n    }\n    int balance() { return balance; }\n}'
    ),
    solution: j(
      'Scanner sc = new Scanner(System.in);\nAccount account = new Account(sc.nextInt());\naccount.deposit(sc.nextInt());\nSystem.out.println(account.balance());',
      'class Account {\n    private int balance;\n    Account(int initial) { balance = initial; }\n    void deposit(int amount) { if (amount >= 0) balance += amount; }\n    int balance() { return balance; }\n}'
    ),
    hints: ['私有字段只通过对象方法维护。', '负数分支不更新余额，而不是把余额减成负值。'],
    explanation: '公开方法表达允许的状态变化；有限输出检查之外，还可在对象图中确认私有字段和调用接收者。',
    cases: [
      { name: '正常入账', input: '10 5', output: '15\n' },
      { name: '零金额', input: '0 0', output: '0\n' },
      { name: '拒绝负数', input: '50 -20', output: '50\n' },
    ],
  },
  polymorphism: {
    id: 'shape-dispatch',
    revision: 1,
    title: '让图形自己计算面积',
    task: '输入 kind a b。kind 为 S 时创建边长 a 的正方形，为 R 时创建宽 a、高 b 的矩形。以 Shape 引用调用 area 并输出。',
    constraints: 'kind∈{S,R}，0≤a,b≤20；S 时忽略 b。自测核对输出，需自行观察动态分派。',
    starter: j(
      'Scanner sc = new Scanner(System.in);\nString kind = sc.next();\nint a = sc.nextInt(), b = sc.nextInt();\nShape shape = kind.equals("S") ? new Square(a) : new Rectangle(a, b);\nSystem.out.println(shape.area());',
      'interface Shape { int area(); }\nclass Square implements Shape {\n    int side;\n    Square(int side) { this.side = side; }\n    public int area() { return 0; }\n}\nclass Rectangle implements Shape {\n    int width, height;\n    Rectangle(int width, int height) { this.width = width; this.height = height; }\n    public int area() { return 0; }\n}'
    ),
    solution: j(
      'Scanner sc = new Scanner(System.in);\nString kind = sc.next();\nint a = sc.nextInt(), b = sc.nextInt();\nShape shape = kind.equals("S") ? new Square(a) : new Rectangle(a, b);\nSystem.out.println(shape.area());',
      'interface Shape { int area(); }\nclass Square implements Shape {\n    int side;\n    Square(int side) { this.side = side; }\n    public int area() { return side * side; }\n}\nclass Rectangle implements Shape {\n    int width, height;\n    Rectangle(int width, int height) { this.width = width; this.height = height; }\n    public int area() { return width * height; }\n}'
    ),
    hints: ['两个实现都必须提供 public area()。', '主程序只依赖 Shape 接口，公式放在各自对象中。'],
    explanation: '创建时选择具体类型，调用时使用公共接口。相同调用表达式会按实际对象执行不同重写方法。',
    cases: [
      { name: '正方形', input: 'S 3 9', output: '9\n' },
      { name: '矩形', input: 'R 2 4', output: '8\n' },
      { name: '零宽矩形', input: 'R 0 5', output: '0\n' },
    ],
  },
  generics: {
    id: 'generic-pair',
    revision: 1,
    title: '泛型二元组的最大值',
    task: '读取两个整数，用 Pair<Integer> 保存，补全 max() 返回较大者。Pair 的类型参数约束为 Comparable<T>。',
    constraints: '−1000≤a,b≤1000；相等时任取相等值。',
    starter: j(
      'Scanner sc = new Scanner(System.in);\nPair<Integer> pair = new Pair<>(sc.nextInt(), sc.nextInt());\nSystem.out.println(pair.max());',
      'class Pair<T extends Comparable<T>> {\n    private final T first, second;\n    Pair(T first, T second) { this.first = first; this.second = second; }\n    T max() {\n        // 使用 compareTo 比较\n        return first;\n    }\n}'
    ),
    solution: j(
      'Scanner sc = new Scanner(System.in);\nPair<Integer> pair = new Pair<>(sc.nextInt(), sc.nextInt());\nSystem.out.println(pair.max());',
      'class Pair<T extends Comparable<T>> {\n    private final T first, second;\n    Pair(T first, T second) { this.first = first; this.second = second; }\n    T max() { return first.compareTo(second) >= 0 ? first : second; }\n}'
    ),
    hints: [
      'Comparable 的 compareTo 返回负、零、正表示相对顺序。',
      '泛型不能用 > 比较任意 T，应调用约束提供的方法。',
    ],
    explanation: '泛型上界提供可调用能力，最大值逻辑只依赖 Comparable 契约，可用于其他满足约束的引用类型。',
    cases: [
      { name: '第二个较大', input: '2 9', output: '9\n' },
      { name: '全负', input: '-3 -8', output: '-3\n' },
      { name: '相等', input: '5 5', output: '5\n' },
    ],
  },
  'map-set': {
    id: 'sorted-word-count',
    revision: 1,
    title: '按键排序统计词频',
    task: '输入单词数 n，随后 n 个小写单词。按字典序每行输出 word count。n=0 时不输出内容。',
    constraints: '0≤n≤12，单词为小写 ASCII 字母。',
    starter: j(
      'Scanner sc = new Scanner(System.in);\nint n = sc.nextInt();\nMap<String, Integer> counts = new TreeMap<>();\n// 读取并计数，再按键输出'
    ),
    solution: j(
      'Scanner sc = new Scanner(System.in);\nint n = sc.nextInt();\nMap<String, Integer> counts = new TreeMap<>();\nfor (int i = 0; i < n; i++) {\n    String word = sc.next();\n    counts.put(word, counts.getOrDefault(word, 0) + 1);\n}\nfor (String word : counts.keySet()) System.out.println(word + " " + counts.get(word));'
    ),
    hints: ['TreeMap 的键遍历按比较顺序进行。', '缺失键以零为旧次数，再加一写回。'],
    explanation: '计数与输出分成两段，避免输入顺序影响最终报告；空映射自然产生零行输出。',
    cases: [
      { name: '无单词', input: '0', output: '' },
      { name: '单个词', input: '1\nstar', output: 'star 1\n' },
      { name: '乱序重复', input: '6\nb a b c a b', output: 'a 2\nb 3\nc 1\n' },
    ],
  },
  exceptions: {
    id: 'parse-recovery',
    revision: 1,
    title: '跳过无效整数，保留有效数据',
    task: '输入 n，随后 n 个无空格文本。尝试 Integer.parseInt，合法整数累加并计数，无效文本跳过。输出 total count。',
    constraints: '0≤n≤8；合法值范围 −100..100；无效项可能为 x 或带非数字后缀的文本。',
    starter: j(
      'Scanner sc = new Scanner(System.in);\nint n = sc.nextInt();\nint total = 0, count = 0;\n// 捕获具体转换异常，累计有效整数\nSystem.out.println(total + " " + count);'
    ),
    solution: j(
      'Scanner sc = new Scanner(System.in);\nint n = sc.nextInt();\nint total = 0, count = 0;\nfor (int i = 0; i < n; i++) {\n    String text = sc.next();\n    try {\n        int value = Integer.parseInt(text);\n        total += value;\n        count++;\n    } catch (NumberFormatException error) {\n        // 本题契约明确要求跳过无效整数\n    }\n}\nSystem.out.println(total + " " + count);'
    ),
    hints: [
      '每项先读文本，只有 parseInt 成功后才增加 count。',
      '只捕获此处预期的 NumberFormatException，不隐藏其他错误。',
    ],
    explanation: '这里跳过错误是题目明确约定的恢复策略，不是无条件吞异常。成功计数应发生在转换之后。',
    cases: [
      { name: '空输入集合', input: '0', output: '0 0\n' },
      { name: '全无效', input: '3\nx 2x bad', output: '0 0\n' },
      { name: '正负混合', input: '4\n3 x -2 0', output: '1 3\n' },
    ],
  },
  project: {
    id: 'java-gradebook',
    revision: 1,
    title: '完成课程成绩服务',
    task: '读入 n 及 n 行 name score，同名覆盖更新。输出及格姓名的排序行，再输出平均分两位小数。空记录姓名行为空，平均分为 0.00。',
    constraints: '0≤n≤8；姓名 ASCII 单词，成绩 0..100。',
    starter: j(
      'Scanner sc = new Scanner(System.in);\nint n = sc.nextInt();\nGradeBook book = new GradeBook();\nfor (int i = 0; i < n; i++) book.put(sc.next(), sc.nextInt());\nSystem.out.println(String.join(" ", book.passed()));\nSystem.out.printf(Locale.ROOT, "%.2f%n", book.average());',
      'class GradeBook {\n    private final Map<String, Integer> scores = new TreeMap<>();\n    void put(String name, int score) { /* 更新 */ }\n    List<String> passed() { return new ArrayList<>(); }\n    double average() { return 0.0; }\n}'
    ),
    solution: j(
      'Scanner sc = new Scanner(System.in);\nint n = sc.nextInt();\nGradeBook book = new GradeBook();\nfor (int i = 0; i < n; i++) book.put(sc.next(), sc.nextInt());\nSystem.out.println(String.join(" ", book.passed()));\nSystem.out.printf(Locale.ROOT, "%.2f%n", book.average());',
      'class GradeBook {\n    private final Map<String, Integer> scores = new TreeMap<>();\n    void put(String name, int score) { scores.put(name, score); }\n    List<String> passed() {\n        List<String> names = new ArrayList<>();\n        for (String name : scores.keySet()) if (scores.get(name) >= 60) names.add(name);\n        return names;\n    }\n    double average() {\n        if (scores.isEmpty()) return 0.0;\n        int total = 0;\n        for (int score : scores.values()) total += score;\n        return (double) total / scores.size();\n    }\n}'
    ),
    hints: ['TreeMap 保持键顺序，同名 put 覆盖旧值。', '平均值分母是 scores.size()，除法前转换成 double。'],
    explanation: '输入行数与唯一学生数可能不同。测试故意包含同名更新，验证统计来自当前状态而非历史操作次数。',
    cases: [
      { name: '空簿', input: '0', output: '\n0.00\n' },
      { name: '一般记录', input: '3\nNova 50\nAstra 80\nLuna 60', output: 'Astra Luna\n63.33\n' },
      { name: '同名更新', input: '3\nAstra 20\nNova 100\nAstra 80', output: 'Astra Nova\n90.00\n' },
    ],
  },
};
