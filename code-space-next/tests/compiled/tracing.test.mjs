import { test } from 'node:test';
import assert from 'node:assert/strict';
import { foundationLessons as lessons } from '../../src/content/curriculum.ts';
import { trace } from '../helpers/runtime.mjs';
import { java } from '../helpers/java-native.mjs';

test('Java recursion captures distinct live calls and actual parameters', () => {
  const r = java(
    'public class Main {static int fact(int n){if(n<=1)return 1;return n*fact(n-1);}public static void main(String[] args){int result=fact(3);System.out.println(result);}}'
  );
  assert.ifError(r.error);
  assert.equal(r.stdout, '6\n');
  assert.ok(r.frames.some((f) => f.scopes.length >= 4));
  const calls = new Set(
    r.frames.flatMap((f) => f.scopes.filter((s) => s.name.includes('fact')).map((s) => s.id))
  );
  assert.equal(calls.size, 3);
  assert.ok(
    r.frames.some((f) => f.scopes.some((s) => s.variables.some((v) => v.name === 'result' && v.value === 6)))
  );
});
test('Java input and array writes produce immutable, changing snapshots', () => {
  const r = java(
    'import java.util.*;public class Main{public static void main(String[] args){Scanner sc=new Scanner(System.in);int k=sc.nextInt();int[] a={1,2,3};int sum=0;for(int i=0;i<a.length;i++){a[i]+=k;sum+=a[i];}System.out.println(sum);}}',
    '3'
  );
  assert.ifError(r.error);
  assert.equal(r.stdout, '15\n');
  const arrays = r.frames.flatMap((f) =>
    f.scopes.flatMap((s) => s.variables.filter((v) => v.name === 'a').map((v) => v.value))
  );
  assert.ok(arrays.some((a) => JSON.stringify(a) === '[1,2,3]'));
  assert.ok(arrays.some((a) => JSON.stringify(a) === '[4,5,6]'));
});
test('Java unbraced branches, loop variables and early returns remain valid', () => {
  const r = java(
    'class Main{static int pick(int n){if(n<0)return -1;else return n+1;}public static void main(String[] args){int total=0;for(int i=0;i<3;i++)if(i%2==0)total+=pick(i);else total+=0;System.out.println(total);}}'
  );
  assert.ifError(r.error);
  assert.equal(r.stdout, '4\n');
});
test('Java constant infinite loops stop with collected state instead of compiling to missing return', () => {
  const r = java(
    'class Main{static int f(){while(true){}}public static void main(String[] args){System.out.print("start");int x=f();}}',
    '',
    30
  );
  assert.match(r.error, /步骤上限/);
  assert.equal(r.stdout, 'start');
  assert.equal(r.frames.length, 30);
});
test('Java declared-but-unassigned locals are not read by probes', () => {
  const r = java(
    'class Main{public static void main(String[] args){int x;boolean flag=true;if(flag)x=3;else x=4;System.out.println(x);}}'
  );
  assert.ifError(r.error);
  assert.equal(r.stdout, '3\n');
});
test('Java runtime exceptions retain preceding output and variable frames', () => {
  const r = java(
    'class Main{public static void main(String[] args){int[] a={1,2};System.out.print("ok");int x=a[4];}}'
  );
  assert.match(r.error, /ArrayIndexOutOfBounds/);
  assert.equal(r.stdout, 'ok');
  assert.ok(r.frames.length > 2);
});
test('Java object aliases expose the same changing object identity', () => {
  const r = java(
    'class Point{int x;Point(int n){x=n;}}class Main{public static void main(String[] args){Point a=new Point(1);Point b=a;b.x=4;System.out.println(a.x);}}'
  );
  assert.ifError(r.error);
  assert.equal(r.stdout, '4\n');
  assert.ok(
    r.frames.some((f) => {
      const vars = f.scopes.flatMap((s) => s.variables);
      const a = vars.find((v) => v.name === 'a'),
        b = vars.find((v) => v.name === 'b');
      return a && b && a.objectId === b.objectId && a.value.x === 4 && b.value.x === 4;
    })
  );
});
test('Java static fields stay current across nested method calls', () => {
  const r = java(
    'class Main{static int count=0;static void add(){count++;}public static void main(String[] args){add();System.out.println(count);}}'
  );
  assert.ifError(r.error);
  const changed = r.frames.find(
    (f) =>
      f.scopes.at(-1)?.name === 'Main.add' &&
      f.scopes.some((s) => s.variables.some((v) => v.name === 'count' && v.value === 1))
  );
  assert.ok(changed);
  assert.ok(
    changed.scopes
      .flatMap((s) => s.variables)
      .filter((v) => v.name === 'count')
      .every((v) => v.value === 1)
  );
});
test('Java enhanced loops and stderr retain their own semantics', () => {
  const r = java(
    'class Main{public static void main(String[] args){int sum=0;for(int x:new int[]{2,3})sum+=x;System.err.print("warn");System.out.println(sum);}}'
  );
  assert.ifError(r.error);
  assert.equal(r.stdout, '5\n');
  assert.equal(r.stderr, 'warn');
});
test('Java switch 分支与 try-catch-finally 保留原始控制流', () => {
  const r = java(
    'class Main{static int choose(int n){switch(n){case 1:return 2;default:return 3;}}public static void main(String[] args){int x=0;switch(2){case 1:x=1;break;case 2:x=choose(1);break;default:x=3;}try{int bad=1/0;}catch(ArithmeticException e){x+=2;}finally{x+=3;}System.out.println(x);}}'
  );
  assert.ifError(r.error);
  assert.equal(r.stdout, '7\n');
});
test('Java 接口、多态及继承字段来自实际运行类型', () => {
  const r = java(
    'interface Named{default int code(){return 1;}}class Animal{int age=2;int sound(){return 1;}}class Dog extends Animal implements Named{int sound(){return 3;}}class Main{public static void main(String[] args){Animal pet=new Dog();System.out.println(pet.sound()+((Dog)pet).code());}}'
  );
  assert.ifError(r.error);
  assert.equal(r.stdout, '4\n');
  assert.ok(
    r.frames.some((f) =>
      f.scopes.some((s) =>
        s.variables.some((v) => v.name === 'pet' && v.runtimeType === 'Dog' && v.value.age === 2)
      )
    )
  );
});
test('Java 字符串内容相同并不意味着引用身份相同', () => {
  const r = java(
    'class Main{public static void main(String[] args){String a=new String("star");String b=a;String c=new String("star");System.out.println((a==b)+" "+(a==c)+" "+a.equals(c));}}'
  );
  assert.ifError(r.error);
  assert.equal(r.stdout, 'true false true\n');
  assert.ok(
    r.frames.some((f) => {
      const v = f.scopes.flatMap((s) => s.variables),
        a = v.find((x) => x.name === 'a'),
        b = v.find((x) => x.name === 'b'),
        c = v.find((x) => x.name === 'c');
      return a && b && c && a.objectId && a.objectId === b.objectId && a.objectId !== c.objectId;
    })
  );
});

