import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gradeQuiz, matchOutput, verifyExerciseCase } from '../src/model/learning.ts';
test('理解检查保留未答与错答，答案解释由实际选项得出', () => {
  const quiz = [
    { answer: 1, options: ['a', 'b', 'c'] },
    { answer: 0, options: ['x', 'y', 'z'] },
  ];
  assert.deepEqual(gradeQuiz(quiz, [1, null]), { correct: 1, total: 2, answered: 1, results: [true, null] });
  assert.deepEqual(gradeQuiz(quiz, [0, 0]), { correct: 1, total: 2, answered: 2, results: [false, true] });
});
test('输出检查只统一 CRLF 和一个末尾换行，不抹掉内部差异', () => {
  assert.ok(matchOutput('a\r\nb\r\n', 'a\nb'));
  assert.equal(matchOutput('a b\n', 'a  b\n'), false);
  assert.equal(matchOutput('b\na\n', 'a\nb\n'), false);
  assert.equal(matchOutput('7\n\n', '7\n'), false);
});
test('练习不会把运行错误或缺失结果文件判作通过', () => {
  const c = { output: '2\n', expectedFiles: { 'report.txt': '2\n' } };
  assert.equal(verifyExerciseCase(c, { stdout: '2\n', files: {}, error: undefined }).passed, false);
  assert.equal(
    verifyExerciseCase(c, { stdout: '2\n', files: { 'report.txt': '2\n' }, error: 'failed' }).passed,
    false
  );
  assert.equal(verifyExerciseCase(c, { stdout: '2\n', files: { 'report.txt': '2\n' } }).passed, true);
});
