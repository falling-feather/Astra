import type { Course, CourseLanguage } from '../content/course-types.ts';

export interface TeachingSection {
  title: string;
  body: string;
}

export interface TeachingExample {
  id: string;
  title: string;
  description: string;
  code: string;
  input: string;
  expectedOutput: string;
}

export interface TeachingLesson {
  language: CourseLanguage;
  lessonId: string;
  sections: TeachingSection[];
  examples: TeachingExample[];
}

export interface TeachingPack {
  format: 'astra-teaching-pack';
  version: 1;
  lessons: TeachingLesson[];
}

type KnownLesson = (language: CourseLanguage, id: string) => boolean;
const languages: readonly string[] = ['c', 'python', 'java'];
const encoder = new TextEncoder();

export function emptyTeachingPack(): TeachingPack {
  return { format: 'astra-teaching-pack', version: 1, lessons: [] };
}

function object(value: unknown, label: string, fields: string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${label}必须是对象。`);
  const data = value as Record<string, unknown>;
  if (Object.keys(data).some((key) => !fields.includes(key))) throw new Error(`${label}包含不支持的字段。`);
  return data;
}

function text(value: unknown, label: string, max: number, required = true): string {
  if (typeof value !== 'string' || (required && !value.trim())) throw new Error(`${label}不能为空。`);
  if (encoder.encode(value).byteLength > max) throw new Error(`${label}超过大小限制。`);
  return value;
}

export function parseTeachingPack(raw: unknown, isKnownLesson: KnownLesson): TeachingPack {
  const data = object(raw, '内容包', ['format', 'version', 'lessons']);
  if (data.format !== 'astra-teaching-pack' || data.version !== 1)
    throw new Error('内容包格式或版本不支持。');
  if (!Array.isArray(data.lessons) || data.lessons.length > 120)
    throw new Error('课程列表格式或数量不正确。');
  const keys = new Set<string>();
  const lessons: TeachingLesson[] = data.lessons.map((entry, index) => {
    const label = `第 ${index + 1} 门课程`;
    const item = object(entry, label, ['language', 'lessonId', 'sections', 'examples']);
    const language = text(item.language, `${label}语言`, 20) as CourseLanguage;
    const lessonId = text(item.lessonId, `${label}标识`, 100);
    if (!languages.includes(language) || !isKnownLesson(language, lessonId))
      throw new Error(`${label}未匹配到现有课程。`);
    const key = `${language}:${lessonId}`;
    if (keys.has(key)) throw new Error(`内容包有重复课程：${key}。`);
    keys.add(key);
    if (!Array.isArray(item.sections) || !item.sections.length || item.sections.length > 30) {
      throw new Error(`${label}需要 1—30 个知识点。`);
    }
    const sections = item.sections.map((rawSection, i) => {
      const section = object(rawSection, `知识点 ${i + 1}`, ['title', 'body']);
      return {
        title: text(section.title, `知识点 ${i + 1} 标题`, 300),
        body: text(section.body, `知识点 ${i + 1} 正文`, 24000),
      };
    });
    if (!Array.isArray(item.examples) || item.examples.length > 30)
      throw new Error(`${label}例子不能超过 30 个。`);
    const ids = new Set<string>();
    const examples = item.examples.map((rawExample, i) => {
      const example = object(rawExample, `例子 ${i + 1}`, [
        'id',
        'title',
        'description',
        'code',
        'input',
        'expectedOutput',
      ]);
      const id = text(example.id, `例子 ${i + 1} 标识`, 64);
      if (!/^[a-z0-9][a-z0-9_-]{0,63}$/.test(id) || ids.has(id))
        throw new Error(`例子标识无效或重复：${id}。`);
      ids.add(id);
      return {
        id,
        title: text(example.title, `例子 ${i + 1} 标题`, 300),
        description: text(example.description, `例子 ${i + 1} 说明`, 12000, false),
        code: text(example.code, `例子 ${i + 1} 代码`, 65536),
        input: text(example.input, `例子 ${i + 1} 输入`, 65536, false),
        expectedOutput: text(example.expectedOutput, `例子 ${i + 1} 预期输出`, 65536, false),
      };
    });
    return { language, lessonId, sections, examples };
  });
  return { format: 'astra-teaching-pack', version: 1, lessons };
}

export function mergeTeachingPacks(
  current: TeachingPack,
  incoming: TeachingPack,
  replace = false
): TeachingPack {
  const lessons = structuredClone(current.lessons);
  for (const lesson of incoming.lessons) {
    const index = lessons.findIndex(
      (item) => item.language === lesson.language && item.lessonId === lesson.lessonId
    );
    if (index < 0) lessons.push(structuredClone(lesson));
    else if (JSON.stringify(lessons[index]) !== JSON.stringify(lesson)) {
      if (!replace)
        throw new Error(`课程内容冲突：${lesson.language}/${lesson.lessonId}；请人工核对后再指定替换。`);
      lessons[index] = structuredClone(lesson);
    }
  }
  return { format: 'astra-teaching-pack', version: 1, lessons };
}

export function applyTeachingPackToCourses(
  base: Record<CourseLanguage, Course>,
  pack: TeachingPack
): Record<CourseLanguage, Course> {
  return Object.fromEntries(
    (Object.keys(base) as CourseLanguage[]).map((language) => [
      language,
      {
        ...base[language],
        lessons: base[language].lessons.map((lesson) => {
          const edit = pack.lessons.find((item) => item.language === language && item.lessonId === lesson.id);
          return edit ? { ...lesson, sections: edit.sections } : lesson;
        }),
      },
    ])
  ) as Record<CourseLanguage, Course>;
}
