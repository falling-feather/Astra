import { parser as cpp } from '@lezer/cpp';
import { parser as java } from '@lezer/java';

type Node = ReturnType<typeof cpp.parse>['topNode'];
type Language = 'cpp' | 'java';
interface Binding {
  id: string;
  name: string;
  expression: string;
  type: string;
  initialized: boolean;
  array?: boolean;
  reference?: boolean;
}
type Environment = Map<string, Binding>;
interface Edit {
  from: number;
  to: number;
  text: string;
  priority: number;
}
export interface InstrumentedProgram {
  code: string;
  className: string;
}

function children(node: Node): Node[] {
  const out: Node[] = [];
  for (let child = node.firstChild; child; child = child.nextSibling) out.push(child);
  return out;
}
function descendant(node: Node, names: string[]): Node | null {
  if (names.includes(node.name)) return node;
  for (const child of children(node)) {
    const match = descendant(child, names);
    if (match) return match;
  }
  return null;
}

/** Syntax trees choose probe positions; the real compilers execute all user expressions. */
export function instrument(language: Language, source: string): InstrumentedProgram {
  if (source.length > 50000) throw new Error('追踪源码最多 50000 字符，请缩小单次实验。');
  const tree = (language === 'cpp' ? cpp : java).parse(source),
    edits: Edit[] = [];
  const text = (n: Node) => source.slice(n.from, n.to);
  const line = (position: number) => source.slice(0, position).split('\n').length;
  const insert = (at: number, code: string, priority = 0) =>
    edits.push({ from: at, to: at, text: code, priority });
  const quote = (value: string) => JSON.stringify(value);
  const isCpp = language === 'cpp';
  const blocks = isCpp ? ['CompoundStatement'] : ['Block', 'ConstructorBody'];
  const declarations = isCpp ? ['Declaration'] : ['LocalVariableDeclaration'];
  const functionKinds = isCpp ? ['FunctionDefinition'] : ['MethodDeclaration', 'ConstructorDeclaration'];
  const unsupported = isCpp ? ['GotoStatement'] : ['SynchronizedStatement'];
  const inspect = (node: Node) => {
    // Library callbacks still execute on the real runtime; their internals are
    // treated as one operation, rather than inventing callback stack frames.
    if (node.name === 'LambdaExpression') return;
    if (node.type.isError) throw new Error(`第 ${line(node.from)} 行的语法暂不能可靠追踪，请先检查代码。`);
    if (unsupported.includes(node.name))
      throw new Error(`第 ${line(node.from)} 行暂不支持 ${node.name} 的逐步追踪。`);
    for (const child of children(node)) inspect(child);
  };
  inspect(tree.topNode);
  let className = 'Main';
  let javaEntry = false;

  function bindings(node: Node, parameter = false): Binding[] {
    const out: Binding[] = [];
    if (!isCpp) {
      const typeNode = children(node).find((c) =>
        ['PrimitiveType', 'TypeName', 'ArrayType', 'GenericType', 'var'].includes(c.name)
      );
      const type = typeNode ? text(typeNode) : '';
      const declarators = parameter ? [node] : children(node).filter((n) => n.name === 'VariableDeclarator');
      for (const d of declarators) {
        const name = d.getChild('Definition');
        if (!name) continue;
        out.push({
          id: `v${name.from}`,
          name: text(name),
          expression: text(name),
          type,
          initialized: parameter || !!d.getChild('AssignOp'),
        });
      }
      return out;
    }
    const typeNode = children(node).find((c) =>
      [
        'PrimitiveType',
        'TemplateType',
        'TypeIdentifier',
        'QualifiedTypeIdentifier',
        'auto',
        'SizedTypeSpecifier',
      ].includes(c.name)
    );
    const type = typeNode ? text(typeNode) : '';
    let declarators = children(node).filter((n) =>
      [
        'InitDeclarator',
        'Identifier',
        'ArrayDeclarator',
        'PointerDeclarator',
        'ReferenceDeclarator',
      ].includes(n.name)
    );
    if (parameter && !declarators.length) declarators = [node];
    for (const d of declarators) {
      if (descendant(d, ['FunctionDeclarator'])) continue;
      const name = descendant(d, ['Identifier']);
      if (!name) continue;
      const array = !!descendant(d, ['ArrayDeclarator']);
      const initialized = parameter || d.name === 'InitDeclarator';
      out.push({
        id: `v${name.from}`,
        name: text(name),
        expression: text(name),
        type,
        initialized,
        array,
        reference: parameter && /[&\[]/.test(text(node)),
      });
    }
    return out;
  }
  function capture(env: Environment): string {
    const values = [...env.values()].filter((v) => isCpp || v.initialized);
    if (isCpp)
      return `{${values.map((v) => `__astra::variable(${quote(v.id)},${quote(v.name)},${v.expression})`).join(',')}}`;
    return `new String[]{${values.map((v) => quote(v.name)).join(',')}},new String[]{${values.map((v) => quote(v.type === 'var' ? '' : v.type)).join(',')}},new Object[]{${values.map((v) => v.expression).join(',')}}`;
  }
  function probe(position: number, env: Environment, phase = 'before', kind = 'statement'): string {
    return isCpp
      ? `__astra::hit(${line(position)},${quote(phase)},${quote(kind)},${capture(env)});`
      : `astra.Trace.hit(${line(position)},${quote(phase)},${quote(kind)},${capture(env)});`;
  }
  function restore(position: number, env: Environment): string {
    return isCpp
      ? `__astra::keep(${line(position)},{${[...env.values()].map((v) => quote(v.id)).join(',')}});`
      : probe(position, env, 'after');
  }
  function registration(items: Binding[]): string {
    if (!isCpp) return '';
    return items
      .map((v) =>
        v.reference
          ? `__astra::ensure(${v.expression});`
          : v.array
            ? `__astra::array(${v.expression},${v.initialized});`
            : `__astra::initialize(${v.expression},${v.initialized});`
      )
      .join('');
  }
  function addBindings(env: Environment, items: Binding[]) {
    for (const v of items) env.set(v.name, v);
  }
  function body(node: Node): Node | undefined {
    return children(node).find((n) => blocks.includes(n.name));
  }
  function mergeInitialization(env: Environment, a: Environment, b: Environment) {
    for (const [name, v] of env) {
      if (!v.initialized && a.get(name)?.initialized && b.get(name)?.initialized)
        env.set(name, { ...v, initialized: true });
    }
  }
  function writes(node: Node, env: Environment): string {
    const targets: Node[] = [];
    const walk = (n: Node) => {
      if (functionKinds.includes(n.name) || n.name === 'LambdaExpression') return;
      if (n.name === 'AssignmentExpression' || n.name === 'UpdateExpression') {
        const target = children(n).find((c) => !['UpdateOp', 'ArithOp', 'AssignOp'].includes(c.name));
        if (target) targets.push(target);
      }
      for (const c of children(n)) walk(c);
    };
    walk(node);
    const code: string[] = [];
    for (const target of targets) {
      const name = descendant(target, ['Identifier']);
      if (name) {
        const v = env.get(text(name));
        if (v && target.name === 'Identifier') env.set(v.name, { ...v, initialized: true });
      }
      if (
        isCpp &&
        ['Identifier', 'SubscriptExpression', 'FieldExpression', 'PointerExpression'].includes(target.name) &&
        !descendant(target, ['UpdateExpression', 'CallExpression'])
      )
        code.push(`__astra::touch(${text(target)});`);
    }
    if (isCpp && /\b(?:std::)?cin\b/.test(text(node))) {
      const read = (n: Node) => {
        if (n.name === 'BinaryExpression' && n.getChild('BitOp') && text(n.getChild('BitOp')!) === '>>') {
          const right = n.lastChild!;
          if (
            ['Identifier', 'SubscriptExpression'].includes(right.name) &&
            !descendant(right, ['UpdateExpression', 'CallExpression'])
          )
            code.push(`if(std::cin)__astra::touch(${text(right)});`);
        }
        for (const c of children(n)) read(c);
      };
      read(node);
    }
    return [...new Set(code)].join('');
  }
  function condition(node: Node, env: Environment) {
    if (!isCpp) return;
    if (node.getChild('Declaration'))
      throw new Error(`第 ${line(node.from)} 行请把条件中的声明移到判断之前，再进行追踪。`);
    const original = text(node),
      inner = original.startsWith('(') && original.endsWith(')') ? original.slice(1, -1) : original;
    const expression = inner.trim();
    if (!expression) return;
    const changes = writes(node, env);
    edits.push({
      from: node.from,
      to: node.to,
      priority: 0,
      text: `([&](){bool __astra_test=static_cast<bool>(${expression});${changes}__astra::condition(${line(node.from)},__astra_test,${quote(expression)},${capture(env)});return __astra_test;}())`,
    });
  }
  function processBlock(
    block: Node,
    outer: Environment,
    depth: number,
    rootBody = false,
    skip?: Node
  ): boolean {
    const env = new Map(outer);
    let completes = true;
    for (const child of children(block)) {
      if (
        (skip && child.from === skip.from && child.to === skip.to) ||
        ['{', '}', 'LineComment', 'BlockComment'].includes(child.name)
      )
        continue;
      if (completes) completes = statement(child, env, depth + 1);
    }
    if (completes)
      insert(
        block.to - 1,
        rootBody ? probe(block.to - 1, env, 'after') : restore(block.to - 1, outer),
        -depth * 10
      );
    return completes;
  }
  function statement(node: Node, env: Environment, depth: number): boolean {
    const before = (code: string) => insert(node.from, code, 10000 + depth * 10);
    const after = (code: string) => insert(node.to, code, -depth * 10);
    if (['LineComment', 'BlockComment', ';'].includes(node.name)) return true;
    if (blocks.includes(node.name)) return processBlock(node, env, depth);
    const wrap = (n: Node, local: Environment, d: number, enter = '') => {
      if (blocks.includes(n.name)) {
        if (enter) insert(n.from + 1, enter, 10000 + d * 10 - 1);
        return processBlock(n, local, d);
      }
      insert(n.from, '{' + enter, 10000 + d * 10 - 1);
      const done = statement(n, local, d);
      insert(n.to, '}', -d * 10 + 1);
      return done;
    };
    if (declarations.includes(node.name)) {
      before(probe(node.from, env));
      const items = bindings(node);
      addBindings(env, items);
      after(registration(items) + probe(node.from, env, 'after'));
      return true;
    }
    if (['ReturnStatement', 'ThrowStatement', 'BreakStatement', 'ContinueStatement'].includes(node.name)) {
      before(probe(node.from, env, 'before', node.name === 'ReturnStatement' ? 'return' : 'statement'));
      return false;
    }
    if (node.name === 'IfStatement') {
      before(probe(node.from, env, 'before', 'condition'));
      const parts = children(node),
        cond = parts.find((n) => ['ConditionClause', 'ParenthesizedExpression'].includes(n.name));
      if (!cond) throw new Error(`第 ${line(node.from)} 行无法识别判断条件。`);
      condition(cond, env);
      const branches = parts
        .slice(parts.indexOf(cond) + 1)
        .filter((n) => n.name !== 'else' && !n.name.includes('Comment'));
      if (!branches[0]) throw new Error('判断缺少执行体。');
      const yes = new Map(env),
        no = new Map(env),
        a = wrap(branches[0], yes, depth + 1),
        b = branches[1] ? wrap(branches[1], no, depth + 1) : true;
      mergeInitialization(env, yes, no);
      if (a || b) after(restore(node.to - 1, env));
      return a || b;
    }
    if (
      ['ForStatement', 'ForRangeLoop', 'EnhancedForStatement', 'WhileStatement', 'DoStatement'].includes(
        node.name
      )
    ) {
      before(probe(node.from, env));
      const local = new Map(env),
        parts = children(node),
        forSpec = node.getChild('ForSpec');
      const loopBody = [...parts]
        .reverse()
        .find((n) => blocks.includes(n.name) || n.name.endsWith('Statement'));
      if (!loopBody) throw new Error(`第 ${line(node.from)} 行缺少循环体。`);
      const initializer = (forSpec ? children(forSpec) : parts).find((n) => declarations.includes(n.name));
      if (initializer) addBindings(local, bindings(initializer));
      if (node.name === 'EnhancedForStatement') {
        const name = forSpec?.getChild('Definition');
        if (name)
          local.set(text(name), {
            id: `v${name.from}`,
            name: text(name),
            expression: text(name),
            type: text(forSpec!.firstChild?.nextSibling || name),
            initialized: true,
          });
      }
      if (node.name === 'ForRangeLoop') {
        const declarator = parts.find((n) =>
          ['Identifier', 'ReferenceDeclarator', 'PointerDeclarator'].includes(n.name)
        );
        const name = declarator && descendant(declarator, ['Identifier']);
        if (name)
          local.set(text(name), {
            id: `v${name.from}`,
            name: text(name),
            expression: text(name),
            type: 'auto',
            initialized: true,
            reference: true,
          });
      }
      const loopVars = [...local.values()].filter((v) => !env.has(v.name));
      const loopStart =
        registration(loopVars) +
        probe(node.from, local, 'after', node.name === 'DoStatement' ? 'statement' : 'condition');
      if (isCpp && !['ForRangeLoop'].includes(node.name)) {
        const clause = parts.find((n) => ['ConditionClause', 'ParenthesizedExpression'].includes(n.name));
        if (clause) condition(clause, local);
        if (node.name === 'ForStatement') {
          const expression = parts.find(
            (n) =>
              n.from > (initializer?.to || node.from) &&
              n.to < loopBody.from &&
              !['for', '(', ')', ';'].includes(n.name)
          );
          if (expression) condition(expression, local);
        }
      }
      wrap(loopBody, local, depth + 1, loopStart);
      const conditionText = (forSpec ? text(forSpec) : text(node)).replace(/\s/g, '');
      const endless =
        !isCpp &&
        ((node.name === 'WhileStatement' && /^while\(true\)/.test(conditionText)) ||
          (node.name === 'ForStatement' && (/\(;;\)/.test(conditionText) || /;true;/.test(conditionText)))) &&
        !/\bbreak\b/.test(text(loopBody));
      if (!endless) after(restore(node.to - 1, env));
      return !endless;
    }
    if (node.name === 'SwitchStatement') {
      before(probe(node.from, env, 'before', 'condition'));
      const block = children(node).find((n) => ['SwitchBlock', 'CompoundStatement'].includes(n.name));
      if (!block) throw new Error('无法识别 switch 主体。');
      let local = new Map(env),
        normal = true,
        hasDefault = false,
        lastCompletes = true,
        hasBreak = false;
      const directBreak = (n: Node): boolean =>
        n.name === 'BreakStatement' ||
        (!['ForStatement', 'WhileStatement', 'DoStatement', 'SwitchStatement'].includes(n.name) &&
          children(n).some(directBreak));
      for (const part of children(block)) {
        if (['{', '}', ':', 'LineComment', 'BlockComment'].includes(part.name)) continue;
        if (part.name === 'SwitchLabel') {
          local = new Map(env);
          normal = true;
          hasDefault ||= /^default\b/.test(text(part));
          const colon = part.nextSibling?.name === ':' ? part.nextSibling.to : part.to;
          insert(colon, probe(part.from, local, 'after'), 10000 + (depth + 1) * 10);
          continue;
        }
        if (part.name === 'SwitchRule') {
          const label = part.getChild('SwitchLabel');
          if (label) hasDefault ||= /^default\b/.test(text(label));
          const target = [...children(part)]
            .reverse()
            .find((n) => blocks.includes(n.name) || n.name.endsWith('Statement'));
          if (target) {
            lastCompletes = wrap(target, new Map(env), depth + 1, probe(part.from, env, 'after'));
            hasBreak ||= directBreak(target);
          }
          continue;
        }
        if (part.name === 'CaseStatement') {
          const branch = new Map(env);
          let complete = true;
          hasDefault ||= /^default\b/.test(text(part));
          hasBreak ||= directBreak(part);
          for (const child of children(part).filter(
            (n) => blocks.includes(n.name) || n.name.endsWith('Statement')
          ))
            if (complete) complete = statement(child, branch, depth + 1);
          lastCompletes = complete;
          continue;
        }
        hasBreak ||= directBreak(part);
        if (normal) normal = statement(part, local, depth + 1);
        lastCompletes = normal;
      }
      const completes = isCpp || !hasDefault || hasBreak || lastCompletes;
      if (completes) after(restore(node.to - 1, env));
      return completes;
    }
    if (!isCpp && ['TryStatement', 'TryWithResourcesStatement'].includes(node.name)) {
      before(probe(node.from, env));
      const parts = children(node),
        tryBlock = parts.find((n) => n.name === 'Block');
      if (!tryBlock) throw new Error('try 缺少执行体。');
      const local = new Map(env),
        resources = node.getChild('ResourceSpecification');
      if (resources)
        for (const resource of children(resources).filter((n) => n.name === 'Resource')) {
          const name = resource.getChild('Definition');
          if (name) {
            const typeNode = children(resource).find(
              (n) => n.to <= name.from && !['(', ';'].includes(n.name)
            );
            local.set(text(name), {
              id: `v${name.from}`,
              name: text(name),
              expression: text(name),
              type: typeNode ? text(typeNode) : '',
              initialized: true,
            });
          }
        }
      let completes = processBlock(tryBlock, local, depth + 1);
      const paths: Environment[] = completes ? [local] : [];
      for (const clause of parts.filter((n) => n.name === 'CatchClause')) {
        const caught = new Map(env),
          parameter = clause.getChild('CatchFormalParameter'),
          name = parameter?.getChild('Definition'),
          type = parameter?.getChild('CatchType');
        if (name)
          caught.set(text(name), {
            id: `v${name.from}`,
            name: text(name),
            expression: text(name),
            type: type ? text(type) : 'Throwable',
            initialized: true,
          });
        const block = clause.getChild('Block');
        if (block) {
          insert(
            block.from + 1,
            probe(clause.from, caught, 'after', 'exception'),
            10000 + (depth + 1) * 10 - 1
          );
          const done = processBlock(block, caught, depth + 1);
          completes ||= done;
          if (done) paths.push(caught);
        }
      }
      for (const [name, value] of env)
        if (!value.initialized && paths.length && paths.every((path) => path.get(name)?.initialized))
          env.set(name, { ...value, initialized: true });
      const final = parts.find((n) => n.name === 'FinallyClause')?.getChild('Block');
      if (final) {
        const done = processBlock(final, new Map(env), depth + 1);
        completes &&= done;
      }
      if (completes) after(restore(node.to - 1, env));
      return completes;
    }
    if (['TryStatement', 'TryWithResourcesStatement', 'LabeledStatement'].includes(node.name))
      throw new Error(`第 ${line(node.from)} 行的 ${node.name} 暂不支持逐步追踪。`);
    if (node.name === 'ExpressionStatement') {
      before(
        probe(
          node.from,
          env,
          'before',
          /\b(?:cout|printf|print|println)\b/.test(text(node)) ? 'output' : 'statement'
        )
      );
      const change = writes(node, env);
      after(
        change +
          probe(
            node.from,
            env,
            'after',
            /\b(?:cout|printf|print|println)\b/.test(text(node)) ? 'output' : 'statement'
          )
      );
      return true;
    }
    if (
      ['UsingDeclaration', 'TypeDefinition', 'StructSpecifier', 'ClassSpecifier', 'EnumSpecifier'].includes(
        node.name
      )
    )
      return true;
    throw new Error(`第 ${line(node.from)} 行的 ${node.name} 暂不能可靠追踪。`);
  }
  let count = 0;
  function functions(node: Node) {
    if (functionKinds.includes(node.name)) {
      const block = body(node);
      if (!block) {
        for (const child of children(node)) functions(child);
        return;
      }
      const decl = isCpp ? node.getChild('FunctionDeclarator') : node;
      const name =
        decl && (isCpp ? descendant(decl, ['Identifier', 'FieldIdentifier']) : decl.getChild('Definition'));
      if (!name) throw new Error(`第 ${line(node.from)} 行无法识别函数名。`);
      const owner: Node[] = [];
      for (let p = node.parent; p; p = p.parent)
        if (
          [
            'ClassDeclaration',
            'InterfaceDeclaration',
            'RecordDeclaration',
            'EnumDeclaration',
            'StructSpecifier',
            'ClassSpecifier',
          ].includes(p.name)
        )
          owner.unshift(p);
      const owners = owner.map((n) => text(n.getChild(isCpp ? 'TypeIdentifier' : 'Definition')!));
      const functionName = [...owners, text(name)].join('.');
      if (!isCpp && text(name) === 'main') {
        javaEntry = true;
        const pkg = tree.topNode.getChild('PackageDeclaration');
        className =
          (pkg
            ? text(pkg)
                .replace(/^package\s+|;$/g, '')
                .trim() + '.'
            : '') + owners.join('$');
      }
      const env: Environment = new Map();
      if (isCpp) {
        for (const global of children(tree.topNode).filter(
          (n) => n.name === 'Declaration' && n.to < node.from
        ))
          addBindings(
            env,
            bindings(global).map((v) => ({ ...v, initialized: true, reference: true }))
          );
      }
      const parameters = descendant(decl!, [isCpp ? 'ParameterList' : 'FormalParameters']);
      if (parameters)
        for (const param of children(parameters).filter((n) =>
          ['ParameterDeclaration', 'FormalParameter', 'SpreadParameter'].includes(n.name)
        ))
          addBindings(env, bindings(param, true));
      if (!isCpp && !text(node.getChild('Modifiers') || name).includes('static') && owners.length)
        env.set('this', {
          id: `this${node.from}`,
          name: 'this',
          expression: 'this',
          type: owners.join('.'),
          initialized: true,
        });
      const constructorCall = !isCpp ? block.getChild('ExplicitConstructorInvocation') : null;
      const entry = constructorCall?.to || block.from + 1;
      const prefix = isCpp
        ? `__astra::Guard __astra_guard(${quote(functionName)},${line(node.from)});${registration([...env.values()])}${probe(node.from, env, 'before', 'call')}`
        : `astra.Trace.enter(${quote(functionName)},${line(node.from)},${owners.length ? owners.join('.') + '.class' : 'null'});try{${probe(node.from, env, 'before', 'call')}`;
      insert(entry, prefix, -1000000);
      processBlock(block, env, 0, true, constructorCall || undefined);
      if (!isCpp) {
        let failureName = `__astra_failure_${node.from}`;
        while (source.includes(failureName)) failureName += '_';
        insert(
          block.to - 1,
          `}catch(Throwable ${failureName}){astra.Trace.unwind(${failureName});throw ${failureName};}finally{astra.Trace.leave(${line(block.to - 1)});}`,
          1000000
        );
      }
      count++;
      return;
    }
    for (const child of children(node)) functions(child);
  }
  functions(tree.topNode);
  if (!isCpp && !javaEntry) throw new Error('Java 追踪需要 main(String[] args) 入口，可参考当前示例。');
  if (!isCpp && className === 'astra.Trace')
    throw new Error('astra.Trace 是追踪组件的保留类名，请更换包名或类名。');
  if (!count) throw new Error('没有找到可以追踪的函数或 main 入口。');
  let code = source;
  for (const edit of edits.sort((a, b) => b.from - a.from || b.priority - a.priority))
    code = code.slice(0, edit.from) + edit.text + code.slice(edit.to);
  if (isCpp) code = '#include "astra-trace.hpp"\n#line 1 "main.cpp"\n' + code;
  return { code, className };
}
