# 浏览器编译运行资源

`astra-trace.jar` 由本项目 [Java 源码](../src/runtime/java/astra/Trace.java)生成。它只提供内存编译、运行探针和状态序列化；用户源码和生成的 class 均不写入 `/files/` 或服务端。修改源码后执行 `pnpm build:java`，需要 JDK 17 或更新版本；部署现成的静态构建不需要安装 JDK。

C17 与 C++17 共用 `@yowasp/clang` 提供的编译器、WASI sysroot 和 Wasm 文件。Vite 开发服务提供原始资源。静态生产构建将大文件拆成压缩分片，并生成内置课例的追踪产物。Windows 编译服务构建使用服务端私有工具链。版本由依赖锁定。[Vite 配置](../vite.config.js) · [依赖清单](../package.json)

Python 使用 `pyodide@314.0.7` 内的 CPython 3.14.2，构建把模块、Wasm、标准库和锁定的包目录复制到 `dist/runtime/python/`。工作台在浏览器 Worker 中载入运行环境及 `python-tracer.py`，课例使用本次运行的虚拟目录。[Pyodide 源码](https://github.com/pyodide/pyodide/tree/314.0.7) · [追踪实现](../src/runtime/python-tracer.py)

新增组件的许可原文保留在 [licenses/](licenses/)，并随构建提供到 `runtime/licenses/`：

- [YoWASP Clang](https://github.com/YoWASP/clang/blob/develop/LICENSE.txt)：上游 Apache 2.0 原文。
- [YoWASP JavaScript runtime](https://github.com/YoWASP/runtime-js/blob/develop/LICENSE.txt)：ISC 原文。
- [LLVM](https://github.com/llvm/llvm-project/blob/main/LICENSE.TXT)：包括 LLVM 例外的完整许可原文。
- [WASI libc](https://github.com/WebAssembly/wasi-libc/blob/main/LICENSE)：原文保留其指向的组件及许可说明。
- `@bjorn3/browser_wasi_shim`：保留依赖包中的 MIT 与 Apache 2.0 原文。
- Pyodide 与 CPython 分别随包提供 MPL 2.0 和 Python 软件基金会许可原文。[Pyodide LICENSE](https://github.com/pyodide/pyodide/blob/314.0.7/LICENSE) · [CPython LICENSE](https://github.com/python/cpython/blob/v3.14.2/LICENSE)
- 图片与 GIF 导出分别使用 `html-to-image` 和 `gifenc`，两者的 MIT 许可原文也随构建提供。

Java JVM 与 JDK 通过 [CheerpJ 官方 CDN](https://cheerpj.com/docs/overview)按需加载，地址与版本见 [java.worker.js](../src/runtime/java.worker.js)。页面提供 `Built with CheerpJ` 署名；教育和非商业开源用途按其 [Community 条款](https://cheerpj.com/docs/licensing)使用，商业使用及运行时自行托管的条件以该条款为准。本仓库没有复制 CheerpJ 的专有运行组件。
