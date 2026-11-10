import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runClang } from '@yowasp/clang';
import { instrument } from '../../src/runtime/instrument.ts';
import { executeCpp } from '../../src/runtime/cpp-runner.ts';
import { foundationLessons as lessons } from '../../src/content/curriculum.ts';
import { trace } from '../helpers/runtime.mjs';
const run = (code, input = '', maxFrames = 140) =>
  executeCpp({ code, prepared: instrument('cpp', code).code, input, maxFrames }, runClang);
test('C++ GNU-style umbrella, real vector sorting and queue operations', async () => {
  const r = await run(
    '#include <bits/stdc++.h>\nusing namespace std;int main(){vector<int> a={3,1,2};sort(a.begin(),a.end());queue<int> q;q.push(a[0]);q.push(a[2]);int x=q.front();q.pop();cout<<x+q.front()<<endl;}'
  );
  assert.ifError(r.error);
  assert.equal(r.stdout, '4\n');
  assert.ok(
    r.frames.some((f) =>
      f.scopes.some((s) => s.variables.some((v) => v.name === 'a' && JSON.stringify(v.value) === '[1,2,3]'))
    )
  );
});
test('C++ recursion and reference writes use actual live values in caller and callee', async () => {
  const r = await run(
    '#include <bits/stdc++.h>\nusing namespace std;int fact(int n){if(n<=1)return 1;return n*fact(n-1);}void add(vector<int>& a){a[0]+=2;}int main(){vector<int> a={1,2};add(a);int result=fact(3);cout<<result+a[0]<<endl;}'
  );
  assert.ifError(r.error);
  assert.equal(r.stdout, '9\n');
  assert.ok(r.frames.some((f) => f.scopes.length >= 4));
  assert.ok(
    r.frames.some(
      (f) =>
        f.scopes.filter((s) => s.variables.some((v) => v.name === 'a' && JSON.stringify(v.value) === '[3,2]'))
          .length === 2
    )
  );
});
test('C++ cin and initially unassigned values become visible after successful writes', async () => {
  const r = await run(
    '#include <bits/stdc++.h>\nusing namespace std;int main(){int n;cin>>n;int sum=0;for(int i=0;i<n;i++)sum+=i;cout<<sum<<endl;}',
    '4'
  );
  assert.ifError(r.error);
  assert.equal(r.stdout, '6\n');
  assert.ok(
    r.frames.some((f) => f.scopes.some((s) => s.variables.some((v) => v.name === 'n' && v.value === 4)))
  );
});
test('C++ step limits keep partial frames and output', async () => {
  const r = await run(
    '#include <bits/stdc++.h>\nusing namespace std;int main(){cout<<"start";for(;;){}}',
    '',
    30
  );
  assert.match(r.error, /步骤上限/);
  assert.equal(r.stdout, 'start');
  assert.equal(r.frames.length, 30);
});
test('C++ raw-array writes and nested shadowed locals retain correct lifetimes', async () => {
  const r = await run(
    '#include <bits/stdc++.h>\nusing namespace std;int main(){int a[3];for(int i=0;i<3;i++)a[i]=i+1;int n=1;{int n=2;cout<<n;}cout<<n<<a[2]<<endl;}'
  );
  assert.ifError(r.error);
  assert.equal(r.stdout, '213\n');
  assert.ok(
    r.frames.some((f) =>
      f.scopes.some((s) => s.variables.some((v) => v.name === 'a' && JSON.stringify(v.value) === '[1,2,3]'))
    )
  );
});
test('C++ stderr without a newline cannot swallow a trace record', async () => {
  const r = await run(
    '#include <bits/stdc++.h>\nusing namespace std;int main(){int n=1;cerr<<"warn";n++;cout<<n<<endl;}'
  );
  assert.ifError(r.error);
  assert.equal(r.stdout, '2\n');
  assert.equal(r.stderr, 'warn');
  assert.ok(
    r.frames.some((f) => f.scopes.some((s) => s.variables.some((v) => v.name === 'n' && v.value === 2)))
  );
});
test('C++ callbacks execute on the compiler without fictitious callback frames', async () => {
  const r = await run(
    '#include <bits/stdc++.h>\nusing namespace std;int main(){vector<int>a={1,3,2};sort(a.begin(),a.end(),[](int x,int y){return x>y;});cout<<a[0]<<endl;}'
  );
  assert.ifError(r.error);
  assert.equal(r.stdout, '3\n');
});
test('C++ observation does not require copying a noncopyable queue', async () => {
  const r = await run(
    '#include <bits/stdc++.h>\nusing namespace std;int main(){queue<unique_ptr<int>>q;q.push(make_unique<int>(5));cout<<*q.front()<<endl;}'
  );
  assert.ifError(r.error);
  assert.equal(r.stdout, '5\n');
});
test('C++ large GNU integers are captured without precision loss', async () => {
  const r = await run(
    '#include <bits/stdc++.h>\nusing namespace std;int main(){__int128 n=(__int128)1<<100;cout<<(long long)(n%97)<<endl;}'
  );
  assert.ifError(r.error);
  assert.equal(r.stdout, String((1n << 100n) % 97n) + '\n');
  assert.ok(
    r.frames.some((f) =>
      f.scopes.some((s) => s.variables.some((v) => v.name === 'n' && v.value === String(1n << 100n)))
    )
  );
});
for (const lesson of lessons)
  test(`C++ · ${lesson.short} 的真实编译输出与既有 C 示例一致`, async () => {
    const expected = await trace('c', lesson.codes.c, lesson.input),
      r = await run(lesson.codes.cpp, lesson.input, 600);
    assert.ifError(r.error);
    assert.equal(r.stdout, expected.stdout);
    assert.ok(r.frames.length > 2);
  });
test('C++ syntax errors report the original source rather than injected probes', async () => {
  const r = await run('#include <bits/stdc++.h>\nint main(){int n=missingName;}');
  assert.match(r.error, /missingName/);
  assert.doesNotMatch(r.error, /__astra::hit/);
  assert.equal(r.frames.length, 0);
});
test('C++ traps retain stderr written within an interrupted expression', async () => {
  const r = await run(
    '#include <bits/stdc++.h>\nusing namespace std;int main(){(cerr<<"warn",__builtin_trap());}'
  );
  assert.ok(r.error);
  assert.equal(r.stderr, 'warn');
  assert.ok(r.frames.length > 0);
});
