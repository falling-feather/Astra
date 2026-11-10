import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
const run = (code, input = '', maxFrames = 200) =>
  JSON.parse(
    execFileSync(process.env.ASTRA_PYTHON || 'python', ['-X', 'utf8', 'src/runtime/python-tracer.py'], {
      input: JSON.stringify({ code, input, maxFrames }),
      encoding: 'utf8',
      windowsHide: true,
      timeout: 10000,
    })
  );
test('CPython 类方法、可变别名与对象图来自实际对象', () => {
  const r = run(
    'class Box:\n    count = 0\n    def __init__(self, value):\n        self.value = value\n        Box.count += 1\n    def double(self):\n        self.value *= 2\na = Box(3)\nb = a\nb.double()\nprint(a.value, Box.count)'
  );
  assert.equal(r.error, null);
  assert.equal(r.stdout, '6 1\n');
  assert.ok(
    r.frames.some((f) => {
      const v = f.scopes.flatMap((s) => s.variables),
        a = v.find((x) => x.name === 'a'),
        b = v.find((x) => x.name === 'b');
      return a && b && a.objectId === b.objectId && a.value.value === 6;
    })
  );
  assert.ok(r.frames.some((f) => f.memory.nodes.some((n) => n.storage === 'class')));
});
test('CPython 继承、异常、生成器与上下文管理正常运行', () => {
  const r = run(
    'class Animal:\n    def speak(self):\n        return "animal"\nclass Dog(Animal):\n    def speak(self):\n        return "dog"\ndef values():\n    yield 2\n    yield 3\ntry:\n    int("x")\nexcept ValueError:\n    print(Dog().speak())\nprint(sum(values()))'
  );
  assert.equal(r.error, null);
  assert.equal(r.stdout, 'dog\n5\n');
  assert.ok(r.frames.some((f) => f.kind === 'yield'));
  assert.ok(r.frames.some((f) => f.kind === 'exception'));
});
test('CPython 虚拟实验文件与循环限制保留行为', () => {
  const r = run(
    'with open("notes.txt", "w", encoding="utf-8") as f:\n    f.write("星序")\nwith open("notes.txt", encoding="utf-8") as f:\n    print(f.read())'
  );
  assert.equal(r.error, null);
  assert.equal(r.stdout, '星序\n');
  assert.equal(r.files['notes.txt'], '星序');
  const stopped = run('n=0\nwhile True:\n    n+=1', '', 25);
  assert.match(stopped.error, /步骤上限/);
  assert.equal(stopped.frames.length, 25);
});
test('CPython 观察器不延长用户对象的生命周期', () => {
  const r = run(
    'events=[]\nclass Box:\n    def __del__(self):\n        events.append("closed")\ndef create():\n    local=Box()\ncreate()\nprint(len(events))'
  );
  assert.equal(r.error, null);
  assert.equal(r.stdout, '1\n');
});

test('CPython dataclass 与实验模块可以使用真实模块命名空间', () => {
  const code =
    'from dataclasses import dataclass\nimport helper\n@dataclass\nclass Point:\n    x: int\n    y: int\np=Point(2,3)\nprint(p.x+p.y+helper.step)';
  const r = JSON.parse(
    execFileSync(process.env.ASTRA_PYTHON || 'python', ['-X', 'utf8', 'src/runtime/python-tracer.py'], {
      input: JSON.stringify({ code, files: { 'helper.py': 'step=4\n' } }),
      encoding: 'utf8',
      windowsHide: true,
      timeout: 10000,
    })
  );
  assert.equal(r.error, null);
  assert.equal(r.stdout, '9\n');
});

test('CPython 顺序调用拥有不同编号，异常展开不伪装成正常返回', () => {
  const r = run(
    'def f(x):\n    return x+1\na=f(1)\nb=f(2)\ndef bad():\n    raise ValueError("bad")\ntry:\n    bad()\nexcept ValueError:\n    print(a+b)'
  );
  assert.equal(r.error, null);
  assert.equal(r.stdout, '5\n');
  const ids = new Set(r.frames.flatMap((f) => f.scopes.filter((s) => s.name === 'f').map((s) => s.id)));
  assert.equal(ids.size, 2);
  assert.ok(
    r.frames.some((f) => f.kind === 'exception' && f.phase === 'after' && f.scopes.at(-1)?.name === 'bad')
  );
});
