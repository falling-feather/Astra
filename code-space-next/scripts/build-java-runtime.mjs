import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const classes = path.join(root, '.tmp-java-build');
mkdirSync(classes, { recursive: true });
mkdirSync(path.join(root, 'runtime'), { recursive: true });
function run(file, args) {
  execFileSync(file, args, { cwd: root, stdio: 'inherit', windowsHide: true });
}
run(process.env.ASTRA_JAVAC || 'javac', [
  '-encoding',
  'UTF-8',
  '--release',
  '17',
  '-d',
  '.tmp-java-build',
  'src/runtime/java/astra/Trace.java',
]);
run(process.env.ASTRA_JAR || 'jar', [
  '--create',
  '--file',
  'runtime/astra-trace.jar',
  '-C',
  '.tmp-java-build',
  '.',
]);
console.log('Built runtime/astra-trace.jar (Java 17); student programs compile in browser memory.');
