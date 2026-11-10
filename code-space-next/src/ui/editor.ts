import { basicSetup } from 'codemirror';
import { EditorState, StateEffect, StateField } from '@codemirror/state';
import { EditorView, Decoration, type DecorationSet, keymap } from '@codemirror/view';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import { cpp } from '@codemirror/lang-cpp';
import { java } from '@codemirror/lang-java';
import { syntaxHighlighting, HighlightStyle } from '@codemirror/language';
import { tags } from '@lezer/highlight';
import { indentWithTab } from '@codemirror/commands';
import type { Language } from '../types.ts';

const execution = StateEffect.define<{ line: number; phase: string } | null>();
const executionField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(value, transaction) {
    value = value.map(transaction.changes);
    for (const effect of transaction.effects)
      if (effect.is(execution)) {
        const marker = effect.value;
        value =
          marker && marker.line > 0 && marker.line <= transaction.state.doc.lines
            ? Decoration.set([
                Decoration.line({
                  attributes: {
                    class: `execution-line execution-${marker.phase}`,
                    'data-execution':
                      marker.phase === 'before' ? '待执行' : marker.phase === 'end' ? '已结束' : '已执行',
                  },
                }).range(transaction.state.doc.line(marker.line).from),
              ])
            : Decoration.none;
      }
    return value;
  },
  provide: (field) => EditorView.decorations.from(field),
});
const colors = HighlightStyle.define([
  { tag: tags.keyword, color: '#b5a2ef' },
  { tag: tags.string, color: '#c4d99e' },
  { tag: [tags.number, tags.bool], color: '#edc385' },
  { tag: tags.comment, color: '#73869e', fontStyle: 'italic' },
  { tag: tags.typeName, color: '#80d5d8' },
  { tag: tags.function(tags.variableName), color: '#9fc7f4' },
  { tag: tags.operator, color: '#c7d5e7' },
  { tag: tags.meta, color: '#889db8' },
]);
export class CodeEditor {
  readonly view: EditorView;
  constructor(
    parent: HTMLElement,
    language: Language,
    code: string,
    options: {
      readonly?: boolean;
      label?: string;
      onChange?: (code: string) => void;
      onRun?: () => void;
    } = {}
  ) {
    this.view = new EditorView({
      parent,
      state: EditorState.create({
        doc: code,
        extensions: [
          basicSetup,
          language === 'python'
            ? python()
            : language === 'java'
              ? java()
              : language === 'c' || language === 'cpp'
                ? cpp()
                : javascript(),
          syntaxHighlighting(colors),
          executionField,
          EditorView.theme(
            {
              '&': { backgroundColor: 'transparent', color: '#d9e5f4', fontSize: '14px' },
              '.cm-scroller': { fontFamily: '"Cascadia Code", "Consolas", monospace', lineHeight: '1.85' },
              '.cm-gutters': {
                backgroundColor: 'transparent',
                color: '#556b85',
                border: 'none',
                paddingRight: '10px',
              },
              '.cm-activeLine': { backgroundColor: '#ffffff03' },
              '.cm-activeLineGutter': { backgroundColor: 'transparent', color: '#a7bdd5' },
              '.cm-cursor': { borderLeftColor: '#65d5df' },
              '.cm-selectionBackground, &.cm-focused .cm-selectionBackground': { background: '#67c8d333' },
              '.cm-content': { padding: '19px 0' },
              '.cm-line': { padding: '0 18px 0 3px' },
            },
            { dark: true }
          ),
          EditorState.readOnly.of(!!options.readonly),
          EditorView.editable.of(!options.readonly),
          EditorView.contentAttributes.of({
            'aria-label': options.label || '代码编辑器',
            spellcheck: 'false',
          }),
          keymap.of([
            indentWithTab,
            {
              key: 'Mod-Enter',
              run: () => {
                options.onRun?.();
                return true;
              },
            },
          ]),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) options.onChange?.(update.state.doc.toString());
          }),
        ],
      }),
    });
  }
  get code() {
    return this.view.state.doc.toString();
  }
  setCode(code: string) {
    this.view.dispatch({
      changes: { from: 0, to: this.view.state.doc.length, insert: code },
      effects: execution.of(null),
    });
  }
  highlight(line: number, phase: string) {
    this.view.dispatch({ effects: execution.of({ line, phase }) });
  }
  revealLine(line: number) {
    if (line > 0 && line <= this.view.state.doc.lines) {
      this.view.dispatch({
        effects: EditorView.scrollIntoView(this.view.state.doc.line(line).from, { y: 'center' }),
      });
    }
  }
  clearHighlight() {
    this.view.dispatch({ effects: execution.of(null) });
  }
  destroy() {
    this.view.destroy();
  }
}
