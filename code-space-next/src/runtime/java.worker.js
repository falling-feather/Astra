// The JVM and compiler run in this expendable browser worker, not on a server.
let runtime;
async function initialize(runtimeBase, progress) {
  progress('正在准备浏览器 Java 17 运行组件，首次加载需要下载。');
  importScripts('https://cjrtnc.leaningtech.com/5.0/loader.js');
  await cheerpjInit({
    version: 17,
    status: 'none',
    natives: {
      async Java_astra_Trace_push(_library, frame) {
        const record = JSON.parse(frame);
        if (record.type === 'execution')
          self.postMessage({
            type: 'progress',
            phase: 'execute',
            message: '正在采集 Java 程序的实际运行状态…',
          });
        else self.postMessage({ type: 'frame', frame: record });
      },
    },
  });
  progress('正在载入程序追踪组件。');
  const response = await fetch(new URL('astra-trace.jar', runtimeBase));
  if (!response.ok) throw new Error(`追踪组件载入失败（${response.status}）。`);
  cheerpOSAddStringFile('/str/astra-trace.jar', new Uint8Array(await response.arrayBuffer()));
  const library = await cheerpjRunLibrary('/str/astra-trace.jar');
  return await library.astra.Trace;
}
self.onmessage = async ({ data }) => {
  const started = performance.now();
  const progress = (message) => self.postMessage({ type: 'progress', message });
  try {
    const Trace = await (runtime ||= initialize(data.runtimeBase, progress));
    progress('正在浏览器中编译并运行 Java 程序。');
    const result = JSON.parse(
      await Trace.run(
        data.className || 'Main',
        data.prepared || data.code,
        data.code,
        data.input || '',
        data.maxFrames || 1800,
        '/str/astra-trace.jar',
        true
      )
    );
    result.elapsed = Math.round(performance.now() - started);
    self.postMessage({ type: 'result', result });
  } catch (error) {
    self.postMessage({
      type: 'result',
      fatal: true,
      result: {
        frames: [],
        stdout: '',
        error: String(error),
        elapsed: Math.round(performance.now() - started),
      },
    });
  }
};
