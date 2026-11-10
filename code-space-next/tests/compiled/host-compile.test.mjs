import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runClang } from '@yowasp/clang';
import { compileC, traceC } from '../../src/runtime/c-runner.ts';
import { compileCpp, traceCpp } from '../../src/runtime/cpp-runner.ts';
import { instrument } from '../../src/runtime/instrument.ts';

test('the same hosted C binary runs with different browser inputs and produces fresh traces', async () => {
  const code = `#include <stdio.h>
int main(void) {
  int value = 0;
  scanf("%d", &value);
  printf("%d\\n", value * 2);
  return 0;
}`;
  const program = await compileC(code, runClang);
  for (const input of ['7', '13']) {
    const result = await traceC({ language: 'c', code, input }, async () => program);
    assert.ifError(result.error);
    assert.equal(result.stdout.trim(), String(Number(input) * 2));
    assert.ok(result.frames.length > 1);
  }
});

test('a hosted C++ binary retains container traces and the configured frame limit', async () => {
  const code = `#include <bits/stdc++.h>
using namespace std;
int main() {
  vector<int> a = {3, 1, 2};
  sort(a.begin(), a.end());
  cout << a[0] << " " << a[2];
  return 0;
}`;
  const request = { code, input: '', maxFrames: 80 };
  const program = await compileCpp({ ...request, prepared: instrument('cpp', code).code }, runClang);
  const result = await traceCpp(request, async () => program);
  assert.ifError(result.error);
  assert.equal(result.stdout.trim(), '1 3');
  assert.ok(result.frames.length > 1 && result.frames.length <= request.maxFrames);
});
