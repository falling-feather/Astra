/* Runs the pinned ES5 learning interpreter in an expendable Worker. Student source is
 * always given to an interpreter, never evaluated in the host JavaScript VM.
 * Message/result shapes are defined in ../types.ts. */
let frames, stdout, started, limit, sourceLines, objectIds, nextObjectId;
const internalNames = new Set([
  'print',
  'input',
  'console',
  'markArray',
  'markPtr',
  'markSwap',
  'snap',
  'Math',
  'JSON',
  'Array',
  'Object',
  'String',
  'Number',
  'Boolean',
  'Date',
  'RegExp',
  'Function',
  'Error',
  'TypeError',
  'SyntaxError',
  'RangeError',
  'ReferenceError',
  'EvalError',
  'URIError',
  'undefined',
  'NaN',
  'Infinity',
  'window',
  'self',
  'this',
  'eval',
  'arguments',
  'parseInt',
  'parseFloat',
  'isNaN',
  'isFinite',
  'escape',
  'unescape',
  'encodeURI',
  'decodeURI',
  'encodeURIComponent',
  'decodeURIComponent',
]);
function allowed(name) {
  return !internalNames.has(name);
}
function plain(value, depth = 0, seen = new Set()) {
  if (value === undefined) return 'undefined';
  if (value === null || ['string', 'boolean'].includes(typeof value))
    return typeof value === 'string' ? value.slice(0, 3000) : value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : String(value);
  if (typeof value !== 'object') return String(value);
  if (seen.has(value)) return '↩ 循环引用';
  if (depth > 4) return '…';
  seen.add(value);
  const out = Array.isArray(value)
    ? value.slice(0, 40).map((v) => plain(v, depth + 1, new Set(seen)))
    : Object.fromEntries(
        Object.entries(value)
          .slice(0, 30)
          .map(([k, v]) => [k, plain(v, depth + 1, new Set(seen))])
      );
  return out;
}
function objectId(raw) {
  if (!raw || typeof raw !== 'object') return undefined;
  if (!objectIds.has(raw)) objectIds.set(raw, `obj-${++nextObjectId}`);
  return objectIds.get(raw);
}
function kindOf(text) {
  if (/^(if|while|for)\b/.test(text.trim())) return 'condition';
  if (/^return\b/.test(text.trim())) return 'return';
  if (/(print|printf|puts|console\.log)\s*\(/.test(text)) return 'output';
  return 'statement';
}
function emit(line, scopes, phase = 'before', extra = {}) {
  if (frames.length >= limit) throw new Error(`达到 ${limit} 个可视化步骤上限，请缩小输入或检查循环条件。`);
  if (performance.now() - started > 5500) throw new Error('执行超时，已停止。请检查循环是否能够结束。');
  const source = (sourceLines[Math.max(0, line - 1)] || '').trim();
  frames.push({
    id: frames.length,
    line: Math.max(1, line),
    column: 0,
    phase,
    kind: kindOf(source),
    source,
    scopes: JSON.parse(JSON.stringify(scopes)),
    stdout,
    ...extra,
  });
}
function output(text) {
  const next = stdout + String(text);
  if (next.length > 32000) throw new Error('标准输出达到 32000 字符上限，已停止。');
  stdout = next;
}
function finish(scopes) {
  const last = frames[frames.length - 1];
  emit(last?.line || 1, scopes?.length ? scopes : last?.scopes || [], 'end', { kind: 'end' });
}

function runJS(code, input, base) {
  importScripts(base + 'acorn.js', base + 'interpreter.js');
  const inputs = input.split(/\r?\n/);
  let inputIndex = 0;
  let interpreter;
  const convert = (value) => {
    if (value && typeof value === 'object') {
      try {
        return plain(interpreter.pseudoToNative(value));
      } catch {
        return '[不可展开对象]';
      }
    }
    return plain(value);
  };
  interpreter = new self.Interpreter(code, (instance, global) => {
    const print = (...args) =>
      output(
        args
          .map((v) => (typeof convert(v) === 'object' ? JSON.stringify(convert(v)) : String(convert(v))))
          .join(' ') + '\n'
      );
    instance.setProperty(global, 'print', instance.createNativeFunction(print));
    instance.setProperty(
      global,
      'input',
      instance.createNativeFunction(() => inputs[inputIndex++] ?? '')
    );
    const consoleObject = instance.createObject(instance.OBJECT);
    instance.setProperty(consoleObject, 'log', instance.createNativeFunction(print));
    instance.setProperty(global, 'console', consoleObject);
  });
  function scopes(activeScope) {
    const list = [];
    let scope = activeScope || interpreter.getScope();
    while (scope) {
      list.unshift(scope);
      scope = scope.parentScope;
    }
    const calls = interpreter.stateStack
      .filter((s) => s.node?.type === 'CallExpression' && s.func_?.node)
      .map((s) => s.func_.node.id?.name || s.node.callee?.name || '匿名函数');
    return list.map((item, i) => ({
      id: `js-${i}`,
      name: i === 0 ? '全局' : calls[i - 1] || `作用域 ${i}`,
      variables: Object.entries(item.object?.properties || {})
        .filter(([name, value]) => allowed(name) && !(value && value.class === 'Function'))
        .map(([name, value]) => ({
          name,
          type: value?.class || typeof value,
          value: convert(value),
          objectId: objectId(value),
        })),
    }));
  }
  const recorded = new WeakSet();
  const statementTypes = new Set([
    'VariableDeclaration',
    'ExpressionStatement',
    'ReturnStatement',
    'IfStatement',
    'WhileStatement',
    'ForStatement',
  ]);
  let operations = 0;
  while (true) {
    if (++operations > 65000) throw new Error('执行步数达到上限，请检查循环条件。');
    const stack = interpreter.stateStack;
    const state = stack[stack.length - 1];
    if (!state) break;
    const node = state.node;
    const activeScope = interpreter.getScope();
    const parent = stack[stack.length - 2];
    const statement = node && statementTypes.has(node.type);
    if (statement && !recorded.has(state)) {
      recorded.add(state);
      emit(node.loc.start.line, scopes(activeScope), 'before', { column: node.loc.start.column });
    }
    const more = interpreter.step();
    if (statement && !interpreter.stateStack.includes(state)) {
      emit(node.loc.start.line, scopes(activeScope), 'after', { column: node.loc.start.column });
    }
    if (node && parent?.node?.test === node && !interpreter.stateStack.includes(state)) {
      emit(node.loc.start.line, scopes(activeScope), 'after', {
        kind: 'condition',
        column: node.loc.start.column,
        expression: { source: code.slice(node.start, node.end), result: convert(parent.value) },
      });
    }
    if (!more) break;
  }
  finish(scopes());
}

self.onmessage = async ({ data }) => {
  frames = [];
  stdout = '';
  started = performance.now();
  limit = Math.min(data.maxFrames || 1800, 2500);
  sourceLines = String(data.code || '').split('\n');
  objectIds = new WeakMap();
  nextObjectId = 0;
  let error;
  try {
    if (data.language === 'javascript') runJS(data.code, data.input || '', data.runtimeBase);
    else throw new Error('该语言的执行追踪尚未接入。');
  } catch (err) {
    error = err?.toString?.() || '运行发生错误。';
    if (/TimeLimitError|Program exceeded run time limit/.test(error)) error = '执行超时，已停止。' + error;
  }
  self.postMessage({
    frames,
    stdout,
    ...(error ? { error } : {}),
    elapsed: Math.round(performance.now() - started),
  });
};
