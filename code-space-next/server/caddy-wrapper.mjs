import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const binary = fileURLToPath(new URL('../caddy/caddy.exe', import.meta.url));
const caddy = spawn(binary, ['run', '--config', '-', '--adapter', 'caddyfile'], {
  stdio: ['pipe', 'inherit', 'inherit'], windowsHide: true,
});
caddy.stdin.end('{\n  admin off\n}\ncodespace.fallingfeather.cn {\n  encode gzip\n  reverse_proxy 127.0.0.1:5191\n}\n');
caddy.on('error', error => { console.error(error.message); process.exitCode = 1; });
caddy.on('exit', code => process.exit(code ?? 1));
function stop() { caddy.kill(); }
process.on('disconnect', stop);
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
