import type { AlgorithmQuiz } from './algorithms.ts';
export interface StudyMaterial {
  name: string;
  overview: string;
  prerequisite: string;
  steps: string[];
  invariant: string;
  metrics: { label: string; value: string }[];
  analysis: string;
  propertyLabel: string;
  property: string;
  propertyNote?: string;
  pitfalls: string[];
  experiment: { title: string; observe: string };
  quiz: AlgorithmQuiz[];
  source: { title: string; url: string };
  applications?: string[];
  problem?: string;
  codeCaption: string;
}
