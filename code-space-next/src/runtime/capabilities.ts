import type { Language } from '../types.ts';
export const runtimeProfiles: Record<
  Language,
  { label: string; details: string; credit?: { title: string; url: string } }
> = {
  c: {
    label: 'C17 · Clang / Wasm · 真实地址与内存',
    details:
      '单文件 C17；支持指针、数组、结构体、动态分配、函数指针及虚拟文件。地址来自本次 Wasm 线性内存，不是物理地址。教学检查覆盖已登记对象的空指针、已释放、初始化和部分边界，不代替完整 C 未定义行为检测。首次按需加载编译组件。',
  },
  cpp: {
    label: 'C++17 · Clang / Wasm · 万能头兼容',
    details:
      '兼容 <bits/stdc++.h> 和常用 STL。标准库与回调内部作为整体观察；单文件、单线程，部分高级语法尚不能追踪。容器网格表示观察序列，queue 队首在左、stack 栈顶在右、priority_queue 为堆数组，不意味着这些类型都支持下标。',
  },
  python: {
    label: 'CPython 3.14 · Pyodide · 对象与调用',
    details:
      '真实 CPython 运行；支持类、继承、异常、闭包、生成器、标准库与沙箱内文本文件。对象编号代表同一次运行的身份，不是物理内存地址。源码、运行结果与文件不自动保存到服务端。',
    credit: { title: 'Pyodide', url: 'https://pyodide.org/' },
  },
  java: {
    label: 'Java 17 · 浏览器 JVM',
    details:
      '在浏览器编译并执行含 main 入口的单文件 Java 17 程序。可观察方法调用、异常退出、数组、字段引用、继承与接口关系。标准库内部按整体操作显示。首次联网加载 JVM，同页后续运行可复用。',
    credit: { title: 'Built with CheerpJ', url: 'https://cheerpj.com/' },
  },
  javascript: {
    label: 'JavaScript ES5 · 学习运行器',
    details: '采用受限解释环境，支持基础语句、数组、函数及输入输出，不提供 DOM、网络或现代异步运行环境。',
  },
};
