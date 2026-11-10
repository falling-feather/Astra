import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runClang } from '@yowasp/clang';
import { loadPyodide } from 'pyodide';
import { executeC } from '../../src/runtime/c-runner.ts';
import { courses } from '../../src/content/curriculum.ts';
import { verifyExerciseCase } from '../../src/model/learning.ts';
import { java } from '../helpers/java-native.mjs';
let python, runner;
async function py(code, input = '', files = {}) {
  if (!python) {
    python = await loadPyodide();
    python.globals.set('source_text', readFileSync('src/runtime/python-tracer.py', 'utf8'));
    python.runPython(
      'import types\n_astra_test=types.ModuleType("_astra_test")\nexec(source_text,_astra_test.__dict__)'
    );
    runner = python.runPython('_astra_test.trace_json');
  }
  return JSON.parse(runner(code, input, 1800, null, JSON.stringify(files)));
}
after(() => runner?.destroy());
for (const language of ['c', 'python', 'java']) {
  const run = async (code, input = '', files = {}) =>
    language === 'c'
      ? executeC({ language, code, input, files, maxFrames: 1800 }, runClang)
      : language === 'python'
        ? py(code, input, files)
        : java(code, input);
  for (const lesson of courses[language].lessons) {
    test(`${language} 课程示例 / ${lesson.id}`, async () => {
      const result = await run(lesson.code, lesson.input, lesson.files);
      assert.ifError(result.error);
      assert.equal(result.stdout.replace(/\r\n/g, '\n'), lesson.expectedOutput);
      assert.ok(result.frames.length > 1);
    });
    if (lesson.id === 'operators' && language !== 'python') {
      test(`${language} 短路实验的零分母由实际求值跳过`, async () => {
        const altered = lesson.code.replace('denominator = 2', 'denominator = 0');
        assert.notEqual(altered, lesson.code);
        const result = await run(altered);
        assert.ifError(result.error);
        assert.equal(result.stdout, language === 'c' ? '3 3.5 0\n' : '3 3.5 false\n');
      });
    }
    if (lesson.exercise)
      for (const sample of lesson.exercise.cases)
        test(`${language} 练习答案 / ${lesson.id} / ${sample.name}`, async () => {
          const result = await run(lesson.exercise.solution, sample.input, sample.files);
          assert.ifError(result.error);
          assert.ok(
            verifyExerciseCase(sample, result).passed,
            JSON.stringify({ actual: result.stdout, expected: sample.output, files: result.files })
          );
        });
  }
}