test('Java 对象图保留嵌套共享、循环引用与真实类型关系', () => {
  const r = java(
    'class Node{int value;Node next;Node(int value){this.value=value;}}class Main{public static void main(String[] args){Node a=new Node(2);Node b=new Node(3);a.next=b;b.next=a;Node alias=b;System.out.println(a.next.value);}}'
  );
  assert.ifError(r.error);
  assert.equal(r.stdout, '3\n');
  const frame = r.frames.findLast((f) => f.scopes.some((s) => s.variables.some((v) => v.name === 'alias')));
  const vars = frame.scopes.flatMap((s) => s.variables),
    a = vars.find((v) => v.name === 'a'),
    b = vars.find((v) => v.name === 'b');
  assert.ok(
    frame.memory.nodes.some(
      (n) => n.id === a.objectId && n.fields.some((v) => v.name === 'next' && v.ref === b.objectId)
    )
  );
  assert.ok(
    frame.memory.links.some((l) => l.from === b.objectId && l.to === a.objectId && l.field === 'next')
  );
  assert.ok(frame.memory.links.some((l) => l.from === a.objectId && l.relation === 'instance-of'));
});

test('Java 观察对象不会调用用户重写的迭代器或 toString', () => {
  const r = java(
    'import java.util.*;class Loud extends ArrayList<Integer>{static int touched=0;public Iterator<Integer> iterator(){touched++;return super.iterator();}public String toString(){touched++;return "loud";}}class Main{public static void main(String[] args){Loud data=new Loud();data.add(2);int actual=Loud.touched;System.out.println(actual);}}'
  );
  assert.ifError(r.error);
  assert.equal(r.stdout, '0\n');
});

test('Java 异常展开标记为异常而非正常返回，调用方可以恢复', () => {
  const r = java(
    'class Main{static void bad(){throw new IllegalArgumentException("bad");}public static void main(String[] args){try{bad();}catch(IllegalArgumentException error){System.out.println("recovered");}}}'
  );
  assert.ifError(r.error);
  assert.equal(r.stdout, 'recovered\n');
  assert.ok(
    r.frames.some(
      (f) =>
        f.kind === 'exception' &&
        f.exception?.type.includes('IllegalArgumentException') &&
        f.scopes.at(-1)?.name === 'Main.bad'
    )
  );
  assert.equal(
    r.frames.some((f) => f.kind === 'return' && f.phase === 'after' && f.scopes.at(-1)?.name === 'Main.bad'),
    false
  );
});
for (const lesson of lessons)
  test(`Java · ${lesson.short} 的真实编译输出与既有 C 示例一致`, async () => {
    const expected = await trace('c', lesson.codes.c, lesson.input),
      r = java(lesson.codes.java, lesson.input, 600);
    assert.ifError(r.error);
    assert.equal(r.stdout, expected.stdout.replace(/\r\n/g, '\n'));
    assert.ok(r.frames.length > 2);
  });
