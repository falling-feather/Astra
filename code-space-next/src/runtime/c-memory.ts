import type {
  DataValue,
  MemoryNode,
  MemoryField,
  MemoryLink,
  MemorySnapshot,
  TraceFrame,
  Scope,
  Variable,
} from '../types.ts';

export interface CType {
  id: number;
  name: string;
  kind: number;
  size: number;
  child: number;
  length: number;
  fields: { name: string; offset: number; type: number }[];
}
interface Region {
  id: string;
  address: number;
  size: number;
  label: string;
  storage: MemoryNode['storage'];
  status: MemoryNode['status'];
  all: boolean;
  written: [number, number][];
  type: number;
  last?: MemoryField[];
}
interface Binding {
  id: string;
  name: string;
  address: number;
  size: number;
  type: number;
  region: Region;
  static: boolean;
}
interface Call {
  id: string;
  name: string;
  variables: Map<string, Binding>;
  active: string[];
  display: string[];
}

/** Reads the actual exported Wasm memory. Addresses are virtual, never invented. */
export class CMemory {
  private memory: WebAssembly.Memory | undefined;
  private types = new Map<number, CType>();
  private typeKeys = new Map<string, number>();
  private calls: Call[] = [];
  private globals = new Map<string, Binding>();
  private regions: Region[] = [];
  private serial = 0;
  private allocation = 0;
  private lifetime = 0;
  private frameSerial = 0;
  private line = 1;
  private functions = new Map<number, string>();
  private lastScopes: Scope[] = [];
  private lastMemory: MemorySnapshot | undefined;
  readonly frames: TraceFrame[] = [];
  private source: string;
  private streams: () => { stdout: string; stderr: string };
  private limit: number;
  private receive: (frame: TraceFrame) => void;
  constructor(
    source: string,
    streams: () => { stdout: string; stderr: string },
    limit = 1800,
    receive: (frame: TraceFrame) => void = () => {}
  ) {
    this.source = source;
    this.streams = streams;
    this.limit = limit;
    this.receive = receive;
  }
  attach(memory: WebAssembly.Memory) {
    this.memory = memory;
  }
  private view() {
    if (!this.memory) throw new Error('C 内存尚未初始化。');
    return new DataView(this.memory.buffer);
  }
  private string(address: number) {
    if (!address) return '';
    const bytes = new Uint8Array(this.view().buffer);
    let end = address;
    while (end < bytes.length && end < address + 10000 && bytes[end]) end++;
    return new TextDecoder().decode(bytes.subarray(address, end));
  }
  private range(address: number, size = 1, includeDead = false): Region | undefined {
    const matches = this.regions.filter(
      (r) =>
        address >= r.address && address + size <= r.address + r.size && (includeDead || r.status === 'live')
    );
    return matches.reverse().find((r) => r.status === 'live') || matches[0];
  }
  private initialized(region: Region, address: number, size: number) {
    if (region.all) return true;
    let covered = address;
    for (const [a, b] of region.written) {
      if (a > covered) break;
      if (b > covered) covered = b;
      if (covered >= address + size) return true;
    }
    return false;
  }
  private mark(region: Region, address: number, size: number) {
    if (!size) return;
    const spans = [...region.written, [address, address + size] as [number, number]].sort(
      (a, b) => a[0] - b[0]
    );
    const merged: [number, number][] = [];
    for (const span of spans) {
      const prior = merged.at(-1);
      if (prior && prior[1] >= span[0]) prior[1] = Math.max(prior[1], span[1]);
      else merged.push([...span]);
    }
    region.written = merged;
  }
  private hex(n: number) {
    return '0x' + (n >>> 0).toString(16).padStart(8, '0');
  }
  private type(id: number): CType {
    return this.types.get(id) || { id, name: '未知类型', kind: 9, size: 0, child: 0, length: 0, fields: [] };
  }
  private read(address: number, typeId: number, depth = 0, seen = new Set<string>()): DataValue {
    if (depth > 4) return '…';
    const type = this.type(typeId),
      region = this.range(address, Math.max(1, type.size));
    if (type.size && (!region || region.status !== 'live')) return '不可安全展开';
    if ([1, 2, 3, 4, 5, 8].includes(type.kind) && region && !this.initialized(region, address, type.size))
      return '未初始化';
    const v = this.view();
    if (address < 0 || address + type.size > v.byteLength) return '越界';
    if (type.kind === 5) {
      const value = v.getUint32(address, true);
      return value ? this.hex(value) : 'NULL';
    }
    if (type.kind === 8) {
      const value = v.getUint32(address, true);
      return this.functions.get(value) || `函数指针 ${value}`;
    }
    if (type.kind === 4) {
      const value = v.getUint8(address);
      return value >= 32 && value < 127
        ? String.fromCharCode(value)
        : value === 0
          ? '\\0'
          : `\\x${value.toString(16).padStart(2, '0')}`;
    }
    if (type.kind === 3) {
      if (type.size === 4 || type.size === 8) {
        const number = type.size === 4 ? v.getFloat32(address, true) : v.getFloat64(address, true);
        return Number.isFinite(number) ? number : String(number);
      }
      return `${type.size * 8} 位浮点（未展开）`;
    }
    if (type.kind === 1 || type.kind === 2) {
      const signed = type.kind === 1;
      if (type.size === 1) return signed ? v.getInt8(address) : v.getUint8(address);
      if (type.size === 2) return signed ? v.getInt16(address, true) : v.getUint16(address, true);
      if (type.size === 4) return signed ? v.getInt32(address, true) : v.getUint32(address, true);
      if (type.size === 8) {
        const n = signed ? v.getBigInt64(address, true) : v.getBigUint64(address, true);
        return n <= 9007199254740991n && n >= -9007199254740991n ? Number(n) : String(n);
      }
      return `${type.size} 字节整数`;
    }
    const key = `${address}:${typeId}`;
    if (seen.has(key)) return '↩ ' + this.hex(address);
    seen = new Set(seen).add(key);
    if (type.kind === 6) {
      const child = this.type(type.child);
      if (!child.size) return [];
      return Array.from({ length: Math.min(type.length || Math.floor(type.size / child.size), 40) }, (_, i) =>
        this.read(address + i * child.size, type.child, depth + 1, seen)
      );
    }
    if (type.kind === 7)
      return Object.fromEntries(
        type.fields.slice(0, 24).map((f) => [f.name, this.read(address + f.offset, f.type, depth + 1, seen)])
      );
    return `<${type.name}>`;
  }
  private fields(region: Region): MemoryField[] {
    if (region.status !== 'live') return region.last || [];
    const type = this.type(region.type);
    let result: MemoryField[];
    if (type.kind === 6) {
      const child = this.type(type.child);
      result = child.size
        ? Array.from(
            { length: Math.min(type.length || Math.floor(region.size / child.size), 40) },
            (_, i) => ({
              name: `[${i}]`,
              type: child.name,
              value: this.read(region.address + i * child.size, type.child),
              address: region.address + i * child.size,
              initialized: this.initialized(region, region.address + i * child.size, child.size),
            })
          )
        : [];
    } else if (type.kind === 7)
      result = type.fields.slice(0, 24).map((f) => ({
        name: f.name,
        type: this.type(f.type).name,
        value: this.read(region.address + f.offset, f.type),
        address: region.address + f.offset,
        initialized: this.initialized(region, region.address + f.offset, this.type(f.type).size),
      }));
    else if (
      (region.storage === 'heap' || region.storage === 'literal') &&
      type.size &&
      region.size > type.size
    )
      result = Array.from({ length: Math.min(Math.floor(region.size / type.size), 40) }, (_, i) => ({
        name: `[${i}]`,
        type: type.name,
        value: this.read(region.address + i * type.size, region.type),
        address: region.address + i * type.size,
        initialized: this.initialized(region, region.address + i * type.size, type.size),
      }));
    else
      result = [
        {
          name: '值',
          type: type.name,
          value: type.size ? this.read(region.address, region.type) : '尚无类型解释',
          address: region.address,
          initialized: region.all,
        },
      ];
    region.last = result;
    return result;
  }
  private graph(): MemorySnapshot {
    const links: MemoryLink[] = [];
    const selected = new Set<Region>();
    for (const v of this.globals.values()) selected.add(v.region);
    for (const call of this.calls)
      for (const id of call.active) {
        const v = call.variables.get(id);
        if (v) selected.add(v.region);
      }
    for (const region of this.regions)
      if (region.storage === 'heap' || region.storage === 'literal') selected.add(region);
    const inspectPointer = (region: Region, address: number, typeId: number, field: string, depth = 0) => {
      if (depth > 4) return;
      const type = this.type(typeId);
      if (type.kind === 5 && this.initialized(region, address, type.size) && region.status === 'live') {
        const pointer = this.view().getUint32(address, true);
        if (!pointer) return;
        const target = this.range(pointer, 1, true);
        if (target) {
          selected.add(target);
          if (target.storage === 'heap' && !target.type) target.type = type.child;
          links.push({
            from: region.id,
            field,
            to: target.id,
            relation: 'points-to',
            offset: pointer - target.address,
          });
        }
      } else if (type.kind === 7)
        for (const f of type.fields)
          inspectPointer(
            region,
            address + f.offset,
            f.type,
            field === '值' ? f.name : field + '.' + f.name,
            depth + 1
          );
      else if (type.kind === 6) {
        const child = this.type(type.child);
        for (let i = 0; child.size && i < Math.min(type.length, 40); i++)
          inspectPointer(region, address + i * child.size, type.child, `[${i}]`, depth + 1);
      }
    };
    // Newly discovered heap types can reveal a linked structure on this frame.
    for (let pass = 0; pass < 3; pass++)
      for (const region of [...selected])
        if (region.type) inspectPointer(region, region.address, region.type, '值');
    const nodes: MemoryNode[] = [...selected].slice(0, 60).map((r) => ({
      id: r.id,
      label: r.label,
      type: r.type ? this.type(r.type).name : '原始字节',
      storage: r.storage,
      status: r.status,
      address: r.address,
      size: r.size,
      fields: this.fields(r),
    }));
    const unique = [
      ...new Map(links.map((link) => [`${link.from}:${link.field}:${link.to}`, link])).values(),
    ];
    return {
      nodes,
      links: unique,
      note: '地址来自当前 Wasm 线性内存，不是物理地址。仅按已登记类型与生存期展开；地址复用不证明旧指针有效。',
    };
  }
  private scopes(): Scope[] {
    const variables = (entries: Binding[]) =>
      entries.map((v) => {
        const type = this.type(v.type);
        const value = this.read(v.address, v.type);
        const variable: Variable = { name: v.name, type: type.name, value, address: v.address };
        if (type.kind === 5 && typeof value === 'string' && value.startsWith('0x')) {
          const target = this.range(Number.parseInt(value.slice(2), 16), 1, true);
          if (target) variable.objectId = target.id;
        } else if ([6, 7].includes(type.kind)) variable.objectId = v.region.id;
        return variable;
      });
    const result: Scope[] = [];
    if (this.globals.size)
      result.push({
        id: 'c-global',
        name: '全局／静态存储',
        kind: 'global',
        variables: variables([...this.globals.values()]),
      });
    for (const call of this.calls)
      result.push({
        id: call.id,
        name: call.name,
        kind: 'function',
        variables: variables(
          call.display.flatMap((id) => {
            const value = call.variables.get(id);
            return value ? [value] : [];
          })
        ),
      });
    return result;
  }
  private emit(
    line: number,
    phase: TraceFrame['phase'],
    kind: TraceFrame['kind'],
    extra: Partial<TraceFrame> = {}
  ) {
    if (this.frames.length >= this.limit)
      throw new Error(`达到 ${this.limit} 个可视化步骤上限，请缩小输入或检查循环条件。`);
    this.line = Math.max(1, Math.min(this.source.split('\n').length, line));
    const scopes = this.scopes(),
      memory = this.graph();
    const frame: TraceFrame = {
      id: this.frames.length,
      line: this.line,
      column: 0,
      phase,
      kind,
      source: (this.source.split('\n')[this.line - 1] || '').trim(),
      scopes,
      memory,
      ...this.streams(),
      ...extra,
    };
    this.frames.push(structuredClone(frame));
    this.receive(frame);
    if (scopes.length) {
      this.lastScopes = scopes;
      this.lastMemory = memory;
    }
  }
  finish() {
    if (this.frames.length < this.limit) {
      const frame: TraceFrame = {
        id: this.frames.length,
        line: this.line,
        column: 0,
        phase: 'end',
        kind: 'end',
        source: (this.source.split('\n')[this.line - 1] || '').trim(),
        scopes: this.lastScopes,
        memory: this.lastMemory,
        ...this.streams(),
      };
      this.frames.push(frame);
      this.receive(frame);
    }
  }
  imports: Record<string, (...args: number[]) => number | void> = {
    type: (label, kind, size, child, length) => {
      const name = this.string(label),
        key = `${name}|${kind}|${size}|${child}|${length}`;
      const old = this.typeKeys.get(key);
      if (old) return old;
      const id = this.types.size + 1;
      this.typeKeys.set(key, id);
      this.types.set(id, { id, name, kind, size, child, length, fields: [] });
      return id;
    },
    shape: (id, child, length) => {
      const type = this.types.get(id);
      if (type) {
        type.child = child;
        type.length = length;
      }
    },
    field: (type, name, offset, fieldType) => {
      const t = this.type(type),
        label = this.string(name);
      if (!t.fields.some((f) => f.name === label)) t.fields.push({ name: label, offset, type: fieldType });
    },
    enter: (name) => {
      this.calls.push({
        id: `c-call-${++this.serial}`,
        name: this.string(name),
        variables: new Map(),
        active: [],
        display: [],
      });
    },
    leave: (line, type, address, size) => {
      let returnValue: DataValue | undefined;
      let temp: Region | undefined;
      if (type && size) {
        temp = {
          id: 'c-return',
          address,
          size,
          label: '返回值',
          storage: 'stack',
          status: 'live',
          all: true,
          written: [],
          type,
        };
        this.regions.push(temp);
        returnValue = this.read(address, type);
      }
      this.emit(line, 'after', 'return', returnValue === undefined ? {} : { returnValue });
      if (temp) this.regions.splice(this.regions.indexOf(temp), 1);
      const call = this.calls.pop();
      if (call)
        for (const v of call.variables.values())
          if (!v.static) {
            v.region.last = this.fields(v.region);
            v.region.status = 'expired';
          }
    },
    bind: (idPointer, namePointer, address, size, type, storage, init) => {
      const key = this.string(idPointer),
        name = this.string(namePointer),
        owner = storage ? this.globals : this.calls.at(-1)?.variables;
      if (!owner) return;
      let value = owner.get(key);
      if (!value || value.region.status !== 'live' || value.address !== address) {
        const region: Region = {
          id: storage ? `c-static-${key}` : `c-stack-${++this.lifetime}`,
          address,
          size,
          label: name,
          storage: storage ? ('static' as Region['storage']) : 'stack',
          status: 'live',
          all: init === 1 || init === 2,
          written: [],
          type,
        };
        this.regions.push(region);
        value = { id: key, name, address, size, type, region, static: !!storage };
        owner.set(key, value);
      }
      if (init === 1) value.region.all = true;
      if (init === 0) {
        value.region.all = false;
        value.region.written = [];
      }
      value.type = type;
      value.region.type = type;
    },
    visible: (allPointer, displayPointer) => {
      const call = this.calls.at(-1);
      if (!call) return;
      const all = JSON.parse(this.string(allPointer)) as string[];
      call.active = all;
      call.display = JSON.parse(this.string(displayPointer));
      for (const [id, v] of call.variables)
        if (!all.includes(id) && !v.static && v.region.status === 'live') {
          v.region.last = this.fields(v.region);
          v.region.status = 'expired';
        }
    },
    probe: (line, phase, kind) => {
      const kinds: TraceFrame['kind'][] = ['statement', 'condition', 'call', 'return', 'output'];
      this.emit(line, phase ? 'after' : 'before', kinds[kind] || 'statement');
    },
    condition: (line, result, expression) =>
      this.emit(line, 'after', 'condition', {
        expression: { source: this.string(expression), result: !!result },
      }),
    written: (address, size) => {
      const region = this.range(address, size);
      if (region) this.mark(region, address, size);
    },
    check: (address, size, line, origin, read) => {
      this.line = line;
      const originRegion = origin ? this.range(origin, 1) : undefined;
      const target = this.range(address, size, true);
      if (!address) throw new Error(`第 ${line} 行：解引用 NULL 指针。`);
      if (address + size > this.view().byteLength || address < 0)
        throw new Error(`第 ${line} 行：访问超出 Wasm 内存。`);
      if (
        originRegion &&
        (address < originRegion.address || address + size > originRegion.address + originRegion.size)
      )
        throw new Error(`第 ${line} 行：访问超出 ${originRegion.label} 的边界。`);
      if (target && target.status !== 'live')
        throw new Error(
          `第 ${line} 行：访问已${target.status === 'freed' ? '释放' : '结束生存期'}的内存 ${this.hex(address)}。`
        );
      if (!target && this.regions.some((r) => r.status === 'live' && address === r.address + r.size))
        throw new Error(`第 ${line} 行：一过尾指针不能解引用。`);
      if (target?.storage === 'literal' && read === 0)
        throw new Error(`第 ${line} 行：不能修改字符串字面量。`);
      if (read === 1 && target && !this.initialized(target, address, size))
        throw new Error(`第 ${line} 行：读取尚未初始化的值。`);
    },
    allocated: (address, size, zeroed) => {
      if (address)
        this.regions.push({
          id: `c-heap-${++this.allocation}`,
          address,
          size,
          label: `堆块 #${this.allocation}`,
          storage: 'heap',
          status: 'live',
          all: !!zeroed,
          written: [],
          type: 0,
        });
    },
    freed: (address) => {
      if (!address) return;
      const region = [...this.regions]
        .reverse()
        .find((r) => r.address === address && r.storage === 'heap' && r.status === 'live');
      if (region) {
        region.last = this.fields(region);
        region.status = 'freed';
      }
    },
    resized: (oldAddress, address, size) => {
      if (!address) return;
      const old = [...this.regions]
        .reverse()
        .find((r) => r.address === oldAddress && r.storage === 'heap' && r.status === 'live');
      const prior = old ? { all: old.all, written: [...old.written], size: old.size } : null;
      this.imports.freed(oldAddress);
      this.imports.allocated(address, size, 0);
      const region = this.regions.at(-1);
      if (region && prior) {
        if (prior.all) this.mark(region, address, Math.min(size, prior.size));
        else
          for (const [a, b] of prior.written)
            this.mark(
              region,
              address + a - oldAddress,
              Math.min(b - a, Math.max(0, address + size - (address + a - oldAddress)))
            );
      }
    },
    literal: (address, size) => {
      if (address && !this.range(address, size))
        this.regions.push({
          id: `c-literal-${address}`,
          address,
          size,
          label: '字符串字面量',
          storage: 'literal',
          status: 'live',
          all: true,
          written: [],
          type: 0,
        });
    },
    function: (address, name) => {
      this.functions.set(address, this.string(name));
    },
    input_string: (address, count) => {
      const region = this.range(address, 1);
      if (!region) return;
      let length = count;
      if (count < 0) {
        const bytes = new Uint8Array(this.view().buffer);
        length = 0;
        while (address + length < region.address + region.size && bytes[address + length]) length++;
        length++;
      }
      this.mark(region, address, Math.min(length, region.address + region.size - address));
    },
  };
}
