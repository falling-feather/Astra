import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runClang } from '@yowasp/clang';
import { executeC } from '../../src/runtime/c-runner.ts';
const run = (code, input = '', maxFrames = 200) =>
  executeC({ language: 'c', code, input, maxFrames }, runClang);
test('C17 地址、解引用与传址修改来自真实线性内存', async () => {
  const r = await run(
    '#include <stdio.h>\nvoid inc(int *p){*p+=1;}\nint main(void){int n=3;int *p=&n;inc(p);printf("%d\\n",n);return 0;}'
  );
  assert.ifError(r.error);
  assert.equal(r.stdout, '4\n');
  assert.ok(r.frames.some((f) => f.scopes.length >= 2));
  assert.ok(r.frames.some((f) => f.memory.links.some((l) => l.relation === 'points-to')));
  assert.ok(
    r.frames.some((f) => f.scopes.flatMap((s) => s.variables).some((v) => v.name === 'n' && v.value === 4))
  );
});
test('C17 malloc、结构体链与 free 有真实生存期', async () => {
  const r = await run(
    '#include <stdio.h>\n#include <stdlib.h>\nstruct Node{int value;struct Node *next;};\nint main(void){struct Node *p=malloc(sizeof *p);if(!p)return 1;p->value=7;p->next=NULL;printf("%d\\n",p->value);free(p);return 0;}'
  );
  assert.ifError(r.error);
  assert.equal(r.stdout, '7\n');
  assert.ok(r.frames.some((f) => f.memory.nodes.some((n) => n.storage === 'heap' && n.status === 'live')));
  assert.ok(r.frames.some((f) => f.memory.nodes.some((n) => n.storage === 'heap' && n.status === 'freed')));
});
test('C17 数组、标准输入和多字节注释保持源码位置', async () => {
  const r = await run(
    '#include <stdio.h>\n/* 星序 */\nint main(void){int n;scanf("%d",&n);int a[3]={1,2,3};int sum=0;for(int i=0;i<3;i++){a[i]+=n;sum+=a[i];}printf("%d\\n",sum);return 0;}',
    '2'
  );
  assert.ifError(r.error);
  assert.equal(r.stdout, '12\n');
  assert.ok(
    r.frames.some((f) =>
      f.scopes
        .flatMap((s) => s.variables)
        .some((v) => v.name === 'a' && JSON.stringify(v.value) === '[3,4,5]')
    )
  );
});
test('C17 越界和释放后访问停止在真实错误之前', async () => {
  const r = await run(
    '#include <stdlib.h>\nint main(void){int *p=malloc(sizeof *p);*p=2;free(p);return *p;}'
  );
  assert.match(r.error, /释放/);
  assert.ok(r.frames.length > 0);
});
test('C17 二维数组、递归和函数指针可真实追踪', async () => {
  const r = await run(
    '#include <stdio.h>\nint sumrow(int a[][3],int r){return a[r][0]+a[r][1]+a[r][2];}\nint fact(int n){if(n<=1)return 1;return n*fact(n-1);}\nint main(void){int a[2][3]={{1,2,3},{4,5,6}};int (*f)(int)=fact;printf("%d %d\\n",sumrow(a,1),f(4));return 0;}'
  );
  assert.ifError(r.error);
  assert.equal(r.stdout, '15 24\n');
});
test('C17 虚拟文件读写与结构体值复制', async () => {
  const r = await run(
    '#include <stdio.h>\nstruct Point{int x;int y;};\nint main(void){struct Point a={2,3};struct Point b=a;b.x=5;FILE *f=fopen("point.txt","w");if(!f)return 1;fprintf(f,"%d %d",b.x,b.y);fclose(f);f=fopen("point.txt","r");int x=0,y=0;fscanf(f,"%d%d",&x,&y);fclose(f);printf("%d %d\\n",x,y);return 0;}'
  );
  assert.ifError(r.error);
  assert.equal(r.stdout, '5 3\n');
  assert.equal(r.files['point.txt'], '5 3');
});
test('C17 字符串字面量、空指针与一过尾有明确边界', async () => {
  const r = await run(
    '#include <stdio.h>\nint main(void){const char *s="hello";char a[]="cat";a[0]=\'b\';printf("%s %s\\n",s,a);return 0;}'
  );
  assert.ifError(r.error);
  assert.equal(r.stdout, 'hello bat\n');
  assert.ok(r.frames.some((f) => f.memory.nodes.some((n) => n.storage === 'literal')));
  const bad = await run('int main(void){int a[2]={1,2};int *p=a+2;return *p;}');
  assert.match(bad.error, /一过尾|边界/);
});

test('C17 循环重新进入时建立新生存期，自动数组和指针仍可正确解释', async () => {
  const r = await run(
    '#include <stdio.h>\nint main(void){int sum=0;for(int i=0;i<2;i++){for(int j=0;j<3;j++){sum+=i+j;}}printf("%d\\n",sum);return 0;}'
  );
  assert.ifError(r.error);
  assert.equal(r.stdout, '9\n');
  const jNodes = new Set(
    r.frames.flatMap((f) => f.memory.nodes.filter((n) => n.label === 'j').map((n) => n.id))
  );
  assert.equal(jNodes.size, 2);
});

test('C17 匿名 typedef 记录保留字段，非有限浮点不会显示成 null', async () => {
  const r = await run(
    '#include <stdio.h>\ntypedef struct{int x;int y;}Point;\nint main(void){Point p={2,3};double x=1.0;double zero=0.0;x=x/zero;printf("%d\\n",p.x+p.y);return 0;}'
  );
  assert.ifError(r.error);
  assert.equal(r.stdout, '5\n');
  assert.ok(
    r.frames.some((f) =>
      f.memory.nodes.some((n) => n.label === 'p' && n.fields.some((v) => v.name === 'x' && v.value === 2))
    )
  );
  assert.ok(
    r.frames.some((f) =>
      f.scopes.some((s) => s.variables.some((v) => v.name === 'x' && v.value === 'Infinity'))
    )
  );
});
