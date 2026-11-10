import { test } from 'node:test';
import assert from 'node:assert/strict';
import { foundationLessons as lessons } from '../src/content/curriculum.ts';
import { trace } from './helpers/runtime.mjs';
const vars = (result) => result.frames.flatMap((f) => f.scopes.flatMap((s) => s.variables));
test('JavaScript 同一行多条语句也保留赋值与最终输出', async () => {
  const result = await trace('javascript', 'var score = 2; score = score + 3; print(score);');
  assert.equal(result.error, undefined);
  assert.equal(result.stdout.trim(), '5');
  assert.ok(result.frames.length >= 4);
  assert.ok(vars(result).some((v) => v.name === 'score' && v.value === 5));
});
test('JavaScript 循环终止与快照不随后续写入而改变', async () => {
  const result = await trace(
    'javascript',
    'var count = 0;\nwhile (count < 3) {\n count += 1;\n}\nprint(count);'
  );
  assert.equal(result.error, undefined);
  assert.equal(result.stdout.trim(), '3');
  assert.ok(vars(result).some((v) => v.name === 'count' && v.value === 0));
  assert.ok(vars(result).some((v) => v.name === 'count' && v.value === 3));
  assert.ok(result.frames.some((f) => f.kind === 'condition' && f.expression?.result === false));
});
test('C 的源码位置、函数作用域、传参与输出由实际调试器采集', async () => {
  const result = await trace(
    'c',
    '#include <stdio.h>\nint twice(int value) {\n return value * 2;\n}\nint main(void) {\n int n = 3;\n int result = twice(n);\n printf("%d\\n", result);\n return 0;\n}'
  );
  assert.equal(result.error, undefined);
  assert.equal(result.stdout.trim(), '6');
  assert.ok(
    result.frames.some(
      (f) =>
        f.line === 3 &&
        f.scopes.some(
          (s) => s.name === 'twice' && s.variables.some((v) => v.name === 'value' && v.value === 3)
        )
    )
  );
  assert.ok(vars(result).some((v) => v.name === 'result' && v.value === 6));
});
test('C 标准输入会实际进入变量，而不是预设结果', async () => {
  const code =
    '#include <stdio.h>\nint main() {\n int age;\n if (scanf("%d", &age) != 1) return 1;\n printf("%d\\n", age);\n return 0;\n}';
  for (const input of ['18', '27']) {
    const result = await trace('c', code, input);
    assert.equal(result.error, undefined);
    assert.equal(result.stdout.trim(), input);
    assert.ok(vars(result).some((v) => v.name === 'age' && v.value === Number(input)));
    assert.ok(
      !vars(result).some((v) => v.name === 'age' && v.value === 'NaN'),
      'C 未初始化的整数不应呈现为 NaN 字符串'
    );
  }
});

const expected = {
  output: 'Hello, Astra!',
  input: '18',
  types: '18 1.65',
  sequence: '5',
  branch: 'pass',
  loops: '3',
  nested: '6',
  functions: '6',
  scope: '10 11',
  arrays: '8',
  traversal: '22',
  practice: '4',
};
for (const language of ['c', 'python', 'javascript'])
  for (const lesson of lessons) {
    test(`${language} · ${lesson.short} 的课堂示例可实际运行`, async () => {
      const result = await trace(language, lesson.codes[language], lesson.input);
      assert.equal(result.error, undefined);
      assert.equal(result.stdout.trim(), expected[lesson.id]);
      if (lesson.id === 'arrays')
        assert.ok(
          vars(result).some((v) => v.name === 'values' && Array.isArray(v.value)),
          '数组应自动呈现为数据结构'
        );
    });
  }
test('Python 普通赋值、函数参数与输入无需显式标记也能追踪', async () => {
  const result = await trace(
    'python',
    'def twice(value):\n    return value * 2\nn = int(input())\nresult = twice(n)\nprint(result)',
    '4'
  );
  assert.equal(result.error, undefined);
  assert.equal(result.stdout.trim(), '8');
  assert.ok(result.frames.length > 4);
  assert.ok(vars(result).some((v) => v.name === 'value' && v.value === 4));
  assert.ok(vars(result).some((v) => v.name === 'result' && v.value === 8));
});
test('语法错误与无限循环返回错误，保留此前状态', async () => {
  const invalid = await trace('javascript', 'var = ;');
  assert.ok(invalid.error);
  const loop = await trace('javascript', 'var n=0; while(true) { n++; }');
  assert.match(loop.error, /上限|超时|步数/);
  assert.ok(loop.frames.length > 0);
});

test('C 与 Python 的无穷循环也会在限定步骤内结束', async () => {
  for (const [language, code] of [
    ['c', 'int main(void) { int n=0; while(1) { n++; } return 0; }'],
    ['python', 'n = 0\nwhile True:\n    n += 1'],
  ]) {
    const result = await trace(language, code, '', 64);
    assert.match(result.error, /上限|超时|步数/);
    assert.equal(result.frames.length, 64);
  }
});

test('C 字符串中的逗号和连续空白保持原样', async () => {
  const result = await trace(
    'c',
    '#include <stdio.h>\nint main(void) { printf("keep,  two spaces\\n"); return 0; }'
  );
  assert.equal(result.error, undefined);
  assert.equal(result.stdout, 'keep,  two spaces\n');
});

test('Python 循环中的每次递增都可被观察', async () => {
  const result = await trace('python', 'count = 0\nwhile count < 3:\n    count += 1\nprint(count)');
  assert.equal(result.error, undefined);
  const counts = new Set(
    vars(result)
      .filter((v) => v.name === 'count')
      .map((v) => v.value)
  );
  assert.ok([0, 1, 2, 3].every((value) => counts.has(value)));
});
