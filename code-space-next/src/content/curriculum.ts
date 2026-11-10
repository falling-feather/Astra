import type { Language } from '../types.ts';
import { foundationLessons } from './foundations.ts';
import { cCourse } from './c-course.ts';
import { pythonCourse } from './python-course.ts';
import { javaCourse } from './java-course.ts';
import type { CourseLanguage, Course } from './course-types.ts';
import rawTeachingContent from './teaching-content.json' with { type: 'json' };
import { applyTeachingPackToCourses, parseTeachingPack } from '../model/teaching-pack.ts';
export { languageNames, languageFiles, foundationLessons } from './foundations.ts';
export { courseLanguages } from './course-types.ts';
export type {
  CourseLanguage,
  LessonId,
  Lesson,
  Chapter,
  Course,
  Exercise,
  ExerciseCase,
  QuizQuestion,
} from './course-types.ts';

const baseCourses: Record<CourseLanguage, Course> = { c: cCourse, python: pythonCourse, java: javaCourse };
export const getBaseLesson = (language: CourseLanguage, id: string | undefined) =>
  baseCourses[language].lessons.find((lesson) => lesson.id === id);
export const publishedTeachingPack = parseTeachingPack(
  rawTeachingContent,
  (language, id) => !!getBaseLesson(language, id)
);
export const courses: Record<CourseLanguage, Course> = applyTeachingPackToCourses(
  baseCourses,
  publishedTeachingPack
);
export const getPublishedTeachingLesson = (language: CourseLanguage, id: string) =>
  publishedTeachingPack.lessons.find((lesson) => lesson.language === language && lesson.lessonId === id);
export const isCourseLanguage = (language: Language | string): language is CourseLanguage =>
  language === 'c' || language === 'python' || language === 'java';
export const getCourse = (language: CourseLanguage) => courses[language];
export const getLesson = (language: CourseLanguage, id: string | undefined) =>
  courses[language].lessons.find((lesson) => lesson.id === id);
export const getChapter = (language: CourseLanguage, id: string) =>
  courses[language].chapters.find((chapter) => chapter.lessons.includes(id));
export function orderedLessons(language: CourseLanguage) {
  return courses[language].chapters.flatMap((chapter) =>
    chapter.lessons.map((id) => getLesson(language, id)!)
  );
}
export function relatedLessons(language: CourseLanguage, id: string) {
  const lesson = getLesson(language, id);
  if (!lesson) return [];
  return (Object.keys(courses) as CourseLanguage[])
    .filter((l) => l !== language)
    .flatMap((l) => {
      const related = courses[l].lessons.find((candidate) => candidate.concept === lesson.concept);
      return related ? [{ language: l, lesson: related }] : [];
    });
}
export function traceExamples(language: Language) {
  if (isCourseLanguage(language)) return orderedLessons(language);
  return foundationLessons.map((lesson) => ({
    id: lesson.id,
    title: lesson.title,
    short: lesson.short,
    summary: lesson.summary,
    code: lesson.codes[language],
    input: lesson.input,
    files: undefined,
    view: 'flow' as const,
  }));
}
export function getTraceExample(language: Language, id: string | undefined) {
  return traceExamples(language).find((lesson) => lesson.id === id);
}
