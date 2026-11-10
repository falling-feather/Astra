import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { contestIds } from '../../src/contest/types.ts';
import { contestTopics, defaultContestRaw } from '../../src/content/contest.ts';
import { parseContestInput } from '../../src/contest/input.ts';
import { solveContest } from '../../src/contest/solve.ts';
import { contestCode } from '../../src/contest/code.ts';
const root = path.resolve('.tmp-contest-native');
mkdirSync(root, { recursive: true });
function execute(file, args, cwd, timeout = 20000) {
  try {
    return execFileSync(file, args, {
      cwd,
      encoding: 'utf8',
      timeout,
      windowsHide: true,
      env: { ...process.env, PYTHONUTF8: '1' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (error) {
    throw new Error(`${path.basename(file)} failed: ${String(error.stderr || error.message).slice(0, 1800)}`);
  }
}
for (const id of contestIds) {
  const input = parseContestInput(id, defaultContestRaw(id));
  const expected = solveContest(id, input).output.trim();
  for (const language of ['python', 'cpp'])
    test(`${contestTopics[id].name} · ${language} 模板实际运行与模型一致`, { timeout: 30000 }, () => {
      const folder = path.join(root, id + '-' + language);
      mkdirSync(folder, { recursive: true });
      const source = language === 'python' ? 'main.py' : 'main.cpp';
      writeFileSync(path.join(folder, source), contestCode(id, language, input), 'utf8');
      let output;
      if (language === 'python')
        output = execute(process.env.ASTRA_PYTHON || 'python', ['-X', 'utf8', source], folder);
      else {
        const exe = process.platform === 'win32' ? 'main.exe' : 'main';
        execute(process.env.ASTRA_CXX || 'g++', ['-std=c++14', '-O0', source, '-o', exe], folder);
        output = execute(path.join(folder, exe), [], folder, 3000);
      }
      assert.equal(output.trim(), expected);
    });
}
