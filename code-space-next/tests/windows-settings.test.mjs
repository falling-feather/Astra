import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, unlink, rmdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSettings, saveSettings } from '../server/settings.mjs';

test('自动开服设置通过当前 Windows 用户加密，禁用后不再恢复', { skip: process.platform !== 'win32' }, async () => {
  const project = fileURLToPath(new URL('../', import.meta.url));
  const directory = await mkdtemp(join(project, '.tmp-hosting-test-'));
  const path = join(directory, 'hosting-settings.dat');
  try {
    assert.equal(await loadSettings(directory), undefined);
    const setting = { enabled: true, password: 'example-password-123', dns: { id: 'test-id', secret: 'example-secret' } };
    await saveSettings(directory, setting);
    const bytes = await readFile(path);
    assert.equal(bytes.includes(Buffer.from(setting.password)), false);
    assert.equal(bytes.includes(Buffer.from(setting.dns.secret)), false);
    assert.deepEqual(await loadSettings(directory), setting);
    await saveSettings(directory, { enabled: false });
    assert.equal(await loadSettings(directory), undefined);
  } finally {
    await unlink(path).catch(error => { if (error.code !== 'ENOENT') throw error; });
    await rmdir(directory);
  }
});
