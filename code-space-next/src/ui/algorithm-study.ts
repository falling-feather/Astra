import { algorithmTopics } from '../content/algorithms.ts';
import { algorithmCode, algorithmCodeLanguages } from '../content/algorithm-code.ts';
import { languageNames } from '../content/curriculum.ts';
import type { AlgorithmId } from '../types.ts';
import type { StudyMaterial } from '../content/study.ts';
import { mountStudyPanel, sourceFooter } from './study-panel.ts';
interface AppliedData {
  values: number[];
  target: number;
}
export function mountAlgorithmStudy(
  root: HTMLElement,
  id: AlgorithmId,
  data: () => AppliedData,
  applyExample: () => void
) {
  const topic = algorithmTopics[id];
  const material: StudyMaterial = {
    ...topic,
    metrics: [
      { label: '最好时间', value: topic.best },
      { label: '平均时间', value: topic.average },
      { label: '最坏时间', value: topic.worst },
      { label: '辅助空间', value: topic.space },
    ],
    analysis: topic.complexityNote,
    propertyLabel: topic.family === 'sort' ? '稳定性' : '返回位置的约定',
    property: topic.stability,
    propertyNote:
      topic.family === 'sort' ? '稳定表示相等键值保持原有先后次序。可以打开原始位置进行观察。' : undefined,
    codeCaption:
      topic.family === 'search'
        ? '输出命中下标，不存在时输出 -1；下标从 0 开始。'
        : '输出升序结果，数据来自本次已应用的原始输入。',
  };
  return mountStudyPanel(
    root,
    material,
    () => {
      const applied = data();
      return algorithmCodeLanguages.map((language) => ({
        id: language,
        label: languageNames[language],
        language,
        code: algorithmCode(id, language, applied.values, applied.target),
        caption: language === 'javascript' ? 'JavaScript 采用当前工作台支持的 ES5 语法。' : undefined,
      }));
    },
    applyExample
  );
}
export const algorithmSourceFooter = (id: AlgorithmId) => sourceFooter(algorithmTopics[id].source);
