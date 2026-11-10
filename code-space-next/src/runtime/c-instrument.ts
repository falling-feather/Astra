export interface CLocation {
  offset?: number;
  tokLen?: number;
  file?: string;
  includedFrom?: { file: string };
  expansionLoc?: CLocation;
  spellingLoc?: CLocation;
}
export interface CNode {
  id?: string;
  kind?: string;
  name?: string;
  tagUsed?: string;
  completeDefinition?: boolean;
  loc?: CLocation;
  range?: { begin: CLocation; end: CLocation };
  inner?: CNode[];
  type?: { qualType: string; desugaredQualType?: string; typeAliasDeclId?: string };
  opcode?: string;
  isPostfix?: boolean;
  castKind?: string;
  value?: string;
  init?: string;
  storageClass?: string;
  isImplicit?: boolean;
  isArrow?: boolean;
  referencedDecl?: CNode;
  referencedMemberDecl?: string;
  decl?: { id?: string; name?: string; kind?: string };
}
interface Binding {
  id: string;
  name: string;
  node: CNode;
  type: string;
  global: boolean;
  initialized: boolean;
  firstInit?: boolean;
}
interface Edit {
  from: number;
  to: number;
  text: string;
  priority: number;
}
const children = (node: CNode) => node.inner || [];
const walk = (node: CNode, visit: (node: CNode) => void) => {
  visit(node);
  for (const child of children(node)) walk(child, visit);
};

