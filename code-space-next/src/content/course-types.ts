export const courseLanguages = ['python', 'c', 'java'] as const;
export type CourseLanguage = (typeof courseLanguages)[number];
export type LessonId = string;
export interface QuizQuestion {
  prompt: string;
  options: string[];
  answer: number;
  explanation: string;
}
export interface ExerciseCase {
  name: string;
  input: string;
  output: string;
  files?: Record<string, string>;
  expectedFiles?: Record<string, string>;
}
export interface Exercise {
  id: string;
  revision: number;
  title: string;
  task: string;
  constraints: string;
  starter: string;
  solution: string;
  hints: string[];
  explanation: string;
  cases: ExerciseCase[];
}
export interface Lesson {
  id: LessonId;
  title: string;
  short: string;
  summary: string;
  goal: string;
  minutes: number;
  prerequisites: LessonId[];
  objectives: string[];
  sections: { title: string; body: string }[];
  pitfalls: string[];
  observe: string[];
  experiment: string;
  code: string;
  input: string;
  expectedOutput: string;
  files?: Record<string, string>;
  view: 'flow' | 'memory';
  concept: string;
  quiz: QuizQuestion[];
  exercise?: Exercise;
  references: { title: string; url: string }[];
}
export interface Chapter {
  id: string;
  title: string;
  description: string;
  icon: string;
  lessons: LessonId[];
}
export interface Course {
  language: CourseLanguage;
  title: string;
  description: string;
  outcomes: string[];
  chapters: Chapter[];
  lessons: Lesson[];
}

export function q(prompt: string, options: string[], answer: number, explanation: string): QuizQuestion {
  return { prompt, options, answer, explanation };
}
type Unit = Omit<
  Lesson,
  'short' | 'goal' | 'minutes' | 'prerequisites' | 'sections' | 'input' | 'view' | 'concept' | 'references'
> & {
  short?: string;
  goal?: string;
  minutes?: number;
  prerequisites?: string[];
  sections: [string, string][];
  input?: string;
  view?: 'flow' | 'memory';
  concept?: string;
  references?: Lesson['references'];
};
export function unit(u: Unit): Lesson {
  return {
    ...u,
    short: u.short || u.title,
    goal: u.goal || u.objectives.join('；'),
    minutes: u.minutes || 25,
    prerequisites: u.prerequisites || [],
    sections: u.sections.map(([title, body]) => ({ title, body })),
    input: u.input || '',
    view: u.view || 'flow',
    concept: u.concept || u.id,
    references: u.references || [],
  };
}
export const cMain = (body: string, extra = '') =>
  `#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n#include <stddef.h>\n\n${extra}\nint main(void) {\n${body
    .split('\n')
    .map((s) => '    ' + s)
    .join('\n')}\n    return 0;\n}`;
export const javaMain = (body: string, extra = '') =>
  `import java.util.*;\nimport java.io.*;\n\n${extra}\npublic class Main {\n    public static void main(String[] args) throws Exception {\n${body
    .split('\n')
    .map((s) => '        ' + s)
    .join('\n')}\n    }\n}`;
