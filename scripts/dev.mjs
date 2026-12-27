import { spawn } from 'node:child_process';

const isWin = process.platform === 'win32';
const tsxBin = isWin ? 'node_modules\\.bin\\tsx.cmd' : 'node_modules/.bin/tsx';
const viteBin = isWin ? 'node_modules\\.bin\\vite.cmd' : 'node_modules/.bin/vite';

const serverProc = spawn(tsxBin, ['watch', 'server/index.ts'], {
  stdio: 'inherit',
  shell: isWin,
});

const clientProc = spawn(viteBin, [], {
  stdio: 'inherit',
  shell: isWin,
});

const shutdown = () => {
  serverProc.kill('SIGINT');
  clientProc.kill('SIGINT');
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
serverProc.on('exit', (code) => {
  if (code && code !== 0) {
    clientProc.kill('SIGINT');
    process.exit(code);
  }
});
clientProc.on('exit', (code) => {
  if (code && code !== 0) {
    serverProc.kill('SIGINT');
    process.exit(code);
  }
});
