# 星序 · 代码空间

独立的大学程序设计学习前端，位于 `codex/code-space` 工作树的 `code-space-next/`。在项目手册中查看当前集成状态，在发布历史中查看各轮验收结果。[开发者手册](../doc/01-开发者手册.md#41-代码空间独立桌面前端fe-055) · [交付记录](../doc/03-发布历史.md#fe-059)

## 启动

本目录使用 Node 24.20.0 和 pnpm 11.25.0。

```powershell
pnpm install --frozen-lockfile
pnpm dev
```

开发预览为 [127.0.0.1:5180](http://127.0.0.1:5180/)。顶栏的“返回星序”读取 `VITE_ASTRA_URL`，默认指向 5173 的观星页。部署时在构建前设为对应主站的完整地址。

开发服务为每个进程隔离 Vite 依赖缓存，并预先优化运行和导出所需依赖，避免多个本机实例互相覆盖缓存。安装或更新依赖后，请重新启动旧的开发服务。

首页 `#/` 使用站内立体星盘。拖动长针，松手进入选中的目录。移回表心或按 Esc 取消，也可直接点击文字，或聚焦星盘后用左右键选择、回车进入。底栏控制本地时间、暂停、倒流和加速。已有学习记录时，“继续学习”返回最近一课。左上角默认回到站内首页，`VITE_CODE_SPACE_HOME_URL` 可另行指定品牌链接。

```powershell
pnpm test
pnpm test:compiled
pnpm build
pnpm preview
```

`pnpm test` 检查课程目录、理解检查、算法、回放及运行器，含调用本机 Python 的定向检查。`pnpm test:compiled` 使用浏览器所用的 Wasm C/C++、Pyodide，以及本机 JDK 17 编译与执行课程程序和边界用例。Java 的浏览器集成另在静态预览中验证。需要检查竞赛模板的本机兼容性时，运行 `pnpm test:native`，可用 `ASTRA_PYTHON`、`ASTRA_CXX` 指定解释器和支持 C++14 的编译器。

## 独立站打包

独立站通过 GitHub Pages 发布，发布源为制品仓库的 `main` 根目录。[独立站](https://falling-feather.github.io/astra-code-space/) · [制品仓库](https://github.com/falling-feather/astra-code-space)

运行 `pnpm package:pages "../../tmp/astra-code-space-pages"`，指定一个尚不存在的输出目录，父目录需已存在。根入口保留查询参数和页面地址，转到 `study/` 下的同一应用。星盘、课程和工作台随站点一起构建，旧的 `study/#/…` 分享地址可直接打开。旧脚本传入的天文钟目录参数可省略，构建不再读取该目录。打包仅生成本地制品。

## Windows 运行包与开服工作台

在 Windows x64 的开发机上，先将 `ASTRA_CADDY_EXE` 和 `ASTRA_CADDY_LICENSE` 环境变量分别指向官方 Caddy Windows x64 可执行文件及其许可文件，再运行 `pnpm package:windows "../../tmp/Astra-Code-Space-Windows-x64"`。输出目录须为新目录。制品带有 Node、Caddy、站点和编译工具链。双击 `Start-Code-Space.cmd` 可在本机体验。双击 `Start-Workbench.cmd` 可打开开服工作台。[启动、动态解析和目标机接入说明](server/README.md)

## 助教内容工作台

在学习站打开 `#/assistant`。助教可选择现有的 C、Python 或 Java 课程，修改知识点标题和正文，添加带程序代码、标准输入与预期输出的补充例子，并通过试运行检查输出。页面自带操作指南。修改只存在于当前页面会话；点击“导出内容包”下载 JSON，下次可导入文件继续编辑。静态站本身不保存共享数据，也不直接修改线上课程。

可在 C 语言「函数与返回值」一课查看已发布的例子「从 1 加到 n：跟踪一次函数调用」。工作台中的程序、输入或预期输出改变后，需要重新试运行来校对。

发布负责人先审阅助教交来的 JSON，再在本目录执行：

```powershell
pnpm teaching:merge "助教内容包.json" "src/content/teaching-content.json"
```

工具校验语言、已有课程、字段和大小，并保留其他课程内容。如果同一课程已有不同版本，默认拒绝写入；比较、人工合并后确需整门课程替换时，可在命令末尾加 `--replace`。替换会覆盖该课程的知识点和全部补充例子，请先核对。合入后需重新构建、部署，学生才能看到；本步骤不代表服务器在线编辑或自动同步。

发布后的 C 补充例子在静态构建时预编译，供学生按源码匹配快速运行。构建会校验内容格式和 C 例子的编译，但不代替审阅教学内容、预期输出或其他语言例子的实际运行。

## 学习流程

C、Python 和 Java 各有八章、40 个学习单元。每课包含前置知识、目标、讲解、易错点、运行观察与理解检查。独立练习提供起始源码、提示、参考解和多组公开用例。自测实际执行当前代码，并核对输出和题目要求的虚拟文件。每个用例可以单独回放。

| 语言 | 学习重点 | 本地示例 |
| --- | --- | --- |
| C | 指针与传址、数组与指针、动态内存、结构体、链表、文件与测试 | [指针](http://127.0.0.1:5180/#/lesson/c/pointers) |
| Python | 容器与对象绑定、类、继承与组合、生成器、异常、文件与模块 | [类与实例](http://127.0.0.1:5180/#/lesson/python/classes) |
| Java | 构造与封装、引用、多态、接口、泛型集合、异常与资源 | [多态](http://127.0.0.1:5180/#/lesson/java/polymorphism) |

从星盘任选 C、Python、Java 进入 `#/learn/<语言>`。切换章节或输入关键词检索，点击课名进入 `#/lesson/<语言>/<课名标识>`。在一页内依次阅读讲解、修改程序、验证预测、做理解检查和练习。课内提纲可定位段落，「快速跳课」打开可搜索侧栏，按 Esc 收起。返回目录时会定位当前课，原有的 `#/learn/<语言>/<课名标识>` 地址继续生效。

「逐步运行」与「追踪我的练习」把编辑中的代码、标准输入和虚拟文件带到追踪页。若没有有效的运行结果，工作台会自动运行。顶栏和本课提纲中的追踪链接也跟随正在编辑的程序。返回本课可接着修改。课例、练习、各个助教补充例子和「函数与返回值」的不同参数组合各自保留草稿。批量自测不会改写当前输入或回放位置。语言对照只连接有实际语义关系的单元。

草稿和快照只在当前标签页的页面会话中共享。分享链接可定位课例、练习或已发布的补充例子，链接不含学生代码。刷新后保留本机的最近课程、个人理解标记、理解检查答案和完整自测组数。

## 维护入口

| 内容 | 源码 |
| --- | --- |
| 独立课程、章节和语义对照入口 | [curriculum.ts](src/content/curriculum.ts) |
| 课程结构、练习和问题类型 | [course-types.ts](src/content/course-types.ts) |
| 哈希路由和学习记录 | [navigation.ts](src/model/navigation.ts) |
| 首页星盘、投影与星空 | [clock.ts](starlight/clock.ts)、[navigation.ts](starlight/navigation.ts)、[sky.ts](starlight/sky.ts) |
| 课程目录、课文和跳课侧栏 | [catalog.ts](starlight/catalog.ts)、[lesson.ts](src/views/lesson.ts)、[course-directory.ts](src/ui/course-directory.ts) |
| 课例与练习的来源、页间共享和回放动效 | [program.ts](starlight/program.ts)、[trace-motion.ts](starlight/trace-motion.ts) |
| 理解检查与多组用例比较 | [learning.ts](src/model/learning.ts)、[exercise.ts](src/ui/exercise.ts) |
| 逐步回放、虚拟文件、内存和对象图 | [execution.ts](src/ui/execution.ts)、[memory-view.ts](src/ui/memory-view.ts) |
| C17 的语义采样与实际内存 | [c-runner.ts](src/runtime/c-runner.ts)、[c-memory.ts](src/runtime/c-memory.ts) |
| CPython 的调用和对象状态 | [python-tracer.py](src/runtime/python-tracer.py) |
| Java 内存编译和 JVM 对象状态 | [Trace.java](src/runtime/java/astra/Trace.java) |
| Worker 调度、超时和取消 | [client.ts](src/runtime/client.ts) |
| 竞赛与基础算法目录 | [algorithm-directory.ts](src/content/algorithm-directory.ts) |

## 算法学习与来源

`#/algorithms` 是独立算法目录，支持名称、缩写、用途检索和分类、难度筛选。每个主题都有可刷新和分享的地址。主题页直接展示实验，点「快速切换算法」打开侧栏。排序与查找的自定义数据放在「编辑输入与案例」中。当前共八类、24 个主题。

| 分类 | 已实现主题 |
| --- | --- |
| 搜索与回溯 | DFS、BFS、全排列回溯 |
| 图论 | Dijkstra、Kahn 拓扑排序、Kruskal 最小生成树 |
| 动态规划 | 0/1 背包、严格上升子序列 LIS |
| 数据结构 | 并查集、树状数组、线段树的单点赋值与区间和 |
| 字符串 | KMP、Trie |
| 数论 | 欧几里得算法、精确模快速幂、埃氏筛 |
| 基础方法 | 前缀和、无权活动选择的区间贪心 |
| 排序与查找 | 冒泡、选择、插入、归并、顺序查找、二分查找 |

知识组织参考 [OI Wiki](https://oi-wiki.org/)，讲解、题目、代码与动态演示由项目结合当前实现编排。每页下方均以“内容来源/思路借鉴-oiwiki”链接到对应资料；顺序查找的逐项检查思路对应枚举，LIS 则明确使用严格上升的变体。来源只在对应的主题清单维护。

每项学习笔记均包括核心思路、性质与边界、完整实现和三题自测，共 72 道理解题。原六项保留 C／Python／JavaScript；新增十八项提供 C++／Python 3 自包含程序，嵌入本次已应用的输入，可复制到本地运行；参加具体题目的评测时需按题面调整输入输出。代码不随回放位置改写。

DFS 和 BFS 可点顶点换起点、拖动顶点调整布局，或用「修改连线」依次选两个点来增删边。比较两种搜索时沿用同一张图。0/1 背包可拖动容量、点击表格回看该格的计算，也能从头播放。支持预测的步骤可先作答再看处理结果。

图论标记正在检查或选中的边，并查集和线段树显示父子关系，KMP 显示模式对齐，筛法和区间选择分别使用数字格和时间轴。可修改参数、加载边界案例、跳转阶段或回放任意步骤。规模与下标约束由 [input.ts](src/contest/input.ts) 统一校验。规模限制只适用于本页演示。

排序画布继续保留元素身份，归并使用自底向上版本，临时区和写回原数组分别展示，计数中的“写回”只统计写回原数组的元素项数。

## 浏览器编译追踪

程序追踪提供 C、C++17、Python、Java 和 JavaScript。语言课程中的所有例题都可在完整工作台打开。C++ 与 JavaScript 另有基础示例。 在执行流中点击变量名，可跳到该变量上次或下次变化。单步切换用动画衔接代码高亮、调用与变量，拖动时间轴直接定位。遵循系统的减少动态效果设置。

- **C17** 通过 Clang 语义树选取观察位置，将真实 C 程序编译为 Wasm 后执行。地址、指针关系、数组及结构体字段来自当前 Wasm 线性内存。运行器标出已登记对象的初始化、部分越界和生存期错误。
- **Python** 通过 Pyodide 运行 CPython 3.14.2。`sys.settrace` 采集调用、语句、异常和生成器暂停点。对象图展示实际实例、容器、别名、类与继承关系。课程使用标准库和本次实验的虚拟文件。
- **Java 17** 通过 CheerpJ 的浏览器 JVM 和 JDK 在内存中编译单文件程序，每次以新的 ClassLoader 执行。字段引用、共享对象、继承、接口、实际类型和异常来自本次运行。首次使用需联网加载 JVM。[CheerpJ](https://cheerpj.com/)
- **C++17** 使用 Clang、libc++ 和 WASI，提供 `<bits/stdc++.h>` 常用标准库兼容头。支持常见容器和 GNU `__int128` 的精确观察。优先队列按堆序列展示。
- **JavaScript** 使用 JS-Interpreter 的 ES5 基础运行环境。支持变量、函数、数组、输入与输出。[JS-Interpreter 文档](https://neil.fraser.name/software/JS-Interpreter/docs.html)

语言追踪以教学用单文件程序为主，标准库内部大多按整体操作显示。内存图的布局说明名称、目标与类型关系。C 的地址属于 Wasm 线性内存，Python 和 Java 显示对象身份。各语言的准确范围见工作台中的“运行范围”。

同一工作台可复用准备好的运行组件。停止或离开页面时释放 Worker。编辑源码、输入或虚拟文件后，旧轨迹失效。工作台保留最近两次运行供对照，按时间轴比较真正相邻的执行状态。实际执行最多等待 8 秒，准备和编译连续 180 秒无进展时停止，快照与输出各有上限。

回放默认使用「精简」，按真实状态变化、条件结果、调用返回、输出及异常组织关键步骤。对可确认的连续重复路径，保留首轮并汇总后续轮次。区间摘要给出原始范围和可比较的标量起止值；「查看原始步骤」会打开该区间的第一帧。手动切换「详细」或「精简」会保留当前原始快照。详细模式按原始顺序回放。[归并规则](src/model/trace-steps.ts)

运行后在「导出 PNG / GIF」中保存当前步骤或最终结果图片，或选择范围、间隔和帧时长生成 GIF。GIF 与当前回放模式使用同一编号范围，默认选择全部关键步骤或全部原始步骤，自动选择间隔以满足 120 帧上限。调整时可预览帧数和时长，选中区间的首尾都会保留。PNG 以工作台可视区域为准，使用最高两倍分辨率。完成或取消后恢复原回放位置。素材取自本次真实快照，源码或输入改变后应先重新运行。

代码工作台提供可收起的 AI 助教侧栏。学生点击发送时才提交当前代码和可选的最近一次有效诊断；返回的建议不会自动修改源码。侧栏调用同源的主站 `/api/ai-tutor` 接口，需先登录并由管理员在服务端启用 DeepSeek 和配置密钥。单纯的 GitHub Pages 静态站不提供该后端，未接入时会显示不可用；模型密钥不放在网页或浏览器中。

本机联调时先启动主站后端，然后在启动 `pnpm dev` 的 PowerShell 中设置 `$env:ASTRA_DEV_API_TARGET = 'http://127.0.0.1:8000'`。开发服务器会把同源的 `/api` 请求转发到该本机地址；需要通过同一主机名登录已有星序主站。生产环境的代理、登录和服务器部署仍需另行配置。

### 静态部署

执行 `pnpm build`，将完整 `dist/` 交给静态文件服务。Vite 使用相对资源路径，哈希路由支持根目录和子目录。保留 `assets/`、`runtime/` 与许可证。静态服务需要为 `.wasm` 设置 `application/wasm`，为 `.mjs` 提供 JavaScript MIME 类型。生产预览默认端口为 4180。

静态构建预编译 40 个 C 课程示例和 12 个 C++ 追踪示例。源码与内置课例完全一致时，浏览器下载小型 Wasm 并执行，输入和虚拟文件可独立修改。其他源码按需加载完整 C/C++ 工具链，大文件使用压缩分片与浏览器缓存，重试可复用已完成的分片。浏览器存储不可用时使用本次会话的临时数据。[分片加载](src/runtime/compiler-parts.ts) · [课例匹配](src/runtime/precompiled.ts)

Python 运行资源约 13.5 MB，在首次运行时按需加载。Java 从官方 CDN 准备 JVM，保留页面署名。Java 探针修改后用 `pnpm build:java` 生成 JAR，来源和许可说明见运行资源目录。[运行资源说明](runtime/README.md)
