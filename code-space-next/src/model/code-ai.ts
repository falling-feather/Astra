import type { Language } from '../types.ts';

export interface CodeHelpRequest {
  message: string;
  language: Language;
  code: string;
  diagnostic?: string;
  route?: string;
  pageTitle?: string;
}

function failure(status: number) {
  if (status === 401 || status === 403) return '请先登录星序，或联系管理员确认访问权限。';
  if (status === 404) return '当前站点尚未接入 AI 助教服务。';
  if (status === 503) return '管理员尚未启用 AI 助教。';
  if (status === 502) return '模型服务暂时无法响应，请稍后重试。';
  return `AI 助教请求失败（HTTP ${status}）。`;
}

export async function getCodeTutorConfig(signal: AbortSignal, fetcher: typeof fetch = fetch) {
  const response = await fetcher('/api/ai-tutor/config', {
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!response.ok) throw new Error(failure(response.status));
  let config: unknown;
  try {
    config = await response.json();
  } catch {
    throw new Error('AI 助教返回了无法识别的配置。');
  }
  if (!config || typeof config !== 'object' || typeof (config as { enabled?: unknown }).enabled !== 'boolean')
    throw new Error('AI 助教返回了无法识别的配置。');
  return { enabled: (config as { enabled: boolean }).enabled };
}

export async function requestCodeHelp(
  input: CodeHelpRequest,
  signal: AbortSignal,
  fetcher: typeof fetch = fetch
): Promise<string> {
  const message = input.message.trim();
  if (!message || message.length > 2000) throw new Error('请输入 2000 字以内的问题。');
  if (!input.code.trim() || input.code.length > 30000) throw new Error('请提供 30000 字以内的非空代码。');
  if (input.diagnostic && input.diagnostic.length > 4000) throw new Error('运行诊断超过 4000 字。');
  const response = await fetcher('/api/ai-tutor/chat', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      message,
      context: { space: 'code-space', route: input.route || '', page_title: input.pageTitle || '' },
      code_context: {
        language: input.language,
        code: input.code,
        ...(input.diagnostic ? { diagnostic: input.diagnostic } : {}),
      },
    }),
    signal,
  });
  if (!response.ok) throw new Error(failure(response.status));
  let result: unknown;
  try {
    result = await response.json();
  } catch {
    throw new Error('AI 助教返回了无法识别的回答。');
  }
  const answer = result && typeof result === 'object' ? (result as { answer?: unknown }).answer : undefined;
  if (typeof answer !== 'string' || !answer.trim()) throw new Error('AI 助教没有返回可显示的回答。');
  return answer.trim();
}
