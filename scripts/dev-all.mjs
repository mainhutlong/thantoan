import { spawn } from 'node:child_process';
import readline from 'node:readline';

/**
 * Runner chạy đồng thời Backend (BE) và Frontend (FE) trong 1 lệnh duy nhất.
 */
const isWin = process.platform === 'win32';
const services = [
  { name: 'BE', color: '\x1b[36m', script: 'server:watch' },
  { name: 'FE', color: '\x1b[32m', script: 'dev' },
];

const reset = '\x1b[0m';
const children = [];
let shuttingDown = false;

function pipeWithPrefix(stream, target, prefix) {
  const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });
  rl.on('line', (line) => {
    target.write(`${prefix} ${line}\n`);
  });
}

function killChildTree(child) {
  if (!child || child.killed || child.exitCode !== null) return;
  if (isWin && child.pid) {
    spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    child.kill('SIGTERM');
  }
}

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    killChildTree(child);
  }
  setTimeout(() => process.exit(exitCode), 200);
}

for (const svc of services) {
  const prefix = `${svc.color}[${svc.name}]${reset}`;
  const cmd = isWin ? process.env.ComSpec || 'cmd.exe' : 'npm';
  const args = isWin ? ['/d', '/s', '/c', `npm run ${svc.script}`] : ['run', svc.script];

  const child = spawn(cmd, args, {
    stdio: ['inherit', 'pipe', 'pipe'],
    env: process.env,
  });

  children.push(child);

  if (child.stdout) pipeWithPrefix(child.stdout, process.stdout, prefix);
  if (child.stderr) pipeWithPrefix(child.stderr, process.stderr, prefix);

  child.on('exit', (code) => {
    if (!shuttingDown) {
      console.log(`${prefix} Đã dừng (mã thoát: ${code ?? 0}). Đang tắt tiến trình còn lại...`);
      shutdown(code ?? 0);
    }
  });
}

process.on('SIGINT', () => {
  console.log('\nĐang dừng cả FE và BE...');
  shutdown(0);
});

process.on('SIGTERM', () => shutdown(0));
