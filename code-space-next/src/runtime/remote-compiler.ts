let cached: { url: string; language: 'c' | 'cpp'; code: string; program: Uint8Array } | undefined;

export async function compileRemotely(
  url: string,
  language: 'c' | 'cpp',
  code: string,
  progress: (message: string) => void
): Promise<Uint8Array> {
  if (cached?.url === url && cached.language === language && cached.code === code) {
    progress('正在使用当前源码的编译结果…');
    return cached.program;
  }
  progress('正在由编译服务器处理源码…');
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ language, code }),
  });
  const type = response.headers.get('content-type')?.split(';')[0];
  if (!response.ok) {
    const body: { error?: string } | undefined =
      type === 'application/json' ? await response.json() : undefined;
    throw new Error(body?.error || `编译服务请求失败（HTTP ${response.status}）。`);
  }
  if (type !== 'application/wasm') throw new Error('编译服务返回了无法执行的响应。');
  const program = new Uint8Array(await response.arrayBuffer());
  cached = { url, language, code, program };
  return program;
}
