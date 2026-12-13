import type { Language } from '../types.ts';
import { algorithmIds } from '../types.ts';
import { isContestId } from '../contest/types.ts';
import type { AlgorithmKey } from '../content/algorithm-directory.ts';
import {
  getLesson,
  getTraceExample,
  getPublishedTeachingLesson,
  isCourseLanguage,
  type LessonId,
  type CourseLanguage,
} from '../content/curriculum.ts';

export type TraceOrigin = 'sample' | 'exercise' | `teaching/${string}`;
export type Route =
  | { page: 'home' }
  | { page: 'assistant' }
  | { page: 'learn'; language: CourseLanguage; lesson?: LessonId }
  | { page: 'lesson'; language: CourseLanguage; lesson: LessonId }
  | { page: 'trace'; language: Language; lesson: LessonId; source?: TraceOrigin }
  | { page: 'missing'; language: CourseLanguage; lesson: string }
  | { page: 'algorithm-index'; missing?: string }
  | { page: 'algorithms'; algorithm: AlgorithmKey };
export function parseRoute(hash: string): Route {
  const [page, rawLanguage, rawLesson, ...rest] = hash.replace(/^#\/?/, '').split('/');
  if (page === 'assistant') return { page: 'assistant' };
  if (page === 'algorithms') {
    if (!rawLanguage) return { page: 'algorithm-index' };
    if (isContestId(rawLanguage) || (algorithmIds as readonly string[]).includes(rawLanguage))
      return { page, algorithm: rawLanguage as AlgorithmKey };
    return { page: 'algorithm-index', missing: rawLanguage };
  }
  if (page === 'learn' || page === 'lesson' || page === 'trace') {
    const language = ['c', 'python', 'java', ...(page === 'trace' ? ['javascript', 'cpp'] : [])].includes(
      rawLanguage
    )
      ? (rawLanguage as Language)
      : 'c';
    const id = rawLesson || (page === 'trace' ? 'functions' : 'output');
    if (page === 'trace') {
      const missing = {
        page: 'missing' as const,
        language: isCourseLanguage(language) ? language : ('c' as const),
        lesson: id,
      };
      if (!getTraceExample(language, id)) return missing;
      const source = rest.join('/');
      if (!source) return { page, language, lesson: id };
      if (!isCourseLanguage(language)) return missing;
      if (source === 'exercise' && getLesson(language, id)?.exercise)
        return { page, language, lesson: id, source };
      if (
        rest.length === 2 &&
        rest[0] === 'teaching' &&
        getPublishedTeachingLesson(language, id)?.examples.some((item) => item.id === rest[1])
      )
        return { page, language, lesson: id, source: `teaching/${rest[1]}` };
      return missing;
    }
    const courseLanguage = isCourseLanguage(language) ? language : 'c';
    if (page === 'learn' && !rawLesson) return { page, language: courseLanguage };
    return getLesson(courseLanguage, id)
      ? { page, language: courseLanguage, lesson: id }
      : { page: 'missing', language: courseLanguage, lesson: id };
  }
  return { page: 'home' };
}
export function directoryUrl(language: CourseLanguage, lesson?: LessonId) {
  return `#/learn/${language}${lesson ? `/${lesson}` : ''}`;
}
export function lessonUrl(language: Language, id: string, page: 'lesson' | 'trace' = 'lesson') {
  return `#/${page}/${language}/${id}`;
}

export interface Progress {
  completed: string[];
  checks: Record<string, LessonChecks>;
  last?: { language: CourseLanguage; lesson: LessonId };
}
export interface LessonChecks {
  quiz?: { answers: (number | null)[]; correct: number; total: number };
  practice?: { exercise: string; revision: number; passed: number; total: number };
}
export function readProgress(): Progress {
  try {
    const value = JSON.parse(localStorage.getItem('astra-code-space-next-progress') || '{}');
    return {
      completed: Array.isArray(value.completed)
        ? value.completed.filter((x: unknown) => typeof x === 'string')
        : [],
      checks: readChecks(value.checks),
      ...(value.last &&
      isCourseLanguage(value.last.language) &&
      getLesson(value.last.language, value.last.lesson)
        ? { last: { language: value.last.language, lesson: value.last.lesson } }
        : {}),
    };
  } catch {
    return { completed: [], checks: {} };
  }
}
function readChecks(raw: unknown): Record<string, LessonChecks> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, LessonChecks> = {};
  for (const [key, value] of Object.entries(raw)) {
    const [language, id] = key.split(':');
    if (!isCourseLanguage(language)) continue;
    const lesson = getLesson(language, id);
    if (!lesson || !value || typeof value !== 'object') continue;
    const check = value as LessonChecks,
      valid: LessonChecks = {};
    if (check.quiz && Array.isArray(check.quiz.answers)) {
      const answers = lesson.quiz.map((q, i) =>
        Number.isInteger(check.quiz!.answers[i]) &&
        Number(check.quiz!.answers[i]) >= 0 &&
        Number(check.quiz!.answers[i]) < q.options.length
          ? check.quiz!.answers[i]
          : null
      );
      valid.quiz = {
        answers,
        correct: answers.filter((answer, i) => answer === lesson.quiz[i].answer).length,
        total: lesson.quiz.length,
      };
    }
    const practice = check.practice,
      exercise = lesson.exercise;
    if (
      practice &&
      exercise &&
      practice.exercise === exercise.id &&
      practice.revision === exercise.revision &&
      practice.total === exercise.cases.length &&
      Number.isInteger(practice.passed) &&
      practice.passed >= 0 &&
      practice.passed <= practice.total
    )
      valid.practice = practice;
    if (valid.quiz || valid.practice) result[key] = valid;
  }
  return result;
}
export function saveProgress(progress: Progress) {
  try {
    localStorage.setItem('astra-code-space-next-progress', JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}
