import test from 'node:test';
import assert from 'node:assert/strict';
import { getCodeTutorConfig, requestCodeHelp } from '../src/model/code-ai.ts';

test('AI 请求仅发送主动提供的代码、语言和诊断，使用同源登录会话', async () => {
  const requests = [];
  const fetcher = async (url, init) => {
    requests.push({ url, init });
    return Response.json({ answer: '检查指针初始化。', provider: 'deepseek', model: 'model' });
  };
  const answer = await requestCodeHelp(
    {
      message: '为什么报错？',
      language: 'c',
      code: 'int *p = 0;',
      diagnostic: '空指针',
      route: '#/trace/c/pointers',
      pageTitle: '程序追踪',
    },
    new AbortController().signal,
    fetcher
  );
  assert.equal(answer, '检查指针初始化。');
  assert.equal(requests[0].url, '/api/ai-tutor/chat');
  assert.equal(requests[0].init.credentials, 'same-origin');
  const payload = JSON.parse(requests[0].init.body);
  assert.deepEqual(payload.code_context, { language: 'c', code: 'int *p = 0;', diagnostic: '空指针' });
  assert.deepEqual(payload.context, {
    space: 'code-space',
    route: '#/trace/c/pointers',
    page_title: '程序追踪',
  });
  assert.equal('input' in payload.code_context, false);
});

test('未登录、未启用和不支持的响应都有明确提示', async () => {
  const signal = new AbortController().signal;
  await assert.rejects(
    getCodeTutorConfig(signal, async () => new Response('', { status: 401 })),
    /登录/
  );
  await assert.rejects(
    getCodeTutorConfig(signal, async () => new Response('', { status: 404 })),
    /未接入/
  );
  assert.equal(
    (await getCodeTutorConfig(signal, async () => Response.json({ enabled: false }))).enabled,
    false
  );
  await assert.rejects(
    getCodeTutorConfig(signal, async () => new Response('<html>')),
    /无法识别/
  );
  await assert.rejects(
    requestCodeHelp({ message: '检查', language: 'c', code: ' ' }, signal, async () => {
      throw new Error('空代码不能触发网络');
    }),
    /代码/
  );
});