/** Uses Clang's semantic AST; no regular-expression execution or C++ substitution. */
export function instrumentC(source: string, ast: CNode): string {
  const edits: Edit[] = [];
  let serial = 0;
  const bytesToChars: number[] = [];
  let byte = 0,
    index = 0;
  for (const char of source) {
    const length = new TextEncoder().encode(char).length;
    for (let i = 0; i < length; i++) bytesToChars[byte + i] = index;
    byte += length;
    index += char.length;
    bytesToChars[byte] = index;
  }
  const location = (loc: CLocation) => loc.expansionLoc || loc;
  const range = (node: CNode): [number, number] => {
    const start = node.range && location(node.range.begin),
      end = node.range && location(node.range.end);
    return [
      bytesToChars[start?.offset || 0] || 0,
      bytesToChars[(end?.offset || 0) + (end?.tokLen || 0)] ?? source.length,
    ];
  };
  const text = (node: CNode) => {
    const [a, b] = range(node);
    return source.slice(a, b);
  };
  const line = (node: CNode) => source.slice(0, range(node)[0]).split('\n').length;
  const quote = (value: string) => JSON.stringify(value);
  const isUser = (node: CNode) =>
    !!node.loc &&
    !node.loc.includedFrom &&
    !node.isImplicit &&
    node.loc.offset !== undefined &&
    node.loc.offset < byte;
  const roots = children(ast).filter(isUser),
    records = new Map<string, CNode>(),
    recordsById = new Map<string, CNode>(),
    aliases = new Map<string, string>();
  walk(ast, (node) => {
    if (node.kind === 'RecordDecl' && node.completeDefinition && node.id) recordsById.set(node.id, node);
    if (node.kind === 'RecordDecl' && node.name && node.completeDefinition)
      records.set(`${node.tagUsed || 'struct'} ${node.name}`, node);
    if (node.kind === 'TypedefDecl' && node.name && node.type)
      aliases.set(node.name, node.type.desugaredQualType || node.type.qualType);
  });
  walk(ast, (node) => {
    if (node.kind !== 'TypedefDecl' || !node.name || !node.type) return;
    walk(node, (child) => {
      if (child.kind !== 'RecordType' || !child.decl?.id) return;
      const record = recordsById.get(child.decl.id);
      if (record) {
        records.set(node.name!, record);
        records.set(node.type!.desugaredQualType || node.type!.qualType, record);
      }
    });
  });
  const canonical = (input: string): string => {
    let type = input
      .replace(/\b(?:const|volatile|restrict|_Atomic)\b/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    for (let i = 0; i < 5 && aliases.has(type) && aliases.get(type) !== type; i++) type = aliases.get(type)!;
    return type;
  };
  const getType = (node: CNode) => node.type?.desugaredQualType || node.type?.qualType || 'int';
  const binding = (node: CNode, global = false, parameter = false): Binding => ({
    id: `v${node.loc?.offset ?? range(node)[0]}`,
    name: node.name || '',
    node,
    type: getType(node),
    global: global || node.storageClass === 'static',
    initialized: global || parameter || !!node.init || node.storageClass === 'static',
  });
  const globals = roots.filter((n) => n.kind === 'VarDecl' && n.name).map((n) => binding(n, true));
  const functions = roots.filter(
    (n) => n.kind === 'FunctionDecl' && children(n).some((c) => c.kind === 'CompoundStmt')
  );
  if (!functions.some((f) => f.name === 'main')) throw new Error('C 程序需要 main 入口，可参考当前示例。');
  const insert = (position: number, code: string, priority = 0) =>
    edits.push({ from: position, to: position, text: code, priority });
  const replace = (node: CNode, code: string, statement = false) => {
    const [a, b] = range(node);
    edits.push({ from: a, to: statement ? statementEnd(node) : b, text: code, priority: 0 });
  };
  function statementEnd(node: CNode) {
    let end = range(node)[1],
      p = end;
    while (p < source.length) {
      if (/\s/.test(source[p])) {
        p++;
        continue;
      }
      if (source.slice(p, p + 2) === '/*') {
        const close = source.indexOf('*/', p + 2);
        if (close < 0) break;
        p = close + 2;
        continue;
      }
      if (source.slice(p, p + 2) === '//') {
        const close = source.indexOf('\n', p + 2);
        if (close < 0) break;
        p = close + 1;
        continue;
      }
      break;
    }
    return source[p] === ';' ? p + 1 : end;
  }
  function typeStatements(bindings: Binding[]) {
    const code: string[] = [],
      registered = new Map<string, string>();
    function register(original: string, expr: string): string {
      const normalized = canonical(original),
        key = /\[[^\d\]]/.test(normalized) ? normalized + '|' + expr : normalized;
      if (registered.has(key)) return registered.get(key)!;
      const name = `__as_type_${serial++}`;
      registered.set(key, name);
      const array = /^([^[]+)\[([^\]]*)\](.*)$/.exec(normalized);
      const arrayPointer = /^(.*?)\(\s*\*\s*\)\s*(\[.*)$/.exec(normalized);
      const functionPointer = /\(\s*\*[^)]*\)\s*\(/.test(normalized);
      const pointer = !array && /\*\s*$/.test(normalized);
      const record = records.get(normalized);
      let kind = 9,
        size = `sizeof(${expr})`;
      if (functionPointer) kind = 8;
      else if (arrayPointer || pointer) kind = 5;
      else if (array) kind = 6;
      else if (record) kind = 7;
      else if (/\b(float|double)\b/.test(normalized)) kind = 3;
      else if (/\bchar\b/.test(normalized)) kind = 4;
      else if (/\b(unsigned|_Bool|size_t|uintptr_t)\b/.test(normalized)) kind = 2;
      else if (/\b(int|short|long|signed|enum|ptrdiff_t)\b/.test(normalized)) kind = 1;
      if (normalized === 'void' || (kind === 9 && /^(struct|union) /.test(normalized))) size = '0';
      code.push(`int ${name}=__as_type(${quote(original)},${kind},${size},0,0);`);
      if (array) {
        const childType = (array[1] + array[3]).trim(),
          child = register(childType, `(${expr})[0]`);
        code.push(`__as_shape(${name},${child},sizeof(${expr})/sizeof((${expr})[0]));`);
      }
      if (pointer || arrayPointer) {
        const childType = arrayPointer
          ? (arrayPointer[1] + arrayPointer[2]).trim()
          : normalized.replace(/\*\s*$/, '').trim();
        const child = register(childType, `*(${expr})`);
        code.push(`__as_shape(${name},${child},0);`);
      }
      if (record) {
        for (const field of children(record).filter((f) => f.kind === 'FieldDecl' && f.name)) {
          const type = register(getType(field), `(${expr}).${field.name}`);
          code.push(
            `__as_field(${name},${quote(field.name!)},__builtin_offsetof(__typeof__(${expr}),${field.name}),${type});`
          );
        }
      }
      return name;
    }
    const handles = new Map<string, string>();
    for (const v of bindings) handles.set(v.id, register(v.type, v.name));
    return { code: code.join(''), handles };
  }
  function bindCode(env: Binding[], declared?: Set<string>) {
    const types = typeStatements(env);
    return (
      types.code +
      env
        .map(
          (v) =>
            `__as_bind(${quote(v.id)},${quote(v.name)},(uintptr_t)&(${v.name}),sizeof(${v.name}),${types.handles.get(v.id)},${v.global ? 1 : 0},${declared?.has(v.id) ? (v.initialized ? 1 : 0) : v.firstInit ? (v.initialized ? 2 : -1) : -1});`
        )
        .join('')
    );
  }
  function visibleCode(env: Binding[]) {
    const local = env.filter((v) => !v.global);
    const display = [...new Map([...local].reverse().map((v) => [v.name, v])).values()].reverse();
    return `__as_visible(${quote(JSON.stringify(local.map((v) => v.id)))},${quote(JSON.stringify(display.map((v) => v.id)))});`;
  }
  function probe(node: CNode, env: Binding[], phase = 0, kind = 0, declared?: Set<string>) {
    return `{${bindCode(env, declared)}${visibleCode(env)}__as_probe(${line(node)},${phase},${kind});}`;
  }
  const unwrap = (node: CNode): CNode =>
    ['ImplicitCastExpr', 'ParenExpr'].includes(node.kind || '') && children(node)[0]
      ? unwrap(children(node)[0])
      : node;
  function lvalue(node: CNode): string {
    if (node.kind === 'ArraySubscriptExpr') {
      const [base, index] = children(node),
        b = expression(base),
        i = expression(index),
        id = serial++;
      return `*({__auto_type __as_a${id}=(${b});__auto_type __as_i${id}=(${i});__auto_type __as_p${id}=__as_a${id}+__as_i${id};__as_check((uintptr_t)__as_p${id},sizeof(*__as_p${id}),${line(node)},(uintptr_t)__as_a${id},2);__as_p${id};})`;
    }
    if (node.kind === 'UnaryOperator' && node.opcode === '*') return `*(${expression(children(node)[0])})`;
    if (node.kind === 'MemberExpr') {
      const base = children(node)[0];
      if (node.isArrow) {
        const id = serial++;
        return `*({__auto_type __as_b${id}=(${expression(base)});__auto_type __as_p${id}=&(__as_b${id}->${node.name});__as_check((uintptr_t)__as_p${id},sizeof(*__as_p${id}),${line(node)},(uintptr_t)__as_b${id},2);__as_p${id};})`;
      }
      return `(${lvalue(base)}).${node.name}`;
    }
    if (node.kind === 'ParenExpr') return `(${lvalue(children(node)[0])})`;
    return text(node);
  }
  function expression(node: CNode): string {
    if (!node?.kind) return '';
    if (node.kind === 'ImplicitCastExpr') {
      const child = children(node)[0];
      if (!child) return text(node);
      if (node.castKind === 'LValueToRValue') {
        const id = serial++,
          aggregate = !!records.get(canonical(getType(node))) || /\[/.test(getType(node));
        return `({__auto_type __as_p${id}=&(${lvalue(child)});__as_check((uintptr_t)__as_p${id},sizeof(*__as_p${id}),${line(node)},0,${aggregate ? 2 : 1});*__as_p${id};})`;
      }
      const value = expression(child);
      if (
        [
          'IntegralCast',
          'FloatingCast',
          'FloatingToIntegral',
          'IntegralToFloating',
          'IntegralToPointer',
          'PointerToIntegral',
          'NullToPointer',
          'BitCast',
        ].includes(node.castKind || '') &&
        !/unnamed|anonymous/.test(getType(node))
      )
        return `((${getType(node)})(${value}))`;
      return value;
    }
    if ((node.kind === 'BinaryOperator' && node.opcode === '=') || node.kind === 'CompoundAssignOperator') {
      const [left, right] = children(node),
        id = serial++,
        operation = node.opcode || '=';
      return `({__auto_type __as_p${id}=&(${lvalue(left)});__as_check((uintptr_t)__as_p${id},sizeof(*__as_p${id}),${line(node)},0,${operation === '=' ? 0 : 1});__auto_type __as_v${id}=(*__as_p${id}${operation}(${expression(right)}));__as_written((uintptr_t)__as_p${id},sizeof(*__as_p${id}));__as_v${id};})`;
    }
    if (node.kind === 'UnaryOperator' && ['++', '--'].includes(node.opcode || '')) {
      const id = serial++;
      return `({__auto_type __as_p${id}=&(${lvalue(children(node)[0])});__as_check((uintptr_t)__as_p${id},sizeof(*__as_p${id}),${line(node)},0,1);__auto_type __as_v${id}=${node.isPostfix ? `(*__as_p${id})${node.opcode}` : `${node.opcode}(*__as_p${id})`};__as_written((uintptr_t)__as_p${id},sizeof(*__as_p${id}));__as_v${id};})`;
    }
    if (node.kind === 'UnaryOperator' && node.opcode === '&') return `&(${lvalue(children(node)[0])})`;
    if (node.kind === 'CallExpr') {
      const parts = children(node),
        callee = unwrap(parts[0]),
        name = callee.referencedDecl?.name || callee.name;
      const args = parts.slice(1).map(expression);
      if (
        ['malloc', 'calloc', 'realloc', 'free', 'memcpy', 'memset', 'strcpy', 'strcat', 'fgets'].includes(
          name || ''
        )
      )
        return `__as_${name}(${[...args, String(line(node))].join(',')})`;
      if (name === 'scanf') {
        const id = serial++,
          decls = args.map((a, i) => `__auto_type __as_arg${id}_${i}=(${a});`).join('');
        const format = unwrap(parts[1]);
        const spec = format.kind === 'StringLiteral' ? (format.value || '').replace(/^"|"$/g, '') : '';
        const conversions = [
          ...spec.matchAll(/%(?!%)(\*)?(\d*)(?:hh|ll|[hljztL])?([diuoxXfFeEgGaAcspn])/g),
        ].filter((m) => !m[1]);
        const marks = parts
          .slice(2)
          .map((_, i) => {
            const conv = conversions[i],
              letter = conv?.[3];
            if (!conv) return '';
            return `if(__as_result${id}>${i})${letter === 's' || letter === 'c' ? `__as_input_string((uintptr_t)__as_arg${id}_${i + 1},${letter === 'c' ? Number(conv[2] || 1) : -1});` : `__as_written((uintptr_t)__as_arg${id}_${i + 1},sizeof(*__as_arg${id}_${i + 1}));`}`;
          })
          .join('');
        return `({${decls}int __as_result${id}=scanf(${args.map((_, i) => `__as_arg${id}_${i}`).join(',')});${marks}__as_result${id};})`;
      }
    }
    if (
      [
        'DeclRefExpr',
        'IntegerLiteral',
        'FloatingLiteral',
        'StringLiteral',
        'CharacterLiteral',
        'GNUNullExpr',
      ].includes(node.kind)
    )
      return text(node);
    if (node.kind === 'MemberExpr' || node.kind === 'ArraySubscriptExpr') return lvalue(node);
    // Replace semantic expression children from right to left, preserving syntax.
    let result = text(node);
    const [start, end] = range(node);
    const parts = children(node)
      .filter((c) => c.range)
      .map((c) => ({ node: c, range: range(c) }))
      .filter((x) => x.range[0] >= start && x.range[1] <= end)
      .sort((a, b) => b.range[0] - a.range[0]);
    for (const part of parts)
      result =
        result.slice(0, part.range[0] - start) + expression(part.node) + result.slice(part.range[1] - start);
    return result;
  }
  function exprEdit(node: CNode) {
    replace(node, expression(node));
  }
  function condition(node: CNode, env: Binding[]) {
    const value = expression(node),
      id = serial++;
    replace(
      node,
      `({${bindCode(env)}${visibleCode(env)}__auto_type __as_test${id}=(${value});__as_condition(${line(node)},!!__as_test${id},${quote(text(node))});__as_test${id};})`
    );
  }
  function statement(node: CNode, env: Binding[], depth: number, wrap = false) {
    if (!node.kind) return;
    const [start] = range(node),
      end = statementEnd(node);
    const before = (s: string) => insert(start, s, 10000 + depth * 10),
      after = (s: string) => insert(end, s, -depth * 10);
    if (wrap) {
      insert(start, '{', 10000 + depth * 10 - 1);
      insert(end, '}', -depth * 10 + 1);
    }
    if (node.kind === 'CompoundStmt') {
      const local = [...env];
      for (const child of children(node)) statement(child, local, depth + 1);
      insert(
        range(node)[1] - 1,
        probe({ ...node, range: { begin: node.range!.end, end: node.range!.end } }, env, 1),
        -depth * 10
      );
      return;
    }
    if (node.kind === 'DeclStmt') {
      before(probe(node, env));
      const vars = children(node)
        .filter((v) => v.kind === 'VarDecl' && v.name)
        .map((v) => binding(v));
      for (const v of vars) {
        const init = children(v.node).find((c) => c.range && c.kind !== 'FullComment');
        if (init) exprEdit(init);
        env.push(v);
      }
      const literals = vars
        .flatMap((v) => {
          if (!/\*\s*$/.test(canonical(v.type))) return [];
          const literal = children(v.node)
            .map(unwrap)
            .find((n) => n.kind === 'StringLiteral');
          return literal ? [`__as_literal((uintptr_t)${v.name},sizeof(${text(literal)}));`] : [];
        })
        .join('');
      after(literals + probe(node, env, 1, 0, new Set(vars.map((v) => v.id))));
      return;
    }
    if (node.kind === 'ReturnStmt') {
      const result = children(node)[0];
      if (!result) {
        replace(node, `{${probe(node, env)}__as_leave(${line(node)},0,0,0);return;}`, true);
        return;
      }
      const id = serial++,
        temp = `__as_return${id}`,
        typeNode = { ...result, type: result.type };
      const tempBinding: Binding = {
        id: temp,
        name: temp,
        node: typeNode,
        type: getType(result),
        global: false,
        initialized: true,
      };
      const descriptor = typeStatements([tempBinding]);
      replace(
        node,
        `{${probe(node, env, 0, 3)}__auto_type ${temp}=(${expression(result)});${descriptor.code}__as_leave(${line(node)},${descriptor.handles.get(temp)},(uintptr_t)&${temp},sizeof(${temp}));return ${temp};}`,
        true
      );
      return;
    }
    if (node.kind === 'IfStmt') {
      before(probe(node, env, 0, 1));
      const parts = children(node);
      condition(parts[0], env);
      for (const branch of parts.slice(1))
        statement(branch, [...env], depth + 1, branch.kind !== 'CompoundStmt');
      after(probe(node, env, 1));
      return;
    }
    if (node.kind === 'ForStmt') {
      before(probe(node, env));
      const parts = children(node),
        local = [...env],
        init = parts[0],
        test = parts[2],
        increment = parts[3],
        body = parts.at(-1)!;
      if (init?.kind === 'DeclStmt') {
        for (const v of children(init).filter((v) => v.kind === 'VarDecl')) {
          const item = binding(v);
          item.firstInit = true;
          local.push(item);
          for (const e of children(v).filter((e) => e.range)) exprEdit(e);
        }
      } else if (init?.range) exprEdit(init);
      if (test?.kind) condition(test, local);
      if (increment?.kind) exprEdit(increment);
      statement(body, local, depth + 1, body.kind !== 'CompoundStmt');
      if (!test?.kind)
        insert(
          range(body)[0] + (body.kind === 'CompoundStmt' ? 1 : 0),
          probe(node, local, 1),
          10000 + (depth + 1) * 10 - 2
        );
      after(probe(node, env, 1));
      return;
    }
    if (node.kind === 'WhileStmt' || node.kind === 'DoStmt') {
      before(probe(node, env));
      const parts = children(node),
        test = node.kind === 'DoStmt' ? parts.at(-1)! : parts[0],
        body = node.kind === 'DoStmt' ? parts[0] : parts.at(-1)!;
      condition(test, env);
      statement(body, [...env], depth + 1, body.kind !== 'CompoundStmt');
      after(probe(node, env, 1));
      return;
    }
    if (node.kind === 'SwitchStmt') {
      before(probe(node, env));
      const parts = children(node);
      exprEdit(parts[0]);
      statement(parts.at(-1)!, [...env], depth + 1);
      after(probe(node, env, 1));
      return;
    }
    if (node.kind === 'CaseStmt' || node.kind === 'DefaultStmt' || node.kind === 'LabelStmt') {
      const last = children(node).at(-1);
      if (last) statement(last, env, depth + 1);
      return;
    }
    if (['BreakStmt', 'ContinueStmt', 'GotoStmt', 'NullStmt'].includes(node.kind)) {
      before(probe(node, env));
      return;
    }
    if (
      node.kind.endsWith('Expr') ||
      ['BinaryOperator', 'CompoundAssignOperator', 'UnaryOperator'].includes(node.kind)
    ) {
      before(probe(node, env, 0, /\b(?:printf|puts|putchar)\b/.test(text(node)) ? 4 : 0));
      exprEdit(node);
      after(probe(node, env, 1, /\b(?:printf|puts|putchar)\b/.test(text(node)) ? 4 : 0));
      return;
    }
    throw new Error(`第 ${line(node)} 行暂不支持 ${node.kind} 的 C 追踪。`);
  }
  for (const fn of functions) {
    const body = children(fn).find((n) => n.kind === 'CompoundStmt')!,
      params = children(fn)
        .filter((n) => n.kind === 'ParmVarDecl' && n.name)
        .map((n) => binding(n, false, true)),
      env = [...params];
    insert(
      range(body)[0] + 1,
      `__as_enter(${quote(fn.name!)},${line(fn)});${fn.name === 'main' ? '__as_register_globals();' : ''}${probe(fn, env, 0, 2, new Set(params.map((v) => v.id)))}`,
      -1000000
    );
    for (const child of children(body)) statement(child, env, 1);
    insert(range(body)[1] - 1, `${probe(body, env, 1)}__as_leave(${line(body)},0,0,0);`, 1000000);
  }
  const insertions = new Map<number, Edit[]>(),
    replacements = new Map<number, Edit>();
  for (const edit of edits) {
    if (edit.from === edit.to) {
      const list = insertions.get(edit.from) || [];
      list.push(edit);
      insertions.set(edit.from, list);
    } else {
      const prior = replacements.get(edit.from);
      if (prior && prior.to !== edit.to) throw new Error('C 探针包含重叠的源码替换。');
      replacements.set(edit.from, edit);
    }
  }
  const ordered = [...replacements.values()].sort((a, b) => a.from - b.from);
  for (let i = 1; i < ordered.length; i++)
    if (ordered[i].from < ordered[i - 1].to) throw new Error('C 表达式替换范围发生重叠。');
  let prepared = '';
  for (let p = 0; p <= source.length;) {
    const at = insertions.get(p);
    if (at)
      prepared += at
        .sort((a, b) => a.priority - b.priority)
        .map((e) => e.text)
        .join('');
    const replacement = replacements.get(p);
    if (replacement) {
      prepared += replacement.text;
      p = replacement.to;
    } else {
      if (p === source.length) break;
      prepared += source[p++];
    }
  }
  const globalsCode =
    bindCode(globals, new Set(globals.map((v) => v.id))) +
    functions.map((fn) => `__as_function((uintptr_t)&${fn.name},${quote(fn.name!)});`).join('');
  return (
    '#include "astra-c.h"\n#line 1 "main.c"\n' +
    prepared +
    '\nstatic void __as_register_globals(void){' +
    globalsCode +
    '}\n'
  );
}
