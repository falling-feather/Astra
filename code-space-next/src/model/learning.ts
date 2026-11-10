import type { ExerciseCase, QuizQuestion } from '../content/course-types.ts';
import type { TraceResult } from '../types.ts';
export function gradeQuiz(quiz: Pick<QuizQuestion, 'answer' | 'options'>[], answers: (number | null)[]) {
  const results = quiz.map((question, i) =>
    answers[i] === null || answers[i] === undefined ? null : answers[i] === question.answer
  );
  return {
    correct: results.filter((result) => result === true).length,
    total: quiz.length,
    answered: results.filter((result) => result !== null).length,
    results,
  };
}
const normalizedOutput = (value: string) => value.replace(/\r\n/g, '\n').replace(/\n$/, '');
export const matchOutput = (actual: string, expected: string) =>
  normalizedOutput(actual) === normalizedOutput(expected);
export function verifyExerciseCase(
  test: ExerciseCase,
  result: Pick<TraceResult, 'stdout' | 'error' | 'files'>
) {
  const outputMatches = matchOutput(result.stdout, test.output);
  const missingFiles = Object.entries(test.expectedFiles || {})
    .filter(
      ([name, expected]) => result.files?.[name] === undefined || !matchOutput(result.files[name], expected)
    )
    .map(([name]) => name);
  return { passed: !result.error && outputMatches && missingFiles.length === 0, outputMatches, missingFiles };
}
