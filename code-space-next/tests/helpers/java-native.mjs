import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { instrument } from '../../src/runtime/instrument.ts';
let serial = 0;
const javaFromHome = process.env.JAVA_HOME
  ? path.join(process.env.JAVA_HOME, 'bin', process.platform === 'win32' ? 'java.exe' : 'java')
  : '';
const javaExecutable =
  process.env.ASTRA_JAVA || (javaFromHome && existsSync(javaFromHome) ? javaFromHome : 'java');
export function java(code, input = '', maxFrames = 1800) {
  const prepared = instrument('java', code),
    folder = path.resolve('.tmp-college-java', `run-${process.pid}-${++serial}`);
  mkdirSync(folder, { recursive: true });
  for (const [name, text] of [
    ['prepared.txt', prepared.code],
    ['original.txt', code],
    ['input.txt', input],
  ])
    writeFileSync(path.join(folder, name), text, 'utf8');
  const output = execFileSync(
    javaExecutable,
    [
      '-cp',
      path.resolve('runtime/astra-trace.jar'),
      'astra.Trace',
      prepared.className,
      'prepared.txt',
      'original.txt',
      'input.txt',
      String(maxFrames),
    ],
    { cwd: folder, encoding: 'utf8', timeout: 25000, windowsHide: true }
  );
  const result = JSON.parse(output);
  result.stdout = result.stdout.replace(/\r\n/g, '\n');
  return result;
}
