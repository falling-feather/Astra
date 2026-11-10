import { getCodeTutorConfig, requestCodeHelp } from '../model/code-ai.ts';
import { icon } from './icons.ts';
import type { Language } from '../types.ts';

export interface CodeTutorSnapshot {
  language: Language;
  code: string;
  diagnostic?: string;
}

export function mountCodeTutor(root: HTMLElement, snapshot: () => CodeTutorSnapshot) {
  const toggle = root.querySelector<HTMLButtonElement>('[data-ai-toggle]')!;
  const panel = document.createElement('aside');
  panel.className = 'code-ai-panel';
  panel.hidden = true;
  panel.setAttribute('aria-label', '代码 AI 助教');
  panel.innerHTML = `<header class="code-ai-heading"><div><span class="eyebrow gold">CODE ASSISTANT</span><h2>AI 助教</h2></div><button class="button quiet small icon-button" type="button" data-ai-close aria-label="关闭 AI 助教">${icon('close')}</button></header><p class="code-ai-intro">提出问题后，当前代码会发送给已配置的模型服务；建议不会自动修改代码。</p><div class="code-ai-messages" role="log" aria-live="polite"></div><form data-ai-form><label class="code-ai-diagnostic"><input type="checkbox" data-ai-diagnostic checked>附上最近一次有效的运行诊断</label><label class="code-ai-question">你的问题<textarea data-ai-question rows="4" maxlength="2000" placeholder="例如：为什么这里会报错？"></textarea></label><div class="code-ai-actions"><button class="button gold-button small" type="submit" data-ai-send disabled>发送并分析</button><button class="button quiet small" type="button" data-ai-stop hidden>停止等待</button><button class="text-action" type="button" data-ai-retry hidden>重试连接</button></div></form><p class="code-ai-status" role="status">打开后连接助教服务。</p>`;
  (root.querySelector<HTMLElement>('.execution-layout') || root).append(panel);
  const input = panel.querySelector<HTMLTextAreaElement>('[data-ai-question]')!;
  const send = panel.querySelector<HTMLButtonElement>('[data-ai-send]')!;
  const stop = panel.querySelector<HTMLButtonElement>('[data-ai-stop]')!;
  const retry = panel.querySelector<HTMLButtonElement>('[data-ai-retry]')!;
  const diagnostic = panel.querySelector<HTMLInputElement>('[data-ai-diagnostic]')!;
  const messages = panel.querySelector<HTMLElement>('.code-ai-messages')!;
  const status = panel.querySelector<HTMLElement>('.code-ai-status')!;
  let available = false,
    checked = false,
    busy = false,
    disposed = false;
  let configRequest: AbortController | undefined, activeRequest: AbortController | undefined;

  function showStatus(message: string) {
    status.textContent = message;
  }
  function append(message: string, kind: 'user' | 'assistant') {
    const item = document.createElement('div');
    item.className = `code-ai-message code-ai-message--${kind}`;
    item.textContent = message;
    messages.append(item);
    messages.scrollTop = messages.scrollHeight;
  }
  function buttons() {
    send.disabled = !available || busy;
    stop.hidden = !busy;
    retry.hidden = available || busy;
  }
  function messageFor(error: unknown) {
    if (error instanceof TypeError) return '无法连接 AI 助教服务，请检查服务器配置。';
    return error instanceof Error ? error.message : 'AI 助教暂时不可用。';
  }
  async function connect() {
    configRequest?.abort();
    const request = new AbortController();
    configRequest = request;
    showStatus('正在连接 AI 助教服务…');
    retry.disabled = true;
    try {
      const config = await getCodeTutorConfig(request.signal);
      if (disposed || request.signal.aborted) return;
      checked = true;
      available = config.enabled;
      showStatus(available ? '已连接。每次提问会结合发送时的代码独立分析。' : '管理员尚未启用 AI 助教。');
    } catch (error) {
      if (disposed || request.signal.aborted) return;
      available = false;
      checked = false;
      showStatus(messageFor(error));
    } finally {
      if (configRequest === request) configRequest = undefined;
      if (!disposed && !request.signal.aborted) {
        retry.disabled = false;
        buttons();
      }
    }
  }
  function open(value: boolean) {
    panel.hidden = !value;
    root.classList.toggle('ai-open', value);
    toggle.setAttribute('aria-expanded', String(value));
    if (value) {
      input.focus({ preventScroll: true });
      if (!checked && !configRequest) void connect();
    } else toggle.focus({ preventScroll: true });
  }
  async function sendQuestion(event: Event) {
    event.preventDefault();
    if (busy || !available) return;
    const question = input.value.trim(),
      current = snapshot();
    if (!question) {
      showStatus('请输入想要分析的问题。');
      return;
    }
    if (!current.code.trim() || current.code.length > 30000) {
      showStatus('请先填写 30000 字以内的代码。');
      return;
    }
    const sentDiagnostic = diagnostic.checked ? current.diagnostic?.slice(0, 4000) : undefined;
    const request = new AbortController();
    activeRequest = request;
    busy = true;
    buttons();
    append(`${question}\n（已附当前代码${sentDiagnostic ? '和运行诊断' : ''}）`, 'user');
    input.value = '';
    showStatus('正在分析当前代码…');
    try {
      const answer = await requestCodeHelp(
        {
          message: question,
          language: current.language,
          code: current.code,
          diagnostic: sentDiagnostic,
          route: window.location.hash,
          pageTitle: document.title,
        },
        request.signal
      );
      if (disposed || request.signal.aborted) return;
      append(answer, 'assistant');
      const latest = snapshot();
      showStatus(
        latest.code !== current.code
          ? '代码已改变；这条建议对应发送时的版本。'
          : sentDiagnostic && latest.diagnostic !== current.diagnostic
            ? '运行状态已改变；这条建议对应发送时的诊断。'
            : '分析完成；请结合实际运行结果检查建议。'
      );
    } catch (error) {
      if (disposed) return;
      showStatus(request.signal.aborted ? '已停止等待，服务端请求可能仍在处理。' : messageFor(error));
      if (!input.value) input.value = question;
    } finally {
      if (!disposed) {
        busy = false;
        activeRequest = undefined;
        buttons();
      }
    }
  }
  const click = (event: Event) => {
    const target = (event.target as Element).closest<HTMLElement>(
      '[data-ai-toggle],[data-ai-close],[data-ai-stop],[data-ai-retry]'
    );
    if (!target || !root.contains(target)) return;
    if (target.hasAttribute('data-ai-toggle')) open(Boolean(panel.hidden));
    else if (target.hasAttribute('data-ai-close')) open(false);
    else if (target.hasAttribute('data-ai-stop')) activeRequest?.abort();
    else if (target.hasAttribute('data-ai-retry')) void connect();
  };
  const keydown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && !panel.hidden) {
      event.preventDefault();
      open(false);
    }
  };
  root.addEventListener('click', click);
  panel.addEventListener('keydown', keydown);
  panel.querySelector<HTMLFormElement>('[data-ai-form]')!.addEventListener('submit', sendQuestion);
  buttons();
  return {
    panel,
    dispose() {
      disposed = true;
      configRequest?.abort();
      activeRequest?.abort();
      root.removeEventListener('click', click);
      panel.removeEventListener('keydown', keydown);
      panel.querySelector<HTMLFormElement>('[data-ai-form]')?.removeEventListener('submit', sendQuestion);
      root.classList.remove('ai-open');
      panel.remove();
    },
  };
}
