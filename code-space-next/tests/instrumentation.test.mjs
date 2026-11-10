import { test } from 'node:test';
import assert from 'node:assert/strict';
import { instrument } from '../src/runtime/instrument.ts';
test('Java entry requirements are explained before downloading the JVM', () => {
  assert.throws(() => instrument('java', 'class Solution{int solve(){return 1;}}'), /main/);
  assert.throws(
    () => instrument('java', 'package astra;public class Trace{public static void main(String[] args){}}'),
    /保留类名/
  );
});
test('Java probes preserve source line numbers and literals', () => {
  const source =
    'class Main {\npublic static void main(String[] args) {\nString text="{; switch; }";\nSystem.out.println(text);\n}\n}';
  const result = instrument('java', source);
  assert.equal(result.code.split('\n').length, source.split('\n').length);
  assert.ok(result.code.includes('"{; switch; }"'));
  assert.equal(result.className, 'Main');
});
