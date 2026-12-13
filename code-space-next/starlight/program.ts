import { drafts, draftKey, type Draft } from '../src/state.ts';
import { getPublishedTeachingLesson, type Lesson, type CourseLanguage } from '../src/content/curriculum.ts';
import { lessonUrl, type TraceOrigin } from '../src/model/navigation.ts';
import { example } from './model.ts';

export type Source = 'sample' | 'exercise';
export const activeSource = new Map<Lesson, Source>();
export const controls = { n: 3, increment: false };

export function traceURL(lang: CourseLanguage, lesson: Lesson, source: TraceOrigin = 'sample') {
  return lessonUrl(lang, lesson.id, 'trace') + (source === 'sample' ? '' : '/' + source);
}
export const traceSource = (url: string): Source => (url.endsWith('/exercise') ? 'exercise' : 'sample');

export function initialCode(lesson: Lesson, source: Source) {
  if (source === 'exercise' && lesson.exercise) return lesson.exercise.starter;
  if (lesson !== example) return lesson.code;
  const code = example.code.replace('int n = 3;', `int n = ${controls.n};`);
  return controls.increment ? code.replace('    return value', '    value += 1;\n    return value') : code;
}
export function courseProgram(language: CourseLanguage, lesson: Lesson, source: TraceOrigin = 'sample') {
  const common = { language, view: lesson.view };
  if (source === 'exercise' && lesson.exercise) {
    const { input, files } = lesson.exercise.cases[0];
    return { ...common, lesson: lesson.id + ':exercise', code: lesson.exercise.starter, input, files };
  }
  if (source !== 'sample') {
    const item = getPublishedTeachingLesson(language, lesson.id)?.examples.find(
      (e) => 'teaching/' + e.id === source
    );
    if (!item) throw new Error('没有找到本课的程序');
    return {
      ...common,
      lesson: lesson.id + ':teaching:' + item.id,
      code: item.code,
      input: item.input,
      files: undefined,
    };
  }
  const variant =
    lesson === example && (controls.n !== 3 || controls.increment)
      ? `:${controls.n}:${controls.increment}`
      : '';
  return {
    ...common,
    lesson: lesson.id + variant,
    code: initialCode(lesson, 'sample'),
    input: lesson.input,
    files: lesson.files,
  };
}
export function openDraft(lang: CourseLanguage, lesson: Lesson, source: Source): Draft {
  const seed = courseProgram(lang, lesson, source);
  const key = draftKey(lang, seed.lesson);
  let draft = drafts.get(key);
  if (!draft) {
    draft = {
      code: seed.code,
      input: seed.input,
      files: seed.files,
      prediction: '',
      frameIndex: 0,
      stepMode: 'compact',
    };
    drafts.set(key, draft);
  }
  return draft;
}
export function editDraft(draft: Draft, update: Partial<Pick<Draft, 'code' | 'input' | 'files'>>) {
  if (
    (update.code === undefined || update.code === draft.code) &&
    (update.input === undefined || update.input === draft.input) &&
    (!('files' in update) || update.files === draft.files)
  )
    return false;
  Object.assign(draft, update);
  draft.result = undefined;
  draft.frameIndex = 0;
  return true;
}
